import { describe, expect, it } from 'vitest';
import type { FeedTask } from '../src/lib/feed';
import { previewTasks, taskLabel, taskTitle } from '../src/lib/tasks';

// Criterion 7 of docs/mvp/my-profile/plans/f8-home.md (MP-HOME-14): which public tasks the home
// page previews, in which order, and how each is worded.

/** A task with the given fields; the rest is filler a test does not look at. */
function task(title: string, fields: Partial<FeedTask>): FeedTask {
  return {
    app: 'budget-planner',
    kind: 'feature',
    status: 'next',
    title,
    note: null,
    titleUk: null,
    noteUk: null,
    openedAt: '2026-12-01',
    updatedAt: '2026-12-01',
    closedAt: null,
    ...fields,
  };
}

const titles = (tasks: FeedTask[]): string[] => tasks.map((t) => t.title);
const done = (title: string, closedAt: string, kind: FeedTask['kind'] = 'feature'): FeedTask =>
  task(title, { status: 'done', kind, closedAt, updatedAt: closedAt });

describe('previewTasks', () => {
  it('puts the tasks in progress first, then the next ones, the newest first in each', () => {
    const tasks = [
      task('next old', { openedAt: '2026-11-01' }),
      task('work old', { status: 'in-progress', openedAt: '2026-10-01' }),
      task('next new', { openedAt: '2026-12-10' }),
      task('work new', { status: 'in-progress', openedAt: '2026-12-15' }),
    ];
    expect(titles(previewTasks(tasks))).toEqual(['work new', 'work old', 'next new', 'next old']);
  });

  it('shows at most four, leaving the oldest next ones and every closed one out', () => {
    const tasks = [
      ...['a', 'b', 'c', 'd', 'e'].map((name, index) =>
        task(name, { openedAt: `2026-12-0${index + 1}` }),
      ),
      done('closed', '2026-12-20'),
    ];
    expect(titles(previewTasks(tasks))).toEqual(['e', 'd', 'c', 'b']);
  });

  it('fills up with the most recently closed when fewer than four are open', () => {
    const tasks = [
      done('closed long ago', '2026-09-01'),
      task('the only open one', { status: 'in-progress' }),
      done('closed lately', '2026-12-20', 'bug'),
      done('closed between', '2026-11-01'),
      done('closed earliest', '2026-08-20'),
    ];
    expect(titles(previewTasks(tasks))).toEqual([
      'the only open one',
      'closed lately',
      'closed between',
      'closed long ago',
    ]);
  });

  it('breaks a tie by the later update, then keeps the feed’s order', () => {
    const tasks = [
      task('first in the feed', {}),
      task('updated later', { updatedAt: '2026-12-05' }),
      task('second in the feed', {}),
    ];
    expect(titles(previewTasks(tasks))).toEqual([
      'updated later',
      'first in the feed',
      'second in the feed',
    ]);
  });

  it('is empty with no open and no closed task', () => {
    expect(previewTasks([])).toEqual([]);
  });
});

describe('taskLabel · a closed bug is fixed, any other closed task done (B-home: ✓ fixed)', () => {
  it.each([
    ['in-progress', 'bug', 'in-progress'],
    ['next', 'feature', 'next'],
    ['done', 'feature', 'done'],
    ['done', 'bug', 'fixed'],
  ] as const)('%s %s → %s', (status, kind, label) => {
    expect(taskLabel({ status, kind })).toBe(label);
  });
});

describe('taskTitle · the page’s language when the feed has it', () => {
  const both = { title: 'A title', titleUk: 'Назва' };
  const english = { title: 'A title', titleUk: null };

  it('shows the Ukrainian title on a Ukrainian page', () => {
    expect(taskTitle(both, 'uk')).toEqual({ text: 'Назва', lang: 'uk' });
  });

  it('falls back to the title as written, marked English', () => {
    expect(taskTitle(english, 'uk')).toEqual({ text: 'A title', lang: 'en' });
    expect(taskTitle(both, 'en')).toEqual({ text: 'A title', lang: 'en' });
  });
});
