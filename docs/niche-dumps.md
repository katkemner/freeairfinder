# Niche research: dumps, landfills, transfer stations (Ahrefs, Nov 13 2026)

## Demand (US, monthly)
| Keyword | Volume | KD | CPC |
|---|---|---|---|
| dump near me | 121,000 | 6 | $2.00 |
| landfill near me | 73,000 | 1 | $2.50 |
| trash dump near me | 36,000 | 1 | $2.00 |
| transfer station near me | 11,000 | 1 | $1.80 |
| dumps near me | 8,800 | 7 | $2.00 |
| rv dump station near me | 7,300 | 10 | $1.20 |
| where can i dump trash near me | 5,500 | 3 | $2.00 |
| city dump near me | 5,200 | 3 | $1.90 |
| public dump near me | 5,000 | 9 | $2.50 |
| tire disposal near me | 4,600 | 0 | $1.00 |
| mattress disposal near me | 4,500 | 0 | $1.90 |
| concrete disposal near me | 2,200 | 0 | $1.80 |
| appliance disposal near me | 1,500 | 4 | $1.20 |
| free dump near me | 1,300 | 11 | $1.70 |
| Related lead-gen terms: junk removal near me 68,000 (KD 39, $3.50); dumpster rental near me 60,000 (KD 24, $1.60) | | | |

"dump near me" trend: 99k (Nov 2024) to 118k (Nov 2026), up about 18% over two years. Peak May-Aug (149k in Jun 2026).
This is the opposite season from free air, which peaks in winter.

## Who ranks
- The SERPs are local: the Google Maps pack, city/county pages, the WM/Republic/Waste Connections facility pages, Yelp, MapQuest and Reddit.
- Directories: Wastebits Locator (DR 48, ~3.5k visits/mo, B2B waste broker, 41,872 sites); Bin Boss landfill locator (~300 visits/mo);
  Earth911 (DR 82, recycling, not dumps).
- New rival: JunkScout (junkscout.io, also on pages.dev). DR 0, no traffic yet; ~280 Texas city pages plus a few in CA/AZ/GA.
  It's the same playbook (drop-off rules, hours, fees), so this is a race.

## Data sources
EPA LMOP landfill database, OpenStreetMap (landuse=landfill, amenity=waste_transfer_station, recycling centres), Outscraper Google Maps
categories (landfill / transfer station / recycling center; ~$0.003 per place). Fees, residency rules and accepted items come from county pages:
that's the hard part, and it's the moat.

## Money
CPCs of $2-3.50 vs about $0.50-1 for free air. Home-services ad rates are higher, and junk-removal / dumpster-rental leads are a natural add-on.

## Plan if we go
Start in one state (Ohio) with real local data per city (hours, fees, residents-only, what's accepted, free dump days). Prove it ranks, then expand.
No thin pages (same rules as free air).

## Build status (Nov 13 2026)
First version built in this session at /home/user/finddumps (not pushed yet: waiting for an empty private repo katkemner/finddumps).
Ohio pull: 1,338 Google results (~$4 Outscraper), filtered to 241 public sites: 55 landfills, 44 transfer stations, 126 recycling drop-offs, 15 yard waste, 1 hazardous waste.
160 pages: home, Ohio, 41 city pages (no near-copies), 116 site pages. Fees/residency/accepted items not added yet.
