"""Find stores missing from a chain's one-time Google Maps pull (Outscraper) by searching city by city.

A search for a whole state stops at about 120-180 results, so big states came up short (Texas: 176 of about 250
Firestones). This searches the chain name near the biggest towns in each state, spread at least 30 km apart, and
appends the results to the chain's pull file. Then rebuild it with scripts/import_outscraper.py, which keeps only
open stores whose Google name matches the chain exactly and drops duplicates.

Usage: python3 scripts/fill_chain_gaps.py "<search name>" <pull.json> [per_town_limit]
"""
import json, math, sys, time, urllib.parse, urllib.request
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.app.outscraper.com"
FIELDS = "name,type,address,street,city,state_code,postal_code,latitude,longitude,business_status,working_hours,phone,website,place_id"


def dist_km(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def towns_to_search(pull):
    """Per state: the towns with the most listings on the site, at least 30 km apart, about one per 8 known stores."""
    per_state = Counter(r.get("state_code") for r in {r["place_id"]: r for r in pull if r.get("place_id")}.values())
    locs = json.loads((ROOT / "src/data/locations.json").read_text())
    towns = defaultdict(lambda: [0, 0.0, 0.0])
    for r in locs:
        if r["city"]:
            t = towns[(r["city"], r["state"])]
            t[0] += 1; t[1] += r["lat"]; t[2] += r["lon"]
    by_state = defaultdict(list)
    for (city, st), (n, la, lo) in towns.items():
        by_state[st].append((n, city, (la / n, lo / n)))
    out = []
    for st, n_known in per_state.items():
        if not st:
            continue
        k = max(2, round(n_known / 8))
        picked = []
        for n, city, here in sorted(by_state[st], reverse=True):
            if all(dist_km(here, p[2]) > 30 for p in picked):
                picked.append((city, st, here))
            if len(picked) >= k:
                break
        out += picked
    return out


def main():
    name, pull_path = sys.argv[1], Path(sys.argv[2])
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 15
    pull = json.loads(pull_path.read_text())
    have = {r.get("place_id") for r in pull}
    queries = [f"{name} near {city}, {st}" for city, st, _ in towns_to_search(pull)]
    print(f"{len(queries)} searches, up to {len(queries) * limit} results", flush=True)
    new = 0
    for i in range(0, len(queries), 15):
        batch = queries[i:i + 15]
        qs = [("query", q) for q in batch] + [("limit", limit), ("async", "false"), ("fields", FIELDS)]
        for attempt in range(3):
            try:
                data = json.load(urllib.request.urlopen(f"{API}/maps/search-v3?" + urllib.parse.urlencode(qs), timeout=900))["data"]
                break
            except Exception as e:  # noqa: BLE001
                print("  retry", e, flush=True)
                time.sleep(10)
        else:
            continue
        for rows in data:
            for r in rows or []:
                if isinstance(r, dict) and r.get("place_id") and r["place_id"] not in have:
                    have.add(r["place_id"])
                    pull.append(r)
                    new += 1
        pull_path.write_text(json.dumps(pull))
        print(f"  {min(i + 15, len(queries))}/{len(queries)} searched, {new} new results", flush=True)
    print("done:", new, "new results added to", pull_path)


if __name__ == "__main__":
    main()
