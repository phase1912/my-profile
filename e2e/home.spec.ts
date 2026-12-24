import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { wordsFor, type Locale } from '../src/i18n';
import { pdfFileName } from '../src/lib/cv-pdf';
import { getFeed } from '../src/lib/feed';
import { previewTasks } from '../src/lib/tasks';
import { cvFile, yearsAtBuild } from './cv-data';
import { sidewaysScroll } from './epic1-sweep';
import { COLOURS, storeNow, touchTargetMisses } from './helpers';
import { expectedCode, HOME_PATHS, THEMES, WIDTHS } from './home-data';
import { mark, projectFile, SLUGS, squash } from './projects-data';

// One test per acceptance criterion of docs/mvp/my-profile/plans/f8-home.md on the real build
// (dist/, served by `npm run preview`), in Chromium and WebKit; the feed's criteria (6, 7, 8 and
// the heatmap's part of 10 and 11) open the extra builds in home-feed.spec.ts. Words come from
// the dictionaries, the CV and the project files. A test that opens several pages gets more
// than the default 30 s: on a busy machine page loads slow down.

const KEYWORD = 'rgb(255, 155, 133)';
const pathOf = (locale: Locale): string => (locale === 'uk' ? '/uk/' : '/');

/** Opens a home page with motion turned off, so every box stands where it ends. */
async function openStill(page: Page, path: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
}

/** A box rounded to whole pixels: x, y, width, height. */
async function boxOf(page: Page, selector: string): Promise<number[]> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return [box.x, box.y, box.width, box.height].map(Math.round);
}

/** Within 3 px: Linux Chromium rounds glyph widths, so text lands a little off macOS. */
function expectNear(actual: number[], drawn: number[], what: string): void {
  actual.forEach((value, index) => {
    expect(Math.abs(value - (drawn[index] ?? 0)), `${what} ${actual} vs ${drawn}`).toBeLessThan(4);
  });
}

test('MP-HOME-01 MP-HOME-02 MP-HOME-07 the hero matches B-home at 1280 px, dark (criterion 1)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openStill(page, '/');
  const hero = page.getByTestId('hero');
  await expect(page.getByTestId('portrait')).toHaveAttribute('alt', 'Bohdan Razhyk');
  expectNear(await boxOf(page, '[data-testid="portrait"]'), [40, 145, 98, 98], 'photo');
  await expect(page.getByTestId('prompt')).toHaveText('$ whoami');
  expectNear(await boxOf(page, '[data-testid="typed"]'), [180, 183, 65, 23], 'whoami');
  const title = hero.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('Bohdan Razhyk');
  await expect(title).toHaveCSS('font-size', '76px');
  expectNear(await boxOf(page, 'main h1'), [40, 271, 605, 78], 'name');
  await expect(page.getByTestId('role')).toHaveText(wordsFor('en').person.role);
  expectNear(await boxOf(page, '[data-testid="role"]'), [40, 363, 605, 32], 'role');
  const years = yearsAtBuild(cvFile('en').basics.x.careerStart);
  await expect(page.getByTestId('intro')).toHaveText(wordsFor('en').hero.intro(years));
  expectNear(await boxOf(page, '[data-testid="intro"]'), [40, 417, 560, 115], 'paragraph');
  const download = page.getByTestId('home-cv-download');
  await expect(download).toHaveText('↓ cv.pdf (download the CV as a PDF, in English)');
  await expect(download).toHaveCSS('background-color', COLOURS.darkAccent);
  expectNear(await boxOf(page, '[data-testid="home-cv-download"]'), [40, 564, 116, 50], 'cv');
  await expect(page.getByTestId('home-to-projects')).toHaveText('cd projects/');
  expectNear(await boxOf(page, '[data-testid="home-to-projects"]'), [168, 564, 154, 50], 'cd');
  const card = page.getByTestId('code-card');
  await expect(card.locator('figcaption')).toHaveText('me.ts');
  expectNear(await boxOf(page, '[data-testid="code-card"]'), [693, 232, 547, 294], 'card');
  expect(await page.getByTestId('code').innerText()).toBe(expectedCode(years));
  await expect(page.getByTestId('code').locator('.text-keyword')).toHaveCSS('color', KEYWORD);
});

test('MP-HOME-03 MP-HOME-04 `$ whoami` types once with a blinking cursor, then the text rises in once (criterion 2)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', '');
  const timings = await page.evaluate(() => {
    const at = (selector: string): Element | null => document.querySelector(selector);
    const parts = {
      typed: at('[data-testid="typed"]'),
      cursor: at('[data-testid="cursor"]'),
      name: at('main h1'),
      role: at('[data-testid="role"]'),
      intro: at('[data-testid="intro"]'),
      buttons: at('[data-testid="hero-actions"]'),
    };
    return Object.fromEntries(
      Object.entries(parts).map(([key, el]) => [
        key,
        (el?.getAnimations() ?? []).map((a) => {
          const timing = a.effect?.getTiming();
          const name = a instanceof CSSAnimation ? a.animationName : '';
          return `${name} ${String(timing?.delay)} ${String(timing?.duration)} ×${String(timing?.iterations)}`;
        }),
      ]),
    );
  });
  expect(timings).toEqual({
    typed: ['type 300 800 ×1'],
    cursor: ['blink 0 1000 ×5'],
    name: ['rise 1200 600 ×1'],
    role: ['rise 1200 600 ×1'],
    intro: ['rise 1500 600 ×1'],
    buttons: ['rise 1500 600 ×1'],
  });
  const typed = page.getByTestId('typed');
  await expect(typed).toHaveCSS('animation-timing-function', /steps\(6/);
  // Halfway through the typing exactly three of the six letters show.
  const half = await typed.evaluate((el) => {
    const [typing] = el.getAnimations();
    typing?.pause();
    if (typing) typing.currentTime = 300 + 400 + 1;
    const width = el.getBoundingClientRect().width;
    typing?.play();
    return width;
  });
  const full = await typed.evaluate((el) => el.scrollWidth);
  expect(Math.abs(half - full / 2), `${half} of ${full}`).toBeLessThan(1);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const states = await page.evaluate(() => document.getAnimations().map((a) => a.playState));
  expect(new Set(states), 'every animation ran once and stopped').toEqual(new Set(['finished']));
  await expect(page.locator('main h1')).toHaveCSS('opacity', '1');
  // The typed box ends at 3.6em; Linux hints the glyphs wider (scrollWidth 66 against 64.8), which
  // trims only the empty side of the last letter, so up to 2 px of difference is allowed.
  const done = (await typed.boundingBox())?.width ?? 0;
  expect(Math.abs(done - full), `${done} of ${full}`).toBeLessThanOrEqual(2);
});

test('MP-HOME-17 with reduced motion or without JavaScript everything is shown at once (criterion 3)', async ({
  page,
  browser,
}) => {
  await openStill(page, '/');
  await expect(page.locator('html')).not.toHaveAttribute('data-motion');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  for (const id of ['typed', 'cursor', 'role', 'intro', 'hero-actions']) {
    await expect(page.getByTestId(id)).toHaveCSS('animation-name', 'none');
    await expect(page.getByTestId(id)).toHaveCSS('opacity', '1');
  }
  await expect(page.getByTestId('typed')).toHaveText('whoami');
  const still = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: 'no-preference',
  });
  try {
    const quiet = await still.newPage();
    await quiet.goto('/uk/');
    await expect(quiet.locator('html')).not.toHaveAttribute('data-motion');
    for (const id of ['typed', 'cursor', 'role', 'intro', 'hero-actions']) {
      await expect(quiet.getByTestId(id)).toHaveCSS('animation-name', 'none');
    }
    await expect(quiet.locator('main h1')).toHaveText('Богдан Ражик');
    await expect(quiet.locator('main h1')).toHaveCSS('opacity', '1');
  } finally {
    await still.close();
  }
});

test('MP-HOME-05 MP-HOME-06 ↓ cv.pdf downloads the PDF of the page’s language; cd projects/ moves to the projects (criterion 4)', async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(90_000);
  for (const locale of ['en', 'uk'] as const) {
    await openStill(page, pathOf(locale));
    const link = page.getByTestId('home-cv-download');
    await expect(link).toHaveAttribute('download', pdfFileName(locale));
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      hasTouch ? link.tap() : link.click(),
    ]);
    expect(download.suggestedFilename()).toBe(pdfFileName(locale));
    expect(
      readFileSync(await download.path())
        .subarray(0, 5)
        .toString(),
    ).toBe('%PDF-');
    const move = page.getByTestId('home-to-projects');
    await (hasTouch ? move.tap() : move.click());
    await expect(page).toHaveURL(new RegExp(`${pathOf(locale)}#projects$`));
    await expect(page.locator('#home-projects')).toBeInViewport();
  }
});

test('MP-HOME-08 MP-HOME-09 MP-HOME-10 MP-HOME-11 the projects: three cards and ls projects/ → (criterion 5)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const locale of ['en', 'uk'] as const) {
    const words = wordsFor(locale);
    await openStill(page, pathOf(locale));
    const section = page.getByTestId('home-projects');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(
      `01 ${words.home.sections.projects}`,
    );
    const cards = section.locator('article');
    expect(await cards.evaluateAll((all) => all.map((a) => a.dataset['testid']))).toEqual(
      SLUGS.map((slug) => `project-card-${slug}`),
    );
    for (const slug of SLUGS) {
      const file = projectFile(locale, slug);
      const card = section.getByTestId(`project-card-${slug}`);
      await expect(card.getByRole('heading', { level: 3 })).toHaveText(file.name);
      await expect(card.getByTestId('card-status')).toHaveText(
        `${mark(file.tone)} ${file.status.short}`,
      );
      expect(squash(await card.getByTestId('card-summary').innerText())).toBe(file.summary);
      await expect(card.getByTestId('card-stack')).toHaveText(file.card.stack.join(' · '));
      const shots = card.locator('img');
      await expect(shots).toHaveCount(file.card.shots.length);
      for (const shot of await shots.all()) {
        await shot.scrollIntoViewIfNeeded();
        await expect
          .poll(() => shot.evaluate((img: HTMLImageElement) => img.naturalWidth))
          .toBeGreaterThan(0);
      }
      const more = card.getByTestId('card-more');
      if (file.card.shots.length === 0) await expect(card.getByRole('link')).toHaveCount(0);
      else await expect(more).toHaveAttribute('href', `${pathOf(locale)}projects/${slug}/`);
    }
    const store = section.getByTestId('card-store-google-play');
    await expect(store).toHaveAttribute('href', /^https:\/\/play\.google\.com\//);
    await expect(store).toHaveAttribute('target', '_blank');
    await section.getByTestId('home-all-projects').click();
    await expect(page).toHaveURL(`${pathOf(locale)}projects/`);
  }
});

// dist/ must be built from the feed this run reads (`npm run feed:pull` before `npm run build`,
// as CI does; the same FEED_FILE, if one is set).
test('MP-HOME-12 MP-HOME-13 the real build shows the activity exactly when it had a feed (criteria 6, 8)', async ({
  page,
}) => {
  const feed = getFeed();
  for (const locale of ['en', 'uk'] as const) {
    await openStill(page, pathOf(locale));
    const activity = page.getByTestId('home-activity');
    if (feed === null) {
      await expect(activity).toHaveCount(0);
      await expect(page.getByTestId('tasks')).toHaveCount(0);
    } else {
      const number = wordsFor(locale).home.activity.number;
      await expect(activity.getByTestId('count-commits')).toHaveText(number(feed.activity.commits));
      await expect(activity.getByTestId('count-pull-requests')).toHaveText(
        number(feed.activity.pullRequests),
      );
      await expect(activity.getByTestId('count-active-days')).toHaveText(
        number(feed.activity.activeDays),
      );
      await expect(activity.getByTestId('task')).toHaveCount(previewTasks(feed.tasks).length);
    }
  }
});

test('MP-HOME-15 MP-HOME-16 no posts: no writing section and no writing/ nav item (criterion 9)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of HOME_PATHS) {
      await openStill(page, path);
      await expect(page.locator('#writing')).toHaveCount(0);
      await expect(page.locator('a[href*="writing"]')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: /writing|публікації|дописи/i })).toHaveCount(
        0,
      );
      if (width === 1280) {
        const nav = page.getByRole('navigation', {
          name: wordsFor(path === '/' ? 'en' : 'uk').header.navLabel,
        });
        await expect(nav.getByRole('link')).toHaveText(['projects/', 'cv/']);
      } else {
        await page.getByTestId('menu-button').click();
        await expect(page.getByTestId('menu-panel').getByRole('link')).toHaveText([
          'projects/',
          'cv/',
        ]);
      }
    }
  }
});

test('MP-HOME-01..14 no sideways scroll and 44 px targets at 375, 768 and 1280 px in both themes (criterion 10)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openStill(page, '/');
  const problems: string[] = [];
  for (const theme of THEMES) {
    await storeNow(page, { theme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of HOME_PATHS) {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const where = `${path} ${theme} ${width}px`;
        const overflow = await sidewaysScroll(page);
        if (overflow > 0) problems.push(`${where}: scrolls sideways by ${overflow}px`);
        const misses = await touchTargetMisses(page, 'main a, main button');
        problems.push(...misses.map((miss) => `${where}: ${miss}`));
      }
    }
  }
  expect(problems).toEqual([]);
});

test('MP-HOME-01..18 the Ukrainian home: every word Ukrainian but names, stack and code (criterion 11)', async ({
  page,
}) => {
  const uk = wordsFor('uk');
  await openStill(page, '/uk/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page).toHaveTitle(uk.meta.title);
  await expect(page.locator('main h1')).toHaveText(uk.person.name);
  await expect(page.getByTestId('role')).toHaveText(uk.person.role);
  const years = yearsAtBuild(cvFile('uk').basics.x.careerStart);
  expect(squash(await page.getByTestId('intro').innerText())).toBe(uk.hero.intro(years));
  await expect(page.getByTestId('home-cv-download')).toHaveText(`↓ cv.pdf ${uk.cv.downloadHint}`);
  await expect(page.getByTestId('home-projects').getByRole('heading', { level: 2 })).toHaveText(
    `01 ${uk.home.sections.projects}`,
  );
  await expect(page.getByTestId('card-more').first()).toHaveText(`${uk.projects.more} →`);
  const code = page.getByTestId('code');
  await expect(code).toHaveAttribute('lang', 'en');
  expect(await code.innerText()).toBe(
    expectedCode(yearsAtBuild(cvFile('uk').basics.x.careerStart)),
  );
});
