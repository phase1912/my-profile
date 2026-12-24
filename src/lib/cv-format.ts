/**
 * How the CV page words its data (MP-CV-05, -09, -12): the data keeps dates as `YYYY-MM`,
 * `YYYY` or `YYYY-MM-DD` and the page prints them the way both languages read them,
 * day and month first with dots (`08.2026`, `23.12.2026`). Also `yearsSince`, the one
 * calculation of the years of experience (MP-CV-01), shared by the build and the tests.
 */

/** `2026-08` → `08.2026`; a bare year (`2009`) stays as it is. Throws on any other shape. */
export function formatMonth(date: string): string {
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec(date);
  if (!match) throw new Error(`expected YYYY-MM or YYYY, got "${date}"`);
  const [, year, month] = match;
  return month ? `${month}.${year}` : `${year}`;
}

/**
 * A period as the boards draw it: `08.2022 → 02.2025`, or `08.2026 → now` while it runs
 * (`end` is null). `present` is the page language's word for the open end.
 */
export function formatPeriod(start: string, end: string | null, present: string): string {
  return `${formatMonth(start)} → ${end === null ? present : formatMonth(end)}`;
}

/** `2026-12-23` → `23.12.2026`: the "updated" line (MP-CV-12). Throws on any other shape. */
export function formatDay(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`expected YYYY-MM-DD, got "${date}"`);
  const [, year, month, day] = match;
  return `${day}.${month}.${year}`;
}

/** What a reader sees of an address: `https://www.example.com/a` → `example.com/a`. */
export function shortUrl(url: string): string {
  const { host, pathname } = new URL(url);
  return `${host.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`;
}

/**
 * Whole years since `careerStart` (`YYYY-MM`), counted in months in UTC, so the number goes
 * up on its own in the anniversary month; a start in the future gives 0. The one calculation
 * behind `yearsOfExperience` (MP-CV-01), kept free of the data files so tests reuse it.
 */
export function yearsSince(careerStart: string, today: Date): number {
  const [year, month] = careerStart.split('-').map(Number) as [number, number];
  const months = (today.getUTCFullYear() - year) * 12 + (today.getUTCMonth() + 1 - month);
  return Math.max(0, Math.floor(months / 12));
}
