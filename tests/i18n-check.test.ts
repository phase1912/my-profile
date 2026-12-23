import { afterAll, describe, expect, it } from 'vitest';
import { checkContent, classify, compareTrees, describeGap } from '../scripts/lib/i18n-check';
import { folderWith, runScript, removeTempFolders } from './cli';

afterAll(removeTempFolders);

// Criterion 2 of docs/mvp/my-profile/plans/f2-ci-deploy.md (MP-SHELL-16).

describe('dictionary comparison', () => {
  const en = { a: 'one', group: { b: 'two', fn: (x: string) => x }, list: ['x', 'y'] };

  it('passes when every key exists and is filled', () => {
    const uk = { a: 'один', group: { b: 'два', fn: (x: string) => x }, list: ['х', 'у'] };
    expect(compareTrees(en, uk, 'uk.ts')).toEqual([]);
  });

  it('names a missing, an empty, an extra key and a changed shape', () => {
    const uk = { a: ' ', group: 'два', list: ['х'], more: 'зайве' };
    expect(compareTrees(en, uk, 'uk.ts').map(describeGap)).toEqual([
      'uk.ts: a is empty',
      'uk.ts: group has a different shape than in English',
      'uk.ts: list.1 is missing',
      'uk.ts: more is not in English',
    ]);
  });

  it('finds empty strings in the reference itself', () => {
    expect(compareTrees({ a: '' }, { a: '' }, 'en.ts').map(describeGap)).toEqual([
      'en.ts: a is empty',
    ]);
  });
});

describe('content entries', () => {
  it('reads the language from a folder, a file name or the last part of a name', () => {
    expect(classify('src/content/cv/uk/jobs.md')).toMatchObject({
      entry: 'src/content/cv/*/jobs.md',
      language: 'uk',
    });
    expect(classify('src/content/cv/en.json')).toMatchObject({ entry: 'src/content/cv/*.json' });
    expect(classify('src/content/posts/hello.uk.md')).toMatchObject({
      entry: 'src/content/posts/hello.*.md',
    });
    expect(classify('src/content/token.md').language).toBeNull();
  });

  it('names an entry missing in one language, an empty one and a JSON key gap', () => {
    const files: Record<string, string> = {
      'c/posts/a.en.md': 'Hello',
      'c/posts/b.en.md': 'Hi',
      'c/posts/b.uk.md': '  \n',
      'c/cv/en.json': '{"name":"Bohdan","jobs":[{"title":"Dev"}]}',
      'c/cv/uk.json': '{"name":"Богдан","jobs":[{"title":""}]}',
      'c/shared.json': '{"years":7}',
    };
    const report = checkContent(Object.keys(files), (path) => files[path] ?? '');
    expect(report.gaps.map(describeGap)).toEqual([
      'c/posts/a.uk.md: (the whole entry) is missing',
      'c/posts/b.uk.md: (the whole entry) is empty',
      'c/cv/uk.json: jobs.0.title is empty',
    ]);
    expect(report.neutral).toEqual(['c/shared.json']);
  });
});

describe('npm run check:i18n', () => {
  it('passes on the repository as it is', () => {
    const run = runScript('scripts/check-i18n.ts', process.cwd());
    expect(run.output).toContain('check:i18n passed');
    expect(run.status).toBe(0);
  });

  it('fails naming the file when a content entry exists in English only', () => {
    const root = folderWith({
      'src/content/cv/en/summary.md': 'Seven years.',
      'src/content/cv/uk/summary.md': 'Сім років.',
      'src/content/cv/en/skills.md': '.NET',
    });
    const run = runScript('scripts/check-i18n.ts', root);
    expect(run.status).toBe(1);
    expect(run.output).toContain('src/content/cv/uk/skills.md: (the whole entry) is missing');
  });
});
