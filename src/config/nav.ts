import type { Dictionary } from '../i18n/en';

/** One section of the header nav. */
export interface NavSection {
  id: keyof Dictionary['nav'];
  /** Path in English; the Ukrainian twin is derived from it. */
  path: string;
  /** False until the section's page is built: an unready section is never linked. */
  ready: boolean;
}

/**
 * The header's sections in the design's order (MP-SHELL-03..06). Each turns `ready` in the
 * feature that builds its page (cv/ in f4, projects/ in f8, now/ in f10, writing/ in f11),
 * so the nav never holds a link that leads nowhere.
 */
export const navSections: readonly NavSection[] = [
  { id: 'projects', path: '/projects/', ready: false },
  { id: 'now', path: '/now/', ready: false },
  { id: 'writing', path: '/writing/', ready: false },
  { id: 'cv', path: '/cv/', ready: false },
];

/** The sections the header shows: only those whose page exists. */
export function readySections(sections: readonly NavSection[] = navSections): NavSection[] {
  return sections.filter((section) => section.ready);
}
