import { globSync, readFileSync } from 'node:fs';
import { locales, type Locale } from '../src/i18n';

/** Every project file of the repository by its path, as `parseProjects` takes them. */
export function realProjectFiles(): Record<string, unknown> {
  return Object.fromEntries(
    globSync('src/content/projects/*/*.json')
      .sort()
      .map((path) => [path, JSON.parse(readFileSync(path, 'utf8')) as unknown]),
  );
}

/** The repository's projects in the index's order, from the English files' `order`. */
export function realSlugs(): string[] {
  return globSync('src/content/projects/en/*.json')
    .map((path) => ({
      slug: path.replace(/^.*\/([^/]+)\.json$/, '$1'),
      order: (JSON.parse(readFileSync(path, 'utf8')) as { order: number }).order,
    }))
    .sort((a, b) => a.order - b.order)
    .map(({ slug }) => slug);
}

/** A made-up file name for a fourth project; it never exists in the site. */
export const EXTRA_SLUG = 'example-tool';

/**
 * A fourth project in one language for the tests (criterion 8 of f7): Accounts' file with
 * its own name, order and words, so it passes the schema; never written into the site.
 */
export function extraProject(locale: Locale): Record<string, unknown> {
  const base = JSON.parse(
    readFileSync(`src/content/projects/${locale}/accounts.json`, 'utf8'),
  ) as Record<string, unknown>;
  const words =
    locale === 'en' ? 'A test project for the check.' : 'Тестовий проєкт для перевірки.';
  return { ...base, order: 4, name: 'Example Tool', summary: words, tagline: words };
}

/** The extra project's two files, by the paths the site would keep them under. */
export function extraFiles(only: readonly Locale[] = locales): Record<string, string> {
  return Object.fromEntries(
    only.map((locale) => [
      `src/content/projects/${locale}/${EXTRA_SLUG}.json`,
      JSON.stringify(extraProject(locale), null, 2),
    ]),
  );
}

/** The item at `index`; fails the test when the fixture has none. */
export function itemAt<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error(`fixture: no item ${index}`);
  return item;
}
