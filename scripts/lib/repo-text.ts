import { execFileSync } from 'node:child_process';

/**
 * The public text of the repository as git holds it, for the stop-list check: the files of a
 * commit's tree, the lines each commit adds, the commit messages, and (for a local run) what
 * is changed on disk but not committed yet. A public repository publishes its whole history,
 * so what counts is what was committed and pushed, not what the disk shows now.
 */

/** Raster images, fonts and archives: nothing in them to read as text. */
export const BINARY = /\.(png|jpe?g|webp|avif|gif|ico|pdf|woff2?|ttf|otf|zip|gz)$/i;

/** Runs git in `cwd` and returns what it prints (large outputs allowed). */
export const git = (args: string[], cwd: string, input?: string): Buffer =>
  execFileSync('git', args, {
    cwd,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
    ...(input === undefined ? {} : { input }),
  });

/** `git` as UTF-8 text. */
export const gitText = (args: string[], cwd: string): string => git(args, cwd).toString('utf8');

/** Whether `ref` names an existing object (a commit, a branch). */
export function refExists(cwd: string, ref: string): boolean {
  try {
    git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], cwd);
    return true;
  } catch {
    return false;
  }
}

/** Whether `cwd` is inside a git work tree. */
export function isRepository(cwd: string): boolean {
  try {
    return gitText(['rev-parse', '--is-inside-work-tree'], cwd).trim() === 'true';
  } catch {
    return false;
  }
}

/** True when a file's bytes look binary (a NUL byte in its first 8 KB). */
export function looksBinary(bytes: Buffer): boolean {
  return bytes.subarray(0, 8192).includes(0);
}

/**
 * The commits a run checks, as git log arguments: the branch's commits that `origin/main`
 * lacks; the last commit when there are none (a push to `main`, so a squash-merge message is
 * read too); every commit when there is no `origin/main`; none before the first commit.
 */
export function defaultRevisions(cwd: string): string[] | null {
  if (!refExists(cwd, 'HEAD')) return null;
  if (!refExists(cwd, 'refs/remotes/origin/main')) return ['HEAD'];
  const ahead = Number(gitText(['rev-list', '--count', 'origin/main..HEAD'], cwd).trim());
  return ahead > 0 ? ['origin/main..HEAD'] : ['-1', 'HEAD'];
}

/** One file as committed: its path and bytes. */
export interface CommittedFile {
  path: string;
  bytes: Buffer;
}

/** Every text-kind file in the tree of `tip`, read from git's objects, not from the disk. */
export function treeFiles(cwd: string, tip: string): CommittedFile[] {
  const blobs = gitText(['ls-tree', '-r', '-z', tip], cwd)
    .split('\0')
    .flatMap((record) => {
      const match = /^\d+ blob ([0-9a-f]+)\t(.+)$/s.exec(record);
      return match?.[1] && match[2] && !BINARY.test(match[2])
        ? [{ sha: match[1], path: match[2] }]
        : [];
    });
  if (blobs.length === 0) return [];
  const out = git(['cat-file', '--batch'], cwd, `${blobs.map((b) => b.sha).join('\n')}\n`);
  const files: CommittedFile[] = [];
  let offset = 0;
  for (const blob of blobs) {
    const headerEnd = out.indexOf(0x0a, offset);
    const size = Number(out.subarray(offset, headerEnd).toString('utf8').split(' ')[2]);
    files.push({ path: blob.path, bytes: out.subarray(headerEnd + 1, headerEnd + 1 + size) });
    offset = headerEnd + 1 + size + 1;
  }
  return files;
}

/** Files changed on disk or new (not ignored) and not committed: what a local run also reads. */
export function uncommittedFiles(cwd: string): string[] {
  return gitText(['ls-files', '-z', '--modified', '--others', '--exclude-standard'], cwd)
    .split('\0')
    .filter((path, index, all) => path !== '' && !BINARY.test(path) && all.indexOf(path) === index);
}

/** One line a commit adds: the commit, the file, the line's number in it and its text. */
export interface AddedLine {
  commit: string;
  path: string;
  line: number;
  text: string;
}

/**
 * Every line the commits in `revisions` add, from `git log -p -U0`: a word added in one
 * commit and removed in the next is still in the public history. Binary files, removed lines
 * and merge commits' combined diffs are left out.
 */
export function addedLines(cwd: string, revisions: string[]): AddedLine[] {
  const log = gitText(
    [
      'log',
      '-p',
      '-U0',
      '--no-color',
      '--no-ext-diff',
      '--no-textconv',
      '--format=%x1e%h',
      ...revisions,
    ],
    cwd,
  );
  const lines: AddedLine[] = [];
  let commit = '';
  let path: string | null = null;
  let header = false;
  let next = 0;
  for (const row of log.split('\n')) {
    if (row.startsWith('\x1e')) [commit, path, header] = [row.slice(1).trim(), null, false];
    else if (row.startsWith('diff --git ')) [path, header] = [null, true];
    else if (header && row.startsWith('+++ ')) path = row === '+++ /dev/null' ? null : row.slice(6);
    else if (row.startsWith('@@ ')) {
      header = false;
      next = Number(/\+(\d+)/.exec(row)?.[1] ?? 0);
    } else if (!header && path !== null && row.startsWith('+') && !BINARY.test(path)) {
      lines.push({ commit, path, line: next, text: row.slice(1) });
      next += 1;
    }
  }
  return lines;
}

/** One commit's message and its short id. */
export interface CommitMessage {
  id: string;
  message: string;
}

/** The messages of the commits in `revisions` (git log arguments). */
export function commitMessages(cwd: string, revisions: string[]): CommitMessage[] {
  return gitText(['log', '--format=%h%x1f%B%x1e', ...revisions], cwd)
    .split('\x1e')
    .map((record) => record.replace(/^\n/, ''))
    .filter((record) => record.includes('\x1f'))
    .map((record) => {
      const [id = '', message = ''] = record.split('\x1f');
      return { id, message };
    });
}
