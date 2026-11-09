"""Big Brand Tire & Service stores from the chain's own site -> data/raw/big_brand_tire_us.geojson (ATP-style).

All the Places' spider for Big Brand is broken (0 stores in the Oct 2026 run), so this reads the store pages listed
in bigbrandtire.com's sitemap. Each store page carries schema.org data (address, map point, hours, phone). A store is
kept only if its own page lists "Tire Pressure Check" as "Free". One request a second.
"""
import json, re, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/big_brand_tire_us.geojson"
UA = {"User-Agent": "Mozilla/5.0 (compatible; freeairfortires.com store list; https://www.freeairfortires.com/about/)"}
DAY = {"Monday": "Mo", "Tuesday": "Tu", "Wednesday": "We", "Thursday": "Th", "Friday": "Fr", "Saturday": "Sa", "Sunday": "Su"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode("utf-8", "replace")


def hours(spec):
    by_day = {}
    for s in spec or []:
        days = s.get("dayOfWeek") or []
        for d in days if isinstance(days, list) else [days]:
            d = d.rsplit("/", 1)[-1]
            if d in DAY and s.get("opens") and s.get("closes"):
                by_day[DAY[d]] = f"{s['opens'][:5]}-{s['closes'][:5]}"
    order = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
    return "; ".join(f"{d} {by_day[d]}" for d in order if d in by_day)


def main():
    urls = re.findall(r"<loc>([^<]+)</loc>", get("https://www.bigbrandtire.com/sitemap/locations.xml"))
    urls = [u for u in urls if re.search(r"/locations/[^/]+$", u) and not u.endswith("-directory")]
    feats, skipped, seen = [], {"no free check": 0, "not a store page": 0}, set()
    for i, u in enumerate(urls):
        time.sleep(1)
        try:
            h = get(u)
        except Exception as e:  # noqa: BLE001
            print("  !", u, e, flush=True)
            continue
        shop = None
        for m in re.finditer(r"<script[^>]*application/ld\+json[^>]*>(.*?)</script>", h, re.S):
            try:
                j = json.loads(m.group(1))
            except ValueError:
                continue
            for it in j if isinstance(j, list) else j.get("@graph", [j]):
                if isinstance(it, dict) and it.get("@type") in ("TireShop", "AutoRepair") and it.get("geo"):
                    shop = it
        if not shop:
            skipped["not a store page"] += 1
            continue
        text = re.sub(r"<[^>]+>", " ", h)
        if not re.search(r"Tire Pressure Check\s+Free", text):
            skipped["no free check"] += 1
            continue
        a = shop["address"]
        key = (a.get("streetAddress"), a.get("postalCode", "")[:5])
        if key in seen:
            continue
        seen.add(key)
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [shop["geo"]["longitude"], shop["geo"]["latitude"]]},
                      "properties": {"ref": u, "shop": "tyres", "brand": "Big Brand Tire & Service", "name": "Big Brand Tire & Service",
                                     "addr:street_address": a.get("streetAddress", ""), "addr:city": a.get("addressLocality", ""),
                                     "addr:state": a.get("addressRegion", ""), "addr:postcode": a.get("postalCode", "")[:5],
                                     "phone": shop.get("telephone", ""), "opening_hours": hours(shop.get("openingHoursSpecification")),
                                     "website": u, "@spider": "big_brand_tire_us"}})
        if i % 25 == 24:
            print(f"  {i + 1}/{len(urls)} pages, {len(feats)} stores", flush=True)
    OUT.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
    print(f"Big Brand: {len(feats)} stores with a free pressure check -> {OUT}; skipped {skipped}")


if __name__ == "__main__":
    main()
