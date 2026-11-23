// Tell Bing (and other IndexNow search engines) about pages that changed, so they're crawled quickly.
// Bing's index also feeds ChatGPT search and Copilot.
//
// Bing asks for "streaming", not batch mode: send only the URLs that changed, when they change.
// So by default this script compares the freshly built site (dist/) with the fingerprints saved
// last time (scripts/indexnow-manifest.json) and sends only new, changed or removed pages.
//
// Run after a deploy is live (dist/ must be the build that was deployed):
//   npm run indexnow                 changed pages only (normal use), then commit the manifest
//   npm run indexnow -- /a/ /b/      just these paths
//   npm run indexnow -- --dry-run    show what would be sent, send nothing
//   npm run indexnow -- --init       save fingerprints without sending (first run / reset)
//   npm run indexnow -- --force      send even if over the 100-URL safety cap
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SITE = 'https://www.freeairfortires.com';
const KEY = '587c3dc84d534e6861a7ffe340ba5f5e'; // must match public/587c3dc84d534e6861a7ffe340ba5f5e.txt
const DIST = 'dist';
const MANIFEST = 'scripts/indexnow-manifest.json';
const EXCLUDE = [/^\/embed\//, /^\/report\//, /^\/404/]; // same as the sitemap filter
const CHUNK = 500; // small requests, a few seconds apart
const CAP = 200; // safety cap per run: above this, send nothing and ask (use --force to send anyway)
// Data pages (cities, states, chains) only count as changed when a search engine would care: the title,
// description, canonical or headings changed (titles carry the place counts). Store-hour tweaks don't.
const DATA_PAGE = /^\/(cities|states|chains|free-air-badge|free-air-widget|route)\//;

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const paths = args.filter((a) => !a.startsWith('--'));

async function send(urls) {
  for (let i = 0; i < urls.length; i += CHUNK) {
    const batch = urls.slice(i, i + CHUNK);
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'www.freeairfortires.com', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: batch }),
    });
    console.log(`IndexNow: sent ${batch.length} URLs -> HTTP ${r.status}`);
    if (i + CHUNK < urls.length) await new Promise((res) => setTimeout(res, 3000));
  }
}

if (paths.length) {
  await send(paths.map((p) => (p.startsWith('http') ? p : SITE + p)));
  process.exit(0);
}

// Fingerprint what a reader and a search engine see: title, description, structured data and the
// page's main content. Asset hashes and other build noise are ignored, and so are the shared header
// and footer, so a sitewide footer tweak doesn't resend every page.
function fingerprint(html, light = false) {
  const pick = (re) => (html.match(re) || []).join('\n');
  const parts = light ? [
    pick(/<title>[\s\S]*?<\/title>/g),
    pick(/<meta name="description"[^>]*>/g),
    pick(/<link rel="canonical"[^>]*>/g),
    pick(/<h[12][\s>][\s\S]*?<\/h[12]>/g),
  ].join('\n').replace(/ data-astro-cid-[\w-]+(="[^"]*")?/g, '') : [
    pick(/<title>[\s\S]*?<\/title>/g),
    pick(/<meta name="description"[^>]*>/g),
    pick(/<link rel="canonical"[^>]*>/g),
    pick(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g),
    pick(/<main[\s\S]*?<\/main>/g),
  ].join('\n')
    .replace(/\/_astro\/[^"' )]+/g, '')
    .replace(/\?v=[0-9a-f]+/g, '')
    .replace(/ data-astro-cid-[\w-]+(="[^"]*")?/g, '')
    // Weekly refresh noise that appears on most pages: "As of Nov 21, 2026", "Data last refreshed
    // 2026-11-21", and the gas price box ("$3.40 ▼ 37¢ this week · week of Nov 16"). Without this,
    // every weekly refresh would resend almost the whole site.
    .replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}(?:, 20\d\d)?/g, '')
    .replace(/\b20\d\d-\d\d-\d\d\b/g, '')
    .replace(/\$\d+\.\d\d/g, '')
    .replace(/[▲▼][^<]*/g, '');
  if (light) return createHash('sha1').update(parts).digest('hex').slice(0, 16);
  return createHash('sha1').update(parts).digest('hex').slice(0, 16);
}

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (f === 'index.html') out.push(p);
  }
  return out;
}

if (!existsSync(DIST)) { console.error('No dist/ folder: run npm run build first (it must match the live deploy).'); process.exit(1); }
const now = {};
for (const file of walk(DIST)) {
  const path = '/' + relative(DIST, file).replace(/\\/g, '/').replace(/index\.html$/, '');
  if (EXCLUDE.some((re) => re.test(path))) continue;
  now[path] = fingerprint(readFileSync(file, 'utf8'), DATA_PAGE.test(path));
}
const before = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;

if (flags.has('--init') || !before) {
  writeFileSync(MANIFEST, JSON.stringify(now, null, 0) + '\n');
  console.log(`IndexNow: saved fingerprints for ${Object.keys(now).length} pages; nothing sent.${before ? '' : ' (first run)'}`);
  process.exit(0);
}

const changed = Object.keys(now).filter((p) => before[p] !== now[p]);
const removed = Object.keys(before).filter((p) => !(p in now));
const urls = [...changed, ...removed].map((p) => SITE + p);
console.log(`IndexNow: ${changed.length} new or changed, ${removed.length} removed, ${Object.keys(now).length - changed.length} unchanged.`);
if (flags.has('--dry-run')) { urls.slice(0, 50).forEach((u) => console.log('  ' + u)); if (urls.length > 50) console.log(`  ... and ${urls.length - 50} more`); process.exit(0); }
if (urls.length > CAP && !flags.has('--force')) {
  console.log(`IndexNow: ${urls.length} URLs is over the cap of ${CAP}. Nothing sent, fingerprints NOT updated.`);
  console.log('  Check why (npm run indexnow -- --dry-run). To send anyway: npm run indexnow -- --force');
  process.exit(2);
}
if (urls.length) await send(urls);
writeFileSync(MANIFEST, JSON.stringify(now, null, 0) + '\n');
console.log('IndexNow: fingerprints updated. Commit scripts/indexnow-manifest.json.');
