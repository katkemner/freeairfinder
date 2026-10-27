"""Add a driver-suggested free air spot (after you've reviewed the suggestion email).

Usage:
  python3 scripts/add_spot.py "Joe's Gas" "123 Main St, Springfield, OH 45501" --seen 2026-10-20 [--kind gas|tire|store] [--phone 9375551234] [--hours "Mo-Su 06:00-22:00"]

Finds the exact spot with the US Census geocoder, then appends it to data/community_spots.json.
Run `npm run data && npm run build` afterwards. Spots show as "Usually free · ask" with
"Suggested by a driver · used <month>", and are skipped if a listed station is within 80 m.
"""
import argparse
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "data" / "community_spots.json"


def census(addr):
    url = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?" + urllib.parse.urlencode(
        {"address": addr, "benchmark": "Public_AR_Current", "format": "json"})
    with urllib.request.urlopen(url, timeout=30) as r:
        m = (json.loads(r.read()).get("result") or {}).get("addressMatches") or []
    return m[0] if m else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("address", help='"123 Main St, City, ST 12345"')
    ap.add_argument("--seen", required=True, help="date the driver last used the air (YYYY-MM-DD)")
    ap.add_argument("--kind", default="gas", choices=["gas", "tire", "store"])
    ap.add_argument("--phone", default="")
    ap.add_argument("--hours", default="", help="OpenStreetMap format, e.g. 'Mo-Su 06:00-22:00' or '24/7'")
    a = ap.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", a.seen):
        raise SystemExit("--seen must be YYYY-MM-DD")
    m = census(a.address)
    if not m:
        raise SystemExit("The Census geocoder couldn't find that address. Check the spelling, or add lat/lon to the file by hand.")
    c = m["addressComponents"]
    street = m["matchedAddress"].split(",")[0].title()
    spot = {
        "name": a.name.strip(), "addr": street, "city": c["city"].title(), "state": c["state"], "zip": c["zip"],
        "lat": round(m["coordinates"]["y"], 6), "lon": round(m["coordinates"]["x"], 6),
        "kind": a.kind, "seen": a.seen, "phone": re.sub(r"\D", "", a.phone)[-10:], "hours": a.hours,
    }
    spots = json.loads(FILE.read_text()) if FILE.exists() else []
    if any(s["name"].lower() == spot["name"].lower() and abs(s["lat"] - spot["lat"]) < 0.001 and abs(s["lon"] - spot["lon"]) < 0.001 for s in spots):
        raise SystemExit("Already listed.")
    spots.append(spot)
    FILE.write_text(json.dumps(spots, indent=1) + "\n")
    print("added:", spot)


if __name__ == "__main__":
    main()
