"""Fetch every Wawa store from Wawa's public store locator, with its fuel flag.

Why: the All the Places Wawa spider only searches near cities over 87,000 people, and each
search returns the nearest 50 stores, so dense suburbs (Main Line, Chester County, South
Jersey...) are missed. It also drops the "fuel" amenity, and Wawa air pumps are at fuel stores.

This script searches an adaptive grid over Wawa's footprint: wherever a search comes back
full (50 stores) and doesn't reach the corners of its cell, the cell is split in four.
Polite: one request every ~1.2 s.

Run:  python3 scripts/fetch_wawa.py      (writes data/raw/wawa_full.geojson)
"""
import json
import math
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/wawa_full.geojson"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
QUERY = ("query FindNearLocations($latitude: Latitude!, $longitude: Longitude!) { findNearLocations(latitude: $latitude, longitude: $longitude) "
         "{ results { distance name storeNumber phoneNumber scheduleType coordinates { latitude longitude } address { address city state zip } "
         "amenities { fuel restrooms open24Hours diesel } } } }")
DELAY = 1.2


def search(lat, lon):
    body = json.dumps({"query": QUERY, "variables": {"latitude": round(lat, 4), "longitude": round(lon, 4)}})
    for attempt in range(4):
        out = subprocess.run(["curl", "-s", "-m", "30", "https://www.wawa.com/api/bff", "-H", "content-type: application/json",
                              "-H", f"user-agent: {UA}", "--data", body], capture_output=True, text=True).stdout
        try:
            return json.loads(out)["data"]["findNearLocations"]["results"]
        except Exception:
            time.sleep(5 * (attempt + 1))
    print("  failed", lat, lon, flush=True)
    return []


def miles(a, b, c, d):
    return math.hypot((a - c) * 69.0, (b - d) * 69.0 * math.cos(math.radians(a)))


def main():
    # Seed cells: 0.4° squares around every Wawa the open data already knows about.
    seed = json.loads((ROOT / "data/raw/wawa.geojson").read_text())["features"]
    cells = set()
    for f in seed:
        lon, lat = f["geometry"]["coordinates"][:2]
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                cells.add((round(math.floor(lat / 0.4) * 0.4 + dy * 0.4, 4), round(math.floor(lon / 0.4) * 0.4 + dx * 0.4, 4), 0.4))
    queue = sorted(cells)
    stores, n = {}, 0
    print(f"{len(queue)} starting cells", flush=True)
    while queue:
        lat0, lon0, size = queue.pop(0)
        clat, clon = lat0 + size / 2, lon0 + size / 2
        res = search(clat, clon)
        n += 1
        for s in res:
            stores[s["storeNumber"]] = s
        reach = max((s["distance"] for s in res), default=0)
        corner = miles(clat, clon, lat0, lon0)
        if len(res) >= 50 and reach < corner and size > 0.03:
            h = size / 2
            queue += [(lat0, lon0, h), (lat0 + h, lon0, h), (lat0, lon0 + h, h), (lat0 + h, lon0 + h, h)]
        if n % 25 == 0:
            print(f"{n} searches, {len(stores)} stores, {len(queue)} queued", flush=True)
        time.sleep(DELAY)

    feats = []
    for s in stores.values():
        a, am = s["address"], s.get("amenities") or {}
        props = {
            "@spider": "wawa_full", "ref": s["storeNumber"], "brand": "Wawa", "name": "Wawa",
            "addr:street_address": a.get("address"), "addr:city": a.get("city"), "addr:state": a.get("state"),
            "addr:postcode": a.get("zip"), "addr:country": "US",
            "website": f"https://www.wawa.com/locations/{s['storeNumber']}", "phone": s.get("phoneNumber") or None,
            "fuel": bool(am.get("fuel")), "toilets": "yes" if am.get("restrooms") else None,
        }
        props["amenity" if am.get("fuel") else "shop"] = "fuel" if am.get("fuel") else "convenience"
        if s.get("scheduleType") == "24hours" or am.get("open24Hours"):
            props["opening_hours"] = "24/7"
        c = s["coordinates"]
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [c["longitude"], c["latitude"]]}, "properties": props})
    OUT.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
    fuel = sum(1 for f in feats if f["properties"]["fuel"])
    print(f"done: {n} searches, {len(feats)} stores, {fuel} with fuel -> {OUT}")


if __name__ == "__main__":
    main()
