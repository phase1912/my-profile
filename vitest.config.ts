import { defineConfig } from 'vitest/config';

/** Unit tests for helpers and scripts; browser behaviour is covered by Playwright in e2e/. */
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Process CSS so `?raw` imports of stylesheets (inlined into <head>) carry their text.
    css: true,
  },
});
