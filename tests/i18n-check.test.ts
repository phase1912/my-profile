import { afterAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkContent, classify, compareTrees, describeGap } from '../scripts/lib/i18n-check';
import { listFiles } from '../scripts/lib/files';
import type { ProjectData } from '../src/lib/project-schema';
import { folderWith, runScript, removeTempFolders } from './cli';
import { EXTRA_SLUG, extraFiles, itemAt, realSlugs } from './projects-helpers';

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

  it('MP-POST-10 lets a post exist in one language only, but not be empty', () => {
    const files: Record<string, string> = {
      'src/content/posts/en/only-english.md': '---\ntitle: A\n---\nBody',
      'src/content/posts/en/both.md': 'Hello',
      'src/content/posts/uk/both.md': 'Привіт',
      'src/content/posts/uk/only-ukrainian.md': '  \n',
    };
    const report = checkContent(Object.keys(files), (path) => files[path] ?? '');
    expect(report.gaps.map(describeGap)).toEqual([
      'src/content/posts/uk/only-ukrainian.md: (the whole entry) is empty',
    ]);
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

// Criterion 2 of docs/mvp/my-profile/plans/f3-cv-data.md (MP-CV-16, MP-SHELL-16).

const read = (path: string): string => readFileSync(path, 'utf8');
const CV_FILES = ['src/content/cv/en.json', 'src/content/cv/uk.json'] as const;
const DIFFERENT = 'differs from English (it must be the same in every language)';
type CvFile = {
  work: {
    startDate: string;
    x: { projects: { id: string; technologies: string[]; highlights: string[] }[] };
  }[];
  skills: { name: string; keywords: string[] }[];
  languages: object[];
  meta: object;
};

/** The real CV pair with `change` applied, run through the content check. */
function checkChanged(change: (en: CvFile, uk: CvFile) => void): string[] {
  const en = JSON.parse(read(CV_FILES[0])) as CvFile;
  const uk = JSON.parse(read(CV_FILES[1])) as CvFile;
  change(en, uk);
  const texts: Record<string, string> = {
    [CV_FILES[0]]: JSON.stringify(en),
    [CV_FILES[1]]: JSON.stringify(uk),
  };
  return checkContent(Object.keys(texts), (path) => texts[path] ?? '').gaps.map(describeGap);
}

describe('criterion 2 · MP-CV-16, MP-SHELL-16 · the CV pair is compared item by item', () => {
  it('finds no gap in the real pair', () => {
    expect(checkContent([...CV_FILES], read)).toEqual({ gaps: [], neutral: [] });
  });

  it('names items in another order by their ids', () => {
    const gaps = checkChanged((_, uk) => uk.work[0]?.x.projects.reverse());
    expect(gaps.filter((gap) => gap.includes(DIFFERENT))).toContain(
      `src/content/cv/uk.json: work.0.x.projects.0.id ${DIFFERENT}`,
    );
    expect(gaps).toContain('src/content/cv/uk.json: work.0.x.projects.0.highlights.6 is missing');
  });

  it('names languages in another order by their codes', () => {
    const gaps = checkChanged((_, uk) => uk.languages.reverse());
    expect(gaps).toEqual([
      `src/content/cv/uk.json: languages.0.x.code ${DIFFERENT}`,
      `src/content/cv/uk.json: languages.1.x.code ${DIFFERENT}`,
      `src/content/cv/uk.json: languages.2.x.code ${DIFFERENT}`,
      `src/content/cv/uk.json: languages.3.x.code ${DIFFERENT}`,
    ]);
  });

  it('names a changed technology and a changed skill keyword', () => {
    const gaps = checkChanged((_, uk) => {
      const platform = uk.work[1]?.x.projects[3];
      if (platform) platform.technologies[0] = 'Go';
      if (uk.skills[1]) uk.skills[1].keywords[0] = 'Rust';
    });
    expect(gaps).toEqual([
      `src/content/cv/uk.json: work.1.x.projects.3.technologies.0 ${DIFFERENT}`,
      `src/content/cv/uk.json: skills.1.keywords.0 ${DIFFERENT}`,
    ]);
  });

  it('names a missing point, an extra keyword, a changed date and an empty text', () => {
    const gaps = checkChanged((en, uk) => {
      uk.work[1]?.x.projects[0]?.highlights.pop();
      uk.skills[0]?.keywords.push('Go');
      if (uk.work[2]) uk.work[2].startDate = '2022-09';
      if (en.skills[1]) en.skills[1].name = ' ';
    });
    expect(gaps).toEqual([
      'src/content/cv/en.json: skills.1.name is empty',
      'src/content/cv/uk.json: work.1.x.projects.0.highlights.2 is missing',
      `src/content/cv/uk.json: work.2.startDate ${DIFFERENT}`,
      'src/content/cv/uk.json: skills.0.keywords.4 is not in English',
    ]);
  });
});

describe('criterion 2 · the must-be-equal fields and the command', () => {
  it('apply to the CV and the projects only: another entry may have a different url or id', () => {
    const texts: Record<string, string> = {
      'src/content/links/home.en.json': '{"id":"home","url":"https://example.com/"}',
      'src/content/links/home.uk.json': '{"id":"dim","url":"https://example.com/uk/"}',
    };
    expect(checkContent(Object.keys(texts), (path) => texts[path] ?? '').gaps).toEqual([]);
  });

  it('npm run check:i18n fails on the pair, naming the file and the key', () => {
    const uk = JSON.parse(read(CV_FILES[1])) as CvFile;
    uk.meta = { lastModified: '2026-12-24' };
    const root = folderWith({
      'src/content/cv/en.json': read(CV_FILES[0]),
      'src/content/cv/uk.json': JSON.stringify(uk),
    });
    const run = runScript('scripts/check-i18n.ts', root);
    expect(run.status).toBe(1);
    expect(run.output).toContain(`src/content/cv/uk.json: meta.lastModified ${DIFFERENT}`);
  });
});

// Criterion 8 of docs/mvp/my-profile/plans/f7-project-pages.md (MP-PROJECT-11, MP-SHELL-16):
// a project's two files hold the same structure, links, dates and stack.

type ProjectFile = ProjectData;

/** Budget Planner's pair with `change` applied, run through the content check. */
function projectGaps(change: (en: ProjectFile, uk: ProjectFile) => void): string[] {
  const paths = [0, 1].map((i) => `src/content/projects/${['en', 'uk'][i]}/budget-planner.json`);
  const [en, uk] = paths.map((path) => JSON.parse(read(path)) as ProjectFile);
  if (!en || !uk) throw new Error('fixture: Budget Planner is missing');
  change(en, uk);
  const texts: Record<string, string> = {
    [paths[0] ?? '']: JSON.stringify(en),
    [paths[1] ?? '']: JSON.stringify(uk),
  };
  return checkContent(Object.keys(texts), (path) => texts[path] ?? '').gaps.map(describeGap);
}

describe('criterion 8 · MP-PROJECT-11 · each project pair is compared item by item', () => {
  const UK = 'src/content/projects/uk/budget-planner.json';

  it('finds no gap in the real files, two per project', () => {
    const files = listFiles('src/content/projects', process.cwd());
    expect(files).toHaveLength(realSlugs().length * 2);
    expect(checkContent(files, read)).toEqual({ gaps: [], neutral: [] });
  });

  it('names a changed order, link, picture, date, stack item and folder', () => {
    const gaps = projectGaps((_, uk) => {
      uk.order = 2;
      itemAt(uk.legal.links, 0).url = 'https://example.com/privacy';
      itemAt(uk.card.shots, 0).image = 'other.png';
      itemAt(uk.milestones, 0).date = '2026-09';
      uk.built.stack[0] = '.NET 9';
      uk.card.stack[1] = 'Go';
      itemAt(uk.built.tree, 0).path = 'mobile/';
    });
    expect(gaps).toEqual([
      `${UK}: order ${DIFFERENT}`,
      `${UK}: card.stack.1 ${DIFFERENT}`,
      `${UK}: card.shots.0.image ${DIFFERENT}`,
      `${UK}: built.stack.0 ${DIFFERENT}`,
      `${UK}: built.tree.0.path ${DIFFERENT}`,
      `${UK}: milestones.0.date ${DIFFERENT}`,
      `${UK}: legal.links.0.url ${DIFFERENT}`,
    ]);
  });

  it('names a store link missing in one language and a missing feature', () => {
    const gaps = projectGaps((_, uk) => {
      delete itemAt(uk.stores, 0).url;
      uk.features.pop();
    });
    expect(gaps).toEqual([`${UK}: stores.0.url is missing`, `${UK}: features.5 is missing`]);
  });

  it('npm run check:i18n fails on a project file in English only, naming the missing file', () => {
    const files = Object.fromEntries(
      listFiles('src/content/projects', process.cwd()).map((path) => [path, read(path)]),
    );
    const root = folderWith({ ...files, ...extraFiles(['en']) });
    const run = runScript('scripts/check-i18n.ts', root);
    expect(run.status).toBe(1);
    expect(run.output).toContain(
      `src/content/projects/uk/${EXTRA_SLUG}.json: (the whole entry) is missing`,
    );
  });
});
