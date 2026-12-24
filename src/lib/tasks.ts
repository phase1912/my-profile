import type { Locale } from '../i18n';
import type { FeedTask } from './feed';

/**
 * The public tasks the site shows from the feed (f6): which ones the home page previews and
 * how each is worded (MP-HOME-14). Plain functions, shared by the page and the tests.
 */

/** How many tasks the home page previews. */
export const PREVIEW_SIZE = 4;

/** The newest first: opened later, then updated later; the feed's order breaks a tie. */
const newestFirst = (a: FeedTask, b: FeedTask): number =>
  b.openedAt.localeCompare(a.openedAt) || b.updatedAt.localeCompare(a.updatedAt);

/** The most recently closed first, then the newest. */
const latestClosedFirst = (a: FeedTask, b: FeedTask): number =>
  (b.closedAt ?? '').localeCompare(a.closedAt ?? '') || newestFirst(a, b);

/**
 * The home page's preview (plan f8, "Tasks preview"): up to `size` tasks — those in progress,
 * then the next ones, the newest first within each; when fewer are open, the most recently
 * closed fill the rest. Empty when the feed has no open and no closed task.
 */
export function previewTasks(tasks: readonly FeedTask[], size: number = PREVIEW_SIZE): FeedTask[] {
  const open = (status: FeedTask['status']): FeedTask[] =>
    tasks.filter((task) => task.status === status).sort(newestFirst);
  const picked = [...open('in-progress'), ...open('next')].slice(0, size);
  const closed = tasks.filter((task) => task.status === 'done').sort(latestClosedFirst);
  return [...picked, ...closed.slice(0, Math.max(0, size - picked.length))];
}

/** What a task's status line says: a closed bug is `fixed`, any other closed task `done`. */
export type TaskLabel = 'in-progress' | 'next' | 'done' | 'fixed';

/** The status word a task shows (B-home draws a closed bug as `✓ fixed`). */
export function taskLabel(task: Pick<FeedTask, 'status' | 'kind'>): TaskLabel {
  if (task.status !== 'done') return task.status;
  return task.kind === 'bug' ? 'fixed' : 'done';
}

/**
 * A task's title in the page's language: the Ukrainian text on a Ukrainian page when the feed
 * has one, otherwise the issue's title as written, marked English (the issues are written in
 * English), so a Ukrainian page announces it in the right voice.
 */
export function taskTitle(
  task: Pick<FeedTask, 'title' | 'titleUk'>,
  locale: Locale,
): { text: string; lang: Locale } {
  if (locale === 'uk' && task.titleUk !== null) return { text: task.titleUk, lang: 'uk' };
  return { text: task.title, lang: 'en' };
}

/**
 * A task's note in the page's language, like `taskTitle`: the Ukrainian note on a Ukrainian
 * page when the feed has one, otherwise the issue's note as written (marked English); `null`
 * when the task has no note at all, so the card draws no empty line.
 */
export function taskNote(
  task: Pick<FeedTask, 'note' | 'noteUk'>,
  locale: Locale,
): { text: string; lang: Locale } | null {
  if (locale === 'uk' && task.noteUk !== null) return { text: task.noteUk, lang: 'uk' };
  return task.note === null ? null : { text: task.note, lang: 'en' };
}
