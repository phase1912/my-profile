/**
 * `npm run check:content`: no word from the owner's private stop list in anything this
 * public repository publishes — the built site (`dist/`), the files as committed, every line
 * the branch's commits add, their messages, and in CI the branch name and the pull request's
 * title and body. The list comes from `STOP_WORDS_B64` (the CI secret, one base64 line) or,
 * locally, from the git-ignored `private/stop-words.txt`; without it the check fails. A match
 * is reported as entry number, place and line only: CI logs of this public repository are
 * public, so no entry is ever printed. Needs no npm package (CI runs it without `npm ci`).
 *
 * Options:
 * - (none) the site, the files of HEAD, uncommitted changes on disk, and the commits of
 *   `origin/main..HEAD` (the last commit when there are none);
 * - `--repo --tip <sha> --commits "<revs>"` what a push sends (pre-push): the tip's files
 *   and the given commits, without `dist/` or the disk;
 * - `--message-file <path>` one commit message (commit-msg);
 * - `--staged-documents` only that no document (PDF, office file) is staged (pre-commit; needs
 *   no stop list);
 * - `--files <path…>` only the named files (paths up to the next `--` option, relative to the
 *   working folder), read as text: no `dist/`, no git, no disk scan. The private monorepo's
 *   `check` job runs `node scripts/check-content.ts --files feed.json` from a checkout of this
 *   repository's `main`, with `STOP_WORDS_B64` and its `.nvmrc` Node but no `npm ci`, before its
 *   `push` job publishes the data feed (f6, MP-TASKS-09); a missing or binary file fails.
 * Any document git holds — in the tip, the index or a checked commit — fails too (not with
 * `--files`). Exits 1 on any finding.
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  scanDocuments,
  scanFiles,
  scanHistory,
  scanMessageFile,
  scanSite,
  scanTexts,
  scanTree,
  scanUncommitted,
  type Scan,
} from './lib/content-scan.ts';
import { defaultRevisions, isRepository, refExists } from './lib/repo-text.ts';
import { describeMatch, loadStopList, StopListMissing, type StopEntry } from './lib/stop-list.ts';

const LOCAL_LIST = 'private/stop-words.txt';

/** The value after a command-line option, if given. */
function option(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  return index === -1 ? undefined : argv[index + 1];
}

/** The paths after `--files`, up to the next option; undefined without `--files`. */
function namedFiles(argv: string[]): string[] | undefined {
  const index = argv.indexOf('--files');
  if (index === -1) return undefined;
  const rest = argv.slice(index + 1);
  const end = rest.findIndex((arg) => arg.startsWith('--'));
  return end === -1 ? rest : rest.slice(0, end);
}

/** Reads the list without ever printing it. */
function stopList(): StopEntry[] {
  return loadStopList({
    encoded: process.env['STOP_WORDS_B64'],
    ci: process.env['CI'] === 'true',
    localPath: LOCAL_LIST,
    readLocal: () => (existsSync(LOCAL_LIST) ? readFileSync(LOCAL_LIST, 'utf8') : null),
  });
}

/** Reads the repository part: the tip's files, the commits, and (locally) the disk. */
function scanRepository(scan: Scan, argv: string[]): void {
  const cwd = process.cwd();
  if (!isRepository(cwd)) {
    scan.problems.push('not a git repository: the committed files and history cannot be read');
    return;
  }
  const pushing = argv.includes('--repo');
  const tip = option(argv, '--tip') ?? 'HEAD';
  const given = option(argv, '--commits')?.split(/\s+/).filter(Boolean);
  const revisions = given ?? defaultRevisions(cwd);
  const tipExists = refExists(cwd, tip);
  if (tipExists) scanTree(scan, tip);
  if (!pushing) scanUncommitted(scan);
  if (revisions) scanHistory(scan, revisions);
  scanDocuments(scan, { tip: tipExists ? tip : undefined, staged: !pushing, revisions });
  scanTexts(scan, {
    'branch name': process.env['CHECK_BRANCH'],
    'pull request title': process.env['CHECK_PR_TITLE'],
    'pull request body': process.env['CHECK_PR_BODY'],
  });
}

/** The pre-commit guard: fails when a document is staged. */
function stagedDocuments(): number {
  const scan: Scan = { entries: [], matches: [], problems: [], count: 0 };
  scanDocuments(scan, { staged: true });
  for (const problem of scan.problems) console.error(problem);
  return scan.problems.length > 0 ? 1 : 0;
}

function main(argv: string[]): number {
  if (argv.includes('--staged-documents')) return stagedDocuments();
  const files = namedFiles(argv);
  if (files?.length === 0) {
    console.error('check:content failed: --files needs at least one file');
    return 1;
  }
  let entries: StopEntry[];
  try {
    entries = stopList();
  } catch (error) {
    if (!(error instanceof StopListMissing)) throw error;
    console.error(`check:content failed: ${error.message}`);
    return 1;
  }
  const scan: Scan = { entries, matches: [], problems: [], count: 0 };
  const messageFile = option(argv, '--message-file');
  if (files) {
    scanFiles(scan, files);
  } else if (messageFile) {
    scanMessageFile(scan, messageFile);
  } else {
    if (!argv.includes('--repo')) scanSite(scan);
    scanRepository(scan, argv);
  }
  for (const match of scan.matches) console.error(describeMatch(match));
  for (const problem of scan.problems) console.error(problem);
  if (scan.matches.length > 0 || scan.problems.length > 0) {
    console.error(
      `check:content failed: ${scan.matches.length} stop-list match(es), ${scan.problems.length} problem(s).`,
    );
    return 1;
  }
  console.log(`check:content passed: ${scan.count} public text(s), no stop-list entry found.`);
  return 0;
}

process.exit(main(process.argv.slice(2)));
