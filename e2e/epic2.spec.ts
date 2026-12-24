import {
  expect,
  test,
  type BrowserContextOptions,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import type { Feed } from '../src/lib/feed';
import { wordsFor, pathIn, type Locale } from '../src/i18n';
import { feedDay, getFeed } from '../src/lib/feed';
import { calendarDay } from '../src/lib/heatmap';
import { previewTasks, taskTitle } from '../src/lib/tasks';
import { contentShape, pageProblems, sidewaysScroll, twinShapeProblems } from './epic1-sweep';
import { storeNow } from './helpers';
import { HOME_PATHS, THEMES, WIDTHS } from './home-data';
import { HOME_FIXTURE, homeSite } from './home-sites';
import { indexPath, pagePath, projectFile, SLUGS, squash } from './projects-data';
import { startStaticSite, type StaticSite } from './static-server';

// The acceptance of epic 2 (docs/mvp/my-profile/plans/epic-2-home-projects-legal.md, "End-to-end
// scenarios"): one test per row, named as its Test column. Each walks a visitor's whole path by
// pressing the page's own links — the home page (f8), the projects (f7), the legal page (f9) —
// and checks the row's "and then". The features' own criteria stay in their specs. Outside
// pages are stubbed, so nothing leaves the machine. Rows run in Chromium and in WebKit on an
// iPhone; rows 3 and 4 open the extra builds Playwright's global setup made (e2e/home-sites.ts).

const FAMILY = 'https://family.gaurastudio.com';
const BUDGET = 'https://budget.gaurastudio.com';

/** A tap on a touch screen, a click with a mouse. */
function press(target: Locator, touch: boolean | undefined): Promise<void> {
  return touch ? target.tap() : target.click();
}

/** Fails when the open page scrolls sideways at its width. */
async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  expect(await sidewaysScroll(page), `sideways scroll ${where}`).toBeLessThanOrEqual(0);
}

/** Fails on a placeholder, wrong-language text, an unnamed control or sideways scroll. */
async function expectCleanPage(page: Page, where: string): Promise<void> {
  expect(await pageProblems(page), where).toEqual([]);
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
async function newTabFrom(page: Page, link: Locator, touch: boolean | undefined): Promise<string> {
  const [opened] = await Promise.all([page.context().waitForEvent('page'), press(link, touch)]);
  await opened.waitForLoadState();
  const url = opened.url();
  await opened.close();
  return url;
}

/** The project's device (size, touch, user agent) and address, for a second, fresh browser. */
function phoneOf(info: TestInfo): BrowserContextOptions {
  const { baseURL, userAgent, deviceScaleFactor, isMobile } = info.project.use;
  const options = { baseURL, userAgent, deviceScaleFactor, isMobile };
  const kept = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined));
  return { ...kept, viewport: { width: 375, height: 812 }, hasTouch: true };
}

test('recruiter meets the projects', async ({ browser }, testInfo) => {
  test.setTimeout(90_000);
  const budget = projectFile('en', 'budget-planner');
  const phone = await browser.newContext(phoneOf(testInfo));
  try {
    const page = await phone.newPage();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-motion', '');
    await expect(page.getByTestId('prompt')).toHaveText('$ whoami');
    const typed = page.getByTestId('typed');
    await expect(typed).toHaveCSS('animation-name', 'type');
    // The typing runs once and ends on the whole word: no sleep, the animation's own state.
    await expect
      .poll(() =>
        typed.evaluate((el) =>
          el.getAnimations().every((animation) => animation.playState === 'finished'),
        ),
      )
      .toBe(true);
    await expect(typed).toHaveText('whoami');
    await expectNoSidewaysScroll(page, '/ at 375 px');

    await page.getByTestId('home-to-projects').tap();
    await expect(page).toHaveURL(/\/#projects$/);
    await expect(page.locator('#home-projects')).toBeInViewport();
    await expectNoSidewaysScroll(page, '/#projects at 375 px');

    const more = page.getByTestId('project-card-budget-planner').getByTestId('card-more');
    await expect(more).toHaveText(/how it's built/);
    await more.tap();
    await expect(page).toHaveURL(/\/projects\/budget-planner\/$/);
    await expect(page.locator('main h1')).toHaveText(budget.name);
    await expectNoSidewaysScroll(page, 'the Budget Planner page at 375 px');
    await expectCleanPage(page, 'the Budget Planner page');

    const back = page.getByTestId('back-projects');
    await expect(back).toHaveText(`← ${wordsFor('en').project.back}`);
    await back.tap();
    await expect(page).toHaveURL(/\/projects\/$/);
    const names = SLUGS.map((slug) => projectFile('en', slug).name);
    expect(names).toEqual(expect.arrayContaining(['Budget Planner', 'Life Planner', 'Accounts']));
    for (const slug of SLUGS) {
      const card = page.getByTestId(`project-card-${slug}`);
      await expect(card.getByRole('heading', { level: 2 })).toHaveText(
        projectFile('en', slug).name,
      );
    }
    await expect(page.getByTestId('projects-list').locator('article')).toHaveCount(SLUGS.length);
    await expectNoSidewaysScroll(page, 'the projects index at 375 px');
    await expectCleanPage(page, 'the projects index');
  } finally {
    await phone.close();
  }
});

test('ukrainian visitor', async ({ page, hasTouch }) => {
  test.setTimeout(90_000);
  const words = wordsFor('uk');
  const life = projectFile('uk', 'life-planner');
  await stubOutside(page);
  await page.goto('/uk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expectCleanPage(page, '/uk/');

  await press(page.getByTestId('home-all-projects'), hasTouch);
  await expect(page).toHaveURL(/\/uk\/projects\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expectCleanPage(page, '/uk/projects/');

  await press(page.getByTestId('project-card-life-planner').getByTestId('card-more'), hasTouch);
  await expect(page).toHaveURL(/\/uk\/projects\/life-planner\/$/);
  await expect(page.locator('main h1')).toHaveText(life.name);
  await expectCleanPage(page, '/uk/projects/life-planner/');

  // The legal row: Ukrainian words (from the Ukrainian file), the app's own addresses.
  const row = page.getByTestId('project-legal');
  await expect(row).toContainText(words.project.legalPrompt('life-planner'));
  const wanted: Record<string, string> = {
    privacy: `${FAMILY}/privacy`,
    terms: `${FAMILY}/terms`,
    support: `${FAMILY}/support`,
    delete: `${FAMILY}/delete-account`,
  };
  expect(life.legal.links.map((link) => link.id)).toEqual(Object.keys(wanted));
  for (const link of life.legal.links) {
    const shown = row.getByTestId(`project-legal-${link.id}`);
    await expect(shown).toHaveText(new RegExp(`^${squash(link.label)}`));
    await expect(shown).toHaveAttribute('href', wanted[link.id] ?? '-');
    await expect(shown).toHaveAttribute('target', '_blank');
    await expect(shown).toHaveAttribute('rel', /\bnoopener\b/);
    await expect(shown).toContainText(words.footer.newTab);
    expect(link.label, 'a Ukrainian label').toMatch(/[\u0400-\u04ff]/);
  }
  expect(await newTabFrom(page, row.getByTestId('project-legal-delete'), hasTouch)).toBe(
    `${FAMILY}/delete-account`,
  );
});

/** Every cell names its day and the feed's count; the cells add up to the feed's commits. */
async function expectHeatmap(page: Page, feed: Feed, locale: Locale): Promise<void> {
  const words = wordsFor(locale).home.activity;
  const days = await page
    .getByTestId('heatmap')
    .locator('[data-day]')
    .evaluateAll((all) =>
      all.map((cell) => ({
        day: cell.getAttribute('data-day') ?? '',
        title: cell.getAttribute('title'),
      })),
    );
  expect([days[0]?.day, days.at(-1)?.day]).toEqual([feed.since, feedDay(feed)]);
  let total = 0;
  for (const { day, title } of days) {
    const commits = feed.activity.days[day] ?? 0;
    total += commits;
    expect(title, day).toBe(words.day(calendarDay(day), commits));
  }
  expect(total, 'the cells add up to the feed’s commits').toBe(feed.activity.commits);
  await expect(page.getByTestId('count-commits')).toHaveText(words.number(feed.activity.commits));
}

/** Hovers the busiest day, a quiet one and an empty one: each reads as the feed says. */
async function hoverDays(page: Page, feed: Feed, locale: Locale): Promise<void> {
  const words = wordsFor(locale).home.activity;
  const all = await page
    .getByTestId('heatmap')
    .locator('[data-day]')
    .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-day') ?? ''));
  const count = (day: string): number => feed.activity.days[day] ?? 0;
  const ranked = all.sort((a, b) => count(b) - count(a));
  const picks = [ranked[0], ranked[Math.floor(ranked.length / 4)], ranked.at(-1)];
  for (const day of picks) {
    const cell = page.locator(`[data-testid="heatmap"] [data-day="${day}"]`);
    await cell.hover();
    await expect(cell).toHaveAttribute(
      'title',
      words.day(calendarDay(day ?? ''), count(day ?? '')),
    );
  }
}

let withFeed: StaticSite | undefined;
let without: StaticSite | undefined;

test.beforeAll(async () => {
  withFeed = await startStaticSite(homeSite('feed'));
  without = await startStaticSite(homeSite('none'));
});

test.afterAll(async () => {
  for (const site of [withFeed, without]) await site?.close();
});

/** Opens a page of a served build at a laptop width, motion off. */
async function openAt(page: Page, site: StaticSite | undefined, path: string): Promise<void> {
  if (!site) throw new Error('the copy of the site was not served');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${site.url}${path}`);
}

test('activity from the feed', async ({ page }) => {
  test.setTimeout(90_000);
  const feed = getFeed(HOME_FIXTURE);
  if (!feed) throw new Error(`${HOME_FIXTURE} is missing`);
  const expected = previewTasks(feed.tasks);
  expect(expected.length).toBeGreaterThan(0);
  for (const path of HOME_PATHS) {
    const locale: Locale = path === '/' ? 'en' : 'uk';
    await openAt(page, withFeed, path);
    await expectHeatmap(page, feed, locale);
    await hoverDays(page, feed, locale);
    const rows = page.getByTestId('tasks').getByTestId('task');
    await expect(rows).toHaveCount(expected.length);
    for (const [index, task] of expected.entries()) {
      const title = squash(await rows.nth(index).getByTestId('task-title').innerText());
      expect(title, `task ${index + 1}`).toBe(taskTitle(task, locale).text);
    }
    // The tasks board exists with a feed (f10): the card links to it in the page's language.
    const link = page.getByTestId('tasks').getByRole('link');
    await expect(link).toHaveText(wordsFor(locale).home.tasks.all);
    await expect(link).toHaveAttribute('href', locale === 'uk' ? '/uk/now/' : '/now/');
  }
});

test('no feed, no fake numbers', async ({ page }) => {
  test.setTimeout(90_000);
  for (const path of HOME_PATHS) {
    const locale: Locale = path === '/' ? 'en' : 'uk';
    const words = wordsFor(locale).home;
    await openAt(page, without, path);
    for (const id of ['home-activity', 'heatmap', 'activity', 'tasks', 'count-commits']) {
      await expect(page.getByTestId(id), `${path} ${id}`).toHaveCount(0);
    }
    await expect(page.locator('[data-day], [data-testid="task"]')).toHaveCount(0);
    const main = squash(await page.locator('main').innerText());
    expect(main).not.toContain(words.sections.activity);
    expect(main).not.toContain(words.activity.counts.commits);
    expect(main).not.toMatch(/issues --open|git log|all tasks|усі задачі/);
    await expect(page.locator('a[href*="/now"]')).toHaveCount(0);
    expect(main, 'no zero count anywhere').not.toMatch(
      /(^|\s)0 (commits|коміт|pull|пул|active|актив)/,
    );
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(page.getByTestId('code-card')).toBeVisible();
    await expect(page.getByTestId('home-projects').locator('article')).toHaveCount(SLUGS.length);
    await expect(page.getByTestId('footer')).toBeVisible();
    await expectCleanPage(page, `${path} without a feed`);
  }
});

test('legal links', async ({ page, hasTouch }) => {
  test.setTimeout(90_000);
  await stubOutside(page);
  const apps = [
    { slug: 'budget-planner', origin: BUDGET, paths: ['privacy', 'terms', 'help', 'help'] },
    {
      slug: 'life-planner',
      origin: FAMILY,
      paths: ['privacy', 'terms', 'support', 'delete-account'],
    },
  ];
  const rows = ['privacy', 'terms', 'support', 'delete'];
  const starts = ['/projects/', '/uk/projects/life-planner/', '/cv/'];
  for (const start of starts) {
    const locale: Locale = start.startsWith('/uk/') ? 'uk' : 'en';
    await page.goto(start);
    await press(page.getByTestId('footer-legal'), hasTouch);
    await expect(page).toHaveURL(locale === 'uk' ? '/uk/legal/' : '/legal/');
    await expectCleanPage(page, `${start} → legal`);
    for (const app of apps) {
      const card = page.getByTestId(`legal-card-${app.slug}`);
      await expect(card).toBeVisible();
      for (const [index, id] of rows.entries()) {
        const row = card.getByTestId(`legal-row-${app.slug}-${id}`);
        await expect(row).toHaveAttribute('href', `${app.origin}/${app.paths[index]}`);
      }
    }
    await expect(page.getByTestId('legal-email')).toHaveText('hello@gaurastudio.com');
    await expect(page.getByTestId('legal-email')).toHaveAttribute(
      'href',
      'mailto:hello@gaurastudio.com',
    );
  }
  // One walk through the real links: each row opens its address in a new tab.
  await page.goto('/legal/');
  for (const app of apps) {
    for (const [index, id] of rows.entries()) {
      const link = page.getByTestId(`legal-row-${app.slug}-${id}`);
      expect(await newTabFrom(page, link, hasTouch), `${app.slug} ${id}`).toBe(
        `${app.origin}/${app.paths[index]}`,
      );
    }
  }
  await expect(page.getByTestId('legal-card-accounts')).toHaveCount(0);
});

/** The pages of the epic in both languages: home, projects, each project, legal. */
const EPIC_PAGES: string[] = [
  '/',
  indexPath('en'),
  ...SLUGS.map((s) => pagePath('en', s)),
  '/legal/',
].flatMap((path) => [path, pathIn(path, 'uk')]);

test('every page, every width', async ({ page }) => {
  // Twelve loads of each of 14 pages, in both themes and both motion settings: well past 30 s.
  test.setTimeout(420_000);
  const problems: string[] = [];
  const shapes = new Map<string, string>();
  await page.goto('/');
  for (const motion of ['reduce', 'no-preference'] as const) {
    await page.emulateMedia({ reducedMotion: motion });
    for (const theme of THEMES) {
      await storeNow(page, { theme });
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of EPIC_PAGES) {
          const where = `${path} ${theme} ${width}px ${motion}`;
          await page.goto(path);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          problems.push(...(await pageProblems(page)).map((problem) => `${where}: ${problem}`));
          if (motion === 'reduce') {
            const running = await page.evaluate(() => document.getAnimations().length);
            if (running > 0) problems.push(`${where}: ${running} animations run`);
            const marked = await page.locator('html').getAttribute('data-motion');
            if (marked !== null) problems.push(`${where}: data-motion is set`);
          }
          if (!shapes.has(path)) shapes.set(path, await contentShape(page));
        }
      }
    }
  }
  expect(shapes.size).toBe(EPIC_PAGES.length);
  expect([...problems, ...twinShapeProblems(shapes)]).toEqual([]);
});
