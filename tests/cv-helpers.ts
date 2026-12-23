import { readFileSync } from 'node:fs';
import type { Locale } from '../src/i18n';

/** The day the plan's figures were set (criterion 6): years = 7. */
export const PLAN_DAY = new Date('2026-12-23T12:00:00Z');

/** One language's CV file as written on disk, before the schema reads it. */
export function rawCv(locale: Locale): Record<string, unknown> {
  return JSON.parse(readFileSync(`src/content/cv/${locale}.json`, 'utf8')) as Record<
    string,
    unknown
  >;
}

/** Every string inside a JSON value, depth first: what a reader could see. */
export function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(strings);
  return [];
}
