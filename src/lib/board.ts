import type { FeedApp, FeedTask, TaskKind, TaskStatus } from './feed';

/**
 * The tasks board's rules (f10, MP-TASKS-03..07): the order of each column and the two filter
 * groups, with their form in the address (`?app=life-planner&kind=bug`). A plain module with
 * type-only imports from the feed, so the build and the filters script (which must not pull the
 * feed's schema into the browser) share one definition. `tests/board.test.ts` keeps its lists
 * equal to the feed's.
 */

/** The board's columns, left to right (top to bottom on a phone). */
export const BOARD_STATUSES = [
  'next',
  'in-progress',
  'done',
] as const satisfies readonly TaskStatus[];
/** The app filter's values: `all` and the feed's apps, in the button order. */
export const APP_FILTERS = [
  'all',
  'budget-planner',
  'life-planner',
  'accounts',
] as const satisfies readonly (FeedApp | 'all')[];
/** The kind filter's values: `all` and the feed's kinds. */
export const KIND_FILTERS = ['all', 'feature', 'bug'] as const satisfies readonly (
  TaskKind | 'all'
)[];

export type AppFilter = (typeof APP_FILTERS)[number];
export type KindFilter = (typeof KIND_FILTERS)[number];

/** One choice per group; `all` in both means no filter. */
export interface BoardFilter {
  app: AppFilter;
  kind: KindFilter;
}

export const NO_FILTER: BoardFilter = { app: 'all', kind: 'all' };

/** Whether any group narrows the board. */
export const isFiltered = (filter: BoardFilter): boolean =>
  filter.app !== 'all' || filter.kind !== 'all';

/** Whether a card with this app and kind shows under `filter`. */
export function matchesFilter(task: { app: string; kind: string }, filter: BoardFilter): boolean {
  return (
    (filter.app === 'all' || filter.app === task.app) &&
    (filter.kind === 'all' || filter.kind === task.kind)
  );
}

/** The one of `allowed` that `value` names, else `fallback`: an unknown value is ignored. */
function pick<T extends string>(allowed: readonly T[], value: string | null, fallback: T): T {
  return allowed.find((item) => item === value) ?? fallback;
}

/** The filter an address holds (`location.search`); anything unknown or missing means `all`. */
export function parseFilter(search: string): BoardFilter {
  const params = new URLSearchParams(search);
  return {
    app: pick(APP_FILTERS, params.get('app'), 'all'),
    kind: pick(KIND_FILTERS, params.get('kind'), 'all'),
  };
}

/** `filter` with one group set to `value`; a value the group does not have means `all`. */
export function withChoice(filter: BoardFilter, group: 'app' | 'kind', value: string): BoardFilter {
  return group === 'app'
    ? { ...filter, app: pick(APP_FILTERS, value, 'all') }
    : { ...filter, kind: pick(KIND_FILTERS, value, 'all') };
}

/**
 * The query string for `filter`, keeping every other parameter of `search` (the language
 * marker): `all` leaves its parameter out, no filter and no other parameter gives `''`.
 */
export function filterSearch(search: string, filter: BoardFilter): string {
  const params = new URLSearchParams(search);
  params.delete('app');
  params.delete('kind');
  if (filter.app !== 'all') params.set('app', filter.app);
  if (filter.kind !== 'all') params.set('kind', filter.kind);
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

/** Later dates first; a missing date counts as the earliest. */
const later = (a: string | null, b: string | null): number => (b ?? '').localeCompare(a ?? '');

/** The sort that puts each column's tasks in its order (the sort is stable: ties keep feed order). */
const ORDER: Record<TaskStatus, (a: FeedTask, b: FeedTask) => number> = {
  next: (a, b) => later(a.openedAt, b.openedAt),
  'in-progress': (a, b) => later(a.updatedAt, b.updatedAt),
  done: (a, b) => later(a.closedAt, b.closedAt),
};

/** A column of the board: its status and its tasks, in order. */
export interface BoardColumn {
  status: TaskStatus;
  tasks: FeedTask[];
}

/**
 * Every task of the feed in its column: next, newest opened first; in progress, latest updated
 * first; done, latest closed first (MP-TASKS-05). Nothing is dropped or capped.
 */
export function boardColumns(tasks: readonly FeedTask[]): BoardColumn[] {
  return BOARD_STATUSES.map((status) => ({
    status,
    tasks: tasks.filter((task) => task.status === status).sort(ORDER[status]),
  }));
}
