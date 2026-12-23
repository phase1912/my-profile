import { storeChoice, STORAGE_KEYS, type ChoiceStore } from './storage';

type Theme = 'dark' | 'light';

const browserStore = (): ChoiceStore | null => window.localStorage;

/**
 * Gives the theme button the label of what it will do next (MP-SHELL-09). The labels in
 * both directions are rendered into data attributes, so the words stay in the dictionaries.
 */
function labelThemeButton(button: HTMLElement, theme: Theme): void {
  const label = theme === 'dark' ? button.dataset['labelToLight'] : button.dataset['labelToDark'];
  if (label) button.setAttribute('aria-label', label);
}

/** Puts a theme on the page: the attribute the tokens follow and the browser's colour scheme. */
function applyTheme(root: HTMLElement, theme: Theme): void {
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
}

/** The theme stored by the visitor (dark when none); null when storage is blocked. */
function storedTheme(): Theme | null {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.theme) === 'light' ? 'light' : 'dark';
  } catch {
    return null;
  }
}

/**
 * Wires the theme button: it flips the theme and stores it (MP-SHELL-09). A page restored
 * from the back/forward cache re-reads the stored theme, which another page may have changed.
 * The language choice needs no code here: the switch links carry a marker the head script stores.
 */
export function initShell(): void {
  const root = document.documentElement;
  const button = document.querySelector<HTMLElement>('[data-theme-toggle]');
  if (!button) return;
  const current = (): Theme => (root.dataset['theme'] === 'light' ? 'light' : 'dark');
  labelThemeButton(button, current());
  button.addEventListener('click', () => {
    const next: Theme = current() === 'dark' ? 'light' : 'dark';
    applyTheme(root, next);
    storeChoice(browserStore, STORAGE_KEYS.theme, next);
    labelThemeButton(button, next);
  });
  window.addEventListener('pageshow', (event) => {
    const stored = storedTheme();
    if (!event.persisted || stored === null) return;
    applyTheme(root, stored);
    labelThemeButton(button, current());
  });
}
