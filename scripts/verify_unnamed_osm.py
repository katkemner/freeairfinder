"""Check unnamed OpenStreetMap gas stations in CA/CT against Google Maps (Outscraper) before listing them.

A station is confirmed only if Google Maps shows an OPERATIONAL place of type "Gas station" within 120 m of the mapped
point that isn't a cardlock/fleet site. Only the yes/no result is kept (data/raw/osm_unnamed_verified.json), not
Google's names or details, so the OpenStreetMap files keep their own license.

Usage: python3 scripts/verify_unnamed_osm.py   (needs data/raw/osm_unnamed_candidates.json from build_osm_stations.py
and addresses from fill_osm_addresses.py). Stops if the Outscraper balance falls below MIN_BALANCE.
Then run: npm run data
"""
import json, math, re, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAND = ROOT / "data/raw/osm_unnamed_candidates.json"
ADDR = ROOT / "data/raw/osm_station_addresses.json"
OUT = ROOT / "data/raw/osm_unnamed_verified.json"
API = "https://api.app.outscraper.com"
MIN_BALANCE = 6.0  # keep enough credit for other jobs
FLEET = re.compile(r"cardlock|card lock|fleet|\bcfn\b|pacific pride|commercial fuel|fuel depot|truck stop only", re.I)
STATE = {"CA": "CA", "CT": "CT"}


def dist_m(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def get(url):
    return json.load(urllib.request.urlopen(url, timeout=900))


def main():
    cands = json.loads(CAND.read_text())
    addr = json.loads(ADDR.read_text()) if ADDR.exists() else {}
    done = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = [c for c in cands if c["osm"] not in done]
    print(f"{len(cands)} candidates, {len(todo)} to check", flush=True)
    month = time.strftime("%Y-%m")
    for i in range(0, len(todo), 20):
        bal = get(f"{API}/profile/balance").get("balance", 0)
        if bal < MIN_BALANCE:
            print(f"stopping: balance ${bal:.2f}", flush=True)
            break
        batch = todo[i:i + 20]
        queries = []
        for c in batch:
            a = addr.get(c["osm"], {})
            street = " ".join(x for x in (a.get("house_number"), a.get("road")) if x)
            town = a.get("city") or a.get("town") or a.get("village") or a.get("hamlet") or ""
            where = ", ".join(x for x in (street, town, STATE[c["state"]]) if x)
            queries.append(f"gas station near {where}" if street or town else f"gas station near {c['lat']},{c['lon']}")
        qs = [("query", q) for q in queries] + [("limit", 3), ("async", "false"),
              ("fields", "name,type,subtypes,business_status,latitude,longitude")]
        for attempt in range(3):
            try:
                data = get(f"{API}/maps/search-v3?" + urllib.parse.urlencode(qs))["data"]
                break
            except Exception as e:  # noqa: BLE001
                print("  retry", e, flush=True)
                time.sleep(10)
        else:
            continue
        for c, rows in zip(batch, data):
            ok = False
            for r in rows or []:
                if not isinstance(r, dict) or r.get("latitude") is None:
                    continue
                gas = r.get("type") == "Gas station" or "Gas station" in (r.get("subtypes") or "")
                if gas and r.get("business_status") == "OPERATIONAL" and not FLEET.search(r.get("name") or "") \
                        and dist_m((c["lat"], c["lon"]), (r["latitude"], r["longitude"])) <= 120:
                    ok = True
                    break
            done[c["osm"]] = {"ok": ok, "checked": month}
        OUT.write_text(json.dumps(done))
        print(f"  {min(i + 20, len(todo))}/{len(todo)} checked, {sum(1 for v in done.values() if v['ok'])} confirmed", flush=True)
    print("done:", sum(1 for v in done.values() if v["ok"]), "confirmed of", len(done))


if __name__ == "__main__":
    main()
