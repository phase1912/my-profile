import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkPdfLinks, removePrintTemplates } from '../scripts/lib/dist-prune';
import { folderWith, removeTempFolders } from './cli';

afterAll(removeTempFolders);

// MP-PDF-04 and MP-CV-02: after printing, the templates and what only they used leave the
// build, and no page may link a PDF that was not written.

const SITE = {
  'index.html': '<link rel="stylesheet" href="/_astro/Base.a1.css"><a href="/cv/">cv</a>',
  '_astro/Base.a1.css': '@font-face{src:url(/_astro/plex.b2.woff2)}',
  '_astro/plex.b2.woff2': 'font',
  '_print/cv-en/index.html': '<link rel="stylesheet" href="/_astro/_.c3.css"><p>x</p>',
  '_print/cv-uk/index.html': '<link rel="stylesheet" href="/_astro/_.c3.css"><p>y</p>',
  '_astro/_.c3.css':
    '@font-face{src:url(/_astro/nunito.d4.woff2)}@font-face{src:url(./playfair.e5.woff)}@font-face{src:url(/_astro/plex.b2.woff2)}',
  '_astro/nunito.d4.woff2': 'font',
  '_astro/playfair.e5.woff': 'font',
  'sitemap-0.xml':
    '<urlset><url><loc>https://x.dev/</loc></url><url><loc>https://x.dev/_print/cv-en/</loc></url></urlset>',
};

describe('removePrintTemplates (MP-PDF-04)', () => {
  it('removes the templates, their stylesheet and fonts, and their sitemap entries', () => {
    const dist = folderWith(SITE);
    const removed = removePrintTemplates(dist);
    expect(removed).toEqual([
      '_print/',
      '_astro/_.c3.css',
      '_astro/nunito.d4.woff2',
      '_astro/playfair.e5.woff',
    ]);
    expect(existsSync(join(dist, '_print'))).toBe(false);
    expect(existsSync(join(dist, '_astro/plex.b2.woff2')), 'still used by the site').toBe(true);
    expect(readFileSync(join(dist, 'sitemap-0.xml'), 'utf8')).toBe(
      '<urlset><url><loc>https://x.dev/</loc></url></urlset>',
    );
  });

  it('does nothing on a build without templates', () => {
    expect(removePrintTemplates(folderWith({ 'index.html': 'ok' }))).toEqual([]);
  });
});

describe('checkPdfLinks (MP-CV-02)', () => {
  const page = '<a href="/cv/cv-bohdan-razhyk-en.pdf" download>cv.pdf</a>';

  it('passes when every linked PDF exists and names the page and address when one does not', () => {
    const ok = folderWith({ 'cv/index.html': page, 'cv/cv-bohdan-razhyk-en.pdf': '%PDF' });
    expect(() => checkPdfLinks(ok)).not.toThrow();
    const dead = folderWith({ 'cv/index.html': page });
    expect(() => checkPdfLinks(dead)).toThrow('cv/index.html → /cv/cv-bohdan-razhyk-en.pdf');
  });

  it('reads relative, absolute, single-quoted and query or fragment links, and meta content', () => {
    const links = [
      '<a href="cv-bohdan-razhyk-en.pdf#page=2">a</a>',
      "<a href='../cv/cv-bohdan-razhyk-en.pdf?v=1'>b</a>",
      '<a href="https://x.dev/cv/cv-bohdan-razhyk-en.pdf">c</a>',
      '<meta property="og:see_also" content="https://x.dev/cv/missing.pdf">',
      '<a href="https://elsewhere.dev/cv/missing.pdf">another site, not ours</a>',
    ].join('\n');
    const dist = folderWith({ 'cv/index.html': links, 'cv/cv-bohdan-razhyk-en.pdf': '%PDF' });
    expect(() => checkPdfLinks(dist, 'https://x.dev')).toThrow(
      /^links to PDFs the build did not write:\ncv\/index\.html → https:\/\/x\.dev\/cv\/missing\.pdf$/,
    );
    const nested = folderWith({ 'uk/cv/index.html': '<a href="../../cv/gone.pdf">x</a>' });
    expect(() => checkPdfLinks(nested)).toThrow('uk/cv/index.html → ../../cv/gone.pdf');
  });
});
