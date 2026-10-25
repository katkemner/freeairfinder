# Free Air Finder

A directory of places with free air for tires: gas stations and tire shops with a free-air policy, plus gas stations in states that require free air by law (California, Connecticut).

- **9,399 locations**, 13 chains, 51 states and DC
- **1,014 pages**: locator homepage, 13 chain pages ("Does Sheetz have free air?"), 51 state pages, 943 city pages, free-air law page, about, report, privacy
- Static site (Astro). No database or server needed to launch.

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

## Deploy (Vercel, free tier)

1. Push this folder to a GitHub repo.
2. In Vercel: **New Project → import the repo**. It detects Astro automatically (build `npm run build`, output `dist`).
3. Add your domain in Vercel → Domains, then point your registrar's DNS at Vercel.
4. Submit `https://yourdomain.com/sitemap-index.xml` in Google Search Console.

## Where the data comes from

| Data | Source | License |
|---|---|---|
| Store locations, addresses, hours | [All the Places](https://www.alltheplaces.xyz/) (chains' own store locators) | CC0, no attribution required (credited anyway) |
| ZIP and town search | [GeoNames postal codes](https://www.geonames.org/) | CC BY 4.0, credit required (in footer) |
| Map tiles | OpenStreetMap | Free for light use. **Before you get real traffic, switch to a tile provider** (MapTiler, Stadia, Protomaps) in `src/components/Map.astro` and `src/pages/index.astro`. OSM's servers don't allow heavy commercial use. |
| Chain free-air policies and state laws | Researched by hand, see `scripts/chains.json` (each has sources and a "checked" date) | |

## Refresh the data

```bash
# 1. Find the latest All the Places run:
curl -s https://data.alltheplaces.xyz/runs/latest.json
# 2. Download each spider listed in scripts/chains.json (and state_law_spiders) into data/raw/:
#    https://alltheplaces-data.openaddresses.io/runs/<run_id>/output/<spider>.geojson
# 3. Rebuild:
npm run data && npm run build
```

Update `dataDate` in `scripts/build_data.py` when you refresh.

## Add or change a chain

Edit `scripts/chains.json`: set `spiders` (All the Places spider names), `confidence` (`confirmed` or `reported`), the `policy` text, `sources`, and `checked`. Then run `npm run data && npm run build`.

## How listings are labeled

- **Chain policy** (green): several independent sources report free air at all or most locations.
- **Reported** (amber): on free-air lists but not confirmed.
- **State law** (purple): any gas station in CA or CT. California requires it only for fuel customers, and Connecticut only during business hours at larger stations.

## Ideas for next versions

1. **User reports with dates** ("confirmed free on Oct 2026"). Add Supabase plus a small form, and show "last confirmed" on each listing. Fresh data is the main way to beat the competitor.
2. **More chains**: research and add more chains with free air (Buc-ee's, Love's, Pilot / Flying J, GetGo has only 14 stores in the data so far).
3. **Bike repair stations** (fix-it stands with free pumps) from OpenStreetMap `amenity=bicycle_repair_station`.
4. **Ads**: placeholders are marked with `class="ad-slot"`. Start with Google AdSense, then Mediavine or Raptive once you pass their traffic minimums.
