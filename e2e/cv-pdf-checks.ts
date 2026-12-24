import { expect } from '@playwright/test';
import { readPdf, type PdfLine, type PdfPage } from '../scripts/lib/pdf-text';
import { cvFile } from './cv-data';
import { compact, drawnDots, drawnRules } from './cv-pdf-data';
import { printedHeadings } from './pdf-outline';

/**
 * The layout and page-break checks of the CV PDF (criteria 3 and 4 of plans/f5-cv-pdf.md,
 * MP-PDF-01, -06), shared by the public PDFs (cv-pdf.spec.ts) and the private copy with a
 * phone (cv-pdf-private.spec.ts). Measures in points, against the owner's original CV
 * (`original-cv-2026-03.pdf`, measured with pdf.js): A4, 36 pt side margins, the name 14 pt,
 * the title 12 pt, the contacts 9 pt, the body 10 pt on 14 pt lines, 3 pt between points.
 */

export type Locale = 'en' | 'uk';

/** A4 in points and the original's text area: 36 pt in from each side, 56 pt above the foot. */
export const PAPER = { width: 595.28, height: 841.89, side: 36, foot: 56 };
const RIGHT = PAPER.width - PAPER.side;
// A line's right end is its last glyph's advance, which Linux Chromium rounds to whole pixels
// (no subpixel positioning) while macOS does not: the same justified line ends up to ~0.6 pt
// apart on the two. Left edges and sizes stay exact.
const RIGHT_EDGE = 1;

/** That a line's right end reaches the text area's right margin, within RIGHT_EDGE. */
function expectAtRight(end: number, message: string): void {
  expect(Math.abs(end - RIGHT), message).toBeLessThanOrEqual(RIGHT_EDGE);
}

/** A line with the page it is on. */
export type PlacedLine = PdfLine & { page: number };

/** Every line of every page, with its page number. */
export function allLines(pages: PdfPage[]): PlacedLine[] {
  return pages.flatMap((page, index) => page.lines.map((line) => ({ ...line, page: index + 1 })));
}

/** The first line whose text, without whitespace, starts with `text` (case ignored). */
export function lineStarting<T extends PdfLine>(lines: T[], text: string): T {
  const wanted = compact(text).toLowerCase();
  const found = lines.find((line) => compact(line.text).toLowerCase().startsWith(wanted));
  if (!found) throw new Error(`no line starts with "${text}"`);
  return found;
}

const centre = (line: PdfLine): number => line.left + line.width / 2;

/**
 * Chromium puts each line box on a whole CSS pixel (0.75 pt), so a printed distance is within
 * one pixel of the stylesheet's (17 pt prints as 16.5 or 17.25 pt); a rule is a box placed on
 * its own pixel, so a distance between a rule and a line may be two pixels off.
 */
function expectNear(actual: number, wanted: number, message: string, pixels = 1): void {
  expect(
    Math.abs(actual - wanted),
    `${message}: ${actual.toFixed(2)} pt, wanted ${wanted}`,
  ).toBeLessThanOrEqual(0.8 * pixels);
}

/** Name, title and contacts: centred, in the original's sizes; no line ends or starts with "·". */
function expectHeader(first: PdfPage, lines: PlacedLine[], where: string): void {
  const [name, title, ...rest] = first.lines;
  const contacts = rest.slice(
    0,
    rest.findIndex((line) => line.size > 9.5),
  );
  expect(contacts.length, `${where}: one or two contacts lines`).toBeGreaterThanOrEqual(1);
  for (const line of [name, title, ...contacts] as PdfLine[]) {
    expect(
      Math.abs(centre(line) - PAPER.width / 2),
      `${where} "${line.text}" centred`,
    ).toBeLessThan(1.5);
  }
  expect([name, title, contacts[0]].map((line) => Math.round(line?.size ?? 0))).toEqual([
    14, 12, 9,
  ]);
  for (const line of lines) {
    expect(line.text.trim(), `${where}: no line starts or ends with a lone "·"`).not.toMatch(
      /^·|·$/,
    );
  }
}

/** The summary justified, the dates and indents of the first job, as the original sets them. */
function expectBody(first: PdfPage, locale: Locale, where: string): void {
  const words = cvFile(locale);
  const head = first.lines.findIndex((line) => line.size > 9.5 && line.size < 10.5);
  const summary = first.lines[head + 1] as PdfLine;
  expect(Math.round(summary.size), `${where}: body 10 pt`).toBe(10);
  expect(summary.left, `${where}: 36 pt margin`).toBeCloseTo(PAPER.side, 0);
  expectAtRight(summary.left + summary.width, `${where}: justified to the margin`);
  const employer = first.lines.findIndex((line) =>
    line.text.startsWith(words.work[0]?.name ?? '-'),
  );
  const role = first.lines[employer + 1] as PdfLine;
  expectAtRight(role.left + role.width, `${where}: dates at the right margin`);
  const label = first.lines.find((line) => /^(Projects|Проєкти):$/.test(line.text));
  expect(label?.left, `${where}: projects 28.3 pt in`).toBeCloseTo(64.3, 0);
  const point = lineStarting(
    first.lines,
    words.work[0]?.x.projects[0]?.highlights[0]?.slice(0, 20) ?? '',
  );
  expect(point.left, `${where}: points 28.4 pt further in`).toBeCloseTo(92.7, 0);
}

/** 3 pt between single-line points (17 pt pitch), 14 pt lines inside a point. */
function expectSpacing(lines: PlacedLine[], locale: Locale, where: string): void {
  const points = cvFile(locale).work.flatMap((job) => job.x.projects.flatMap((p) => p.highlights));
  const starts = points.map((point) => lines.indexOf(lineStarting(lines, point.slice(0, 20))));
  const pitches = starts.flatMap((at, index) => {
    const next = starts[index + 1];
    const [a, b] = [lines[at], next === undefined ? undefined : lines[next]];
    // Only two one-line points that follow each other on one page.
    return a && b && next === at + 1 && a.page === b.page ? [b.top - a.top] : [];
  });
  expect(pitches.length, `${where}: points to compare`).toBeGreaterThan(20);
  for (const pitch of pitches) expectNear(pitch, 17, `${where}: between points`);
}

/** The schools: 18.4 pt between a school's two lines, 27.4 pt to the next school. */
function expectSchools(lines: PlacedLine[], locale: Locale, where: string): void {
  const firsts = cvFile(locale).education.map((school) => lineStarting(lines, school.institution));
  for (const [index, line] of firsts.entries()) {
    const second = lines[lines.indexOf(line) + 1] as PlacedLine;
    expectNear(second.top - line.top, 18.4, `${where}: a school's lines`);
    const next = firsts[index + 1];
    if (next) {
      // The lowest line of this school (a wrapped degree line, or the dates beside it).
      const own = lines.slice(lines.indexOf(line), lines.indexOf(next));
      const last = Math.max(...own.map((item) => item.top));
      expectNear(next.top - last, 27.4, `${where}: between schools`);
    }
  }
}

/** Three 1 pt rules, 11 pt under the last baseline above and 23.4 pt over the next head's. */
async function expectRules(pdf: Buffer, lines: PlacedLine[], where: string): Promise<void> {
  const rules = await drawnRules(pdf);
  expect(rules.length, `${where}: after Summary, Languages and Work experience`).toBe(3);
  for (const rule of rules) {
    expect(rule.width, `${where}: across the text area`).toBeCloseTo(
      PAPER.width - 2 * PAPER.side,
      0,
    );
    expect(rule.height, `${where}: 1 pt`).toBeCloseTo(1, 1);
    const above = lines.filter((line) => line.page === rule.page && line.top < rule.top).at(-1);
    const below = lines.find((line) => line.page === rule.page && line.top > rule.top);
    // A rule closes what is above it: it never opens a page (the original ends a page with it).
    expect(above, `${where} p${rule.page}: a rule under text on its page`).toBeDefined();
    if (above) expectNear(rule.top - above.top, 11, `${where}: rule under the text`, 2);
    if (below) expectNear(below.top - rule.top, 23.4, `${where}: rule over the head`, 2);
  }
}

/** The original's bullets: a 3.6 pt dot, 10 pt before the point's text. */
async function expectBullets(pdf: Buffer, locale: Locale, where: string): Promise<void> {
  const dots = await drawnDots(pdf);
  const points = cvFile(locale).work.flatMap((job) => job.x.projects.flatMap((p) => p.highlights));
  expect(dots.length, `${where}: one bullet per point`).toBe(points.length);
  for (const dot of dots) {
    expectNear(dot.width, 3.6, `${where} p${dot.page}: bullet size`, 0.5);
    expectNear(
      POINT_LEFT - (dot.left + dot.width),
      10,
      `${where} p${dot.page}: bullet to text`,
      0.75,
    );
  }
}

/** Where a point's text starts: 28.3 + 28.4 pt in from the margin, as the original. */
const POINT_LEFT = 92.7;

/**
 * Points and Achievements are justified as in the original: every line of a wrapped one but
 * its last reaches the right margin. A paragraph is the lines sharing a left edge at 14 pt
 * pitch; the stack lines ("Technologies:") stay ragged, as in the original.
 */
function expectJustified(lines: PlacedLine[], where: string): void {
  const labels = /^(Achievements|Досягнення):/;
  let checked = 0;
  lines.forEach((line, index) => {
    const next = lines[index + 1];
    const continues =
      next &&
      next.page === line.page &&
      Math.abs(next.left - line.left) < 0.5 &&
      next.top - line.top < 15.5;
    if (!continues) return;
    let start = index;
    while (start > 0) {
      const before = lines[start - 1] as PlacedLine;
      const current = lines[start] as PlacedLine;
      const joined =
        before.page === current.page &&
        Math.abs(before.left - current.left) < 0.5 &&
        current.top - before.top < 15.5;
      if (!joined) break;
      start -= 1;
    }
    const head = lines[start] as PlacedLine;
    if (Math.abs(head.left - POINT_LEFT) > 0.5 && !labels.test(head.text)) return;
    checked += 1;
    expectAtRight(
      line.left + line.width,
      `${where} p${line.page} "${line.text.slice(0, 40)}" justified`,
    );
  });
  expect(checked, `${where}: wrapped points and achievements to check`).toBeGreaterThan(15);
}

/**
 * Criterion 3 (MP-PDF-01): the layout of the original CV on the printed PDF — header, margins,
 * indents, spacing, schools and rules — and no line starting or ending with a lone "·".
 */
export async function expectOriginalLayout(
  pdf: Buffer,
  locale: Locale,
  where: string,
): Promise<void> {
  const pages = await readPdf(pdf);
  const first = pages[0];
  if (!first) throw new Error(`${where}: no page`);
  for (const page of pages)
    expect([Math.round(page.width), Math.round(page.height)]).toEqual([595, 842]);
  const lines = allLines(pages);
  expectHeader(first, lines, where);
  expectBody(first, locale, where);
  expectSpacing(lines, locale, where);
  expectSchools(lines, locale, where);
  expectJustified(lines, where);
  await expectRules(pdf, lines, where);
  await expectBullets(pdf, locale, where);
}

/** Whether `text`'s first or last `size` letters are on `page` (compared without whitespace). */
function onPage(lines: PlacedLine[], page: number, text: string, end: 'start' | 'end'): boolean {
  const all = lines
    .filter((line) => line.page === page)
    .map((line) => compact(line.text))
    .join('');
  const wanted = compact(text);
  return all.includes(end === 'start' ? wanted.slice(0, 24) : wanted.slice(-24));
}

/**
 * Criterion 4 (MP-PDF-06), as the original breaks its pages: every heading is printed where its
 * bookmark points and shares its page with what follows; a project — name, stack, every
 * point — never splits, nor do an achievements line, a school or the languages; no line falls
 * into the foot margin.
 */
export async function expectWholeBlocks(pdf: Buffer, locale: Locale, where: string): Promise<void> {
  const lines = allLines(await readPdf(pdf));
  const words = cvFile(locale);
  for (const heading of printedHeadings(pdf)) {
    const top = heading.top * 0.75;
    const at = lines.findIndex(
      (line) =>
        line.page === heading.page &&
        line.top > top &&
        line.top < top + 30 &&
        compact(heading.title).toLowerCase().startsWith(compact(line.text).toLowerCase()),
    );
    const name = `${where} p${heading.page} "${heading.title}"`;
    expect(at, `${name} is printed where its bookmark points`).toBeGreaterThanOrEqual(0);
    expect(lines[at + 1]?.page, `${name} shares its page with what follows`).toBe(heading.page);
  }
  for (const project of words.work.flatMap((job) => job.x.projects)) {
    const page = lineStarting(lines, project.name).page;
    for (const text of [...project.technologies.slice(-1), ...project.highlights]) {
      expect(
        onPage(lines, page, text, 'end'),
        `${where} ${project.name}: "${text}" on its page`,
      ).toBe(true);
    }
  }
  for (const job of words.work) {
    const head = compact(job.x.achievements).slice(0, 24);
    const page = lines.find((line) => compact(line.text).includes(head))?.page ?? 0;
    expect(
      onPage(lines, page, job.x.achievements, 'end'),
      `${where} ${job.name}: achievements whole`,
    ).toBe(true);
  }
  for (const school of words.education) {
    const page = lineStarting(lines, school.institution).page;
    expect(onPage(lines, page, school.area, 'start'), `${where} ${school.institution}: whole`).toBe(
      true,
    );
  }
  const languages = lineStarting(lines, words.languages[0]?.language ?? '-');
  expect(lines[lines.indexOf(languages) - 1]?.page, `${where}: languages whole`).toBe(
    languages.page,
  );
  for (const line of lines) {
    expect(line.top, `${where} "${line.text}" above the foot margin`).toBeLessThan(
      PAPER.height - PAPER.foot + 1,
    );
  }
}
