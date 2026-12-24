import { describe, expect, it } from 'vitest';
import { formatDay, formatMonth, formatPeriod, shortUrl, yearsSince } from '../src/lib/cv-format';
import { en } from '../src/i18n/en';
import { uk, yearsOfExperienceUk } from '../src/i18n/uk';

describe('formatMonth', () => {
  it('words a month day-first and keeps a bare year', () => {
    expect(formatMonth('2026-08')).toBe('08.2026');
    expect(formatMonth('2019-12')).toBe('12.2019');
    expect(formatMonth('2009')).toBe('2009');
  });

  it('refuses any other shape', () => {
    expect(() => formatMonth('08.2026')).toThrow('expected YYYY-MM or YYYY');
    expect(() => formatMonth('2026-8')).toThrow();
  });
});

describe('formatPeriod', () => {
  it('joins the ends with an arrow and words an open end in the page language', () => {
    expect(formatPeriod('2022-08', '2025-02', en.cv.present)).toBe('08.2022 → 02.2025');
    expect(formatPeriod('2026-08', null, en.cv.present)).toBe('08.2026 → now');
    expect(formatPeriod('2026-08', null, uk.cv.present)).toBe('08.2026 → дотепер');
    expect(formatPeriod('2009', '2014', en.cv.present)).toBe('2009 → 2014');
  });
});

describe('formatDay', () => {
  it('words the updated date day-first in both languages', () => {
    expect(formatDay('2026-12-23')).toBe('23.12.2026');
    expect(en.cv.updated(formatDay('2026-12-23'))).toBe('updated 23.12.2026');
    expect(uk.cv.updated(formatDay('2026-12-23'))).toBe('оновлено 23.12.2026');
  });

  it('refuses any other shape', () => {
    expect(() => formatDay('2026-12')).toThrow('expected YYYY-MM-DD');
  });
});

describe('shortUrl', () => {
  it('shows an address without its scheme, www or a bare slash', () => {
    expect(shortUrl('https://gaurastudio.com')).toBe('gaurastudio.com');
    expect(shortUrl('https://www.linkedin.com/in/someone')).toBe('linkedin.com/in/someone');
    expect(shortUrl('https://github.com/phase1912')).toBe('github.com/phase1912');
  });
});

describe('years of experience', () => {
  it('reads naturally in English', () => {
    expect(en.cv.experience(7)).toBe('7 years of experience');
    expect(en.cv.experience(1)).toBe('1 year of experience');
  });

  it.each([
    [1, '1 рік досвіду'],
    [2, '2 роки досвіду'],
    [4, '4 роки досвіду'],
    [5, '5 років досвіду'],
    [7, '7 років досвіду'],
    [11, '11 років досвіду'],
    [12, '12 років досвіду'],
    [21, '21 рік досвіду'],
    [22, '22 роки досвіду'],
  ] as const)('takes the Ukrainian plural form for %i', (years, expected) => {
    expect(yearsOfExperienceUk(years)).toBe(expected);
  });
});

describe('yearsSince', () => {
  it('counts whole years in months, UTC, never below zero', () => {
    expect(yearsSince('2019-12', new Date('2026-11-30T23:59:00Z'))).toBe(6);
    expect(yearsSince('2019-12', new Date('2026-12-01T00:00:00Z'))).toBe(7);
    expect(yearsSince('2030-01', new Date('2026-12-23T12:00:00Z'))).toBe(0);
  });
});
