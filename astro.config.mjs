// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { siteUrlFor } from './scripts/lib/site-url.ts';
import { securityHeaders } from './scripts/lib/security-headers.ts';

// The public address makes `canonical` and `hreflang` absolute. The deploy job sets
// DEPLOY=true and SITE_URL (the Pages address, later the custom domain); a deploy build without
// an https SITE_URL fails here. Local builds work without it.
const siteUrl = siteUrlFor(process.env);

export default defineConfig({
  ...(siteUrl ? { site: siteUrl } : {}),
  i18n: {
    locales: ['en', 'uk'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  integrations: [securityHeaders()],
  server: { port: 4330 },
  vite: {
    plugins: [tailwindcss()],
  },
});
