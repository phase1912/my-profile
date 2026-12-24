import { expect, test, type Page } from '@playwright/test';
import { pathIn, wordsFor, type Locale } from '../src/i18n';
import { taskNote, taskTitle } from '../src/lib/tasks';
import { contentShape, pageProblems, sidewaysScroll, twinShapeProblems } from './epic1-sweep';
import { expectedBoard, expectedTitles, phoneOf, readFeed } from './epic3-data';
import { storeNow, touchTargetMisses } from './helpers';
import { THEMES, WIDTHS } from './home-data';
import { homeSite } from './home-sites';
import { squash } from './projects-data';
import { startStaticSite, type StaticSite } from './static-server';
import {
  column,
  COLUMN_IDS,
  counts,
  filterButton,
  open,
  PATHS,
  served,
  shownTitles,
  startSites,
  stopSites,
  withFeed,
  without,
} from './tasks-data';
import { INDEX, POSTS, postAddress, TITLES } from './writing-data';

// The acceptance of epic 3 (docs/mvp/my-profile/plans/epic-3-now-writing.md, "End-to-end
// scenarios"): one test per row, named as its Test column. Each walks a person's path by pressing
// the page's own links — the home page, the tasks board (f10), the writing (f11) — and checks the
// row's "and then". The features' own criteria stay in tasks*.spec.ts and writing*.spec.ts. Rows
// open the builds Playwright's global setup made (e2e/home-sites.ts): with the feed, with none,
// and with the test posts. Nothing leaves the machine: every page is served locally.

let withPosts: StaticSite | undefined;

test.beforeAll(async () => {
  await startSites();
  withPosts = await startStaticSite(homeSite('posts'));
});

test.afterAll(async () => {
  await stopSites();
  await withPosts?.close();
});

/** Fails when the open page scrolls sideways at its width (1 px of rounding is allowed). */
async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  expect(await sidewaysScroll(page), `sideways scroll ${where}`).toBeLessThanOrEqual(1);
}

/** The address bar's path and query, as the visitor would share it. */
const where = (page: Page): string => new URL(page.url()).pathname + new URL(page.url()).search;

/** What the board says and shows once `app` and `kind` are pressed: titles, counts, empty words. */
async function expectBoard(page: Page, locale: Locale, app?: string, kind?: string): Promise<void> {
  const words = wordsFor(locale).now;
  const board = expectedBoard(app, kind);
  expect(await shownTitles(page)).toEqual(expectedTitles(board, locale));
  expect(await counts(page)).toEqual(board.map(({ tasks }) => String(tasks.length)));
  for (const [index, { tasks }] of board.entries()) {
    const empty = column(page, COLUMN_IDS[index] ?? '').getByTestId('column-empty');
    if (tasks.length === 0 && (app || kind)) await expect(empty).toHaveText(words.emptyFiltered);
    else await expect(empty).toBeHidden();
  }
}

test('developer filters the board', async ({ page }) => {
  test.setTimeout(90_000);
  const words = wordsFor('en').now;
  const all = expectedBoard().flatMap(({ tasks }) => tasks).length;
  await open(page, withFeed, '/');
  await page.getByTestId('all-tasks').click();
  await expect(page).toHaveURL(/\/now\/$/);
  await expect(page.getByTestId('board-filters')).toBeVisible();
  await expect(page.getByTestId('nav-now')).toHaveAttribute('aria-current', 'page');
  await expectBoard(page, 'en');

  await filterButton(page, 'life planner').click();
  await expect(page).toHaveURL(/\/now\/\?app=life-planner$/);
  await expectBoard(page, 'en', 'life-planner');
  await filterButton(page, 'bugs').click();
  expect(where(page)).toBe('/now/?app=life-planner&kind=bug');
  await expectBoard(page, 'en', 'life-planner', 'bug');
  const shown = expectedBoard('life-planner', 'bug').flatMap(({ tasks }) => tasks).length;
  expect(shown, 'the fixture has a bug of this app').toBeGreaterThan(0);
  await expect(page.getByTestId('board-status')).toHaveText(
    words.statusFiltered
      .replace('{shown}', String(shown))
      .replace('{total}', String(all))
      .replace('{filter}', `${words.filters.apps['life-planner']}, ${words.filters.kinds.bug}`),
  );
  await expect(page.locator('[aria-pressed="true"]')).toHaveText(['life planner', 'bugs']);

  // `all apps` keeps only the kind; `everything` brings every card back.
  await filterButton(page, 'all apps').click();
  expect(where(page)).toBe('/now/?kind=bug');
  await expectBoard(page, 'en', undefined, 'bug');
  await filterButton(page, 'everything').click();
  expect(where(page)).toBe('/now/');
  await expectBoard(page, 'en');
  await expect(page.locator('[data-card][hidden]')).toHaveCount(0);
  await expect(page.getByTestId('board-status')).toHaveText(
    words.statusPlain.replace('{shown}', String(all)).replace('{total}', String(all)),
  );
  // Both in the other order: `everything` first, then `all apps`, after another pair.
  await filterButton(page, 'accounts').click();
  await filterButton(page, 'features').click();
  await expectBoard(page, 'en', 'accounts', 'feature');
  await filterButton(page, 'everything').click();
  await expectBoard(page, 'en', 'accounts');
  await filterButton(page, 'all apps').click();
  expect(where(page)).toBe('/now/');
  await expectBoard(page, 'en');
});

test('no feed, no board', async ({ page }) => {
  test.setTimeout(90_000);
  for (const locale of ['en', 'uk'] as const) {
    const words = wordsFor(locale);
    const home = pathIn('/', locale);
    await open(page, without, home);
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(page.getByTestId('nav-projects')).toHaveCount(1);
    await expect(page.getByTestId('nav-now')).toHaveCount(0);
    await expect(page.getByTestId('all-tasks')).toHaveCount(0);
    await expect(page.locator('a[href*="/now"]')).toHaveCount(0);
    await expect(page.getByText(words.home.tasks.all)).toHaveCount(0);
    // The phone menu is built from the same list: no now/ there either.
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByTestId('menu-button').click();
    const menu = page.getByTestId('menu-panel');
    await expect(menu.getByRole('link', { name: words.nav.projects })).toBeVisible();
    await expect(menu.getByRole('link', { name: words.nav.now })).toHaveCount(0);
    await expect(menu.locator('a[href*="/now"]')).toHaveCount(0);
    // The board's address is the 404 page, in both languages.
    const response = await page.goto(`${served(without).url}${PATHS[locale]}`);
    expect(response?.status(), PATHS[locale]).toBe(404);
    await expect(page.getByTestId(`not-found-${locale}`)).toHaveCount(1);
    await expect(page.getByTestId('board')).toHaveCount(0);
  }
});

/**
 * Every card of the board as the fixture words it in Ukrainian: its title (marked with its own
 * language when it has no Ukrainian one) and note. Returns how many titles are Ukrainian.
 */
async function expectCards(page: Page): Promise<number> {
  // Titles and notes in Ukrainian where the fixture has them, in English (marked) where not.
  let ukrainian = 0;
  for (const [index, { status, tasks }] of expectedBoard().entries()) {
    const cards = column(page, COLUMN_IDS[index] ?? '').getByTestId('board-card');
    await expect(cards, status).toHaveCount(tasks.length);
    for (const [at, task] of tasks.entries()) {
      const title = taskTitle(task, 'uk');
      const card = cards.nth(at);
      expect(squash(await card.getByTestId('card-title').innerText())).toBe(title.text);
      if (title.lang === 'uk') {
        ukrainian += 1;
        await expect(card.getByTestId('card-title')).not.toHaveAttribute('lang', /.+/);
      } else {
        await expect(card.getByTestId('card-title')).toHaveAttribute('lang', title.lang);
      }
      const note = taskNote(task, 'uk');
      if (note) expect(squash(await card.getByTestId('card-note').innerText())).toBe(note.text);
    }
  }
  return ukrainian;
}

test('ukrainian visitor on a phone', async ({ browser }, testInfo) => {
  test.setTimeout(90_000);
  const words = wordsFor('uk').now;
  const phone = await browser.newContext(phoneOf(testInfo));
  try {
    const page = await phone.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${served(withFeed).url}/uk/now/`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.getByTestId('board-filters')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(words.heading);
    expect(await pageProblems(page), 'the Ukrainian board').toEqual([]);

    const ukrainian = await expectCards(page);
    expect(ukrainian, 'the fixture has Ukrainian titles').toBeGreaterThan(0);

    // The columns are stacked: one under another, each as wide as the page's content.
    const boxes = await Promise.all(COLUMN_IDS.map((id) => column(page, id).boundingBox()));
    const lefts = new Set(boxes.map((box) => Math.round(box?.x ?? -1)));
    expect(lefts.size, 'one left edge').toBe(1);
    boxes.forEach((box, index) => {
      expect(box?.width ?? 0, `column ${index} width`).toBeGreaterThan(300);
      if (index > 0) {
        const above = boxes[index - 1];
        expect(box?.y ?? 0).toBeGreaterThanOrEqual((above?.y ?? 0) + (above?.height ?? 0) - 1);
      }
    });
    await expectNoSidewaysScroll(page, '/uk/now/ at 375 px');

    // Every filter button is reachable by a thumb: whole, 44 px high, nothing covering it.
    for (const button of await page.getByTestId('board-filters').getByRole('button').all()) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    }
    expect(await touchTargetMisses(page, '[data-testid="board-filters"] button')).toEqual([]);

    // Tapping one works: the page's own words announce it and the cards follow.
    await filterButton(page, words.filters.apps.accounts).tap();
    await expect(filterButton(page, words.filters.apps.accounts)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const board = expectedBoard('accounts');
    expect(await shownTitles(page)).toEqual(expectedTitles(board, 'uk'));
    expect(await counts(page)).toEqual(board.map(({ tasks }) => String(tasks.length)));
    await expect(page.getByTestId('board-status')).toContainText(words.filters.apps.accounts);
    await filterButton(page, words.filters.kinds.bug).tap();
    await expect(page).toHaveURL(/\/uk\/now\/\?app=accounts&kind=bug$/);
    expect(await shownTitles(page)).toEqual(expectedTitles(expectedBoard('accounts', 'bug'), 'uk'));
    expect(await pageProblems(page), 'the filtered board').toEqual([]);
  } finally {
    await phone.close();
  }
});

/**
 * The build with no post has none of the writing: no header or menu item, no link, no feed, no
 * home section, and the index, the feed and a post's address all answer the 404 page.
 */
async function expectNoWriting(page: Page, slug: string): Promise<void> {
  for (const locale of ['en', 'uk'] as const) {
    const home = pathIn('/', locale);
    await open(page, without, home);
    await expect(page.getByTestId('nav-writing')).toHaveCount(0);
    await expect(page.locator('a[href*="writing"], a[href*="rss"]')).toHaveCount(0);
    await expect(page.locator('link[type="application/rss+xml"]')).toHaveCount(0);
    await expect(page.locator('#writing, [data-testid="home-writing"]')).toHaveCount(0);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByTestId('menu-button').click();
    await expect(
      page.getByTestId('menu-panel').getByRole('link', { name: wordsFor(locale).nav.writing }),
    ).toHaveCount(0);
    for (const path of [INDEX[locale], pathIn('/rss.xml', locale), postAddress(locale, slug)]) {
      const response = await page.goto(`${served(without).url}${path}`);
      expect(response?.status(), path).toBe(404);
    }
  }
}

test('reader follows the writing', async ({ page }) => {
  test.setTimeout(120_000);
  const t = wordsFor('en').writing.post;
  const slugs = Object.keys(TITLES.en);
  const [newest, second] = [slugs[0] ?? '', slugs[1] ?? ''];
  await open(page, withPosts, '/');
  await page.getByTestId('nav-writing').click();
  await expect(page).toHaveURL(new RegExp(`${INDEX.en}$`));
  const rows = page.getByTestId('writing-row');
  await expect(rows.getByTestId('post-title')).toHaveText(
    slugs.map((slug) => TITLES.en[slug] ?? ''),
  );
  const dates = await rows.getByTestId('post-meta').allInnerTexts();
  const days = dates.map((meta) => meta.slice(0, 10));
  expect(days, 'newest first').toEqual([...days].sort().reverse());
  const hrefs = await rows.evaluateAll((all) => all.map((row) => row.getAttribute('href')));

  await rows.first().click();
  await expect(page).toHaveURL(new RegExp(`${postAddress('en', newest)}$`));
  await expect(page.getByTestId('post-heading')).toHaveText(TITLES.en[newest] ?? '');
  await expect(page.getByTestId('post-next')).toHaveText(`${t.next}: ${TITLES.en[second]} →`);
  await page.getByTestId('post-next').click();
  await expect(page).toHaveURL(new RegExp(`${postAddress('en', second)}$`));
  await expect(page.getByTestId('post-heading')).toHaveText(TITLES.en[second] ?? '');
  // The post renders its headings and its code.
  const body = page.getByTestId('post-body');
  await expect(body.getByRole('heading', { level: 2 })).toHaveText([
    'Why a test post',
    'A little code',
    'What comes last',
  ]);
  await expect(body.locator('.code-card pre')).toContainText('public sealed record Money');
  await expect(body.locator('.code-card .code-keyword').first()).toBeVisible();

  await expect(page.getByTestId('post-back')).toHaveText(`← ${t.back}`);
  await page.getByTestId('post-back').click();
  await expect(page).toHaveURL(new RegExp(`${INDEX.en}$`));
  await page.getByTestId('rss').click();
  await expect(page).toHaveURL(/\/rss\.xml$/);
  const feed = await readFeed(page, '/rss.xml');
  expect([feed.broken, feed.root, feed.version]).toEqual([0, 'rss', '2.0']);
  expect(feed.type).toContain('xml');
  expect(feed.items.map((item) => item.title)).toEqual(slugs.map((slug) => TITLES.en[slug]));
  expect(feed.items.map((item) => new URL(item.link).pathname)).toEqual(hrefs);
  const times = feed.items.map((item) => Date.parse(item.date));
  expect(times).toEqual([...times].sort((a, b) => b - a));
  expect(Object.keys(POSTS)).toHaveLength(feed.items.length);

  await expectNoWriting(page, newest);
});

/** Every page of the epic on the build with the test posts; each has its twin but one post. */
const EPIC_PAGES: string[] = [
  '/',
  '/now/',
  INDEX.en,
  ...Object.keys(POSTS).map((s) => postAddress('en', s)),
]
  .flatMap((path) => [path, pathIn(path, 'uk')])
  .filter((path) => !path.includes('/uk/') || !path.includes('test-english-only'));

test('every page, every width', async ({ page }) => {
  // About 150 loads per motion setting, in two themes: well past 30 s.
  test.setTimeout(420_000);
  const base = served(withPosts).url;
  const problems: string[] = [];
  const shapes = new Map<string, string>();
  await page.goto(`${base}/`);
  for (const motion of ['reduce', 'no-preference'] as const) {
    await page.emulateMedia({ reducedMotion: motion });
    for (const theme of THEMES) {
      await storeNow(page, { theme });
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of EPIC_PAGES) {
          const at = `${path} ${theme} ${width}px ${motion}`;
          await page.goto(`${base}${path}`);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          problems.push(...(await pageProblems(page)).map((problem) => `${at}: ${problem}`));
          if (motion === 'reduce') {
            const running = await page.evaluate(() => document.getAnimations().length);
            if (running > 0) problems.push(`${at}: ${running} animations run`);
            if ((await page.locator('html').getAttribute('data-motion')) !== null) {
              problems.push(`${at}: data-motion is set`);
            }
          }
          if (!shapes.has(path)) shapes.set(path, await contentShape(page));
        }
      }
    }
  }
  expect(shapes.size).toBe(EPIC_PAGES.length);
  expect([...problems, ...twinShapeProblems(shapes)]).toEqual([]);
});
