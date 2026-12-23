/**
 * The owner's private stop list: words that must never appear in public text. The list
 * itself never enters this public repository, and nothing here ever prints an entry — a
 * match is reported by the entry's number (its line in the list), the file and the line.
 */

/** One entry of the stop list: its line number in the list and how it is matched. */
export interface StopEntry {
  number: number;
  pattern: RegExp;
}

/** One place where a stop-list entry was found. The entry's text is deliberately absent. */
export interface StopMatch {
  entry: number;
  file: string;
  line: number;
}

/** The message every missing-list case shares, so CI logs and local runs read alike. */
export const MISSING_MESSAGE = 'stop list missing';

/** Raised when there is no list to check against; the check fails rather than skips. */
export class StopListMissing extends Error {
  constructor(where: string) {
    super(`${MISSING_MESSAGE}: ${where}`);
    this.name = 'StopListMissing';
  }
}

/** Entries of at most this many letters match whole words only, so they do not hit inside others. */
const SHORT_ENTRY = 4;

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Brings a text and the list to one spelling before matching: NFC, typographic apostrophes
 * as `'`, and soft breaks (soft hyphen, zero-width spaces and joiners, word joiner, BOM)
 * dropped, so `Zebra&shy;corp` reads as one word. Never removes a line break.
 */
export function fold(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, '');
}

/**
 * Turns the list's text into entries: one per line, blank lines and lines starting with `#`
 * skipped (`\#` at the start stands for a literal `#`), numbered by their line in the list.
 * Matching ignores case and treats any run of spaces in an entry as any whitespace; an entry
 * of up to four letters matches only as a whole word (letters and digits of any script count
 * as word characters).
 */
export function parseStopList(text: string): StopEntry[] {
  return text.split(/\r?\n/).flatMap((raw, index) => {
    let entry = fold(raw.trim());
    if (entry === '' || entry.startsWith('#')) return [];
    if (entry.startsWith('\\#')) entry = entry.slice(1);
    const body = entry.split(/\s+/).map(escape).join('\\s+');
    const source =
      [...entry].length <= SHORT_ENTRY ? `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])` : body;
    return [{ number: index + 1, pattern: new RegExp(source, 'giu') }];
  });
}

/** Where the check looks for the list: the CI secret (one base64 line) and the local file. */
export interface ListSource {
  /** `STOP_WORDS_B64`: the list file encoded as a single base64 line. */
  encoded: string | undefined;
  ci: boolean;
  readLocal: () => string | null;
  localPath: string;
}

/**
 * The list as text from `STOP_WORDS_B64`. One base64 line, because GitHub masks every line of
 * a multi-line secret on its own in public logs, which would reveal short entries as `***`.
 */
function decodeSecret(encoded: string): string {
  const compact = encoded.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 !== 0) {
    throw new StopListMissing('STOP_WORDS_B64 is not a base64 line (see docs/setup.md)');
  }
  return Buffer.from(compact, 'base64').toString('utf8');
}

/**
 * The stop list to check against. `STOP_WORDS_B64` wins when set; in CI a missing or empty
 * value fails (a fork or a forgotten secret must not pass silently); locally the git-ignored
 * file is read. Throws StopListMissing when there is no entry to check.
 */
export function loadStopList(source: ListSource): StopEntry[] {
  const encoded = source.encoded?.trim() ? source.encoded : null;
  if (encoded === null && source.ci) {
    throw new StopListMissing('set the STOP_WORDS_B64 repository secret (see docs/setup.md)');
  }
  const text = encoded === null ? source.readLocal() : decodeSecret(encoded);
  const entries = text === null ? [] : parseStopList(text);
  if (entries.length === 0) {
    throw new StopListMissing(
      `put one entry per line in ${source.localPath} (git-ignored) or set STOP_WORDS_B64`,
    );
  }
  return entries;
}

/** The line (from 1) of each character index of a text. */
function lineFinder(text: string): (index: number) => number {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  return (index) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if ((starts[mid] ?? 0) <= index) low = mid;
      else high = mid - 1;
    }
    return low + 1;
  };
}

/**
 * Every place an entry occurs, one per entry and line, in reading order. `views` are
 * readings of the same file with the same line breaks (raw, tags dropped, tags as spaces);
 * a match in any of them counts once.
 */
export function findMatches(
  views: string | string[],
  file: string,
  entries: StopEntry[],
): StopMatch[] {
  const seen = new Set<string>();
  const matches: StopMatch[] = [];
  for (const view of typeof views === 'string' ? [views] : views) {
    const text = fold(view);
    const lineOf = lineFinder(text);
    for (const entry of entries) {
      for (const found of text.matchAll(entry.pattern)) {
        const line = lineOf(found.index);
        const key = `${entry.number}:${line}`;
        if (!seen.has(key)) matches.push({ entry: entry.number, file, line });
        seen.add(key);
      }
    }
  }
  return matches.sort((a, b) => a.line - b.line || a.entry - b.entry);
}

/** One report line for a match: never the entry's text, only where it was found. */
export function describeMatch(match: StopMatch): string {
  return `stop-list entry #${match.entry} found in ${match.file}:${match.line}`;
}
