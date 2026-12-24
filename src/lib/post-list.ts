import { pathIn, type Locale } from '../i18n';
import { isoDay } from './post-schema';

/**
 * A built post as the pages list it: its language and slug (the file `<language>/<slug>.md`),
 * the front matter's words, its day and its read time. Plain module (no `astro:content`), so
 * the pages, the feeds and Vitest share the ordering and the one-language rules.
 */
export interface PostMeta {
  locale: Locale;
  slug: string;
  title: string;
  lead: string;
  date: Date;
  tags: readonly string[];
  minutes: number;
}

/**
 * A row of an index or of the home's list: the post and, when it is the other language's, that
 * language.
 */
export interface PostRow<P extends PostMeta = PostMeta> {
  post: P;
  /** The language of a post that exists in the other language only (MP-POST-10); else null. */
  only: Locale | null;
}

/** The index of a language (`/writing/`, `/uk/writing/`): where the writing section lives. */
export const writingPath = (locale: Locale): string => pathIn('/writing/', locale);

/** The RSS feed of a language's posts: `/rss.xml`, `/uk/rss.xml` (MP-POST-08). */
export const rssPath = (locale: Locale): string => pathIn('/rss.xml', locale);

/** A post's own address, in its own language: `/writing/<slug>/` or `/uk/writing/<slug>/`. */
export const postPath = (post: Pick<PostMeta, 'locale' | 'slug'>): string =>
  pathIn(`/writing/${post.slug}/`, post.locale);

/** Newest first; the same day by slug, so the order never depends on the file system. */
export function newestFirst<P extends PostMeta>(posts: readonly P[]): P[] {
  return [...posts].sort(
    (a, b) => b.date.getTime() - a.date.getTime() || a.slug.localeCompare(b.slug),
  );
}

/** The posts written in `locale`, newest first. */
export const ownPosts = <P extends PostMeta>(posts: readonly P[], locale: Locale): P[] =>
  newestFirst(posts.filter((post) => post.locale === locale));

/**
 * The rows of `locale`'s index and home list, newest first (MP-WRITING-01, MP-POST-10): every
 * post of the language, and every post that exists only in the other one, marked with that
 * language (`only`). A slug in both languages is listed once, in the page's own.
 */
export function rowsFor<P extends PostMeta>(posts: readonly P[], locale: Locale): PostRow<P>[] {
  const own = new Set(posts.filter((post) => post.locale === locale).map((post) => post.slug));
  const rows = posts.flatMap((post): PostRow<P>[] => {
    if (post.locale === locale) return [{ post, only: null }];
    return own.has(post.slug) ? [] : [{ post, only: post.locale }];
  });
  const order = newestFirst(rows.map((row) => row.post));
  return order.flatMap((post) => rows.filter((row) => row.post === post));
}

/** The same post in the other language, or null when it exists in one language only. */
export function twinPath(posts: readonly PostMeta[], post: PostMeta): string | null {
  const other = posts.find((item) => item.slug === post.slug && item.locale !== post.locale);
  return other ? postPath(other) : null;
}

/** The next older post of this one's language: the end of the page links to it (MP-POST-05). */
export function nextPost<P extends PostMeta>(posts: readonly P[], post: P): P | null {
  const list = ownPosts(posts, post.locale);
  return list[list.indexOf(post) + 1] ?? null;
}

/** The post's day as `YYYY-MM-DD`. */
export const dayOf = (post: Pick<PostMeta, 'date'>): string => isoDay(post.date);
