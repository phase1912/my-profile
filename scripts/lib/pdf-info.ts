/**
 * Sets a PDF's document information (title, author, modification date) the way a PDF may be
 * changed after it is written: an incremental update appended to the file, which replaces the
 * information dictionary and leaves every byte before it untouched. Chromium writes the page's
 * `<title>` as the title but no author (MP-PDF-04 asks for both). Plain string work on the
 * classic file Chromium writes, so the build needs no PDF-writing package.
 */

/** A PDF text string: UTF-16BE with its byte-order mark, as hex, so any script survives. */
export function pdfTextString(text: string): string {
  const bytes = Buffer.from(text, 'utf16le').swap16();
  return `<FEFF${bytes.toString('hex').toUpperCase()}>`;
}

/** The last trailer's fields an update must repeat or point back to. */
interface Trailer {
  size: number;
  root: string;
  info: number;
  startxref: number;
}

/** Reads the classic cross-reference trailer Chromium (Skia) writes; throws on another kind. */
function readTrailer(text: string): Trailer {
  const last = text.slice(text.lastIndexOf('trailer'));
  const tail = /^trailer\s*<<([\s\S]*?)>>\s*startxref\s+(\d+)\s+%%EOF\s*$/.exec(last);
  if (!tail) throw new Error('the PDF has no classic trailer at its end');
  const body = tail[1] ?? '';
  const size = /\/Size\s+(\d+)/.exec(body);
  const root = /\/Root\s+(\d+ \d+ R)/.exec(body);
  const info = /\/Info\s+(\d+) 0 R/.exec(body);
  if (!size || !root || !info) throw new Error('the PDF trailer lacks /Size, /Root or /Info');
  return {
    size: Number(size[1]),
    root: root[1] ?? '',
    info: Number(info[1]),
    startxref: Number(tail[2]),
  };
}

/** One entry of a dictionary: `/Key value`, the value a string, a hex string or one token. */
const ENTRY =
  /\/([A-Za-z]+)\s*(\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|[^\s/<>()[\]]+(?:\s+\d+\s+R)?)/g;

/** The existing information entries other than the title, author and modification date. */
function keptEntries(text: string, info: number): string[] {
  const pattern = new RegExp(`(?:^|\\n)${info} 0 obj\\s*<<([\\s\\S]*?)>>\\s*endobj`, 'g');
  // The newest copy wins: an earlier update may have replaced the object already.
  const object = [...text.matchAll(pattern)].at(-1);
  if (!object) throw new Error(`the PDF has no information object ${info}`);
  return [...(object[1] ?? '').matchAll(ENTRY)]
    .filter((entry) => !['Title', 'Author', 'ModDate'].includes(entry[1] ?? ''))
    .map((entry) => `/${entry[1] ?? ''} ${entry[2] ?? ''}`);
}

/** A PDF date for `when`, in UTC: `D:20261224073000+00'00'`. */
export function pdfDate(when: Date): string {
  const digits = when.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  return `(D:${digits}+00'00')`;
}

/**
 * The PDF with `title` and `author` as its document information and `when` as its
 * modification date, appended as an incremental update. Throws when the file is not the classic kind this reader knows, rather than
 * writing a damaged PDF.
 */
export function withDocumentInfo(
  pdf: Buffer,
  title: string,
  author: string,
  when: Date = new Date(),
): Buffer {
  const text = pdf.toString('latin1');
  const trailer = readTrailer(text);
  const entries = [
    `/Title ${pdfTextString(title)}`,
    `/Author ${pdfTextString(author)}`,
    `/ModDate ${pdfDate(when)}`,
    ...keptEntries(text, trailer.info),
  ];
  const lead = pdf[pdf.length - 1] === 0x0a ? '' : '\n';
  const objectAt = pdf.length + lead.length;
  const object = `${trailer.info} 0 obj\n<<${entries.join('\n')}>>\nendobj\n`;
  const xrefAt = objectAt + Buffer.byteLength(object, 'latin1');
  const update = [
    lead,
    object,
    `xref\n${trailer.info} 1\n${String(objectAt).padStart(10, '0')} 00000 n \n`,
    `trailer\n<</Size ${trailer.size}\n/Root ${trailer.root}\n/Info ${trailer.info} 0 R`,
    `\n/Prev ${trailer.startxref}>>\nstartxref\n${xrefAt}\n%%EOF\n`,
  ].join('');
  return Buffer.concat([pdf, Buffer.from(update, 'latin1')]);
}
