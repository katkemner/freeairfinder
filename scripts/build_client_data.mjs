// Builds the compact files the in-browser locator loads.
// public/data/points.json  -> every location, as short arrays
// public/data/places.json  -> searchable cities and ZIP codes with a center point
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const locs = JSON.parse(readFileSync('src/data/locations.json', 'utf8'));
const meta = JSON.parse(readFileSync('src/data/meta.json', 'utf8'));

const chainSlugs = [...meta.chains.map((c) => c.slug), 'state-law'];
const chainIdx = Object.fromEntries(chainSlugs.map((s, i) => [s, i]));

// [lat, lon, chainIndex, status(0 chain,1 law), brand, addr, city, state, zip, hours]
const points = locs.map((r) => [
  r.lat, r.lon, chainIdx[r.chain], r.status === 'law' ? 1 : 0,
  r.brand, r.addr, r.city, r.state, r.zip, r.hours,
]);

const acc = new Map();
const add = (key, label, lat, lon) => {
  const a = acc.get(key) || { label, lat: 0, lon: 0, n: 0 };
  a.lat += lat; a.lon += lon; a.n += 1;
  acc.set(key, a);
};
for (const r of locs) {
  if (r.city) add(`c:${r.city.toLowerCase()}, ${r.state.toLowerCase()}`, `${r.city}, ${r.state}`, r.lat, r.lon);
  if (r.zip) add(`z:${r.zip}`, r.zip, r.lat, r.lon);
}
const places = [...acc.entries()].map(([k, a]) => [
  k.startsWith('z:') ? 'z' : 'c', a.label,
  +(a.lat / a.n).toFixed(4), +(a.lon / a.n).toFixed(4), a.n,
]);

mkdirSync('public/data', { recursive: true });
// Every US ZIP code and town (GeoNames postal codes, CC BY 4.0), split into small files
// so the browser only downloads what a search needs.
import { rmSync } from 'node:fs';
const geo = readFileSync('data/geo/US.txt', 'utf8').trim().split('\n').map((l) => l.split('\t'));
rmSync('public/data/zips', { recursive: true, force: true });
rmSync('public/data/towns', { recursive: true, force: true });
mkdirSync('public/data/zips', { recursive: true });
mkdirSync('public/data/towns', { recursive: true });
const zipShards = {}, townAcc = new Map();
for (const g of geo) {
  // GeoNames columns: country, zip, place, state name, state code, county, county code, admin3, admin3 code, lat, lon, accuracy
  const [, zip, town, , st, , , , , lat, lon] = g;
  if (!zip || !st || st.length !== 2 || !lat) continue;
  const la = +(+lat).toFixed(4), lo = +(+lon).toFixed(4);
  (zipShards[zip.slice(0, 3)] ||= {})[zip] = [la, lo, `${town}, ${st}`];
  const key = `${town.toLowerCase()}, ${st.toLowerCase()}`;
  const t = townAcc.get(key) || { label: `${town}, ${st}`, lat: 0, lon: 0, n: 0 };
  t.lat += la; t.lon += lo; t.n += 1; townAcc.set(key, t);
}
for (const [k, v] of Object.entries(zipShards)) writeFileSync(`public/data/zips/${k}.json`, JSON.stringify(v));
const townShards = {};
for (const [k, t] of townAcc) {
  const letter = /[a-z]/.test(k[0]) ? k[0] : '_';
  (townShards[letter] ||= []).push([t.label, +(t.lat / t.n).toFixed(4), +(t.lon / t.n).toFixed(4)]);
}
for (const [k, v] of Object.entries(townShards)) writeFileSync(`public/data/towns/${k}.json`, JSON.stringify(v));
console.log(`zips: ${geo.length} in ${Object.keys(zipShards).length} files, towns: ${townAcc.size}`);

const confirmed = meta.chains.filter((c) => c.confidence === 'confirmed').map((c) => c.slug);
writeFileSync('public/data/points.json', JSON.stringify({ chains: chainSlugs, confirmed, points }));
writeFileSync('public/data/places.json', JSON.stringify(places));
console.log(`points: ${points.length}, places: ${places.length}`);
