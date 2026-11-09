// Builds the compact files the in-browser locator loads.
// public/data/points.json  -> every location, as short arrays
// public/data/places.json  -> searchable cities and ZIP codes with a center point
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const locs = JSON.parse(readFileSync('src/data/locations.json', 'utf8'));
// Independent gas stations in CA/CT from OpenStreetMap (ODbL, scripts/build_osm_stations.py): kept as their own
// file in the browser too (public/data/osmgas.json), merged with points.json when the locator loads.
const osmFile = existsSync('src/data/osm_stations.json') ? JSON.parse(readFileSync('src/data/osm_stations.json', 'utf8')) : { stations: [] };
const osm = osmFile.stations;
const meta = JSON.parse(readFileSync('src/data/meta.json', 'utf8'));

const chainSlugs = [...meta.chains.map((c) => c.slug), 'state-law', 'community'];
const chainIdx = Object.fromEntries(chainSlugs.map((s, i) => [s, i]));

// Driver reports: data/confirmations.csv. Columns are matched by header name:
//   key,date,result,restroom_clean,auto_psi,price_regular,source,note
// result: working | not_working | charges (may be blank if the report is only about amenities)
// restroom_clean / auto_psi: yes | no (blank = didn't say). price_regular: e.g. 3.09
// For each field, the newest report that answered it wins.
const RESULTS = new Set(['working', 'not_working', 'charges']);
const keys = new Set([...locs, ...osm].map((r) => r.key));
const conf = {};
let confRows = 0, confUnknown = 0;
const newer = (cur, date) => !cur || date >= cur[1];
if (existsSync('data/confirmations.csv')) {
  const [head, ...lines] = readFileSync('data/confirmations.csv', 'utf8').trim().split(/\r?\n/);
  const cols = head.split(',').map((h) => h.trim().toLowerCase());
  for (const line of lines) {
    const v = Object.fromEntries(line.split(',').map((x, i) => [cols[i], (x || '').trim()]));
    const { key, date } = v;
    if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (!keys.has(key)) { confUnknown++; continue; }
    confRows++;
    const c = (conf[key] ||= { count: 0 });
    c.count++;
    if (RESULTS.has(v.result) && (!c.date || date >= c.date)) { c.date = date; c.result = v.result; }
    for (const [col, field] of [['restroom_clean', 'rc'], ['auto_psi', 'ap']]) {
      const yn = (v[col] || '').toLowerCase();
      if ((yn === 'yes' || yn === 'no') && newer(c[field], date)) c[field] = [yn === 'yes' ? 1 : 0, date];
    }
    const price = parseFloat((v.price_regular || '').replace('$', ''));
    if (price > 1 && price < 15 && newer(c.pr, date)) c.pr = [price, date];
  }
}
writeFileSync('src/data/confirmations.json', JSON.stringify(conf));
console.log(`reports: ${confRows} rows, ${Object.keys(conf).length} places${confUnknown ? `, ${confUnknown} unknown keys skipped` : ''}`);

// Amenities from scripts/build_extras.py (freeway access, EV chargers) and weekly gas prices.
const extras = existsSync('src/data/extras.json') ? JSON.parse(readFileSync('src/data/extras.json', 'utf8')) : {};
// Restroom labels from the Google listing (scripts/import_restrooms.py): { key: [2 clean | 1 on site, 'YYYY-MM'] }
const restrooms = existsSync('src/data/restrooms.json') ? JSON.parse(readFileSync('src/data/restrooms.json', 'utf8')) : {};
const prices = existsSync('src/data/prices.json') ? JSON.parse(readFileSync('src/data/prices.json', 'utf8')) : null;
const restroomChains = meta.chains.filter((c) => c.restrooms).map((c) => c.slug);
// Car-air listings with a public bike pump within 75 m (scripts/build_bike_pumps.py).
const bikeNear = new Set(existsSync('src/data/bike_pumps.json') ? JSON.parse(readFileSync('src/data/bike_pumps.json', 'utf8')).carAndBike : []);

// Point: [lat, lon, chainIndex, status(0 chain,1 law), brand, addr, city, state, zip, hours, key, info | 0, tzIndex, phone10]
// info: { c:[date,result], rc:[1|0,date], ap:[1|0,date], pr:[price,date], hw:[road, driveMi], ev:[fast 1|0, ...networks], gr:[2|1, 'YYYY-MM'] }
// Most common gas value per chain (1 sells gas, 0 no gas, -1 not sure).
const chainGas = {};
{ const n = {}; for (const r of locs) { const g = r.gas == null ? -1 : r.gas; (n[r.chain] ??= {})[g] = (n[r.chain][g] || 0) + 1; }
  for (const [c, m] of Object.entries(n)) chainGas[c] = +Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; }
const tzs = [...new Set(Object.values(extras).map((x) => x.tz).filter(Boolean))].sort();
const tzIdx = Object.fromEntries(tzs.map((t, i) => [t, i]));
const toPoint = (r) => {
  const c = conf[r.key], x = extras[r.key], info = {};
  if (c?.date) info.c = [c.date, c.result];
  if (c?.rc) info.rc = c.rc;
  if (c?.ap) info.ap = c.ap;
  if (c?.pr) info.pr = c.pr;
  if (x?.hwy) info.hw = [x.hwy.road, x.hwy.drive];
  if (x?.ev) info.ev = [x.ev.fast ? 1 : 0, ...x.ev.nets];
  if (restrooms[r.key]) info.gr = restrooms[r.key];
  if (r.seen) info.sn = r.seen; // community spot: month a driver last used it
  if (r.mapped) info.om = r.mapped; // free air machine mapped in OpenStreetMap: month last edited or checked
  if (r.chain === 'community' && r.kind !== 'gas') info.kd = r.kind; // place type when it isn't a gas station
  const g = r.gas == null ? -1 : r.gas; // gas: 1 sells gas, 0 no gas, -1 not sure; stored only where it differs from the chain
  if (g !== chainGas[r.chain]) info.gs = g;
  if (bikeNear.has(r.key)) info.bk = 1;
  return [
    r.lat, r.lon, chainIdx[r.chain], r.status === 'law' ? 1 : 0,
    r.brand, r.addr, r.city, r.state, r.zip, r.hours,
    r.key, Object.keys(info).length ? info : 0, x?.tz != null ? tzIdx[x.tz] : -1, r.phone || '',
  ];
};
const points = locs.map(toPoint);
const osmPoints = osm.map(toPoint);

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
const mixed = meta.chains.filter((c) => c.confidence === 'mixed').map((c) => c.slug);
const paidNotes = Object.fromEntries(meta.chains.filter((c) => c.paid_note || c.meter_note).map((c) => [c.slug, c.paid_note || c.meter_note]));
const checked = Object.fromEntries(meta.chains.map((c) => [c.slug, c.checked]));
checked['state-law'] = meta.dataDate.slice(0, 7);
// Place type for the simple rows: each chain's kind, plus labels for chains where the kind's default doesn't fit.
const kinds = chainSlugs.map((sl) => meta.chains.find((c) => c.slug === sl)?.kind || 'gas');
const typeLabels = Object.fromEntries(meta.chains.filter((c) => c.type_label).map((c) => [c.slug, c.type_label]));
const chainNames = Object.fromEntries(meta.chains.map((c) => [c.slug, c.name.split(' / ')[0]]));
// Free tire pressure check, from each chain's own site: free (every store) | ask (varies by store) | members
const pressureCheck = Object.fromEntries(meta.chains.filter((c) => c.pressure_check).map((c) => [c.slug, c.pressure_check]));
const withWash = meta.chains.filter((c) => c.condition === 'wash').map((c) => c.slug);
writeFileSync('public/data/points.json', JSON.stringify({ chains: chainSlugs, kinds, typeLabels, chainNames, pressureCheck, confirmed, mixed, paidNotes, withWash, checked, restroomChains, chainGas, prices, tzs, points }));
// Tiny file for the homepage's country-wide dots (position + color class only).
{
  const CLS = ['confirmed', 'reported', 'mixed', 'law'];
  const confSet = new Set(confirmed), mixedSet = new Set(mixed);
  const flat = [];
  for (const p of points) {
    const slug = chainSlugs[p[2]];
    const c = p[3] === 1 ? 3 : confSet.has(slug) ? 0 : mixedSet.has(slug) ? 2 : 1;
    flat.push(Math.round(p[0] * 100), Math.round(p[1] * 100), c);
  }
  writeFileSync('public/data/overview.json', JSON.stringify([CLS, flat]));
  // OpenStreetMap stations, with their own dots (all state-law: class 3).
  const dots = [];
  for (const p of osmPoints) dots.push(Math.round(p[0] * 100), Math.round(p[1] * 100), 3);
  writeFileSync('public/data/osmgas.json', JSON.stringify({ license: 'ODbL', credit: '© OpenStreetMap contributors', fetched: osmFile.fetched, points: osmPoints, dots }));
}
writeFileSync('public/data/places.json', JSON.stringify(places));
console.log(`points: ${points.length} + ${osmPoints.length} OpenStreetMap stations, places: ${places.length}`);
