/** How long `copied` (or the failure) stays on the button before it says `copy link` again. */
const RESET_MS = 2000;

/**
 * `copy link` on a post (MP-POST-07): a click puts the post's canonical address (the button's
 * `data-address`, built from the site's public address like the LinkedIn link) on the clipboard,
 * the button says `copied` for two seconds and the polite status line says it for a screen
 * reader. A refused write says `couldn't copy` the same way, never nothing. Where the browser
 * has no clipboard the button is hidden (`data-unavailable`), so it never offers what it cannot
 * do. The button is drawn only with JavaScript (`data-js`) in the first place.
 */
export function initCopyLink(win: Window = window): void {
  const button = win.document.querySelector<HTMLButtonElement>('[data-copy-link]');
  if (!button) return;
  if (!win.navigator.clipboard) {
    button.setAttribute('data-unavailable', '');
    return;
  }
  const status = win.document.querySelector<HTMLElement>('[data-copy-status]');
  const label = button.textContent ?? '';
  const say = (text: string): void => {
    button.textContent = text;
    if (status) status.textContent = text;
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      button.textContent = label;
      if (status) status.textContent = '';
    }, RESET_MS);
  };
  let timer: number | undefined;
  button.addEventListener('click', () => {
    const address = button.dataset['address'] ?? win.location.href;
    win.navigator.clipboard.writeText(address).then(
      () => say(button.dataset['copied'] ?? label),
      () => say(button.dataset['failed'] ?? label),
    );
  });
}
