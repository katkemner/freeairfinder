"""Which Costco and QuickChek locations sell gas, from Google Maps (Outscraper).

Costco's and QuickChek's store lists don't say which stores have pumps, so those listings show "?" for gas.
This searches Google Maps for each chain's gas stations, state by state, and marks a listing as selling gas only when a
matching gas station is right there (Costco: within 800 m of the warehouse; QuickChek: within 150 m of the store).
Listings with no match keep "?". Only the derived yes is stored (data/raw/chain_gas_confirmed.json), not Google data.

Usage: python3 scripts/check_chain_gas.py   then: npm run data
"""
import json, math, time, urllib.parse, urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/chain_gas_confirmed.json"
API = "https://api.app.outscraper.com"
NAMES = json.loads((ROOT / "src/data/meta.json").read_text())["states"]
RULES = {
    "costco": {"query": "Costco Gas Station, {state}", "radius": 800, "is_gas": lambda r: "gas" in (r.get("name") or "").lower() or r.get("type") == "Gas station"},
    "quickchek": {"query": "QuickChek gas station, {state}", "radius": 150, "is_gas": lambda r: r.get("type") == "Gas station" or "Gas station" in (r.get("subtypes") or "")},
}


def dist_m(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def search(query, limit):
    qs = [("query", query), ("limit", limit), ("async", "false"), ("fields", "name,type,subtypes,business_status,latitude,longitude")]
    for attempt in range(3):
        try:
            return json.load(urllib.request.urlopen(f"{API}/maps/search-v3?" + urllib.parse.urlencode(qs), timeout=900))["data"][0] or []
        except Exception as e:  # noqa: BLE001
            print("  retry", e, flush=True)
            time.sleep(10)
    return []


def main():
    locs = json.loads((ROOT / "src/data/locations.json").read_text())
    out = json.loads(OUT.read_text()) if OUT.exists() else {}
    month = time.strftime("%Y-%m")
    for chain, rule in RULES.items():
        stores = [r for r in locs if r["chain"] == chain]
        per_state = Counter(r["state"] for r in stores)
        found = []
        for st, n in sorted(per_state.items()):
            rows = search(rule["query"].format(state=NAMES[st]), min(250, n * 2 + 5))
            found += [r for r in rows if isinstance(r, dict) and r.get("latitude") is not None
                      and r.get("business_status") == "OPERATIONAL" and rule["is_gas"](r)]
            print(f"  {chain} {st}: {n} stores, {len(rows)} results", flush=True)
        hits = 0
        for r in stores:
            if any(abs(g["latitude"] - r["lat"]) < 0.02 and abs(g["longitude"] - r["lon"]) < 0.02
                   and dist_m((r["lat"], r["lon"]), (g["latitude"], g["longitude"])) <= rule["radius"] for g in found):
                out[r["key"]] = {"gas": 1, "checked": month}
                hits += 1
        print(f"{chain}: {hits} of {len(stores)} sell gas (Google Maps match)", flush=True)
    OUT.write_text(json.dumps(out))


if __name__ == "__main__":
    main()
