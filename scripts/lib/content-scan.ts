import { existsSync, readFileSync, statSync } from 'node:fs';
import { listFiles } from './files.ts';
import {
  addedLines,
  commitMessages,
  looksBinary,
  treeFiles,
  uncommittedFiles,
} from './repo-text.ts';
import { sidecarText } from './pdf-sidecar.ts';
import { trackedDocuments } from './repo-documents.ts';
import { findMatches, type StopEntry, type StopMatch } from './stop-list.ts';
import { textViews } from './text-views.ts';

/**
 * The sources the stop-list check reads, each pushing its findings into one Scan. Every
 * finding names where (file, commit or text) and the line; none carries the entry itself.
 */

/** Findings, problems that fail the check, and how many texts were read. */
export interface Scan {
  entries: StopEntry[];
  matches: StopMatch[];
  problems: string[];
  count: number;
}

/** Binary files with no text to read: raster images and fonts. Everything else is scanned. */
const NO_WORDS = /\.(woff2?|ttf|otf|png|jpe?g|webp|avif|gif|ico)$/i;
/**
 * The built `_headers` is skipped: its CSP hashes are random base64 that would make a short
 * entry match by chance on some builds. Its human text is `public/_headers`, a tracked file.
 */
const SKIPPED = new Set(['dist/_headers']);

/** Matches one text under a label; `anyText` reads unknown kinds as plain text. */
function scanText(scan: Scan, path: string, label: string, bytes: Buffer, anyText: boolean): void {
  if (anyText && looksBinary(bytes)) return;
  const views = textViews(path, bytes.toString('utf8'), anyText);
  if (views === null) scan.problems.push(`${label}: this kind of file cannot be read yet`);
  else scan.matches.push(...findMatches(views, label, scan.entries));
  scan.count += 1;
}

/**
 * A built PDF, through the text the build extracted beside it (`dist-pdf-text/`, MP-PDF-02):
 * this check installs no PDF reader. Missing or stale text fails, so a PDF is never skipped.
 */
function scanPdf(scan: Scan, path: string): void {
  try {
    const text = sidecarText('dist', path.slice('dist/'.length));
    scan.matches.push(...findMatches(text, path, scan.entries));
  } catch (error) {
    scan.problems.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  scan.count += 1;
}

/** The built site: every text file and every PDF's text; a kind it cannot read fails. */
export function scanSite(scan: Scan): void {
  if (!existsSync('dist')) {
    scan.problems.push('dist/ not found; run `npm run build` first');
    return;
  }
  for (const path of listFiles('dist', process.cwd())) {
    if (NO_WORDS.test(path) || SKIPPED.has(path)) continue;
    if (path.endsWith('.pdf')) scanPdf(scan, path);
    else scanText(scan, path, path, readFileSync(path), false);
  }
}

/**
 * Only the named files (`--files`), read as text whatever their kind, relative to the working
 * folder: the private monorepo's publish job checks its feed this way before it goes public.
 * A missing, binary or non-file path fails, so nothing named is skipped unread.
 */
export function scanFiles(scan: Scan, paths: string[]): void {
  for (const path of paths) {
    const stat = statSync(path, { throwIfNoEntry: false });
    if (!stat) scan.problems.push(`${path}: not found`);
    else if (!stat.isFile()) scan.problems.push(`${path}: not a file`);
    else {
      const bytes = readFileSync(path);
      if (looksBinary(bytes)) scan.problems.push(`${path}: not a text file`);
      else scanText(scan, path, path, bytes, true);
    }
  }
}

/** The files as committed in `tip` (read from git, so a fix only on disk does not hide them). */
export function scanTree(scan: Scan, tip: string): void {
  for (const file of treeFiles(process.cwd(), tip)) {
    scanText(scan, file.path, file.path, file.bytes, true);
  }
}

/** Files changed or new on disk and not committed yet: a local run warns before the commit. */
export function scanUncommitted(scan: Scan): void {
  for (const path of uncommittedFiles(process.cwd())) {
    if (existsSync(path)) scanText(scan, path, `uncommitted ${path}`, readFileSync(path), true);
  }
}

/** Every line the commits add, and their messages: the public history, not just the tip. */
export function scanHistory(scan: Scan, revisions: string[]): void {
  for (const added of addedLines(process.cwd(), revisions)) {
    const label = `commit ${added.commit} ${added.path}`;
    const views = textViews(added.path, added.text, true) ?? [added.text];
    for (const match of findMatches(views, label, scan.entries)) {
      scan.matches.push({ ...match, line: added.line });
    }
  }
  for (const commit of commitMessages(process.cwd(), revisions)) {
    scan.matches.push(...findMatches(commit.message, `commit ${commit.id} message`, scan.entries));
    scan.count += 1;
  }
}

/**
 * One commit message being written (the commit-msg hook). The whole file is read, git's
 * comment lines included: with `-m "#2 …"` such a line stays in the message.
 */
export function scanMessageFile(scan: Scan, path: string): void {
  scan.matches.push(...findMatches(readFileSync(path, 'utf8'), 'the commit message', scan.entries));
  scan.count += 1;
}

/** Short public texts handed in by CI: the branch name, the pull request's title and body. */
export function scanTexts(scan: Scan, texts: Record<string, string | undefined>): void {
  for (const [label, text] of Object.entries(texts)) {
    if (!text) continue;
    scan.matches.push(...findMatches(text, label, scan.entries));
    scan.count += 1;
  }
}

/**
 * Documents git holds (a PDF, an office file) fail the check: their words cannot be scanned,
 * and the PDF with the phone (MP-PDF-05) must never be committed. `sources` as for
 * `trackedDocuments`.
 */
export function scanDocuments(scan: Scan, sources: Parameters<typeof trackedDocuments>[1]): void {
  for (const document of trackedDocuments(process.cwd(), sources)) {
    scan.problems.push(
      `${document.where} ${document.path}: a document (PDF, office or e-book file) is never committed; remove it from git`,
    );
  }
}
