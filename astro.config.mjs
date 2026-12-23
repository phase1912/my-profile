// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// The public address is decided later (see docs/mvp/my-profile/decisions.md); until then
// SITE_URL, when set at build time, makes the hreflang alternates absolute.
const siteUrl = process.env['SITE_URL'];

export default defineConfig({
  ...(siteUrl ? { site: siteUrl } : {}),
  i18n: {
    locales: ['en', 'uk'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  server: { port: 4330 },
  vite: {
    plugins: [tailwindcss()],
  },
});
