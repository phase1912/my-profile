import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDF_DIR } from '../../src/lib/cv-pdf.ts';
import { printCvPdfs } from './cv-pdf-print.ts';
import { checkPdfLinks, removePrintTemplates } from './dist-prune.ts';
import { sidecarContent, sidecarDir, sidecarPath } from './pdf-sidecar.ts';

/**
 * Set for a throwaway build only, never for `dist/` (refused there): the build keeps the print
 * templates and prints nothing. `npm run pdf:private` uses it to print them with the phone;
 * `tests/projects-build.test.ts` and the e2e home builds (`e2e/home-sites.ts`, with and without
 * a feed) use it to build a copy of the site without Chromium.
 */
export const TEMPLATES_ONLY = 'CV_PDF_TEMPLATES_ONLY';

/**
 * Writes each PDF's public text beside the build for the npm-free stop-list check (MP-PDF-02),
 * into `<outDir>-pdf-text/`, which it empties first (a sibling of whatever `--outDir` names).
 */
async function writeSidecars(outDir: string, pdfs: string[]): Promise<void> {
  const { pdfPublicText } = await import('./pdf-text.ts');
  rmSync(sidecarDir(outDir), { recursive: true, force: true });
  for (const file of pdfs) {
    const bytes = readFileSync(file);
    const target = sidecarPath(outDir, relative(outDir, file));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, sidecarContent(bytes, await pdfPublicText(bytes)));
  }
}

/** Logs what the build step did, in Astro's own build log. */
interface Logger {
  info: (message: string) => void;
}

/**
 * The build step of the CV PDF (MP-PDF-04): prints both languages' PDFs into `dist/cv/`,
 * writes their text beside the build, checks every PDF link resolves, then removes the print
 * templates and the assets only they used. Runs before the security headers are filled in, so
 * the templates' inline code never reaches the CSP. Throws (failing the build) on any error.
 */
export async function buildCvPdfs(
  outDir: string,
  projectDist: string,
  log: Logger,
  siteUrl?: string,
): Promise<void> {
  if (process.env[TEMPLATES_ONLY] === 'true') {
    if (resolve(outDir) === resolve(projectDist)) {
      throw new Error(`${TEMPLATES_ONLY} is only for the private copy's throwaway build`);
    }
    log.info('print templates kept for the private copy; no PDF printed');
    return;
  }
  const pdfs = await printCvPdfs({ siteDir: outDir, outDir: join(outDir, PDF_DIR) });
  await writeSidecars(outDir, pdfs);
  checkPdfLinks(outDir, siteUrl);
  const removed = removePrintTemplates(outDir);
  log.info(`printed ${pdfs.map((file) => relative(outDir, file)).join(', ')}`);
  log.info(
    `removed the print templates and ${Math.max(0, removed.length - 1)} file(s) only they used`,
  );
}

/** The Astro integration that runs `buildCvPdfs` once the build has written `dist/`. */
export function cvPdf(): {
  name: string;
  hooks: {
    'astro:config:done': (options: { config: { root: URL; site?: string | undefined } }) => void;
    'astro:build:done': (options: { dir: URL; logger: Logger }) => Promise<void>;
  };
} {
  let projectDist = '';
  let siteUrl: string | undefined;
  return {
    name: 'cv-pdf',
    hooks: {
      'astro:config:done': ({ config }) => {
        projectDist = fileURLToPath(new URL('./dist/', config.root));
        siteUrl = config.site;
      },
      'astro:build:done': ({ dir, logger }) =>
        buildCvPdfs(fileURLToPath(dir), projectDist, logger, siteUrl),
    },
  };
}
