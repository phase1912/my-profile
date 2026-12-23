/**
 * How the stop-list check reads a file: the texts it matches against, by file kind. Every
 * view keeps the file's line breaks where they were, so a match's line number is the
 * file's own.
 */

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  shy: '\u00AD',
};

/** Decodes HTML and XML character references, so `AT&amp;T` is read as `AT&T`. Never adds lines. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, ref: string) => {
    if (ref.startsWith('#')) {
      const code =
        ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : Number(ref.slice(1));
      const valid = Number.isFinite(code) && code <= 0x10ffff && code !== 10 && code !== 13;
      return valid ? String.fromCodePoint(code) : whole;
    }
    return NAMED[ref.toLowerCase()] ?? whole;
  });
}

/** Decodes JSON's and JavaScript's `\uXXXX` escapes (a build may write Cyrillic or `&` that way). */
export function decodeJsonEscapes(text: string): string {
  return text.replace(/\\u([0-9a-f]{4})/gi, (whole, hex: string) => {
    const code = parseInt(hex, 16);
    return code === 10 || code === 13 ? whole : String.fromCharCode(code);
  });
}

/**
 * Markup with every tag replaced by `between` plus the tag's own line breaks, so
 * `Zebra<span>corp</span>` (between `''`) and `Blue<br>Heron` (between `' '`) read as words.
 */
export function withoutTags(markup: string, between: string): string {
  return markup.replace(/<[^>]*>/g, (tag) => between + tag.replace(/[^\n]/g, ''));
}

/** Markdown's emphasis and code markers dropped (`*`, `_`, `` ` ``, `~`), tags too. */
export function withoutMarkdownMarks(text: string): string {
  return withoutTags(text, '').replace(/[*_`~]/g, '');
}

const MARKUP = ['html', 'htm', 'xml', 'svg', 'rss', 'atom'];
const AUTHORED = ['md', 'mdx', 'astro'];
const ESCAPED = ['json', 'webmanifest', 'js', 'mjs', 'cjs', 'ts', 'css'];
const PLAIN = ['txt', 'yaml', 'yml', 'csv'];

/**
 * The views of a file to match against, by its extension. Markup is read three ways —
 * as written (references decoded), with tags dropped and with tags as spaces — because an
 * entry can be split by a link, an emphasis or a line-break tag. Markdown, MDX and Astro get
 * a fourth view without emphasis and code markers (`Blue *Heron*`, `**Zebra**corp`). JSON,
 * scripts and styles have their escapes decoded. Any other kind returns null unless `anyText`
 * is set (committed files: everything not binary is read as text).
 */
export function textViews(path: string, raw: string, anyText = false): string[] | null {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  const authored = AUTHORED.includes(ext);
  if (MARKUP.includes(ext) || authored) {
    const decoded = decodeEntities(raw);
    const views = [decoded, withoutTags(decoded, ''), withoutTags(decoded, ' ')];
    return authored ? [...views, withoutMarkdownMarks(decoded)] : views;
  }
  if (ESCAPED.includes(ext)) return [decodeJsonEscapes(raw)];
  if (PLAIN.includes(ext)) return [decodeEntities(raw)];
  return anyText ? [decodeEntities(decodeJsonEscapes(raw))] : null;
}
