import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const built = new Date().toISOString();

export default defineConfig({
  site: 'https://www.freeairfortires.com',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/report/') && !page.includes('/404'),
      // Data is refreshed on each build, so every page's lastmod is the build time.
      serialize(item) {
        item.lastmod = built;
        if (item.url === 'https://www.freeairfortires.com/') { item.priority = 1.0; item.changefreq = 'weekly'; }
        return item;
      },
    }),
  ],
});
