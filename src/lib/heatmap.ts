/**
 * The home page's commit heatmap (MP-HOME-12) as plain data, from the feed's commits per day:
 * Monday-first week columns from the week of `since` to the week of the feed's own day, one
 * cell per day in that range coloured by one of five steps, as B-home draws it. Days before
 * `since` and after the feed's day are empty slots (no cell, no label). Dates are calendar days
 * (`YYYY-MM-DD`, Europe/Warsaw as the feed counts them), computed in UTC so no clock change
 * shifts a day. The words (day and month names, the cell label) are the dictionaries'.
 */

/** A cell's colour step: none, under 10, under 25, under 50, 50 and more (B-home). */
export type HeatStep = 0 | 1 | 2 | 3 | 4;

/** At most a year of weeks: an older feed shows its latest 53. */
export const MAX_WEEKS = 53;

const DAY_MS = 86_400_000;

/** A calendar day and its parts; `month` 0–11, `weekday` 0 (Monday) – 6 (Sunday). */
export interface CalendarDay {
  date: string;
  year: number;
  month: number;
  day: number;
  weekday: number;
}

/** One drawn day: its commits and their step. */
export interface HeatDay extends CalendarDay {
  commits: number;
  step: HeatStep;
}

/** One column, Monday to Sunday; `null` for a day outside the counted range. */
export interface HeatWeek {
  start: string;
  days: (HeatDay | null)[];
}

/** How many of the latest weeks a phone shows (below 768 px). */
export const PHONE_WEEKS = 13;

/** The step of a day with `commits` commits. */
export function heatStep(commits: number): HeatStep {
  if (commits <= 0) return 0;
  if (commits < 10) return 1;
  if (commits < 25) return 2;
  if (commits < 50) return 3;
  return 4;
}

const timeOf = (date: string): number =>
  Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));

const dateAt = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** `2026-08-17` → its year, month (7), day (17) and weekday (0, a Monday). */
export function calendarDay(date: string): CalendarDay {
  const at = new Date(timeOf(date));
  return {
    date,
    year: at.getUTCFullYear(),
    month: at.getUTCMonth(),
    day: at.getUTCDate(),
    weekday: (at.getUTCDay() + 6) % 7,
  };
}

/**
 * The month names above `weeks` (0–11, or `null`): a column holding a month's first counted day
 * names that month, and the first column names its own month too, unless the next name stands
 * closer than two columns (they would overlap). Called on whatever window is shown, so one of
 * the first two columns shown names a month.
 */
export function monthLabels(weeks: readonly HeatWeek[]): (number | null)[] {
  const labels = weeks.map((week) => week.days.find((day) => day?.day === 1)?.month ?? null);
  const shown = weeks[0]?.days.find((day) => day !== null);
  const next = labels.findIndex((label, index) => index > 0 && label !== null);
  if (shown && labels[0] === null && (next === -1 || next >= 2)) labels[0] = shown.month;
  return labels;
}

/**
 * The heatmap's columns, oldest first: every week from the one holding `since` to the one
 * holding `last` (the feed's own day), the latest `maxWeeks` of them. `days` maps a day to its
 * commits; a day it leaves out had none.
 */
export function heatmapWeeks(
  days: Readonly<Record<string, number>>,
  since: string,
  last: string,
  maxWeeks: number = MAX_WEEKS,
): HeatWeek[] {
  const weeks: HeatWeek[] = [];
  const end = timeOf(last);
  for (let start = timeOf(since) - calendarDay(since).weekday * DAY_MS; start <= end;) {
    const cells = Array.from({ length: 7 }, (_, offset): HeatDay | null => {
      const date = dateAt(start + offset * DAY_MS);
      if (date < since || date > last) return null;
      const commits = days[date] ?? 0;
      return { ...calendarDay(date), commits, step: heatStep(commits) };
    });
    weeks.push({ start: dateAt(start), days: cells });
    start += 7 * DAY_MS;
  }
  return weeks.slice(-Math.max(1, maxWeeks));
}
