import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * The text of a built PDF, kept beside the build for the stop-list check (MP-PDF-02). Reading
 * a PDF needs a package, and the check's CI job installs none, so the build writes each PDF's
 * text to a side file whose first line is the PDF's SHA-256: the check scans the text only
 * when that hash still matches the PDF it ships, so a stale or missing text fails.
 */

/** The side files' folder for a build folder: `dist` → `dist-pdf-text`, next to it. */
export function sidecarDir(outDir: string): string {
  const clean = outDir.replace(/[/\\]+$/, '');
  return join(dirname(clean), `${basename(clean)}-pdf-text`);
}

/** `cv/x.pdf` → `<sidecarDir>/cv/x.pdf.txt`. */
export function sidecarPath(outDir: string, relativePdf: string): string {
  return join(sidecarDir(outDir), `${relativePdf}.txt`);
}

/** The SHA-256 of a file's bytes, as hex. */
export function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

const HEADER = /^sha256 ([0-9a-f]{64})\n/;

/** A side file's content: the PDF's hash on the first line, then its text. */
export function sidecarContent(pdf: Buffer, text: string): string {
  return `sha256 ${sha256(pdf)}\n${text}`;
}

/**
 * The text of the PDF at `relativePdf` (under `outDir`) from its side file; throws with the
 * reason when there is none or it belongs to another build of the PDF.
 */
export function sidecarText(outDir: string, relativePdf: string): string {
  const path = sidecarPath(outDir, relativePdf);
  if (!existsSync(path)) throw new Error('no text was extracted from it by the build');
  const content = readFileSync(path, 'utf8');
  const header = HEADER.exec(content);
  const pdf = readFileSync(join(outDir, relativePdf));
  if (!header || header[1] !== sha256(pdf)) {
    throw new Error('its extracted text belongs to another build of it');
  }
  return content.slice(header[0].length);
}
