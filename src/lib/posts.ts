import { getCollection, render, type CollectionEntry } from 'astro:content';
import { locales, type Locale } from '../i18n';
import { ownPosts, type PostMeta } from './post-list';
import { hasPostFiles } from './post-source';
import { rawHtmlProblem, readMinutes } from './post-schema';

export * from './post-list';

/** A built post: what the lists need, and the collection entry the page renders. */
export interface Post extends PostMeta {
  entry: CollectionEntry<'posts'>;
}

const ID = /^(en|uk)\/([a-z0-9]+(-[a-z0-9]+)*)$/;

/** One entry as a post; throws naming the file when it is not `<en|uk>/<lowercase-dashed>.md`. */
function toPost(entry: CollectionEntry<'posts'>): Post {
  const [, folder = '', slug = ''] = ID.exec(entry.id) ?? [];
  const locale = locales.find((code: Locale) => code === folder);
  if (!locale) {
    throw new Error(
      `posts/${entry.id}.md: expected posts/<${locales.join('|')}>/<lowercase-dashed>.md`,
    );
  }
  const html = rawHtmlProblem(entry.body ?? '');
  if (html) throw new Error(`posts/${entry.id}.md ${html}`);
  const { title, lead, date, tags } = entry.data;
  return { locale, slug, title, lead, date, tags, minutes: readMinutes(entry.body ?? ''), entry };
}

let cached: Promise<Post[]> | undefined;

async function loadPosts(): Promise<Post[]> {
  if (!hasPostFiles()) return [];
  const entries = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  return entries.map(toPost);
}

/**
 * Every post the build shows, both languages (MP-POST-09): drafts only under `npm run dev`
 * (`import.meta.env.DEV`), never in a build. Empty while `src/content/posts/` holds no file;
 * every page that exists only with posts asks this first (MP-HOME-16, MP-SHELL-05). A build
 * loads and checks the posts once, as every page asks; `npm run dev` always reads them afresh.
 */
export function getPosts(): Promise<Post[]> {
  if (import.meta.env.DEV) return loadPosts();
  cached ??= loadPosts();
  return cached;
}

/** Whether the build has a post written in `locale`: its RSS feed exists then, and only then. */
export async function hasOwnPosts(locale: Locale): Promise<boolean> {
  return ownPosts(await getPosts(), locale).length > 0;
}

/** Whether the build has a post: the writing section, its pages and its feed exist then. */
export async function hasPosts(): Promise<boolean> {
  return (await getPosts()).length > 0;
}

/** A post's markdown rendered: its body and the `h2`s the contents lists (MP-POST-04, -06). */
export async function renderPost(post: Post) {
  const { Content, headings } = await render(post.entry);
  return { Content, headings: headings.filter((heading) => heading.depth === 2) };
}

/**
 * The addresses of the writing section in `locale` for `getStaticPaths`: the index, then one per
 * post of the language. Nothing without a post (MP-HOME-16): no index, no page, no file.
 */
export async function writingPaths(locale: Locale) {
  const posts = await getPosts();
  if (posts.length === 0) return [];
  return [
    { params: { slug: undefined } },
    ...ownPosts(posts, locale).map((post) => ({ params: { slug: post.slug } })),
  ];
}
