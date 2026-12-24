import { expect, test } from '@playwright/test';
import { pathIn, wordsFor } from '../src/i18n';
import { boardColumns } from '../src/lib/board';
import { formatDay } from '../src/lib/cv-format';
import { feedDay, getFeed } from '../src/lib/feed';
import { pageProblems, sidewaysScroll } from './epic1-sweep';
import { COLOURS, presetStorage, touchTargetMisses } from './helpers';
import { THEMES, WIDTHS } from './home-data';
import {
  column,
  COLUMN_IDS,
  filterButton,
  fixture,
  LOCALES,
  open,
  openBoard,
  PATHS,
  served,
  startSites,
  stopSites,
  withFeed,
  without,
} from './tasks-data';

// Criteria 8–12 of docs/mvp/my-profile/plans/f10-tasks.md (MP-TASKS-01..11, MP-SHELL-04,
// MP-HOME-14): no feed, no page; the links to the board; widths and themes; the Ukrainian board;
// the CSP; and the real `dist/`, which has a board exactly when it had a feed. The sites are
// the ones Playwright's global setup built (e2e/tasks-data.ts). Criteria 1–7: tasks.spec.ts.

test.beforeAll(startSites);
test.afterAll(stopSites);

test('MP-TASKS-09 MP-SHELL-04 MP-HOME-14 no feed: no /now/ page, no now/ in the header or menu, no all tasks → (criterion 8)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    const response = await page.goto(`${served(without).url}${PATHS[locale]}`);
    expect(response?.status(), PATHS[locale]).toBe(404);
    await expect(page.getByTestId(`not-found-${locale}`)).toHaveCount(1);
    await expect(page.getByTestId('board')).toHaveCount(0);
    const home = pathIn('/', locale);
    await page.goto(`${served(without).url}${home}`);
    await expect(page.getByTestId('nav-now')).toHaveCount(0);
    await expect(page.locator('a[href*="/now"]')).toHaveCount(0);
    await expect(page.getByTestId('all-tasks')).toHaveCount(0);
    await expect(page.getByText(/all tasks|усі задачі/)).toHaveCount(0);
    await expect(page.getByTestId('nav-projects')).toHaveCount(1);
  }
  // With a feed the same things are all there.
  await open(page, withFeed, '/');
  await expect(page.getByTestId('nav-now')).toHaveText('now/');
  await expect(page.getByTestId('all-tasks')).toHaveText('all tasks →');
});

test('MP-SHELL-04 MP-HOME-14 now/ and all tasks → open the board in the same language, with now/ marked current (criterion 9)', async ({
  page,
  isMobile,
}) => {
  for (const locale of LOCALES) {
    const words = wordsFor(locale);
    await open(page, withFeed, pathIn('/', locale), isMobile ? 375 : 1280);
    const link = page.getByTestId('all-tasks');
    await expect(link).toHaveText(words.home.tasks.all);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${PATHS[locale]}$`));
    await expect(page.getByTestId('board-prompt')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await page.goBack();
    if (isMobile) {
      await page.getByTestId('menu-button').click();
      const item = page.getByTestId('menu-panel').getByRole('link', { name: words.nav.now });
      await item.click();
    } else {
      await page.getByTestId('nav-now').click();
    }
    await expect(page).toHaveURL(new RegExp(`${PATHS[locale]}$`));
    if (isMobile) {
      await page.getByTestId('menu-button').click();
      const item = page.getByTestId('menu-panel').getByRole('link', { name: words.nav.now });
      await expect(item).toHaveAttribute('aria-current', 'page');
    } else {
      const current = page.getByTestId('nav-now');
      await expect(current).toHaveAttribute('aria-current', 'page');
      await expect(current).toHaveCSS('color', COLOURS.darkAccent);
      await expect(page.locator('nav a[aria-current="page"]').first()).toHaveText(words.nav.now);
    }
    // The language switch leads to the twin board.
    const twin = pathIn(PATHS[locale], locale === 'en' ? 'uk' : 'en');
    await expect(page.locator(`a[hreflang][href^="${twin}"]`).first()).toHaveCount(1);
  }
});

test('MP-TASKS-01..08 at 375, 768 and 1280 px in both themes: stacked on a phone, no sideways scroll, 44 px targets (criterion 10)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openBoard(page);
  const problems: string[] = [];
  for (const theme of THEMES) {
    await presetStorage(page, { theme });
    for (const width of WIDTHS) {
      for (const locale of LOCALES) {
        await openBoard(page, PATHS[locale], width);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const where = `${PATHS[locale]} ${theme} ${width}px`;
        const overflow = await sidewaysScroll(page);
        if (overflow > 0) problems.push(`${where}: scrolls sideways by ${overflow}px`);
        problems.push(
          ...(await touchTargetMisses(page, 'main a, main button')).map((m) => `${where}: ${m}`),
        );
        const boxes = await Promise.all(COLUMN_IDS.map((id) => column(page, id).boundingBox()));
        const rows = new Set(boxes.map((b) => Math.round(b?.y ?? 0)));
        const stacked = rows.size === 3;
        if (width <= 768 && !stacked) problems.push(`${where}: columns are not stacked`);
        if (width === 1280 && rows.size !== 1) problems.push(`${where}: columns are not in a row`);
        for (const button of await page.getByTestId('board-filters').getByRole('button').all()) {
          const box = await button.boundingBox();
          if ((box?.height ?? 0) < 43.5)
            problems.push(`${where}: a filter button is ${box?.height}px high`);
        }
        problems.push(...(await pageProblems(page)).map((p) => `${where}: ${p}`));
      }
    }
  }
  expect(problems).toEqual([]);
});

test('MP-TASKS-01..11 the Ukrainian board speaks Ukrainian except names, app names and commands (criterion 11)', async ({
  page,
}) => {
  await openBoard(page, '/uk/now/');
  const words = wordsFor('uk').now;
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByTestId('board-prompt')).toHaveText('$ issues --public');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(words.heading);
  await expect(page.getByTestId('board-lead')).toHaveText(words.intro);
  for (const id of COLUMN_IDS) {
    await expect(column(page, id).getByRole('heading', { level: 2 })).toContainText(
      words.columns[id],
    );
  }
  await expect(page.getByTestId('board-filters').getByRole('button')).toHaveText([
    words.filters.apps.all,
    'budget planner',
    'life planner',
    'accounts',
    words.filters.kinds.all,
    words.filters.kinds.feature,
    words.filters.kinds.bug,
  ]);
  await expect(page.getByTestId('board-caption')).toHaveText(words.caption);
  await expect(page.getByTestId('board-updated')).toHaveText(
    words.updated(formatDay(feedDay(fixture()))),
  );
  await expect(page).toHaveTitle(words.title);
  await filterButton(page, 'accounts').click();
  await filterButton(page, words.filters.kinds.bug).click();
  await expect(column(page, 'done').getByTestId('column-empty')).toHaveText(words.emptyFiltered);
  expect(await pageProblems(page)).toEqual([]);
});

test('MP-TASKS-03..05 the filters run under the site’s own CSP: no violation, no error, no extra request (criterion 12)', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(event.effectiveDirective);
    });
  });
  const requests: string[] = [];
  page.on('request', (request) => {
    // Fonts and images may arrive late; a script, a fetch or a page load would be a request.
    if (['fetch', 'xhr', 'document', 'script'].includes(request.resourceType())) {
      requests.push(request.url());
    }
  });
  await openBoard(page);
  const loaded = requests.length;
  await filterButton(page, 'accounts').click();
  await filterButton(page, 'bugs').click();
  await filterButton(page, 'everything').click();
  expect(requests.length, 'filtering fetches nothing').toBe(loaded);
  const violations = await page.evaluate(
    () => (window as unknown as { __csp?: string[] }).__csp ?? [],
  );
  expect(violations).toEqual([]);
  expect(problems).toEqual([]);
});

// dist/ must be built from the feed this run reads (`npm run feed:pull` before `npm run build`,
// as CI does; the same FEED_FILE, if one is set).
test('MP-TASKS-09 the real build has the board exactly when it had a feed (criteria 7, 8)', async ({
  page,
}) => {
  const feed = getFeed();
  for (const locale of LOCALES) {
    const response = await page.goto(PATHS[locale]);
    if (feed === null) {
      expect(response?.status()).toBe(404);
      await expect(page.getByTestId('board')).toHaveCount(0);
    } else {
      expect(response?.status()).toBe(200);
      const total = boardColumns(feed.tasks).reduce((sum, c) => sum + c.tasks.length, 0);
      await expect(page.getByTestId('board-card')).toHaveCount(total);
      await expect(page.getByTestId('board-updated')).toHaveText(
        wordsFor(locale).now.updated(formatDay(feedDay(feed))),
      );
      expect(await pageProblems(page)).toEqual([]);
    }
    await page.goto(pathIn('/', locale));
    await expect(page.getByTestId('nav-now')).toHaveCount(feed === null ? 0 : 1);
    if (feed === null) await expect(page.getByTestId('all-tasks')).toHaveCount(0);
  }
});

test('MP-TASKS-03 MP-TASKS-04 filtering is announced politely, never on load, in the page’s words (criterion 2, 3)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    const words = wordsFor(locale).now;
    await openBoard(page, PATHS[locale]);
    const status = page.getByTestId('board-status');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveText('');
    await filterButton(page, words.filters.apps['life-planner']).click();
    await filterButton(page, words.filters.kinds.bug).click();
    await expect(status).toHaveText(
      words.statusFiltered
        .replace('{shown}', '1')
        .replace('{total}', '6')
        .replace('{filter}', `${words.filters.apps['life-planner']}, ${words.filters.kinds.bug}`),
    );
    await filterButton(page, words.filters.apps.all).click();
    await filterButton(page, words.filters.kinds.all).click();
    await expect(status).toHaveText(
      words.statusPlain.replace('{shown}', '6').replace('{total}', '6'),
    );
    // A shared address applies its filter without announcing anything.
    await page.goto(`${served(withFeed).url}${PATHS[locale]}?app=accounts`);
    await expect(page.getByTestId('board-status')).toHaveText('');
  }
});

test('MP-TASKS-03 the filter bar takes its place from the first paint: nothing moves when the script runs (criterion 6)', async ({
  page,
}) => {
  await open(page, withFeed, '/now/');
  await expect(page.getByTestId('board-filters')).toBeVisible();
  const normal = await column(page, 'next').boundingBox();
  // The same page with its module scripts removed: only the head script has run.
  await page.route('**/now/', async (route) => {
    const response = await route.fetch();
    const html = (await response.text()).replace(/<script type="module">[\s\S]*?<\/script>/g, '');
    await route.fulfill({ response, body: html });
  });
  await page.goto(`${served(withFeed).url}/now/`);
  await expect(page.getByTestId('board-filters')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-js', '');
  const before = await column(page, 'next').boundingBox();
  expect(before?.y).toBe(normal?.y);
});
