import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';
import { folderWith, gitIn, LIST, removeTempFolders } from './cli';

afterAll(removeTempFolders);

// The local guards of the stop-list rule (f2 review): the commit-msg, pre-commit and pre-push
// hooks in .githooks, run by git itself in a throwaway clone with the made-up test list.

/** A repository with the check, the hooks turned on and a bare "origin" to push to. */
function clone(): {
  root: string;
  git: (args: string[]) => { status: number | null; output: string };
} {
  const origin = folderWith({});
  gitIn(origin, ['init', '-q', '--bare', '-b', 'work']);
  const root = folderWith({
    '.gitignore': 'private/\n',
    'README.md': 'clean\n',
    'private/stop-words.txt': LIST,
  });
  for (const path of ['scripts', '.githooks']) cpSync(path, join(root, path), { recursive: true });
  gitIn(root, ['init', '-q', '-b', 'work']);
  gitIn(root, ['config', 'core.hooksPath', '.githooks']);
  gitIn(root, ['remote', 'add', 'origin', origin]);
  const git = (args: string[]) => {
    const env = { ...process.env };
    delete env['CI'];
    delete env['STOP_WORDS_B64'];
    const run = spawnSync(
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
      { cwd: root, encoding: 'utf8', env },
    );
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  };
  // The first commit already runs the hooks, so it too must see the test list, not CI's secret.
  git(['add', '-A']);
  const first = git(['commit', '-q', '-m', 'Initial commit']);
  if (first.status !== 0) throw new Error(`the first commit failed: ${first.output}`);
  return { root, git };
}

describe('git hooks: documents', () => {
  it('pre-commit refuses a staged PDF, and pre-push one that was committed anyway (MP-PDF-05)', () => {
    const { root, git } = clone();
    writeFileSync(join(root, 'cv-bohdan-razhyk-en.pdf'), '%PDF-1.4 a private copy');
    git(['add', 'cv-bohdan-razhyk-en.pdf']);
    const refused = git(['commit', '-m', 'Add the CV']);
    expect(refused.status).not.toBe(0);
    expect(refused.output).toContain('staged cv-bohdan-razhyk-en.pdf: a document');
    expect(git(['commit', '-q', '--no-verify', '-m', 'Add the CV']).status).toBe(0);
    const push = git(['push', '-q', 'origin', 'work']);
    expect(push.status).not.toBe(0);
    expect(push.output).toMatch(/cv-bohdan-razhyk-en\.pdf: a document/);
  }, 30_000);
});

describe('git hooks', () => {
  it('commit-msg refuses a message with a listed word and prints its number only', () => {
    const { root, git } = clone();
    writeFileSync(join(root, 'README.md'), 'changed\n');
    const refused = git(['commit', '-am', 'Work for Zebracorp']);
    expect(refused.status).not.toBe(0);
    expect(refused.output).toContain('stop-list entry #2 found in the commit message:1');
    expect(refused.output.toLowerCase()).not.toContain('zebracorp');
    expect(git(['commit', '-am', 'Change the readme']).status).toBe(0);
  }, 30_000);

  it('pre-push refuses a tracked file with a listed word and lets a clean push through', () => {
    const { root, git } = clone();
    expect(git(['push', '-q', 'origin', 'work']).status).toBe(0);
    writeFileSync(join(root, 'notes.md'), 'one\ntwo qux\n');
    git(['add', 'notes.md']);
    expect(git(['commit', '-m', 'Add notes']).status).toBe(0);
    const refused = git(['push', '-q', 'origin', 'work']);
    expect(refused.status).not.toBe(0);
    expect(refused.output).toContain('stop-list entry #4 found in notes.md:2');
  }, 30_000);

  it('pre-push (A) refuses a word committed and then fixed only on disk', () => {
    const { root, git } = clone();
    expect(git(['push', '-q', 'origin', 'work']).status).toBe(0);
    writeFileSync(join(root, 'notes.md'), 'one\ntwo qux\n');
    git(['add', 'notes.md']);
    git(['commit', '-q', '-m', 'Add notes']);
    writeFileSync(join(root, 'notes.md'), 'one\ntwo\n');
    const refused = git(['push', '-q', 'origin', 'work']);
    expect(refused.status).not.toBe(0);
    expect(refused.output).toContain('stop-list entry #4 found in notes.md:2');
    expect(refused.output).not.toContain('qux');
  }, 30_000);

  it('pre-push (B) refuses a word added in one commit and removed in the next', () => {
    const { root, git } = clone();
    expect(git(['push', '-q', 'origin', 'work']).status).toBe(0);
    writeFileSync(join(root, 'notes.md'), 'one\ntwo Zebracorp\n');
    git(['add', 'notes.md']);
    git(['commit', '-q', '-m', 'Add notes']);
    const added = git(['log', '-1', '--format=%h']).output.trim();
    writeFileSync(join(root, 'notes.md'), 'one\ntwo\n');
    git(['commit', '-q', '-am', 'Tidy notes']);
    const refused = git(['push', '-q', 'origin', 'work']);
    expect(refused.status).not.toBe(0);
    expect(refused.output).toContain(`stop-list entry #2 found in commit ${added} notes.md:2`);
    expect(refused.output).not.toMatch(/found in notes\.md/);
  }, 30_000);

  it('pre-push checks a new branch against what the remote already has', () => {
    const { root, git } = clone();
    expect(git(['push', '-q', 'origin', 'work']).status).toBe(0);
    git(['checkout', '-q', '-b', 'topic']);
    writeFileSync(join(root, 'b.md'), 'clean\n');
    git(['add', 'b.md']);
    git(['commit', '-q', '-m', 'Add b']);
    expect(git(['push', '-q', 'origin', 'topic']).status).toBe(0);
  }, 30_000);
});
