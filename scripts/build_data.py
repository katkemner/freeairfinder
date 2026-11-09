"""Turn raw All the Places chain files into the site's location data.

Run:  python3 scripts/build_data.py
Reads data/raw/*.geojson and scripts/chains.json.
Writes src/data/locations.json and src/data/meta.json.
"""
import hashlib
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "src" / "data"
CFG = json.loads((ROOT / "scripts" / "chains.json").read_text())

US_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia",
    "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
    "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana",
    "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
    "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon",
    "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia",
    "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
}
NAME_TO_CODE = {v.lower(): k for k, v in US_STATES.items()}

SMALL = {"of", "and", "the", "at", "on", "in"}


def title(s):
    if not s:
        return ""
    s = re.sub(r"\s+", " ", str(s)).strip()
    words = []
    for i, w in enumerate(s.lower().split(" ")):
        if re.fullmatch(r"(n|s|e|w|ne|nw|se|sw|us|sr|fm|cr|nj|ny|pa|hwy)", w) and w != "hwy":
            words.append(w.upper())
        elif re.fullmatch(r"\d+(st|nd|rd|th)", w):
            words.append(w)
        elif i > 0 and w in SMALL:
            words.append(w)
        else:
            words.append(w[:1].upper() + w[1:])
    return " ".join(words)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def state_code(p):
    st = (p.get("addr:state") or "").strip()
    if len(st) == 2 and st.upper() in US_STATES:
        return st.upper()
    return NAME_TO_CODE.get(st.lower())


def street(p):
    return p.get("addr:street_address") or " ".join(
        x for x in [p.get("addr:housenumber"), p.get("addr:street")] if x
    )


def load(spider):
    f = RAW / f"{spider}.geojson"
    if not f.exists():
        print("missing", spider)
        return []
    return json.loads(f.read_text())["features"]


def record(feat, chain, status):
    p = feat["properties"]
    g = feat.get("geometry") or {}
    if g.get("type") != "Point":
        return None
    lon, lat = g["coordinates"][:2]
    st = state_code(p)
    if not st or not (18 < lat < 72) or not (-180 < lon < -60):
        return None
    if p.get("addr:country") not in (None, "US"):
        return None
    city = title(p.get("addr:city"))
    addr = title(street(p))
    zipc = (p.get("addr:postcode") or "")[:5]
    full = p.get("addr:full")
    if full and (not city or not addr):
        parts = [x.strip() for x in full.split(",")]
        if len(parts) >= 3:
            addr = addr or title(parts[0])
            city = city or title(parts[1])
            m = re.search(r"\b(\d{5})\b", parts[-1])
            zipc = zipc or (m.group(1) if m else "")
    if not city and p.get("website"):
        m = re.search(r"/stores/[a-z]{2}/([a-z0-9-]+)/", p["website"])
        if m:
            city = title(m.group(1).replace("-", " "))
    brand = p.get("brand") or chain["name"]
    return {
        "chain": chain["slug"],
        "brand": brand,
        "addr": addr,
        "city": city,
        "state": st,
        "zip": zipc,
        "lat": round(lat, 5),
        "lon": round(lon, 5),
        "kind": chain.get("kind", "gas"),
        "status": status,  # chain | law
        "hours": p.get("opening_hours") or "",
        "url": p.get("website") or "",
        "phone": phone10(p),
        "gas": gas_flag(p, chain, status),
    }


def gas_flag(p, chain, status):
    """1 = sells gas, 0 = no gas, None = not sure. Only claim gas where the record says so."""
    if status == "law":
        return 1  # state-law listings are gas stations by definition
    if chain["slug"] in ("costco", "sams-club"):
        return None  # warehouse records; Sam's is matched to its fuel stations below, Costco data has no fuel info
    if chain.get("kind", "gas") != "gas":
        return 0  # tire shops and stores without pumps
    has_fuel = p.get("amenity") == "fuel" or any(k.startswith("fuel:") and v == "yes" for k, v in p.items())
    return 1 if has_fuel else None


def phone10(p):
    """US phone as 10 digits, or ''."""
    d = re.sub(r"\D", "", str(p.get("phone") or p.get("contact:phone") or "").split(";")[0])
    if len(d) == 11 and d[0] == "1":
        d = d[1:]
    return d if len(d) == 10 and d[0] not in "01" else ""


def dist_m(a, b):
    r = 6371000
    p1, p2 = math.radians(a["lat"]), math.radians(b["lat"])
    dp = p2 - p1
    dl = math.radians(b["lon"] - a["lon"])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def main():
    rows = []
    chain_by_spider = defaultdict(list)
    for c in CFG["chains"]:
        for s in c["spiders"]:
            chain_by_spider[s].append(c)

    # 1. Chains with a free-air policy
    for c in CFG["chains"]:
        for s in c["spiders"]:
            for feat in load(s):
                p = feat["properties"]
                t = p.get("amenity") or p.get("shop")
                if c.get("types") and t not in c["types"]:
                    continue
                if c.get("brand_filter") and p.get("brand") not in c["brand_filter"]:
                    continue
                if c.get("exclude_states") and state_code(p) in c["exclude_states"]:
                    continue  # covered as state-law stations instead
                if c.get("exclude_names") and re.search(c["exclude_names"], p.get("name") or "", re.I):
                    continue  # e.g. Midas shops in the Mavis list (Midas has no free-air policy)
                if any(p.get(k) != v for k, v in c.get("require_tags", {}).items()):
                    continue  # e.g. Cenex: only stations whose own locator lists "Free Air"
                r = record(feat, c, "chain")
                if r:
                    rows.append(r)

    # 2. Gas stations in states that require free air by law
    law_states = set(CFG["state_laws"])
    law_chain = {"slug": "state-law", "name": "Gas station", "kind": "gas"}
    fuel_only = set(CFG.get("state_law_fuel_only", []))
    for s in CFG["state_law_spiders"]:
        for feat in load(s):
            p = feat["properties"]
            kind = p.get("amenity") or p.get("shop")
            if kind not in ("fuel", "convenience"):
                continue
            # Some brands run stores without pumps (7-Eleven, grocery chains): only count fuel stations.
            # A Circle K convenience record needs fuel tags to count as a gas station.
            if kind == "convenience" and (
                s in fuel_only
                or (s == "circle_k" and not any(k.startswith("fuel:") and v == "yes" for k, v in p.items()))
            ):
                continue
            if state_code(p) not in law_states:
                continue
            r = record(feat, law_chain, "law")
            if r and r["brand"].lower() == "ampm":
                r["brand"] = "Arco"  # ampm shops sit at ARCO stations
            if r:
                rows.append(r)

    # 2b. Drop records whose coordinates fall outside their own state (bad geocodes in the source data).
    bbox = {}
    for line in (ROOT / "data/geo/us_city_tz.tsv").read_text().splitlines():
        lat, lon, st, _ = line.split("\t")
        lat, lon = float(lat), float(lon)
        b = bbox.setdefault(st, [lat, lat, lon, lon])
        b[0], b[1], b[2], b[3] = min(b[0], lat), max(b[1], lat), min(b[2], lon), max(b[3], lon)
    before = len(rows)
    bad = [r for r in rows if r["state"] in bbox and not (bbox[r["state"]][0] - 0.3 <= r["lat"] <= bbox[r["state"]][1] + 0.3 and bbox[r["state"]][2] - 0.3 <= r["lon"] <= bbox[r["state"]][3] + 0.3)]
    bad_ids = {id(r) for r in bad}
    rows = [r for r in rows if id(r) not in bad_ids]
    print(f"dropped {before - len(rows)} records with coordinates outside their state:", [(r["brand"], r["city"], r["state"]) for r in bad][:10])

    # 3. De-duplicate: same chain within 60 m (e.g. store + fuel point), and
    #    law entries that duplicate a chain entry.
    rows.sort(key=lambda r: (r["status"] != "chain", r["chain"], r["lat"], r["lon"]))
    grid = defaultdict(list)
    kept = []
    for r in rows:
        key = (round(r["lat"], 2), round(r["lon"], 2))
        dup = False
        for dy in (-0.01, 0, 0.01):
            for dx in (-0.01, 0, 0.01):
                for o in grid[(round(key[0] + dy, 2), round(key[1] + dx, 2))]:
                    same = o["chain"] == r["chain"] or r["status"] == "law"
                    d = dist_m(o, r)
                    # The pumps and the shop of one station can be listed separately and further apart
                    # (e.g. an Arco station and its ampm store).
                    same_station = r["status"] == "law" and o["status"] == "law" and o["brand"] == r["brand"] and d < 120
                    if (same and d < 60) or same_station:
                        dup = True
                        if r.get("gas") == 1 and o.get("gas") is None:
                            o["gas"] = 1  # store record kept, its fuel point dropped: the station still sells gas
                        break
                if dup:
                    break
            if dup:
                break
        if not dup:
            grid[key].append(r)
            kept.append(r)

    # Sam's Club: the store and its fuel station are separate records. A club sells gas if one is within 800 m.
    sams_fuel = [(g["coordinates"][1], g["coordinates"][0]) for f in load("sams_club")
                 if f["properties"].get("amenity") == "fuel" and (g := f.get("geometry") or {}).get("type") == "Point"]
    for r in kept:
        if r["chain"] == "sams-club":
            near = any(abs(la - r["lat"]) < 0.02 and abs(lo - r["lon"]) < 0.02 and dist_m({"lat": la, "lon": lo}, r) < 800 for la, lo in sams_fuel)
            r["gas"] = 1 if near else 0
    print("sams clubs with gas:", sum(1 for r in kept if r["chain"] == "sams-club" and r["gas"] == 1), "of", sum(1 for r in kept if r["chain"] == "sams-club"))

    # 3. Spots suggested by drivers (data/community_spots.json, added with scripts/add_spot.py after review).
    #    Skipped if any listed station is already within 80 m.
    cfile = ROOT / "data" / "community_spots.json"
    added_c = 0
    for s in (json.loads(cfile.read_text()) if cfile.exists() else []):
        r = {
            "chain": "community", "brand": s["name"], "addr": s["addr"], "city": s["city"], "state": s["state"],
            "zip": s.get("zip", ""), "lat": round(s["lat"], 5), "lon": round(s["lon"], 5), "kind": s.get("kind", "gas"),
            "status": "chain", "hours": s.get("hours", ""), "url": s.get("url", ""), "phone": s.get("phone", ""),
            "seen": s["seen"][:7], "gas": s.get("gas"),
        }
        if any(dist_m(o, r) < 80 for o in kept if abs(o["lat"] - r["lat"]) < 0.01 and abs(o["lon"] - r["lon"]) < 0.01):
            continue
        kept.append(r)
        added_c += 1
    print("community spots:", added_c)

    # Fill any remaining missing city with the nearest located city (within 25 km).
    with_city = [r for r in kept if r["city"]]
    for r in kept:
        if r["city"]:
            continue
        best = min(with_city, key=lambda o: (o["lat"] - r["lat"]) ** 2 + (o["lon"] - r["lon"]) ** 2)
        if best["state"] == r["state"] and dist_m(best, r) < 25000:
            r["city"] = best["city"]

    # Stable key per store (chain + location), so user confirmations survive data refreshes.
    seen = set()
    for i, r in enumerate(kept):
        r["id"] = i
        base = f"{r['chain']}-" + hashlib.sha1(f"{r['lat']:.4f},{r['lon']:.4f}".encode()).hexdigest()[:6]
        key, n = base, 1
        while key in seen:
            n += 1
            key = f"{base}-{n}"
        seen.add(key)
        r["key"] = key
        r["citySlug"] = slug(f"{r['city']}-{r['state']}") if r["city"] else ""

    # Costco / QuickChek stores that Google Maps shows with a gas station on site (scripts/check_chain_gas.py).
    cg = ROOT / "data/raw/chain_gas_confirmed.json"
    if cg.exists():
        confirmed_gas = json.loads(cg.read_text())
        n = 0
        for r in kept:
            if r.get("gas") is None and confirmed_gas.get(r["key"], {}).get("gas") == 1:
                r["gas"] = 1
                n += 1
        print("gas confirmed from Google Maps:", n)

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "locations.json").write_text(json.dumps(kept, separators=(",", ":")))

    by_chain = Counter(r["chain"] for r in kept)
    by_state = Counter(r["state"] for r in kept)
    meta = {
        "total": len(kept),
        "byChain": by_chain,
        "byState": by_state,
        "states": US_STATES,
        "chains": CFG["chains"],
        "stateLaws": CFG["state_laws"],
        "dataDate": __import__("datetime").date.today().isoformat(),
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    print("locations:", len(kept))
    print("by chain:", dict(by_chain))
    print("states:", len(by_state))


if __name__ == "__main__":
    main()
