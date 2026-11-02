"""Newest 20 Google reviews for Chicago-area places not already on the site (Outscraper). Raw output stays local."""
import json, math, time, urllib.parse, urllib.request
TYPES = {"Gas station", "Convenience store", "Car wash", "Tire shop", "Auto repair shop", "Oil change service", "Diesel fuel supplier"}
P = [p for p in json.load(open("data/outscraper/chi_places.json")) if p.get("type") in TYPES and p.get("latitude")]
L = json.load(open("src/data/locations.json"))
def dist(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))
todo = [p for p in P if not any(abs(r["lat"] - p["latitude"]) < .003 and abs(r["lon"] - p["longitude"]) < .004 and dist((r["lat"], r["lon"]), (p["latitude"], p["longitude"])) < 120 for r in L)]
print(len(P), "places,", len(todo), "not on the site yet", flush=True)
out = {}
try:
    out = json.load(open("data/outscraper/chi_reviews_raw.json"))
except Exception:
    pass
todo = [p for p in todo if p["place_id"] not in out]
for i in range(0, len(todo), 10):
    batch = todo[i:i + 10]
    qs = [("query", p["place_id"]) for p in batch] + [("reviewsLimit", 20), ("sort", "newest"), ("async", "false")]
    url = "https://api.app.outscraper.com/maps/reviews-v3?" + urllib.parse.urlencode(qs)
    for attempt in range(3):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=900))
            for r in d["data"]:
                r = r[0] if isinstance(r, list) and r else r
                if isinstance(r, dict) and r.get("place_id"):
                    out[r["place_id"]] = [{"t": x.get("review_text") or "", "d": x.get("review_datetime_utc"), "a": x.get("author_id") or x.get("author_title")} for x in (r.get("reviews_data") or [])]
            json.dump(out, open("data/outscraper/chi_reviews_raw.json", "w"))
            print(i + len(batch), "done", flush=True)
            break
        except Exception as e:
            print(i, "retry", e, flush=True); time.sleep(10)
print("places with reviews:", sum(1 for v in out.values() if v))
