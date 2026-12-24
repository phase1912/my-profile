import type { Dictionary } from '../i18n/en';
import { pathIn } from '../i18n';

/** One section of the header nav. */
export interface NavSection {
  id: keyof Dictionary['nav'];
  /** Path in English; the Ukrainian twin is derived from it. */
  path: string;
  /** False until the section's page is built: an unready section is never linked. */
  ready: boolean;
  /** True when the page exists only in a build with a data feed (now/, f10). */
  needsFeed?: boolean;
  /** True when the page exists only in a build with at least one post (writing/, f11). */
  needsPosts?: boolean;
}

/**
 * The header's sections in the design's order (MP-SHELL-03..06). Each turns `ready` in the
 * feature that builds its page (cv/ in f4, projects/ in f7, now/ in f10, writing/ in f11),
 * so the nav never holds a link that leads nowhere.
 */
export const navSections: readonly NavSection[] = [
  { id: 'projects', path: '/projects/', ready: true },
  { id: 'now', path: '/now/', ready: false, needsFeed: true },
  { id: 'writing', path: '/writing/', ready: false, needsPosts: true },
  { id: 'cv', path: '/cv/', ready: true },
];

/**
 * The sections the header shows: only those whose page exists. `hasFeed` says whether the
 * build has a data feed: `now/` is ready exactly then (f10); `hasPosts` says whether it has a
 * post: `writing/` is ready exactly then (f11). Each is the same condition that builds the
 * section's page, so the header never links the 404.
 */
export function readySections(
  sections: readonly NavSection[] = navSections,
  hasFeed = false,
  hasPosts = false,
): NavSection[] {
  return sections.filter(
    (section) =>
      section.ready ||
      (section.needsFeed === true && hasFeed) ||
      (section.needsPosts === true && hasPosts),
  );
}

/**
 * Whether `self` (a page's address) lies in `section`, in either language (MP-SHELL-07): the
 * nav marks that section current. A missing trailing slash counts as the same address.
 */
export function isCurrentSection(section: NavSection, self: string | null): boolean {
  if (self === null) return false;
  const path = pathIn(self.split(/[?#]/)[0] ?? '/', 'en');
  return (path.endsWith('/') ? path : `${path}/`).startsWith(section.path);
}
