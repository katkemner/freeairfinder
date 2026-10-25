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
    }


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
                r = record(feat, c, "chain")
                if r:
                    rows.append(r)

    # 2. Gas stations in states that require free air by law
    law_states = set(CFG["state_laws"])
    law_chain = {"slug": "state-law", "name": "Gas station", "kind": "gas"}
    for s in CFG["state_law_spiders"]:
        for feat in load(s):
            p = feat["properties"]
            if (p.get("amenity") or p.get("shop")) not in ("fuel", "convenience"):
                continue
            if state_code(p) not in law_states:
                continue
            r = record(feat, law_chain, "law")
            if r:
                rows.append(r)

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
                    if same and dist_m(o, r) < 60:
                        dup = True
                        break
                if dup:
                    break
            if dup:
                break
        if not dup:
            grid[key].append(r)
            kept.append(r)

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
        "dataDate": "2026-10-17",
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    print("locations:", len(kept))
    print("by chain:", dict(by_chain))
    print("states:", len(by_state))


if __name__ == "__main__":
    main()
