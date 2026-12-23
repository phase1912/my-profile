/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

/**
 * Unit tests for helpers, scripts and single components (rendered by Astro's container API,
 * which needs Astro's own Vite setup); browser behaviour is covered by Playwright in e2e/.
 */
export default getViteConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Process CSS so `?raw` imports of stylesheets (inlined into <head>) carry their text.
    css: true,
  },
});
