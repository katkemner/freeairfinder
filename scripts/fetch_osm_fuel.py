"""Gas stations in free-air-law states from OpenStreetMap (ODbL) -> data/raw/osm_fuel_law_states.json.

California and Connecticut require every gas station to offer free air, but our store lists only cover
the big brands. OpenStreetMap adds independent and small-brand stations. Bounding boxes only (the French
Overpass mirror has no area index); scripts/build_osm_stations.py clips them to the state borders.
"""
import json, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/osm_fuel_law_states.json"
SERVERS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"]
# California in 2 x 2 degree boxes, then Connecticut (south, west, north, east).
BOXES = [(la, lo, la + 2, lo + 2) for la in range(32, 42, 2) for lo in range(-125, -113, 2)]
BOXES += [(40.9, -73.8, 42.1, -71.7)]
Q = '[out:json][timeout:170];nwr["amenity"="fuel"]({b});out center tags;'


def run(box):
    data = urllib.parse.urlencode({"data": Q.format(b=",".join(f"{x:.2f}" for x in box))}).encode()
    for url in SERVERS:
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, data=data, headers={"User-Agent": "freeairfortires.com gas station import"})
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
            out.append({"osm": f"{e['type'][0]}{e['id']}", "lat": round(lat, 5), "lon": round(lon, 5), "tags": e.get("tags", {})})
        print(f"box {i + 1}/{len(BOXES)}: {len(els)} found, {len(out)} total", flush=True)
        time.sleep(3)
    OUT.write_text(json.dumps({"fetched": time.strftime("%Y-%m-%d"), "license": "ODbL, (c) OpenStreetMap contributors", "items": out}))
    print("saved", len(out), "->", OUT)


if __name__ == "__main__":
    main()
