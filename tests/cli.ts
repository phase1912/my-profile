import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

/** What a command printed and how it ended. */
export interface Run {
  status: number | null;
  output: string;
}

/**
 * A made-up stop list for the tests (not the owner's): entries on lines 2, 4, 5, 6, 7 and 8.
 * Line 7 is a literal `#hashtag`; line 8 has a typographic apostrophe.
 */
export const LIST = '# test list\nZebracorp\n\nqux\nblue  heron\nКіт\n\\#hashtag\nO’Brien\n';

/** Runs one of the repository's scripts with `cwd` as its working folder. */
export function runScript(
  script: string,
  cwd: string,
  env: Record<string, string> = {},
  args: string[] = [],
): Run {
  const clean = { ...process.env };
  delete clean['STOP_WORDS_B64'];
  delete clean['CI'];
  const result = spawnSync(process.execPath, [resolve(script), ...args], {
    cwd,
    env: { ...clean, ...env },
    encoding: 'utf8',
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

const created: string[] = [];

/** Removes every throwaway folder this test file made; call it in `afterAll`. */
export function removeTempFolders(): void {
  for (const root of created.splice(0)) rmSync(root, { recursive: true, force: true });
}

/** A throwaway folder with the given files (paths relative to it). */
export function folderWith(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'my-profile-test-'));
  created.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** Runs git in a test folder with a fixed identity, so tests never use the machine's. */
export function gitIn(root: string, args: string[]): string {
  return execFileSync(
    'git',
    [
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

/**
 * A throwaway git repository: `committed` files in one commit with `message`, then `extra`
 * files written but not committed (a built `dist/` and its PDF text are ignored, as in the
 * real repository).
 */
export function repositoryWith(
  committed: Record<string, string>,
  message = 'Initial commit',
  extra: Record<string, string> = {},
): string {
  const root = folderWith({ '.gitignore': 'dist/\ndist-pdf-text/\nprivate/\n', ...committed });
  gitIn(root, ['init', '-q', '-b', 'work']);
  gitIn(root, ['add', '-A']);
  gitIn(root, ['commit', '-q', '-m', message]);
  for (const [path, text] of Object.entries(extra)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
