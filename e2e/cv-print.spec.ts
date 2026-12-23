import { expect, test, type Page } from '@playwright/test';
import { cvFile } from './cv-data';
import { COLOURS, storeNow } from './helpers';
import { printedHeadings } from './pdf-outline';

// Criterion 8 of docs/mvp/my-profile/plans/f4-cv-page.md (MP-CV-15): what printing gives.
// The print styles are checked under print media in Chromium and WebKit; where the page
// breaks fall is checked on a real A4 PDF, which only Chromium can print.

const PAGES = ['/cv/', '/uk/cv/'];
/** A4 at 96 px per inch, less the 16 mm top and bottom margins of `@page`. */
const CONTENT_BOTTOM = 1122.52 - 60.47;
/** Room for one line of what follows a heading. */
const ONE_LINE = 18;

/** How every printed link lays out its `::after` address under print media. */
function printedLinks(
  page: Page,
): Promise<{ id: string; content: string; position: string; transform: string; grows: number }[]> {
  return page.locator('a[data-print-href]').evaluateAll((links) =>
    links.map((link) => {
      const style = getComputedStyle(link, '::after');
      const range = document.createRange();
      range.selectNodeContents(link.firstChild as Node);
      return {
        id: link.getAttribute('data-testid') ?? '',
        content: style.content,
        position: style.position,
        transform: style.transform,
        // How far the link's box reaches past its word: the address laid out after it.
        grows: link.getBoundingClientRect().width - range.getBoundingClientRect().width,
      };
    }),
  );
}

/** Every printed address is text after its word: static, untransformed, taking room. */
async function expectAddressesAfterText(page: Page): Promise<void> {
  const links = await printedLinks(page);
  const cv = cvFile('en');
  expect(links.length, 'the e-mail and every profile').toBe(1 + cv.basics.profiles.length);
  for (const link of links) {
    expect(link.position, link.id).toBe('static');
    expect(link.transform, link.id).toBe('none');
    expect(link.grows, `${link.id}: the address follows the word`).toBeGreaterThan(60);
  }
  expect(links.map((link) => link.content).join(' ')).toContain('hello@gaurastudio.com');
}

test('MP-CV-15 printing gives white paper, one column, no chrome (criterion 8)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/cv/');
  await storeNow(page, { theme: 'dark' });
  await page.reload();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('html')).toHaveCSS('background-color', COLOURS.lightSurface);
  await expect(page.locator('body')).toHaveCSS('background-color', COLOURS.lightSurface);
  await expect(page.locator('h1')).toHaveCSS('color', COLOURS.lightText);
  for (const hidden of ['menu-button', 'cv-note', 'cv-dot-current']) {
    await expect(page.getByTestId(hidden).first()).toBeHidden();
  }
  await expect(page.locator('header')).toBeHidden();
  await expect(page.getByTestId('footer')).toBeHidden();
  await expect(page.getByTestId('cv-summary')).toHaveCSS('border-top-width', '0px');
  await expect(page.getByTestId('cv-contact-email')).toHaveCSS('border-top-width', '0px');
  const experience = await page.getByTestId('cv-experience').boundingBox();
  const skills = await page.getByTestId('cv-skills').boundingBox();
  expect(skills?.y ?? 0, 'one column').toBeGreaterThanOrEqual(
    (experience?.y ?? 0) + (experience?.height ?? 0),
  );
});

test('MP-CV-15 printed addresses follow their link as text, never on top of it', async ({
  page,
}) => {
  await page.goto('/cv/');
  await page.emulateMedia({ media: 'print' });
  await expectAddressesAfterText(page);
  await expect(page.locator('h3 a')).toHaveCount(0);
  // A printed link that also carries `hit-area` (whose ::after is an absolute tap target on
  // screen) must still print its address as text after the word.
  await page.getByTestId('cv-contact-github').evaluate((link) => link.classList.add('hit-area'));
  await expectAddressesAfterText(page);
});

test('MP-CV-15 print keeps blocks whole and headings with what follows (styles)', async ({
  page,
}) => {
  await page.goto('/cv/');
  await page.emulateMedia({ media: 'print' });
  const styles = (selector: string, property: 'breakInside' | 'breakAfter'): Promise<string[]> =>
    page
      .locator(selector)
      .evaluateAll(
        (items, name) => items.map((item) => getComputedStyle(item)[name as 'breakInside']),
        property,
      );
  expect(new Set(await styles('main h2', 'breakAfter'))).toEqual(new Set(['avoid']));
  expect(await styles('[data-testid="cv-job"] > div:first-of-type', 'breakAfter')).toEqual(
    cvFile('en').work.map(() => 'avoid'),
  );
  for (const selector of [
    '[data-testid^="cv-project-"]:not([data-testid$="-period"]):not([data-testid$="-head"])',
    '[data-testid^="cv-skill-"]',
    '[data-testid="cv-education-entry"]',
    '[data-testid="cv-achievements"]',
    '[data-testid="cv-languages"] dl',
  ]) {
    const values = await styles(selector, 'breakInside');
    expect(values.length, selector).toBeGreaterThan(0);
    expect(new Set(values), selector).toEqual(new Set(['avoid']));
  }
});

test('MP-CV-15 on A4 no heading ends a page and a job starts with its first project', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium prints to PDF');
  // Method: Chromium prints the real A4 PDF with an outline, which records the page and the top
  // of every heading (h2 sections, h3 jobs and schools, h4 projects). A section or school
  // heading must leave room for a line of what follows it on its page; a job's heading must
  // share its page with its first project's heading; a project's heading must have its stack
  // line and first point under it on the same page.
  for (const path of PAGES) {
    await page.goto(path);
    const pdf = await page.pdf({ format: 'A4', outline: true, tagged: true });
    const printed = printedHeadings(pdf);
    await page.emulateMedia({ media: 'print' });
    const shown = await page.locator('main :is(h1, h2, h3, h4)').evaluateAll((items) =>
      items.map((item) => {
        const top = item.getBoundingClientRect().top;
        const point = item
          .closest('[data-testid="cv-project-head"]')
          ?.parentElement?.querySelector('li');
        return {
          level: item.tagName,
          height: item.getBoundingClientRect().height,
          job: item.closest('[data-testid="cv-job"]') !== null,
          // From a project's heading down to the end of its first point's first line.
          keep: point ? (point.getClientRects()[0]?.bottom ?? top) - top : 0,
        };
      }),
    );
    expect(printed.length, `${path}: one outline entry per heading`).toBe(shown.length);
    expect(Math.max(...printed.map((heading) => heading.page))).toBeGreaterThan(1);
    for (const [index, heading] of printed.entries()) {
      const dom = shown[index];
      const where = `${path} p${heading.page} "${heading.title}"`;
      if (dom?.level === 'H2' || (dom?.level === 'H3' && !dom.job)) {
        expect(heading.top + dom.height + ONE_LINE, where).toBeLessThanOrEqual(CONTENT_BOTTOM);
      }
      if (dom?.level === 'H3' && dom.job) {
        expect(printed[index + 1]?.page, `${where} and its first project`).toBe(heading.page);
      }
      if (dom?.level === 'H4') {
        expect(heading.top + dom.keep, `${where} and its first point`).toBeLessThanOrEqual(
          CONTENT_BOTTOM,
        );
      }
    }
  }
});
