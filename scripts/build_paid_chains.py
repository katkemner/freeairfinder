"""Store counts by state for big chains WITHOUT a free-air policy (scripts/chains.json "paid_chains").
Writes src/data/paid_chains.json, used by the "Does X have free air?" pages."""
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = json.loads((ROOT / "scripts/chains.json").read_text())
US = set(json.loads((ROOT / "src/data/meta.json").read_text())["states"])

out = []
for c in CFG["paid_chains"]:
    by_state = Counter()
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
    out.append({**c, "total": sum(by_state.values()), "byState": dict(by_state.most_common())})
    print(f'{c["slug"]}: {sum(by_state.values())} US stores in {len(by_state)} states')
(ROOT / "src/data/paid_chains.json").write_text(json.dumps(out, ensure_ascii=False))
