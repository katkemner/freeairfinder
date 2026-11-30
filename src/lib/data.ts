import cityKeep from '../data/city_keep.json';
import locationsRaw from '../data/locations.json';
import meta from '../data/meta.json';
import confirmationsRaw from '../data/confirmations.json';
import extrasRaw from '../data/extras.json';
import pricesRaw from '../data/prices.json';
import restroomsRaw from '../data/restrooms.json';
import bikeRaw from '../data/bike_pumps.json'; // OpenStreetMap (ODbL), kept as its own file: scripts/build_bike_pumps.py
import osmRaw from '../data/osm_stations.json'; // CA/CT gas stations from OpenStreetMap (ODbL), its own file: scripts/build_osm_stations.py

export type Loc = {
  id: number; chain: string; brand: string; addr: string; city: string; state: string;
  zip: string; lat: number; lon: number; kind: string; status: 'chain' | 'law';
  hours: string; url: string; citySlug: string; key: string; phone?: string;
  gas?: number | null; // 1 sells gas, 0 no gas, null not sure
  src?: 'osm'; // gas station from OpenStreetMap (CA/CT), not a chain store list
  bike?: number; // 1 = public bike pump within 75 m, 2 = public bike pump (OpenStreetMap)
  checked?: string; // bike pumps: month a mapper last checked it ('YYYY-MM'), if recorded
  seen?: string; // community spots: month a driver last used the air ('YYYY-MM')
  mapped?: string; // free air machine from OpenStreetMap: month the map was last edited or checked ('YYYY-MM')
  conf?: Confirmation;
  hwy?: { road: string; drive: number };
  tz?: string;
  ev?: { nets: string[]; fast: boolean };
  gr?: [number, string]; // Google listing: 2 = "clean restrooms" review topic, 1 = restroom on site, 0 = checked, nothing listed; [level, 'YYYY-MM']
};
export type Confirmation = {
  count: number; date?: string; result?: 'working' | 'not_working' | 'charges';
  rc?: [number, string]; ap?: [number, string]; pr?: [number, string];
};
export type Chain = {
  slug: string; name: string; kind: string; confidence: 'confirmed' | 'reported' | 'mixed'; paid_note?: string; meter_note?: string;
  checked: string; policy: string; sources: string[];
  restrooms?: { note: string; sources: string[] };
  type_label?: string;
  condition?: 'wash'; // free air only with a car wash
  pressure_check?: 'free' | 'ask' | 'members'; // free tire pressure check, per the chain's own site // e.g. 'Grocery gas station' when the kind's default label doesn't fit
};

const confirmations = confirmationsRaw as Record<string, Confirmation>;
const extras = extrasRaw as Record<string, { hwy?: Loc['hwy']; ev?: Loc['ev']; tz?: string }>;
const restrooms = restroomsRaw as Record<string, [number, string]>;
const bikeNear = new Set<string>(bikeRaw.carAndBike);
const osmStations = (osmRaw.stations as unknown as Loc[]).map((l, i) => ({ ...l, id: (locationsRaw as Loc[]).length + i }));
export const osmCredit = { fetched: osmRaw.fetched as string, count: osmStations.filter((l) => l.chain === 'state-law').length, air: osmStations.filter((l) => l.chain === 'community').length };
export const locations = [...(locationsRaw as Loc[]), ...osmStations].map((l) => {
  const c = confirmations[l.key], x = extras[l.key], g = restrooms[l.key], b = bikeNear.has(l.key);
  return c || x || g || b ? { ...l, ...(b ? { bike: 1 } : {}), ...(c ? { conf: c } : {}), ...(x?.hwy ? { hwy: x.hwy } : {}), ...(x?.ev ? { ev: x.ev } : {}), ...(x?.tz ? { tz: x.tz } : {}), ...(g ? { gr: g } : {}) } : l;
});
const monthLabel = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
export const confirmedCount = Object.values(confirmations).filter((c) => c.date).length;

export type GasPrices = { week: string; us: { price: number; change: number }; byState: Record<string, { price: number; change: number; area: string }>; source: string };
export const gasPrices = pricesRaw as GasPrices;
export const priceFor = (st: string) => gasPrices.byState[st];
export const fmtPrice = (n: number) => `$${n.toFixed(2)}`;
export const fmtChange = (c: number) => (Math.abs(c) < 0.005 ? 'no change' : `${c < 0 ? '▼' : '▲'} ${Math.round(Math.abs(c) * 100)}¢`);

// "Working recently" = the newest report says it worked, within this many days.
// The page also re-checks this in the browser, so badges expire even between rebuilds.
export const FRESH_DAYS = 90;
export const fmtDate = (iso: string, year = true) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
const ageDays = (iso: string, now = Date.now()) => (now - Date.parse(iso + 'T12:00:00Z')) / 864e5;
export function confState(l: Loc, now = Date.now()) {
  if (!l.conf?.date || !l.conf.result) return null;
  const base = { date: l.conf.date, result: l.conf.result };
  if (ageDays(l.conf.date, now) > FRESH_DAYS) return { kind: 'old' as const, ...base };
  return { kind: l.conf.result === 'working' ? ('fresh' as const) : ('problem' as const), ...base };
}

// Amenity chips. Same rules as amenities() in public/js/core.js.
export const AMENITY_DAYS = { restroom: 180, autoPsi: 365, price: 7 };
export type Amenity = { id: 'hwy' | 'ev' | 'restroom' | 'wc' | 'autopsi' | 'price'; text: string; title: string };
export function amenities(l: Loc, now = Date.now()): Amenity[] {
  const out: Amenity[] = [];
  if (l.hwy) out.push({ id: 'hwy', text: `Easy highway access · ${l.hwy.road}`, title: `About ${l.hwy.drive.toFixed(1).replace(/\.0$/, '')} miles of driving to or from ${l.hwy.road}` });
  if (l.ev) out.push({ id: 'ev', text: l.ev.fast ? 'EV fast charging' : 'EV charging', title: `On site: ${l.ev.nets.join(', ')}` });
  const rc = l.conf?.rc && ageDays(l.conf.rc[1], now) <= AMENITY_DAYS.restroom ? l.conf.rc : null;
  if (rc?.[0] === 1) out.push({ id: 'restroom', text: 'Clean restrooms', title: `Reported clean by a driver on ${fmtDate(rc[1])}` });
  else if (!rc && l.gr?.[0] === 2) out.push({ id: 'restroom', text: 'Clean restrooms (reviews)', title: `Google reviewers often mention clean restrooms here (checked ${monthLabel(l.gr[1])})` });
  else if (!rc && chainBySlug[l.chain]?.restrooms) out.push({ id: 'restroom', text: 'Top-rated restrooms', title: chainBySlug[l.chain].restrooms!.note });
  else if (l.gr?.[0] === 1) out.push({ id: 'wc', text: 'Restroom on site', title: `From the Google Maps listing (checked ${monthLabel(l.gr[1])})` });
  const ap = l.conf?.ap;
  if (ap?.[0] === 1 && ageDays(ap[1], now) <= AMENITY_DAYS.autoPsi) out.push({ id: 'autopsi', text: 'Auto-stop air (set your PSI)', title: `Reported by a driver on ${fmtDate(ap[1])}` });
  const pr = l.conf?.pr;
  if (pr && ageDays(pr[1], now) <= AMENITY_DAYS.price) out.push({ id: 'price', text: `Regular ${fmtPrice(pr[0])}`, title: `Reported by a driver on ${fmtDate(pr[1])}` });
  return out;
}
// "2159231404" -> "(215) 923-1404"
export const fmtPhone = (d?: string) => (d && d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '');
export const reportLink = (l: Loc) =>
  `/report/?key=${encodeURIComponent(l.key)}&place=${encodeURIComponent([l.brand, l.addr, l.city, l.state].filter(Boolean).join(', '))}`;
export const chains = meta.chains as Chain[];
export const states = meta.states as Record<string, string>;
export const stateLaws = meta.stateLaws as Record<string, { name: string; summary: string; sources: string[] }>;
export const dataDate = meta.dataDate as string;

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const stateSlug = (code: string) => slugify(states[code]);
export const stateFromSlug = (slug: string) =>
  Object.keys(states).find((c) => stateSlug(c) === slug);

// "Olentangy Trail" -> "Olentangy Trail bike pump"; no name -> "Public bike pump". Mirrored in core.js.
export const bikeName = (place: string, air = false) =>
  !place ? (air ? 'Public air pump' : 'Public bike pump') : /bike|pump|air/i.test(place) ? place : `${place} ${air ? 'air pump' : 'bike pump'}`;
// Public bike pumps (bike repair stands with a pump, and free air stations tagged for bikes), as listings.
export const bikePumps: Loc[] = bikeRaw.pumps.map((p: any, i: number) => ({
  id: -1 - i, chain: 'bike-pump', brand: bikeName(p.place, p.type === 'air'),
  addr: p.type === 'air' ? 'Public air pump' : 'Public bike repair stand', city: p.town, state: p.state, zip: '',
  lat: p.lat, lon: p.lon, kind: 'bike', status: 'chain', hours: p.hours, url: '', citySlug: '', key: `bike-${p.osm}`, gas: 0, bike: 2, checked: p.checked,
}));
export const bikeCredit = { fetched: bikeRaw.fetched as string, count: bikeRaw.pumps.length };
export const chainBySlug = Object.fromEntries(chains.map((c) => [c.slug, c]));
export const chainName = (slug: string) =>
  slug === 'state-law' ? 'Gas station (state law)' : slug === 'community' ? 'Local free air spots' : chainBySlug[slug]?.name ?? slug;
// Where a listing's confidence badge links to.
export const policyHref = (chain: string) => (chain === 'state-law' ? '/free-air-laws/' : chain === 'community' ? '/about/#community' : chain === 'bike-pump' ? '/about/#bike-pumps' : `/chains/${chain}/`);

export const confidenceLabel = (l: Loc) => {
  // Plain-language labels (mirrored in public/js/core.js).
  if (l.status === 'law') return { text: 'Free by state law', cls: 'law', why: 'State law requires free air here (with conditions)' };
  const c = chainBySlug[l.chain];
  if (c?.confidence === 'mixed') return { text: 'Sometimes free · ask', cls: 'mixed', why: 'Air is set store by store: many have a free machine, some charge. Ask inside or check the machine' };
  return c?.confidence === 'confirmed'
    ? { text: 'Free here', cls: 'confirmed', why: 'This chain offers free air at all or most stores, according to several sources' }
    : { text: 'Usually free · ask', cls: 'reported', why: 'Listed as free on free-air lists, but not confirmed. Ask inside if the machine charges' };
};

// Confidence meter: how sure we are the air is free, in tires (5 = certain). Mirrors meter() in public/js/core.js.
const LAW_NOTE: Record<string, string> = { CA: 'Free with a fuel purchase · CA law', CT: 'Free while open · CT law' };
export function meter(l: Loc, now = Date.now()) {
  const b = confidenceLabel(l);
  const s = confState(l, now);
  if (s && s.kind === 'problem') return { ...b, level: 1, text: 'May not be free right now' };
  if (b.cls === 'law') return { ...b, level: 5, text: LAW_NOTE[l.state] ?? 'Free by state law' };
  const wash = chainBySlug[l.chain]?.condition === 'wash';
  if (wash && b.cls === 'confirmed') return { ...b, level: 5, text: 'Free with any car wash' };
  if (wash) return { ...b, level: 4, text: 'Free with a car wash · ask' };
  if (b.cls === 'confirmed' || (s && s.kind === 'fresh')) return { ...b, level: 5, text: 'Free air' };
  const paid = chainBySlug[l.chain]?.paid_note ?? chainBySlug[l.chain]?.meter_note;
  if (b.cls === 'mixed') return { ...b, level: 2, text: `Sometimes free · ${paid ?? 'otherwise about $1.50–$2.50'}` };
  return { ...b, level: 4, text: `Usually free · ${paid ?? 'ask first'}` };
}

export function groupBy<T>(arr: T[], key: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of arr) {
    const k = key(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(x);
  }
  return m;
}

export const byState = groupBy(locations, (l) => l.state);
export const byCity = groupBy(locations.filter((l) => l.citySlug), (l) => l.citySlug);
export const byChain = groupBy(locations, (l) => l.chain);

// Cities that get their own page (3+ locations).
export const cityPages = [...byCity.entries()]
  .filter(([, v]) => v.length >= 3)
  .map(([slug, v]) => ({ slug, city: v[0].city, state: v[0].state, count: v.length }));
export const citySet = new Set(cityPages.map((c) => c.slug));
// Nov 30 2026: Google dropped the site on Nov 24. Thin city pages (under 8 places) are kept out of
// Google (googlebot noindex) unless they had real Google visitors. They stay live for visitors and other engines.
const KEEP = new Set<string>(cityKeep.slugs);
export const CITY_INDEX_MIN = 8;
export const cityIndexed = (slug: string) => (byCity.get(slug)?.length ?? 0) >= CITY_INDEX_MIN || KEEP.has(slug);

export function distanceMi(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const mapsLink = (l: Loc) =>
  `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lon}`;

export const prettyHours = (raw: string) => raw.replace(/;\s*/g, ' · ').replace(/Mo-Su 00:00-24:00|24\/7/, 'Open 24 hours');
export const fmtNum = (n: number) => n.toLocaleString('en-US');

// ── Simple result rows (city/state/chain lists). Mirrors rowData() in public/js/core.js. ──
const KIND_LABEL: Record<string, string> = { gas: 'Gas station', tire: 'Tire shop', store: 'Store', bike: 'Bike repair stand', air: 'Air machine', wash: 'Car wash' };
export const placeType = (l: Loc) => (l.chain === 'state-law' || l.chain === 'community' ? KIND_LABEL[l.kind] : chainBySlug[l.chain]?.type_label ?? KIND_LABEL[l.kind] ?? 'Gas station');
// Short free-air wording for one-line rows: tone 'free' (yellow), 'maybe' (gray), 'bad' (red).
const LAW_SHORT: Record<string, string> = { CA: 'Free with fuel', CT: 'Free air' };
export function freeShort(l: Loc, now = Date.now()): { text: string; tone: 'free' | 'maybe' | 'bad' } {
  if (l.chain === 'bike-pump') return { text: 'Mapped pump', tone: 'mapped' as any };
  const b = confidenceLabel(l), s = confState(l, now);
  if (s?.kind === 'problem') return { text: 'May not be free', tone: 'bad' };
  if (b.cls === 'law') return { text: LAW_SHORT[l.state] ?? 'Free by law', tone: 'free' };
  if (chainBySlug[l.chain]?.condition === 'wash') return { text: 'Free with a wash', tone: 'free' };
  const members = /member/i.test(chainBySlug[l.chain]?.paid_note ?? '');
  if (b.cls === 'confirmed' || s?.kind === 'fresh') return { text: members ? 'Free for members' : 'Free air', tone: 'free' };
  if (b.cls === 'mixed') return { text: 'Sometimes free', tone: 'maybe' };
  return { text: members ? 'Free for members' : 'Usually free', tone: 'free' };
}
// Clean restrooms we know about at this store: a driver's recent report, or Google review topics.
export function cleanRestroom(l: Loc, now = Date.now()): '' | 'driver' | 'reviews' {
  const rc = l.conf?.rc && ageDays(l.conf.rc[1], now) <= AMENITY_DAYS.restroom ? l.conf.rc : null;
  if (rc) return rc[0] === 1 ? 'driver' : '';
  return l.gr?.[0] === 2 ? 'reviews' : '';
}
// Has a restroom at all (for the Restroom filter): clean, on the Google listing, or a chain known for restrooms.
export const hasRestroom = (l: Loc) => !!cleanRestroom(l) || (l.gr?.[0] ?? 0) >= 1 || !!chainBySlug[l.chain]?.restrooms;
const is24 = (h: string) => /24\/7|Mo-Su 00:00-24:00/.test(h || '');
// Everything the details sheet shows, as plain data (rendered by FAFCore.openSheet in the browser).
export function sheetData(l: Loc) {
  const c = chainBySlug[l.chain], f = freeShort(l), clean = cleanRestroom(l);
  const facts: string[][] = [];
  if (clean) facts.push(['wc', 'Clean restrooms', clean === 'driver' ? 'reported by a driver' : 'from Google reviews']);
  else if ((l.gr?.[0] ?? 0) >= 1) facts.push(['wc', 'Restroom on site', 'from the Google listing']);
  else if (c?.restrooms) facts.push(['wc', 'Chain known for good restrooms', 'GasBuddy ratings']);
  if (l.hwy) facts.push(['road', `Near ${l.hwy.road}`, `${l.hwy.drive.toFixed(1).replace(/\.0$/, '')} mi of driving off the exit`]);
  if (l.ev) facts.push(['bolt', l.ev.fast ? 'EV fast charging' : 'EV charging', l.ev.nets.join(', ')]);
  const month = (ym: string) => new Date(`${ym.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const why = l.status === 'law' ? (l.state === 'CA' ? 'California law: free air for fuel customers' : 'Connecticut law: free air while open')
    : l.chain === 'community' && l.src === 'osm' ? 'Mapped as free by OpenStreetMap volunteers'
    : l.chain === 'community' ? `Drivers report free air · used ${month(l.seen || dataDate)}`
    : c ? (c.confidence === 'confirmed' ? `Free air is ${c.name.split(' / ')[0]} policy` : c.confidence === 'mixed' ? `Free at some ${c.name.split(' / ')[0]} stores; ask inside` : `Listed as free at ${c.name.split(' / ')[0]}; ask inside if it charges`) : '';
  if (l.chain === 'bike-pump') facts.push(['bike', 'Mapped by OpenStreetMap volunteers', l.checked ? `last checked ${month(l.checked)}` : '']);
  else facts.push(['air', why, l.mapped ? `map updated ${month(l.mapped)}` : l.status === 'law' || l.chain === 'community' ? '' : `checked ${month(c?.checked || dataDate)}`]);
  if (l.bike === 1) facts.push(['bike', 'Public bike pump next door', 'mapped by OpenStreetMap volunteers']);
  if (!l.bike) facts.push(BIKE_TIP);
  return {
    name: l.brand, addr: l.chain === 'bike-pump' ? l.addr : [l.addr, l.city, `${l.state}${l.zip ? ` ${l.zip}` : ''}`].filter(Boolean).join(', '), lat: l.lat, lon: l.lon,
    note: l.chain === 'bike-pump' ? BIKE_NOTE : '',
    type: placeType(l), pump: pumpFor(l), gas: gasFor(l), free: f.text, tone: f.tone, hours: l.hours || '', tz: l.tz || '', phone: l.phone || '',
    clean: !!clean, facts, why: policyHref(l.chain), report: reportLink(l), go: mapsLink(l),
  };
}
// What the air is for. Every listing today is car air (an air machine or a tire shop compressor).
// bike: 1 = public bike pump on site too, 2 = bike pump only (from OpenStreetMap, once imported).
// Gas line: [icon, text]. Only claim gas where the store record says so (see gas_flag in scripts/build_data.py).
export const gasLine = (chain: string, g: number | null | undefined) =>
  g === 1 ? ['yes', 'Sells gas'] : g === 0 ? ['no', 'No gas'] : chain === 'costco' ? ['maybe', 'Gas at most Costcos (members)'] : ['maybe', 'Gas not confirmed'];
export const gasFor = (l: Loc) => gasLine(l.chain, l.gas);
export const pumpFor = (l: Loc) => (l.bike === 2 ? ['bike', 'Bike pump'] : l.bike === 1 ? ['bike', 'Car + bike pump'] : ['car', 'Car tires']);
export const BIKE_NOTE = 'Public pumps sometimes break or go missing. Check before you rely on it, and tell us if this one doesn\u2019t work.';
export const BIKE_TIP = ['bike', 'Bike tires?', 'the air hose fits car-style (Schrader) valves; thin road-bike (Presta) valves need a $2 adapter'];
// Free tire pressure check by staff, from the chain's own site (scripts/chains.json pressure_check).
export const PC_TEXT = { free: 'Free pressure check', ask: 'Potential pressure check', members: 'Potential pressure check' } as const;
export const pressureCheck = (l: Loc) => { const t = chainBySlug[l.chain]?.pressure_check; return t ? PC_TEXT[t] : ''; };
export const rowFlags = (l: Loc) => [is24(l.hours) ? 'h24' : '', hasRestroom(l) ? 'rr' : '', pressureCheck(l) ? 'pc' : '', l.bike ? 'bike' : ''].filter(Boolean).join(' ');

// Split the policy after its first sentence, so the answer stands alone and the details read as a second short paragraph.
// Skips periods inside quotes or parentheses.
export function splitFirstSentence(t: string): [string, string] {
  let depth = 0, inQ = false;
  for (let i = 0; i < t.length - 2; i++) {
    const ch = t[i];
    if (ch === '"' || ch === '\u201c' || ch === '\u201d') {
      inQ = !inQ;
      // A sentence that ends inside a closing quote: ...every time." It's
      if (!inQ && depth === 0 && /[.!?]/.test(t[i - 1]) && t[i + 1] === ' ' && /[A-Z]/.test(t[i + 2])) return [t.slice(0, i + 1), t.slice(i + 2)];
    }
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if ((ch === '.' || ch === '!' || ch === '?') && !inQ && depth === 0 && t[i + 1] === ' ' && /[A-Z]/.test(t[i + 2])) {
      return [t.slice(0, i + 1), t.slice(i + 2)];
    }
  }
  return [t, ''];
}
