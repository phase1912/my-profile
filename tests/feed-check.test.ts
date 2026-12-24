import { describe, expect, it } from 'vitest';
import { fixtureFeedProblem } from '../scripts/lib/feed-check';

// A deploy build never publishes a test fixture as the feed (f8 review): the build step refuses
// a FEED_FILE under tests/ once DEPLOY=true or a SITE_URL makes the build public.

const ROOT = '/repo';

describe('fixtureFeedProblem', () => {
  it('refuses a fixture under tests/ in a deploy build', () => {
    for (const env of [
      { DEPLOY: 'true', FEED_FILE: 'tests/fixtures/feed-home.json' },
      {
        SITE_URL: 'https://bohdan-razhyk.pages.dev',
        FEED_FILE: '/repo/tests/fixtures/feed-valid.json',
      },
      { DEPLOY: 'true', FEED_FILE: './tests/../tests/x.json' },
    ]) {
      expect(fixtureFeedProblem(env, ROOT), env.FEED_FILE).toMatch(/is a test fixture/);
    }
  });

  it('lets a local build use a fixture, and a deploy build its own feed', () => {
    expect(fixtureFeedProblem({ FEED_FILE: 'tests/fixtures/feed-home.json' }, ROOT)).toBeNull();
    expect(
      fixtureFeedProblem({ DEPLOY: 'false', SITE_URL: ' ', FEED_FILE: 'tests/x.json' }, ROOT),
    ).toBeNull();
    expect(fixtureFeedProblem({ DEPLOY: 'true' }, ROOT)).toBeNull();
    expect(
      fixtureFeedProblem({ DEPLOY: 'true', FEED_FILE: 'src/data/feed.json' }, ROOT),
    ).toBeNull();
    expect(
      fixtureFeedProblem({ DEPLOY: 'true', FEED_FILE: 'contests/feed.json' }, ROOT),
    ).toBeNull();
  });
});
