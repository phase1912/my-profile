import { en, type Dictionary } from './en';
import { uk } from './uk';

/** The site's languages: English at `/`, Ukrainian under `/uk/` (decisions, card 3). */
export const locales = ['en', 'uk'] as const;
export type Locale = (typeof locales)[number];

const dictionaries: Record<Locale, Dictionary> = { en, uk };

/** The words of one language. */
export function wordsFor(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** The home page of a language: the logo's target and the fallback of a page without a twin. */
export function homeOf(locale: Locale): string {
  return locale === 'uk' ? '/uk/' : '/';
}

/**
 * The same path in `target` language: `/cv/` ↔ `/uk/cv/`, `/` ↔ `/uk/`. Pages use it to
 * name their twin; only a page that exists in both languages has one (MP-SHELL-08).
 */
export function pathIn(path: string, target: Locale): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const isUk = clean === '/uk' || clean.startsWith('/uk/');
  const neutral = isUk ? clean.slice(3) || '/' : clean;
  const rooted = neutral.startsWith('/') ? neutral : `/${neutral}`;
  return target === 'uk' ? `/uk${rooted}` : rooted;
}

/** A page path as a link target: absolute once the public address is known, else as is. */
function linkTo(path: string, site: URL | undefined): string {
  return site ? new URL(path, site).href : path;
}

/**
 * The canonical address of a page: its own path without query (the language links' `?lang=`
 * marker must not make a second address). Absolute when `site` (SITE_URL) is known.
 */
export function canonicalFor(self: string, site: URL | undefined): string {
  return linkTo(self.split(/[?#]/)[0] ?? self, site);
}

/** One `<link rel="alternate" hreflang>` of a page. */
export interface Alternate {
  hreflang: Locale | 'x-default';
  href: string;
}

/**
 * The hreflang alternates of a page that exists in both languages; none for a page without
 * a twin. Absolute when the public address (`site`, from SITE_URL) is known, else
 * root-relative until f2 sets it.
 */
export function alternatesFor(
  locale: Locale,
  self: string,
  twin: string | null,
  site: URL | undefined,
): Alternate[] {
  if (twin === null) return [];
  const href = (path: string): string => linkTo(path, site);
  const byLocale: Record<Locale, string> =
    locale === 'en' ? { en: self, uk: twin } : { en: twin, uk: self };
  return [
    { hreflang: 'en', href: href(byLocale.en) },
    { hreflang: 'uk', href: href(byLocale.uk) },
    { hreflang: 'x-default', href: href(byLocale.en) },
  ];
}
