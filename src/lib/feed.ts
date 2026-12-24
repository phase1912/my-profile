import { readFileSync, statSync } from 'node:fs';
import { z } from 'astro/zod';

/**
 * The nightly data feed, version 1 (f6): the private monorepo's numbers — commits per day,
 * pull requests, active days — and its tasks labelled `public`, which the home page (f8) and
 * the tasks page (f10) draw. The monorepo's nightly job writes it to the public repository
 * `phase1912/my-profile-data`; `npm run feed:pull` copies it to `src/data/feed.json`. Everything
 * here is checked
 * before a page sees it: strict objects (no unknown field), real calendar dates, counts that
 * add up, short public texts with no control character. Plain module (no `astro:*` import), so
 * the build step, the pages, the scripts and Vitest share it.
 */

export const FEED_VERSION = 1;
/** Where `npm run feed:pull` writes the feed and the build reads it (git-ignored). */
export const DEFAULT_FEED_FILE = 'src/data/feed.json';
/** The zone the monorepo buckets commits by day in. */
export const FEED_TIME_ZONE = 'Europe/Warsaw';
export const FEED_APPS = ['budget-planner', 'life-planner', 'accounts'] as const;
export const TASK_KINDS = ['bug', 'feature'] as const;
export const TASK_STATUSES = ['next', 'in-progress', 'done'] as const;
export const MAX_TASKS = 300;
export const TITLE_MAX = 120;
export const NOTE_MAX = 240;

/**
 * The text rules shared with the monorepo's producer (docs/features/feed.md, "Text rules";
 * both test tests/fixtures/feed-text-vectors.json). Refused anywhere: Unicode `Cc` (line
 * breaks and tabs included), U+2028 and U+2029, and the bidirectional embeddings, overrides
 * and isolates U+202A–U+202E and U+2066–U+2069, which can make a title read differently.
 */
const CONTROL = /[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]/u;
/** What does not count as content: JS whitespace (`\s`) and the zero-width characters. */
const INVISIBLE = /[\s\u200B-\u200D\u2060\uFEFF]/gu;
/** Blank: nothing is left once whitespace and zero-width characters are removed. */
const isBlank = (text: string): boolean => text.replace(INVISIBLE, '') === '';

/** A calendar date, `YYYY-MM-DD`, that exists (2026-02-30 does not). */
const isoDate = z.iso.date({ error: 'expected a real calendar date (YYYY-MM-DD)' });
const isRealDate = (text: string): boolean => isoDate.safeParse(text).success;
const count = z.int().nonnegative();

/** A text a visitor reads: at most `max` code points, not blank, no refused character. */
const publicText = (max: number) =>
  z
    .string()
    .refine((text) => !isBlank(text), 'must not be blank')
    .refine((text) => [...text].length <= max, `must be at most ${max} characters`)
    .refine((text) => !CONTROL.test(text), 'must not contain a control character');

/** The day `instant` falls on in `timeZone`, as `YYYY-MM-DD`. */
function dayIn(timeZone: string, instant: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * One public task: every field is always present. The title is the issue's, as written; the
 * Ukrainian title and the notes come only from marked lines of the issue, `null` when it has
 * none. `closedAt` is set exactly when the task is done.
 */
const task = z
  .strictObject({
    app: z.enum(FEED_APPS),
    kind: z.enum(TASK_KINDS),
    status: z.enum(TASK_STATUSES),
    title: publicText(TITLE_MAX),
    note: publicText(NOTE_MAX).nullable(),
    titleUk: publicText(TITLE_MAX).nullable(),
    noteUk: publicText(NOTE_MAX).nullable(),
    openedAt: isoDate,
    updatedAt: isoDate,
    closedAt: isoDate.nullable(),
  })
  .superRefine((t, ctx) => {
    if ((t.closedAt !== null) !== (t.status === 'done')) {
      const message =
        t.closedAt === null
          ? 'a done task needs its closing date'
          : 'only a done task has a closing date';
      ctx.addIssue({ code: 'custom', path: ['closedAt'], message });
    }
    if (t.updatedAt < t.openedAt) {
      ctx.addIssue({ code: 'custom', path: ['updatedAt'], message: 'is before openedAt' });
    }
    if (t.closedAt !== null && t.closedAt < t.openedAt) {
      ctx.addIssue({ code: 'custom', path: ['closedAt'], message: 'is before openedAt' });
    }
  });

const activity = z.strictObject({
  /** Commits per day, `YYYY-MM-DD` → a positive whole number; days without commits are left out. */
  days: z.record(z.string(), z.int().positive()),
  commits: count,
  pullRequests: count,
  activeDays: count,
});

const shape = z.strictObject({
  version: z.literal(FEED_VERSION),
  /** When the monorepo made the feed, in UTC (`2026-12-24T03:47:12Z`). */
  generatedAt: z.iso.datetime({ error: 'expected a UTC time (2026-12-24T03:47:12Z)' }),
  /** The first day counted. */
  since: isoDate,
  timeZone: z.literal(FEED_TIME_ZONE),
  activity,
  tasks: z.array(task).max(MAX_TASKS, `at most ${MAX_TASKS} tasks`),
});

type Shape = z.infer<typeof shape>;
type Context = z.RefinementCtx;

/** Each day is a real date between `since` and the feed's own day; the totals are theirs. */
function checkActivity(feed: Shape, today: string, ctx: Context): void {
  const days = Object.entries(feed.activity.days);
  for (const [day] of days) {
    const path = ['activity', 'days', day];
    if (!isRealDate(day)) ctx.addIssue({ code: 'custom', path, message: 'is not a real date' });
    else if (day < feed.since || day > today) {
      const message = `is outside ${feed.since}..${today} (since..generatedAt in ${feed.timeZone})`;
      ctx.addIssue({ code: 'custom', path, message });
    }
  }
  const sum = days.reduce((total, [, commits]) => total + commits, 0);
  if (feed.activity.commits !== sum) {
    const message = `is ${feed.activity.commits}, but the days add up to ${sum}`;
    ctx.addIssue({ code: 'custom', path: ['activity', 'commits'], message });
  }
  if (feed.activity.activeDays !== days.length) {
    const message = `is ${feed.activity.activeDays}, but ${days.length} days have commits`;
    ctx.addIssue({ code: 'custom', path: ['activity', 'activeDays'], message });
  }
}

/** No task date lies after the feed's own day. */
function checkTaskDays(feed: Shape, today: string, ctx: Context): void {
  feed.tasks.forEach((t, index) => {
    for (const field of ['openedAt', 'updatedAt', 'closedAt'] as const) {
      const day = t[field];
      if (day !== null && day > today) {
        const message = `is after the feed was made (${today})`;
        ctx.addIssue({ code: 'custom', path: ['tasks', index, field], message });
      }
    }
  });
}

/** The whole feed: the shape above, then the rules that compare its fields. */
export const feedSchema = shape.superRefine((feed, ctx) => {
  const today = dayIn(feed.timeZone, feed.generatedAt);
  if (feed.since > today) {
    const message = `is after the day the feed was made (${today})`;
    ctx.addIssue({ code: 'custom', path: ['since'], message });
  }
  checkActivity(feed, today, ctx);
  checkTaskDays(feed, today, ctx);
});

export type Feed = z.infer<typeof feedSchema>;

/**
 * The day the feed was made, in its own time zone (23:30 UTC is already the next day in
 * Warsaw): the last day its counts can hold, where the home page's heatmap ends.
 */
export function feedDay(feed: Pick<Feed, 'generatedAt' | 'timeZone'>): string {
  return dayIn(feed.timeZone, feed.generatedAt);
}
export type FeedActivity = Feed['activity'];
export type FeedTask = Feed['tasks'][number];
export type FeedApp = (typeof FEED_APPS)[number];
export type TaskKind = (typeof TASK_KINDS)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];

/**
 * Validates raw feed data. Throws with every failing field's path (`tasks.0.title: …`,
 * `activity.commits: …`), prefixed by `source` — the build stops on it, so a bad night never
 * replaces the live site. Returns the data unchanged: the schema transforms nothing.
 */
export function parseFeed(data: unknown, source = 'the feed'): Feed {
  const result = feedSchema.safeParse(data);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new Error(`${source} is invalid:\n${lines.join('\n')}`);
  }
  return result.data;
}

/** The feed's file: `FEED_FILE` when set (tests, another checkout), else `src/data/feed.json`. */
export function feedFile(env: Record<string, string | undefined> = process.env): string {
  return env['FEED_FILE']?.trim() || DEFAULT_FEED_FILE;
}

const isMissing = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** The feeds this process has read, by file; reused while the file's size and time are the same. */
const cache = new Map<string, { stamp: string; feed: Feed }>();

/**
 * The feed for the pages (f8, f10), parsed and typed, or `null` when there is none yet (no
 * feed published, or `npm run feed:pull` not run): the blocks that need it are then not drawn,
 * never filled with zeros or sample data. A file that is not JSON or breaks the schema throws,
 * naming the file and the field, so the build fails. Paths are relative to the working folder.
 * The header, the home page and the board all ask for it on every page: a file is read and
 * checked once while its size and modification time stay the same, so every page of one build
 * sees the same answer.
 */
export function getFeed(file: string = feedFile()): Feed | null {
  let stamp: string;
  try {
    const info = statSync(file);
    stamp = `${info.size}:${info.mtimeMs}`;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
  const known = cache.get(file);
  if (known?.stamp === stamp) return known.feed;
  const feed = readFeed(file);
  cache.set(file, { stamp, feed });
  return feed;
}

/** Reads and validates one feed file; a file that vanishes meanwhile throws like any read error. */
function readFeed(file: string): Feed {
  const text = readFileSync(file, 'utf8');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${file} is not JSON: ${reason}`, { cause: error });
  }
  return parseFeed(data, file);
}
