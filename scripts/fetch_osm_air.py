"""Air machines mapped in OpenStreetMap (ODbL) -> data/raw/osm_compressed_air.json.

Fetches every amenity=compressed_air in the US (bounding boxes; build_osm_stations.py keeps only the ones
volunteers tagged fee=no and drops any next to a place we already list).
"""
import json, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/osm_compressed_air.json"
HOSTS = ROOT / "data/raw/osm_air_hosts.json"
SERVERS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"]
# Lower 48 in 5 x 10 degree boxes, then Alaska and Hawaii (south, west, north, east).
BOXES = [(la, lo, la + 5, lo + 10) for la in range(24, 50, 5) for lo in range(-125, -66, 10)]
BOXES += [(51, -180, 72, -129), (18.5, -161, 22.5, -154)]
Q = '[out:json][timeout:170];nwr["amenity"="compressed_air"]({b});out center meta;'


def run(box, query=None):
    data = urllib.parse.urlencode({"data": query or Q.format(b=",".join(f"{x:.2f}" for x in box))}).encode()
    for url in SERVERS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, data=data, headers={"User-Agent": "freeairfortires.com air machine import"})
                with urllib.request.urlopen(req, timeout=200) as r:
                    j = json.load(r)
                if j.get("remark") and "error" in j["remark"]:
                    raise RuntimeError(j["remark"][:120])
                return j["elements"]
            except Exception as e:
                print(f"  {url.split('/')[2]} try {attempt + 1}: {e}", file=sys.stderr)
                time.sleep(10 * (attempt + 1))
    raise SystemExit(f"all Overpass servers failed for box {box}")


def main():
    seen, out = set(), []
    for i, box in enumerate(BOXES):
        els = run(box)
        for e in els:
            k = (e["type"], e["id"])
            if k in seen:
                continue
            seen.add(k)
            lat, lon = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
            out.append({"osm": f"{e['type'][0]}{e['id']}", "lat": round(lat, 5), "lon": round(lon, 5), "tags": e.get("tags", {}), "edited": e.get("timestamp", "")[:10]})
        print(f"box {i + 1}/{len(BOXES)}: {len(els)} found, {len(out)} total", flush=True)
        time.sleep(2)
    OUT.write_text(json.dumps({"fetched": time.strftime("%Y-%m-%d"), "license": "ODbL, (c) OpenStreetMap contributors", "items": out}))
    print("saved", len(out), "->", OUT)
    # The gas station or shop each free machine stands at, so the listing can be named after it.
    ids = ",".join(x["osm"][1:] for x in out if x["osm"][0] == "n" and x["tags"].get("fee") == "no")
    q = (f'[out:json][timeout:170];node(id:{ids})->.a;(nwr(around.a:60)["amenity"="fuel"];nwr(around.a:60)["shop"];'
         f'nwr(around.a:60)["amenity"~"car_wash|parking"]["name"];);out center tags;')
    hosts = []
    for e in run(None, q):
        lat, lon = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
        hosts.append({"osm": f"{e['type'][0]}{e['id']}", "lat": lat, "lon": lon, "tags": e.get("tags", {})})
    HOSTS.write_text(json.dumps({"items": hosts}))
    print("saved", len(hosts), "nearby places ->", HOSTS)


if __name__ == "__main__":
    main()
