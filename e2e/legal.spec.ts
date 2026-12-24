import { expect, test, type Locator, type Page } from '@playwright/test';
import { wordsFor, type Locale } from '../src/i18n';
import { cvFile } from './cv-data';
import { builtAddresses, pageProblems, sidewaysScroll } from './epic1-sweep';
import { COLOURS, storeNow, touchTargetMisses } from './helpers';
import { boxOf, mark, projectFile, squash } from './projects-data';

// One test per acceptance criterion of docs/mvp/my-profile/plans/f9-legal.md on the real build
// (dist/, served by `npm run preview`), in Chromium and WebKit; the helper's half is in
// tests/legal.test.ts. Words come from the dictionaries, addresses from the project files.

const PATHS: Record<Locale, string> = { en: '/legal/', uk: '/uk/legal/' };
const LOCALES: readonly Locale[] = ['en', 'uk'];
const ROWS = ['privacy', 'terms', 'support', 'delete'] as const;
const MARKS = { privacy: '↗', terms: '↗', support: '→', delete: '→' } as const;
const CONTROLS = 'header a, header button, header summary, main a, footer a';
/** The facts as the CV gives them today: name, country and languages in the CV's order. */
const FACTS: Record<Locale, Record<'developer' | 'country' | 'languages', string>> = {
  en: {
    developer: 'Bohdan Razhyk, independent developer',
    country: 'Poland, European Union',
    languages: 'English, Ukrainian, Russian, Polish',
  },
  uk: {
    developer: 'Богдан Ражик, незалежний розробник',
    country: 'Польща, Європейський Союз',
    languages: 'Англійська, українська, російська, польська',
  },
};

/** A box as [x, y, width, height], from a test id. */
async function box(page: Page, id: string): Promise<number[]> {
  const found = await boxOf(page, id);
  return [found.x, found.y, found.width, found.height];
}

/** A locator's box as [x, y, width, height]; fails when it is not on the page. */
async function rect(locator: Locator): Promise<number[]> {
  const found = await locator.boundingBox();
  if (!found) throw new Error(`${locator.toString()} is not visible`);
  return [found.x, found.y, found.width, found.height];
}

/** Within 3 px of the board: Linux Chromium rounds glyph widths, so text lands a little off. */
function expectNear(actual: number[], drawn: (number | null)[], what: string): void {
  drawn.forEach((value, index) => {
    if (value === null) return;
    expect(Math.abs((actual[index] ?? 0) - value), `${what} ${actual} vs ${drawn}`).toBeLessThan(4);
  });
}

/** Every outside page opens as a stub, so a new tab never leaves the machine. */
async function stubOutside(page: Page): Promise<void> {
  await page
    .context()
    .route(/^https:\/\/(budget|family)\.gaurastudio\.com\//, (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
    );
}

/** Presses a link that opens a new tab; returns the address the new tab opened. */
async function newTabFrom(page: Page, link: Locator): Promise<string> {
  const [opened] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await opened.waitForLoadState();
  const url = opened.url();
  await opened.close();
  return url;
}

/** One app card's rows: address, new tab, `noopener`, the words a screen reader hears, mark. */
async function expectRows(page: Page, slug: string, locale: Locale): Promise<void> {
  const t = wordsFor(locale);
  const links = projectFile(locale, slug).legal.links;
  for (const id of ROWS) {
    const row = page.getByTestId(`legal-row-${slug}-${id}`);
    await expect(row).toHaveAttribute('href', links.find((link) => link.id === id)?.url ?? '-');
    await expect(row).toHaveAttribute('target', '_blank');
    await expect(row).toHaveAttribute('rel', /\bnoopener\b/);
    await expect(row).toHaveAccessibleName(`${t.legal.rows[id]} ${t.footer.newTab}`);
    await expect(row.locator('[aria-hidden="true"]')).toHaveText(MARKS[id]);
  }
}

test('MP-LEGAL-01 MP-LEGAL-02 MP-LEGAL-03 MP-LEGAL-05 the page matches B-legal at 1280 px, dark; no Accounts card, no status line (criterion 1)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1050 });
  await page.goto('/legal/');
  const t = wordsFor('en');
  await expect(page.getByTestId('legal-page-prompt')).toHaveText('$ ls legal/');
  expectNear(await box(page, 'legal-page-prompt'), [40, 113, 1200, 18], 'prompt');
  const title = page.locator('main h1');
  await expect(title).toHaveText('Legal & support');
  await expect(title).toHaveCSS('font-size', '60px');
  expectNear(await rect(title), [40, 143, 1200, 63], 'title');
  await expect(page.getByTestId('legal-lead')).toHaveText(t.legal.intro);
  expectNear(await box(page, 'legal-lead'), [40, 218, 680, 56], 'intro');
  // The drawn grid (as many 320 px columns as fit) with its two cards: two columns of 592 px.
  for (const [index, slug] of ['budget-planner', 'life-planner'].entries()) {
    const file = projectFile('en', slug);
    const card = page.getByTestId(`legal-card-${slug}`);
    const x = 40 + index * 608;
    expectNear(await box(page, `legal-card-${slug}`), [x, 306, 592, 325], `${slug} card`);
    await expect(card).toHaveCSS('background-color', COLOURS.darkSurface);
    await expect(card).toHaveCSS('border-top-color', COLOURS.darkLine);
    await expect(card).toHaveCSS('border-radius', '14px');
    const status = card.getByTestId('legal-status');
    await expect(status).toHaveText(`${mark(file.tone)} ${file.status.short}`);
    await expect(status).toHaveCSS('font-size', '12px');
    expectNear(await rect(status), [x + 17, 327], 'status');
    const name = card.getByRole('heading', { level: 2 });
    await expect(name).toHaveText(file.name);
    await expect(name).toHaveCSS('font-size', '22px');
    expectNear(await rect(name), [x + 17, 351, null, 29], 'name');
    const line = card.getByTestId('legal-line');
    await expect(line).toHaveText(file.legal.page?.line ?? '-');
    await expect(line).toHaveCSS('color', COLOURS.darkMuted);
    const rows = card.locator('li');
    await expect(rows).toHaveCount(4);
    for (let row = 0; row < 4; row += 1) {
      const drawn = [x + 1, 418 + row * 53, 590, 53];
      expectNear(await rect(rows.nth(row)), drawn, `${slug} row ${row}`);
    }
    await expect(rows.first()).toHaveCSS('border-top-color', COLOURS.darkLine);
    // The last row is rounded like the card's inner corner, so its inset focus ring stays whole.
    const links = card.locator('li a');
    await expect(links.first()).toHaveCSS('border-bottom-left-radius', '0px');
    await expect(links.last()).toHaveCSS('border-bottom-left-radius', '13px');
    await expect(links.last()).toHaveCSS('border-bottom-right-radius', '13px');
    await links.last().focus();
    await expect(links.last()).toHaveCSS('outline-offset', '-2px');
    await expect(links.last()).toHaveCSS('outline-style', 'solid');
  }
  await expect(page.getByTestId('legal-card-accounts')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Accounts');
  const shown = await page.locator('body').innerText();
  expect(shown, 'no status line in what the visitor reads').not.toMatch(/status|operational/i);
  expectNear(await box(page, 'legal-contact-card'), [40, 647, 726, 192], 'contact card');
  expectNear(await box(page, 'legal-facts'), [782, 647, 458, 192], 'facts');
  const footer = await page.locator('footer').boundingBox();
  expect(Math.abs((footer?.y ?? 0) - 887), 'the footer 48 px under the contact').toBeLessThan(4);
});

test('MP-LEGAL-02 Budget Planner’s privacy and terms open budget.gaurastudio.com in a new tab, help and deleting the data /help (criterion 2)', async ({
  page,
}) => {
  await stubOutside(page);
  for (const locale of LOCALES) {
    await page.goto(PATHS[locale]);
    await expectRows(page, 'budget-planner', locale);
    const opened: string[] = [];
    for (const id of ROWS) {
      opened.push(await newTabFrom(page, page.getByTestId(`legal-row-budget-planner-${id}`)));
    }
    expect(opened).toEqual([
      'https://budget.gaurastudio.com/privacy',
      'https://budget.gaurastudio.com/terms',
      'https://budget.gaurastudio.com/help',
      'https://budget.gaurastudio.com/help',
    ]);
  }
});

test('MP-LEGAL-03 Life Planner’s links open family.gaurastudio.com /privacy, /terms, /support, /delete-account (criterion 3)', async ({
  page,
}) => {
  await stubOutside(page);
  for (const locale of LOCALES) {
    await page.goto(PATHS[locale]);
    await expectRows(page, 'life-planner', locale);
    const opened: string[] = [];
    for (const id of ROWS) {
      opened.push(await newTabFrom(page, page.getByTestId(`legal-row-life-planner-${id}`)));
    }
    expect(opened).toEqual(
      ['privacy', 'terms', 'support', 'delete-account'].map(
        (path) => `https://family.gaurastudio.com/${path}`,
      ),
    );
  }
});

test('MP-LEGAL-05 MP-LEGAL-06 the contact block: the e-mail opens the mail app; developer, country and languages are shown (criterion 4)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const locale of LOCALES) {
    const t = wordsFor(locale);
    await page.goto(PATHS[locale]);
    const prompt = page.getByTestId('legal-prompt');
    await expect(prompt).toHaveText('$ contact');
    await expect(prompt).toHaveCSS('font-size', '13px');
    await expect(page.getByTestId('legal-contact-text')).toHaveText(t.legal.contactText);
    await expect(page.getByTestId('legal-contact-text')).toHaveCSS('font-size', '17px');
    const email = page.getByTestId('legal-email');
    await expect(email).toHaveText('hello@gaurastudio.com');
    await expect(email).toHaveAttribute('href', 'mailto:hello@gaurastudio.com');
    await expect(email).not.toHaveAttribute('target');
    await expect(email).toHaveCSS('font-size', '20px');
    await expect(email).toHaveCSS('font-weight', '500');
    const [text, address] = [await box(page, 'legal-contact-text'), await box(page, 'legal-email')];
    expect(address[3] ?? 0, 'at least 44 px tall').toBeGreaterThanOrEqual(44);
    const gap = (address[1] ?? 0) - (text[1] ?? 0) - (text[3] ?? 0);
    expect(Math.abs(gap - 6), 'the e-mail 6 px under the text').toBeLessThan(1);
    // The name, the country and the languages are the CV's own, plus the dictionary's words.
    const cv = cvFile(locale);
    const { facts } = t.legal;
    const fromCv = {
      developer: facts.developer.value(cv.basics.name),
      country: facts.country.value(cv.basics.location.country),
      languages: facts.languages.value(cv.languages.map((entry) => entry.language)),
    };
    expect(fromCv).toEqual(FACTS[locale]);
    for (const id of ['developer', 'country', 'languages'] as const) {
      const fact = page.getByTestId(`legal-fact-${id}`);
      await expect(fact.locator('dt')).toHaveText(facts[id].label);
      await expect(fact.locator('dd')).toHaveText(fromCv[id]);
    }
  }
});

test('MP-LEGAL-08 every page’s footer links legal & support in its own language, current on the legal page; pressing it opens /legal/ (criterion 5)', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const addresses = builtAddresses();
  expect(addresses.map(({ path }) => path)).toEqual(expect.arrayContaining(Object.values(PATHS)));
  for (const { path, status } of addresses) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(status);
    const html = await response.text();
    // The 404 page speaks both languages in the English frame, so it links the English page.
    const locale: Locale = /<html[^>]*\slang="uk"/.test(html) ? 'uk' : 'en';
    const link = /<a href="([^"]*)"[^>]*data-testid="footer-legal"[^>]*>\s*([^<]*?)\s*<\/a>/.exec(
      html,
    );
    const words = link?.[2]?.replaceAll('&amp;', '&');
    expect([link?.[1], words], path).toEqual([PATHS[locale], wordsFor(locale).footer.legal]);
    const current = /<a [^>]*aria-current="page"[^>]*data-testid="footer-legal"/.test(html);
    expect(current, `${path}: current only on the legal page`).toBe(path === PATHS[locale]);
  }
  for (const [from, to, lang] of [
    ['/projects/budget-planner/', '/legal/', 'en'],
    ['/uk/cv/', '/uk/legal/', 'uk'],
    ['/uk/', '/uk/legal/', 'uk'],
  ] as const) {
    await page.goto(from);
    await page.getByTestId('footer-legal').click();
    await expect(page).toHaveURL(to);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('main h1')).toHaveText(wordsFor(lang).legal.heading);
    await expect(page.getByTestId('footer-legal')).toHaveAttribute('aria-current', 'page');
  }
});

test('MP-LEGAL-01..06 at 375, 768 and 1280 px in either theme: no sideways scroll, 44 px targets, one column on a phone (criterion 6)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  const problems: string[] = [];
  for (const theme of ['dark', 'light']) {
    await storeNow(page, { theme });
    for (const width of [375, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of Object.values(PATHS)) {
        const where = `${path} ${theme} ${width}px`;
        await page.goto(path);
        await expect(page.locator('html'), where).toHaveAttribute('data-theme', theme);
        const overflow = await sidewaysScroll(page);
        if (overflow > 0) problems.push(`${where}: scrolls sideways by ${overflow}px`);
        for (const miss of await touchTargetMisses(page, CONTROLS))
          problems.push(`${where}: ${miss}`);
        problems.push(...(await layoutProblems(page, width)).map((p) => `${where}: ${p}`));
      }
    }
  }
  expect(problems).toEqual([]);
});

/**
 * What the layout must hold at `width`: every row at least 44 px tall, each fact's label over
 * its value, and on a phone the cards, the contact card and the facts in one column.
 */
function layoutProblems(page: Page, width: number): Promise<string[]> {
  return page.evaluate((phone) => {
    const rect = (el: Element): DOMRect => el.getBoundingClientRect();
    const problems: string[] = [];
    for (const row of document.querySelectorAll('[data-testid^="legal-row-"]')) {
      if (rect(row).height < 44) problems.push(`${row.textContent?.trim()} is under 44 px`);
    }
    for (const fact of document.querySelectorAll('[data-testid^="legal-fact-"]')) {
      const [term, value] = [fact.querySelector('dt'), fact.querySelector('dd')];
      if (!term || !value || rect(value).top < rect(term).bottom - 1)
        problems.push(`${fact.getAttribute('data-testid')}: label not over value`);
    }
    if (phone) {
      const blocks = [
        ...document.querySelectorAll(
          '[data-testid^="legal-card-"], [data-testid="legal-contact-card"], [data-testid="legal-facts"]',
        ),
      ].map(rect);
      const lefts = new Set(blocks.map((b) => Math.round(b.left)));
      const stacked = blocks.every((b, i) => i === 0 || b.top >= (blocks[i - 1]?.bottom ?? 0));
      if (lefts.size !== 1 || !stacked) problems.push('the blocks are not in one column');
    }
    return problems;
  }, width < 768);
}

test('MP-LEGAL-01..06 /uk/legal/ is Ukrainian but for names, addresses and commands (criterion 7)', async ({
  page,
}) => {
  const t = wordsFor('uk');
  await page.goto('/uk/legal/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page).toHaveTitle(t.legal.title);
  await expect(page.locator('main h1')).toHaveText(t.legal.heading);
  await expect(page.getByTestId('legal-lead')).toHaveText(t.legal.intro);
  await expect(page.getByTestId('footer-legal')).toHaveText(t.footer.legal);
  expect(await pageProblems(page)).toEqual([]);
  // Take away what stays as written; no Latin letter may be left in what the visitor reads.
  const kept =
    /Budget Planner|Life Planner|Budget Agent|Google Play|hello@gaurastudio\.com|ls legal\/|contact/g;
  const read = squash(await page.locator('main').innerText()).replace(kept, '');
  expect(read.match(/[a-z]+/gi) ?? [], 'English left on the Ukrainian page').toEqual([]);
  const names = await page
    .locator('main a')
    .evaluateAll((links) =>
      links.map((link) => (link.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
  for (const name of names) expect(name, 'a link speaks Ukrainian').not.toMatch(/opens|new tab/);
});
