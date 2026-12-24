import { describe, expect, it } from 'vitest';
import { wordsFor } from '../src/i18n';
import { pluralUk } from '../src/i18n/uk';
import { feedDay, getFeed, type Feed } from '../src/lib/feed';
import {
  calendarDay,
  heatmapWeeks,
  heatStep,
  MAX_WEEKS,
  monthLabels,
  PHONE_WEEKS,
} from '../src/lib/heatmap';

// Criterion 6 of docs/mvp/my-profile/plans/f8-home.md (MP-HOME-12): the heatmap's week and
// step math and its words, on the home fixture (the board's own day counts, test data).

const FIXTURE = 'tests/fixtures/feed-home.json';

function fixture(): Feed {
  const feed = getFeed(FIXTURE);
  if (!feed) throw new Error(`${FIXTURE} is missing`);
  return feed;
}

/** Whitespace as plain spaces: Ukrainian numbers group digits with a non-breaking space. */
const plain = (text: string): string => text.replace(/\s/g, ' ');

describe('heatStep · five steps as B-home colours them', () => {
  it.each([
    [0, 0],
    [1, 1],
    [9, 1],
    [10, 2],
    [24, 2],
    [25, 3],
    [49, 3],
    [50, 4],
    [95, 4],
  ] as const)('%i commits → step %i', (commits, step) => {
    expect(heatStep(commits)).toBe(step);
  });
});

describe('calendarDay', () => {
  it('names the weekday from Monday (0) to Sunday (6), the month from 0', () => {
    expect(calendarDay('2026-08-17')).toEqual({
      date: '2026-08-17',
      year: 2026,
      month: 7,
      day: 17,
      weekday: 0,
    });
    expect(calendarDay('2026-08-23').weekday).toBe(6);
    expect(calendarDay('2026-03-29').weekday, 'the clock change does not move a day').toBe(6);
  });
});

describe('heatmapWeeks · one cell per day since the feed began, Monday-first', () => {
  const feed = fixture();
  const weeks = heatmapWeeks(feed.activity.days, feed.since, feedDay(feed));
  const drawn = weeks.flatMap((week) => week.days).filter((day) => day !== null);

  it('starts on the Monday of the first week and ends with the feed’s own day', () => {
    expect(weeks).toHaveLength(19);
    expect(weeks[0]?.start).toBe('2026-08-17');
    expect(weeks[0]?.days[0], 'Monday 17 August is before since: no cell').toBeNull();
    expect(drawn[0]?.date).toBe('2026-08-18');
    expect(drawn.at(-1)?.date).toBe('2026-12-24');
    expect(weeks.at(-1)?.days.slice(4), 'Friday to Sunday after the feed’s day').toEqual([
      null,
      null,
      null,
    ]);
    expect(drawn).toHaveLength(129);
  });

  it('gives every day the feed’s commits (none when left out) and its step', () => {
    for (const day of drawn) {
      const commits = feed.activity.days[day.date] ?? 0;
      expect(day.commits, day.date).toBe(commits);
      expect(day.step, day.date).toBe(heatStep(commits));
    }
    expect(drawn.reduce((sum, day) => sum + day.commits, 0)).toBe(feed.activity.commits);
    expect(drawn.filter((day) => day.commits > 0)).toHaveLength(feed.activity.activeDays);
    expect(new Set(drawn.map((day) => day.step))).toEqual(new Set([0, 1, 2, 3, 4]));
  });

  it('lays each column out Monday to Sunday', () => {
    for (const week of weeks) {
      week.days.forEach((day, index) => {
        if (day) expect(day.weekday, day.date).toBe(index);
      });
    }
  });
});

describe('monthLabels · the names above the columns shown', () => {
  const feed = fixture();
  const weeks = heatmapWeeks(feed.activity.days, feed.since, feedDay(feed));

  it('names a month above the column holding its first day, and the first column', () => {
    const named = monthLabels(weeks).flatMap((month, index) =>
      month === null ? [] : [[index, month] as const],
    );
    expect(named).toEqual([
      [0, 7],
      [2, 8],
      [6, 9],
      [10, 10],
      [15, 11],
    ]);
  });

  it('leaves the first column unnamed when the next name is one column away', () => {
    expect(monthLabels(heatmapWeeks({}, '2026-08-27', '2026-09-20'))).toEqual([
      null,
      8,
      null,
      null,
    ]);
  });

  it(`names the phone's latest ${PHONE_WEEKS} weeks on their own: its first column has its month`, () => {
    const phone = weeks.slice(-PHONE_WEEKS);
    expect(phone[0]?.start).toBe('2026-09-28');
    expect(monthLabels(phone)).toEqual([
      9,
      null,
      null,
      null,
      10,
      null,
      null,
      null,
      null,
      11,
      null,
      null,
      null,
    ]);
  });
});

describe('heatmapWeeks · the range’s ends', () => {
  it(`keeps at most the latest ${MAX_WEEKS} weeks, every day of them counted`, () => {
    const long = heatmapWeeks({ '2026-12-24': 3 }, '2025-01-01', '2026-12-24');
    expect(long).toHaveLength(MAX_WEEKS);
    expect(long.at(-1)?.days[3]?.commits).toBe(3);
    expect(long[0]?.days.every((day) => day !== null)).toBe(true);
  });

  it('keeps every week of a 40-week feed and the latest 53 of a 60-week one', () => {
    const forty = heatmapWeeks({}, '2026-08-18', '2027-05-18');
    expect([forty.length, forty[0]?.start, forty.at(-1)?.start]).toEqual([
      40,
      '2026-08-17',
      '2027-05-17',
    ]);
    const sixty = heatmapWeeks({}, '2026-08-18', '2027-10-05');
    expect([sixty.length, sixty[0]?.start, sixty.at(-1)?.start]).toEqual([
      MAX_WEEKS,
      '2026-10-05',
      '2027-10-04',
    ]);
    expect(monthLabels(sixty)[0], 'the first week kept names its month').toBe(9);
    expect(monthLabels(sixty.slice(-PHONE_WEEKS))[0]).toBe(6);
  });

  it('ends on the feed’s day in Warsaw: 23:30 UTC is already the next day', () => {
    expect(feedDay({ generatedAt: '2026-12-24T23:30:00Z', timeZone: 'Europe/Warsaw' })).toBe(
      '2026-12-25',
    );
  });
});

describe('the heatmap’s words in both languages (MP-HOME-12, criterion 11)', () => {
  const en = wordsFor('en').home.activity;
  const uk = wordsFor('uk').home.activity;
  const day = calendarDay('2026-08-17');

  it('labels a day like the board: "Mon 17 Aug: 12 commits"', () => {
    expect(en.day(day, 12)).toBe('Mon 17 Aug: 12 commits');
    expect(en.day(calendarDay('2026-12-24'), 1)).toBe('Thu 24 Dec: 1 commit');
    expect(en.day(day, 0)).toBe('Mon 17 Aug: 0 commits');
  });

  it('labels a day in Ukrainian with the plural Ukrainian needs', () => {
    expect(uk.day(day, 12)).toBe('Пн 17 серпня: 12 комітів');
    expect(uk.day(day, 1)).toBe('Пн 17 серпня: 1 коміт');
    expect(uk.day(day, 3)).toBe('Пн 17 серпня: 3 коміти');
    expect(uk.day(calendarDay('2026-12-27'), 21)).toBe('Нд 27 грудня: 21 коміт');
  });

  it('sums the heatmap up for screen readers', () => {
    const since = calendarDay('2026-08-18');
    expect(en.summary(1786, 102, since)).toBe('1,786 commits on 102 days since 18 August 2026');
    expect(en.summary(1, 1, since)).toBe('1 commit on 1 day since 18 August 2026');
    expect(plain(uk.summary(1786, 102, since))).toBe(
      '1 786 комітів за 102 активні дні з 18 серпня 2026 року',
    );
    expect(plain(uk.summary(21, 1, since))).toBe(
      '21 коміт за 1 активний день з 18 серпня 2026 року',
    );
  });

  it('chooses the Ukrainian plural by the last digits', () => {
    const forms = (count: number): string => pluralUk(count, 'one', 'few', 'many');
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map(forms)).toEqual([
      'one',
      'few',
      'few',
      'many',
      'many',
      'many',
      'many',
      'one',
      'few',
      'many',
      'one',
      'many',
    ]);
  });

  it('formats the counts as each language writes numbers', () => {
    expect(en.number(1786)).toBe('1,786');
    expect(plain(uk.number(1786))).toBe('1 786');
  });
});
