import { pathIn, wordsFor, type Locale } from '../i18n';
import type { Cv } from './cv';
import { LEGAL_ROW_IDS, type LegalRowId } from './project-schema';
import type { Project } from './projects';

export type { LegalRowId } from './project-schema';

/**
 * A row's mark as B-legal draws it: `↗` for a policy to read on the app's site, `→` for a
 * place to act — the app's help, or deleting the account and its data. Both kinds open in a
 * new tab; the mark is decoration only.
 */
export type LegalMark = '↗' | '→';

const MARKS: Record<LegalRowId, LegalMark> = {
  privacy: '↗',
  terms: '↗',
  support: '→',
  delete: '→',
};

/** One row of an app's card: which page, its address (from the project file) and its mark. */
export interface LegalRow {
  id: LegalRowId;
  url: string;
  mark: LegalMark;
}

/** One app's card on the legal page: the project, the line under its name and its rows. */
export interface LegalApp {
  project: Project;
  line: string;
  rows: LegalRow[];
}

/** The row of `id` from a project's own links; throws when the file has no such link. */
function rowOf(project: Project, id: LegalRowId): LegalRow {
  const found = project.legal.links.find((entry) => entry.id === id);
  if (!found) throw new Error(`${project.slug}: legal.links has no "${id}" link for /legal/`);
  return { id, url: found.url, mark: MARKS[id] };
}

/**
 * The apps the legal page shows (MP-LEGAL-02, -03), in the projects' order: every project
 * whose file gives `legal.page`, with its rows in B-legal's order — privacy, terms, help and
 * deleting the account. The addresses are the project file's own `legal.links`, the one source
 * for the project page's legal row, these cards and the footer's columns (`footerApps`); a
 * project without `legal.page` (Accounts, whose card is cut: MP-LEGAL-04) is left out.
 */
export function legalApps(projects: readonly Project[]): LegalApp[] {
  return projects.flatMap((project) => {
    const page = project.legal.page;
    if (!page) return [];
    return [{ project, line: page.line, rows: LEGAL_ROW_IDS.map((id) => rowOf(project, id)) }];
  });
}

/** The legal page's address in a language: `/legal/`, `/uk/legal/` (the footer links it). */
export function legalPath(locale: Locale): string {
  return pathIn('/legal/', locale);
}

/** The rows the footer gives each app (MP-SHELL-15): privacy, terms and support, as B-home draws. */
const FOOTER_ROW_IDS = ['privacy', 'terms', 'support'] as const satisfies readonly LegalRowId[];
export type FooterRowId = (typeof FOOTER_ROW_IDS)[number];

const isFooterRow = (id: LegalRowId): id is FooterRowId =>
  (FOOTER_ROW_IDS as readonly LegalRowId[]).includes(id);

/** One app's column in the footer: its address name, display name, folder label and links. */
export interface FooterApp {
  slug: string;
  name: string;
  /** The column's label, the app's folder: `budget-planner/`. */
  folder: string;
  rows: { id: FooterRowId; url: string }[];
}

/**
 * The footer's legal columns on every page (MP-SHELL-15): the apps of `legalApps`, in the same
 * order and with the same addresses, each with its privacy, terms and support links only (the
 * delete row is the legal page's). So the footer, the legal page and the project pages can
 * never send a visitor to different pages for the same app.
 */
export function footerApps(projects: readonly Project[]): FooterApp[] {
  return legalApps(projects).map(({ project, rows }) => ({
    slug: project.slug,
    name: project.name,
    folder: `${project.slug}/`,
    rows: rows.flatMap((row) => (isFooterRow(row.id) ? [{ id: row.id, url: row.url }] : [])),
  }));
}

/** Whether `self` (a page's own address) is the legal page of `locale`; a missing slash counts. */
export function isLegalPage(self: string | null, locale: Locale): boolean {
  return self !== null && self.replace(/\/?$/, '/') === legalPath(locale);
}

/** One line of the legal page's facts box. */
export interface DeveloperFact {
  id: 'developer' | 'country' | 'languages';
  label: string;
  value: string;
}

/**
 * The facts a store or a regulator asks for (MP-LEGAL-05), from the CV of the same language:
 * the name, the country and the languages (in the CV's order) are the CV's own (`basics`,
 * `languages`), so the two pages cannot disagree; the dictionary adds only the words the CV
 * lacks — "independent developer", "European Union".
 */
export function developerFacts(cv: Cv, locale: Locale): DeveloperFact[] {
  const { developer, country, languages } = wordsFor(locale).legal.facts;
  const names = cv.languages.map((entry) => entry.language);
  return [
    { id: 'developer', label: developer.label, value: developer.value(cv.basics.name) },
    { id: 'country', label: country.label, value: country.value(cv.basics.location.country) },
    { id: 'languages', label: languages.label, value: languages.value(names) },
  ];
}
