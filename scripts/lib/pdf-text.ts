/**
 * The text of a PDF, page by page, read with Mozilla's pdf.js — the build writes it beside
 * each CV PDF for the stop-list check, and the tests read the PDFs with it (MP-PDF-02, -03).
 * Loaded on demand, so nothing imports pdf.js unless it reads a PDF.
 */

/** One line of a page as pdf.js lays it out, with where it starts on the page. */
export interface PdfLine {
  text: string;
  /** Distance of the baseline from the top of the page, in points. */
  top: number;
  /** Distance from the page's left edge, in points. */
  left: number;
  /** The line's width, in points. */
  width: number;
  /** The size of its first piece's type, in points. */
  size: number;
}

/** One page: its size in points and its lines in reading order. */
export interface PdfPage {
  width: number;
  height: number;
  lines: PdfLine[];
}

interface TextItem {
  str: string;
  hasEOL: boolean;
  transform: number[];
  width: number;
}

/** Whether a line is letter-spaced (the name, the section heads): mostly one-letter words. */
function isTracked(text: string): boolean {
  const words = text.trim().split(/\s+/);
  return words.length >= 3 && words.filter((word) => word.length <= 2).length >= words.length * 0.8;
}

/**
 * A letter-spaced line's real words. pdf.js reads every gap between tracked letters as a
 * space; a word space is the space glyph plus the tracking, so only a gap more than twice the
 * narrowest one is kept.
 */
function untrack(items: TextItem[]): string {
  const gaps = items.filter((item) => item.str === ' ').map((item) => item.width);
  const narrow = gaps.length > 0 ? Math.min(...gaps) : 0;
  return items
    .map((item) => (item.str === ' ' ? (item.width > narrow * 2 ? ' ' : '') : item.str))
    .map((piece) => (piece === ' ' ? piece : piece.replace(/ /g, '')))
    .join('');
}

/** One line from its pieces: as pdf.js reads it, or its real words when letter-spaced. */
function lineOf(items: TextItem[], height: number): PdfLine {
  const first = items[0];
  const left = first?.transform[4] ?? 0;
  const last = items.at(-1);
  const raw = items.map((item) => item.str).join('');
  return {
    text: isTracked(raw) ? untrack(items) : raw,
    top: height - (first?.transform[5] ?? 0),
    left,
    size: Math.hypot(first?.transform[0] ?? 0, first?.transform[1] ?? 0),
    width: last ? (last.transform[4] ?? 0) + last.width - left : 0,
  };
}

/** Joins pdf.js's text pieces into lines: a piece that ends a line closes it. */
function linesOf(items: TextItem[], height: number): PdfLine[] {
  const lines: PdfLine[] = [];
  let current: TextItem[] = [];
  for (const item of items) {
    if (item.str !== '' || !item.hasEOL) current.push(item);
    if (item.hasEOL && current.length > 0) {
      lines.push(lineOf(current, height));
      current = [];
    }
  }
  if (current.length > 0) lines.push(lineOf(current, height));
  return lines.filter((line) => line.text.trim() !== '');
}

type PdfDocument = Awaited<
  ReturnType<typeof import('pdfjs-dist/legacy/build/pdf.mjs').getDocument>['promise']
>;

/** Opens `pdf` with pdf.js, runs `read` on it and always releases it, even when opening fails. */
async function withDocument<T>(
  pdf: Uint8Array,
  read: (doc: PdfDocument) => Promise<T>,
): Promise<T> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(pdf), verbosity: 0 });
  try {
    return await read(await task.promise);
  } finally {
    await task.destroy();
  }
}

/** Every page of `pdf` with its lines of text. Throws when pdf.js cannot open the file. */
export function readPdf(pdf: Uint8Array): Promise<PdfPage[]> {
  return withDocument(pdf, async (doc) => {
    const pages: PdfPage[] = [];
    for (let number = 1; number <= doc.numPages; number += 1) {
      const page = await doc.getPage(number);
      const { width, height } = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = content.items.flatMap((item) => ('str' in item ? [item] : []));
      pages.push({ width, height, lines: linesOf(items, height) });
    }
    return pages;
  });
}

/** A PDF's document information: the title and author a reader's viewer shows. */
export function readPdfInfo(pdf: Uint8Array): Promise<{ title: string; author: string }> {
  return withDocument(pdf, async (doc) => {
    const { info } = await doc.getMetadata();
    const fields = info as { Title?: string; Author?: string };
    return { title: fields.Title ?? '', author: fields.Author ?? '' };
  });
}

/** Every link of `pdf`: its page and the address it opens. */
export function readPdfLinks(pdf: Uint8Array): Promise<{ page: number; url: string }[]> {
  return withDocument(pdf, async (doc) => {
    const links: { page: number; url: string }[] = [];
    for (let number = 1; number <= doc.numPages; number += 1) {
      const annotations = (await (await doc.getPage(number)).getAnnotations()) as {
        url?: string;
      }[];
      for (const { url } of annotations) if (url) links.push({ page: number, url });
    }
    return links;
  });
}

/** One bookmark of the PDF's outline and the bookmarks under it. */
export interface PdfBookmark {
  title: string;
  items: PdfBookmark[];
}

/** The PDF's bookmarks (its outline) as a tree; empty when it has none. */
export function readPdfOutline(pdf: Uint8Array): Promise<PdfBookmark[]> {
  type Node = { title: string; items: Node[] };
  const tree = (nodes: Node[]): PdfBookmark[] =>
    nodes.map((node) => ({ title: node.title, items: tree(node.items) }));
  return withDocument(pdf, async (doc) => tree(((await doc.getOutline()) ?? []) as Node[]));
}

/** The whole text of `pdf`, a line per line and a blank line between pages. */
export async function pdfText(pdf: Uint8Array): Promise<string> {
  const pages = await readPdf(pdf);
  return pages.map((page) => page.lines.map((line) => line.text).join('\n')).join('\n\n');
}

/**
 * Everything a reader of `pdf` can see, for the stop-list check (MP-PDF-02): the text of the
 * pages, then the addresses its links open, its title and author, and its bookmarks.
 */
export async function pdfPublicText(pdf: Uint8Array): Promise<string> {
  const flat = (items: PdfBookmark[]): string[] =>
    items.flatMap((item) => [item.title, ...flat(item.items)]);
  const info = await readPdfInfo(pdf);
  return [
    await pdfText(pdf),
    (await readPdfLinks(pdf)).map((link) => link.url).join('\n'),
    `${info.title}\n${info.author}`,
    flat(await readPdfOutline(pdf)).join('\n'),
  ].join('\n\n');
}
