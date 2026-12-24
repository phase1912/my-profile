import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseFeed, type Feed } from '../src/lib/feed';

/**
 * The extra builds the home page's feed tests open (plan f8, criteria 6–8, 10, 11), whatever
 * `src/data/feed.json` holds locally (CI has none yet): with the home fixture, with no feed, and
 * with made-up feeds of 40 and 60 weeks. Playwright's global setup builds them once per run into
 * a fresh temporary folder (`HOME_SITES_DIR`, inherited by the workers) and its teardown deletes
 * it, so two runs at once never share or delete each other's builds.
 */
export const HOME_SITES_DIR = 'HOME_SITES_DIR';

/** The fixture: the board's own day counts and made-up tasks (test data, never deployed). */
export const HOME_FIXTURE = 'tests/fixtures/feed-home.json';

/** The test posts (f11): made-up, in both languages, never deployed; the real folder is empty. */
export const POSTS_FIXTURE = 'tests/fixtures/posts';

/**
 * The builds, by name: the fixture, none, 40 and 60 weeks, and `posts` — the fixture feed plus
 * the test posts (`POSTS_FIXTURE`), the one build that has a writing section.
 */
export const SITES = ['feed', 'none', 'weeks40', 'weeks60', 'posts'] as const;
export type SiteName = (typeof SITES)[number];

/** The folder of one build of this run; fails outside a run that set the folder up. */
export function homeSite(name: SiteName): string {
  const root = process.env[HOME_SITES_DIR];
  if (!root) throw new Error(`${HOME_SITES_DIR} is not set: run the tests through Playwright`);
  return join(root, name);
}

/** The home fixture, parsed. */
export function homeFixture(): Feed {
  return parseFeed(JSON.parse(readFileSync(HOME_FIXTURE, 'utf8')), HOME_FIXTURE);
}

const DAY_MS = 86_400_000;
const PATTERN = [0, 3, 12, 30, 60];

/**
 * A made-up feed of `weeks` weeks from the fixture's `since`, with a commit count in every step
 * day after day, and the fixture's tasks and pull requests: test data for the heatmap's widths.
 */
export function longFeed(weeks: number, base: Feed = homeFixture()): Feed {
  const start = Date.parse(`${base.since}T00:00:00Z`);
  const days: Record<string, number> = {};
  for (let index = 0; index < (weeks - 1) * 7 + 1; index += 1) {
    const commits = PATTERN[index % PATTERN.length] ?? 0;
    if (commits > 0) days[new Date(start + index * DAY_MS).toISOString().slice(0, 10)] = commits;
  }
  const last = new Date(start + (weeks - 1) * 7 * DAY_MS).toISOString().slice(0, 10);
  const commits = Object.values(days).reduce((sum, count) => sum + count, 0);
  const activity = { ...base.activity, days, commits, activeDays: Object.keys(days).length };
  return parseFeed({ ...base, generatedAt: `${last}T10:00:00Z`, activity }, `${weeks} weeks`);
}

/**
 * Builds the site into `outDir` with `FEED_FILE` = `feed`, printing no PDF (no Chromium needed;
 * the print templates stay in the copy, which only these tests open), as a local build (no
 * `SITE_URL`), with `POSTS_DIR` = `posts` when given. A build that hangs is stopped after four
 * minutes.
 */
function buildSite(outDir: string, feed: string, posts?: string): void {
  const env: NodeJS.ProcessEnv = { ...process.env, FEED_FILE: feed, CV_PDF_TEMPLATES_ONLY: 'true' };
  // Every build but `posts` has none: a `POSTS_DIR` left in the shell must not leak into them.
  delete env['POSTS_DIR'];
  if (posts) env['POSTS_DIR'] = posts;
  delete env['SITE_URL'];
  delete env['DEPLOY'];
  // A plain log, so a failure reads cleanly.
  delete env['FORCE_COLOR'];
  env['NO_COLOR'] = '1';
  const run = spawnSync(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', outDir],
    { env, encoding: 'utf8', timeout: 240_000, killSignal: 'SIGKILL' },
  );
  if (run.status !== 0) {
    const why = run.error ? String(run.error) : `${run.stdout}${run.stderr}`;
    throw new Error(`the home test build into ${outDir} failed:\n${why}`);
  }
}

/** Writes the feeds into `root` and builds every site there, one after the other. */
export function buildHomeSites(root: string): void {
  const feeds: Record<SiteName, string> = {
    feed: resolve(HOME_FIXTURE),
    none: join(root, 'no-such-feed.json'),
    weeks40: join(root, 'feed-40.json'),
    weeks60: join(root, 'feed-60.json'),
    posts: resolve(HOME_FIXTURE),
  };
  writeFileSync(feeds.weeks40, JSON.stringify(longFeed(40)));
  writeFileSync(feeds.weeks60, JSON.stringify(longFeed(60)));
  for (const name of SITES) {
    buildSite(join(root, name), feeds[name], name === 'posts' ? POSTS_FIXTURE : undefined);
  }
}
