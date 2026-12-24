/**
 * Reads where each heading landed in a PDF that Chromium printed with `outline: true`: the
 * outline (bookmarks) holds one entry per heading with its page and its top on that page.
 * Only what the print tests need: Chromium writes plain (uncompressed) dictionaries for the
 * outline and one flat page list, which this reader checks rather than assumes.
 */

/** One heading of the printed page. */
export interface PrintedHeading {
  title: string;
  /** 1-based page number. */
  page: number;
  /** Distance from the top of the paper, in CSS pixels (1 pt = 4/3 px). */
  top: number;
}

const A4_HEIGHT_PT = 841.89;

/** A PDF string: `(literal)` (brackets inside escaped) or `<FEFF…>` UTF-16BE hex. */
function decode(raw: string): string {
  if (raw.startsWith('(')) return raw.slice(1, -1).replace(/\\([()\\])/g, '$1');
  const hex = raw.slice(1, -1);
  const bytes = Buffer.from(hex.startsWith('FEFF') ? hex.slice(4) : hex, 'hex');
  return bytes.swap16().toString('utf16le');
}

/** Every outline entry of `pdf`, in reading order (page, then top to bottom). */
export function printedHeadings(pdf: Buffer): PrintedHeading[] {
  const text = pdf.toString('latin1');
  const pagesNode = /\/Type\s*\/Pages\s*\/Count\s*(\d+)\s*\/Kids\s*\[([^\]]*)\]/.exec(text);
  if (!pagesNode) throw new Error('no flat page list in the PDF');
  const kids = [...(pagesNode[2] ?? '').matchAll(/(\d+) 0 R/g)].map((match) => match[1]);
  if (kids.length !== Number(pagesNode[1])) throw new Error('the page list is not flat');
  const headings: PrintedHeading[] = [];
  for (const [, body = ''] of text.matchAll(/\d+ 0 obj\s*<<((?:(?!endobj)[\s\S])*?)>>\s*endobj/g)) {
    const title = /\/Title\s*(\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f]*>)/.exec(body);
    const dest = /\/Dest\s*\[(\d+) 0 R \/XYZ [\d.]+ ([\d.]+)/.exec(body);
    if (!title || !dest) continue;
    headings.push({
      title: decode(title[1] ?? '')
        .replace(/\s+/g, ' ')
        .trim(),
      page: kids.indexOf(dest[1]) + 1,
      top: ((A4_HEIGHT_PT - Number(dest[2])) * 4) / 3,
    });
  }
  return headings.sort((a, b) => a.page - b.page || a.top - b.top);
}
