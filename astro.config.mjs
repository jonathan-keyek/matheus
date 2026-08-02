// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Update this to the real domain once it's connected — used for the
// sitemap and for absolute canonical/social preview URLs.
const SITE_URL = 'https://www.matheuspeulen.com';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  integrations: [sitemap()],
});
