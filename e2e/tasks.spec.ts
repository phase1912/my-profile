import { expect, test } from '@playwright/test';
import { wordsFor } from '../src/i18n';
import { boardColumns } from '../src/lib/board';
import { feedDay } from '../src/lib/feed';
import { taskNote, taskTitle } from '../src/lib/tasks';
import { formatDay } from '../src/lib/cv-format';
import { sidewaysScroll } from './epic1-sweep';
import { COLOURS } from './helpers';
import { tokenRgb } from './home-data';
import { squash } from './projects-data';
import {
  column,
  COLUMN_IDS,
  counts,
  filterButton,
  fixture,
  LOCALES,
  open,
  openBoard,
  PATHS,
  served,
  shownTitles,
  startSites,
  stopSites,
  withFeed,
} from './tasks-data';

// Criteria 1–7 of docs/mvp/my-profile/plans/f10-tasks.md (MP-TASKS-01, 03..09): the board and its
// filters, read from the site Playwright's global setup built with the home fixture
// (tests/fixtures/feed-home.json: made-up tasks, never deployed) and served the way Cloudflare
// Pages serves it, CSP included. Criteria 8–12 are in tasks-site.spec.ts.

test.beforeAll(startSites);
test.afterAll(stopSites);

test('MP-TASKS-01 MP-TASKS-05 MP-TASKS-06 MP-TASKS-08 MP-TASKS-11 the board at 1280 px, dark, as B-tasks draws it, with no report button (criterion 1)', async ({
  page,
}) => {
  await openBoard(page);
  const words = wordsFor('en').now;
  const feed = fixture();
  await expect(page.getByTestId('board-prompt')).toHaveText('$ issues --public');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks & bugs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '60px');
  await expect(page.getByTestId('board-lead')).toHaveText(words.intro);
  const bar = page.getByTestId('board-filters');
  await expect(bar.getByRole('group', { name: 'App' }).getByRole('button')).toHaveText([
    'all apps',
    'budget planner',
    'life planner',
    'accounts',
  ]);
  await expect(bar.getByRole('group', { name: 'Kind' }).getByRole('button')).toHaveText([
    'everything',
    'features',
    'bugs',
  ]);
  const pressed = filterButton(page, 'all apps');
  await expect(pressed).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed).toHaveCSS('border-top-color', COLOURS.darkAccent);
  await expect(pressed).toHaveCSS('background-color', tokenRgb('dark', 'mp-chip-on'));
  await expect(pressed).toHaveCSS('border-radius', /^(\d{4,}|[\d.]+e\+\d+)px$/);
  await expect(pressed).toHaveCSS('font-size', '13px');
  await expect(filterButton(page, 'accounts')).toHaveCSS('background-color', COLOURS.darkSurface);
  for (const [id, name] of [
    ['next', 'next'],
    ['in-progress', 'in progress'],
    ['done', 'done'],
  ] as const) {
    await expect(column(page, id).getByRole('heading', { level: 2 })).toContainText(name);
  }
  await expect(page.getByTestId('column-count')).toHaveText(['1', '2', '3']);
  const boxes = await Promise.all(COLUMN_IDS.map((id) => column(page, id).boundingBox()));
  expect(new Set(boxes.map((b) => Math.round(b?.y ?? 0))).size, 'one row of columns').toBe(1);
  for (const box of boxes) expect(box?.width).toBeGreaterThan(380);
  await expect(column(page, 'next')).toHaveCSS('background-color', tokenRgb('dark', 'mp-well'));
  await expect(column(page, 'next')).toHaveCSS('border-top-left-radius', '14px');
  const card = column(page, 'next').getByTestId('board-card');
  await expect(card).toHaveCSS('background-color', COLOURS.darkSurface);
  await expect(card).toHaveCSS('border-top-left-radius', '12px');
  await expect(card.getByTestId('card-app')).toHaveText('life planner');
  await expect(card.getByTestId('card-kind')).toHaveText('feature');
  await expect(card.getByTestId('card-title')).toHaveCSS('font-size', '16px');
  await expect(card.getByTestId('card-note')).toHaveCSS('color', COLOURS.darkMuted);
  await expect(
    column(page, 'done').getByTestId('board-card').first().getByTestId('card-kind'),
  ).toHaveCSS('color', tokenRgb('dark', 'mp-keyword'));
  await expect(page.getByTestId('board-caption')).toHaveText(words.caption);
  await expect(page.getByTestId('board-updated')).toHaveText(`updated ${formatDay(feedDay(feed))}`);
  await expect(page.getByRole('link', { name: /report a bug/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /report a bug/i })).toHaveCount(0);
  const updated = await page.getByTestId('board-updated').boundingBox();
  const footer = await page.getByTestId('footer').boundingBox();
  expect(updated?.y, 'updated stands above the footer').toBeLessThan(footer?.y ?? 0);
});

test('MP-TASKS-03 pressing `life planner` shows only its cards, reads as pressed, and the counts follow (criterion 2)', async ({
  page,
}) => {
  await openBoard(page);
  await filterButton(page, 'life planner').click();
  await expect(filterButton(page, 'life planner')).toHaveAttribute('aria-pressed', 'true');
  await expect(filterButton(page, 'all apps')).toHaveAttribute('aria-pressed', 'false');
  expect(await shownTitles(page)).toEqual([
    ['Test fixture: the next task'],
    [],
    ['Test fixture: a bug fixed lately'],
  ]);
  expect(await counts(page)).toEqual(['1', '0', '1']);
  const apps = await page
    .locator('[data-card]:not([hidden]) [data-testid="card-app"]')
    .allInnerTexts();
  expect(apps.map(squash)).toEqual(['life planner', 'life planner']);
  await expect(page.locator('[data-card][hidden]')).toHaveCount(4);
  await expect(filterButton(page, 'life planner')).toHaveCSS(
    'border-top-color',
    COLOURS.darkAccent,
  );
});

test('MP-TASKS-04 `bugs` joins the app filter; `all apps` and `everything` bring every card back (criterion 3)', async ({
  page,
}) => {
  await openBoard(page);
  await filterButton(page, 'life planner').click();
  await filterButton(page, 'bugs').click();
  expect(await shownTitles(page)).toEqual([[], [], ['Test fixture: a bug fixed lately']]);
  expect(await counts(page)).toEqual(['0', '0', '1']);
  await filterButton(page, 'features').click();
  await expect(filterButton(page, 'bugs')).toHaveAttribute('aria-pressed', 'false');
  await expect(filterButton(page, 'features')).toHaveAttribute('aria-pressed', 'true');
  expect(await counts(page)).toEqual(['1', '0', '0']);
  await filterButton(page, 'bugs').click();
  await filterButton(page, 'all apps').click();
  expect(await counts(page)).toEqual(['0', '0', '2']);
  await filterButton(page, 'everything').click();
  expect(await counts(page)).toEqual(['1', '2', '3']);
  await expect(page.locator('[data-card][hidden]')).toHaveCount(0);
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(2);
});

test('MP-TASKS-07 a column the filter empties says there is nothing here for this filter; none says nothing here yet only when truly empty (criterion 4)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    const words = wordsFor(locale).now;
    await openBoard(page, PATHS[locale]);
    const names = words.filters.apps;
    await expect(page.getByTestId('column-empty').locator('visible=true')).toHaveCount(0);
    await filterButton(page, names['budget-planner']).click();
    const next = column(page, 'next');
    await expect(next.getByTestId('column-empty')).toBeVisible();
    await expect(next.getByTestId('column-empty')).toHaveText(words.emptyFiltered);
    await expect(next.getByTestId('column-count')).toHaveText('0');
    await expect(column(page, 'in-progress').getByTestId('column-empty')).toBeHidden();
    await filterButton(page, names.accounts).click();
    await filterButton(page, words.filters.kinds.bug).click();
    await expect(column(page, 'in-progress').getByTestId('column-empty')).toHaveText(
      words.emptyFiltered,
    );
    await filterButton(page, names.all).click();
    await filterButton(page, words.filters.kinds.all).click();
    await expect(page.getByTestId('column-empty').locator('visible=true')).toHaveCount(0);
  }
});

test('MP-TASKS-03 MP-TASKS-04 the choice is kept in the address, replaced not pushed, restored on load, unknown values ignored (criterion 5)', async ({
  page,
}) => {
  await openBoard(page);
  const before = await page.evaluate(() => window.history.length);
  await filterButton(page, 'life planner').click();
  await filterButton(page, 'bugs').click();
  await expect(page).toHaveURL(/\/now\/\?app=life-planner&kind=bug$/);
  expect(await page.evaluate(() => window.history.length), 'no history entry added').toBe(before);
  await page.reload();
  await expect(page.getByTestId('board-filters')).toBeVisible();
  await expect(filterButton(page, 'life planner')).toHaveAttribute('aria-pressed', 'true');
  await expect(filterButton(page, 'bugs')).toHaveAttribute('aria-pressed', 'true');
  expect(await counts(page)).toEqual(['0', '0', '1']);
  // The same address opened elsewhere (a new page of the same context).
  const other = await page.context().newPage();
  await open(other, withFeed, '/now/?app=accounts&kind=feature');
  await expect(filterButton(other, 'accounts')).toHaveAttribute('aria-pressed', 'true');
  expect(await counts(other)).toEqual(['0', '1', '1']);
  await other.goto(`${served(withFeed).url}/now/?app=nonsense&kind=bug`);
  await expect(filterButton(other, 'all apps')).toHaveAttribute('aria-pressed', 'true');
  await expect(filterButton(other, 'bugs')).toHaveAttribute('aria-pressed', 'true');
  expect(await counts(other)).toEqual(['0', '0', '2']);
  await filterButton(other, 'everything').click();
  await filterButton(other, 'all apps').click();
  await expect(other).toHaveURL(/\/now\/$/);
  await other.close();
});

test('MP-TASKS-03..05 without JavaScript every card shows and no filter bar is drawn; with reduced motion nothing animates (criterion 6)', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const locale of LOCALES) {
    await page.goto(`${served(withFeed).url}${PATHS[locale]}`);
    await expect(page.getByTestId('board-card')).toHaveCount(6);
    await expect(page.locator('[data-card]:visible')).toHaveCount(6);
    await expect(page.getByTestId('board-filters')).toBeHidden();
    await expect(page.locator('main button:visible')).toHaveCount(0);
  }
  await context.close();
  // With JavaScript and reduced motion: filtering is instant, nothing runs an animation.
  const motion = await browser.newContext({ reducedMotion: 'reduce' });
  const fast = await motion.newPage();
  await fast.goto(`${served(withFeed).url}/now/`);
  await expect(fast.getByTestId('board-filters')).toBeVisible();
  await filterButton(fast, 'accounts').click();
  expect(await fast.evaluate(() => document.getAnimations().length)).toBe(0);
  const durations = await fast
    .locator('main button, main article, main section')
    .evaluateAll((all) =>
      all.map((el) => getComputedStyle(el).transitionDuration + getComputedStyle(el).animationName),
    );
  expect(new Set(durations)).toEqual(new Set(['0snone']));
  await motion.close();
  // Even without reduced motion nothing in the board is animated.
  const normal = await browser.newContext();
  const free = await normal.newPage();
  await free.goto(`${served(withFeed).url}/now/`);
  await expect(free.getByTestId('board-filters')).toBeVisible();
  await filterButton(free, 'accounts').click();
  expect(await free.evaluate(() => document.getAnimations().length)).toBe(0);
  await normal.close();
});

test('MP-TASKS-05 MP-TASKS-06 MP-TASKS-09 each column in its order; Ukrainian titles and notes where the feed has them (criterion 7)', async ({
  page,
}) => {
  const columns = boardColumns(fixture().tasks);
  for (const locale of LOCALES) {
    await openBoard(page, PATHS[locale]);
    for (const { status, tasks } of columns) {
      const cards = column(page, status).getByTestId('board-card');
      await expect(cards).toHaveCount(tasks.length);
      for (const [index, task] of tasks.entries()) {
        const card = cards.nth(index);
        const title = taskTitle(task, locale);
        expect(squash(await card.getByTestId('card-title').innerText()), `${status} ${index}`).toBe(
          title.text,
        );
        if (title.lang === locale) {
          await expect(card.getByTestId('card-title')).not.toHaveAttribute('lang', /.+/);
        } else {
          await expect(card.getByTestId('card-title')).toHaveAttribute('lang', title.lang);
        }
        const note = taskNote(task, locale);
        if (note) expect(squash(await card.getByTestId('card-note').innerText())).toBe(note.text);
        else await expect(card.getByTestId('card-note')).toHaveCount(0);
        await expect(card).toHaveAttribute('data-app', task.app);
        await expect(card).toHaveAttribute('data-kind', task.kind);
      }
    }
  }
  await openBoard(page, '/uk/now/');
  const english = page.getByTestId('card-title').filter({ hasText: 'older task in progress' });
  await expect(english).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('card-title').filter({ hasText: 'новіша' })).not.toHaveAttribute(
    'lang',
    /.+/,
  );
  // Long words wrap inside the card instead of widening the page.
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});
