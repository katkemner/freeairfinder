import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';

const SITE = 'https://www.freeairfortires.com';

// Real "last changed" dates for the sitemap, so search engines can trust them.
// - Pages built from the store data (home, cities, states, chains, llms.txt): the date the data was last refreshed.
// - Blog posts: their own "updated" date from src/lib/posts.ts.
// - Hand-written pages: the dates below. Update the date when you change one of these pages.
const dataDate = JSON.parse(readFileSync('./src/data/meta.json', 'utf8')).dataDate;
const postDates = {};
for (const m of readFileSync('./src/lib/posts.ts', 'utf8').matchAll(/slug: '([^']+)'[\s\S]*?(?:updated|date): '(\d{4}-\d{2}-\d{2})'/g)) postDates[m[1]] = m[2];
const PAGE_DATES = {
  '/about/': '2026-10-26',
  '/privacy/': '2026-11-15',
  '/free-air-laws/': '2026-10-26',
  '/tire-pressure/': '2026-10-26',
  '/free-air-stats/': '2026-10-26',
  '/route/': '2026-10-25',
};

function lastmod(url) {
  const path = url.replace(SITE, '');
  if (PAGE_DATES[path]) return PAGE_DATES[path];
  const post = path.match(/^\/blog\/([^/]+)\/$/);
  if (post && postDates[post[1]]) return postDates[post[1]];
  if (path === '/blog/') return Object.values(postDates).sort().pop() || dataDate;
  return dataDate;
}

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/report/') && !page.includes('/404') && !page.includes('/embed/'),
      serialize(item) {
        item.lastmod = lastmod(item.url);
        if (item.url === `${SITE}/`) { item.priority = 1.0; item.changefreq = 'weekly'; }
        return item;
      },
    }),
  ],
});
