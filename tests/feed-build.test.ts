import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { folderWith, removeTempFolders } from './cli';

// Criteria 1 and 3 of docs/mvp/my-profile/plans/f6-data-feed.md end to end: a real
// `astro build` with a valid feed passes and logs it; with a broken one it stops before any
// page is built, so CI's deploy job never runs. Into throwaway folders: dist/ is left alone.

afterAll(removeTempFolders);

const FIXTURE = 'tests/fixtures/feed-valid.json';

/** Builds the site into a throwaway folder with `FEED_FILE` = `feed`. */
function buildWith(feed: string): { status: number | null; output: string; outDir: string } {
  const outDir = join(folderWith({}), 'dist');
  // Astro colours its log when `CI` is set, which would split the logged line the test reads.
  const env: NodeJS.ProcessEnv = { ...process.env, FEED_FILE: feed, NO_COLOR: '1' };
  delete env['FORCE_COLOR'];
  delete env['DEPLOY'];
  delete env['SITE_URL'];
  const run = spawnSync('npx', ['astro', 'build', '--outDir', outDir], { env, encoding: 'utf8' });
  return { status: run.status, output: `${run.stdout}${run.stderr}`, outDir };
}

describe('the build reads the data feed', () => {
  it('criterion 1 · MP-HOME-12, MP-HOME-13, MP-HOME-14 a valid feed passes the build, which logs it', () => {
    const run = buildWith(resolve(FIXTURE));
    expect(run.output).toContain('[data-feed] feed of 2026-12-24T03:47:12Z: 25 commits, 3 tasks');
    expect(run.status).toBe(0);
    expect(existsSync(join(run.outDir, 'index.html')), 'the pages were built').toBe(true);
    // f8: the home page is the feed's first reader (its own criteria are in home.test.ts).
    const home = readFileSync(join(run.outDir, 'index.html'), 'utf8');
    expect(home).toContain('data-testid="home-activity"');
    expect(home).toMatch(/data-testid="count-commits">25</);
    expect(home.match(/data-testid="task"/g)).toHaveLength(3);
  }, 300_000);

  it('criterion 3 · MP-HOME-13, MP-TASKS-06 a broken feed fails the build, naming the file and the field', () => {
    const feed = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { tasks: { app: string }[] };
    if (feed.tasks[0]) feed.tasks[0].app = 'secret-app';
    const root = folderWith({ 'feed.json': JSON.stringify(feed, null, 2) });
    const run = buildWith(join(root, 'feed.json'));
    expect(run.status).not.toBe(0);
    expect(run.output).toContain('feed.json is invalid');
    expect(run.output).toMatch(/tasks\.0\.app: /);
    expect(existsSync(join(run.outDir, 'index.html')), 'no page was built').toBe(false);
  }, 180_000);
});
