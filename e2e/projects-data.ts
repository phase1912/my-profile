import { readdirSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { ProjectData } from '../src/lib/project-schema';

/** A project file, as the schema reads it (the shape is shared, never redeclared). */
export type ProjectFile = ProjectData;

export type Locale = 'en' | 'uk';
export const LOCALES: readonly Locale[] = ['en', 'uk'];
export type Slug = string;

/**
 * The projects in the index's order, from the English files' `order` (adding a project adds it
 * to every test that walks them).
 */
export const SLUGS: readonly Slug[] = readdirSync('src/content/projects/en')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.replace(/\.json$/, ''))
  .map((slug) => ({ slug, order: projectFile('en', slug).order }))
  .sort((a, b) => a.order - b.order)
  .map(({ slug }) => slug);

/** One project's file in one language. */
export function projectFile(locale: Locale, slug: Slug): ProjectFile {
  return JSON.parse(
    readFileSync(`src/content/projects/${locale}/${slug}.json`, 'utf8'),
  ) as ProjectFile;
}

/** The index's address in a language. */
export const indexPath = (locale: Locale): string =>
  locale === 'uk' ? '/uk/projects/' : '/projects/';

/** A project page's address in a language. */
export const pagePath = (locale: Locale, slug: string): string => `${indexPath(locale)}${slug}/`;

/** A milestone's date as the page prints it. */
export function printedDate(date: string | null, next: string): string {
  return date === null ? next : date.split('-').reverse().join('.');
}

/** The status mark the page draws before the words. */
export const mark = (tone: ProjectFile['tone']): string => (tone === 'live' ? '●' : '◐');

/** The amber of a project in development (`progress`, dark theme). */
export const DARK_PROGRESS = 'rgb(242, 184, 75)';

/** The box of the first element a test id names; fails when it is not on the page. */
export async function boxOf(
  page: Page,
  id: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await page.getByTestId(id).first().boundingBox();
  if (!found) throw new Error(`${id} is not visible`);
  return found;
}

/** Text with runs of whitespace made single spaces, trimmed: what the visitor reads. */
export const squash = (text: string): string => text.replace(/\s+/g, ' ').trim();
