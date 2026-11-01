"""Check which freeway-adjacent stores have quick driving access to the freeway.

Run after build_extras.py has written data/hwy/candidates.json:
  python3 scripts/check_highway_access.py [--router https://router.project-osrm.org]
For each candidate, asks an OSRM server for the driving distance store -> freeway and
freeway -> store (in batches via the table service) and caches the shorter one in
data/hwy/access_cache.json. Already-checked stores are skipped, so it's safe to re-run.
Then run build_extras.py again to apply the results.
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROUTER = sys.argv[sys.argv.index("--router") + 1] if "--router" in sys.argv else "https://router.project-osrm.org"
BATCH = 40
cands = json.loads((ROOT / "data/hwy/candidates.json").read_text())
cache_f = ROOT / "data/hwy/access_cache.json"
cache = json.loads(cache_f.read_text()) if cache_f.exists() else {}
locs = {r["key"]: r for r in json.loads((ROOT / "src/data/locations.json").read_text())}
_osm = ROOT / "src/data/osm_stations.json"
if _osm.exists():
    locs.update({r["key"]: r for r in json.loads(_osm.read_text())["stations"]})
todo = [k for k in cands if k in locs and (k not in cache or cache[k].get('pt') != cands[k]['pt'])]
print(f"{len(todo)} to check, {len(cache)} cached", flush=True)

for b in range(0, len(todo), BATCH):
    keys = todo[b:b + BATCH]
    n = len(keys)
    coords = [f"{locs[k]['lon']},{locs[k]['lat']}" for k in keys] + [f"{cands[k]['pt'][1]},{cands[k]['pt'][0]}" for k in keys]
    url = f"{ROUTER}/table/v1/driving/{';'.join(coords)}?annotations=distance"
    for attempt in range(5):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=60))
            if d.get("code") == "Ok":
                break
            raise RuntimeError(d.get("code"))
        except Exception as e:
            print("retry", b, e, flush=True)
            time.sleep(4 * (attempt + 1))
    else:
        print("giving up on batch", b, flush=True)
        continue
    m = d["distances"]
    for i, k in enumerate(keys):
        j = n + i
        vals = [v for v in (m[i][j], m[j][i]) if v is not None]
        snap = d["destinations"][j].get("distance")
        cache[k] = {"pt": cands[k]["pt"], "drive": round(min(vals) / 1609.34, 2) if vals else None, "snap_m": round(snap or 0), "snapped": d["destinations"][j].get("name", "")}
    cache_f.write_text(json.dumps(cache))
    print(f"{b + n}/{len(todo)}", flush=True)
    time.sleep(1.1)
print("done", len(cache))
