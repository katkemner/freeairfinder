"""Store counts by state for big chains WITHOUT a free-air policy (scripts/chains.json "paid_chains").
Writes src/data/paid_chains.json, used by the "Does X have free air?" pages."""
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = json.loads((ROOT / "scripts/chains.json").read_text())
META = json.loads((ROOT / "src/data/meta.json").read_text())
US = set(META["states"])

# Places where air is free by chain policy ("confirmed") or by state law, for the
# "how far is free air from this chain's stores" fact on each page (our own data, unique per chain).
import math
from collections import defaultdict
CONF = {c["slug"]: c["confidence"] for c in META["chains"]}
FREE = [l for l in json.loads((ROOT / "src/data/locations.json").read_text())
        + json.loads((ROOT / "src/data/osm_stations.json").read_text())["stations"]
        if l["status"] == "law" or CONF.get(l["chain"]) == "confirmed"]
GRID = defaultdict(list)
for l in FREE:
    GRID[(int(l["lat"] * 10), int(l["lon"] * 10))].append(l)

def miles(a, b, c, d):
    p1, p2 = math.radians(a), math.radians(c)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(d - b) / 2) ** 2
    return 3958.8 * 2 * math.asin(math.sqrt(h))

def nearest_free(lat, lon, brands):
    """Miles to the closest free-air place of another brand (searches up to ~20 miles)."""
    best = None
    gy, gx = int(lat * 10), int(lon * 10)
    for r in range(0, 4):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if max(abs(dy), abs(dx)) != r:
                    continue
                for l in GRID.get((gy + dy, gx + dx), ()):
                    if l["brand"].lower() in brands:
                        continue
                    m = miles(lat, lon, l["lat"], l["lon"])
                    if best is None or m < best:
                        best = m
        if best is not None and best < r * 5:  # a ring is ~5+ miles wide; nothing closer can be further out
            break
    return best

out = []
for c in CFG["paid_chains"]:
    by_state = Counter()
    dists = []
    brands_lc = {b.lower() for b in c["brands"]}
    seen = set()  # some spiders list a store twice (Casey's: "123_store" and "123_fuel")
    for s in c["spiders"]:
        f = ROOT / "data/raw" / f"{s}.geojson"
        if not f.exists():
            print("missing", f); continue
        for feat in json.loads(f.read_text())["features"]:
            p = feat["properties"]
            if p.get("brand") not in c["brands"]:
                continue
            if p.get("addr:country") not in (None, "US"):
                continue
            ref = (p.get("ref") or "").rsplit("_", 1)[0]
            if ref and (s, ref) in seen:
                continue
            seen.add((s, ref))
            st = (p.get("addr:state") or "").upper()
            if st in US:
                by_state[st] += 1
                g = feat.get("geometry") or {}
                if g.get("type") == "Point":
                    lon, lat = g["coordinates"][:2]
                    dists.append(nearest_free(lat, lon, brands_lc))
    near = None
    if len(dists) >= 20:
        found = sorted(d for d in dists if d is not None)
        n = len(dists)
        near = {"stores": n,
                "within1": round(100 * sum(d <= 1 for d in found) / n),
                "within3": round(100 * sum(d <= 3 for d in found) / n),
                "median": round(found[n // 2], 1) if len(found) > n // 2 else None}  # stores with nothing within ~20 mi count as farther
    out.append({**c, "total": sum(by_state.values()), "byState": dict(by_state.most_common()), "nearFree": near})
    print(f'{c["slug"]}: {sum(by_state.values())} US stores in {len(by_state)} states; free air nearby: {near}')
(ROOT / "src/data/paid_chains.json").write_text(json.dumps(out, ensure_ascii=False))
