"""Public bike pumps (OpenStreetMap, ODbL) -> public/data/bikes.json and src/data/bike_pumps.json.

Kept in their own files (a separate database next to ours, credited to OpenStreetMap) so the main
dataset keeps its own license. Also marks car-air listings that have a public bike pump within 75 m
("Car + bike pump").
Input: data/raw/osm_bike_pumps.json (scripts/fetch_bike_pumps.py). Needs src/data/locations.json.
"""
import json, math
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw/osm_bike_pumps.json"
STATES = ROOT / "data/geo/us_states_500k.json"  # US Census 2010 cartographic boundaries (public domain)
TOWNS = ROOT / "data/geo/US.txt"  # GeoNames postal codes (CC BY 4.0): town names and centers

ABBR = {"Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA", "Colorado": "CO", "Connecticut": "CT",
        "Delaware": "DE", "District of Columbia": "DC", "Florida": "FL", "Georgia": "GA", "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL",
        "Indiana": "IN", "Iowa": "IA", "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD",
        "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO", "Montana": "MT",
        "Nebraska": "NE", "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY",
        "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH", "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA",
        "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", "Tennessee": "TN", "Texas": "TX", "Utah": "UT",
        "Vermont": "VT", "Virginia": "VA", "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY"}


def dist_m(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def load_states():
    out = []
    for f in json.loads(STATES.read_text())["features"]:
        code = ABBR.get(f["properties"]["NAME"])
        if not code:
            continue  # Puerto Rico is not on the site
        g = f["geometry"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            ring = poly[0]
            xs, ys = [p[0] for p in ring], [p[1] for p in ring]
            out.append((code, (min(xs), min(ys), max(xs), max(ys)), poly))
    return out


def inside(ring, x, y):
    c = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def state_of(states, lat, lon):
    for code, (x0, y0, x1, y1), poly in states:
        if x0 <= lon <= x1 and y0 <= lat <= y1 and inside(poly[0], lon, lat) and not any(inside(h, lon, lat) for h in poly[1:]):
            return code
    return None


def main():
    raw = json.loads(RAW.read_text())
    states = load_states()
    towns = defaultdict(list)  # (state) -> [(lat, lon, name)]
    for line in TOWNS.read_text().splitlines():
        p = line.split("\t")
        if len(p) > 10 and p[9] and p[10]:
            towns[p[4]].append((float(p[9]), float(p[10]), p[2]))

    # Town names: the city of the nearest listed store (real street addresses) within 5 km, else the most
    # common name among the 5 nearest ZIP centers (PO-box ZIPs share downtown points with other towns' names).
    locs = json.loads((ROOT / "src/data/locations.json").read_text())
    store_grid = defaultdict(list)
    for r in locs:
        if r["city"]:
            store_grid[(round(r["lat"], 1), round(r["lon"], 1))].append(r)

    def town_of(st, here):
        best, bd = None, 5000
        for dy in (-0.1, 0, 0.1):
            for dx in (-0.1, 0, 0.1):
                for r in store_grid[(round(here[0] + dy, 1), round(here[1] + dx, 1))]:
                    if r["state"] == st:
                        d = dist_m(here, (r["lat"], r["lon"]))
                        if d < bd:
                            best, bd = r["city"], d
        if best:
            return best
        near = sorted((x for x in towns[st] if abs(x[0] - here[0]) < 0.3 and abs(x[1] - here[1]) < 0.3), key=lambda x: dist_m(here, x[:2]))[:5]
        return max(set(n[2] for n in near), key=[n[2] for n in near].count) if near else ""

    import re

    def norm(s):
        return re.sub(r"\brec\b", "recreation", re.sub(r"[^a-z0-9 ]", "", s.lower())).strip()

    pumps, dropped = [], defaultdict(int)
    for it in raw["items"]:
        t = it["tags"]
        if t.get("access") in ("private", "no", "customers", "permit") or t.get("fee") == "yes":
            dropped["private or paid"] += 1
            continue
        status = " ".join(str(v) for k, v in t.items() if "operational_status" in k or k in ("disused", "status"))
        if re.search(r"broken|nonfunctional|not_working|disused|removed", status) or any(k.startswith("disused") for k in t):
            dropped["reported broken or removed"] += 1
            continue
        st = state_of(states, it["lat"], it["lon"])
        if not st:
            dropped["outside the US"] += 1
            continue
        here = (it["lat"], it["lon"])
        town = town_of(st, here)
        place = t.get("name") or t.get("description") or t.get("note") or t.get("operator") or ""
        if len(place) > 60:
            place = ""
        checked = t.get("check_date:service:bicycle:pump") or t.get("check_date") or t.get("survey:date") or ""
        here_p = {
            "osm": it["osm"], "lat": it["lat"], "lon": it["lon"], "state": st, "town": town,
            "place": place, "hours": t.get("opening_hours", ""), "checked": checked[:7] if re.match(r"20\d\d-\d\d", checked) else "",
            "type": "air" if t.get("amenity") == "compressed_air" else "stand",
        }
        # The same stand mapped twice: any pump within 15 m, or the same name within 150 m. Keep the newer check.
        dup = next((q for q in pumps if abs(q["lat"] - here_p["lat"]) < 0.002 and abs(q["lon"] - here_p["lon"]) < 0.002 and (
            dist_m((q["lat"], q["lon"]), here) < 15 or (place and norm(q["place"]) == norm(place) and dist_m((q["lat"], q["lon"]), here) < 150))), None)
        if dup:
            dropped["duplicates merged"] += 1
            if here_p["checked"] > dup["checked"]:
                dup.update(checked=here_p["checked"], hours=dup["hours"] or here_p["hours"])
            continue
        pumps.append(here_p)

    # Car-air listings with a public bike pump within 75 m.
    grid = defaultdict(list)
    for p in pumps:
        grid[(round(p["lat"], 2), round(p["lon"], 2))].append(p)
    both = []
    for r in locs:
        k = (round(r["lat"], 2), round(r["lon"], 2))
        if any(dist_m((r["lat"], r["lon"]), (p["lat"], p["lon"])) < 75
               for dy in (-0.01, 0, 0.01) for dx in (-0.01, 0, 0.01) for p in grid[(round(k[0] + dy, 2), round(k[1] + dx, 2))]):
            both.append(r["key"])

    meta = {"fetched": raw["fetched"], "license": "ODbL", "credit": "© OpenStreetMap contributors"}
    (ROOT / "src/data/bike_pumps.json").write_text(json.dumps({**meta, "pumps": pumps, "carAndBike": both}))
    # Client file: [lat, lon, place, town, state, hours, type 0 stand | 1 air, osm id, last checked 'YYYY-MM' | '']
    (ROOT / "public/data/bikes.json").write_text(json.dumps({**meta, "pumps": [
        [p["lat"], p["lon"], p["place"], p["town"], p["state"], p["hours"], 1 if p["type"] == "air" else 0, p["osm"], p["checked"]] for p in pumps]}))
    by_state = defaultdict(int)
    for p in pumps:
        by_state[p["state"]] += 1
    print(f"bike pumps: {len(pumps)} in {len(by_state)} states; dropped {dict(dropped)}; with a check date: {sum(1 for p in pumps if p['checked'])}; car listings with a bike pump: {len(both)}")
    print("top states:", sorted(by_state.items(), key=lambda x: -x[1])[:8])


if __name__ == "__main__":
    main()
