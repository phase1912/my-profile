/**
 * The phone menu (MP-SHELL-11) on top of its `<details>`, which already opens and closes
 * without JavaScript. Adds `aria-expanded` to the summary; opening moves focus to the first
 * section; Escape closes it and returns focus to the summary; a tap outside or on the panel's
 * blank ground, Tab past the last section, a choice or widening past 768 px closes it. Does
 * nothing on a page without the menu (no ready section).
 */
export function initMenu(): void {
  const menu = document.querySelector<HTMLDetailsElement>('details[data-menu]');
  const toggle = menu?.querySelector<HTMLElement>('[data-menu-toggle]');
  const panel = menu?.querySelector<HTMLElement>('#phone-menu');
  if (!menu || !toggle || !panel) return;

  const close = (): void => {
    menu.open = false;
  };
  // Closing hides a focused section, and a tap on a blank spot moves focus to <body> after its
  // pointerdown; either way the summary takes focus back. A tap on another control, or Tab
  // away, keeps the focus it gave.
  const refocusIfLost = (): void => {
    setTimeout(() => {
      if (document.activeElement === document.body) toggle.focus();
    });
  };

  toggle.setAttribute('aria-expanded', String(menu.open));
  menu.addEventListener('toggle', () => {
    toggle.setAttribute('aria-expanded', String(menu.open));
    if (menu.open) panel.querySelector<HTMLElement>('a')?.focus();
    else refocusIfLost();
  });
  // A choice closes it; so does a tap on the panel's blank ground, which covers the page.
  panel.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (target === panel || target?.closest('a')) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    close();
    toggle.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (menu.open && !menu.contains(event.target as Node | null)) close();
  });
  // Only a move to a known element outside closes it: Safari reports none for a tap.
  menu.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (menu.open && next && !menu.contains(next)) close();
  });
  window.matchMedia('(min-width: 48rem)').addEventListener('change', (event) => {
    if (event.matches) close();
  });
  // A page restored by Back must not come back with the panel still open.
  window.addEventListener('pageshow', close);
}
