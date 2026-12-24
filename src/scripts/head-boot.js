/**
 * Runs inline in <head>, before the body is parsed (see head.ts, which inlines it).
 * - Marks <html> with `data-js` (the styles that need a script show only under it).
 * - Applies the stored theme before the first paint, dark by default (MP-SHELL-09, -10).
 * - Stores a language carried by a switch link's marker and removes it from the address.
 * - On an English page that has a Ukrainian twin, opens the twin when Ukrainian was chosen,
 *   keeping the query and the anchor (MP-SHELL-08).
 * Blocked storage means dark and English. Plain browser JS: it cannot wait for a bundle.
 *
 * @param {{ theme: string, lang: string, marker: string }} keys storage keys, from STORAGE_KEYS
 * @param {Window} win the page's window
 */
export function headBoot(keys, win) {
  const root = win.document.documentElement;
  const url = new URL(win.location.href);
  const marked = url.searchParams.get(keys.marker);
  const chose = marked === 'en' || marked === 'uk';
  if (chose) {
    url.searchParams.delete(keys.marker);
    win.history.replaceState(win.history.state, '', url.pathname + url.search + url.hash);
  }
  let theme = 'dark';
  let lang = null;
  try {
    if (chose) win.localStorage.setItem(keys.lang, marked);
    if (win.localStorage.getItem(keys.theme) === 'light') theme = 'light';
    lang = win.localStorage.getItem(keys.lang);
  } catch {
    // Blocked storage reads as no choice.
  }
  // JavaScript is available: the tasks board draws its filter bar from the first paint.
  root.setAttribute('data-js', '');
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
  const ukHref = root.getAttribute('data-uk-href');
  if (!chose && lang === 'uk' && ukHref) {
    root.style.visibility = 'hidden';
    win.location.replace(ukHref + url.search + url.hash);
  }
}
