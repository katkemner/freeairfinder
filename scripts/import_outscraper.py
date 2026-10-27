"""Turn Outscraper (Google Maps) pulls into ATP-style GeoJSON for chains All the Places doesn't cover.

Usage: python3 scripts/import_outscraper.py <slug> "<exact store name regex>" <pull.json> [pull.json ...]
Writes data/raw/outscraper_<slug>.geojson. Keeps only open stores whose Google name matches exactly,
dedupes by place_id, and converts Google hours to OpenStreetMap format.
These files are a one-time paid pull: refresh_data.py leaves them alone.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAYS = [("Monday", "Mo"), ("Tuesday", "Tu"), ("Wednesday", "We"), ("Thursday", "Th"),
        ("Friday", "Fr"), ("Saturday", "Sa"), ("Sunday", "Su")]


def t24(s, end=False):
    m = re.fullmatch(r"(\d{1,2})(?::(\d{2}))?\s*([AP]M)?", s.strip())
    if not m:
        return None
    h, mi, ap = int(m.group(1)), int(m.group(2) or 0), m.group(3)
    if ap == "PM" and h != 12:
        h += 12
    if ap == "AM" and h == 12:
        h = 0
    if end and h == 0 and mi == 0:
        h = 24
    return f"{h:02d}:{mi:02d}"


def span(r):
    r = r.replace("–", "-").replace(" ", " ").strip()
    if re.search(r"open 24 hours", r, re.I):
        return "00:00-24:00"
    if "-" not in r:
        return None
    a, b = r.split("-", 1)
    # "12-6AM": the start inherits the end's AM/PM
    if not re.search(r"[AP]M", a) and (ap := re.search(r"[AP]M", b)):
        a += ap.group(0)
    a, b = t24(a), t24(b, end=True)
    return f"{a}-{b}" if a and b else None


def osm_hours(wh):
    if not isinstance(wh, dict) or not wh:
        return ""
    per = []
    for full, short in DAYS:
        v = wh.get(full)
        if v is None:
            return ""
        v = v if isinstance(v, list) else [v]
        if any(re.fullmatch(r"\s*closed\s*", x, re.I) for x in v):
            per.append("off")
            continue
        spans = [span(x) for x in v]
        if not all(spans):
            return ""
        per.append(",".join(spans))
    if all(p == "00:00-24:00" for p in per):
        return "24/7"
    out, i = [], 0
    while i < 7:
        j = i
        while j + 1 < 7 and per[j + 1] == per[i]:
            j += 1
        days = DAYS[i][1] if i == j else f"{DAYS[i][1]}-{DAYS[j][1]}"
        out.append(f"{days} {per[i]}")
        i = j + 1
    return "; ".join(out)


def main():
    slug, pat, files = sys.argv[1], re.compile(sys.argv[2]), sys.argv[3:]
    seen, feats = set(), []
    for f in files:
        for p in json.loads(Path(f).read_text()):
            name = (p.get("name") or "").strip().replace("’", "'")
            if not pat.fullmatch(name) or p.get("business_status") != "OPERATIONAL":
                continue
            if p.get("place_id") in seen or p.get("latitude") is None:
                continue
            seen.add(p["place_id"])
            props = {
                "brand": name, "name": name, "shop": "tyres",
                "addr:street_address": p.get("street") or "", "addr:city": p.get("city") or "",
                "addr:state": p.get("state_code") or "", "addr:postcode": (p.get("postal_code") or "")[:5],
                "addr:country": "US", "phone": p.get("phone") or "",
                "opening_hours": osm_hours(p.get("working_hours")),
                "website": re.split(r"\?|%3F", p.get("website") or "", flags=re.I)[0], "ref:google": p["place_id"],
            }
            feats.append({"type": "Feature", "properties": props,
                          "geometry": {"type": "Point", "coordinates": [round(p["longitude"], 6), round(p["latitude"], 6)]}})
    out = ROOT / "data" / "raw" / f"outscraper_{slug}.geojson"
    out.write_text(json.dumps({"type": "FeatureCollection", "source": "Outscraper (Google Maps)", "features": feats}))
    print(slug, len(feats), "stores ->", out.relative_to(ROOT),
          "| no hours:", sum(1 for x in feats if not x["properties"]["opening_hours"]))


if __name__ == "__main__":
    main()
