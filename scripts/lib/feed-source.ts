import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * Where the data feed comes from and how `npm run feed:pull` reads it (f6): `feed.json` at the
 * root of the public repository `phase1912/my-profile-data`, branch `main`, written nightly by
 * the private monorepo. The read is anonymous — no credential helper, no askpass program, no
 * prompt, and none of the user's global or system git config — and fetches that one commit at
 * depth 1 into a throwaway repository, so the checkout it runs in gains nothing.
 */

export const DEFAULT_FEED_REPO = 'https://github.com/phase1912/my-profile-data.git';
export const DEFAULT_FEED_REF = 'main';
const FILE = 'feed.json';
/**
 * The largest `feed.json` read: above any valid feed (300 tasks of the longest texts, written
 * with `\u` escapes, come to under 2.8 MB), so only a broken producer reaches it.
 */
export const MAX_FEED_BYTES = 4 * 1024 * 1024;
/** `git ls-remote --exit-code` ends with 2 when the repository has no such ref. */
const NO_SUCH_REF = 2;
/**
 * What git prints when a repository is not there for an anonymous reader: GitHub's login
 * request (missing or private, over https), its "Repository not found" (ssh, or with a
 * login), and a local path that is no repository.
 */
const NOT_FOUND =
  /could not read Username|terminal prompts disabled|repository not found|repository '[^']*' not found|does not appear to be a git repository/i;

/** A reason the pull cannot tell whether a feed exists, or cannot read the one there is. */
export class PullFailed extends Error {}

/**
 * Whether git's error output means the repository is missing (or private, which anonymously
 * looks the same): then there is no feed yet. Any other failure — no network, DNS, TLS, a
 * server error, a timeout — is not this, and fails the pull.
 */
export function isNotFound(stderr: string): boolean {
  return NOT_FOUND.test(stderr);
}

/** Runs git anonymously and without the user's config; `maxBuffer` bounds what it prints. */
function git(args: string[], cwd: string, maxBuffer = 1024 * 1024): Buffer {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_GLOBAL: devNull,
    GIT_CONFIG_NOSYSTEM: '1',
  };
  delete env['GIT_ASKPASS'];
  delete env['SSH_ASKPASS'];
  return execFileSync('git', ['-c', 'credential.helper=', '-c', 'core.askPass=', ...args], {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 120_000,
    maxBuffer,
    env,
  });
}

/** What git printed on stderr when it failed. */
const gitError = (error: unknown): string =>
  (error as { stderr?: Buffer | string }).stderr?.toString() ?? String(error);

const firstLine = (text: string): string =>
  text.split('\n').find((line) => line.trim() !== '') ?? text;

/** The repository and branch to read. */
export interface FeedSource {
  repo: string;
  ref: string;
}

/**
 * The source from `FEED_REPO` and `FEED_REF` (tests, a trial), else the data repository's
 * `main`; a relative local path is made absolute against `cwd`.
 */
export function feedSource(env: NodeJS.ProcessEnv, cwd: string): FeedSource {
  const given = env['FEED_REPO']?.trim() || DEFAULT_FEED_REPO;
  const local = resolve(cwd, given);
  return {
    repo: existsSync(local) ? local : given,
    ref: env['FEED_REF']?.trim() || DEFAULT_FEED_REF,
  };
}

/** The feed's bytes and where they came from, or the reason there is no feed. */
export type Pulled = { bytes: Buffer; from: string } | { missing: string };

/** Null when the branch exists; the reason when there is no feed; throws PullFailed otherwise. */
function missingBranch({ repo, ref }: FeedSource, scratch: string): string | null {
  try {
    git(['ls-remote', '--exit-code', repo, `refs/heads/${ref}`], scratch);
    return null;
  } catch (error) {
    if ((error as { status?: number }).status === NO_SUCH_REF) {
      return `${repo} has no ${ref} branch (an empty repository)`;
    }
    const stderr = gitError(error);
    if (isNotFound(stderr)) return `${repo} does not exist or is not public`;
    throw new PullFailed(`could not read ${repo}: ${firstLine(stderr)}`);
  }
}

/** Reads `feed.json` from the fetched commit; the reason when it has none. */
function readFile(scratch: string): Buffer | string {
  try {
    git(['cat-file', '-e', `FETCH_HEAD:${FILE}`], scratch);
  } catch {
    return `no ${FILE}`;
  }
  const size = Number(git(['cat-file', '-s', `FETCH_HEAD:${FILE}`], scratch).toString('utf8'));
  if (size > MAX_FEED_BYTES) {
    throw new PullFailed(`${FILE} is ${size} bytes, over the limit of ${MAX_FEED_BYTES}`);
  }
  return git(['cat-file', 'blob', `FETCH_HEAD:${FILE}`], scratch, MAX_FEED_BYTES + 1);
}

/**
 * Fetches the source's branch tip (depth 1) into a throwaway repository and reads the feed.
 * Missing, empty or without `feed.json` → `{ missing }`; any other failure, or a file over
 * MAX_FEED_BYTES, throws PullFailed. The file is returned byte for byte, unchecked.
 */
export function pullFeed(source: FeedSource): Pulled {
  const scratch = mkdtempSync(join(tmpdir(), 'feed-pull-'));
  try {
    git(['init', '--bare', '-q'], scratch);
    const missing = missingBranch(source, scratch);
    if (missing !== null) return { missing };
    const { repo, ref } = source;
    try {
      git(['fetch', '--depth=1', '--no-tags', '-q', repo, `refs/heads/${ref}`], scratch);
    } catch (error) {
      throw new PullFailed(`could not fetch ${repo} ${ref}: ${firstLine(gitError(error))}`);
    }
    const file = readFile(scratch);
    if (typeof file === 'string') return { missing: `${repo} ${ref} has ${file}` };
    const commit = git(['rev-parse', '--short', 'FETCH_HEAD'], scratch).toString('utf8').trim();
    return { bytes: file, from: `${repo} ${ref} at ${commit}` };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
