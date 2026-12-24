import {
  filterSearch,
  isFiltered,
  matchesFilter,
  parseFilter,
  withChoice,
  type BoardFilter,
} from '../lib/board';

/** What a card carries for the filters: the two values `TaskCard` writes into its attributes. */
const cardTask = (card: HTMLElement): { app: string; kind: string } => ({
  app: card.dataset['app'] ?? '',
  kind: card.dataset['kind'] ?? '',
});

/** The pressed buttons' words except `all`'s, as the page itself names the filter. */
function filterWords(board: HTMLElement): string {
  return [...board.querySelectorAll<HTMLButtonElement>('button[data-filter][aria-pressed="true"]')]
    .filter((button) => button.dataset['value'] !== 'all')
    .map((button) => button.textContent?.trim() ?? '')
    .join(', ');
}

/**
 * Tells a screen reader what the filter left (MP-TASKS-03, -04): the polite status line is
 * filled from the page's own words (templates rendered into the board's attributes, the
 * pressed buttons' labels), never from the address.
 */
function announce(board: HTMLElement, filter: BoardFilter, shown: number, total: number): void {
  const status = board.querySelector<HTMLElement>('[data-status]');
  const template = isFiltered(filter)
    ? board.dataset['statusFiltered']
    : board.dataset['statusPlain'];
  if (!status || !template) return;
  status.textContent = template
    .replace('{shown}', String(shown))
    .replace('{total}', String(total))
    .replace('{filter}', filterWords(board));
}

/**
 * Shows the cards `filter` lets through, keeps each column's count equal to them and gives a
 * column left with none its empty line: `nothing here for this filter` under a filter,
 * `nothing here yet` without one (MP-TASKS-03, -04, -07). Returns how many cards show.
 */
function render(board: HTMLElement, filter: BoardFilter): number {
  const words = isFiltered(filter) ? board.dataset['emptyFiltered'] : board.dataset['emptyPlain'];
  let total = 0;
  for (const column of board.querySelectorAll<HTMLElement>('[data-column]')) {
    let shown = 0;
    for (const card of column.querySelectorAll<HTMLElement>('[data-card]')) {
      const visible = matchesFilter(cardTask(card), filter);
      card.hidden = !visible;
      if (visible) shown += 1;
    }
    total += shown;
    const count = column.querySelector<HTMLElement>('[data-count]');
    if (count) count.textContent = String(shown);
    const empty = column.querySelector<HTMLElement>('[data-empty]');
    if (empty) {
      empty.hidden = shown > 0;
      if (words) empty.textContent = words;
    }
  }
  for (const button of board.querySelectorAll<HTMLButtonElement>('button[data-filter]')) {
    const group = button.dataset['filter'] === 'app' ? filter.app : filter.kind;
    button.setAttribute('aria-pressed', String(button.dataset['value'] === group));
  }
  return total;
}

/**
 * Brings the tasks board to life (f10, MP-TASKS-03..07): reads the filter from the address
 * (unknown values mean `all`), and on every press combines the two groups, redraws at once
 * (nothing animates), announces the result politely (not on load) and replaces the address's
 * query so a reload or a shared link keeps the choice. The filter bar itself is shown by CSS
 * under `data-js`; without JavaScript it is not drawn and every card shows.
 */
export function initBoard(): void {
  const board = document.querySelector<HTMLElement>('[data-board]');
  const bar = board?.querySelector<HTMLElement>('[data-filter-bar]');
  if (!board || !bar) return;
  const all = board.querySelectorAll('[data-card]').length;
  let filter = parseFilter(window.location.search);
  render(board, filter);
  bar.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>(
      'button[data-filter]',
    );
    if (!button) return;
    const group = button.dataset['filter'] === 'app' ? 'app' : 'kind';
    filter = withChoice(filter, group, button.dataset['value'] ?? 'all');
    const shown = render(board, filter);
    announce(board, filter, shown, all);
    const { pathname, search, hash } = window.location;
    window.history.replaceState(
      window.history.state,
      '',
      pathname + filterSearch(search, filter) + hash,
    );
  });
}
