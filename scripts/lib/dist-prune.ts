import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { listFiles } from './files.ts';

/**
 * Tidies the built site once the CV PDFs are printed (MP-PDF-04): the print templates go, with
 * the styles and fonts only they used and any sitemap entry for them, and every link to a PDF
 * is checked to reach a file, so the site never shows a dead `↓ cv.pdf`.
 */

/** The built templates' folder: `dist/_print/`. */
export const TEMPLATES_DIR = '_print';

/** Files a browser could ask for by name; the rest (images, fonts) cannot name others. */
const TEXT = /\.(html|css|js|mjs|json|xml|svg|txt|webmanifest)$/;

/** The built assets (`/_astro/…`) a text names, as paths relative to the site. */
function assetsNamedIn(text: string): string[] {
  return [...text.matchAll(/\/_astro\/[^"'()\s>]+/g)].map((match) => match[0].slice(1));
}

/** The assets the templates use, and the fonts their stylesheets name in turn. */
function templateAssets(outDir: string, templates: string[]): Set<string> {
  const found = new Set<string>();
  for (const page of templates) {
    for (const asset of assetsNamedIn(readFileSync(join(outDir, page), 'utf8'))) {
      found.add(asset);
      if (asset.endsWith('.css') && existsSync(join(outDir, asset))) {
        for (const font of assetsNamedIn(readFileSync(join(outDir, asset), 'utf8'))) {
          found.add(font);
        }
        // A stylesheet names its fonts relative to itself (`url(./x.woff2)`) too.
        for (const match of readFileSync(join(outDir, asset), 'utf8').matchAll(
          /url\(\s*["']?\.\/([^"')]+)["']?\s*\)/g,
        )) {
          found.add(`_astro/${match[1] ?? ''}`);
        }
      }
    }
  }
  return found;
}

/** Drops every `<url>` entry that points at a template from the site's sitemaps, if any. */
function pruneSitemaps(outDir: string): void {
  for (const file of listFiles(outDir, outDir).filter((path) => path.endsWith('.xml'))) {
    const xml = readFileSync(join(outDir, file), 'utf8');
    const pruned = xml.replace(/<url>(?:(?!<\/url>)[\s\S])*?\/_print\/[\s\S]*?<\/url>/g, '');
    if (pruned !== xml) writeFileSync(join(outDir, file), pruned);
  }
}

/**
 * Deletes the print templates from the built site, then every asset only they used (their
 * stylesheet and the PDF fonts): an asset stays while any other text file names it.
 * Returns the paths removed, the templates' folder first.
 */
export function removePrintTemplates(outDir: string): string[] {
  const templates = listFiles(join(outDir, TEMPLATES_DIR), outDir).filter((path) =>
    path.endsWith('.html'),
  );
  if (templates.length === 0) return [];
  const candidates = templateAssets(outDir, templates);
  rmSync(join(outDir, TEMPLATES_DIR), { recursive: true, force: true });
  pruneSitemaps(outDir);
  // The templates' own stylesheet is a candidate too, so it does not keep its fonts alive.
  const remaining = listFiles(outDir, outDir)
    .filter((path) => TEXT.test(path) && !candidates.has(path))
    .map((path) => readFileSync(join(outDir, path), 'utf8'))
    .join('\n');
  const removed = [`${TEMPLATES_DIR}/`];
  for (const asset of [...candidates].sort()) {
    if (!existsSync(join(outDir, asset)) || remaining.includes(basename(asset))) continue;
    rmSync(join(outDir, asset));
    removed.push(asset);
  }
  return removed;
}

/** Where a built page is served from: `cv/index.html` → `/cv/`, `404.html` → `/404.html`. */
function pagePath(file: string): string {
  return `/${file.replace(/(^|\/)index\.html$/, '$1')}`;
}

/**
 * Throws, naming the page and the address, when a page links a PDF of this site that the build
 * did not write — the guarantee that a `↓ cv.pdf` button never leads nowhere (MP-CV-02). Reads
 * every `href`, `src` and `content` value, relative, root-relative or absolute on the site's
 * own address (`siteUrl`), with any query or fragment.
 */
export function checkPdfLinks(outDir: string, siteUrl?: string): void {
  const origin = new URL(siteUrl ?? 'https://site.invalid').origin;
  const dead: string[] = [];
  for (const page of listFiles(outDir, outDir).filter((path) => path.endsWith('.html'))) {
    const html = readFileSync(join(outDir, page), 'utf8');
    const base = new URL(pagePath(page), origin);
    for (const match of html.matchAll(/\s(?:href|src|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      const value = (match[1] ?? match[2] ?? '').replace(/&amp;/g, '&').trim();
      let url: URL;
      try {
        url = new URL(value, base);
      } catch {
        continue;
      }
      if (url.origin !== origin || !/\.pdf$/i.test(url.pathname)) continue;
      const file = decodeURIComponent(url.pathname);
      if (!existsSync(join(outDir, file))) dead.push(`${page} → ${value}`);
    }
  }
  if (dead.length > 0)
    throw new Error(`links to PDFs the build did not write:\n${dead.join('\n')}`);
}
