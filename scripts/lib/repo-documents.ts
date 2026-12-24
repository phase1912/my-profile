import { git, gitText } from './repo-text.ts';

/**
 * Documents in git, for the stop-list check (MP-PDF-05): a PDF, an office or an e-book file has
 * words that cannot be read as text, the site's PDFs are build products, and the CV copy with
 * the phone must never reach this public repository. A file is a document by its name or, for
 * a PDF, by its first bytes (`%PDF-`), so renaming it does not hide it.
 */

/** Names of documents: PDF, office and e-book files. */
export const DOCUMENT = /\.(pdf|docx?|odt|ods|odp|rtf|pages|numbers|key|xlsx?|pptx?|epub)$/i;

/** A document somewhere git holds it, and where: a commit, the tip or the index. */
export interface TrackedDocument {
  where: string;
  path: string;
}

/** One file git holds: where, its path and its blob. */
interface Entry {
  where: string;
  path: string;
  sha: string;
}

const splitZ = (out: string): string[] => out.split('\0').filter((part) => part !== '');

/** The blobs among `shas` whose bytes start as a PDF's do (`%PDF-`). */
function pdfBlobs(cwd: string, shas: string[]): Set<string> {
  const unique = [...new Set(shas)];
  if (unique.length === 0) return new Set();
  const out = git(['cat-file', '--batch'], cwd, `${unique.join('\n')}\n`);
  const found = new Set<string>();
  let offset = 0;
  for (const sha of unique) {
    const headerEnd = out.indexOf(0x0a, offset);
    const [, type = '', size = '0'] = out.subarray(offset, headerEnd).toString('utf8').split(' ');
    const start = headerEnd + 1;
    if (type === 'blob' && out.subarray(start, start + 5).toString('latin1') === '%PDF-')
      found.add(sha);
    offset = start + Number(size) + 1;
  }
  return found;
}

/** The files a `--raw -z` listing names (`:old new oldsha sha status\0path\0`). */
function rawEntries(out: string, where: string): Entry[] {
  const parts = splitZ(out);
  const entries: Entry[] = [];
  parts.forEach((part, index) => {
    const meta = /^:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) [A-Z]/.exec(part.trim());
    const path = parts[index + 1];
    if (meta?.[1] && path) entries.push({ where, path, sha: meta[1] });
  });
  return entries;
}

/** The files of the tree of `tip`. */
function treeEntries(cwd: string, tip: string): Entry[] {
  return splitZ(gitText(['ls-tree', '-r', '-z', tip], cwd)).flatMap((record) => {
    const match = /^\d+ blob ([0-9a-f]+)\t(.+)$/s.exec(record);
    return match?.[1] && match[2] ? [{ where: tip, path: match[2], sha: match[1] }] : [];
  });
}

/**
 * Every file each commit of `revisions` adds, renames counted as adds (`--no-renames`), so a
 * document renamed in and deleted later is still seen in the commit that brought it.
 */
function addedEntries(cwd: string, revisions: string[]): Entry[] {
  const log = gitText(
    [
      'log',
      '--no-renames',
      '--diff-filter=A',
      '--raw',
      '--no-abbrev',
      '-z',
      '--format=%x1e%h',
      ...revisions,
    ],
    cwd,
  );
  return log
    .split('\x1e')
    .filter(Boolean)
    .flatMap((record) => {
      const id = record.split(/[\n\0]/)[0] ?? '';
      return rawEntries(record.slice(id.length), `commit ${id}`);
    });
}

/**
 * Every document in the tree of `tip`, staged in the index (`staged`), or added by a commit
 * of `revisions` — by name, or by a PDF's first bytes under any name. Each fails the check.
 */
export function trackedDocuments(
  cwd: string,
  sources: { tip?: string | undefined; staged?: boolean; revisions?: string[] | null },
): TrackedDocument[] {
  const entries: Entry[] = [];
  if (sources.tip) entries.push(...treeEntries(cwd, sources.tip));
  if (sources.staged) {
    const staged = gitText(
      ['diff', '--cached', '--raw', '--no-abbrev', '-z', '--no-renames', '--diff-filter=ACM'],
      cwd,
    );
    entries.push(...rawEntries(staged, 'staged'));
  }
  if (sources.revisions) entries.push(...addedEntries(cwd, sources.revisions));
  const pdfs = pdfBlobs(
    cwd,
    entries.filter((entry) => !DOCUMENT.test(entry.path)).map((entry) => entry.sha),
  );
  return entries
    .filter((entry) => DOCUMENT.test(entry.path) || pdfs.has(entry.sha))
    .map(({ where, path }) => ({ where, path }));
}
