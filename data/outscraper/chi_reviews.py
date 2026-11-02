import json, time, urllib.parse, urllib.request
P = json.load(open("data/outscraper/chi_places.json"))
ids = [p["place_id"] for p in P]
res = {}
for i in range(0, len(ids), 20):
    batch = ids[i:i + 20]
    qs = [("query", x) for x in batch] + [("reviewsLimit", 8), ("reviewsQuery", "free air"), ("sort", "newest"), ("async", "false"), ("fields", "place_id,name,reviews_data")]
    url = "https://api.app.outscraper.com/maps/reviews-v3?" + urllib.parse.urlencode(qs)
    for attempt in range(3):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=600))
            for r in d["data"]:
                if isinstance(r, dict) and r.get("place_id"):
                    res[r["place_id"]] = r.get("reviews_data") or []
            print(i + len(batch), "done; with matches:", sum(1 for v in res.values() if v), flush=True)
            break
        except Exception as e:
            print(i, "retry", e, flush=True); time.sleep(5)
json.dump(res, open("data/outscraper/chi_reviews_raw.json", "w"))
