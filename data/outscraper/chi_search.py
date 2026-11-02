import json, time, urllib.parse, urllib.request
AREAS = ["Loop, Chicago", "Lincoln Park, Chicago", "Lakeview, Chicago", "Logan Square, Chicago", "Uptown, Chicago", "Rogers Park, Chicago",
         "Pilsen, Chicago", "Hyde Park, Chicago", "Chatham, Chicago", "Little Village, Chicago", "Austin, Chicago", "Jefferson Park, Chicago",
         "Portage Park, Chicago", "Garfield Ridge, Chicago", "Beverly, Chicago", "Evanston", "Skokie", "Oak Park", "Cicero", "Oak Lawn",
         "Des Plaines", "Elmhurst"]
out = {}
for a in AREAS:
    q = f"gas station free air, {a}, IL"
    url = "https://api.app.outscraper.com/maps/search-v3?" + urllib.parse.urlencode({"query": q, "limit": 30, "async": "false"})
    for attempt in range(3):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=300))
            rows = d["data"][0]
            for r in rows:
                if r.get("place_id"):
                    out[r["place_id"]] = r
            print(a, len(rows), "total", len(out), flush=True)
            break
        except Exception as e:
            print(a, "retry", e, flush=True); time.sleep(5)
json.dump(list(out.values()), open("data/outscraper/chi_places.json", "w"))
