"""Independent gas stations in free-air-law states (OpenStreetMap, ODbL) -> src/data/osm_stations.json.

California and Connecticut require every gas station to provide free air, but our store lists only cover the
big brands. This adds the other stations mapped in OpenStreetMap. Kept in its own file (a separate database next
to ours, credited to OpenStreetMap), merged with the main list only when the site is built (src/lib/data.ts) and
in the browser (public/data/osmgas.json, written by build_client_data.mjs).

Leaves out: stations already on the site (any listing within 120 m), private, fleet-only, marine and airport
fuel, closed or disused stations, stations without gasoline (diesel, propane or CNG only) and stations with
no name or brand. A spot check of 25 at random (Nov 2026) found all 25 operating at the mapped spot; one had
an outdated brand name.
Also adds air machines anywhere in the US that OpenStreetMap volunteers tagged as free (amenity=compressed_air,
fee=no), unless they are private, customers-only, broken, bike-only or next to a place we already list.
Input: data/raw/osm_fuel_law_states.json (scripts/fetch_osm_fuel.py) and data/raw/osm_compressed_air.json
(scripts/fetch_osm_air.py). Needs src/data/locations.json.
"""
import json, re
from collections import Counter, defaultdict
from pathlib import Path

from build_bike_pumps import load_states, state_of, dist_m, TOWNS
from build_data import title, slug

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw/osm_fuel_law_states.json"
OUT = ROOT / "src/data/osm_stations.json"
ACACHE = ROOT / "data/raw/osm_station_addresses.json"
# Unnamed stations are only listed once Google Maps shows an open gas station at that spot (scripts/verify_unnamed_osm.py).
VERIFIED = ROOT / "data/raw/osm_unnamed_verified.json"
CANDIDATES = ROOT / "data/raw/osm_unnamed_candidates.json"
AIR = ROOT / "data/raw/osm_compressed_air.json"  # scripts/fetch_osm_air.py
HOSTS = ROOT / "data/raw/osm_air_hosts.json"  # gas stations and shops next to them (same script)
REMOVED = json.loads((ROOT / "scripts/chains.json").read_text())["removed"]  # chains that started charging
LAW_STATES = set(json.loads((ROOT / "scripts/chains.json").read_text())["state_laws"])
BAD_ACCESS = {"private", "no", "customers", "permit", "delivery", "agricultural", "forestry"}
FLEET = re.compile(r"cardlock|card lock|fleet|\bcfn\b|pacific pride|commercial fuel|fuel depot|corporation yard|"
                   r"maintenance yard|marina|harbor|airport|aviation|\bfbo\b|government|county yard|city yard", re.I)
NO_GAS = {"lpg", "cng", "lng", "hydrogen", "diesel", "HGV_diesel", "biodiesel", "adblue", "propane", "electricity", "kerosene", "GTL_diesel"}


def phone10(t):
    d = re.sub(r"\D", "", t.get("phone") or t.get("contact:phone") or "")
    d = d[1:] if len(d) == 11 and d[0] == "1" else d
    return d if len(d) == 10 else ""


def main():
    raw = json.loads(RAW.read_text())
    states = load_states()
    locs = json.loads((ROOT / "src/data/locations.json").read_text())
    grid = defaultdict(list)
    for r in locs:
        grid[(round(r["lat"], 2), round(r["lon"], 2))].append(r)

    def near(lat, lon, rows_grid, within):
        k = (round(lat, 2), round(lon, 2))
        return [o for dy in (-0.01, 0, 0.01) for dx in (-0.01, 0, 0.01)
                for o in rows_grid[(round(k[0] + dy, 2), round(k[1] + dx, 2))] if dist_m((lat, lon), (o["lat"], o["lon"])) < within]

    store_grid = defaultdict(list)
    for r in locs:
        if r["city"]:
            store_grid[(round(r["lat"], 1), round(r["lon"], 1))].append(r)
    towns = defaultdict(list)
    for line in TOWNS.read_text().splitlines():
        p = line.split("\t")
        if len(p) > 10 and p[9] and p[10]:
            towns[p[4]].append((float(p[9]), float(p[10]), p[2]))

    def town_of(st, here):
        best, bd = None, 5000
        for dy in (-0.1, 0, 0.1):
            for dx in (-0.1, 0, 0.1):
                for r in store_grid[(round(here[0] + dy, 1), round(here[1] + dx, 1))]:
                    if r["state"] == st:
                        d = dist_m(here, (r["lat"], r["lon"]))
                        if d < bd:
                            best, bd = r["city"], d
        if best:
            return best
        cand = sorted((x for x in towns[st] if abs(x[0] - here[0]) < 0.3 and abs(x[1] - here[1]) < 0.3), key=lambda x: dist_m(here, x[:2]))[:5]
        return max(set(n[2] for n in cand), key=[n[2] for n in cand].count) if cand else ""

    # Street and ZIP looked up from the station's position when the map has no address (scripts/fill_osm_addresses.py).
    acache = json.loads(ACACHE.read_text()) if ACACHE.exists() else {}

    verified = json.loads(VERIFIED.read_text()) if VERIFIED.exists() else {}
    candidates = []

    out, dropped = [], Counter()
    own = defaultdict(list)
    # Named stations first, so an unnamed point next to a named one is seen as the same station.
    items = sorted(raw["items"], key=lambda it: not (it["tags"].get("brand") or it["tags"].get("name")))
    for it in items:
        t = it["tags"]
        st = state_of(states, it["lat"], it["lon"])
        if st not in LAW_STATES:
            dropped["outside CA/CT"] += 1
            continue
        if t.get("access") in BAD_ACCESS:
            dropped["private or fleet"] += 1
            continue
        if any(k.startswith(("disused", "abandoned", "was:", "demolished", "razed")) for k in t) or t.get("disused") == "yes" or t.get("opening_hours") == "closed":
            dropped["closed or disused"] += 1
            continue
        names = " ".join(t.get(x, "") for x in ("name", "brand", "operator"))
        if FLEET.search(names) or t.get("waterway") or t.get("aeroway") or t.get("boat") == "yes" or t.get("fuel:marine") == "yes":
            dropped["fleet, marine or airport"] += 1
            continue
        if t.get("man_made") == "charge_point" or t.get("amenity_1") == "electricity":
            dropped["EV charger"] += 1
            continue
        fuels = {k.split(":", 1)[1] for k, v in t.items() if k.startswith("fuel:") and v == "yes"}
        if fuels and fuels <= NO_GAS:
            dropped["no gasoline"] += 1
            continue
        brand = (t.get("brand") or t.get("name") or "").strip()
        if len(brand) > 40:
            dropped["name too long"] += 1
            continue
        if near(it["lat"], it["lon"], grid, 120):
            dropped["already listed"] += 1
            continue
        # The same station mapped twice (pumps + shop): any OSM station within 40 m, or the same brand within 120 m.
        if any(dist_m((it["lat"], it["lon"]), (o["lat"], o["lon"])) < 40 or (brand and o["brand"].lower() == brand.lower()) for o in near(it["lat"], it["lon"], own, 120)):
            dropped["mapped twice"] += 1
            continue
        if not brand:
            # An unnamed point within 150 m of any station we list is almost always that same station.
            if near(it["lat"], it["lon"], grid, 150) or near(it["lat"], it["lon"], own, 150):
                dropped["unnamed, next to a listed station"] += 1
                continue
            if not verified.get(it["osm"], {}).get("ok"):
                candidates.append({"osm": it["osm"], "lat": it["lat"], "lon": it["lon"], "state": st})
                dropped["no name, not confirmed"] += 1
                continue
            brand = "Gas station"
        a = acache.get(it["osm"], {})
        addr = title(" ".join(x for x in (t.get("addr:housenumber"), t.get("addr:street")) if x))
        if not addr and a.get("road"):
            addr = title(" ".join(x for x in (a.get("house_number"), a["road"]) if x))
        city = title(t.get("addr:city")) or town_of(st, (it["lat"], it["lon"]))
        zipc = (t.get("addr:postcode") or a.get("postcode") or "")[:5]
        r = {
            "chain": "state-law", "brand": brand,
            "addr": addr, "city": city, "state": st, "zip": zipc if re.fullmatch(r"\d{5}", zipc) else "",
            "lat": it["lat"], "lon": it["lon"], "kind": "gas", "status": "law",
            "hours": t.get("opening_hours", ""), "url": t.get("website") or t.get("contact:website") or "",
            "phone": phone10(t), "gas": 1, "src": "osm", "osm": it["osm"],
            "key": f"osm-{it['osm']}", "citySlug": slug(f"{city}-{st}") if city else "",
        }
        own[(round(r["lat"], 2), round(r["lon"], 2))].append(r)
        out.append(r)

    def near_wide(lat, lon, within):
        k = (round(lat, 1), round(lon, 1))
        return [o for dy in (-0.1, 0, 0.1) for dx in (-0.1, 0, 0.1)
                for o in wide[(round(k[0] + dy, 1), round(k[1] + dx, 1))] if dist_m((lat, lon), (o["lat"], o["lon"])) < within]
    wide = defaultdict(list)
    for r in locs:
        wide[(round(r["lat"], 1), round(r["lon"], 1))].append(r)

    # Air machines volunteers mapped as free (amenity=compressed_air + fee=no), anywhere in the US.
    air_dropped = Counter()
    bike_ids = set()
    bp = ROOT / "src/data/bike_pumps.json"
    if bp.exists():
        bike_ids = {q["osm"] for q in json.loads(bp.read_text())["pumps"]}
    air_items = json.loads(AIR.read_text())["items"] if AIR.exists() else []
    hosts = json.loads(HOSTS.read_text())["items"] if HOSTS.exists() else []
    for it in air_items:
        t = it["tags"]
        if t.get("fee") != "no":
            continue  # paid, or nobody recorded whether it's free
        if t.get("access") in BAD_ACCESS:
            air_dropped["private or customers only"] += 1
            continue
        if any(k.startswith(("disused", "abandoned", "was:", "removed")) for k in t) or t.get("opening_hours") == "closed" \
                or re.search(r"broken|not_working|nonfunctional", " ".join(str(v) for k, v in t.items() if "status" in k)):
            air_dropped["closed or broken"] += 1
            continue
        checked = max(t.get("check_date") or "", t.get("survey:date") or "", it.get("edited") or "")
        if checked[:4] < "2021":
            air_dropped["not checked since 2020"] += 1
            continue
        if it["osm"] in bike_ids or t.get("motor_vehicle") == "no" or t.get("bicycle") == "designated":
            air_dropped["bike pump"] += 1
            continue
        st = state_of(states, it["lat"], it["lon"])
        if not st:
            air_dropped["outside the US"] += 1
            continue
        if near(it["lat"], it["lon"], grid, 150) or near(it["lat"], it["lon"], own, 150):
            air_dropped["at a place already listed"] += 1
            continue
        name = (t.get("name") or t.get("brand") or t.get("operator") or "").strip()
        if len(name) > 40 or name.lower() in ("air", "free air", "compressed air", "air pump"):
            name = ""
        # Named after the gas station or shop it stands at (nearest within 60 m, gas stations first).
        host = min((h for h in hosts if abs(h["lat"] - it["lat"]) < 0.001 and abs(h["lon"] - it["lon"]) < 0.001
                    and dist_m((h["lat"], h["lon"]), (it["lat"], it["lon"])) < 60
                    and (h["tags"].get("brand") or h["tags"].get("name"))),
                   key=lambda h: (h["tags"].get("amenity") != "fuel", dist_m((h["lat"], h["lon"]), (it["lat"], it["lon"]))), default=None)
        ht = host["tags"] if host else {}
        if not name and ht:
            name = (ht.get("brand") or ht.get("name")).strip()
            if len(name) > 40:
                name = ""
        if re.search(r"\bbike|bicycle|cycl", name, re.I) or ht.get("shop") == "bicycle":
            air_dropped["bike pump"] += 1
            continue
        if re.search(r"\baafes\b|\bnex\b|exchange|commissary|military|air force|army|naval", name, re.I) or ht.get("military") or t.get("military"):
            air_dropped["military base"] += 1
            continue
        if name and any(name.lower().startswith(x["name"].lower()) for x in REMOVED):
            air_dropped["chain now charges"] += 1
            continue
        # A chain store we list, mapped a little away from our pin: same name within 600 m.
        if name and any(name.lower()[:6] in (o["brand"] or "").lower() or (o["brand"] or "").lower()[:6] in name.lower()
                        for o in near_wide(it["lat"], it["lon"], 600) if o.get("brand")):
            air_dropped["chain store already listed"] += 1
            continue
        kind = "gas" if ht.get("amenity") == "fuel" else "tire" if ht.get("shop") in ("tyres", "car_repair") else "air"
        a = acache.get(it["osm"], {})
        addr = title(" ".join(x for x in (t.get("addr:housenumber") or ht.get("addr:housenumber"), t.get("addr:street") or ht.get("addr:street")) if x))
        if not addr and a.get("road"):
            addr = title(" ".join(x for x in (a.get("house_number"), a["road"]) if x))
        city = title(t.get("addr:city") or ht.get("addr:city")) or a.get("city") or a.get("town") or a.get("village") or town_of(st, (it["lat"], it["lon"]))
        zipc = (t.get("addr:postcode") or a.get("postcode") or "")[:5]
        r = {
            "chain": "community", "brand": name or "Free air machine",
            "addr": addr, "city": city, "state": st, "zip": zipc if re.fullmatch(r"\d{5}", zipc) else "",
            "lat": it["lat"], "lon": it["lon"], "kind": kind, "status": "chain",
            "hours": t.get("opening_hours") or ht.get("opening_hours", ""), "url": "", "phone": "", "gas": 1 if kind == "gas" else None, "src": "osm", "osm": it["osm"],
            "mapped": checked[:7] if re.match(r"20\d\d-\d\d", checked) else "",
            "key": f"osm-{it['osm']}", "citySlug": slug(f"{city}-{st}") if city else "",
        }
        # The same machine mapped twice.
        if any(o["chain"] == "community" for o in near(it["lat"], it["lon"], own, 40)):
            air_dropped["mapped twice"] += 1
            continue
        own[(round(r["lat"], 2), round(r["lon"], 2))].append(r)
        out.append(r)
    print(f"free air machines (OpenStreetMap fee=no) added: {sum(1 for r in out if r['chain'] == 'community')}; dropped {dict(air_dropped)}")

    CANDIDATES.write_text(json.dumps(candidates))
    out.sort(key=lambda r: (r["state"], r["city"], r["brand"]))
    OUT.write_text(json.dumps({"fetched": raw["fetched"], "license": "ODbL", "credit": "© OpenStreetMap contributors", "stations": out}, separators=(",", ":")))
    print(f"OSM gas stations added: {len(out)} {dict(Counter(r['state'] for r in out))}; with street address: {sum(1 for r in out if r['addr'])}; dropped {dict(dropped)}")


if __name__ == "__main__":
    main()
