# Free Air for Tires (freeairfortires.com)

A directory of places with free air for tires: gas stations and tire shops with a free-air policy, plus gas stations in states that require free air by law (California, Connecticut).

- **9,399 locations**, 13 chains, 51 states and DC
- **1,014 pages**: locator homepage, 13 chain pages ("Does Sheetz have free air?"), 51 state pages, 943 city pages, free-air law page, about, report, privacy
- Static site (Astro). No database or server needed to launch.

> **SEO rules:** see `CLAUDE.md` (main keyword ownership, page titles, link wording). Follow them for every change.

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # outputs dist/
```

## Before launch: edit `src/config.ts`

| Setting | What to put |
|---|---|
| `name`, `url` | Your brand and domain (also update `site` in `astro.config.mjs` and the sitemap line in `public/robots.txt`) |
| `contactEmail` | An inbox you check |
| `reportFormUrl` | Optional: a Tally / Google Form for "report a change" (otherwise it opens an email) |
| `amazonTag` | Your Amazon Associates tag. The "portable tire inflator" box only shows once this is set. |
| `confirmEndpoint` | Optional: a URL that accepts a JSON POST for "Is it working?" reports (Formspree, Zapier webhook, Supabase function). Blank = reports open a pre-filled email. |
| `routerUrl` | Directions server for the route planner. The default OSRM demo server is for testing only; use a hosted OSRM, Stadia Maps, or your own before real traffic. |

## Deploy (Vercel, free tier)

1. Push this folder to a GitHub repo.
2. In Vercel: **New Project → import the repo**. It detects Astro automatically (build `npm run build`, output `dist`).
3. Add your domain in Vercel → Domains, then point your registrar's DNS at Vercel.
4. Submit `https://yourdomain.com/sitemap-index.xml` in Google Search Console.

## Where the data comes from

| Data | Source | License |
|---|---|---|
| Store locations, addresses, hours | [All the Places](https://www.alltheplaces.xyz/) (chains' own store locators) | CC0, no attribution required (credited anyway) |
| Independent gas stations in CA and CT (free-air-law states) | [OpenStreetMap](https://www.openstreetmap.org/) via Overpass (`scripts/fetch_osm_fuel.py`, `build_osm_stations.py`; addresses filled by Nominatim, `fill_osm_addresses.py`) | ODbL: kept in their own files (`src/data/osm_stations.json`, `public/data/osmgas.json`), credited in the footer and About page |
| ZIP and town search | [GeoNames postal codes](https://www.geonames.org/) | CC BY 4.0, credit required (in footer) |
| Map tiles | OpenStreetMap | Free for light use. **Before you get real traffic, switch to a tile provider** (MapTiler, Stadia, Protomaps) in `src/components/Map.astro` and `src/pages/index.astro`. OSM's servers don't allow heavy commercial use. |
| Chain free-air policies and state laws | Researched by hand, see `scripts/chains.json` (each has sources and a "checked" date) | |

## Refresh the data (monthly)

```bash
npm run refresh            # newest All the Places run, EV chargers, gas prices, Wawa locator, rebuild, highway check
npm run refresh -- --skip-wawa   # faster: keep the current Wawa file
```

America's Tire, Firestone, Goodyear Auto Service, Pep Boys, Tires Plus and Just Tires are not in All the Places. They come from a one-time paid Outscraper (Google Maps) pull saved in `data/outscraper/`; `refresh` leaves them alone. To rebuild them: `python3 scripts/import_outscraper.py firestone "Firestone Complete Auto Care" data/outscraper/pull_firestone.json` (same for `americas-tire` / `goodyear`).

The script keeps the old file for any chain whose new download looks broken (30%+ fewer stores), then lists the
chain policies that are due for a re-check. Update `policy`, `sources` and `checked` in `scripts/chains.json`,
then `npm run build`, commit and push. Once the deploy is live, run `npm run indexnow` so Bing picks up the changes. It sends only pages that changed since the last run (Bing asks for "streaming", not batch mode): new and removed pages, any change on guides and the homepage, and on city, state and chain pages only a changed title, description or heading (store-hour changes and weekly dates are ignored). A normal weekly refresh sends about 100 to 150 pages. Over 200, it sends nothing and stops: check with `npm run indexnow -- --dry-run`, and use `--force` only if the changes are real. Then commit `scripts/indexnow-manifest.json`.

## Add or change a chain

Edit `scripts/chains.json`: set `spiders` (All the Places spider names), `confidence` (`confirmed` or `reported`), the `policy` text, `sources`, and `checked`. Then run `npm run data && npm run build`.

## How listings are labeled

- **Chain policy** (green): several independent sources report free air at all or most locations.
- **Reported** (amber): on free-air lists but not confirmed.
- **State law** (purple): any gas station in CA or CT. California requires it only for fuel customers, and Connecticut only during business hours at larger stations.

## "Working recently" badges (confirmations)

Reports come through the **Report** page that opens `/report/` for that exact store. Each store has a stable ID (`key`, e.g. `wawa-3fa91c`) made from its chain and coordinates, so it survives data refreshes.

Reports go to `confirmEndpoint` if set, otherwise to your email (the email includes a ready-made CSV line). Review them, then add rows to `data/confirmations.csv`:

```
key,date,result,restroom_clean,auto_psi,price_regular,source,note
wawa-3fa91c,2026-10-21,working,yes,yes,3.29,email,
sheetz-0b12aa,2026-10-19,charges,,,,email,Card reader on the machine now
```

`result` is `working`, `charges` or `not_working`. `restroom_clean` and `auto_psi` are `yes`/`no`/blank, `price_regular` is the regular price the driver saw. Columns are matched by name, and for each column the newest report that answered it wins. The email version of a report includes this line ready to paste. Then rebuild (`npm run build`).

- Newest report is **working** and less than 90 days old: blue **Working recently** badge with the date.
- Newest report is **charges** / **not working** and less than 90 days old: red warning badge with the date.
- Older than 90 days: a plain "Last checked" date.

Badges also expire in the visitor's browser, so a stale "Working recently" never shows even if you haven't rebuilt in a while.

## Amenities and filters

Listings show amenity chips, and the locator and route planner have filter chips for them:

| Chip | Where it comes from | Refresh |
|---|---|---|
| **Easy highway access · I-xx** | Store is within 0.75 mi (straight line) of a signed Interstate (FHWA National Highway System via [BTS NTAD](https://geodata.bts.gov/), public domain) **and** the driving distance store ↔ Interstate is 1.5 mi or less (checked with OSRM). 871 stores today. | `npm run highway` (only re-checks stores whose nearest Interstate changed; results cached in `data/hwy/access_cache.json`) |
| **EV charging / EV fast charging** | A charger within ~160 m from All the Places EV networks: Tesla, Electrify America, IONNA, Rivian, ChargePoint, Blink, Shell Recharge, FLO (`data/ev/`). "Fast" = fast-only network or a 50 kW+ plug. EVgo's file was empty in this run and Tesla's looks partial, so coverage isn't complete. | `bash scripts/download_amenity_data.sh`, then `npm run data` |
| **Top-rated restrooms** | Chain reputation from GasBuddy's restroom reports (2018–2019) for Wawa, QuikTrip, Kwik Trip and Sheetz (`restrooms` in `scripts/chains.json`). | edit `chains.json` |
| **Clean restrooms** | A driver report in the last 180 days (overrides the chain reputation, both ways). | `confirmations.csv` |
| **Auto-stop air (set your PSI)** | Driver reports only (last 365 days). No public data says which machines auto-stop. | `confirmations.csv` |
| **Regular $x.xx** on a listing | A driver report in the last 7 days. | `confirmations.csv` |

**Open now / closes at:** listings show live open/closed status from each store's hours, in the store's own time zone (e.g. "Open now · Closes 6 PM CDT"). Time zones come from the nearest town in the same state (`data/geo/us_city_tz.tsv`, GeoNames cities500, CC BY 4.0), so split states like TX, FL, IN, KY and TN are handled. Status updates every minute in the browser. There's an "Open now" filter on the locator and route planner.

**Gas prices:** state and city pages, search results and the route planner show the EIA weekly average for regular gas (the state's own average for CA, CO, FL, MA, MN, NY, OH, TX, WA; the regional average elsewhere). Station-by-station live prices need a licensed feed (e.g. OPIS or GasBuddy's business API). To refresh weekly (EIA publishes Mondays):

```
bash scripts/download_amenity_data.sh
npm run data && npm run build
```

## Locator behavior

- **Driving times:** after a search, the closest 40 stops are sent to the OSRM table service (`routerUrl`) and the list re-sorts by drive time, showing "7 min · 2.8 mi". If the router is unreachable it falls back to straight-line miles and says so.
- **Address + memory:** searches live in the page address (`/?q=Columbus%2C+OH&f=open`, or `/?near=1` for "near me"), so Back/Forward and sharing work. The last search is remembered on the device (for "near me", only a rounded ~1 km position) and shown on the next visit.
- **Confidence meter:** every listing shows a 5-tire meter instead of a label: 5 tires for chain policy or state law ("Free air", "Free with a fuel purchase · CA law"), 4 for usually free, 2 for sometimes free with the chain's `paid_note` (e.g. Kroger "otherwise about $1–2"), 1 when a recent driver report says it charges or is broken.
- **Map ↔ list:** tapping a card shows it on the map; tapping a pin highlights its card and scrolls the list to it.
- **Search dropdown:** cities with free air (with counts), then other towns, then ZIP codes, with keyboard support.
- **City and state pages** have the same Open now / amenity filters and a floating "Find air near me" button (links to `/?near=1`).
- **Tire pressure:** a "What PSI do I need?" box sits next to results, and `/tire-pressure/` is a full guide with FAQ markup.

## Route planner (`/route/`)

Enter a start and destination; the page gets driving directions from `routerUrl` (OSRM API), then finds every location within 0.5 / 1 / 2 / 5 miles of the route. Stops can be sorted along the route, by smallest detour, or as "Best every 50 mi" (the smallest detour in each 50-mile stretch). Detour time is an estimate (out and back at ~35 mph on roads 1.3x longer than a straight line). "Add to route" opens Google Maps with the stop as a waypoint. Routes are shareable: the URL keeps `?from=&to=&off=`.

## Ideas for next versions

1. **Collect reports in a database** (Supabase or a Zapier → Google Sheet) and generate `confirmations.csv` automatically on each deploy.
2. **More chains**: research and add more chains with free air (Casey's and Royal Farms are the strongest candidates per the Oct 2026 check; GetGo was removed after it started charging).
3. **Bike repair stations** (fix-it stands with free pumps) from OpenStreetMap `amenity=bicycle_repair_station`.
4. **Ads**: placeholders are marked with `class="ad-slot"`. Start with Google AdSense, then Mediavine or Raptive once you pass their traffic minimums.
