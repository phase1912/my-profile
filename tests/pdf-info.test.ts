import { describe, expect, it } from 'vitest';
import { pdfDate, pdfTextString, withDocumentInfo } from '../scripts/lib/pdf-info';
import { readPdfInfo } from '../scripts/lib/pdf-text';

// MP-PDF-04: the PDFs carry a title and an author. Chromium writes the title only; the build
// appends an incremental update. Checked on a small PDF of the same classic kind.

/** A one-page PDF with a classic cross-reference table and an information dictionary. */
function tinyPdf(
  info = "<</Title (Old title)\n/Creator (Chromium)\n/ModDate (D:20260101000000+00'00')>>",
): Buffer {
  const objects = [
    info,
    '<</Type /Catalog /Pages 3 0 R>>',
    '<</Type /Pages /Count 1 /Kids [4 0 R]>>',
    '<</Type /Page /Parent 3 0 R /MediaBox [0 0 595 842]>>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const at = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 5\n0000000000 65535 f \n`;
  body += offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  body += `trailer\n<</Size 5\n/Root 2 0 R\n/Info 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

describe('withDocumentInfo (MP-PDF-04)', () => {
  it('sets the title and the author, in any script, and keeps the PDF readable', async () => {
    const updated = withDocumentInfo(tinyPdf(), 'Резюме — Богдан Ражик', 'Богдан Ражик');
    expect(await readPdfInfo(updated)).toEqual({
      title: 'Резюме — Богдан Ражик',
      author: 'Богдан Ражик',
    });
    expect(updated.toString('latin1')).toContain('/Creator (Chromium)');
    expect(updated.subarray(0, tinyPdf().length).equals(tinyPdf()), 'appended only').toBe(true);
  });

  it('can be applied again: the newest information wins', async () => {
    const twice = withDocumentInfo(withDocumentInfo(tinyPdf(), 'A', 'B'), 'CV', 'Bohdan Razhyk');
    expect(await readPdfInfo(twice)).toEqual({ title: 'CV', author: 'Bohdan Razhyk' });
  });

  it('sets the modification date and keeps the other entries, the dictionary on one line too', () => {
    const when = new Date('2026-12-24T07:30:00Z');
    const updated = withDocumentInfo(tinyPdf(), 'CV', 'B', when).toString('latin1');
    expect(updated).toContain(`/ModDate ${pdfDate(when)}`);
    expect(pdfDate(when)).toBe("(D:20261224073000+00'00')");
    expect(updated.match(/\/ModDate/g)).toHaveLength(2);
    const oneLine = withDocumentInfo(
      tinyPdf('<</Title (A (b\\) c)/Creator (Chromium)/Producer (Skia/PDF)>>'),
      'CV',
      'B',
    );
    const text = oneLine.toString('latin1');
    const last = text.slice(text.lastIndexOf('1 0 obj'));
    expect(last).toContain('/Creator (Chromium)');
    expect(last).toContain('/Producer (Skia/PDF)');
    expect(last.match(/\/Title/g)).toHaveLength(1);
  });

  it('refuses a PDF without a classic trailer rather than damaging it', () => {
    expect(() => withDocumentInfo(Buffer.from('%PDF-1.7\n'), 'A', 'B')).toThrow('classic trailer');
  });

  it('writes text as UTF-16 with its byte-order mark', () => {
    expect(pdfTextString('Aé')).toBe('<FEFF004100E9>');
  });
});
