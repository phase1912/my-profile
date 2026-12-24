import { expect, test, type Page } from '@playwright/test';
import { tokenColours } from './cv-data';
import { COLOURS, FOOTER_LINKS, storeNow, touchTargetMisses } from './helpers';

// One test per acceptance criterion of docs/mvp/my-profile/plans/f4-cv-page.md; each runs in
// Chromium and WebKit. Criterion 1 is in cv-content.spec.ts, 8 in cv-print.spec.ts, 6 and 7
// (the nav and the phone menu) in nav.spec.ts.

const PAGES = [
  { locale: 'en', path: '/cv/', twin: '/uk/cv/', years: 'years of experience', now: 'now' },
  { locale: 'uk', path: '/uk/cv/', twin: '/cv/', years: 'років досвіду', now: 'дотепер' },
] as const;
const WIDTHS = [375, 768, 1280];
const SITE =
  process.env['DEPLOY'] === 'true' ? (process.env['SITE_URL'] ?? '').replace(/\/$/, '') : '';

/** The page box of a test id's element. */
async function box(
  page: Page,
  id: string,
): Promise<{ x: number; y: number; w: number; h: number }> {
  const found = await page.getByTestId(id).first().boundingBox();
  if (!found) throw new Error(`${id} is not visible`);
  return { x: found.x, y: found.y, w: found.width, h: found.height };
}

test('MP-CV-03 email, linkedin and github open the mail app and the profiles (criterion 2)', async ({
  page,
}) => {
  for (const { path } of PAGES) {
    await page.goto(path);
    const email = page.getByTestId('cv-contact-email');
    await expect(email).toHaveText('email');
    await expect(email).toHaveAttribute('href', 'mailto:hello@gaurastudio.com');
    await expect(email).not.toHaveAttribute('target');
    for (const network of ['linkedin', 'github']) {
      const link = page.getByTestId(`cv-contact-${network}`);
      await expect(link).toHaveAttribute('href', FOOTER_LINKS[`profile-${network}`] ?? '');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoopener\b/);
    }
  }
});

test('MP-CV-13 two columns at 1280 px as B-cv-desktop (criterion 3)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/cv/');
  const portrait = await box(page, 'cv-portrait');
  expect(Math.round(portrait.w), '120 px photo with its 1 px border').toBe(122);
  await expect(page.locator('h1')).toHaveCSS('font-size', '52px');
  const summary = await box(page, 'cv-summary');
  const experience = await box(page, 'cv-experience');
  const skills = await box(page, 'cv-skills');
  for (const id of ['cv-education', 'cv-languages', 'cv-note']) {
    const side = await box(page, id);
    expect(side.x, `${id} sits in the right column`).toBeGreaterThan(experience.x + experience.w);
  }
  expect(Math.abs(skills.y - summary.y), 'both columns start on one line').toBeLessThan(1);
  expect(experience.y).toBeGreaterThan(summary.y + summary.h);
  expect(Math.round(experience.x)).toBe(40);
  expect(Math.round(skills.x + skills.w)).toBe(1240);
  expect(experience.w / skills.w).toBeGreaterThan(1.6);
  await expect(page.getByTestId('cv-dot-current').first()).toBeHidden();
  expect((await box(page, 'cv-contact-email')).h, '48 px plus the border, as drawn').toBe(50);
  const head = page.getByTestId('cv-project-head').nth(3);
  const [name, period] = await head.evaluate((row) =>
    [row.querySelector('h4'), row.querySelector('span[data-testid]')].map(
      (el) => el?.getBoundingClientRect().top ?? 0,
    ),
  );
  expect(Math.abs((name ?? 0) - (period ?? 0)), 'period at the top of the name row').toBeLessThan(
    1,
  );
});

/** The phone board's finer measures: language pairs, button height, 19 px project names. */
async function expectPhoneDetails(page: Page): Promise<void> {
  const pair = async (code: string): Promise<number> =>
    (await page.getByTestId(`cv-language-${code}`).locator('dd').boundingBox())?.y ?? 0;
  expect(await pair('uk'), 'two languages to a line').toBe(await pair('en'));
  expect(await pair('pl')).toBe(await pair('ru'));
  expect(await pair('ru')).toBeGreaterThan(await pair('en'));
  expect((await box(page, 'cv-contact-email')).h, '44 px plus the border, as drawn').toBe(46);
  const nameLines = await page
    .getByTestId('cv-project-head')
    .evaluateAll((heads) => heads.map((head) => head.getBoundingClientRect().height));
  for (const height of nameLines) {
    const lines = height / 19;
    expect(Math.abs(lines - Math.round(lines)), `name lines of 19 px (got ${height})`).toBeLessThan(
      0.05,
    );
  }
  expect(nameLines.map(Math.round), 'one name wraps to two lines: 38 px').toContain(38);
}

test('MP-CV-14 MP-SHELL-17 one column with the timeline at 375 px; no sideways scroll (criterion 4)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/cv/');
  expect(Math.round((await box(page, 'cv-portrait')).w), '80 px photo').toBe(82);
  await expect(page.getByTestId('cv-dot-current')).toHaveCount(2);
  await expect(page.getByTestId('cv-dot-past')).toHaveCount(3);
  await expect(page.getByTestId('cv-dot-current').first()).toBeVisible();
  await expect(page.getByTestId('cv-timeline')).toHaveCSS('border-left-width', '1px');
  const timeline = await box(page, 'cv-timeline');
  for (const id of ['cv-dot-current', 'cv-dot-past']) {
    const dot = await box(page, id);
    expect([dot.w, dot.h], `${id}: 11 px outside`).toEqual([11, 11]);
    expect(Math.abs(dot.x + dot.w / 2 - (timeline.x + 0.5)), 'dot on the rule').toBeLessThan(1.5);
  }
  const skillsTitle = await page.getByTestId('cv-skills').locator('h2').boundingBox();
  expect(Math.round((skillsTitle?.y ?? 0) - (timeline.y + timeline.h)), 'timeline to skills').toBe(
    36,
  );
  await expect(page.getByTestId('cv-job-line')).toHaveCount(5);
  const line = await box(page, 'cv-job-line');
  expect((await box(page, 'cv-project-budget-planner')).y - (line.y + line.h)).toBe(16);
  await expectPhoneDetails(page);
  await expect(page.getByTestId('cv-skills')).toHaveCSS('border-top-width', '0px');
  const widths = await page
    .getByRole('list', { name: 'Contacts' })
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().width)));
  expect(new Set(widths).size, 'the three buttons share the width').toBe(1);
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.getByTestId('cv-dot-current').first()).toBeHidden();
  await expect(page.getByTestId('cv-skills')).toHaveCSS('border-top-width', '1px');
  const wide = await box(page, 'cv-experience');
  expect((await box(page, 'cv-skills')).y, 'one column at 768').toBeGreaterThan(wide.y + wide.h);
  for (const { path } of PAGES) {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `sideways scroll on ${path} at ${width}px`).toBeLessThanOrEqual(0);
      const misses = await touchTargetMisses(
        page,
        'header a, header button, header summary, main a, footer a',
      );
      expect(misses, `touch targets on ${path} at ${width}px`).toEqual([]);
    }
  }
});

test('MP-CV-13 both themes at every width use token colours only (criterion 5)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const tokens = tokenColours();
  await page.goto('/cv/');
  for (const theme of ['dark', 'light'] as const) {
    await storeNow(page, { theme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/cv/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const used = await page.locator('header *, main *').evaluateAll((items) =>
        items.flatMap((item) =>
          [null, '::before', '::after', '::marker'].flatMap((pseudo) => {
            const style = getComputedStyle(item, pseudo);
            return [
              style.color,
              style.backgroundColor,
              style.borderTopColor,
              style.borderRightColor,
              style.borderBottomColor,
              style.borderLeftColor,
              style.outlineColor,
              style.textDecorationColor,
            ];
          }),
        ),
      );
      const foreign = [...new Set(used)].filter(
        (colour) => colour !== 'rgba(0, 0, 0, 0)' && !tokens[theme].has(colour),
      );
      expect(foreign, `colours outside the tokens in ${theme} at ${width}px`).toEqual([]);
      const card = theme === 'dark' ? COLOURS.darkSurface : COLOURS.lightSurface;
      await expect(page.getByTestId('cv-summary')).toHaveCSS('background-color', card);
    }
  }
});

test('MP-CV-11 MP-CV-12 the note and the updated date sit above the footer (criterion 9)', async ({
  page,
}) => {
  const words = {
    en: ['This page prints as a clean PDF', 'updated 23.12.2026'],
    uk: ['Ця сторінка друкується як охайний PDF', 'оновлено 23.12.2026'],
  };
  for (const { locale, path } of PAGES) {
    await page.goto(path);
    const [note, updated] = words[locale];
    await expect(page.getByTestId('cv-note')).toContainText(note ?? '');
    await expect(page.getByTestId('cv-updated')).toHaveText(updated ?? '');
    // WebKit can still be reflowing for a late font; measure both boxes on the final layout.
    await page.evaluate(() => document.fonts.ready);
    const line = await box(page, 'cv-updated');
    const footer = await box(page, 'footer');
    expect(line.y + line.h, 'the updated line ends above the footer').toBeLessThanOrEqual(footer.y);
    expect((await box(page, 'cv-note')).y).toBeLessThan(line.y);
  }
});

test('MP-SHELL-08 укр opens the Ukrainian CV; canonical and hreflang name the twins (criterion 10)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/cv/');
  await page.getByTestId('lang-switch').getByRole('link', { name: 'укр', exact: true }).click();
  await expect(page).toHaveURL('/uk/cv/');
  await expect(page.locator('h1')).toHaveText('Богдан Ражик');
  for (const { path, locale, twin } of PAGES) {
    await page.goto(`${path}?lang=${locale}`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${path}`);
    const alternate = (lang: string): ReturnType<Page['locator']> =>
      page.locator(`link[rel="alternate"][hreflang="${lang}"]`);
    await expect(alternate(locale)).toHaveAttribute('href', `${SITE}${path}`);
    await expect(alternate(locale === 'en' ? 'uk' : 'en')).toHaveAttribute(
      'href',
      `${SITE}${twin}`,
    );
    await expect(alternate('x-default')).toHaveAttribute('href', `${SITE}/cv/`);
  }
});

test('MP-CV-02 every control leads somewhere, the cv.pdf button to its PDF (criterion 11)', async ({
  page,
  request,
}) => {
  for (const { locale, path } of PAGES) {
    await page.goto(path);
    // f5 added the button (plans/f5-cv-pdf.md, criterion 7): one, to this language's file.
    await expect(page.getByTestId('cv-download')).toHaveCount(1);
    await expect(page.getByTestId('cv-download')).toHaveAttribute(
      'href',
      `/cv/cv-bohdan-razhyk-${locale}.pdf`,
    );
    await expect(page.locator('main button')).toHaveCount(0);
    const hrefs = await page
      .locator('a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    for (const href of hrefs) {
      expect(href, 'a link that leads nowhere').toMatch(/^(\/|https:\/\/|mailto:hello@)/);
      if (href.startsWith('/')) expect((await request.get(href)).status(), href).toBe(200);
    }
  }
});
