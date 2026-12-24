import { existsSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

/** Where the posts are: `<language>/<slug>.md` under this folder (none until the first post). */
export const DEFAULT_POSTS_DIR = 'src/content/posts';

/** The variables that decide where the posts come from, and whether the build is public. */
export interface PostsEnv {
  POSTS_DIR?: string | undefined;
  DEPLOY?: string | undefined;
  SITE_URL?: string | undefined;
}

/** The folder this build reads its posts from: `POSTS_DIR`, else the repository's own. */
export function postsDir(env: PostsEnv = process.env): string {
  return env.POSTS_DIR?.trim() || DEFAULT_POSTS_DIR;
}

/**
 * Why this build must not read its posts folder, or null: a deploy build (`DEPLOY=true` or a
 * `SITE_URL`) pointed by `POSTS_DIR` at `tests/` — the made-up test posts — would publish fake
 * posts ("no fake data"). A leftover exported `POSTS_DIR` then stops the build.
 */
export function testPostsProblem(env: PostsEnv, cwd: string = process.cwd()): string | null {
  const deploy = env.DEPLOY === 'true' || Boolean(env.SITE_URL?.trim());
  const dir = env.POSTS_DIR?.trim();
  if (!deploy || !dir) return null;
  const path = relative(resolve(cwd), resolve(cwd, dir));
  const inTests = path === 'tests' || path.startsWith(`tests${sep}`);
  return inTests ? `POSTS_DIR=${dir} holds test posts: a deploy build never reads them` : null;
}

/**
 * The first thing in the posts folder that is not a post, as a message naming it, or null:
 * anything but `<en|uk>/<slug>.md` (a `.mdx` file, a folder other than `en` and `uk`, a folder
 * inside one) would otherwise be ignored silently, and a post the owner thinks is published
 * would not be. Dot files (`.DS_Store`, `.gitkeep`) are left alone.
 */
export function postsLayoutProblem(base: string): string | null {
  const visible = (name: string): boolean => !name.startsWith('.');
  for (const top of readdirSync(base, { withFileTypes: true }).filter((e) => visible(e.name))) {
    if (!top.isDirectory() || !['en', 'uk'].includes(top.name)) {
      return `${join(base, top.name)} is not a language folder: posts live in <en|uk>/<slug>.md`;
    }
    for (const entry of readdirSync(join(base, top.name), { withFileTypes: true })) {
      if (visible(entry.name) && (!entry.isFile() || !entry.name.endsWith('.md'))) {
        return `${join(base, top.name, entry.name)} is not a post: posts are <en|uk>/<slug>.md files`;
      }
    }
  }
  return null;
}

/**
 * Whether any language folder of `base` holds a markdown file; throws when something in it is
 * not a post (`postsLayoutProblem`). The collection's loader and `getPosts` both ask first:
 * Astro's own loader and `getCollection` print a warning for a folder with no file, and the
 * real site has none yet (a build prints no warning).
 */
export function hasPostFiles(base: string = postsDir()): boolean {
  if (!existsSync(base)) return false;
  const problem = postsLayoutProblem(base);
  if (problem) throw new Error(problem);
  return readdirSync(base, { withFileTypes: true }).some(
    (folder) =>
      folder.isDirectory() &&
      readdirSync(join(base, folder.name)).some((name) => name.endsWith('.md')),
  );
}
