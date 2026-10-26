// Tell Bing (and other IndexNow search engines) about the site's pages so they're crawled quickly.
// Bing's index also feeds ChatGPT search and Copilot.
// Run after a deploy is live:  npm run indexnow            (all pages in the live sitemap)
//                              npm run indexnow -- /a/ /b/  (just these paths)
const SITE = 'https://www.freeairfortires.com';
const KEY = '587c3dc84d534e6861a7ffe340ba5f5e'; // must match public/587c3dc84d534e6861a7ffe340ba5f5e.txt

async function sitemapUrls() {
  const idx = await (await fetch(`${SITE}/sitemap-index.xml`)).text();
  const maps = [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const urls = [];
  for (const m of maps) urls.push(...[...(await (await fetch(m)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]));
  return urls;
}

const args = process.argv.slice(2);
const urls = args.length ? args.map((p) => (p.startsWith('http') ? p : SITE + p)) : await sitemapUrls();
for (let i = 0; i < urls.length; i += 10000) {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'www.freeairfortires.com', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow: sent ${Math.min(10000, urls.length - i)} URLs -> HTTP ${r.status}`);
}
