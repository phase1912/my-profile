import { defineConfig, devices } from '@playwright/test';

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
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit-iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4331',
    // Locally a preview already serving this repository's dist/ is reused; CI always starts its own.
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});
