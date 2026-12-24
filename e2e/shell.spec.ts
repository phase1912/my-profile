import { expect, test } from '@playwright/test';
import {
  COLOURS,
  FOOTER_LINKS,
  groundBeforeCss,
  HOME_WORDS,
  presetStorage,
  recordThemeAtBody,
  storeNow,
  themeAtBody,
  touchTargetMisses,
} from './helpers';

const WIDTHS = [375, 768, 1280];
const THEMES = ['dark', 'light'];
const PATHS = ['/', '/uk/'];
const UNKNOWN = ['/no-such-page/', '/uk/no-such-page/'];
// A deploy build (CI on a run that deploys) has absolute canonical links on SITE_URL.
const SITE =
  process.env['DEPLOY'] === 'true' ? (process.env['SITE_URL'] ?? '').replace(/\/$/, '') : '';

// One test per acceptance criterion of docs/mvp/my-profile/plans/f1-site-shell.md; each runs
// in Chromium and in WebKit on an iPhone-sized screen.

test('MP-SHELL-01 header and footer show the shell at 1280 px (criterion 1)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const header = page.locator('header');
  await expect(header.getByTestId('logo')).toHaveText('~/bohdan-razhyk');
  const languages = page.getByTestId('lang-switch');
  await expect(languages.getByRole('link', { name: 'en', exact: true })).toBeVisible();
  await expect(languages.getByRole('link', { name: 'укр', exact: true })).toBeVisible();
  await expect(header.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link')).toHaveText(['projects/', 'cv/']);
  await expect(nav.getByRole('link', { name: 'cv/' })).not.toHaveAttribute('aria-current');
  const footer = page.getByTestId('footer');
  for (const id of Object.keys(FOOTER_LINKS)) await expect(footer.getByTestId(id)).toBeVisible();
  await expect(footer).toContainText('$ contact');
  await expect(footer.getByTestId('contact-email')).toHaveText('hello@gaurastudio.com');
  await expect(footer).toContainText('budget-planner/');
  await expect(footer).toContainText('life-planner/');
  await expect(footer.getByTestId('copyright')).toHaveText(
    '© 2026 Bohdan Razhyk · gaurastudio.com',
  );
  const box = await header.getByRole('button').boundingBox();
  expect(Math.round((box?.x ?? 0) + (box?.width ?? 0))).toBe(1240);
  const en = await languages.getByRole('link', { name: 'en', exact: true }).boundingBox();
  // The switch sits after text whose width Linux Chromium rounds per glyph (no subpixel
  // positioning), so it lands up to ~3 px from where macOS and the board put it.
  expect(Math.abs((en?.x ?? 0) - 1109.6), 'the switch starts where the board does').toBeLessThan(3);
});

test('MP-SHELL-02 the logo opens the home page of the same language (criterion 2)', async ({
  page,
}) => {
  const cases = [
    ['/', '/'],
    ['/uk/', '/uk/'],
    ['/404.html', '/'],
    ['/no-such-page/', '/'],
  ];
  for (const [path, home] of cases) {
    await page.goto(path ?? '/');
    await expect(page.getByTestId('logo')).toHaveAttribute('href', home ?? '/');
  }
  await page.goto('/uk/');
  await page.getByTestId('logo').click();
  await expect(page).toHaveURL('/uk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
});

test('MP-SHELL-10 a fresh browser renders dark from the first paint (criterion 3)', async ({
  page,
  request,
}) => {
  for (const path of PATHS) {
    const html = await (await request.get(path)).text();
    expect(html).toMatch(/<html[^>]*\sdata-theme="dark"/);
  }
  const [ground, body] = await groundBeforeCss(page, '/');
  expect(body, 'the stylesheet must still be held back').toBe('rgba(0, 0, 0, 0)');
  expect(ground).toBe(COLOURS.darkGround);
  await recordThemeAtBody(page);
  for (const path of PATHS) {
    await page.goto(path);
    expect(await themeAtBody(page)).toBe('dark');
    await expect(page.locator('body')).toHaveCSS('background-color', COLOURS.darkGround);
  }
});

test('MP-SHELL-10 a stored light theme applies before the first paint', async ({ page }) => {
  await presetStorage(page, { theme: 'light' });
  const [ground] = await groundBeforeCss(page, '/uk/');
  expect(ground).toBe(COLOURS.lightGround);
  await recordThemeAtBody(page);
  await page.goto('/');
  expect(await themeAtBody(page)).toBe('light');
  await expect(page.locator('body')).toHaveCSS('background-color', COLOURS.lightGround);
});

test('MP-SHELL-10 blocked storage falls back to dark and English without errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/uk/?lang=uk');
  await expect(page).toHaveURL('/uk/');
  expect(errors).toEqual([]);
});

test('MP-SHELL-09 theme toggle survives a reload and another page (criterion 4)', async ({
  page,
}) => {
  await page.goto('/');
  const button = page.locator('[data-theme-toggle]');
  await expect(button).toHaveAttribute('aria-label', 'Switch to light theme');
  await expect(button.locator('[data-icon="sun"]')).toBeVisible();
  await expect(button.locator('[data-icon="moon"]')).toBeHidden();
  await button.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(button).toHaveAttribute('aria-label', 'Switch to dark theme');
  await expect(button.locator('[data-icon="moon"]')).toBeVisible();
  await expect(button.locator('[data-icon="sun"]')).toBeHidden();
  await expect(page.locator('body')).toHaveCSS('background-color', COLOURS.lightGround);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(button).toHaveAttribute('aria-label', 'Switch to dark theme');
  await page.goto('/uk/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(button).toHaveAttribute('aria-label', 'Увімкнути темну тему');
  await button.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(button).toHaveAttribute('aria-label', 'Увімкнути світлу тему');
});

test('MP-SHELL-08 укр opens the Ukrainian page (criterion 5)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.getByTestId('lang-switch').getByRole('link', { name: 'укр', exact: true }).click();
  await expect(page).toHaveURL('/uk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.locator('h1')).toHaveText(HOME_WORDS.uk.name);
  await expect(page.getByTestId('role')).toHaveText(HOME_WORDS.uk.role);
  const switcher = page.getByTestId('lang-switch');
  const uk = switcher.getByRole('link', { name: 'укр', exact: true });
  await expect(uk).toHaveAttribute('aria-current', 'page');
  await expect(uk).toHaveCSS('color', COLOURS.darkAccent);
  await expect(switcher.getByRole('link', { name: 'en', exact: true })).not.toHaveAttribute(
    'aria-current',
  );
});

test('MP-SHELL-08 the language choice is kept on later visits (criterion 6)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const switcher = page.getByTestId('lang-switch');
  await page.goto('/');
  await switcher.getByRole('link', { name: 'укр', exact: true }).click();
  await expect(page).toHaveURL('/uk/');
  await page.goto('/');
  await expect(page).toHaveURL('/uk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await switcher.getByRole('link', { name: 'en', exact: true }).click();
  await expect(page).toHaveURL('/');
  expect(await page.evaluate(() => window.localStorage.getItem('lang'))).toBe('en');
  await page.goto('/');
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('MP-SHELL-08 a language link opened in a new tab stores the choice; the redirect keeps query and anchor', async ({
  page,
}) => {
  await page.goto('/uk/');
  await expect(page.getByTestId('lang-phone')).toHaveAttribute('href', '/?lang=en');
  await storeNow(page, { lang: 'uk' });
  await page.goto('/?ref=x#top');
  await expect(page).toHaveURL('/uk/?ref=x#top');
  await page.goto('/?lang=en');
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate(() => window.localStorage.getItem('lang'))).toBe('en');
});

test('MP-SHELL-13 the footer e-mail is a mailto link showing the address (f2 criterion 1)', async ({
  page,
}) => {
  for (const path of [...PATHS, UNKNOWN[1] ?? '/']) {
    await page.goto(path);
    const email = page.getByTestId('contact-email');
    await expect(email).toHaveText('hello@gaurastudio.com');
    await expect(email).toHaveAttribute('href', 'mailto:hello@gaurastudio.com');
    await expect(email).not.toHaveAttribute('target');
    await expect(email).toHaveCSS('font-size', '20px');
    await expect(email).toHaveCSS('font-weight', '500');
    const box = await email.boundingBox();
    expect(box?.height ?? 0, 'at least 44 px tall').toBeGreaterThanOrEqual(44);
    const contact = page.getByTestId('footer').getByText('contact', { exact: false }).first();
    const prompt = await contact.boundingBox();
    expect(box?.y ?? 0, 'under the $ contact prompt').toBeGreaterThan(prompt?.y ?? 0);
  }
});

test('MP-SHELL-14 MP-SHELL-15 footer links point at their pages in a new tab (criterion 7)', async ({
  page,
}) => {
  for (const path of [...PATHS, UNKNOWN[0] ?? '/']) {
    await page.goto(path);
    for (const [id, href] of Object.entries(FOOTER_LINKS)) {
      const link = page.getByTestId(id);
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    }
  }
});

test('MP-SHELL-17 no sideways scroll and 44 × 44 px controls at 375/768/1280 (criterion 8)', async ({
  page,
}) => {
  await page.goto('/');
  for (const theme of THEMES) {
    await storeNow(page, { theme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of PATHS) {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const where = `${path} ${theme} ${width}px`;
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `sideways scroll on ${where}`).toBeLessThanOrEqual(0);
        expect(await touchTargetMisses(page), `touch targets on ${where}`).toEqual([]);
      }
    }
  }
});

// f8 replaced the temporary home with the real one: the hero is the same, and its
// `cd projects/` is the page's one in-page link, to a section the page holds.
test('MP-SHELL-02 the home shows the hero in each language (criterion 9)', async ({
  page,
  request,
}) => {
  for (const words of Object.values(HOME_WORDS)) {
    await page.goto(words.path);
    const portrait = page.getByTestId('portrait');
    await expect(portrait).toHaveAttribute('alt', words.name);
    expect(await portrait.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const box = await portrait.boundingBox();
    expect(Math.round(box?.width ?? 0)).toBe(98);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${SITE}${words.path}`,
    );
    await expect(page.getByTestId('prompt')).toHaveText('$ whoami');
    await expect(page.locator('h1')).toHaveText(words.name);
    await expect(page.getByTestId('role')).toHaveText(words.role);
    await expect(page.getByTestId('intro')).toContainText(words.intro);
    const hrefs = await page
      .locator('a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    for (const href of hrefs) {
      expect(href, 'a link that leads nowhere').toMatch(/^(\/|https:\/\/|mailto:hello@|#)/);
      if (href.startsWith('/')) expect((await request.get(href)).status(), href).toBe(200);
      if (href.startsWith('#')) await expect(page.locator(href), href).toHaveCount(1);
    }
  }
});

test('MP-SHELL-20 the phone header is one row; from 768 px the desktop header (criterion 10)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const [path, other] of [
    ['/', 'укр'],
    ['/uk/', 'en'],
  ]) {
    await page.goto(path ?? '/');
    const header = page.locator('header');
    expect((await header.boundingBox())?.height).toBeLessThanOrEqual(57);
    await expect(page.getByTestId('lang-switch')).toBeHidden();
    const phone = page.getByTestId('lang-phone');
    await expect(phone).toHaveText(other ?? '');
    await expect(phone).toHaveCSS('color', COLOURS.darkMuted);
    const button = page.locator('[data-theme-toggle]');
    await expect(button).toHaveCSS('border-top-width', '0px');
    await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const rows = await header.locator('a, button, summary').evaluateAll((items) =>
      items
        .filter((item) => item.checkVisibility())
        .map((item) => item.getBoundingClientRect())
        .filter((box) => box.width > 0)
        .map((box) => Math.round(box.top)),
    );
    expect(new Set(rows).size, 'header controls on one row').toBe(1);
  }
  await page.setViewportSize({ width: 768, height: 800 });
  await page.goto('/');
  await expect(page.getByTestId('lang-switch')).toBeVisible();
  await expect(page.getByTestId('lang-phone')).toBeHidden();
  await expect(page.locator('[data-theme-toggle]')).toHaveCSS('border-top-width', '1px');
});

test('MP-SHELL-21 an unknown address shows the 404 page with status 404 (criterion 11)', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await storeNow(page, { lang: 'uk' });
  for (const path of UNKNOWN) {
    expect((await request.get(path)).status(), path).toBe(404);
    await page.goto(path);
    await expect(page, 'no redirect from a page without a twin').toHaveURL(path);
    await expect(page.getByTestId('not-found-en')).toContainText('Page not found');
    await expect(page.getByTestId('not-found-uk')).toContainText('Сторінку не знайдено');
    await expect(page.getByTestId('not-found-uk')).toHaveAttribute('lang', 'uk');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('header [aria-current]')).toHaveCount(0);
  }
});

test('MP-SHELL-21 the 404 home links choose their language over a stored one', async ({ page }) => {
  await page.goto('/');
  await storeNow(page, { lang: 'uk' });
  await page.goto(UNKNOWN[0] ?? '/');
  await expect(page.getByTestId('not-found-home-en')).toHaveAttribute('href', '/?lang=en');
  await page.getByTestId('not-found-home-en').click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await storeNow(page, { lang: 'en' });
  await page.goto(UNKNOWN[1] ?? '/');
  await expect(page.getByTestId('not-found-home-uk')).toHaveAttribute('href', '/uk/?lang=uk');
  await page.getByTestId('not-found-home-uk').click();
  await expect(page).toHaveURL('/uk/');
  expect(await page.evaluate(() => window.localStorage.getItem('lang'))).toBe('uk');
});
