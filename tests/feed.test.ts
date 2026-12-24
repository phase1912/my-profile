import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FEED_FILE, feedFile, getFeed, MAX_TASKS, parseFeed } from '../src/lib/feed';
import { folderWith, removeTempFolders } from './cli';

// Criteria 1–3 of docs/mvp/my-profile/plans/f6-data-feed.md: the feed's schema (version 1)
// and its loader, on the test fixture (made-up tasks, clearly marked as test data).

afterAll(removeTempFolders);
afterEach(() => vi.unstubAllEnvs());

const FIXTURE = 'tests/fixtures/feed-valid.json';
const fixtureText = readFileSync(FIXTURE, 'utf8');

/** The feed as loose JSON, so a test can break any rule. */
interface Loose {
  [key: string]: unknown;
  activity: { [key: string]: unknown; days: Record<string, unknown> };
  tasks: Record<string, unknown>[];
}

const fresh = (): Loose => JSON.parse(fixtureText) as Loose;

/** Task `index` of a loose feed (the fixture has three). */
function task(feed: Loose, index: number): Record<string, unknown> {
  const found = feed.tasks[index];
  if (!found) throw new Error(`the fixture has no task ${index}`);
  return found;
}

/** The fixture with `change` applied, parsed; the error text when it fails, '' when it passes. */
function failureOf(change: (feed: Loose) => void): string {
  const feed = fresh();
  change(feed);
  try {
    parseFeed(feed, 'feed.json');
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('criterion 1 · MP-HOME-12, MP-HOME-13, MP-HOME-14 · a valid feed is read unchanged', () => {
  it('getFeed() returns the file at FEED_FILE exactly as written', () => {
    vi.stubEnv('FEED_FILE', FIXTURE);
    expect(getFeed()).toStrictEqual(JSON.parse(fixtureText));
  });

  it('getFeed() reads a file once while it is unchanged, and again when it changes', () => {
    const root = folderWith({ 'feed.json': fixtureText });
    const file = join(root, 'feed.json');
    const first = getFeed(file);
    expect(getFeed(file), 'the same answer for every page').toBe(first);
    writeFileSync(file, JSON.stringify(fresh()));
    const again = getFeed(file);
    expect(again, 'read again').not.toBe(first);
    expect(again).toStrictEqual(first);
  });

  it('the edges pass: 120-character titles, 240-character notes, 300 tasks, a day after UTC midnight', () => {
    expect(
      failureOf((feed) => {
        task(feed, 0)['title'] = 'T'.repeat(120);
        task(feed, 0)['titleUk'] = 'Т'.repeat(120);
        task(feed, 0)['note'] = 'n'.repeat(240);
        task(feed, 0)['noteUk'] = 'н'.repeat(240);
        feed.tasks = Array.from({ length: MAX_TASKS }, () => ({ ...task(feed, 0) }));
      }),
    ).toBe('');
    // 23:30 UTC is already the next day in Warsaw, where the commits are counted.
    expect(
      failureOf((feed) => {
        feed['generatedAt'] = '2026-12-24T23:30:00Z';
        feed.activity.days = { '2026-12-25': 3 };
        feed.activity['commits'] = 3;
        feed.activity['activeDays'] = 1;
      }),
    ).toBe('');
  });
});

describe('criterion 2 · MP-HOME-12 · no feed yet', () => {
  it('getFeed() is null when the file does not exist', () => {
    vi.stubEnv('FEED_FILE', join(folderWith({}), 'feed.json'));
    expect(getFeed()).toBeNull();
  });

  it('reads src/data/feed.json unless FEED_FILE names another file', () => {
    expect(DEFAULT_FEED_FILE).toBe('src/data/feed.json');
    expect(feedFile({})).toBe('src/data/feed.json');
    expect(feedFile({ FEED_FILE: ' ' })).toBe('src/data/feed.json');
    expect(feedFile({ FEED_FILE: 'other.json' })).toBe('other.json');
  });
});

/** One broken rule: what it is, the field the error must name, and how the fixture breaks it. */
type Broken = [rule: string, field: RegExp, change: (feed: Loose) => void];

const BROKEN: Broken[] = [
  ['an unknown top-level field', /^\(root\): .*"extra"/m, (f) => void (f['extra'] = 1)],
  ['an unknown task field', /^tasks\.1: .*"author"/m, (f) => void (task(f, 1)['author'] = 'x')],
  ['an unknown activity field', /^activity: .*"stars"/m, (f) => void (f.activity['stars'] = 2)],
  ['a missing task field', /^tasks\.1\.note: /m, (f) => void delete task(f, 1)['note']],
  ['another version', /^version: /m, (f) => void (f['version'] = 2)],
  ['a local time', /^generatedAt: /m, (f) => void (f['generatedAt'] = '2026-12-24T04:47:12+01:00')],
  ['another time zone', /^timeZone: /m, (f) => void (f['timeZone'] = 'UTC')],
  ['a start after the feed', /^since: /m, (f) => void (f['since'] = '2026-12-25')],
  [
    'a day before since',
    /^activity\.days\.2026-08-17: /m,
    (f) => void (f.activity.days = { '2026-08-17': 14, '2026-08-19': 9, '2026-12-24': 2 }),
  ],
  [
    'a day after generatedAt',
    /^activity\.days\.2026-12-25: /m,
    (f) => void (f.activity.days['2026-12-25'] = 1),
  ],
  [
    'a day that is not a date',
    /^activity\.days\.2026-02-30: /m,
    (f) => void (f.activity.days['2026-02-30'] = 1),
  ],
  [
    'a day of zero commits',
    /^activity\.days\.2026-08-19: /m,
    (f) => void (f.activity.days['2026-08-19'] = 0),
  ],
  [
    'a fractional day',
    /^activity\.days\.2026-08-19: /m,
    (f) => void (f.activity.days['2026-08-19'] = 8.5),
  ],
  [
    'commits that do not add up',
    /^activity\.commits: .*25/m,
    (f) => void (f.activity['commits'] = 26),
  ],
  [
    'active days that do not add up',
    /^activity\.activeDays: .*3/m,
    (f) => void (f.activity['activeDays'] = 4),
  ],
  [
    'a fractional pull request count',
    /^activity\.pullRequests: /m,
    (f) => void (f.activity['pullRequests'] = 1.5),
  ],
  [
    'a negative pull request count',
    /^activity\.pullRequests: /m,
    (f) => void (f.activity['pullRequests'] = -1),
  ],
  ['an unknown app', /^tasks\.0\.app: /m, (f) => void (task(f, 0)['app'] = 'secret-app')],
  ['an unknown kind', /^tasks\.0\.kind: /m, (f) => void (task(f, 0)['kind'] = 'chore')],
  ['an unknown status', /^tasks\.0\.status: /m, (f) => void (task(f, 0)['status'] = 'blocked')],
  [
    'a 121-character title',
    /^tasks\.0\.title: .*120/m,
    (f) => void (task(f, 0)['title'] = 'T'.repeat(121)),
  ],
  [
    'a 121-character Ukrainian title',
    /^tasks\.0\.titleUk: /m,
    (f) => void (task(f, 0)['titleUk'] = 'Т'.repeat(121)),
  ],
  ['an empty title', /^tasks\.0\.title: /m, (f) => void (task(f, 0)['title'] = '')],
  ['a blank title', /^tasks\.0\.title: /m, (f) => void (task(f, 0)['title'] = '   ')],
  [
    'a 241-character note',
    /^tasks\.0\.note: .*240/m,
    (f) => void (task(f, 0)['note'] = 'n'.repeat(241)),
  ],
  [
    'a 241-character Ukrainian note',
    /^tasks\.0\.noteUk: /m,
    (f) => void (task(f, 0)['noteUk'] = 'н'.repeat(241)),
  ],
  [
    'a control character in a title',
    /^tasks\.0\.title: .*control/m,
    (f) => void (task(f, 0)['title'] = 'Line\nbreak'),
  ],
  [
    'a bell in a note',
    /^tasks\.0\.note: .*control/m,
    (f) => void (task(f, 0)['note'] = 'Ring\u0007'),
  ],
  [
    'a direction override in a note',
    /^tasks\.2\.noteUk: .*control/m,
    (f) => void (task(f, 2)['noteUk'] = 'a\u202Eb'),
  ],
  [
    'closedAt on an open task',
    /^tasks\.0\.closedAt: /m,
    (f) => void (task(f, 0)['closedAt'] = '2026-12-21'),
  ],
  [
    'a done task without closedAt',
    /^tasks\.2\.closedAt: /m,
    (f) => void (task(f, 2)['closedAt'] = null),
  ],
  [
    'an opening date that is not a date',
    /^tasks\.0\.openedAt: /m,
    (f) => void (task(f, 0)['openedAt'] = '2026-11-31'),
  ],
  [
    'an update before the opening',
    /^tasks\.0\.updatedAt: /m,
    (f) => void (task(f, 0)['updatedAt'] = '2026-11-30'),
  ],
  [
    'a closing before the opening',
    /^tasks\.2\.closedAt: /m,
    (f) => void (task(f, 2)['closedAt'] = '2026-09-09'),
  ],
  [
    'a date after the feed',
    /^tasks\.1\.updatedAt: /m,
    (f) => void (task(f, 1)['updatedAt'] = '2026-12-25'),
  ],
  [
    'more than 300 tasks',
    /^tasks: .*300/m,
    (f) => void (f.tasks = Array.from({ length: MAX_TASKS + 1 }, () => ({ ...task(f, 1) }))),
  ],
];

describe('criterion 3 · MP-HOME-13, MP-TASKS-06 · a broken rule fails naming the field', () => {
  for (const [rule, field, change] of BROKEN) {
    it(`refuses ${rule}`, () => {
      const message = failureOf(change);
      expect(message).toContain('feed.json is invalid');
      expect(message).toMatch(field);
    });
  }

  it('getFeed() throws for an invalid file, naming the file and the field', () => {
    const feed = fresh();
    task(feed, 0)['app'] = 'secret-app';
    const root = folderWith({ 'feed.json': JSON.stringify(feed), 'broken.json': '{"version":' });
    expect(() => getFeed(join(root, 'feed.json'))).toThrow(
      /feed\.json is invalid:\ntasks\.0\.app: /,
    );
    expect(() => getFeed(join(root, 'broken.json'))).toThrow(/broken\.json is not JSON/);
  });
});
