// @ts-check
import { defineConfig } from 'astro/config';

// SITE_URL and BASE_PATH let us switch to a custom domain later without code changes.
// For a custom domain: SITE_URL=https://example.com and BASE_PATH=/
const site = process.env.SITE_URL ?? 'https://hporro.github.io';
const base = process.env.BASE_PATH ?? '/portfolio-karina';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'es', 'fr'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: true,
      redirectToDefaultLocale: true,
    },
  },
});
