/**
 * `npm run feed:pull`: copies the nightly data feed — `feed.json` in the public repository
 * `phase1912/my-profile-data`, branch `main`, which the private monorepo writes every night —
 * to `src/data/feed.json` (git-ignored), where the build reads it through `getFeed()` (f6).
 * `FEED_REPO` / `FEED_REF` name another source, `FEED_FILE` another target. How the source is
 * read: `scripts/lib/feed-source.ts`.
 * - no feed — the repository is missing or not public (anonymously the same), empty, or has
 *   no `feed.json`: prints "no feed yet", removes a stale copy and exits 0, so the build passes
 *   and draws no feed block;
 * - any other failure (no network, a timeout, a file over the size limit): prints
 *   "feed:pull failed: …" and exits 1, so a build never quietly loses its data.
 * The file is written byte for byte; the build checks it, not this script.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { feedSource, PullFailed, pullFeed, type Pulled } from './lib/feed-source.ts';
import { feedFile } from '../src/lib/feed.ts';

function main(): number {
  const cwd = process.cwd();
  const target = feedFile();
  const path = resolve(cwd, target);
  let pulled: Pulled;
  try {
    pulled = pullFeed(feedSource(process.env, cwd));
  } catch (error) {
    if (!(error instanceof PullFailed)) throw error;
    console.error(`feed:pull failed: ${error.message}`);
    return 1;
  }
  if ('missing' in pulled) {
    rmSync(path, { force: true });
    console.log(`no feed yet: ${pulled.missing}; the build draws no feed block`);
    return 0;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, pulled.bytes);
  console.log(`feed pulled into ${target} (${pulled.from}, ${pulled.bytes.length} bytes)`);
  return 0;
}

process.exit(main());
