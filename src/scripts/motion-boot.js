/**
 * The typing animation's switch (MP-HOME-03, -04, -17), inlined just before the home hero (see
 * head.ts), so the hero's first paint already knows: it marks <html> with `data-motion` unless
 * reduced motion is asked for, and the stylesheet animates only under that mark. Without it the
 * words stand still. Plain browser JS: it cannot wait for a bundle.
 *
 * @param {Window} win the page's window
 */
export function motionBoot(win) {
  const reduce = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)').matches : true;
  if (!reduce) win.document.documentElement.setAttribute('data-motion', '');
}
