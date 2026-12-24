import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { PDF_LOCALES, pdfFileName, printTemplatePath } from '../../src/lib/cv-pdf.ts';
import { embeddedFontProblems } from './pdf-fonts.ts';
import { withDocumentInfo } from './pdf-info.ts';
import { serveDir } from './serve-dir.ts';

/** The faces the PDF must embed (family and weight): printing stops if one did not load. */
const FONTS = [
  'Nunito Sans 400',
  'Nunito Sans 600',
  'Nunito Sans 700',
  'Nunito Sans 900',
  'Playfair Display 700',
];

/** A4's width; the text width is this less the template's own `@page` side margins. */
const A4_WIDTH = '210mm';

/** What to print: the built site holding the templates, where to write, and the phone. */
export interface PrintOptions {
  /** A built site that still has its `/_print/cv-<locale>/` templates. */
  siteDir: string;
  /** The folder the PDFs go into. */
  outDir: string;
  /** Only for the private copy (MP-PDF-05): put first in the contacts line while printing. */
  phone?: string | undefined;
  /** The file mode of the written PDFs (the private copy writes 0600). */
  mode?: number | undefined;
}

/** Puts the phone first in the template's contacts line, in the browser only — never in a file. */
async function addPhone(page: Page, phone: string): Promise<void> {
  const added = await page.evaluate((text) => {
    const line = document.querySelector('[data-pdf-contacts]');
    if (!line) return false;
    const part = Object.assign(document.createElement('span'), { className: 'pdf-seg' });
    part.textContent = text;
    const sep = Object.assign(document.createElement('span'), { className: 'pdf-sep' });
    sep.dataset['pdfSep'] = '';
    sep.textContent = ' · ';
    line.prepend(part, sep);
    return true;
  }, phone);
  if (!added) throw new Error('the print template has no contacts line');
}

/**
 * Lays the page out at the paper's text width and turns every " · " separator that would end
 * or start a line into a line break (MP-PDF-01, decision D5): no line starts or ends with a
 * lone "·". Runs in order, measuring again after each change. Returns how many it replaced.
 */
async function tidySeparators(page: Page): Promise<number> {
  await page.emulateMedia({ media: 'print' });
  return page.evaluate((paper) => {
    // The text width is the paper less the margins the template's own `@page` rule sets.
    const rule = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .find((item): item is CSSPageRule => item instanceof CSSPageRule);
    const left = rule?.style.marginLeft;
    const right = rule?.style.marginRight;
    if (!left || !right) throw new Error('the print template has no @page side margins');
    const probe = document.createElement('style');
    probe.textContent = `body { width: calc(${paper} - ${left} - ${right}) !important; }`;
    document.head.append(probe);
    let replaced = 0;
    for (const sep of [...document.querySelectorAll<HTMLElement>('[data-pdf-sep]')]) {
      const before = sep.previousElementSibling?.getClientRects();
      const after = sep.nextElementSibling?.getClientRects();
      const end = before?.[before.length - 1];
      const start = after?.[0];
      if (end && start && Math.abs(end.top - start.top) > 1) {
        sep.replaceWith(document.createElement('br'));
        replaced += 1;
      }
    }
    probe.remove();
    return replaced;
  }, A4_WIDTH);
}

/** Opens one template and checks it is whole: the page answered and every font loaded. */
async function openTemplate(page: Page, url: string): Promise<void> {
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  if (!response?.ok()) throw new Error(`${url} answered ${response?.status() ?? 'nothing'}`);
  await page.evaluate(() => document.fonts.ready);
  // A face loads only the subsets its text needs (Latin, Cyrillic), so one loaded file per
  // family and weight is enough; a face that failed to load fails the print.
  const missing = await page.evaluate((fonts) => {
    const faces = [...document.fonts];
    const loaded = faces.filter((face) => face.status === 'loaded');
    const named = new Set(loaded.map((face) => `${face.family.replace(/"/g, '')} ${face.weight}`));
    const failed = faces.filter((face) => face.status === 'error').map((face) => face.family);
    return [...fonts.filter((font) => !named.has(font)), ...failed];
  }, FONTS);
  if (missing.length > 0) throw new Error(`${url}: fonts not loaded: ${missing.join(', ')}`);
}

/** Prints the open template to A4 and checks that only the approved fonts are embedded. */
async function printPage(page: Page, where: string): Promise<Buffer> {
  const pdf = await page.pdf({
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
    outline: true,
  });
  const problems = embeddedFontProblems(pdf);
  if (problems.length > 0) throw new Error(`${where}: ${problems.join('; ')}`);
  return pdf;
}

/**
 * Prints the CV PDF of every language (MP-PDF-01, -04, -07, -08) from the print templates of
 * a built site with Chromium: A4 as the template's `@page` says, backgrounds printed, tagged
 * (headings, lists and reading order for screen readers), with bookmarks from the headings,
 * the text selectable and only the approved fonts embedded; then sets the title and author.
 * Returns the files written. Throws when a template is missing, a font did not load, a glyph
 * fell back to another font, or printing fails.
 */
export async function printCvPdfs(options: PrintOptions): Promise<string[]> {
  const { chromium } = await import('@playwright/test');
  const site = await serveDir(options.siteDir);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    mkdirSync(options.outDir, { recursive: true });
    const written: string[] = [];
    for (const locale of PDF_LOCALES) {
      const path = printTemplatePath(locale);
      await openTemplate(page, `${site.url}${path}`);
      if (options.phone) await addPhone(page, options.phone);
      await tidySeparators(page);
      const pdf = await printPage(page, path);
      const author = await page.locator('meta[name="author"]').getAttribute('content');
      if (!author) throw new Error(`${path} names no author`);
      const file = join(options.outDir, pdfFileName(locale));
      const mode = options.mode ?? 0o644;
      writeFileSync(file, withDocumentInfo(pdf, await page.title(), author), { mode });
      chmodSync(file, mode);
      written.push(file);
    }
    return written;
  } finally {
    await browser.close();
    await site.close();
  }
}
