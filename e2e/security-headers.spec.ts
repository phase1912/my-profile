import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { BEACON_TAG, startStaticSite, type StaticSite } from './static-server';

// Criteria 9 and 10 of docs/mvp/my-profile/plans/f2-ci-deploy.md, locally: the built site
// served with its own dist/_headers and Cloudflare's beacon tag, as Pages will serve it. The
// beacon's script is a local stand-in; on the host the smoke test checks the tag and the
// owner checks the live cookie jar by hand. `npm run build` must have run first.

const BEACON_URL = 'https://static.cloudflareinsights.com/beacon.min.js';
const REPORT_URL = 'https://cloudflareinsights.com/cdn-cgi/rum';
const PAGES = [
  '/',
  '/uk/',
  '/cv/',
  '/uk/cv/',
  '/projects/',
  '/uk/projects/',
  '/projects/accounts/',
  '/legal/',
  '/uk/legal/',
  // The tasks board exists only in a build with a feed (f10); `dist/` may have none.
  ...(existsSync('dist/now/index.html') ? ['/now/', '/uk/now/'] : []),
  // The writing section exists only in a build with a post (f11); the real `dist/` has none yet.
  ...(existsSync('dist/writing/index.html') ? ['/writing/', '/uk/writing/'] : []),
  '/no-such-page/',
];

/**
 * Starts recording CSP violations, script errors, console errors and failed asset loads
 * before any page script runs. The 404 page's own status is expected; a page's assets are not.
 */
async function watchViolations(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (message) => {
    const failedLoad = message.text().startsWith('Failed to load resource');
    if (message.type() === 'error' && !failedLoad) problems.push(`console: ${message.text()}`);
  });
  page.on('response', (response) => {
    const document = response.request().resourceType() === 'document';
    if (!document && response.status() >= 400) problems.push(`asset: ${response.url()}`);
  });
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  await page.exposeFunction('__reportViolation', (text: string) => problems.push(`csp: ${text}`));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as Record<string, (text: string) => void>)[
        '__reportViolation'
      ];
      report?.(`${event.effectiveDirective} blocked ${event.blockedURI || 'inline'}`);
    });
  });
  return problems;
}

const REPORTING_BEACON = `fetch(${JSON.stringify(REPORT_URL)}, { method: 'POST', body: '{}', keepalive: true });`;

/**
 * Answers the analytics requests locally: `beacon` is the script served for the beacon's
 * address (by default one that reports the way Cloudflare's does). Returns the reports seen.
 */
async function stubAnalytics(page: Page, beacon = REPORTING_BEACON): Promise<string[]> {
  const reports: string[] = [];
  await page.route(BEACON_URL, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: beacon }),
  );
  await page.route(REPORT_URL, (route) => {
    reports.push(route.request().method());
    return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
  });
  return reports;
}

/** Every cookie the page can see: the browser's jar and `document.cookie`. */
async function cookiesOf(page: Page): Promise<string[]> {
  const jar = (await page.context().cookies()).map((cookie) => cookie.name);
  const script = await page.evaluate(() => document.cookie);
  return [...jar, ...(script ? [script] : [])];
}

let site: StaticSite;

test.beforeAll(async () => {
  site = await startStaticSite('dist', BEACON_TAG);
});

test.afterAll(async () => {
  await site.close();
});

test('f2 criterion 9 every page carries the security headers; hashed assets are cached for good', async ({
  request,
}) => {
  for (const path of PAGES) {
    const response = await request.get(`${site.url}${path}`);
    const headers = response.headers();
    const csp = headers['content-security-policy'] ?? '';
    expect(csp, path).toMatch(/script-src 'self' 'sha256-[^']+'/);
    expect(csp).not.toContain('{{');
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('https://static.cloudflareinsights.com');
    expect(csp).toContain("connect-src 'self' https://cloudflareinsights.com");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
  }
  const html = await (await request.get(`${site.url}/`)).text();
  const asset = /\/_astro\/[^"]+\.css/.exec(html)?.[0] ?? '';
  const cached = await request.get(`${site.url}${asset}`);
  expect(cached.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});

test('f2 criterion 9 pages load with no CSP violation; theme, language and menu scripts still work', async ({
  page,
}) => {
  const problems = await watchViolations(page);
  await stubAnalytics(page);
  for (const path of PAGES) {
    await page.goto(`${site.url}${path}`);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  }
  await page.goto(`${site.url}/`);
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto(`${site.url}/uk/?lang=uk`);
  await expect(page).toHaveURL(`${site.url}/uk/`);
  // The head script replaces `/` with `/uk/` while `/` still loads: wait for that second
  // navigation itself (navigation timeout, and its load), not for `/`'s own load event.
  await page.goto(`${site.url}/`, { waitUntil: 'commit' });
  await page.waitForURL(`${site.url}/uk/`);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`${site.url}/cv/?lang=en`);
  await page.getByTestId('menu-button').click();
  await expect(page.getByTestId('menu-panel')).toBeVisible();
  // Only the menu script sets aria-expanded and moves focus; <details> alone does neither.
  await expect(page.getByTestId('menu-button')).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByTestId('menu-panel').getByRole('link', { name: 'projects/' }),
  ).toBeFocused();
  expect(problems).toEqual([]);
});

test('MP-SHELL-19 the analytics beacon loads and reports under the CSP, no cookie (f2 criterion 10)', async ({
  page,
}) => {
  const problems = await watchViolations(page);
  const reports = await stubAnalytics(page);
  for (const path of ['/', '/uk/']) {
    await page.goto(`${site.url}${path}`);
    await expect(page.locator(`script[src="${BEACON_URL}"]`)).toHaveCount(1);
  }
  await expect.poll(() => reports.length).toBeGreaterThan(1);
  expect(problems).toEqual([]);
  expect(await cookiesOf(page)).toEqual([]);
});

test('MP-SHELL-19 the cookie check catches a beacon that sets a cookie', async ({ page }) => {
  await stubAnalytics(page, `document.cookie = 'tracker=1; path=/'; ${REPORTING_BEACON}`);
  await page.goto(`${site.url}/`);
  await expect.poll(() => cookiesOf(page)).not.toEqual([]);
});

test('f2 criterion 9 an inline script the build did not hash is blocked', async ({ page }) => {
  const rogue = await startStaticSite('dist', '<script>window.__rogue = 1;</script>');
  try {
    const problems = await watchViolations(page);
    await page.goto(`${rogue.url}/`);
    await expect.poll(() => problems.some((p) => p.startsWith('csp: script-src'))).toBe(true);
    expect(await page.evaluate(() => 'rogue' in window || '__rogue' in window)).toBe(false);
  } finally {
    await rogue.close();
  }
});
