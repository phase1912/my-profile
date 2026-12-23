import type { Locale } from '../i18n';
import en from '../content/cv/en.json';
import uk from '../content/cv/uk.json';
import { cvSchema, type Cv } from './cv-schema';

export type { Cv, CvJob, CvProject } from './cv-schema';

/** Where the summary says how many years: the number is computed, never written. */
export const YEARS_TOKEN = '{years}';

const files: Record<Locale, unknown> = { en, uk };

/**
 * Whole years of work since `basics.x.careerStart`, counted in months, so the number goes up
 * on its own in the career's anniversary month (December): 7 on 2026-12-23, 8 on 2027-12-01
 * (MP-CV-01). Reads `today` in UTC; a start in the future gives 0.
 */
export function yearsOfExperience(cv: Cv, today: Date): number {
  const [year, month] = cv.basics.x.careerStart.split('-').map(Number) as [number, number];
  const months = (today.getUTCFullYear() - year) * 12 + (today.getUTCMonth() + 1 - month);
  return Math.max(0, Math.floor(months / 12));
}

/**
 * Validates one language's raw CV data against the schema and fills the years into the
 * summary. Throws with every failing field's path (`work.0.startDate: …`) — the page build
 * and the tests use this one function, so neither can read a CV the schema rejects.
 */
export function parseCv(data: unknown, today: Date): Cv {
  const result = cvSchema.safeParse(data);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new Error(`CV data is invalid:\n${lines.join('\n')}`);
  }
  const cv = result.data;
  const years = String(yearsOfExperience(cv, today));
  return {
    ...cv,
    basics: { ...cv.basics, summary: cv.basics.summary.replace(YEARS_TOKEN, years) },
  };
}

/**
 * The CV of one language, parsed and typed, for the CV page (f4) and the PDF (f5): one data
 * file per language feeds both (MP-CV-16). `today` decides the years of experience (the
 * build date by default); `meta.lastModified` is the page's "updated" line (MP-CV-12).
 */
export function getCv(locale: Locale, today: Date = new Date()): Cv {
  return parseCv(files[locale], today);
}
