import { describe, expect, it } from 'vitest';
import {
  APP_FILTERS,
  BOARD_STATUSES,
  boardColumns,
  filterSearch,
  isFiltered,
  KIND_FILTERS,
  matchesFilter,
  NO_FILTER,
  parseFilter,
  withChoice,
} from '../src/lib/board';
import { FEED_APPS, TASK_KINDS, TASK_STATUSES, type FeedTask } from '../src/lib/feed';
import { taskNote } from '../src/lib/tasks';

// Criteria 2–5 and 7 of docs/mvp/my-profile/plans/f10-tasks.md (MP-TASKS-03..07) on the pure
// helpers: the columns' order, the filter and its form in the address. The page and the
// browser side are in tests/board-page.test.ts and e2e/tasks.spec.ts.

function task(title: string, fields: Partial<FeedTask> = {}): FeedTask {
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
const done = (title: string, closedAt: string): FeedTask =>
  task(title, { status: 'done', closedAt, updatedAt: closedAt });

const titles = (tasks: FeedTask[]): string[] => tasks.map((t) => t.title);

describe('the board lists match the feed’s', () => {
  it('has a column per status and a button per app and kind, in the feed’s words', () => {
    expect([...BOARD_STATUSES].sort()).toEqual([...TASK_STATUSES].sort());
    expect([...APP_FILTERS].sort()).toEqual(['all', ...FEED_APPS].sort());
    expect([...KIND_FILTERS].sort()).toEqual(['all', ...TASK_KINDS].sort());
  });
});

describe('boardColumns (MP-TASKS-05)', () => {
  it('orders next by opened, in progress by updated and done by closed, newest first', () => {
    const tasks = [
      task('n-old', { openedAt: '2026-11-01' }),
      task('n-new', { openedAt: '2026-12-10' }),
      task('p-old', { status: 'in-progress', updatedAt: '2026-12-02', openedAt: '2026-12-20' }),
      task('p-new', { status: 'in-progress', updatedAt: '2026-12-09', openedAt: '2026-10-01' }),
      done('d-old', '2026-11-05'),
      done('d-new', '2026-12-05'),
    ];
    const columns = boardColumns(tasks);
    expect(columns.map((column) => column.status)).toEqual(['next', 'in-progress', 'done']);
    expect(columns.map((column) => titles(column.tasks))).toEqual([
      ['n-new', 'n-old'],
      ['p-new', 'p-old'],
      ['d-new', 'd-old'],
    ]);
  });

  it('keeps the feed’s order on a tie and shows every task, however many', () => {
    const many = Array.from({ length: 40 }, (_, index) => task(`t${index}`));
    expect(titles(boardColumns(many)[0]?.tasks ?? [])).toEqual(many.map((t) => t.title));
    expect(boardColumns([]).map((column) => column.tasks)).toEqual([[], [], []]);
  });
});

describe('parseFilter (MP-TASKS-03, -04)', () => {
  it.each([
    ['', 'all', 'all'],
    ['?app=life-planner&kind=bug', 'life-planner', 'bug'],
    ['?kind=feature', 'all', 'feature'],
    ['?app=accounts', 'accounts', 'all'],
    ['?app=nonsense&kind=bug', 'all', 'bug'],
    ['?app=life-planner&kind=%00', 'life-planner', 'all'],
    ['?lang=uk&app=budget-planner', 'budget-planner', 'all'],
    ['?app=LIFE-PLANNER', 'all', 'all'],
  ])('%s → app %s, kind %s', (search, app, kind) => {
    expect(parseFilter(search)).toEqual({ app, kind });
  });
});

describe('filterSearch', () => {
  it('writes only the groups that narrow the board and keeps other parameters', () => {
    expect(filterSearch('', NO_FILTER)).toBe('');
    expect(filterSearch('?app=accounts', NO_FILTER)).toBe('');
    expect(filterSearch('', { app: 'life-planner', kind: 'bug' })).toBe(
      '?app=life-planner&kind=bug',
    );
    expect(filterSearch('?lang=en&kind=bug', { app: 'accounts', kind: 'all' })).toBe(
      '?lang=en&app=accounts',
    );
  });

  it('round-trips through parseFilter', () => {
    for (const app of APP_FILTERS) {
      for (const kind of KIND_FILTERS) {
        expect(parseFilter(filterSearch('', { app, kind }))).toEqual({ app, kind });
      }
    }
  });
});

describe('matchesFilter', () => {
  const lifeBug = task('x', { app: 'life-planner', kind: 'bug' });
  it('combines the two groups', () => {
    expect(matchesFilter(lifeBug, NO_FILTER)).toBe(true);
    expect(matchesFilter(lifeBug, { app: 'life-planner', kind: 'all' })).toBe(true);
    expect(matchesFilter(lifeBug, { app: 'life-planner', kind: 'bug' })).toBe(true);
    expect(matchesFilter(lifeBug, { app: 'life-planner', kind: 'feature' })).toBe(false);
    expect(matchesFilter(lifeBug, { app: 'accounts', kind: 'bug' })).toBe(false);
  });

  it('says whether a filter narrows the board', () => {
    expect(isFiltered(NO_FILTER)).toBe(false);
    expect(isFiltered({ app: 'all', kind: 'bug' })).toBe(true);
  });
});

describe('taskNote (MP-TASKS-06, -09)', () => {
  it('is the Ukrainian note on a Ukrainian page when there is one, else the English, else none', () => {
    const both = { note: 'English', noteUk: 'Українська' };
    expect(taskNote(both, 'en')).toEqual({ text: 'English', lang: 'en' });
    expect(taskNote(both, 'uk')).toEqual({ text: 'Українська', lang: 'uk' });
    expect(taskNote({ note: 'English', noteUk: null }, 'uk')).toEqual({
      text: 'English',
      lang: 'en',
    });
    expect(taskNote({ note: null, noteUk: null }, 'uk')).toBeNull();
    expect(taskNote({ note: null, noteUk: null }, 'en')).toBeNull();
  });
});

describe('withChoice', () => {
  it('sets one group and ignores a value the group does not have', () => {
    const lifeBug = { app: 'life-planner', kind: 'bug' } as const;
    expect(withChoice(NO_FILTER, 'app', 'accounts')).toEqual({ app: 'accounts', kind: 'all' });
    expect(withChoice(lifeBug, 'kind', 'feature')).toEqual({
      app: 'life-planner',
      kind: 'feature',
    });
    expect(withChoice(lifeBug, 'app', 'all')).toEqual({ app: 'all', kind: 'bug' });
    expect(withChoice(lifeBug, 'app', 'nonsense')).toEqual({ app: 'all', kind: 'bug' });
    expect(withChoice(lifeBug, 'kind', 'bug ')).toEqual({ app: 'life-planner', kind: 'all' });
  });
});
