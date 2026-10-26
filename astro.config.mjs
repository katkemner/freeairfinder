import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://freeairfortires.com',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
