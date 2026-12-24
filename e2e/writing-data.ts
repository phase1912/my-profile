import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { listFiles } from '../scripts/lib/files';
import type { Locale } from '../src/i18n';
import { homeSite } from './home-sites';
import { startStaticSite, type StaticSite } from './static-server';

// What the writing specs (writing.spec.ts, writing-more.spec.ts) share: the served build that
// has the test posts (tests/fixtures/posts: made-up posts, never deployed), where they are, and
// small readers of the pages.

export const LOCALES: readonly Locale[] = ['en', 'uk'];
export const INDEX: Record<Locale, string> = { en: '/writing/', uk: '/uk/writing/' };
export const FEED: Record<Locale, string> = { en: '/rss.xml', uk: '/uk/rss.xml' };
export const HOME: Record<Locale, string> = { en: '/', uk: '/uk/' };

/** The test posts by slug, with the languages each exists in and its front matter's words. */
export const POSTS = {
  'test-english-only': { locales: ['en'], day: '2026-01-20' },
  'test-first': { locales: ['en', 'uk'], day: '2026-01-12' },
  'test-second': { locales: ['en', 'uk'], day: '2026-01-05' },
  'test-third': { locales: ['en', 'uk'], day: '2025-12-20' },
} as const;
export type Slug = keyof typeof POSTS;

/** A post's address in a language. */
export const postAddress = (locale: Locale, slug: string): string => `${INDEX[locale]}${slug}/`;

/** The post titles by language, newest first, as the fixture files word them. */
export const TITLES: Record<Locale, Record<string, string>> = {
  en: {
    'test-english-only': 'Test post: English only',
    'test-first': 'Test post: headings, a quote and code',
    'test-second': 'Test post: the second one',
    'test-third': 'Test post: the third one',
  },
  uk: {
    'test-first': 'Тестовий допис: заголовки, цитата і код',
    'test-second': 'Тестовий допис: другий',
    'test-third': 'Тестовий допис: третій',
  },
};

export let posts: StaticSite | undefined;

/** Serves the build with the test posts for one spec file; pair with `stopPosts`. */
export async function startPosts(): Promise<void> {
  posts = await startStaticSite(homeSite('posts'));
}

export async function stopPosts(): Promise<void> {
  await posts?.close();
}

export function served(): StaticSite {
  if (!posts) throw new Error('the build with posts was not served');
  return posts;
}

/** Opens a page of the posts build with motion off, at a width. */
export async function openPost(page: Page, path: string, width = 1280): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${served().url}${path}`);
}

/** A box rounded to whole pixels: x, y, width, height. */
export async function boxOf(target: Locator): Promise<number[]> {
  const box = await target.first().boundingBox();
  if (!box) throw new Error('not visible');
  return [box.x, box.y, box.width, box.height].map(Math.round);
}

/** Within 3 px: Linux Chromium rounds glyph widths, so text lands a little off macOS. */
export function expectNear(actual: number[], drawn: number[], what: string): void {
  actual.forEach((value, index) => {
    expect(Math.abs(value - (drawn[index] ?? 0)), `${what} ${actual} vs ${drawn}`).toBeLessThan(4);
  });
}

/** Every built page of a site folder, as its text. */
export function builtHtml(root: string): [string, string][] {
  return listFiles(root, root)
    .filter((file) => file.endsWith('.html') && !file.startsWith('_print'))
    .map((file) => [file, readFileSync(join(root, file), 'utf8')]);
}
