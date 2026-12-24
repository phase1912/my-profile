import type { Page } from '@playwright/test';
import { listFiles } from '../scripts/lib/files';
import { pathIn } from '../src/i18n';

/**
 * What the epic's last scenario ("every page, every width") reads on each page it opens: the
 * built pages as addresses, and the problems a visitor would see on one of them — sideways
 * scroll, placeholder or missing text, words in the wrong language. Problems are returned, not
 * thrown, so one run lists every page, theme and width that fails.
 */

/** One address of the built site and the status the host answers it with. */
export interface Address {
  path: string;
  status: number;
}

/** Unknown addresses in each language, where the host serves `404.html`. */
const UNKNOWN = ['/no-such-page/', '/uk/no-such-page/'];

/**
 * Every page of the build as the address a visitor opens: `cv/index.html` → `/cv/`, and the
 * 404 page under an unknown address of each language (it is never opened by its file name).
 */
export function builtAddresses(root = 'dist'): Address[] {
  return listFiles(root, root)
    .filter((file) => file.endsWith('.html'))
    .flatMap((file) =>
      file === '404.html'
        ? UNKNOWN.map((path) => ({ path, status: 404 }))
        : [{ path: `/${file.replace(/(^|\/)index\.html$/, '$1')}`, status: 200 }],
    );
}

/** Pages without their twin in the other language (the 404 speaks both and has none). */
export function missingTwins(addresses: Address[]): string[] {
  const pages = addresses.filter((address) => address.status === 200).map(({ path }) => path);
  return pages.flatMap((path) => {
    const twin = pathIn(path, path.startsWith('/uk/') ? 'en' : 'uk');
    return pages.includes(twin) ? [] : [`${path} has no twin ${twin}`];
  });
}

/** A piece of text the visitor can meet, the language its element is marked with, and where. */
interface Piece {
  text: string;
  lang: string;
  where: string;
  /** An address (href, src) rather than words: checked for placeholders, not for language. */
  address: boolean;
}

/** Every text node of the body and every worded attribute, the title and the description. */
function textPieces(page: Page): Promise<Piece[]> {
  return page.evaluate(() => {
    const pieces: Piece[] = [];
    const langOf = (el: Element): string => el.closest('[lang]')?.getAttribute('lang') ?? '';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script, style, template, noscript')) continue;
      const where = parent.tagName.toLowerCase();
      pieces.push({ text: node.textContent ?? '', lang: langOf(parent), where, address: false });
    }
    const names = ['alt', 'aria-label', 'title', 'placeholder', 'href', 'src'];
    for (const el of document.querySelectorAll(names.map((name) => `body [${name}]`).join())) {
      for (const name of names) {
        const text = el.getAttribute(name);
        const where = `${el.tagName.toLowerCase()}[${name}]`;
        const address = name === 'href' || name === 'src';
        if (text !== null) pieces.push({ text, lang: langOf(el), where, address });
      }
    }
    const root = document.documentElement;
    const description = document.querySelector('meta[name="description"]')?.getAttribute('content');
    pieces.push({ text: document.title, lang: root.lang, where: 'title', address: false });
    if (typeof description === 'string') {
      pieces.push({ text: description, lang: root.lang, where: 'description', address: false });
    }
    return pieces;
  });
}

/** Text a template left unfilled or a draft left behind. */
const PLACEHOLDERS: [RegExp, string][] = [
  [/\bundefined\b/, 'undefined'],
  [/\bnull\b/, 'null'],
  [/\bNaN\b/, 'NaN'],
  [/\[object \w+\]/, '[object …]'],
  [/\{\s*\w+\s*\}/, 'an unfilled {token}'],
  [/\b(TODO|FIXME)\b/i, 'a TODO'],
  [/\b(lorem|ipsum)\b/i, 'lorem ipsum'],
];
const CYRILLIC = /[\u0400-\u04ff]/g;
const LATIN = /[a-z]/gi;
/** Three lowercase Latin words in a row: prose, not a product name or a stack line. */
const ENGLISH_PROSE = /\b[a-z]+(?: [a-z]+){2,}\b/;

/** One piece's problems: a placeholder, Cyrillic in English, English prose in Ukrainian. */
function pieceProblems(piece: Piece): string[] {
  const shown = `${piece.where} "${piece.text.trim().slice(0, 60)}"`;
  const problems = PLACEHOLDERS.filter(([pattern]) => pattern.test(piece.text)).map(
    ([, label]) => `${label} in ${shown}`,
  );
  if (piece.address) return problems;
  const cyrillic = CYRILLIC.test(piece.text);
  // A global pattern's test() moves its lastIndex; the next piece must start from the top.
  CYRILLIC.lastIndex = 0;
  if (piece.lang === 'en' && cyrillic) problems.push(`Cyrillic in English ${shown}`);
  if (piece.lang === 'uk' && !cyrillic && ENGLISH_PROSE.test(piece.text)) {
    problems.push(`English words in Ukrainian ${shown}`);
  }
  return problems;
}

/**
 * Placeholders anywhere; Cyrillic in any English text; in Ukrainian text (by the `lang` of its
 * element, so the 404's Ukrainian half and the `укр` link count as Ukrainian) no untranslated
 * English prose, and Cyrillic above Latin overall — Ukrainian pages keep Latin product names
 * and stack lines, never English sentences.
 */
function wordingProblems(pieces: Piece[]): string[] {
  const problems = pieces.flatMap(pieceProblems);
  const ukrainian = pieces
    .filter((piece) => piece.lang === 'uk' && !piece.address)
    .map((piece) => piece.text)
    .join(' ');
  const cyrillic = ukrainian.match(CYRILLIC)?.length ?? 0;
  const latin = ukrainian.match(LATIN)?.length ?? 0;
  if (ukrainian.trim() && cyrillic <= latin) {
    problems.push(`Ukrainian text is mostly Latin (${cyrillic} Cyrillic, ${latin} Latin letters)`);
  }
  return problems;
}

/** Headings, links and controls with nothing to read or announce; a page without a heading. */
function unnamedProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const named = (el: Element): boolean =>
      Boolean(
        el.textContent?.trim() ||
        el.getAttribute('aria-label')?.trim() ||
        el.querySelector('img[alt]:not([alt=""])'),
      );
    const empty = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, a, button, summary')]
      .filter((el) => !named(el))
      .map((el) => `nothing to read in ${el.outerHTML.slice(0, 80)}`);
    const title = document.querySelector('main h1');
    const shown = title instanceof HTMLElement && title.checkVisibility() && title.innerText.trim();
    return shown ? empty : [...empty, 'no visible h1 in main'];
  });
}

/** How far the open page scrolls sideways at its width, measured once its fonts are in. */
export function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    return document.documentElement.scrollWidth - window.innerWidth;
  });
}

/** Everything a visitor would find wrong on the open page, each problem named once. */
export async function pageProblems(page: Page): Promise<string[]> {
  const overflow = await sidewaysScroll(page);
  return [
    ...(overflow > 0 ? [`scrolls sideways by ${overflow}px`] : []),
    ...wordingProblems(await textPieces(page)),
    ...(await unnamedProblems(page)),
  ];
}

/**
 * The shape of the open page's content: how many headings, paragraphs, list items, links,
 * terms and pictures `main` holds. Twins share it, so text missing in one language shows.
 */
export function contentShape(page: Page): Promise<string> {
  return page.evaluate(() =>
    ['h1', 'h2', 'h3', 'h4', 'p', 'li', 'a', 'dt', 'dd', 'img', 'section']
      .map((tag) => `${tag}:${document.querySelectorAll(`main ${tag}`).length}`)
      .join(' '),
  );
}

/** English pages whose Ukrainian twin holds a different shape of content (see contentShape). */
export function twinShapeProblems(shapes: Map<string, string>): string[] {
  return [...shapes].flatMap(([path, shape]) => {
    const twin = path.startsWith('/uk/') ? undefined : shapes.get(pathIn(path, 'uk'));
    return twin === undefined || twin === shape
      ? []
      : [`${path} holds ${shape}; its twin ${pathIn(path, 'uk')} holds ${twin}`];
  });
}
