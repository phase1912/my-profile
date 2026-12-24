/**
 * Where a visitor's choices live in the browser (MP-SHELL-08, MP-SHELL-09). The head script
 * receives the same names at build time, so they cannot drift apart. `marker` is the query
 * parameter a language link carries, so a choice made in a new tab is stored too.
 */
export const STORAGE_KEYS = { theme: 'theme', lang: 'lang', marker: 'lang' } as const;

/** The part of `Storage` the site needs; lets tests pass a stub. */
export interface ChoiceStore {
  setItem(key: string, value: string): void;
}

/**
 * Stores a choice; returns false when storage is blocked (private mode, cookies off), in
 * which case the choice simply lasts for this page only.
 */
export function storeChoice(store: () => ChoiceStore | null, key: string, value: string): boolean {
  try {
    const target = store();
    if (!target) return false;
    target.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** A language link's address: the page plus the marker that stores the choice on arrival. */
export function markedHref(path: string, lang: string): string {
  return `${path}?${STORAGE_KEYS.marker}=${lang}`;
}
