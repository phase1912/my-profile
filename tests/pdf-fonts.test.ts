import { describe, expect, it } from 'vitest';
import { embeddedFontProblems, embeddedFonts } from '../scripts/lib/pdf-fonts';

// MP-PDF-01, -04: the build refuses a PDF with a glyph in a fallback font. Checked on font
// dictionaries written as Chromium (Skia) writes them.

const font = (name: string, file = '/FontFile2 9 0 R'): string =>
  `<</Type /Font /Subtype /Type0 /BaseFont /AAAAAA+${name}>>\n<</Type /FontDescriptor /FontName /AAAAAA+${name} ${file} >>\n`;

describe('embeddedFontProblems (MP-PDF-01)', () => {
  it('passes the approved families, embedded', () => {
    const pdf = Buffer.from(
      font('NunitoSans12ptExtraLight12pt-SemiBold') +
        font('PlayfairDisplay-Bold') +
        font('NotoSansSymbols-Regular'),
    );
    expect(embeddedFonts(pdf)).toEqual([
      'NotoSansSymbols-Regular',
      'NunitoSans12ptExtraLight12pt-SemiBold',
      'PlayfairDisplay-Bold',
    ]);
    expect(embeddedFontProblems(pdf)).toEqual([]);
  });

  it('names a fallback font, a Type3 font and a font that is not embedded', () => {
    const type3 =
      '<</Type /Font /Subtype /Type3 /FontDescriptor 5 0 R>>\n<</Type /FontDescriptor /FontName /IAAAAA+LucidaGrande /FontFile2 6 0 R>>\n';
    expect(embeddedFontProblems(Buffer.from(font('NunitoSans') + type3))).toEqual([
      'a fallback font is embedded: LucidaGrande',
      'a Type3 (fallback) font is embedded',
    ]);
    expect(embeddedFontProblems(Buffer.from(font('DejaVuSans')))).toEqual([
      'a fallback font is embedded: DejaVuSans',
    ]);
    for (const lookalike of [
      'NotoSansSymbols2-Regular',
      'NunitoSansFallback',
      'PlayfairDisplaySC-Bold',
    ]) {
      expect(embeddedFontProblems(Buffer.from(font(lookalike))), lookalike).toEqual([
        `a fallback font is embedded: ${lookalike}`,
      ]);
    }
    expect(embeddedFontProblems(Buffer.from(font('NunitoSans', '')))).toEqual([
      '1 font(s) described but not embedded',
    ]);
  });
});
