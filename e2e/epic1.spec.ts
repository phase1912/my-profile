import { readFileSync } from 'node:fs';
import {
  expect,
  test,
  type BrowserContextOptions,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { readPdf } from '../scripts/lib/pdf-text';
import { wordsFor } from '../src/i18n';
import { pdfFileName } from '../src/lib/cv-pdf';
import { cvFile } from './cv-data';
import { compact, PHONE } from './cv-pdf-data';
import {
  builtAddresses,
  contentShape,
  missingTwins,
  pageProblems,
  sidewaysScroll,
  twinShapeProblems,
} from './epic1-sweep';
import { COLOURS, recordThemeAtBody, storeNow, themeAtBody } from './helpers';

// The acceptance of epic 1 (docs/mvp/my-profile/plans/epic-1-foundation-cv.md, "End-to-end
// scenarios"): one test per row, named as its Test column. Each walks a visitor's whole path
// through the real controls — the phone menu, the nav, the language switch, the theme button,
// ↓ cv.pdf — across the shell (f1), the CV data (f3), the page (f4) and the PDF (f5). The
// features' own criteria stay in their specs. Every row runs in Chromium and in WebKit on an
// iPhone; rows 2 and 3 walk the desktop header in Chromium and the phone header in WebKit.

type Theme = 'dark' | 'light';
const GROUND: Record<Theme, string> = { dark: COLOURS.darkGround, light: COLOURS.lightGround };

/** A tap on a touch screen, a click with a mouse. */
function press(target: Locator, touch: boolean | undefined): Promise<void> {
  return touch ? target.tap() : target.click();
}

/** The header's language link the visitor sees: `en | укр` from 768 px, the other one below. */
function languageLink(page: Page, name: 'en' | 'укр'): Locator {
  return page.locator('header').getByRole('link', { name, exact: true }).filter({ visible: true });
}

/** Fails when the open page scrolls sideways at its width. */
async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  expect(await sidewaysScroll(page), `sideways scroll on ${where}`).toBeLessThanOrEqual(0);
}

/** Goes to the CV as the visitor does: the nav from 768 px, the phone menu below it. */
async function openCv(page: Page, touch: boolean | undefined): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) >= 768) {
    await press(page.getByTestId('nav-cv'), touch);
  } else {
    await press(page.getByTestId('menu-button'), touch);
    const panel = page.getByTestId('menu-panel');
    await expect(panel).toBeVisible();
    await expectNoSidewaysScroll(page, `${new URL(page.url()).pathname} with the menu open`);
    await press(panel.getByRole('link', { name: 'cv/' }), touch);
  }
  await expect(page).toHaveURL(/\/cv\/$/);
}

/** Presses ↓ cv.pdf; returns the name the browser saves the file under and the file's lines. */
async function downloadCv(
  page: Page,
  touch: boolean | undefined,
): Promise<{ name: string; lines: string[] }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    press(page.getByTestId('cv-download'), touch),
  ]);
  const pages = await readPdf(readFileSync(await download.path()));
  const lines = pages.flatMap((sheet) => sheet.lines.map((line) => line.text));
  return { name: download.suggestedFilename(), lines };
}

/** Text without whitespace or case: the PDF prints the name letter-spaced in capitals. */
const loose = (text: string): string => compact(text).toLowerCase();

/** The theme the open page shows, and (when recorded) the one its first paint had. */
async function expectTheme(page: Page, theme: Theme, firstPaint = true): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.locator('body')).toHaveCSS('background-color', GROUND[theme]);
  if (firstPaint) expect(await themeAtBody(page), 'the theme of the first paint').toBe(theme);
}

/** The project's device (size, touch, user agent) and address, for a second, fresh browser. */
function sameDevice(info: TestInfo): BrowserContextOptions {
  const { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = info.project.use;
  const options = { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch };
  return Object.fromEntries(
    Object.entries(options).filter(([, value]) => value !== undefined),
  ) as BrowserContextOptions;
}

/** From the home page through the phone menu to the CV, then down to its education. */
async function walkToEducation(page: Page): Promise<void> {
  await page.goto('/');
  await expectNoSidewaysScroll(page, '/ at 375 px');
  await openCv(page, true);
  await expectNoSidewaysScroll(page, '/cv/ at 375 px');
  const education = page.getByTestId('cv-education');
  await education.scrollIntoViewIfNeeded();
  await expect(education.getByRole('heading', { level: 2 })).toBeInViewport();
  await expectNoSidewaysScroll(page, '/cv/ scrolled to the education');
}

/**
 * The English PDF a recruiter keeps: its name, the CV's name and every employer of en.json in
 * its text, and no phone number. The text is checked softly, so one run names every miss.
 */
function expectRecruiterPdf(pdf: { name: string; lines: string[] }): void {
  expect(pdf.name).toBe(pdfFileName('en'));
  const cv = cvFile('en');
  expect.soft(loose(pdf.lines.join('')), 'the name').toContain(loose(cv.basics.name));
  expect(cv.work.length, 'employers to look for').toBeGreaterThan(0);
  for (const job of cv.work) {
    const printed = pdf.lines.some((line) => line.startsWith(job.name));
    expect.soft(printed, `employer ${job.name}`).toBe(true);
  }
  expect.soft(pdf.lines.join('\n'), 'no phone number').not.toMatch(PHONE);
}

test('recruiter on a phone', async ({ browser }, testInfo) => {
  // A 375 px touch screen in this project's engine: taps, as on a phone, in Chromium too.
  const phone = await browser.newContext({
    ...sameDevice(testInfo),
    viewport: { width: 375, height: 812 },
    hasTouch: true,
  });
  try {
    const page = await phone.newPage();
    await walkToEducation(page);
    expectRecruiterPdf(await downloadCv(page, true));
  } finally {
    await phone.close();
  }
});

/** The Ukrainian CV is on screen: the page's language and the name from the Ukrainian file. */
async function expectUkrainianCv(page: Page): Promise<void> {
  await expect(page).toHaveURL('/uk/cv/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.locator('h1')).toHaveText(cvFile('uk').basics.name);
}

test('ukrainian reader', async ({ page, context, hasTouch }) => {
  await page.goto('/cv');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await press(languageLink(page, 'укр'), hasTouch);
  await expectUkrainianCv(page);
  await page.reload();
  await expectUkrainianCv(page);
  await page.close();

  // Coming back later: a new tab of the same browser, the bare address typed in. The stored
  // choice (src/scripts/head-boot.js) opens the Ukrainian twin before the page is shown.
  const later = await context.newPage();
  await later.goto('/');
  await expect(later).toHaveURL('/uk/');
  await expect(later.locator('html')).toHaveAttribute('lang', 'uk');
  await openCv(later, hasTouch);
  await expectUkrainianCv(later);
  const pdf = await downloadCv(later, hasTouch);
  expect(pdf.name).toBe(pdfFileName('uk'));
  expect(loose(pdf.lines.join('')), 'the Ukrainian CV').toContain(loose(cvFile('uk').basics.name));
});

test('theme is remembered', async ({ page, browser, hasTouch }, testInfo) => {
  const words = wordsFor('en').header;
  await recordThemeAtBody(page);
  await page.goto('/');
  await expectTheme(page, 'dark');
  await press(page.getByRole('button', { name: words.themeToLight }), hasTouch);
  await expectTheme(page, 'light', false);
  await expect(page.getByRole('button', { name: words.themeToDark })).toBeVisible();
  await openCv(page, hasTouch);
  await expectTheme(page, 'light');
  await page.reload();
  await expectTheme(page, 'light');

  const fresh = await browser.newContext(sameDevice(testInfo));
  try {
    const other = await fresh.newPage();
    await recordThemeAtBody(other);
    await other.goto('/cv/');
    await expectTheme(other, 'dark');
    await expect(other.getByRole('button', { name: words.themeToLight })).toBeVisible();
  } finally {
    await fresh.close();
  }
});

/** How many columns the CV's visible blocks stand in, and whether they overlap downwards. */
async function cvColumns(page: Page): Promise<{ columns: number; stacked: boolean }> {
  const boxes = await page.locator('main section').evaluateAll((sections) =>
    sections
      .filter((section) => section.checkVisibility())
      .map((section) => section.getBoundingClientRect())
      .map((box) => ({ left: Math.round(box.left), top: box.top, bottom: box.bottom })),
  );
  const stacked = boxes.every(
    (box, index) => index === 0 || box.top >= (boxes[index - 1]?.bottom ?? 0) - 1,
  );
  return { columns: new Set(boxes.map((box) => box.left)).size, stacked };
}

/** The CV on a laptop screen: the dark theme, header, footer and ↓ cv.pdf, two columns. */
async function expectScreenView(page: Page): Promise<void> {
  await expectTheme(page, 'dark', false);
  for (const shown of [page.locator('header'), page.getByTestId('footer')]) {
    await expect(shown).toBeVisible();
  }
  await expect(page.getByTestId('cv-download')).toBeVisible();
  expect((await cvColumns(page)).columns, 'two columns on screen').toBe(2);
}

/** The printed CV: light paper and text, no header, footer or buttons, one column. */
async function expectPrintView(page: Page): Promise<void> {
  const html = page.locator('html');
  await expect(html).toHaveCSS('color-scheme', 'light');
  await expect(html).toHaveCSS('background-color', COLOURS.lightSurface);
  await expect(page.locator('body')).toHaveCSS('background-color', COLOURS.lightSurface);
  await expect(page.locator('h1')).toHaveCSS('color', COLOURS.lightText);
  await expect(page.locator('header')).toBeHidden();
  await expect(page.getByTestId('footer')).toBeHidden();
  const controls = page.locator('button, summary, [data-testid="cv-download"]');
  expect(await controls.count(), 'controls to hide').toBeGreaterThan(0);
  for (const control of await controls.all()) await expect(control).toBeHidden();
  const email = page.getByTestId('cv-contact-email');
  await expect(email, 'contacts print as text, not buttons').toHaveCSS('border-top-width', '0px');
  await expect(email).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await cvColumns(page), 'one column, block under block').toEqual({
    columns: 1,
    stacked: true,
  });
}

test('cv prints cleanly', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/cv');
  await expectScreenView(page);
  await page.emulateMedia({ media: 'print' });
  await expectPrintView(page);
  if (browserName === 'chromium') {
    // Only Chromium prints to a file: the printed text has the CV and nothing of the chrome.
    const printed = await readPdf(await page.pdf({ format: 'A4' }));
    const text = loose(printed.flatMap((sheet) => sheet.lines.map((line) => line.text)).join(''));
    const words = wordsFor('en');
    expect(text).toContain(loose(cvFile('en').basics.name));
    const logo = `${words.brand.prompt}${words.brand.handle}`;
    for (const chrome of [logo, words.footer.copyright, words.cv.download]) {
      expect(text, `"${chrome}" is not printed`).not.toContain(loose(chrome));
    }
  }
  await page.emulateMedia({ media: 'screen' });
  await expectScreenView(page);
});

// The stop list (the owner's banned words) is this row's third part. It is private, so no test
// reads it: `npm run check:content` scans the same built pages in dist/ (and the PDFs' text)
// against it in CI and before every push.
test('every page, every width', async ({ page }) => {
  // Six loads per built page, and every new page adds six: past the default 30 s on a busy run.
  test.setTimeout(180_000);
  const addresses = builtAddresses();
  expect(addresses.length, 'pages in dist/: run npm run build first').toBeGreaterThan(0);
  expect(missingTwins(addresses)).toEqual([]);
  const problems: string[] = [];
  const shapes = new Map<string, string>();
  await page.goto('/');
  for (const theme of ['dark', 'light'] as const) {
    await storeNow(page, { theme });
    for (const width of [375, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const { path, status } of addresses) {
        const where = `${path} ${theme} ${width}px`;
        const response = await page.goto(path);
        // WebKit may answer a page it has cached with 304 (not modified) instead of 200.
        expect(status === 200 ? [200, 304] : [status], where).toContain(response?.status());
        await expectTheme(page, theme, false);
        problems.push(...(await pageProblems(page)).map((problem) => `${where}: ${problem}`));
        if (!shapes.has(path)) shapes.set(path, await contentShape(page));
      }
    }
  }
  expect([...problems, ...twinShapeProblems(shapes)]).toEqual([]);
});
