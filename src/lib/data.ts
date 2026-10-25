import locationsRaw from '../data/locations.json';
import meta from '../data/meta.json';
import confirmationsRaw from '../data/confirmations.json';

export type Loc = {
  id: number; chain: string; brand: string; addr: string; city: string; state: string;
  zip: string; lat: number; lon: number; kind: string; status: 'chain' | 'law';
  hours: string; url: string; citySlug: string; key: string;
  conf?: Confirmation;
};
export type Confirmation = { date: string; result: 'working' | 'not_working' | 'charges'; count: number };
export type Chain = {
  slug: string; name: string; kind: string; confidence: 'confirmed' | 'reported';
  checked: string; policy: string; sources: string[];
};

const confirmations = confirmationsRaw as Record<string, Confirmation>;
export const locations = (locationsRaw as Loc[]).map((l) => (confirmations[l.key] ? { ...l, conf: confirmations[l.key] } : l));
export const confirmedCount = Object.keys(confirmations).length;

// "Working recently" = the newest report says it worked, within this many days.
// The page also re-checks this in the browser, so badges expire even between rebuilds.
export const FRESH_DAYS = 90;
export const fmtDate = (iso: string, year = true) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
export function confState(l: Loc, now = Date.now()) {
  if (!l.conf) return null;
  const age = (now - Date.parse(l.conf.date + 'T12:00:00Z')) / 864e5;
  if (age > FRESH_DAYS) return { kind: 'old' as const, ...l.conf };
  return { kind: l.conf.result === 'working' ? ('fresh' as const) : ('problem' as const), ...l.conf };
}
export const reportLink = (l: Loc) =>
  `/report/?key=${encodeURIComponent(l.key)}&place=${encodeURIComponent(`${l.brand}, ${l.addr}, ${l.city}, ${l.state}`)}`;
export const chains = meta.chains as Chain[];
export const states = meta.states as Record<string, string>;
export const stateLaws = meta.stateLaws as Record<string, { name: string; summary: string; sources: string[] }>;
export const dataDate = meta.dataDate as string;

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const stateSlug = (code: string) => slugify(states[code]);
export const stateFromSlug = (slug: string) =>
  Object.keys(states).find((c) => stateSlug(c) === slug);

export const chainBySlug = Object.fromEntries(chains.map((c) => [c.slug, c]));
export const chainName = (slug: string) =>
  slug === 'state-law' ? 'Gas station (state law)' : chainBySlug[slug]?.name ?? slug;

export const confidenceLabel = (l: Loc) => {
  if (l.status === 'law') return { text: 'Required by state law', cls: 'law' };
  const c = chainBySlug[l.chain];
  return c?.confidence === 'confirmed'
    ? { text: 'Chain policy: free air', cls: 'confirmed' }
    : { text: 'Reported free air', cls: 'reported' };
};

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

export function distanceMi(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const mapsLink = (l: Loc) =>
  `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lon}`;

export const fmtNum = (n: number) => n.toLocaleString('en-US');
