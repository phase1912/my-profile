import { defineConfig, devices } from '@playwright/test';

/** The private CV copy's spec (MP-PDF-05): a whole build and print per run. */
const PRIVATE = /cv-pdf-private\.spec\.ts$/;

/** Browser tests run against the built site served by `npm run preview` (port 4331). */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4331',
    trace: 'retain-on-failure',
  },
  // The home page's feed tests open extra builds (with the fixture feed, with none, a year of
  // weeks), built once per run into the run's own temporary folder (e2e/home-sites.ts).
  globalSetup: './e2e/home-sites-setup.ts',
  globalTeardown: './e2e/home-sites-teardown.ts',
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: PRIVATE },
    { name: 'webkit-iphone', use: { ...devices['iPhone 15'] }, testIgnore: PRIVATE },
    // `npm run pdf:private` builds the site and prints: after the others, one test at a time,
    // so its load never meets the timing-sensitive browser tests.
    {
      name: 'pdf-private',
      testMatch: PRIVATE,
      fullyParallel: false,
      dependencies: ['chromium', 'webkit-iphone'],
    },
  ],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4331',
    // Locally a preview already serving this repository's dist/ is reused; CI always starts its own.
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});
