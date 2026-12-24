import { expect, type Locator, type Page } from '@playwright/test';
import { getFeed, type Feed } from '../src/lib/feed';
import type { Locale } from '../src/i18n';
import { HOME_FIXTURE, homeSite } from './home-sites';
import { squash } from './projects-data';
import { startStaticSite, type StaticSite } from './static-server';

// What the tasks board's specs (tasks.spec.ts, tasks-site.spec.ts) share: the two served copies
// of the site (the home fixture's feed, and none), the fixture, and small readers of the board.

export const PATHS: Record<Locale, string> = { en: '/now/', uk: '/uk/now/' };
export const LOCALES: readonly Locale[] = ['en', 'uk'];
export const COLUMN_IDS = ['next', 'in-progress', 'done'] as const;

export let withFeed: StaticSite | undefined;
export let without: StaticSite | undefined;

/** Serves the feed build and the no-feed build for one spec file; pair with `stopSites`. */
export async function startSites(): Promise<void> {
  withFeed = await startStaticSite(homeSite('feed'));
  without = await startStaticSite(homeSite('none'));
}

export async function stopSites(): Promise<void> {
  for (const site of [withFeed, without]) await site?.close();
}

export function served(site: StaticSite | undefined): StaticSite {
  if (!site) throw new Error('the copy of the site was not served');
  return site;
}

export function fixture(): Feed {
  const feed = getFeed(HOME_FIXTURE);
  if (!feed) throw new Error(`${HOME_FIXTURE} is missing`);
  return feed;
}

/** Opens a page of a served copy with motion off, at a width, and waits for the script. */
export async function open(
  page: Page,
  site: StaticSite | undefined,
  path: string,
  width = 1280,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${served(site).url}${path}`);
}

/** The board's filter bar is drawn once the script has run. */
export async function openBoard(page: Page, path = '/now/', width = 1280): Promise<void> {
  await open(page, withFeed, path, width);
  await expect(page.getByTestId('board-filters')).toBeVisible();
}

export const filterButton = (page: Page, name: string): Locator =>
  page.getByTestId('board-filters').getByRole('button', { name, exact: true });
export const column = (page: Page, id: string): Locator => page.getByTestId(`column-${id}`);

/** The visible cards' titles of each column, left to right. */
export async function shownTitles(page: Page): Promise<string[][]> {
  const result: string[][] = [];
  for (const id of COLUMN_IDS) {
    const titles = column(page, id).locator('[data-card]:not([hidden]) [data-testid="card-title"]');
    result.push((await titles.allInnerTexts()).map(squash));
  }
  return result;
}

export const counts = (page: Page): Promise<string[]> =>
  page.getByTestId('column-count').allInnerTexts();
