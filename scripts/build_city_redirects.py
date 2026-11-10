"""Keep old city page addresses working when a town drops below 3 spots (and loses its page).

Every city page we've ever published is remembered in data/city_pages_published.json. When one no longer has a page,
vercel.json gets a permanent (301) redirect from it to its state page, so visitors and Google get a useful page
instead of "not found". If the town gets its page back, the redirect is removed.
Runs at the end of `npm run data`. First run: python3 scripts/build_city_redirects.py --seed-from-git
"""
import json, re, subprocess, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEEN = ROOT / "data/city_pages_published.json"
VERCEL = ROOT / "vercel.json"
STATES = json.loads((ROOT / "src/data/meta.json").read_text())["states"]
slugify = lambda s: re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", s.lower()))


def city_pages(locs):
    """Same rule as cityPages in src/lib/data.ts: 3+ listings with the same citySlug."""
    n = Counter(r["citySlug"] for r in locs if r.get("citySlug"))
    state = {r["citySlug"]: r["state"] for r in locs if r.get("citySlug")}
    return {s: state[s] for s, c in n.items() if c >= 3}


def current():
    locs = json.loads((ROOT / "src/data/locations.json").read_text())
    osm = ROOT / "src/data/osm_stations.json"
    if osm.exists():
        locs += json.loads(osm.read_text())["stations"]
    return city_pages(locs)


def from_git():
    """City pages in earlier versions of the data (only commits that changed locations.json)."""
    out = {}
    commits = subprocess.run(["git", "log", "--format=%H", "--", "src/data/locations.json"], cwd=ROOT,
                             capture_output=True, text=True).stdout.split()
    for c in commits:
        try:
            locs = json.loads(subprocess.run(["git", "show", f"{c}:src/data/locations.json"], cwd=ROOT,
                                             capture_output=True, text=True).stdout)
            osm = subprocess.run(["git", "show", f"{c}:src/data/osm_stations.json"], cwd=ROOT, capture_output=True, text=True)
            if osm.returncode == 0:
                locs += json.loads(osm.stdout)["stations"]
        except ValueError:
            continue
        out.update(city_pages(locs))
    return out


def main():
    seen = json.loads(SEEN.read_text()) if SEEN.exists() else {}
    if "--seed-from-git" in sys.argv:
        seen.update(from_git())
    now = current()
    seen.update(now)
    SEEN.write_text(json.dumps(dict(sorted(seen.items())), indent=0))
    gone = {s: st for s, st in seen.items() if s not in now and st in STATES}
    cfg = json.loads(VERCEL.read_text())
    keep = [r for r in cfg.get("redirects", []) if not r.get("source", "").startswith("/cities/")]
    city = []
    for s, st in sorted(gone.items()):
        dest = f"/states/{slugify(STATES[st])}/"
        city.append({"source": f"/cities/{s}", "destination": dest, "permanent": True})
        city.append({"source": f"/cities/{s}/", "destination": dest, "permanent": True})
    cfg["redirects"] = keep + city
    VERCEL.write_text(json.dumps(cfg, indent=2) + "\n")
    print(f"city pages: {len(now)} now, {len(seen)} ever published, {len(gone)} redirected to their state page")


if __name__ == "__main__":
    main()
