"""Restroom labels from an Outscraper (Google Maps) pull of station listings.

Usage: python3 scripts/import_restrooms.py [data/outscraper/restroom_pull.json] [YYYY-MM]
Writes src/data/restrooms.json: { key: [level, "YYYY-MM"] }
  level 2 = Google lists "clean restrooms"/"clean bathrooms" as a review topic for the station
  level 1 = restroom on site (Google accessibility details, or restrooms come up as a review topic)
  level 0 = checked, but the listing says nothing about restrooms (shows nothing)
Only derived labels are stored; no review text. A listing only counts if it is within 250 m of our station.
"""
import json, math, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data/outscraper/restroom_pull.json"
checked = sys.argv[2] if len(sys.argv) > 2 else "2026-10"
CLEAN = re.compile(r"^(clean|spotless|very clean) (restrooms?|bathrooms?|toilets?)$", re.I)
BAD = re.compile(r"(dirty|filthy|gross|no|closed) (restrooms?|bathrooms?|toilets?)", re.I)
ANY = re.compile(r"restroom|bathroom|toilet", re.I)


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 111000 * math.cos(math.radians(a[0])))


locs = {l["key"]: l for l in json.loads((ROOT / "src/data/locations.json").read_text())}
out_file = ROOT / "src/data/restrooms.json"
out = json.loads(out_file.read_text()) if out_file.exists() else {}
for key, places in json.loads(src.read_text()).items():
    l = locs.get(key)
    if not l or not places:
        continue
    p = places[0]
    if p.get("latitude") is None or dist((l["lat"], l["lon"]), (p["latitude"], p["longitude"])) > 250:
        continue
    tags = p.get("reviews_tags") or []
    about = p.get("about") or {}
    accessible = any(ANY.search(k) and v is True for sec in about.values() if isinstance(sec, dict) for k, v in sec.items())
    if any(CLEAN.match(t) for t in tags) and not any(BAD.search(t) for t in tags):
        out[key] = [2, checked]
    elif accessible or any(ANY.search(t) and not BAD.search(t) for t in tags):
        out[key] = [1, checked]
    else:
        out[key] = [0, checked]  # checked, nothing about restrooms on the listing
out_file.write_text(json.dumps(out, sort_keys=True))
print("checked:", len(out), "| on site:", sum(1 for v in out.values() if v[0] == 1), "| clean:", sum(1 for v in out.values() if v[0] == 2))
