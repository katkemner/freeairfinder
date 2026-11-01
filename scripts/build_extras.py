"""Add amenities to each location: nearby Interstate, EV chargers, and regional gas prices.

Run after build_data.py:  python3 scripts/build_extras.py
Reads:
  src/data/locations.json
  data/hwy/freeways.json        Interstates + freeways (FHWA National Highway System via BTS NTAD, public domain)
  data/hwy/access_cache.json    driving-distance checks from scripts/check_highway_access.py (optional)
  data/ev/*.geojson             EV charging networks (All the Places, CC0)
  data/prices/pswrgvwall.xls    EIA weekly retail gasoline prices (public domain)
  data/geo/us_city_tz.tsv       US towns with time zones (GeoNames cities500, CC BY 4.0)
Writes:
  src/data/extras.json          {key: {hwy?, ev?}}
  src/data/prices.json          weekly regular gas price by state
  data/hwy/candidates.json      stores close enough to a freeway to check driving distance
"""
import glob
import json
import math
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCS = json.loads((ROOT / "src/data/locations.json").read_text())
# Gas stations from OpenStreetMap (scripts/build_osm_stations.py) get the same highway, EV and time-zone info.
_osm = ROOT / "src/data/osm_stations.json"
if _osm.exists():
    LOCS += json.loads(_osm.read_text())["stations"]
RAD = math.pi / 180

# Store within this straight-line distance of an Interstate = candidate for "easy highway access".
HWY_CANDIDATE_MI = 0.75
# Confirmed easy access if you can drive store <-> freeway in this many miles (either direction).
HWY_DRIVE_MI = 1.5
# EV charger counts as "on site" within this distance of the store.
EV_ON_SITE_MI = 0.1
FAST_NETWORKS = {"tesla": "Tesla Supercharger", "electrify_america_us": "Electrify America", "ionna_us": "IONNA",
                 "rivian_us": "Rivian Adventure Network", "evgo_us": "EVgo"}
OTHER_NETWORKS = {"chargepoint": "ChargePoint", "blink": "Blink", "shell_recharge": "Shell Recharge", "flo_ca_us": "FLO"}


def miles(lat1, lon1, lat2, lon2):
    x = math.sin((lat2 - lat1) * RAD / 2) ** 2 + math.cos(lat1 * RAD) * math.cos(lat2 * RAD) * math.sin((lon2 - lon1) * RAD / 2) ** 2
    return 2 * 3958.8 * math.asin(math.sqrt(x))


def road_label(signt, signn, lname):
    prefix = {"I": "I-", "U": "US-", "S": "", "C": "", "M": ""}.get(signt)
    if prefix is not None and signn and signt in ("I", "U"):
        return f"{prefix}{signn}"
    if lname:
        return lname.title() if lname.isupper() else lname
    if signt == "S" and signn:
        return f"State Route {signn}"
    return "a freeway"


def nearest_freeways():
    roads = json.loads((ROOT / "data/hwy/freeways.json").read_text())
    CELL = 0.02
    grid = defaultdict(list)
    segs = []
    for signt, signn, lname, fclass, paths in roads:
        # Signed Interstates only: the "freeway/expressway" class (and some mis-coded "Interstate"
        # segments) include ordinary streets with traffic lights.
        if fclass != 1 or signt != "I":
            continue
        label = road_label(signt, signn, lname)
        for path in paths:
            for (x1, y1), (x2, y2) in zip(path, path[1:]):
                i = len(segs)
                segs.append((y1, x1, y2, x2, label, fclass))
                for gy in range(math.floor(min(y1, y2) / CELL), math.floor(max(y1, y2) / CELL) + 1):
                    for gx in range(math.floor(min(x1, x2) / CELL), math.floor(max(x1, x2) / CELL) + 1):
                        grid[(gy, gx)].append(i)
    reach = math.ceil(HWY_CANDIDATE_MI / 69 / CELL) + 1
    out = {}
    for r in LOCS:
        lat, lon = r["lat"], r["lon"]
        kx, ky = 69.17 * math.cos(lat * RAD), 69.05
        gy0, gx0 = math.floor(lat / CELL), math.floor(lon / CELL)
        best = (1e9, None, None)
        seen = set()
        for gy in range(gy0 - reach, gy0 + reach + 1):
            for gx in range(gx0 - reach, gx0 + reach + 1):
                for i in grid.get((gy, gx), ()):
                    if i in seen:
                        continue
                    seen.add(i)
                    y1, x1, y2, x2, label, fclass = segs[i]
                    ax, ay = (x1 - lon) * kx, (y1 - lat) * ky
                    bx, by = (x2 - lon) * kx, (y2 - lat) * ky
                    dx, dy = bx - ax, by - ay
                    l2 = dx * dx + dy * dy
                    t = max(0.0, min(1.0, -(ax * dx + ay * dy) / l2)) if l2 else 0.0
                    d = math.hypot(ax + t * dx, ay + t * dy)
                    # Prefer Interstates/US routes over unnamed ramps when they're about as close.
                    score = d - (0.05 if label.startswith(("I-", "US-")) else 0)
                    if score < best[0]:
                        best = (score, d, (round(y1 + t * (y2 - y1), 5), round(x1 + t * (x2 - x1), 5), label))
        if best[1] is not None and best[1] <= HWY_CANDIDATE_MI:
            out[r["key"]] = {"d": round(best[1], 2), "pt": best[2][:2], "road": best[2][2]}
    return out


def ev_chargers():
    pts = []
    for f in glob.glob(str(ROOT / "data/ev/*.geojson")):
        spider = Path(f).stem
        name = FAST_NETWORKS.get(spider) or OTHER_NETWORKS.get(spider)
        if not name:
            continue
        try:
            feats = json.loads(Path(f).read_text())["features"]
        except Exception:
            print("skip (unreadable)", spider)
            continue
        for ft in feats:
            g = ft.get("geometry") or {}
            p = ft["properties"]
            if g.get("type") != "Point" or p.get("addr:country") not in (None, "US"):
                continue
            lon, lat = g["coordinates"][:2]
            if not (18 < lat < 72 and -180 < lon < -60):
                continue
            kw = 0
            for k, v in p.items():
                if k.startswith("socket:") and k.endswith(":output"):
                    try:
                        kw = max(kw, float(str(v).lower().replace("kw", "").split(";")[0].strip()))
                    except ValueError:
                        pass
            fast = spider in FAST_NETWORKS or kw >= 50
            pts.append((lat, lon, name, fast))
    print("EV chargers loaded:", len(pts))
    grid = defaultdict(list)
    for e in pts:
        grid[(round(e[0], 2), round(e[1], 2))].append(e)
    out = {}
    for r in LOCS:
        nets, fast = set(), False
        for dy in (-0.01, 0, 0.01):
            for dx in (-0.01, 0, 0.01):
                for lat, lon, name, f in grid.get((round(r["lat"] + dy, 2), round(r["lon"] + dx, 2)), ()):
                    if miles(r["lat"], r["lon"], lat, lon) <= EV_ON_SITE_MI:
                        nets.add(name)
                        fast = fast or f
        if nets:
            out[r["key"]] = {"nets": sorted(nets), "fast": fast}
    return out


PADD = {
    "New England (PADD 1A)": "CT ME MA NH RI VT",
    "Central Atlantic (PADD 1B)": "DE DC MD NJ NY PA",
    "Lower Atlantic (PADD 1C)": "FL GA NC SC VA WV",
    "Midwest": "IL IN IA KS KY MI MN MO NE ND SD OH OK TN WI",
    "Gulf Coast": "AL AR LA MS NM TX",
    "Rocky Mountain": "CO ID MT UT WY",
    "West Coast": "AK AZ CA HI NV OR WA",
}
STATE_SERIES = {"California": "CA", "Colorado": "CO", "Florida": "FL", "Massachusetts": "MA", "Minnesota": "MN",
                "New York": "NY", "Ohio": "OH", "Texas": "TX", "Washington": "WA"}


def gas_prices():
    import re
    import pandas as pd
    f = ROOT / "data/prices/pswrgvwall.xls"
    if not f.exists():
        return None
    df = pd.read_excel(f, "Data 3", header=2).dropna(subset=["Date"])
    cols = {re.sub(r"^Weekly |\s*Regular.*", "", c).strip(): c for c in df.columns[1:]}
    last, prev = df.iloc[-1], df.iloc[-2]
    def series(name):
        c = cols[name]
        return round(float(last[c]), 3), round(float(last[c]) - float(prev[c]), 3)
    by_state = {}
    for region, states in PADD.items():
        price, change = series(region)
        region_label = re.sub(r" \(PADD .*\)", "", region)
        for st in states.split():
            by_state[st] = {"price": price, "change": change, "area": f"{region_label} average"}
    for name, st in STATE_SERIES.items():
        price, change = series(name)
        by_state[st] = {"price": price, "change": change, "area": f"{name} average"}
    us = series("U.S.")
    return {"week": str(last["Date"].date()), "us": {"price": us[0], "change": us[1]}, "byState": by_state,
            "source": "U.S. Energy Information Administration, weekly retail regular gasoline (all formulations)"}


def time_zones():
    """Time zone of the nearest town in the same state (GeoNames cities500, CC BY 4.0)."""
    grid = defaultdict(list)
    for line in (ROOT / "data/geo/us_city_tz.tsv").read_text().splitlines():
        lat, lon, st, tz = line.split("\t")
        lat, lon = float(lat), float(lon)
        grid[(st, math.floor(lat), math.floor(lon))].append((lat, lon, tz))
    out = {}
    for r in LOCS:
        best, bd = None, 1e9
        for ring in range(0, 4):
            for gy in range(math.floor(r["lat"]) - ring, math.floor(r["lat"]) + ring + 1):
                for gx in range(math.floor(r["lon"]) - ring, math.floor(r["lon"]) + ring + 1):
                    for lat, lon, tz in grid.get((r["state"], gy, gx), ()):
                        d = (lat - r["lat"]) ** 2 + ((lon - r["lon"]) * math.cos(r["lat"] * RAD)) ** 2
                        if d < bd:
                            best, bd = tz, d
            if best:
                break
        if best:
            out[r["key"]] = best
    return out


def main():
    hwy = nearest_freeways()
    (ROOT / "data/hwy/candidates.json").write_text(json.dumps(hwy))
    cache_f = ROOT / "data/hwy/access_cache.json"
    cache = json.loads(cache_f.read_text()) if cache_f.exists() else {}
    ev = ev_chargers()
    extras = defaultdict(dict)
    easy = 0
    for key, h in hwy.items():
        c = cache.get(key)
        if c is None or c.get("drive") is None or c.get("pt") != list(h["pt"]):
            continue  # not checked yet (or the nearest Interstate point changed)
        if c["drive"] <= HWY_DRIVE_MI:
            extras[key]["hwy"] = {"road": h["road"], "drive": c["drive"]}
            easy += 1
    for key, e in ev.items():
        extras[key]["ev"] = e
    tzs = time_zones()
    for key, tz in tzs.items():
        extras[key]["tz"] = tz
    (ROOT / "src/data/extras.json").write_text(json.dumps(extras, separators=(",", ":")))
    prices = gas_prices()
    if prices:
        (ROOT / "src/data/prices.json").write_text(json.dumps(prices, indent=1))
    checked = sum(1 for k in hwy if k in cache)
    print(f"freeway candidates: {len(hwy)} (checked {checked}), easy highway access: {easy}")
    print(f"time zones: {len(tzs)} of {len(LOCS)}")
    print(f"EV on site: {len(ev)} ({sum(1 for e in ev.values() if e['fast'])} fast)")
    if prices:
        print("gas prices week of", prices["week"], "US", prices["us"])


if __name__ == "__main__":
    main()
