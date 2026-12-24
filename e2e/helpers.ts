import type { Page } from '@playwright/test';

/** The footer's outside links, as the shell must render them (MP-SHELL-14, MP-SHELL-15). */
export const FOOTER_LINKS: Record<string, string> = {
  'profile-github': 'https://github.com/phase1912',
  'profile-linkedin': 'https://www.linkedin.com/in/bohdan-razhyk-0617b08b',
  'legal-budget-planner-privacy': 'https://budget.gaurastudio.com/privacy',
  'legal-budget-planner-terms': 'https://budget.gaurastudio.com/terms',
  'legal-budget-planner-support': 'https://budget.gaurastudio.com/help',
  'legal-life-planner-privacy': 'https://family.gaurastudio.com/privacy',
  'legal-life-planner-terms': 'https://family.gaurastudio.com/terms',
  'legal-life-planner-support': 'https://family.gaurastudio.com/support',
};

/** What each language's home must say (criterion 9); the paragraph's years are counted (f8). */
export const HOME_WORDS = {
  en: {
    path: '/',
    name: 'Bohdan Razhyk',
    role: 'Full-stack developer — .NET & React',
    intro: 'years of business and enterprise applications.',
  },
  uk: {
    path: '/uk/',
    name: 'Богдан Ражик',
    role: 'Full-stack розробник — .NET і React',
    intro: 'років розробки бізнесових і корпоративних застосунків.',
  },
} as const;

/** Colours the tests compare against, from tokens.css. */
export const COLOURS = {
  darkGround: 'rgb(13, 17, 23)',
  lightGround: 'rgb(246, 248, 250)',
  darkAccent: 'rgb(94, 224, 160)',
  darkMuted: 'rgb(157, 167, 179)',
  darkSurface: 'rgb(22, 27, 34)',
  darkLine: 'rgb(42, 49, 60)',
  lightSurface: 'rgb(255, 255, 255)',
  lightText: 'rgb(31, 35, 40)',
  lightAccent: 'rgb(26, 127, 55)',
};

/** Stores a choice in the page's origin before any page script runs, on every navigation. */
export async function presetStorage(page: Page, values: Record<string, string>): Promise<void> {
  await page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
  }, values);
}

/** Stores a choice once, on the page now open. */
export async function storeNow(page: Page, values: Record<string, string>): Promise<void> {
  await page.evaluate((entries) => {
    for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
  }, values);
}

/**
 * Records `data-theme` at the moment <body> enters the document — before the first paint
 * can happen — into `window.__themeAtBody`.
 */
export async function recordThemeAtBody(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const target = window as unknown as Record<string, unknown>;
    const observer = new MutationObserver(() => {
      if (document.body && !('__themeAtBody' in target)) {
        target['__themeAtBody'] = document.documentElement.getAttribute('data-theme');
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
}

/** Reads what `recordThemeAtBody` saw. */
export async function themeAtBody(page: Page): Promise<unknown> {
  return page.evaluate(() => (window as unknown as Record<string, unknown>)['__themeAtBody']);
}

/**
 * Opens a page with its stylesheets held back and returns the page ground and the body's
 * background while no stylesheet has arrived: what the first paint would show.
 */
export async function groundBeforeCss(page: Page, path: string): Promise<[string, string]> {
  await page.route('**/*.css', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto(path, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body !== null);
  const colours = await page.evaluate(() => [
    getComputedStyle(document.documentElement).backgroundColor,
    getComputedStyle(document.body).backgroundColor,
  ]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  return [colours[0] ?? '', colours[1] ?? ''];
}

/**
 * Taps 21 px left, right, above and below the centre of every visible control `selector`
 * names (by default the header's and footer's) and returns the points that would miss it: a
 * 44 x 44 px target less the browser's pixel rounding (MP-SHELL-17). A link drawn narrower
 * passes through its invisible hit area; a neighbour covering it fails.
 */
export async function touchTargetMisses(
  page: Page,
  selector = 'header a, header button, header summary, footer a',
): Promise<string[]> {
  return page.locator(selector).evaluateAll((items) =>
    items.flatMap((item) => {
      if (item.getBoundingClientRect().width === 0 || !item.checkVisibility()) return [];
      item.scrollIntoView({ block: 'center', inline: 'center' });
      const box = item.getBoundingClientRect();
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const points = [
        [x, y],
        [x - 21, y],
        [x + 21, y],
        [x, y - 21],
        [x, y + 21],
      ] as const;
      return points
        .filter(([px, py]) => !item.contains(document.elementFromPoint(px, py)))
        .map(([px, py]) => `"${item.textContent?.trim()}" misses ${px - x},${py - y}`);
    }),
  );
}
