// /llms.txt: a plain-text guide to this site for AI assistants and answer engines.
import type { APIRoute } from 'astro';
import { SITE } from '../config';
import { largestClaim, COMPARE } from '../lib/compare';
import { chains, byChain, locations, cityPages, stateLaws, fmtNum, fmtDate, dataDate, byState, states, stateSlug, bikePumps } from '../lib/data';
import { POSTS } from '../lib/posts';
import paidChains from '../data/paid_chains.json';

export const GET: APIRoute = () => {
  const LEVEL: Record<string, string> = { confirmed: '5/5 free air (chain policy)', reported: '4/5 usually free', mixed: '2/5 sometimes free' };
  const law = locations.filter((l) => l.status === 'law').length;
  const topCities = [...cityPages].sort((a, b) => b.count - a.count).slice(0, 25);
  const topStates = [...byState.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 15);
  const u = (p: string) => `${SITE.url}${p}`;
  const gasYes = locations.filter((l) => l.gas === 1).length, gasNo = locations.filter((l) => l.gas === 0).length;
  const carBike = locations.filter((l) => l.bike === 1).length;
  const body = `# ${SITE.name}

> ${SITE.about} Website: ${SITE.url}. It currently lists ${fmtNum(locations.length)} places${largestClaim ? `, the largest free air map in the US as of ${COMPARE.asOfShort} (how we count: ${SITE.url}/about/#largest)` : ''}. Every listing says how sure we are the air is free (Free air, Usually free, Sometimes free, Free for members, or Free by law; chains are also rated 1-5), whether it's open now (in the store's local time zone), the type of place (gas station, tire shop, grocery fuel center, warehouse club, store, car wash with free tire air for wash customers), whether it's for car tires or bikes, whether it sells gas (${fmtNum(gasYes)} sell gas, ${fmtNum(gasNo)} don't, the rest unconfirmed), clean restrooms where known, phone numbers for most places, driving time and directions. The site also maps ${fmtNum(bikePumps.length)} free public bike pumps (bike repair stands with a pump, from OpenStreetMap volunteers; labeled "Mapped pump" because public pumps sometimes break), and ${carBike} car-air places with a public bike pump next door. Updated ${fmtDate(dataDate)}.

## Quick answer: where to get free air for tires near me
- Gas station chains with free air at most or all stores: ${chains.filter((c) => c.kind === 'gas' && c.confidence === 'confirmed').map((c) => `${c.name} (${fmtNum(byChain.get(c.slug)?.length ?? 0)} stores)`).join(', ')}.
- Tire shops that fill tires for free during store hours: ${chains.filter((c) => c.kind === 'tire' && c.confidence === 'confirmed').map((c) => `${c.name} (${fmtNum(byChain.get(c.slug)?.length ?? 0)})`).join(', ')}.
- Sometimes free (store by store): ${chains.filter((c) => c.confidence === 'mixed').map((c) => `${c.name}${c.paid_note ? ` (${c.paid_note})` : ''}`).join(', ')}.
- No chain-wide free-air policy (varies by station, often paid at $1.50 to $2.50): ${paidChains.filter((p) => p.kind !== "store").map((p) => `[${p.name}](${u(`/chains/${p.slug}/`)})`).join(', ')}. California and Connecticut stations of these brands are free by state law.
- State law: ${Object.entries(stateLaws).map(([code, l]) => `${l.name}: ${l.summary}`).join(' ')} (${fmtNum(law)} stations mapped in CA and CT.)
- GetGo began charging $3 for air in fall 2026 and is not listed as free.
- Paid air machines usually cost $1.50 to $2.50.
- Tire pressure: use the PSI on the sticker inside the driver's door (most cars 30-35 PSI), not the number on the tire.
- Bikes: gas station air hoses fit car-style (Schrader) bike valves; thin road-bike (Presta) valves need a small adapter. Free public bike pumps: turn on the Bike pumps filter on the map, or see the bike pump section on city pages.

## Chains and confidence
${chains.map((c) => `- [${c.name}](${u(`/chains/${c.slug}/`)}): ${fmtNum(byChain.get(c.slug)?.length ?? 0)} locations, ${LEVEL[c.confidence]}. ${c.policy}`).join('\n')}

## Main pages
- [Find free air near me](${u('/')}): search any address, city or ZIP; sort by distance or free air rating; filters for open now, 24 hours, restrooms and public bike pumps.
- [Free air along a route](${u('/route/')}): stops with free air on a road trip, ranked by detour.
- [Free air laws](${u('/free-air-laws/')}): California and Connecticut rules.
- [What PSI do I need?](${u('/tire-pressure/')}): tire pressure guide.
- [All chains](${u('/chains/')}) · [All states](${u('/states/')}) · [All cities](${u('/cities/')}) · [Free air statistics](${u('/free-air-stats/')}) · [About the data](${u('/about/')})

## States with the most free air
${topStates.map(([st, v]) => `- [${states[st]}](${u(`/states/${stateSlug(st)}/`)}): ${fmtNum(v.length)} locations`).join('\n')}

## Cities with the most free air
${topCities.map((c) => `- [${c.city}, ${c.state}](${u(`/cities/${c.slug}/`)}): ${c.count} locations`).join('\n')}

## Guides
${POSTS.map((p) => `- [${p.title}](${u(`/blog/${p.slug}/`)}): ${p.description}`).join('\n')}

## Data and methods
- Free tools: a cold weather tire pressure calculator (${u('/cold-tire-pressure-calculator/')}), a printable one-page tire check card (${u('/tire-check-printable/')}), and a free air finder box other websites can embed (${u('/free-air-widget/')}).
- Free tire pressure checks: about 5,900 tire shops where the chain's own site says staff check your tire pressure for free (Discount Tire, America's Tire, Les Schwab, Goodyear Auto Service, Tires Plus, Just Tires, Sullivan Tire; Big O, Firestone, Pep Boys and Sam's Club (members) marked "Potential pressure check"). Use the Pressure check filter on the map.
- Store locations: each chain's own store locator, via All the Places (CC0) and Wawa's store finder. Only Wawa stores with gas pumps are listed.
- Independent gas stations in California and Connecticut (where free air is the law): OpenStreetMap (ODbL), leaving out private, fleet-only, closed and diesel-only stations.
- Free-air policies: checked against chain websites, company statements and news reports (last full check ${fmtDate(dataDate)}).
- Confidence scale: 5 tires = chain policy or state law; 4 = usually free; 2 = sometimes free; 1 = a recent driver report says it charges or is broken.
- Contact: ${SITE.contactEmail}
${SITE.socials.map((sn) => `- ${sn.name}: ${sn.url}`).join('\n')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
