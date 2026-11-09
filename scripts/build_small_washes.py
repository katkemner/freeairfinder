"""Small car wash chains whose own sites say tire air is free with a wash -> data/raw/<spider>.geojson (ATP-style).

Checked by hand in Nov 2026 (addresses copied from each chain's own location pages; re-check them now and then):
- DASH Car Wash (AZ/NV): "free tire air, vacuums, and microfiber cloths" (dashcarwash.com/about-us/)
- Clearwave Express (IL/MI): "VACUUMS + TOWELS + MATS + AIR GUNS + TIRE AIR = $0.00, EVERY WASH" (clearwavecarwash.com)
- Zoom Express (FL): "complimentary tire air service" (zoomexpresscarwash.com)
Placed on the map with the US Census geocoder (public domain), falling back to OpenStreetMap's Nominatim.
"""
import json, re, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = {"User-Agent": "Mozilla/5.0 (compatible; freeairfortires.com store list; https://www.freeairfortires.com/about/)"}
CHAINS = {
    "dash_car_wash_us": ("DASH Car Wash", "https://dashcarwash.com/car-wash-locations/", [
        "1075 S Watson Rd, Buckeye, AZ 85326", "10759 W Olive Ave, Peoria, AZ 85345", "11281 S Eastern Ave, Henderson, NV 89052",
        "11516 W Bell Rd, Surprise, AZ 85376", "14057 W Waddell Rd, Surprise, AZ 85379", "1411 S Country Club Dr, Mesa, AZ 85210",
        "16205 W Bell Rd, Surprise, AZ 85374", "1726 N Country Club Dr, Mesa, AZ 85201", "1931 N Pebblecreek Pkwy, Goodyear, AZ 85395",
        "20168 N John Wayne Pkwy, Maricopa, AZ 85139", "2710 E Desert Inn Rd, Las Vegas, NV 89121", "2831 E Indian School Rd, Phoenix, AZ 85016",
        "2930 W Craig Rd, North Las Vegas, NV 89032", "3130 N Martin Luther King Blvd, Las Vegas, NV 89030", "3676 S Val Vista Dr, Gilbert, AZ 85297",
        "4130 S Jones Blvd, Las Vegas, NV 89103", "5140 W Cheyenne Ave, Las Vegas, NV 89108", "6750 W Flamingo Rd, Las Vegas, NV 89103",
        "8250 W Glendale Ave, Glendale, AZ 85303", "840 N Estrella Pkwy, Goodyear, AZ 85338", "9280 S Rainbow Blvd, Las Vegas, NV 89139"]),
    "clearwave_express_us": ("Clearwave Express Car Wash", "https://clearwavecarwash.com/locations/", [
        "12121 S Pulaski Rd, Alsip, IL 60803", "3727 Dix Hwy, Lincoln Park, MI 48146", "28900 Groesbeck Hwy, Roseville, MI 48066",
        "1639 E Main St, St. Charles, IL 60174", "27145 Eureka Rd, Taylor, MI 48180"]),
    "zoom_express_us": ("Zoom Express Car Wash", "https://www.zoomexpresscarwash.com/locations/", [
        "6525 E Colonial Dr, Orlando, FL 32807", "160 Candace Dr, Maitland, FL 32751", "3831 W 1st St, Sanford, FL 32771"]),
}


def get(url):
    return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read())


def geocode(addr):
    m = get("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?" + urllib.parse.urlencode(
        {"address": addr, "benchmark": "Public_AR_Current", "format": "json"}))["result"]["addressMatches"]
    if m:
        return m[0]["coordinates"]["y"], m[0]["coordinates"]["x"]
    time.sleep(1.1)
    r = get("https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": addr, "format": "json", "limit": 1, "countrycodes": "us"}))
    return (float(r[0]["lat"]), float(r[0]["lon"])) if r else None


def main():
    for spider, (name, src, addrs) in CHAINS.items():
        feats = []
        for a in addrs:
            here = geocode(a)
            if not here:
                print("  ! not geocoded:", a)
                continue
            street, city, rest = [x.strip() for x in a.split(",")]
            st, zipc = rest.split()
            feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(here[1], 6), round(here[0], 6)]},
                          "properties": {"ref": f"{spider}-{re.sub('[^a-z0-9]+', '-', a.lower())}", "amenity": "car_wash", "brand": name, "name": name,
                                         "addr:street_address": street, "addr:city": city, "addr:state": st, "addr:postcode": zipc,
                                         "website": src, "@spider": spider}})
            time.sleep(0.5)
        (ROOT / f"data/raw/{spider}.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
        print(f"{name}: {len(feats)} of {len(addrs)}")


if __name__ == "__main__":
    main()
