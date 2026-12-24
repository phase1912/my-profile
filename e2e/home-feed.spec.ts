import { expect, test, type Page } from '@playwright/test';
import { pathIn, wordsFor, type Locale } from '../src/i18n';
import { feedDay, getFeed, type Feed } from '../src/lib/feed';
import {
  calendarDay,
  heatmapWeeks,
  heatStep,
  MAX_WEEKS,
  monthLabels,
  PHONE_WEEKS,
} from '../src/lib/heatmap';
import { previewTasks, taskLabel, taskTitle } from '../src/lib/tasks';
import { contentShape, pageProblems, sidewaysScroll } from './epic1-sweep';
import { COLOURS, storeNow, touchTargetMisses } from './helpers';
import { heatmapFit, HOME_PATHS, THEMES, tokenRgb, WIDTHS, type HeatmapFit } from './home-data';
import { HOME_FIXTURE, homeSite, longFeed } from './home-sites';
import { DARK_PROGRESS, squash } from './projects-data';
import { startStaticSite, type StaticSite } from './static-server';

// Criteria 6, 7, 8, 10 and 11 of docs/mvp/my-profile/plans/f8-home.md with a feed and without
// one, whatever src/data/ holds: Playwright's global setup built the site with the home fixture
// (tests/fixtures/feed-home.json, the board's day counts and made-up tasks), with no feed and
// with made-up feeds of 40 and 60 weeks (e2e/home-sites.ts); each is served here the way
// Cloudflare Pages serves it, its own CSP included. A test that opens several pages gets more
// than the default 30 s, as in home.spec.ts.

let withFeed: StaticSite | undefined;
let without: StaticSite | undefined;
let forty: StaticSite | undefined;
let sixty: StaticSite | undefined;

test.beforeAll(async () => {
  withFeed = await startStaticSite(homeSite('feed'));
  without = await startStaticSite(homeSite('none'));
  forty = await startStaticSite(homeSite('weeks40'));
  sixty = await startStaticSite(homeSite('weeks60'));
});

test.afterAll(async () => {
  for (const site of [withFeed, without, forty, sixty]) await site?.close();
});

/** A served copy, which `beforeAll` started. */
function served(site: StaticSite | undefined): StaticSite {
  if (!site) throw new Error('the copy of the site was not served');
  return site;
}

function fixture(): Feed {
  const feed = getFeed(HOME_FIXTURE);
  if (!feed) throw new Error(`${HOME_FIXTURE} is missing`);
  return feed;
}

/** Opens a page of a served copy with motion off, at a width. */
async function open(
  page: Page,
  site: StaticSite | undefined,
  path: string,
  width = 1280,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${served(site).url}${path}`);
}

/** What is wrong with the heatmap at a width: from 768 px every week, below it the latest 13. */
function fitProblems(fit: HeatmapFit, width: number, where: string): string[] {
  const expected = width >= 768 ? fit.weeks.length : Math.min(PHONE_WEEKS, fit.weeks.length);
  const problems = fit.problems.map((problem) => `${where}: ${problem}`);
  if (fit.shown.length !== expected) {
    problems.push(`${where}: ${fit.shown.length} of ${fit.weeks.length} weeks shown`);
  }
  if (fit.cell < 6) problems.push(`${where}: cells of ${fit.cell}px`);
  return problems;
}

const localeOf = (path: string): Locale => (path.startsWith('/uk/') ? 'uk' : 'en');

test('MP-HOME-12 MP-HOME-13 MP-HOME-18 a valid feed draws a cell per day in five steps, the feed’s counts and the caption (criterion 6)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const feed = fixture();
  const words = wordsFor('en').home.activity;
  for (const theme of THEMES) {
    await open(page, withFeed, '/');
    await storeNow(page, { theme });
    await page.reload();
    const heatmap = page.getByTestId('heatmap');
    await expect(heatmap).toHaveAttribute('role', 'img');
    await expect(heatmap).toHaveAttribute(
      'aria-label',
      words.summary(feed.activity.commits, feed.activity.activeDays, calendarDay(feed.since)),
    );
    const cells = await heatmap.locator('[data-day]').evaluateAll((all) =>
      all.map((cell) => ({
        day: cell.getAttribute('data-day') ?? '',
        title: cell.getAttribute('title'),
        step: Number(cell.getAttribute('data-step')),
        colour: getComputedStyle(cell).backgroundColor,
        focusable: (cell as HTMLElement).tabIndex >= 0,
      })),
    );
    const days = cells.map((cell) => cell.day).sort();
    expect([days[0], days.at(-1), days.length]).toEqual([feed.since, feedDay(feed), 129]);
    for (const cell of cells) {
      const commits = feed.activity.days[cell.day] ?? 0;
      expect(cell.title).toBe(words.day(calendarDay(cell.day), commits));
      expect(cell.step, cell.day).toBe(heatStep(commits));
      expect(cell.colour, `${theme} ${cell.day}`).toBe(tokenRgb(theme, `mp-heat-${cell.step}`));
      expect(cell.focusable, 'a cell is never a tab stop').toBe(false);
    }
    expect(new Set(cells.map((cell) => cell.step)).size, 'all five steps').toBe(5);
  }
  const card = page.getByTestId('activity');
  await expect(card.getByTestId('activity-prompt')).toHaveText('$ git log --since 2026-08-18');
  await expect(card.getByTestId('count-commits')).toHaveText('1,786');
  await expect(card.getByTestId('count-pull-requests')).toHaveText('391');
  await expect(card.getByTestId('count-active-days')).toHaveText('102');
  await expect(card.locator('dt')).toHaveText(['commits', 'pull requests', 'active days']);
  await expect(card.getByTestId('activity-caption')).toHaveText(words.caption);
  await expect(card.getByTestId('heatmap-key')).toHaveText(/^less\s*more$/);
  await expect(page.getByTestId('home-activity').getByRole('heading', { level: 2 })).toHaveText(
    '02 Activity & now',
  );
});

test('MP-HOME-14 up to four tasks in the stated order with status and app, and all tasks → (criterion 7)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const feed = fixture();
  const expected = previewTasks(feed.tasks);
  expect(expected.map((task) => task.status)).toEqual([
    'in-progress',
    'in-progress',
    'next',
    'done',
  ]);
  for (const path of HOME_PATHS) {
    const locale = localeOf(path);
    const words = wordsFor(locale).home.tasks;
    await open(page, withFeed, path);
    const tasks = page.getByTestId('tasks');
    await expect(tasks.getByTestId('tasks-prompt')).toHaveText('$ issues --open');
    await expect(tasks.getByRole('list', { name: words.label })).toBeVisible();
    const rows = tasks.getByTestId('task');
    await expect(rows).toHaveCount(4);
    for (const [index, task] of expected.entries()) {
      const row = rows.nth(index);
      const label = taskLabel(task);
      const shown = `${task.status === 'done' ? '✓ ' : ''}${words.status[label]}`;
      await expect(row.getByTestId('task-status')).toHaveText(shown);
      expect(squash(await row.getByTestId('task-title').innerText())).toBe(
        taskTitle(task, locale).text,
      );
      await expect(row.getByTestId('task-app')).toHaveText(words.apps[task.app]);
    }
    const colours = [COLOURS.darkAccent, COLOURS.darkAccent, DARK_PROGRESS, COLOURS.darkMuted];
    for (const [index, colour] of colours.entries()) {
      await expect(rows.nth(index).getByTestId('task-status')).toHaveCSS('color', colour);
    }
    await expect(rows.nth(3).getByTestId('task-title')).toHaveCSS('color', COLOURS.darkMuted);
    await expect(tasks.getByRole('link')).toHaveText(words.all);
    await expect(tasks.getByRole('link')).toHaveAttribute('href', pathIn('/now/', locale));
  }
});

test('MP-HOME-12 MP-HOME-13 MP-HOME-14 no feed: no activity block, no tasks, no zeros; the rest is whole (criterion 8)', async ({
  page,
}) => {
  for (const path of HOME_PATHS) {
    const words = wordsFor(localeOf(path));
    await open(page, without, path);
    for (const id of ['home-activity', 'heatmap', 'activity', 'tasks', 'count-commits']) {
      await expect(page.getByTestId(id), `${path} ${id}`).toHaveCount(0);
    }
    const main = squash(await page.locator('main').innerText());
    expect(main).not.toContain(words.home.sections.activity);
    expect(main).not.toContain(words.home.activity.counts.commits);
    expect(main).not.toMatch(/issues --open|git log/);
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(page.getByTestId('code-card')).toBeVisible();
    await expect(page.getByTestId('home-projects').locator('article')).toHaveCount(3);
    await expect(page.getByTestId('footer')).toBeVisible();
    await expect(page.locator('a[href*="/now"]'), `${path} links to no board`).toHaveCount(0);
    await expect(page.locator('main > section').last()).toHaveAttribute('id', 'projects');
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  }
});

test('MP-HOME-01..14 with a feed: no sideways scroll, 44 px targets, the heatmap fits its width at 375, 768 and 1280 px in both themes (criterion 10)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await open(page, withFeed, '/');
  const problems: string[] = [];
  for (const theme of THEMES) {
    await storeNow(page, { theme });
    for (const width of WIDTHS) {
      for (const path of HOME_PATHS) {
        await open(page, withFeed, path, width);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const where = `${path} ${theme} ${width}px`;
        const overflow = await sidewaysScroll(page);
        if (overflow > 0) problems.push(`${where}: scrolls sideways by ${overflow}px`);
        const misses = await touchTargetMisses(page, 'main a, main button');
        problems.push(...misses.map((miss) => `${where}: ${miss}`));
        problems.push(...fitProblems(await heatmapFit(page), width, where));
      }
    }
  }
  expect(problems).toEqual([]);
});

test('MP-HOME-12 MP-HOME-14 the Ukrainian home names days, months, counts and tasks in Ukrainian (criterion 11)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const feed = fixture();
  const words = wordsFor('uk').home;
  await open(page, withFeed, '/uk/');
  const heatmap = page.getByTestId('heatmap');
  await expect(heatmap.locator('[data-day="2026-08-18"]')).toHaveAttribute(
    'title',
    'Вт 18 серпня: 33 коміти',
  );
  await expect(heatmap.locator('[data-day="2026-12-24"]')).toHaveAttribute(
    'title',
    'Чт 24 грудня: 0 комітів',
  );
  await expect(heatmap).toHaveAttribute(
    'aria-label',
    words.activity.summary(
      feed.activity.commits,
      feed.activity.activeDays,
      calendarDay(feed.since),
    ),
  );
  const { months } = await heatmapFit(page);
  expect(months.filter(Boolean)).toEqual(['Сер', 'Вер', 'Жов', 'Лис', 'Гру']);
  expect((await heatmap.locator('[data-weekday]').allInnerTexts()).filter(Boolean)).toEqual([
    'Пн',
    'Ср',
    'Пт',
  ]);
  await expect(page.getByTestId('heatmap-key')).toHaveText(/^менше\s*більше$/);
  await expect(page.getByTestId('count-commits')).toHaveText(words.activity.number(1786));
  await expect(page.getByTestId('activity').locator('dt')).toHaveText([
    'коміти',
    'пул-реквести',
    'активні дні',
  ]);
  await expect(page.getByTestId('activity-caption')).toHaveText(words.activity.caption);
  const english = page.getByTestId('task-title').filter({ hasText: 'Test fixture' });
  await expect(english).toHaveCount(1);
  await expect(english).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('home-activity').getByRole('heading', { level: 2 })).toHaveText(
    `02 ${words.sections.activity}`,
  );
  // The epic's own sweep (e2e/epic1-sweep.ts) passes on a home with a feed too: no placeholder,
  // no English prose on the Ukrainian page, and both languages hold the same content.
  const shapes: string[] = [];
  for (const path of HOME_PATHS) {
    await open(page, withFeed, path);
    expect(await pageProblems(page), path).toEqual([]);
    shapes.push(await contentShape(page));
  }
  expect(shapes[1]).toBe(shapes[0]);
});

test('MP-HOME-12 a year of weeks: from 768 px every week up to 53 fits the card; a phone shows the latest 13 with their own month names (criterion 10)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const words = wordsFor('en').home.activity;
  for (const [site, count] of [
    [forty, 40],
    [sixty, 60],
  ] as const) {
    const feed = longFeed(count);
    const weeks = heatmapWeeks(feed.activity.days, feed.since, feedDay(feed));
    expect(weeks).toHaveLength(Math.min(count, MAX_WEEKS));
    for (const width of [1280, 768, 375]) {
      await open(page, site, '/', width);
      const where = `${count} weeks at ${width}px`;
      const fit = await heatmapFit(page);
      expect(fitProblems(fit, width, where)).toEqual([]);
      expect(await sidewaysScroll(page), where).toBeLessThanOrEqual(0);
      const shown = width >= 768 ? weeks : weeks.slice(-PHONE_WEEKS);
      expect(fit.shown, where).toEqual(shown.map((week) => week.start));
      const names = monthLabels(shown).map((month) => (month === null ? '' : words.months[month]));
      expect(fit.months, where).toEqual(names);
      // The first column is named unless the very next one starts a month (they would overlap).
      expect(fit.months.slice(0, 2).some(Boolean), `${where}: a month over the first columns`).toBe(
        true,
      );
    }
    await expect(page.getByTestId('heatmap')).toHaveAttribute(
      'aria-label',
      words.summary(feed.activity.commits, feed.activity.activeDays, calendarDay(feed.since)),
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    const card = await page.getByTestId('activity').boundingBox();
    const tasks = await page.getByTestId('tasks').boundingBox();
    expect(card?.width ?? 0, 'the activity card keeps its half of the row').toBeLessThan(600);
    expect(tasks?.y, 'the tasks stand beside it').toBe(card?.y);
  }
});

test('MP-HOME-03 the typing switch runs under the site’s own CSP (criterion 2)', async ({
  page,
}) => {
  const violations: string[] = [];
  await page.exposeFunction('__violation', (text: string) => violations.push(text));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as Record<string, (text: string) => void>)['__violation'];
      report?.(`${event.effectiveDirective} ${event.blockedURI || 'inline'}`);
    });
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const path of HOME_PATHS) {
    await page.goto(`${served(withFeed).url}${path}`);
    await expect(page.locator('html')).toHaveAttribute('data-motion', '');
    await expect(page.getByTestId('typed')).toHaveCSS('animation-name', 'type');
  }
  expect(violations).toEqual([]);
});
