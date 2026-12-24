import { readFileSync } from 'node:fs';

/** The site's languages, as `src/i18n/index.ts` names them; English is the reference. */
export const LANGUAGES = ['en', 'uk'] as const;
export type Language = (typeof LANGUAGES)[number];

/** One gap the language check found: which file and which key or entry lacks a language. */
export interface Gap {
  file: string;
  key: string;
  problem: 'missing' | 'empty' | 'extra' | 'different shape' | 'different value';
}

/**
 * The CV's fields that are data or names, not words: equal in every language. An `id` or a
 * language `code` that differs means items are in another order (or another item stands
 * there); a date, period, address, technology or skill keyword that differs means the two
 * CVs tell different facts. A list's name (`technologies`) covers every item in it.
 */
export const CV_SAME_FIELDS: ReadonlySet<string> = new Set([
  'id',
  'code',
  'technologies',
  'keywords',
  'startDate',
  'endDate',
  'period',
  'careerStart',
  'lastModified',
  'countryCode',
  'email',
  'url',
  'network',
  'username',
]);

/**
 * A project's fields that are data or names (MP-PROJECT-11): its place in the index, name,
 * status tone, ids, links, pictures, milestone dates, both stack lists, the tree's kind,
 * folders and column, the media's kind and a diagram's segment colours. Words (status, texts,
 * labels, notes, alt texts) are translated; everything here must be the same in both files.
 */
export const PROJECT_SAME_FIELDS: ReadonlySet<string> = new Set([
  'order',
  'name',
  'tone',
  'id',
  'url',
  'image',
  'date',
  'stack',
  'listing',
  'column',
  'path',
  'kind',
]);

/**
 * Must-be-equal fields per content entry; other entries have none. In a key, `*` stands for
 * one path segment: the language, or a project's file name.
 */
export const SAME_FIELDS: Readonly<Record<string, ReadonlySet<string>>> = {
  'src/content/cv/*.json': CV_SAME_FIELDS,
  'src/content/projects/*/*.json': PROJECT_SAME_FIELDS,
};

/**
 * The must-be-equal fields of an entry: those of the first key that matches it, else none.
 * Keys hold only letters, dots, dashes, slashes and `*`.
 */
export function sameFieldsFor(
  entry: string,
  table: Readonly<Record<string, ReadonlySet<string>>>,
): ReadonlySet<string> {
  const matches = (pattern: string): boolean => {
    const parts = pattern.split('*').map((part) => part.replaceAll('.', '\\.'));
    return new RegExp(`^${parts.join('[^/]+')}$`).test(entry);
  };
  const found = Object.keys(table).find(matches);
  return found === undefined ? new Set() : (table[found] ?? new Set());
}

/** Whether a leaf's key path is one of `same`: its own name, or the name of its list. */
function isFixed(key: string, same: ReadonlySet<string>): boolean {
  const parts = key.split('.');
  const last = parts.at(-1) ?? '';
  return same.has(last) || (/^\d+$/.test(last) && same.has(parts.at(-2) ?? ''));
}

type Tree = Record<string, unknown>;

const isTree = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isBlank = (value: unknown): boolean => typeof value === 'string' && value.trim() === '';

/**
 * Compares a translation with the reference, key by key (MP-SHELL-16): a key of the
 * reference the translation lacks, an empty string in the translation, a key only it
 * has, and a value of another kind (text where the reference has a group) are gaps. Arrays
 * are compared item by item, so a missing or extra item is named by its index; functions
 * count as present. A leaf whose key (or whose list's key) is in `same` must equal the
 * reference's value (ids keep items in the same order). `file` names the translation. Comparing the reference with
 * itself finds its own empty strings.
 */
export function compareTrees(
  reference: unknown,
  translation: unknown,
  file: string,
  same: ReadonlySet<string> = new Set(),
): Gap[] {
  const gaps: Gap[] = [];
  const compareLeaf = (ref: unknown, other: unknown, key: string): void => {
    if (typeof ref !== typeof other) gaps.push({ file, key, problem: 'different shape' });
    else if (ref !== other && isFixed(key, same)) {
      gaps.push({ file, key, problem: 'different value' });
    }
  };
  const walk = (ref: unknown, other: unknown, key: string): void => {
    if (other === undefined) return void gaps.push({ file, key, problem: 'missing' });
    if (isBlank(other)) return void gaps.push({ file, key, problem: 'empty' });
    if (Array.isArray(ref) || isTree(ref)) {
      if (Array.isArray(ref) !== Array.isArray(other) || !(isTree(other) || Array.isArray(other))) {
        return void gaps.push({ file, key, problem: 'different shape' });
      }
      const refKeys = Object.keys(ref);
      const otherKeys = Object.keys(other);
      for (const name of refKeys) {
        walk((ref as Tree)[name], (other as Tree)[name], key ? `${key}.${name}` : name);
      }
      for (const name of otherKeys.filter((n) => !refKeys.includes(n))) {
        gaps.push({ file, key: key ? `${key}.${name}` : name, problem: 'extra' });
      }
      return;
    }
    compareLeaf(ref, other, key);
  };
  walk(reference, translation, '');
  return gaps;
}

/**
 * Content that may exist in one language only: a post (MP-POST-10) is listed in both languages
 * and opens in its own, so a post file without a twin is no gap. Each file is still checked
 * for being empty.
 */
export const ONE_LANGUAGE_ENTRIES: readonly string[] = ['src/content/posts/'];

/** A content file and the entry it belongs to once its language marker is taken out. */
export interface ContentFile {
  path: string;
  entry: string;
  language: Language | null;
}

const LANGUAGE_DIR = new RegExp(`(^|/)(${LANGUAGES.join('|')})/`);
const LANGUAGE_STEM = new RegExp(`(^|[./])(${LANGUAGES.join('|')})(\\.[^./]+)$`);

/**
 * Where a content file's language is written: a folder named by the language
 * (`cv/uk/jobs.md`), the file name (`cv/uk.json`) or its last part before the extension
 * (`posts/hello.uk.md`). A file with none of these is language-neutral (data without words).
 */
export function classify(path: string): ContentFile {
  const dir = LANGUAGE_DIR.exec(path);
  if (dir?.[2]) {
    return { path, entry: path.replace(LANGUAGE_DIR, '$1*/'), language: dir[2] as Language };
  }
  const stem = LANGUAGE_STEM.exec(path);
  if (stem?.[2]) {
    return { path, entry: path.replace(LANGUAGE_STEM, '$1*$3'), language: stem[2] as Language };
  }
  return { path, entry: path, language: null };
}

/** What the content check found: the gaps, and the files it treated as language-neutral. */
export interface ContentReport {
  gaps: Gap[];
  neutral: string[];
}

/**
 * Checks every entry under the content folder (MP-SHELL-16): each exists in every language
 * and none is empty; JSON entries are compared key by key and item by item with the English
 * one, and the fields `sameFields` names for the entry (the CV's ids, dates, names) must be
 * equal. Entries under a `oneLanguage` prefix (the posts) need no twin. `read` returns a
 * file's text (tests pass fixtures through the same reader).
 */
export function checkContent(
  files: string[],
  read: (path: string) => string,
  sameFields: Readonly<Record<string, ReadonlySet<string>>> = SAME_FIELDS,
  oneLanguage: readonly string[] = ONE_LANGUAGE_ENTRIES,
): ContentReport {
  const classified = files.map(classify);
  const gaps: Gap[] = [];
  const byEntry = new Map<string, Map<Language, string>>();
  for (const file of classified) {
    if (file.language === null) continue;
    const versions = byEntry.get(file.entry) ?? new Map<Language, string>();
    versions.set(file.language, file.path);
    byEntry.set(file.entry, versions);
  }
  for (const [entry, versions] of byEntry) {
    for (const language of LANGUAGES) {
      const path = versions.get(language);
      if (path === undefined) {
        if (oneLanguage.some((prefix) => entry.startsWith(prefix))) continue;
        gaps.push({
          file: entry.replace('*', language),
          key: '(the whole entry)',
          problem: 'missing',
        });
      } else if (read(path).trim() === '') {
        gaps.push({ file: path, key: '(the whole entry)', problem: 'empty' });
      }
    }
    gaps.push(...compareJson(versions, read, sameFieldsFor(entry, sameFields)));
  }
  return { gaps, neutral: classified.filter((f) => f.language === null).map((f) => f.path) };
}

/**
 * Key-by-key, item-by-item comparison of a JSON entry's translations with its English
 * version; the entry's fields in `same` must match exactly.
 */
function compareJson(
  versions: Map<Language, string>,
  read: (path: string) => string,
  same: ReadonlySet<string>,
): Gap[] {
  const reference = versions.get('en');
  if (reference === undefined || !reference.endsWith('.json')) return [];
  const parse = (path: string): unknown => {
    const text = read(path);
    return text.trim() === '' ? undefined : (JSON.parse(text) as unknown);
  };
  const english = parse(reference);
  if (english === undefined) return [];
  return LANGUAGES.flatMap((language) => {
    const path = versions.get(language);
    const translation = path === undefined ? undefined : parse(path);
    return path === undefined || translation === undefined
      ? []
      : compareTrees(english, translation, path, same);
  });
}

/** Reads a UTF-8 text file; the checks' default reader. */
export const readText = (path: string): string => readFileSync(path, 'utf8');

const PHRASES: Record<Gap['problem'], string> = {
  missing: 'is missing',
  empty: 'is empty',
  extra: 'is not in English',
  'different shape': 'has a different shape than in English',
  'different value': 'differs from English (it must be the same in every language)',
};

/** One line of the report for a gap, e.g. `src/i18n/uk.ts: footer.email is missing`. */
export function describeGap(gap: Gap): string {
  return `${gap.file}: ${gap.key || '(root)'} ${PHRASES[gap.problem]}`;
}
