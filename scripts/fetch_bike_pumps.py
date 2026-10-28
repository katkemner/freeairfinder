"""Public bike pumps from OpenStreetMap (ODbL) -> data/raw/osm_bike_pumps.json.

Bike repair stations tagged with a pump (service:bicycle:pump=yes) and free air stations
tagged for bikes. Uses the Overpass API in lat/lon boxes (the French mirror has no area index).
"""
import json, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/osm_bike_pumps.json"
SERVERS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"]
# Contiguous US in 2 x 6 boxes, plus Alaska and Hawaii (south, west, north, east).
BOXES = [(s, w, s + 12.6, w + 9.9) for s in (24.4, 37.0) for w in (-125.0, -115.1, -105.2, -95.3, -85.4, -75.5)]
BOXES += [(51.0, -180.0, 72.0, -129.0), (18.5, -161.0, 22.5, -154.0)]
Q = """[out:json][timeout:170];(
nwr["amenity"="bicycle_repair_station"]["service:bicycle:pump"="yes"]({b});
nwr["amenity"="compressed_air"]["bicycle"="yes"]({b});
);out center tags;"""


def run(box):
    data = urllib.parse.urlencode({"data": Q.format(b=",".join(f"{x:.2f}" for x in box))}).encode()
    for url in SERVERS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, data=data, headers={"User-Agent": "freeairfortires.com bike pump import"})
                with urllib.request.urlopen(req, timeout=180) as r:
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
            out.append({"osm": f"{e['type'][0]}{e['id']}", "lat": round(lat, 5), "lon": round(lon, 5), "tags": e.get("tags", {})})
        print(f"box {i + 1}/{len(BOXES)}: {len(els)} found, {len(out)} total", flush=True)
        time.sleep(5)
    OUT.write_text(json.dumps({"fetched": time.strftime("%Y-%m-%d"), "license": "ODbL, (c) OpenStreetMap contributors", "items": out}))
    print("saved", len(out), "->", OUT)


if __name__ == "__main__":
    main()
