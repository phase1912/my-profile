import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { covered, familyStack, stackRanges } from '../scripts/lib/font-coverage';
import CvPdf from '../src/components/cv-pdf/CvPdf.astro';
import { getCv } from '../src/lib/cv';
import cvPdfCss from '../src/styles/cv-pdf.css?raw';

// MP-PDF-01, -08 (code review of f5): every character the PDF prints is in a font the template
// self-hosts, so Chromium never falls back to a system font that differs between machines.
// Each rule's own font-family stack is checked against the subsets cv-pdf.css imports.

/** The text a rendered template prints in elements of `className`, or in the whole body. */
function textOf(html: string, className?: string): string {
  const body = html.slice(html.indexOf('<body'));
  const parts = className
    ? [...body.matchAll(new RegExp(`class="[^"]*\\b${className}\\b[^"]*"[^>]*>([^<]*)<`, 'g'))].map(
        (m) => m[1] ?? '',
      )
    : [body.replace(/<[^>]*>/g, ' ')];
  return parts
    .join(' ')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** The characters of `text` and its upper case (the tracked name and heads), no spaces. */
const characters = (text: string): string[] =>
  [...new Set([...`${text}${text.toUpperCase()}`])].filter((char) => char.trim() !== '');

describe('the PDF fonts cover every printed character (MP-PDF-01, -08)', () => {
  const body = stackRanges(cvPdfCss, familyStack(cvPdfCss, '.pdf'));
  const title = stackRanges(cvPdfCss, familyStack(cvPdfCss, '.pdf-title'));

  for (const locale of ['en', 'uk'] as const) {
    it(`${locale}: the body's stack covers the body and the phone, the title's the title`, async () => {
      const container = await AstroContainer.create();
      const html = await container.renderToString(CvPdf, {
        props: { locale, cv: getCv(locale), siteUrl: 'https://bohdan-razhyk.pages.dev' },
      });
      // Digits and signs for the private copy's phone.
      const printed = characters(`${textOf(html)} +0123456789()-`);
      expect(
        printed.filter((char) => !covered(body, char)),
        'body characters with no face',
      ).toEqual([]);
      const titled = characters(textOf(html, 'pdf-title'));
      expect(titled.length).toBeGreaterThan(5);
      expect(
        titled.filter((char) => !covered(title, char)),
        'title characters with no face',
      ).toEqual([]);
    });
  }

  it('reads each stack on its own: the body needs Noto Sans Symbols for →', () => {
    expect(familyStack(cvPdfCss, '.pdf')).toEqual(['Nunito Sans', 'Noto Sans Symbols']);
    expect(covered(stackRanges(cvPdfCss, ['Nunito Sans']), '→')).toBe(false);
    expect(covered(body, '→')).toBe(true);
    const withoutSymbols = cvPdfCss.replace("'Nunito Sans', 'Noto Sans Symbols'", "'Nunito Sans'");
    expect(covered(stackRanges(withoutSymbols, familyStack(withoutSymbols, '.pdf')), '→')).toBe(
      false,
    );
  });
});
