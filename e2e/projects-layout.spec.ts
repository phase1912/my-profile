import { expect, test, type Page } from '@playwright/test';
import { sidewaysScroll } from './epic1-sweep';
import { COLOURS, storeNow, touchTargetMisses } from './helpers';
import { indexPath, LOCALES, pagePath, projectFile, SLUGS } from './projects-data';

// Criteria 7 and 9 of docs/mvp/my-profile/plans/f7-project-pages.md, in Chromium and WebKit:
// every page of both languages at every width in both themes, and Life Planner's demo-data
// screens on the page.

const WIDTHS = [375, 768, 1280];
const THEMES = { dark: COLOURS.darkGround, light: COLOURS.lightGround } as const;
/** Both indexes and every project page in both languages. */
const PAGES = LOCALES.flatMap((locale) => [
  indexPath(locale),
  ...SLUGS.map((slug) => pagePath(locale, slug)),
]);
/** What each page must hold, so a missing page or block cannot pass for an empty one. */
const SHAPE: Record<string, string> = Object.fromEntries(
  LOCALES.flatMap((locale) => [
    [indexPath(locale), 'article'],
    ...SLUGS.map((slug) => [pagePath(locale, slug), '[data-testid="project-overview"]']),
  ]),
);
/** Every control a visitor can press on these pages. */
const CONTROLS = 'header a, header button, header summary, main a, footer a';

/**
 * The children of each block that is a row from 768 px, where they do not stand one under the
 * other in one column (left edges apart, or a child starting above the previous one's end).
 */
function notStacked(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const rows = [
      '[data-testid="project-hero"]',
      '[data-testid="project-overview"]',
      '[data-testid="project-built"]',
      '[data-testid="project-legal"]',
      'article',
    ];
    return rows.flatMap((selector) =>
      [...document.querySelectorAll(selector)].flatMap((row) => {
        const boxes = [...row.children].map((child) => child.getBoundingClientRect());
        return boxes.flatMap((box, i) => {
          const before = boxes[i - 1];
          if (!before) return [];
          const apart = Math.abs(box.left - before.left) > 1 || box.top < before.bottom - 1;
          return apart ? [`${selector} child ${i} is beside the one before it`] : [];
        });
      }),
    );
  });
}

/** Screenshots that are not two side by side inside their card, each scaled to fit. */
function shotsProblems(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="project-shots"], article')].flatMap((card) => {
      const shots = [...card.querySelectorAll('picture')].map((p) => p.getBoundingClientRect());
      if (shots.length === 0) return [];
      const box = card.getBoundingClientRect();
      const [a, b] = shots;
      const problems: string[] = [];
      if (!a || !b || Math.abs(a.top - b.top) > 1) problems.push('screenshots not side by side');
      for (const shot of shots) {
        if (shot.right > box.right || shot.width > box.width / 2)
          problems.push('a screenshot overflows');
      }
      return problems;
    }),
  );
}

test('MP-PROJECT-01..10 every page at 375, 768 and 1280 px in either theme: no sideways scroll, 44 px targets, one column on a phone (criterion 9)', async ({
  page,
}) => {
  test.setTimeout(300_000);
  await page.goto('/');
  const problems: string[] = [];
  for (const [theme, ground] of Object.entries(THEMES)) {
    await storeNow(page, { theme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of PAGES) {
        const where = `${path} ${theme} ${width}px`;
        const response = await page.goto(path);
        // WebKit may answer a page it has cached with 304 (not modified) instead of 200.
        expect([200, 304], where).toContain(response?.status());
        await expect(page.locator(SHAPE[path] ?? 'main h1'), where).not.toHaveCount(0);
        await expect(page.locator('body'), where).toHaveCSS('background-color', ground);
        const overflow = await sidewaysScroll(page);
        if (overflow > 0) problems.push(`${where}: scrolls sideways by ${overflow}px`);
        for (const miss of await touchTargetMisses(page, CONTROLS))
          problems.push(`${where}: ${miss}`);
        if (width === 375) {
          for (const miss of await notStacked(page)) problems.push(`${where}: ${miss}`);
          for (const miss of await shotsProblems(page)) problems.push(`${where}: ${miss}`);
        }
      }
    }
  }
  expect(problems).toEqual([]);
});

test('MP-PROJECT-10 MP-HOME-10 Life Planner shows its two demo-data screens from the repository (criterion 7)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const locale of LOCALES) {
    const file = projectFile(locale, 'life-planner');
    const shots = file.media.kind === 'screenshots' ? file.media.shots : [];
    await page.goto(pagePath(locale, 'life-planner'));
    const images = page.getByTestId('project-shots').locator('img');
    await expect(images).toHaveCount(2);
    for (const [index, shot] of shots.entries()) {
      const image = images.nth(index);
      await expect(image).toHaveAttribute('alt', shot.alt);
      await expect(image).toHaveAttribute(
        'src',
        new RegExp(`/_astro/${shot.image.replace(/\.[a-z]+$/, '')}\\.`),
      );
      await expect(image).toHaveJSProperty('complete', true);
      expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      // Its own 9 : 19.5 shape fills the slot: no empty band beside it.
      const [own, slot] = await image.evaluate((img) => [
        img.getBoundingClientRect().toJSON() as DOMRect,
        (img.parentElement as HTMLElement).getBoundingClientRect().toJSON() as DOMRect,
      ]);
      expect(Math.round(own?.width ?? 0)).toBe(Math.round(slot?.width ?? 1));
      expect((own?.width ?? 0) / (own?.height ?? 1)).toBeCloseTo(9 / 19.5, 2);
    }
    await page.goto(indexPath(locale));
    const card = page.getByTestId('project-card-life-planner').locator('img');
    await expect(card).toHaveCount(2);
    await expect(card.nth(0)).toHaveAttribute('src', /life-planner-today\./);
    await expect(card.nth(1)).toHaveAttribute('src', /life-planner-lists\./);
  }
});
