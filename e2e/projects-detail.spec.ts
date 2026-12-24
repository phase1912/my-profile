import { expect, test, type Page } from '@playwright/test';
import { COLOURS } from './helpers';
import { indexPath, LOCALES, pagePath, SLUGS } from './projects-data';

// The f7 review's details (docs/features/projects.md), in Chromium and WebKit: how words break,
// the back line's rule, and Accounts' diagram on a phone.

const WIDTHS = [375, 768, 1280];
const PAGES = LOCALES.flatMap((locale) => [
  indexPath(locale),
  ...SLUGS.map((slug) => pagePath(locale, slug)),
]);

/**
 * Lines of `main` that start with a dash, and product names split over two lines, measured on
 * the laid-out text (the drawn diagram and screen-reader-only text aside).
 */
function breakProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names =
      /(budget|life)[\s\u00a0]planner|budget[\s\u00a0]agent|google[\s\u00a0]play|app[\s\u00a0]store|google[\s\u00a0]cloud/gi;
    const main = document.querySelector('main');
    if (!main) return ['no main'];
    const rectOf = (node: Text, from: number, to: number): DOMRect[] => {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, to);
      return [...range.getClientRects()];
    };
    const problems: string[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (
      let node = walker.nextNode() as Text | null;
      node;
      node = walker.nextNode() as Text | null
    ) {
      const parent = node.parentElement;
      if (!parent || parent.closest('pre, .sr-only') || !parent.checkVisibility()) continue;
      const text = node.data;
      for (const match of text.matchAll(names)) {
        const tops = new Set(
          rectOf(node, match.index, match.index + match[0].length).map((r) => Math.round(r.top)),
        );
        if (tops.size > 1) problems.push(`"${match[0]}" breaks in "${text.slice(0, 50)}"`);
      }
      for (const match of text.matchAll(/[—–]/g)) {
        const before = text.slice(0, match.index).search(/\S\s*$/);
        if (before < 0) continue;
        const [dash] = rectOf(node, match.index, match.index + 1);
        const [prev] = rectOf(node, before, before + 1);
        if (dash && prev && dash.top > prev.top + prev.height / 2) {
          problems.push(`a line starts with "${match[0]}" in "${text.slice(0, 50)}"`);
        }
      }
    }
    return problems;
  });
}

test('f7 review · no line starts with a dash and no product name breaks, at 375, 768 and 1280 px', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      for (const problem of await breakProblems(page))
        problems.push(`${path} ${width}px: ${problem}`);
    }
  }
  expect(problems).toEqual([]);
});

test('MP-PROJECT-09 the back line keeps the boards’ rule: 56 px under the last block, the link 24 px under it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [path, id] of [
    ['/projects/', 'back-home'],
    ['/projects/budget-planner/', 'back-projects'],
    ['/uk/projects/accounts/', 'back-projects'],
  ] as const) {
    await page.goto(path);
    const line = page.getByTestId(`${id}-line`);
    await expect(line, path).toHaveCSS('border-top-width', '1px');
    await expect(line).toHaveCSS('border-top-color', COLOURS.darkLine);
    const [rule, last, link, footer] = await line.evaluate((el) => [
      el.getBoundingClientRect().top,
      (el.previousElementSibling as HTMLElement).getBoundingClientRect().bottom,
      (el.querySelector('a') as HTMLElement).getBoundingClientRect().top,
      (document.querySelector('footer') as HTMLElement).getBoundingClientRect().top,
    ]);
    expect(Math.round((rule ?? 0) - (last ?? 0)), `${path}: rule under the last block`).toBe(56);
    expect(
      Math.abs((link ?? 0) - (rule ?? 0) - 1 - 24),
      `${path}: link under the rule`,
    ).toBeLessThan(2);
    expect(footer ?? 0, 'the full footer follows').toBeGreaterThan(link ?? 0);
  }
});

test('MP-PROJECT-10 Accounts’ diagram on a phone: a fade says it scrolls, its focus ring is whole', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(pagePath(locale, 'accounts'));
    const diagram = page.getByTestId('project-diagram');
    const pre = diagram.locator('pre');
    const fade = page.getByTestId('diagram-fade');
    expect(await pre.evaluate((el) => el.scrollWidth > el.clientWidth), 'it scrolls').toBe(true);
    await expect(fade).toBeVisible();
    const [fadeBox, preBox] = [await fade.boundingBox(), await pre.boundingBox()];
    expect(Math.round((fadeBox?.x ?? 0) + (fadeBox?.width ?? 0))).toBe(
      Math.round((preBox?.x ?? 0) + (preBox?.width ?? 0)),
    );
    await pre.focus();
    await expect(pre).toBeFocused();
    // The ring is drawn inside the diagram, and nothing around it clips.
    await expect(pre).toHaveCSS('outline-offset', '-2px');
    await expect(diagram).toHaveCSS('overflow', 'visible');
    await page.setViewportSize({ width: 768, height: 800 });
    await expect(fade).toBeHidden();
  }
});
