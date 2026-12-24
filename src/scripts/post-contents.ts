/** How far down the window, as a share of its height, a heading must have passed to be current. */
const LINE = 0.3;

/**
 * The heading the reader is in: the last one whose top has passed the line, the first one
 * before any has, the last one at the very bottom of the page (where a short last section
 * could never reach the line). `tops` are the headings' distances from the window's top.
 */
export function currentIndex(tops: number[], line: number, atBottom: boolean): number {
  if (tops.length === 0) return -1;
  if (atBottom) return tops.length - 1;
  let current = 0;
  tops.forEach((top, index) => {
    if (top <= line) current = index;
  });
  return current;
}

/**
 * `on this page` while scrolling (MP-POST-06): the link of the heading the reader is in carries
 * `aria-current="true"` (the stylesheet draws it in the accent). An IntersectionObserver wakes
 * the check as headings cross the line; a scroll listener (once per frame) adds the one case the
 * observer cannot see, the page's very bottom. Clicks on the links work as plain anchors
 * without this script, and the stylesheet's smooth scrolling is off with reduced motion.
 */
export function initContents(win: Window = window): void {
  const doc = win.document;
  const links = [...doc.querySelectorAll<HTMLAnchorElement>('[data-contents-link]')];
  const headings = links
    .map((link) => doc.getElementById(decodeURIComponent(link.hash.slice(1))))
    .filter((heading): heading is HTMLElement => heading !== null);
  if (headings.length === 0 || headings.length !== links.length) return;
  const mark = (): void => {
    const atBottom = win.innerHeight + win.scrollY >= doc.documentElement.scrollHeight - 2;
    const tops = headings.map((heading) => heading.getBoundingClientRect().top);
    const at = currentIndex(tops, win.innerHeight * LINE, atBottom);
    links.forEach((link, index) => {
      if (index === at) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const observer = new IntersectionObserver(mark, {
    rootMargin: `0px 0px -${100 - LINE * 100}% 0px`,
    threshold: [0, 1],
  });
  headings.forEach((heading) => observer.observe(heading));
  let frame = 0;
  win.addEventListener(
    'scroll',
    () => {
      win.cancelAnimationFrame(frame);
      frame = win.requestAnimationFrame(mark);
    },
    { passive: true },
  );
  win.addEventListener('hashchange', mark);
  mark();
}
