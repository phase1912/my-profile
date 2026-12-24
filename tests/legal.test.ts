import { describe, expect, it } from 'vitest';
import { locales, wordsFor } from '../src/i18n';
import { getCv } from '../src/lib/cv';
import { developerFacts, footerApps, isLegalPage, legalApps, legalPath } from '../src/lib/legal';
import { LEGAL_ROW_IDS } from '../src/lib/project-schema';
import { getProjects, parseProjects } from '../src/lib/projects';
import { realProjectFiles } from './projects-helpers';

// The legal page's helpers (docs/mvp/my-profile/plans/f9-legal.md, criteria 1–5): which apps
// get a card, their rows and addresses from the project files, the footer's columns from the
// same addresses, the facts from the CV, and the page's address; the page itself is checked in
// e2e/legal.spec.ts.

const BUDGET = 'src/content/projects/en/budget-planner.json';

/** The loader's error for the repository's files with one copy changed, or '' when it passes. */
function failureOf(path: string, change: (legal: { page?: unknown; links: unknown[] }) => void) {
  const files = realProjectFiles();
  const data = structuredClone(files[path]) as { legal: { page?: unknown; links: unknown[] } };
  change(data.legal);
  try {
    parseProjects({ ...files, [path]: data });
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('MP-LEGAL-02 MP-LEGAL-03 · the legal page’s cards come from the project files', () => {
  it('shows Budget Planner and Life Planner, in that order, and no Accounts card (MP-LEGAL-04)', () => {
    for (const locale of locales) {
      const apps = legalApps(getProjects(locale));
      expect(apps.map((app) => app.project.slug)).toEqual(['budget-planner', 'life-planner']);
    }
  });

  it('gives each card the board’s four rows with the project file’s own addresses', () => {
    const [budget, life] = legalApps(getProjects('en'));
    expect(budget?.rows).toEqual([
      { id: 'privacy', url: 'https://budget.gaurastudio.com/privacy', mark: '↗' },
      { id: 'terms', url: 'https://budget.gaurastudio.com/terms', mark: '↗' },
      { id: 'support', url: 'https://budget.gaurastudio.com/help', mark: '→' },
      { id: 'delete', url: 'https://budget.gaurastudio.com/help', mark: '→' },
    ]);
    expect(life?.rows.map((row) => row.url)).toEqual([
      'https://family.gaurastudio.com/privacy',
      'https://family.gaurastudio.com/terms',
      'https://family.gaurastudio.com/support',
      'https://family.gaurastudio.com/delete-account',
    ]);
    expect([budget?.line, life?.line]).toEqual([
      'Called Budget Agent in the stores',
      'The family planner',
    ]);
  });

  it('uses the same addresses in both languages, and has words for every row in both', () => {
    const urls = (locale: (typeof locales)[number]): string[] =>
      legalApps(getProjects(locale)).flatMap((app) => app.rows.map((row) => row.url));
    expect(urls('uk')).toEqual(urls('en'));
    for (const locale of locales) {
      for (const id of LEGAL_ROW_IDS) expect(wordsFor(locale).legal.rows[id]).not.toBe('');
    }
  });

  it('refuses a project with a card on the legal page but without one of its four links', () => {
    const message = failureOf(BUDGET, (legal) => {
      legal.links = legal.links.filter((link) => (link as { id: string }).id !== 'delete');
    });
    expect(message).toMatch(/legal\.page: expected links with the ids privacy, terms, support/);
    expect(failureOf(BUDGET, (legal) => (legal.page = { line: ' ' }))).toMatch(/legal\.page\.line/);
  });

  it('leaves out a project without `legal.page`', () => {
    const files = realProjectFiles();
    const data = structuredClone(files[BUDGET]) as { legal: { page?: unknown } };
    delete data.legal.page;
    const apps = legalApps(parseProjects({ ...files, [BUDGET]: data }).en);
    expect(apps.map((app) => app.project.slug)).toEqual(['life-planner']);
  });
});

describe('MP-SHELL-15 · the footer’s app columns share the legal page’s addresses', () => {
  it('gives each app with a card its privacy, terms and support links, the same addresses', () => {
    for (const locale of locales) {
      const projects = getProjects(locale);
      const columns = footerApps(projects);
      expect(columns.map(({ slug, name, folder }) => [slug, name, folder])).toEqual([
        ['budget-planner', 'Budget Planner', 'budget-planner/'],
        ['life-planner', 'Life Planner', 'life-planner/'],
      ]);
      for (const [index, app] of legalApps(projects).entries()) {
        const shared = app.rows.filter((row) => row.id !== 'delete');
        expect(columns[index]?.rows).toEqual(shared.map(({ id, url }) => ({ id, url })));
      }
    }
    expect(footerApps(getProjects('en'))[0]?.rows.map((row) => row.url)).toEqual([
      'https://budget.gaurastudio.com/privacy',
      'https://budget.gaurastudio.com/terms',
      'https://budget.gaurastudio.com/help',
    ]);
  });
});

describe('MP-LEGAL-05 · the facts come from the CV', () => {
  it('takes the name, the country and the languages from the CV of the same language', () => {
    for (const locale of locales) {
      const cv = getCv(locale);
      const values = Object.fromEntries(
        developerFacts(cv, locale).map((fact) => [fact.id, fact.value]),
      );
      expect(values['developer']).toContain(cv.basics.name);
      expect(values['country']).toContain(cv.basics.location.country);
      for (const entry of cv.languages) {
        expect(values['languages']?.toLowerCase()).toContain(entry.language.toLowerCase());
      }
    }
  });

  it('adds only the words the CV lacks, in each language’s own form', () => {
    const shown = (locale: (typeof locales)[number]): string[] =>
      developerFacts(getCv(locale), locale).map((fact) => `${fact.label}: ${fact.value}`);
    expect(shown('en')).toEqual([
      'developer: Bohdan Razhyk, independent developer',
      'country: Poland, European Union',
      'languages: English, Ukrainian, Russian, Polish',
    ]);
    expect(shown('uk')).toEqual([
      'розробник: Богдан Ражик, незалежний розробник',
      'країна: Польща, Європейський Союз',
      'мови: Англійська, українська, російська, польська',
    ]);
  });
});

describe('MP-LEGAL-01 MP-LEGAL-08 · the legal page’s address', () => {
  it('is /legal/ in English and /uk/legal/ in Ukrainian', () => {
    expect([legalPath('en'), legalPath('uk')]).toEqual(['/legal/', '/uk/legal/']);
  });

  it('marks the footer link current on that page only, with or without the slash', () => {
    expect(isLegalPage('/legal/', 'en')).toBe(true);
    expect(isLegalPage('/uk/legal', 'uk')).toBe(true);
    expect(isLegalPage('/uk/legal/', 'en')).toBe(false);
    expect(isLegalPage('/', 'en')).toBe(false);
    expect(isLegalPage(null, 'en')).toBe(false);
  });
});
