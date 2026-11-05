"""Street and ZIP for OpenStreetMap gas stations mapped without an address (Nominatim reverse lookup, ODbL).

Run after scripts/build_osm_stations.py, then run that script again to use the results.
Results are cached in data/raw/osm_station_addresses.json, so each month only new stations are looked up.
Nominatim's usage policy: at most 1 request a second, with an identifying user agent.
"""
import json, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "data/raw/osm_station_addresses.json"
UA = "freeairfortires.com gas station import (https://www.freeairfortires.com/about/)"


def main():
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    todo = [s for s in json.loads((ROOT / "src/data/osm_stations.json").read_text())["stations"] if not s["addr"] and s["osm"] not in cache]
    # Unnamed stations waiting for a Google Maps check need an address to search by (scripts/verify_unnamed_osm.py).
    cand = ROOT / "data/raw/osm_unnamed_candidates.json"
    if cand.exists():
        todo += [s for s in json.loads(cand.read_text()) if s["osm"] not in cache]
    print(f"{len(todo)} to look up, {len(cache)} cached", flush=True)
    for i, s in enumerate(todo):
        url = f"https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat={s['lat']}&lon={s['lon']}&zoom=18&addressdetails=1"
        try:
            a = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30)).get("address", {})
            cache[s["osm"]] = {k: a[k] for k in ("house_number", "road", "postcode", "city", "town", "village", "hamlet") if a.get(k)}
        except Exception as e:  # noqa: BLE001
            print("  !", s["osm"], e, flush=True)
        if i % 100 == 99:
            CACHE.write_text(json.dumps(cache))
            print(f"  {i + 1}/{len(todo)}", flush=True)
        time.sleep(1.1)
    CACHE.write_text(json.dumps(cache))
    print("done", len(cache))


if __name__ == "__main__":
    main()
