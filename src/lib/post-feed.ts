import { wordsFor, type Locale } from '../i18n';
import { getPosts, hasOwnPosts, ownPosts, postPath, rssPath, writingPath } from './posts';
import { rssFeed } from './rss';

/**
 * The RSS 2.0 document of one language's posts (MP-POST-08), newest first, each item with the
 * title, address, day and lead. Addresses are absolute from the site's public address; a local
 * build, which has none, uses `http://localhost` so the document stays valid.
 */
export async function feedFor(locale: Locale, site: URL | undefined): Promise<string> {
  const base = site ?? new URL('http://localhost');
  const t = wordsFor(locale).writing;
  const posts = ownPosts(await getPosts(), locale);
  return rssFeed({
    title: t.feedTitle,
    description: t.description,
    link: new URL(writingPath(locale), base).href,
    self: new URL(rssPath(locale), base).href,
    language: locale,
    items: posts.map((post) => ({
      title: post.title,
      link: new URL(postPath(post), base).href,
      date: post.date,
      lead: post.lead,
    })),
  });
}

/**
 * `getStaticPaths` of a language's feed endpoint: its one file when the language has a post of
 * its own, none otherwise (a language with only the other one's posts has no feed to offer).
 */
export function feedPaths(locale: Locale) {
  return async () => ((await hasOwnPosts(locale)) ? [{ params: { rss: 'rss' } }] : []);
}
