"""Monthly data refresh: newest store lists, EV chargers and gas prices, then rebuild.

Usage:
  python3 scripts/refresh_data.py              # everything (Wawa's own locator takes ~30-40 min)
  python3 scripts/refresh_data.py --skip-wawa  # keep the current Wawa file

Afterwards:
  1. Re-check the chain policies this script lists as due (edit scripts/chains.json: policy, sources, checked).
  2. npm run build, look over the site, commit and push.
  3. Once the deploy is live: npm run indexnow
"""
import json
import subprocess
import sys
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = json.loads((ROOT / "scripts/chains.json").read_text())
RAW = ROOT / "data/raw"

# Some data hosts refuse Python's default user agent (403), so send a plain one for every download.
_opener = urllib.request.build_opener()
_opener.addheaders = [("User-Agent", "freeairfortires.com monthly data refresh")]
urllib.request.install_opener(_opener)


def run(cmd):
    print("$", cmd, flush=True)
    subprocess.run(cmd, shell=True, check=True, cwd=ROOT)


def main():
    latest = json.load(urllib.request.urlopen("https://data.alltheplaces.xyz/runs/latest.json", timeout=60))
    run_id = latest["run_id"]
    print(f"All the Places run {run_id} (finished {latest.get('end_time', '?')})")

    spiders = set(CFG["state_law_spiders"])
    for group in ("chains", "paid_chains"):
        for c in CFG.get(group, []):
            # wawa_full comes from fetch_wawa.py; outscraper_* files are one-time paid pulls (scripts/import_outscraper.py)
            spiders.update(s for s in c.get("spiders", []) if s not in ("wawa_full", "big_brand_tire_us", "tsunami_express_us", "dash_car_wash_us", "clearwave_express_us", "zoom_express_us") and not s.startswith("outscraper_"))

    failed = []
    for s in sorted(spiders):
        url = f"https://alltheplaces-data.openaddresses.io/runs/{run_id}/output/{s}.geojson"
        tmp = RAW / f"{s}.geojson.new"
        try:
            urllib.request.urlretrieve(url, tmp)
            n = len(json.loads(tmp.read_text())["features"])
            old = RAW / f"{s}.geojson"
            prev = len(json.loads(old.read_text())["features"]) if old.exists() else 0
            # Guard against a broken spider run wiping out a chain.
            if prev and n < prev * 0.7:
                print(f"  ! {s}: {n} features vs {prev} before; keeping the old file")
                tmp.unlink()
                failed.append(s)
                continue
            tmp.replace(old)
            print(f"  {s}: {n} (was {prev})")
        except Exception as e:  # noqa: BLE001
            print(f"  ! {s}: {e}; keeping the old file")
            tmp.unlink(missing_ok=True)
            failed.append(s)

    run(f"bash scripts/download_amenity_data.sh {run_id}")
    if "--skip-wawa" not in sys.argv:
        run("python3 scripts/fetch_wawa.py")
    # Public bike pumps from OpenStreetMap. Keep last month's file if the Overpass servers are down.
    try:
        run("python3 scripts/fetch_bike_pumps.py")
    except subprocess.CalledProcessError:
        print("  ! bike pumps: Overpass failed; keeping the old file")
        failed.append("osm_bike_pumps")
    # Independent gas stations in CA/CT from OpenStreetMap. Keep last month's file if Overpass is down.
    try:
        run("python3 scripts/fetch_osm_fuel.py")
    except subprocess.CalledProcessError:
        print("  ! CA/CT gas stations: Overpass failed; keeping the old file")
        failed.append("osm_fuel_law_states")
    # Tsunami Express car washes from its own site (not in All the Places).
    try:
        run("python3 scripts/fetch_tsunami.py")
    except subprocess.CalledProcessError:
        print("  ! Tsunami Express: location pages failed; keeping the old file")
        failed.append("tsunami_express_us")
    # Big Brand Tire's own store pages (All the Places' spider for it is broken).
    try:
        run("python3 scripts/fetch_big_brand.py")
    except subprocess.CalledProcessError:
        print("  ! Big Brand Tire: store pages failed; keeping the old file")
        failed.append("big_brand_tire_us")
    # Air machines volunteers tagged as free (amenity=compressed_air, fee=no).
    try:
        run("python3 scripts/fetch_osm_air.py")
    except subprocess.CalledProcessError:
        print("  ! free air machines: Overpass failed; keeping the old file")
        failed.append("osm_compressed_air")
    run("npm run data")
    # Look up addresses for newly mapped stations (1 a second), then rebuild with them.
    run("python3 scripts/fill_osm_addresses.py")
    run("npm run data")
    run("npm run highway")
    run("npm run map-image")

    today = date.today()
    due = []
    for c in CFG["chains"]:
        y, m = map(int, c["checked"].split("-")[:2])
        if (today.year - y) * 12 + today.month - m >= 1:
            due.append(f'{c["name"]} (checked {c["checked"]})')
    for c in CFG.get("paid_chains", []):
        y, m = map(int, c["checked"].split("-")[:2])
        if (today.year - y) * 12 + today.month - m >= 3:
            due.append(f'{c["name"]} [no-policy page] (checked {c["checked"]})')

    print("\nDone.")
    if failed:
        print("Kept old data for:", ", ".join(failed))
    print("Policies due for a re-check:" if due else "No policies due for a re-check.")
    for d in due:
        print("  -", d)
    print("Every few months: re-count the other free air maps and update src/lib/compare.ts (the 'largest free air map' claim).")
    print("Next: npm run build, review, commit, push; after the deploy is live: npm run indexnow")


if __name__ == "__main__":
    main()
