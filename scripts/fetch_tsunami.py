"""Tsunami Express Car Wash locations from the chain's own site -> data/raw/tsunami_express_us.geojson (ATP-style).

Not in All the Places. Reads each location page linked from tsunamiexpress.com/locations/. The homepage says every
wash comes with "complimentary self-service air for your tires", but only some location pages repeat it (12 of 76 in
Nov 2026), so the chain is listed as "reported" (ask). Addresses are placed on the map with the US Census geocoder
(public domain). One request a second.
"""
import json, re, time, urllib.parse, urllib.request
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/raw/tsunami_express_us.geojson"
UA = {"User-Agent": "Mozilla/5.0 (compatible; freeairfortires.com store list; https://www.freeairfortires.com/about/)"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode("utf-8", "replace")


def geocode(addr):
    q = urllib.parse.urlencode({"address": addr, "benchmark": "Public_AR_Current", "format": "json"})
    m = json.loads(get(f"https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?{q}"))["result"]["addressMatches"]
    if m:
        return m[0]["coordinates"]["y"], m[0]["coordinates"]["x"]
    # New roads the Census file doesn't have yet: try OpenStreetMap's Nominatim (1 request a second).
    time.sleep(1.1)
    r = json.loads(get("https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": addr, "format": "json", "limit": 1, "countrycodes": "us"})))
    return (float(r[0]["lat"]), float(r[0]["lon"])) if r else None


def main():
    urls = sorted(set(re.findall(r"https://www\.tsunamiexpress\.com/locations/[a-z0-9-]+/", get("https://www.tsunamiexpress.com/locations/"))))
    feats, skipped = [], {"no address": 0, "not on the map": 0}
    for u in urls:
        time.sleep(1)
        h = get(u)
        text = re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S))))
        says_air = bool(re.search(r"tire (inflation|inflator|air)|air for your tires", text, re.I))
        m = re.search(r'address"><p>([^<]+)</p>', h)
        if not m:
            skipped["no address"] += 1
            continue
        addr = unescape(m.group(1)).strip()
        p = re.fullmatch(r"(.+?),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5})?.*", addr)
        if not p:
            skipped["no address"] += 1
            continue
        here = geocode(addr)
        if not here:
            skipped["not on the map"] += 1
            print("  ! not geocoded:", addr, flush=True)
            continue
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(here[1], 6), round(here[0], 6)]},
                      "properties": {"ref": u, "amenity": "car_wash", "brand": "Tsunami Express", "name": "Tsunami Express Car Wash",
                                     "addr:street_address": p.group(1), "addr:city": p.group(2), "addr:state": p.group(3),
                                     "addr:postcode": p.group(4) or "", "website": u, "@spider": "tsunami_express_us",
                                     "compressed_air": "yes" if says_air else ""}})
    OUT.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
    print(f"Tsunami Express: {len(feats)} of {len(urls)} locations ({sum(1 for f in feats if f['properties']['compressed_air'])} pages mention tire air) -> {OUT}; skipped {skipped}")


if __name__ == "__main__":
    main()
