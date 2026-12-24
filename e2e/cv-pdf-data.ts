import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDF_DIR, pdfFileName } from '../src/lib/cv-pdf';
import { PDF_CV } from '../tests/fixtures/cv-pdf';

/**
 * What the CV PDF tests read from the built PDFs (f5): the files, where the 2 px rules are
 * drawn, and the approved English text of the artboards in reading order.
 */

/** The two built PDFs (MP-PDF-07). */
export const PDF_FILES = {
  en: join('dist', PDF_DIR, pdfFileName('en')),
  uk: join('dist', PDF_DIR, pdfFileName('uk')),
} as const;

/** A built PDF's bytes. */
export function builtPdf(locale: 'en' | 'uk'): Buffer {
  return readFileSync(PDF_FILES[locale]);
}

/** Text without any whitespace: letter-spaced headings may lose their word spaces in a PDF. */
export function compact(text: string): string {
  return text.replace(/\s+/g, '');
}

/** A full-width rule of the PDF: its page, its top from the paper's top and its size, in points. */
export interface DrawnRule {
  page: number;
  top: number;
  width: number;
  height: number;
}

type Matrix = [number, number, number, number, number, number];

/** `a` then `b`, as PDF matrices compose (`[a b c d e f]`). */
function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
  ];
}

/** A box in its drawing's own units, carried to the page (points, origin at the foot). */
function onPage(box: number[], m: Matrix): { x: number[]; y: number[] } {
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = box;
  const corners = [
    [x0, y0],
    [x1, y1],
  ].map(([x = 0, y = 0]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  return { x: corners.map((c) => c[0] ?? 0), y: corners.map((c) => c[1] ?? 0) };
}

/** A filled shape on a page: where it sits from the paper's top left corner, in points. */
export interface DrawnBox {
  page: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Every path drawn in `pdf` (rules, bullets, backgrounds), from pdf.js's drawing operations:
 * each path's bounding box carried through the drawing's transforms to the page, so the size
 * is what the paper shows, in points.
 */
export async function drawnBoxes(pdf: Buffer): Promise<DrawnBox[]> {
  const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(pdf), verbosity: 0 });
  try {
    const doc = await task.promise;
    const boxes: DrawnBox[] = [];
    for (let number = 1; number <= doc.numPages; number += 1) {
      const page = await doc.getPage(number);
      const height = page.getViewport({ scale: 1 }).height;
      const operations = await page.getOperatorList();
      let matrix: Matrix = [1, 0, 0, 1, 0, 0];
      const stack: Matrix[] = [];
      operations.fnArray.forEach((fn, index) => {
        const args = operations.argsArray[index] as unknown[];
        if (fn === OPS.save) stack.push(matrix);
        else if (fn === OPS.restore) matrix = stack.pop() ?? matrix;
        else if (fn === OPS.transform) matrix = multiply(args as Matrix, matrix);
        else if (fn === OPS.constructPath && args[2]) {
          const box = onPage(Array.from(args[2] as ArrayLike<number>), matrix);
          boxes.push({
            page: number,
            left: Math.min(...box.x),
            top: height - Math.max(...box.y),
            width: Math.abs((box.x[1] ?? 0) - (box.x[0] ?? 0)),
            height: Math.abs((box.y[1] ?? 0) - (box.y[0] ?? 0)),
          });
        }
      });
    }
    return boxes;
  } finally {
    await task.destroy();
  }
}

/** The full-width rules (the section rules of MP-PDF-01). */
export async function drawnRules(pdf: Buffer): Promise<DrawnRule[]> {
  return (await drawnBoxes(pdf)).filter(
    (box) => box.height > 0.5 && box.height < 2 && box.width > 450,
  );
}

/** The bullets of the points: small round shapes. */
export async function drawnDots(pdf: Buffer): Promise<DrawnBox[]> {
  return (await drawnBoxes(pdf)).filter(
    (box) => box.width > 1.5 && box.width < 6 && Math.abs(box.width - box.height) < 0.5,
  );
}

/**
 * The approved English CV (the artboards' text, `tests/fixtures/cv-pdf.ts`) in the order the
 * PDF prints it: header, Summary, Hard skills, Languages, Work experience, Education.
 */
export function approvedEnglishText(): string[] {
  const jobs = PDF_CV.jobs.flatMap((job) => [
    job.employer,
    `${job.position} ${job.period}`,
    ...('summary' in job ? [job.summary] : []),
    'Projects:',
    ...job.projects.flatMap((project) => [
      project.title,
      `Technologies: ${project.technologies}`,
      ...project.highlights,
    ]),
    `Achievements: ${job.achievements}`,
  ]);
  return [
    PDF_CV.name,
    PDF_CV.label,
    PDF_CV.contacts,
    'SUMMARY',
    PDF_CV.summary,
    'HARD SKILLS',
    ...PDF_CV.skills.map(([label, keywords]) => `${label}: ${keywords}`),
    'LANGUAGES',
    PDF_CV.languages,
    'WORK EXPERIENCE',
    ...jobs,
    'EDUCATION',
    ...PDF_CV.education.flat(),
  ];
}

/** The phone shapes `tests/cv-rules.test.ts` refuses in the data, for the PDFs' text. */
export const PHONE = /\+\s?\d|\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2,4}\b/;
