import { relative, resolve, sep } from 'node:path';
import type { AstroIntegration } from 'astro';
import { feedFile, getFeed } from '../../src/lib/feed.ts';

/** The variables that make a build public: the deploy job's `DEPLOY`, or a `SITE_URL`. */
interface FeedBuildEnv {
  DEPLOY?: string | undefined;
  SITE_URL?: string | undefined;
  FEED_FILE?: string | undefined;
}

/**
 * Why this build must not use its feed, or null: a deploy build (`DEPLOY=true` or a
 * `SITE_URL`) with a `FEED_FILE` under `tests/` — the made-up fixtures — would publish fake
 * counts and test tasks ("no fake data"). A leftover exported `FEED_FILE` then stops the build.
 */
export function fixtureFeedProblem(env: FeedBuildEnv, cwd: string = process.cwd()): string | null {
  const deploy = env.DEPLOY === 'true' || Boolean(env.SITE_URL?.trim());
  const file = env.FEED_FILE?.trim();
  if (!deploy || !file) return null;
  const path = relative(resolve(cwd), resolve(cwd, file));
  const inTests = path === 'tests' || path.startsWith(`tests${sep}`);
  return inTests ? `FEED_FILE=${file} is a test fixture: a deploy build never reads it` : null;
}

/**
 * The build step of the data feed (f6): reads the pulled feed before any page is built, so a
 * feed that breaks the schema fails the build, naming the file and the field, and CI deploys
 * nothing — the last good site stays live. No feed is not a failure: the blocks that need it
 * are not drawn. A deploy build refuses a test fixture (`fixtureFeedProblem`). The home page
 * (f8) and the tasks page (f10) read the same file through `getFeed()`.
 */
export function feedCheck(): AstroIntegration {
  return {
    name: 'data-feed',
    hooks: {
      'astro:build:start': ({ logger }) => {
        const problem = fixtureFeedProblem(process.env);
        if (problem) throw new Error(problem);
        const feed = getFeed();
        logger.info(
          feed === null
            ? `no feed yet (${feedFile()}): the blocks that need it are not drawn`
            : `feed of ${feed.generatedAt}: ${feed.activity.commits} commits, ${feed.tasks.length} tasks`,
        );
      },
    },
  };
}
