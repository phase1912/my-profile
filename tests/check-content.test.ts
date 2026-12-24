import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { sidecarContent } from '../scripts/lib/pdf-sidecar';
import { folderWith, gitIn, LIST, removeTempFolders, repositoryWith, runScript } from './cli';

afterAll(removeTempFolders);

// `npm run check:content` end to end (criteria 3 and 4 of the f2 plan), on throwaway git
// repositories. The words are the made-up test words of stop-list.test.ts.

const SCRIPT = 'scripts/check-content.ts';
const LIST_B64 = { STOP_WORDS_B64: Buffer.from(LIST).toString('base64') };
const CLEAN = { 'README.md': 'A clean readme.\n' };
const check = (root: string, args: string[] = []) => runScript(SCRIPT, root, LIST_B64, args);

describe('npm run check:content: the built site', () => {
  it('fails with the entry number, file and line, and never prints the entry', () => {
    const root = repositoryWith(CLEAN, 'Add readme', {
      'dist/index.html': '<html>\n<p>Clean page</p>\n<p>Built at ZebraCorp.</p>\n</html>',
    });
    const run = check(root);
    expect(run.status).toBe(1);
    expect(run.output).toContain('stop-list entry #2 found in dist/index.html:3');
    expect(run.output.toLowerCase()).not.toContain('zebracorp');
  });

  it('passes a clean site, skipping images, fonts and the built _headers', () => {
    const root = repositoryWith(CLEAN, 'Add readme', {
      'dist/index.html': 'ok',
      'dist/_astro/a.webp': 'qux',
      'dist/_astro/a.woff2': 'qux',
      'dist/_headers': "/*\n  Content-Security-Policy: script-src 'sha256-a/qux+b='",
    });
    const run = check(root);
    expect(run.output).toContain('check:content passed');
    expect(run.status).toBe(0);
  });

  it('reads JSON through its escapes', () => {
    const root = repositoryWith(CLEAN, 'Add readme', { 'dist/a.json': '{"a":"Zebra\\u0063orp"}' });
    expect(check(root).output).toContain('stop-list entry #2 found in dist/a.json:1');
  });

  // MP-PDF-02 (criterion 8 of the f5 plan): a PDF is read through the text the build wrote.
  const PDF = '%PDF-1.4 stand-in bytes';

  it('MP-PDF-02 scans a PDF through its extracted text, by entry number and line only', () => {
    const root = repositoryWith(CLEAN, 'Add readme', {
      'dist/cv/cv.pdf': PDF,
      'dist-pdf-text/cv/cv.pdf.txt': sidecarContent(Buffer.from(PDF), 'Clean line\nAt Zebracorp'),
    });
    const run = check(root);
    expect(run.status).toBe(1);
    expect(run.output).toContain('stop-list entry #2 found in dist/cv/cv.pdf:2');
    expect(run.output.toLowerCase()).not.toContain('zebracorp');
  });

  it('MP-PDF-02 passes a PDF whose extracted text is clean', () => {
    const root = repositoryWith(CLEAN, 'Add readme', {
      'dist/cv/cv.pdf': PDF,
      'dist-pdf-text/cv/cv.pdf.txt': sidecarContent(Buffer.from(PDF), 'Clean text'),
    });
    const run = check(root);
    expect(run.output).toContain('check:content passed');
    expect(run.status).toBe(0);
  });

  it('MP-PDF-02 fails on a PDF without extracted text, or with text of another build', () => {
    const missing = repositoryWith(CLEAN, 'Add readme', { 'dist/cv.pdf': PDF });
    const run = check(missing);
    expect(run.status).toBe(1);
    expect(run.output).toContain('dist/cv.pdf: no text was extracted from it by the build');
    const stale = repositoryWith(CLEAN, 'Add readme', {
      'dist/cv.pdf': PDF,
      'dist-pdf-text/cv.pdf.txt': sidecarContent(Buffer.from('%PDF older'), 'Clean text'),
    });
    expect(check(stale).output).toContain(
      'dist/cv.pdf: its extracted text belongs to another build',
    );
  });
});

describe('npm run check:content: documents in git (MP-PDF-05)', () => {
  it('MP-PDF-05 sees a PDF renamed into the history and deleted later, and PDF bytes under any name', () => {
    const root = repositoryWith(CLEAN, 'Add readme', { 'dist/index.html': 'ok' });
    gitIn(root, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    writeFileSync(join(root, 'notes.bin'), '%PDF-1.4 a private copy\n');
    gitIn(root, ['add', 'notes.bin']);
    gitIn(root, ['commit', '-q', '-m', 'Add notes']);
    gitIn(root, ['mv', 'notes.bin', 'cv.pdf']);
    gitIn(root, ['commit', '-q', '-m', 'Rename']);
    gitIn(root, ['rm', '-q', 'cv.pdf']);
    gitIn(root, ['commit', '-q', '-m', 'Remove']);
    const run = check(root);
    expect(run.status).toBe(1);
    expect(run.output).toMatch(/commit [0-9a-f]+ cv\.pdf: a document/);
    expect(run.output, 'by its bytes').toMatch(/commit [0-9a-f]+ notes\.bin: a document/);
    const renamed = repositoryWith({ ...CLEAN, 'cv-copy': '%PDF-1.7 bytes' }, 'Add a copy', {
      'dist/index.html': 'ok',
      'staged-copy.dat': '%PDF-1.7 more',
    });
    gitIn(renamed, ['add', 'staged-copy.dat']);
    const out = check(renamed).output;
    expect(out).toContain('HEAD cv-copy: a document');
    expect(out).toContain('staged staged-copy.dat: a document');
  });

  it('MP-PDF-05 fails on a document git holds: committed, staged or added by a commit', () => {
    const committed = repositoryWith({ ...CLEAN, 'cv.pdf': '%PDF' }, 'Add the CV', {
      'dist/index.html': 'ok',
    });
    const run = check(committed);
    expect(run.status).toBe(1);
    expect(run.output).toContain(
      'HEAD cv.pdf: a document (PDF, office or e-book file) is never committed',
    );
    expect(run.output).toMatch(/commit [0-9a-f]+ cv\.pdf: a document/);
    const staged = repositoryWith(CLEAN, 'Add readme', {
      'dist/index.html': 'ok',
      'notes/letter.docx': 'PK',
    });
    gitIn(staged, ['add', 'notes/letter.docx']);
    expect(check(staged).output).toContain('staged notes/letter.docx: a document');
    const pushing = check(committed, ['--repo', '--tip', 'HEAD', '--commits', 'HEAD']);
    expect(pushing.output).not.toContain('staged');
    expect(pushing.output).toContain('HEAD cv.pdf: a document');
  });
});

describe('npm run check:content: the repository', () => {
  it('finds an entry in a tracked file and in a new file not yet committed', () => {
    const root = repositoryWith({ 'docs/plan.md': 'one\ntwo qux\n' }, 'Add plan', {
      'dist/index.html': 'ok',
      'src/content/cv/en.md': 'Blue\nHeron',
    });
    const run = check(root);
    expect(run.output).toContain('stop-list entry #4 found in docs/plan.md:2');
    expect(run.output).toContain('stop-list entry #5 found in uncommitted src/content/cv/en.md:1');
    expect(run.output).not.toMatch(/qux|heron/i);
  });

  it('finds an entry in a commit message of the branch, by commit and line', () => {
    const root = repositoryWith(CLEAN, 'Add readme\n\nWritten at Zebracorp', {
      'dist/index.html': 'ok',
    });
    const id = gitIn(root, ['log', '-1', '--format=%h']).trim();
    const run = check(root);
    expect(run.output).toContain(`stop-list entry #2 found in commit ${id} message:3`);
    expect(run.status).toBe(1);
  });

  it('checks one message for the commit-msg hook, comment lines included', () => {
    const root = folderWith({
      msg: 'Fix footer\n#2 kept by git with -m: Zebracorp\n',
      bad: 'Qux fix\n',
    });
    expect(check(root, ['--message-file', join(root, 'msg')]).output).toContain(
      'stop-list entry #2 found in the commit message:2',
    );
    const run = check(root, ['--message-file', join(root, 'bad')]);
    expect(run.output).toContain('stop-list entry #4 found in the commit message:1');
  });

  it('skips dist/ with --repo and reads only the commits it is given', () => {
    const root = repositoryWith(CLEAN, 'Zebracorp commit');
    writeFileSync(join(root, 'README.md'), 'changed');
    gitIn(root, ['commit', '-q', '-am', 'Clean commit']);
    expect(check(root, ['--repo', '--commits', 'HEAD~1..HEAD']).status).toBe(0);
    expect(check(root, ['--repo']).status).toBe(1);
  });
});

/** A repository whose `origin/main` is its first commit, as a CI checkout has it. */
function branchRepository(): {
  root: string;
  commit: (files: Record<string, string>, message: string) => string;
} {
  const root = repositoryWith(CLEAN, 'Initial commit', { 'dist/index.html': 'ok' });
  gitIn(root, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  const commit = (files: Record<string, string>, message: string): string => {
    for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text);
    gitIn(root, ['add', ...Object.keys(files)]);
    gitIn(root, ['commit', '-q', '-m', message]);
    return gitIn(root, ['log', '-1', '--format=%h']).trim();
  };
  return { root, commit };
}

const ciCheck = (root: string) => runScript(SCRIPT, root, { ...LIST_B64, CI: 'true' });

describe('npm run check:content: the pushed history, as CI runs it', () => {
  it('(A) finds a word committed and then fixed only on disk', () => {
    const { root, commit } = branchRepository();
    const id = commit({ 'notes.md': 'one\ntwo qux\n' }, 'Add notes');
    writeFileSync(join(root, 'notes.md'), 'one\ntwo\n');
    const run = ciCheck(root);
    expect(run.status).toBe(1);
    expect(run.output).toContain('stop-list entry #4 found in notes.md:2');
    expect(run.output).toContain(`stop-list entry #4 found in commit ${id} notes.md:2`);
    expect(run.output).not.toContain('qux');
  });

  it('(B) finds a word added in one commit and removed in the next', () => {
    const { root, commit } = branchRepository();
    const added = commit({ 'notes.md': 'one\ntwo Zebracorp\n' }, 'Add notes');
    commit({ 'notes.md': 'one\ntwo\n' }, 'Tidy notes');
    const run = ciCheck(root);
    expect(run.status).toBe(1);
    expect(run.output).toContain(`stop-list entry #2 found in commit ${added} notes.md:2`);
    expect(run.output).not.toMatch(/found in notes\.md/);
  });

  it('reads the last commit on main, where origin/main..HEAD is empty', () => {
    const { root, commit } = branchRepository();
    const id = commit({ 'a.md': 'clean' }, 'Squash: Blue heron');
    gitIn(root, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    expect(ciCheck(root).output).toContain(`stop-list entry #5 found in commit ${id} message:1`);
  });

  it('reads the branch name and the pull request text CI hands in', () => {
    const { root } = branchRepository();
    const run = runScript(SCRIPT, root, {
      ...LIST_B64,
      CI: 'true',
      CHECK_BRANCH: 'feature/qux',
      CHECK_PR_BODY: 'Line one\nZebracorp',
    });
    expect(run.output).toContain('stop-list entry #4 found in branch name:1');
    expect(run.output).toContain('stop-list entry #2 found in pull request body:2');
  });
});

describe('npm run check:content: the list', () => {
  it('fails in CI with "stop list missing" when STOP_WORDS_B64 is empty', () => {
    const root = repositoryWith(CLEAN, 'Add readme', {
      'dist/index.html': 'ok',
      'private/stop-words.txt': LIST,
    });
    const run = runScript(SCRIPT, root, { CI: 'true', STOP_WORDS_B64: '' });
    expect(run.status).toBe(1);
    expect(run.output).toContain('stop list missing');
  });

  it('fails locally with the same message when the private file is missing', () => {
    const run = runScript(SCRIPT, repositoryWith(CLEAN, 'Add readme', { 'dist/index.html': 'ok' }));
    expect(run.status).toBe(1);
    expect(run.output).toContain(
      'stop list missing: put one entry per line in private/stop-words.txt',
    );
  });

  it('reads the local file when no secret is set', () => {
    const root = repositoryWith(CLEAN, 'Add readme', {
      'dist/index.html': 'qux',
      'private/stop-words.txt': LIST,
    });
    expect(runScript(SCRIPT, root).output).toContain(
      'stop-list entry #4 found in dist/index.html:1',
    );
  });
});

// Criterion 5 of docs/mvp/my-profile/plans/f6-data-feed.md: the monorepo's publish job runs
// `node scripts/check-content.ts --files feed.json` before the feed becomes public.
const FEED = readFileSync('tests/fixtures/feed-valid.json', 'utf8');
const LISTED_FEED = FEED.replace('a planned feature', 'the Zebracorp import');
const listedLine = LISTED_FEED.split('\n').findIndex((line) => line.includes('Zebracorp')) + 1;
const filesCheck = (root: string, files: string[]) =>
  runScript(SCRIPT, root, { ...LIST_B64, CI: 'true' }, ['--files', ...files]);

describe('check-content --files: only the named files (MP-TASKS-09)', () => {
  it('criterion 5 · MP-TASKS-09 a listed word in a feed title fails with the entry number and line only', () => {
    const root = folderWith({ 'feed.json': LISTED_FEED, 'dist/index.html': 'qux' });
    const run = filesCheck(root, ['feed.json']);
    expect(run.status).toBe(1);
    expect(run.output).toContain(`stop-list entry #2 found in feed.json:${listedLine}`);
    expect(run.output.toLowerCase()).not.toContain('zebracorp');
    expect(run.output, 'the line itself is never printed').not.toContain('import');
    expect(run.output, 'nothing but the named file is read').not.toContain('dist/');
  });

  it('MP-TASKS-09 passes a clean feed outside any git repository, and reads JSON escapes', () => {
    const root = folderWith({ 'feed.json': FEED, 'escaped.json': '{"title":"Zebra\\u0063orp"}' });
    const run = filesCheck(root, ['feed.json']);
    expect(run.output).toContain('check:content passed: 1 public text(s)');
    expect(run.status).toBe(0);
    expect(filesCheck(root, ['feed.json', 'escaped.json']).output).toContain(
      'stop-list entry #2 found in escaped.json:1',
    );
  });

  it('MP-TASKS-09 fails on a missing file, on no file named and without the list', () => {
    const root = folderWith({ 'feed.json': FEED });
    expect(filesCheck(root, ['nothing.json']).output).toContain('nothing.json: not found');
    expect(filesCheck(root, ['nothing.json']).status).toBe(1);
    expect(filesCheck(root, []).output).toContain('--files needs at least one file');
    const run = runScript(SCRIPT, root, { CI: 'true' }, ['--files', 'feed.json']);
    expect(run.status).toBe(1);
    expect(run.output).toContain('stop list missing');
  });
});
