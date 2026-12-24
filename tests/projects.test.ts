import { globSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { locales } from '../src/i18n';
import { projectSchema } from '../src/lib/project-schema';
import { diagramHtml } from '../src/lib/code-block';
import {
  fillsSlot,
  getProjects,
  phoneShape,
  milestoneDate,
  parseProjects,
  pictureOf,
  projectPath,
  projectsPath,
  treeLines,
} from '../src/lib/projects';
import { EXTRA_SLUG, extraProject, itemAt, realProjectFiles, realSlugs } from './projects-helpers';

// `astro:content` exists only inside Astro; the collection's definition is all this file needs.
vi.mock('astro:content', () => ({ defineCollection: <T>(collection: T): T => collection }));

// The schema and the loader of f7 (docs/mvp/my-profile/plans/f7-project-pages.md): MP-PROJECT-11
// and the loader's half of criterion 8; the build's half is in projects-build.test.ts.

const EXTRA = (locale: (typeof locales)[number]): string =>
  `src/content/projects/${locale}/${EXTRA_SLUG}.json`;

/** The repository's files with `change` applied to one copy; the loader's error text, or ''. */
function failureOf(path: string, change: (data: Record<string, unknown>) => void): string {
  const files = realProjectFiles();
  const data = structuredClone(files[path]) as Record<string, unknown>;
  change(data);
  try {
    parseProjects({ ...files, [path]: data });
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('MP-PROJECT-11 · project pages come from one content file each', () => {
  it("every language holds the same projects, in the files' order", () => {
    const slugs = realSlugs();
    expect(slugs.slice(0, 3)).toEqual(['budget-planner', 'life-planner', 'accounts']);
    for (const locale of locales) {
      expect(getProjects(locale).map((project) => project.slug)).toEqual(slugs);
    }
  });

  it('criterion 8 · a fourth project in both languages joins every list, after the others', () => {
    const projects = parseProjects({
      ...realProjectFiles(),
      [EXTRA('en')]: extraProject('en'),
      [EXTRA('uk')]: extraProject('uk'),
    });
    for (const locale of locales) {
      expect(projects[locale].map((project) => project.slug).at(-1)).toBe(EXTRA_SLUG);
      expect(projects[locale]).toHaveLength(realSlugs().length + 1);
    }
  });

  it('criterion 8 · a project in one language only stops the loader, naming the missing file', () => {
    expect(() =>
      parseProjects({ ...realProjectFiles(), [EXTRA('en')]: extraProject('en') }),
    ).toThrow(`projects/uk/${EXTRA_SLUG}.json is missing`);
  });

  it('refuses two projects in one place, a missing picture and a file outside a language folder', () => {
    const files = realProjectFiles();
    const both = { [EXTRA('en')]: extraProject('en'), [EXTRA('uk')]: extraProject('uk') };
    const clash = { ...both, [EXTRA('en')]: { ...extraProject('en'), order: 1 } };
    expect(() => parseProjects({ ...files, ...clash })).toThrow(/share an order/);
    expect(
      failureOf('src/content/projects/en/life-planner.json', (data) => {
        (data['card'] as { shots: { image: string }[] }).shots[0] = {
          image: 'nope.png',
          alt: 'x',
        } as never;
      }),
    ).toMatch(/src\/assets\/projects\/nope\.png does not exist/);
    expect(() => parseProjects({ ...files, 'src/content/projects/pl/x.json': {} })).toThrow(
      /expected projects\/<en\|uk>/,
    );
  });
});

describe('the project schema names every wrong field', () => {
  const BP = 'src/content/projects/en/budget-planner.json';

  it('a missing field, an unknown field, an empty text and a wrong type', () => {
    const message = failureOf(BP, (data) => {
      delete data['tagline'];
      data['phone'] = '000';
      itemAt(data['features'] as { text: string }[], 0).text = '  ';
      data['order'] = 'first';
    });
    expect(message).toMatch(/^src\/content\/projects\/en\/budget-planner\.json is invalid/);
    expect(message).toMatch(/tagline: /);
    expect(message).toMatch(/\(root\): .*phone/);
    expect(message).toMatch(/features\.0\.text: /);
    expect(message).toMatch(/order: /);
  });

  it('links are https only; dates are real days or months; the tree column fits every folder', () => {
    const message = failureOf(BP, (data) => {
      itemAt(data['stores'] as { url?: string }[], 0).url = 'http://play.google.com/';
      itemAt((data['legal'] as { links: { url: string }[] }).links, 0).url = 'javascript:alert(1)';
      itemAt(data['milestones'] as { date: string }[], 1).date = '2026-02-30';
      (data['built'] as { column: number }).column = 6;
    });
    expect(message).toMatch(/stores\.0\.url: expected an https:\/\/ address/);
    expect(message).toMatch(/legal\.links\.0\.url: expected an https:\/\/ address/);
    expect(message).toMatch(/milestones\.1\.date: /);
    expect(message).toMatch(/built\.column: narrower than a folder name/);
  });

  it('two screenshots on a page; two or none on a card; a tree or a list of parts', () => {
    const message = failureOf(BP, (data) => {
      (data['media'] as { shots: unknown[] }).shots.pop();
      (data['card'] as { shots: unknown[] }).shots.pop();
      (data['built'] as { listing: string }).listing = 'folders';
    });
    expect(message).toMatch(/media\.shots: /);
    expect(message).toMatch(/card\.shots: expected two screenshots or none/);
    expect(message).toMatch(/built\.listing: /);
  });

  it('the content collection reads every project file with the same schema object', async () => {
    const { collections, PROJECT_FILES } = await import('../src/content.config');
    expect(collections.projects.schema).toBe(projectSchema);
    const slugs = realSlugs().sort();
    expect(globSync(PROJECT_FILES.pattern, { cwd: PROJECT_FILES.base }).sort()).toEqual(
      locales.flatMap((locale) => slugs.map((slug) => `${locale}/${slug}.json`)),
    );
  });
});

describe('the wording helpers', () => {
  it('addresses in both languages', () => {
    expect(projectsPath('en')).toBe('/projects/');
    expect(projectsPath('uk')).toBe('/uk/projects/');
    expect(projectPath('uk', 'life-planner')).toBe('/uk/projects/life-planner/');
  });

  it('milestone dates as the boards print them; next for the one ahead', () => {
    expect(milestoneDate('2026-08', 'next')).toBe('08.2026');
    expect(milestoneDate('2026-11-16', 'next')).toBe('16.11.2026');
    expect(milestoneDate(null, 'далі')).toBe('далі');
  });

  it('tree lines pad every folder to the column and close with └──', () => {
    const lines = treeLines(itemAt(getProjects('en'), 0).built);
    expect(lines.map((line) => `${line.branch}${line.path}${line.pad}`)).toEqual([
      '├── phone/      ',
      '├── web/        ',
      '├── api/        ',
      '├── reading/    ',
      '├── assistant/  ',
      '├── data/       ',
      '└── cloud/      ',
    ]);
  });

  it('a diagram is escaped text with coloured spans, one line per row', () => {
    const html = diagramHtml([
      [{ text: 'a<b>&"', tone: 'tech' }, { text: ' ──┐' }],
      [],
      [{ text: 'note', tone: 'comment' }],
    ]);
    expect(html).toBe(
      '<span class="text-tech">a&lt;b&gt;&amp;&quot;</span> ──┐\n\n<span class="text-muted">note</span>',
    );
  });

  it("a screenshot's slot takes its own phone shape: 9 : 16, 9 : 19.5, or its exact ratio", () => {
    expect(fillsSlot({ width: 1080, height: 1920 }, 9 / 16)).toBe(true);
    expect(fillsSlot({ width: 1170, height: 2532 }, 9 / 16)).toBe(false);
    expect(phoneShape({ width: 720, height: 1280 })).toBe('9/16');
    expect(phoneShape({ width: 720, height: 1564 })).toBe('9/19.5');
    expect(phoneShape(pictureOf('life-planner-today.jpg'))).toBe('9/19.5');
    expect(phoneShape({ width: 800, height: 600 })).toBeNull();
    expect(() => pictureOf('nope.jpg')).toThrow(/does not exist/);
  });
});
