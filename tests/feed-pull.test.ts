import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { MAX_FEED_BYTES } from '../scripts/lib/feed-source';
import { getFeed } from '../src/lib/feed';
import { folderWith, gitIn, removeTempFolders, repositoryWith, runScript } from './cli';

// `npm run feed:pull` (criteria 1 and 2 of docs/mvp/my-profile/plans/f6-data-feed.md) against
// throwaway repositories standing in for the public data repository (`FEED_REPO`): with the
// feed, without it, empty, missing. Nothing here reaches the network.

afterAll(removeTempFolders);

const SCRIPT = 'scripts/feed-pull.ts';
const FEED = readFileSync('tests/fixtures/feed-valid.json', 'utf8');
const PULLED = 'src/data/feed.json';

/** A data repository whose branch `branch` holds `files` at its root. */
function dataRepository(files: Record<string, string>, branch = 'main'): string {
  const root = folderWith(files);
  gitIn(root, ['init', '-q', '-b', branch]);
  gitIn(root, ['add', '-A']);
  gitIn(root, ['commit', '-q', '-m', 'Feed']);
  return root;
}

/** A site checkout to run the pull in, with `extra` files on disk. */
const checkout = (extra: Record<string, string> = {}) =>
  repositoryWith({ 'README.md': 'The site.\n' }, 'Initial commit', extra);

/** Empty `FEED_*` values mean the defaults, whatever the shell running the tests has set. */
const DEFAULTS = { FEED_FILE: '', FEED_REPO: '', FEED_REF: '' };
const pull = (root: string, env: Record<string, string>) =>
  runScript(SCRIPT, root, { ...DEFAULTS, ...env });

/** Every proxy variable pointed at a closed port: an https read fails at once, offline. */
const NO_NETWORK = {
  https_proxy: 'http://127.0.0.1:1',
  HTTPS_PROXY: 'http://127.0.0.1:1',
  no_proxy: '',
  NO_PROXY: '',
};

describe('npm run feed:pull', () => {
  it('criterion 1 · MP-HOME-12 writes the data repository’s feed.json unchanged, and touches nothing else', () => {
    const root = checkout();
    const refsBefore = gitIn(root, ['for-each-ref']);
    const run = pull(root, { FEED_REPO: dataRepository({ 'feed.json': FEED }) });
    expect(run.output).toContain(`feed pulled into ${PULLED}`);
    expect(run.status).toBe(0);
    expect(readFileSync(join(root, PULLED), 'utf8')).toBe(FEED);
    expect(getFeed(join(root, PULLED))).toStrictEqual(JSON.parse(FEED));
    expect(gitIn(root, ['for-each-ref']), 'no new branch or tag').toBe(refsBefore);
    expect(gitIn(root, ['rev-parse', '--is-shallow-repository']).trim()).toBe('false');
  });

  it('criterion 2 · MP-HOME-12 says "no feed yet" when the data repository does not exist, and drops a stale copy', () => {
    const root = checkout({ [PULLED]: FEED });
    const run = pull(root, { FEED_REPO: join(folderWith({}), 'my-profile-data') });
    expect(run.output).toContain('no feed yet');
    expect(run.status).toBe(0);
    expect(existsSync(join(root, PULLED))).toBe(false);
    expect(getFeed(join(root, PULLED))).toBeNull();
  });

  it('criterion 2 · MP-HOME-12 says "no feed yet" for an empty data repository (no main branch)', () => {
    const empty = folderWith({});
    gitIn(empty, ['init', '-q', '--bare', '-b', 'main']);
    const run = pull(checkout(), { FEED_REPO: empty });
    expect(run.output).toContain('no feed yet');
    expect(run.status).toBe(0);
  });

  it('criterion 2 · MP-HOME-12 says "no feed yet" when the data repository has no feed.json', () => {
    const root = checkout();
    const run = pull(root, { FEED_REPO: dataRepository({ 'README.md': 'Empty so far.\n' }) });
    expect(run.output).toContain('no feed yet');
    expect(run.status).toBe(0);
    expect(existsSync(join(root, PULLED))).toBe(false);
  });

  it('reads the branch FEED_REF names and writes where FEED_FILE says, from any folder', () => {
    const repo = dataRepository({ 'feed.json': FEED }, 'nightly');
    const env = { FEED_REPO: repo, FEED_REF: 'nightly', FEED_FILE: 'elsewhere/feed.json' };
    const root = folderWith({});
    expect(pull(root, env).status).toBe(0);
    expect(readFileSync(join(root, 'elsewhere/feed.json'), 'utf8')).toBe(FEED);
  });

  it('fails, rather than building without data, when the data repository cannot be reached', () => {
    // A user's git config that rewrites GitHub to a missing folder must not turn this into
    // "no feed yet": the pull reads with no global or system config.
    const config = folderWith({
      gitconfig: '[url "/no-such-folder/"]\n\tinsteadOf = https://github.com/\n',
    });
    const run = pull(checkout(), { ...NO_NETWORK, GIT_CONFIG_GLOBAL: join(config, 'gitconfig') });
    expect(run.status).toBe(1);
    expect(run.output).toContain('feed:pull failed');
    expect(run.output, 'the default source').toContain(
      'https://github.com/phase1912/my-profile-data.git',
    );
  });

  it('fails with its own message on a feed.json over the size limit', () => {
    const repo = dataRepository({ 'feed.json': 'x'.repeat(MAX_FEED_BYTES + 1) });
    const run = pull(checkout(), { FEED_REPO: repo });
    expect(run.status).toBe(1);
    expect(run.output).toContain(`feed:pull failed: feed.json is ${MAX_FEED_BYTES + 1} bytes`);
    expect(run.output).not.toContain('    at ');
  });
});
