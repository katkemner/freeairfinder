// Draws the homepage map image (every place we list as a pin, in our colors) from our own data.
// No map tiles: state outlines come from us-atlas (US Census, public domain). Rendered with the
// Playwright Chromium on this machine, so run it locally (npm run map-image), not on Vercel.
// Output: public/img/free-air-map-us-{800,1600}.webp and -1600.jpg. Re-run after npm run data.
import { geoAlbersUsa, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const W = 1600, H = 1000;
const us = JSON.parse(readFileSync(require.resolve('us-atlas/states-10m.json')));
const states = feature(us, us.objects.states);
const proj = geoAlbersUsa().fitExtent([[30, 50], [W - 30, H - 70]], states);
const path = geoPath(proj);
const L = [...JSON.parse(readFileSync('src/data/locations.json')), ...JSON.parse(readFileSync('src/data/osm_stations.json')).stations];
const cfg = JSON.parse(readFileSync('scripts/chains.json'));
const conf = Object.fromEntries((cfg.chains || []).map((c) => [c.slug, c.confidence]));
const sure = [], ask = [];
for (const l of L) { const p = proj([l.lon, l.lat]); if (p) (l.status === 'law' || conf[l.chain] === 'confirmed' ? sure : ask).push(p); }
// Pins at the same spot look identical; draw each spot once (keeps the file light).
const thin = (arr) => { const seen = new Set(); return arr.filter(([x, y]) => { const k = `${Math.round(x / 3)},${Math.round(y / 3)}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((p, q) => p[1] - q[1]); };
const use = (arr, id) => thin(arr).map(([x, y]) => `<use href="#${id}" x="${x.toFixed(1)}" y="${y.toFixed(1)}"/>`).join('');
const pin = (id, fill, stroke) => `<g id="${id}"><path d="M0 0C-4.5-6.5-8-10-8-14.5a8 8 0 1 1 16 0C8-10 4.5-6.5 0 0Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/><circle cx="0" cy="-14.5" r="3.2" fill="${stroke}"/></g>`;
const total = L.length.toLocaleString('en-US');
const font = readFileSync('public/fonts/geist-latin.woff2').toString('base64');
const html = `<style>@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:400 700}html,body{margin:0}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${pin('s', '#b8f53a', '#0f3d2e')}${pin('a', '#ffffff', '#3d7a62')}</defs>
<rect width="100%" height="100%" fill="#cfe3ea"/>
<path d="${path(states)}" fill="#f3f6ef" stroke="#a9c2b4" stroke-width="1.3"/>
${use(ask, 'a')}${use(sure, 's')}
<g font-family="Geist, Arial, sans-serif"><rect x="0" y="${H - 58}" width="${W}" height="58" fill="#0f3d2e" fill-opacity="0.92"/>
<text x="28" y="${H - 20}" fill="#fff" font-size="28" font-weight="700">${total} places with free air ratings</text>
<text x="${W - 28}" y="${H - 20}" fill="#b8f53a" font-size="26" font-weight="700" text-anchor="end">freeairfortires.com</text></g></svg>`;

mkdirSync('public/img', { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
const png = await p.screenshot({ type: 'png' });
await b.close();
writeFileSync('scripts/.map.png', png);
console.log(`Map image: ${total} places (${sure.length} free by policy or law, ${ask.length} ask first).`);
