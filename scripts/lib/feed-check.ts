import type { AstroIntegration } from 'astro';
import { feedFile, getFeed } from '../../src/lib/feed.ts';

/**
 * The build step of the data feed (f6): reads the pulled feed before any page is built, so a
 * feed that breaks the schema fails the build, naming the file and the field, and CI deploys
 * nothing — the last good site stays live. No feed is not a failure: the blocks that need it
 * are not drawn. The pages (f7, f10) read the same file through `getFeed()`.
 */
export function feedCheck(): AstroIntegration {
  return {
    name: 'data-feed',
    hooks: {
      'astro:build:start': ({ logger }) => {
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
