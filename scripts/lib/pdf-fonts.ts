/**
 * Which fonts a printed CV PDF embeds (MP-PDF-01, -04). Chromium falls back to a system font
 * for any glyph the page's fonts lack, and that font differs from one machine to the next
 * (Lucida Grande on a Mac, DejaVu on the CI runner); the build refuses such a PDF. Reads the
 * font dictionaries Chromium (Skia) writes uncompressed; needs no package.
 */

/**
 * The families the CV PDF may embed — its text font (named `NunitoSans12ptExtraLight12pt` in
 * the variable files), its title font and the arrow's font — each exactly, then an optional
 * style (`-SemiBold`): `NotoSansSymbols2` or `PlayfairDisplaySC` is another font.
 */
export const APPROVED_FONT =
  /^(NunitoSans(\d+pt[A-Za-z]+\d+pt)?|PlayfairDisplay|NotoSansSymbols)(-[A-Za-z]+)?$/;

/** Every font name the PDF declares (`/FontName` and `/BaseFont`), without the subset tag. */
export function embeddedFonts(pdf: Buffer): string[] {
  const text = pdf.toString('latin1');
  const names = [...text.matchAll(/\/(?:FontName|BaseFont)\s*\/(?:[A-Z]{6}\+)?([^\s/<>[\]()]+)/g)];
  return [...new Set(names.map((match) => match[1] ?? ''))].sort();
}

/**
 * What is wrong with the PDF's fonts: a font outside the approved families, a Type3 (drawn)
 * font — what a system fallback becomes — or a font described but not embedded. Empty when
 * every glyph is in an embedded, approved font.
 */
export function embeddedFontProblems(pdf: Buffer): string[] {
  const text = pdf.toString('latin1');
  const problems = embeddedFonts(pdf)
    .filter((name) => !APPROVED_FONT.test(name))
    .map((name) => `a fallback font is embedded: ${name}`);
  if (/\/Subtype\s*\/Type3\b/.test(text)) problems.push('a Type3 (fallback) font is embedded');
  const described = text.match(/\/Type\s*\/FontDescriptor\b/g)?.length ?? 0;
  const files = text.match(/\/FontFile[23]?\s/g)?.length ?? 0;
  if (files < described) problems.push(`${described - files} font(s) described but not embedded`);
  return problems;
}
