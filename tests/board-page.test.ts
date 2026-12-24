import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import TasksPage from '../src/components/tasks/TasksPage.astro';
import { wordsFor, type Locale } from '../src/i18n';
import { getFeed, type Feed } from '../src/lib/feed';

// Criteria 1, 6, 7 and 11 of docs/mvp/my-profile/plans/f10-tasks.md on the board's component,
// rendered by Astro's container API from the home fixture (tests/fixtures/feed-home.json: made-up
// tasks, never deployed). The real build and the browser are in e2e/tasks.spec.ts.

const FIXTURE = 'tests/fixtures/feed-home.json';

function fixture(): Feed {
  const feed = getFeed(FIXTURE);
  if (!feed) throw new Error(`${FIXTURE} is missing`);
  return feed;
}

async function render(locale: Locale, feed: Feed = fixture()): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(TasksPage, { props: { locale, feed } });
}

/** The inside of the element whose start tag begins at `start`, nested tags of its kind included. */
function inner(html: string, start: number): string {
  const tag = /^<(\w+)/.exec(html.slice(start))?.[1] ?? '';
  const open = html.indexOf('>', start) + 1;
  const pattern = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  pattern.lastIndex = open;
  let depth = 1;
  for (let match = pattern.exec(html); match; match = pattern.exec(html)) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) return html.slice(open, match.index);
  }
  return html.slice(open);
}

/** The text inside every element carrying the test id: tags dropped, spaces plain. */
function texts(html: string, id: string): string[] {
  const starts = [...html.matchAll(new RegExp(`<\\w+[^>]*data-testid="${id}"`, 'g'))];
  return starts.map((match) =>
    inner(html, match.index)
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

describe('criterion 7 · MP-TASKS-05, 06, 09 · the columns and the cards', () => {
  it('draws next, in progress and done, each in its order, with counts', async () => {
    const html = await render('en');
    expect(texts(html, 'card-title')).toEqual([
      'Test fixture: the next task',
      'Test fixture: a newer task in progress',
      'Test fixture: an older task in progress, AccountsService.RefreshTokenRotationHandlerConcurrencyGuard',
      'Test fixture: a bug fixed lately',
      'Test fixture: a feature finished earlier',
      'Test fixture: an older bug fixed',
    ]);
    expect(texts(html, 'column-count')).toEqual(['1', '2', '3']);
    expect(texts(html, 'card-app')).toEqual([
      'life planner',
      'accounts',
      'budget planner',
      'life planner',
      'accounts',
      'budget planner',
    ]);
    expect(texts(html, 'card-kind')).toEqual([
      'feature',
      'feature',
      'feature',
      'bug',
      'feature',
      'bug',
    ]);
    expect(texts(html, 'card-note')).toEqual([
      'Test fixture: the note of the next task.',
      'Test fixture: a note with a long identifier, Accounts.Service.RefreshTokenRotation.ConcurrencyGuardHandler.',
      'Test fixture: the note of a finished feature.',
      'Test fixture: the note of an older bug.',
    ]);
  });

  it('words the Ukrainian board in Ukrainian where the feed has it, the rest marked English', async () => {
    const html = await render('uk');
    expect(texts(html, 'card-title')).toEqual([
      'Тестові дані: наступна задача',
      'Тестові дані: новіша задача в роботі',
      'Test fixture: an older task in progress, AccountsService.RefreshTokenRotationHandlerConcurrencyGuard',
      'Тестові дані: нещодавно виправлена помилка',
      'Тестові дані: функція, завершена раніше',
      'Test fixture: an older bug fixed',
    ]);
    expect(texts(html, 'card-note')).toContain('Тестові дані: примітка до наступної задачі.');
    expect(html).toMatch(/lang="en" data-testid="card-title">Test fixture: an older bug/);
    expect(html).toMatch(/lang="en" data-testid="card-note">Test fixture: the note of an older/);
    expect(html).not.toMatch(/lang="en" data-testid="card-title">Тестові/);
    expect(texts(html, 'card-kind')).toContain('помилка');
  });
});

describe('criterion 1 · 11 · MP-TASKS-01, 08, 11 · the page’s own words', () => {
  it.each(['en', 'uk'] as const)(
    '%s: prompt, title, caption, updated, no report button',
    async (locale) => {
      const html = await render(locale);
      const t = wordsFor(locale).now;
      expect(texts(html, 'board-prompt')).toEqual([`$ ${t.prompt}`]);
      expect(html).toContain(t.heading.replace('&', '&amp;'));
      expect(texts(html, 'board-caption')).toEqual([t.caption]);
      expect(texts(html, 'board-updated')).toEqual([t.updated('24.12.2026')]);
      expect(html).not.toMatch(/report a bug|повідомити про помилку/i);
      expect(html).not.toMatch(/<a\b/);
    },
  );

  it('shows the feed’s day in Warsaw: 23:30 UTC is already tomorrow', async () => {
    const html = await render('en', { ...fixture(), generatedAt: '2026-12-23T23:30:00Z' });
    expect(texts(html, 'board-updated')).toEqual(['updated 24.12.2026']);
  });
});

describe('criterion 6 · MP-TASKS-03..05 · without JavaScript', () => {
  it('draws every card, hides the filter bar until the script shows it, and styles nothing inline', async () => {
    const html = await render('en');
    expect(html.match(/data-card/g)).toHaveLength(6);
    expect(html).toMatch(/<div[^>]*class="hidden [^"]*"[^>]*data-filter-bar/);
    expect(html).not.toMatch(/<div[^>]*data-filter-bar[^>]*\shidden\b/);
    expect(html).not.toMatch(/<article[^>]*\shidden\b/);
    expect(html).not.toMatch(/\sstyle=|\son[a-z]+=/);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(5);
  });

  it('says `nothing here yet` in a column that has no task at all', async () => {
    const html = await render('en', {
      ...fixture(),
      tasks: fixture().tasks.filter((task) => task.status !== 'next'),
    });
    const empties = [...html.matchAll(/<p[^>]*data-empty[^>]*>/g)].map((match) => match[0]);
    expect(empties).toHaveLength(3);
    expect(empties.filter((tag) => /\shidden\b/.test(tag))).toHaveLength(2);
    expect(html).toContain('nothing here yet');
  });
});

describe('a feed with no task at all (MP-TASKS-05, -07)', () => {
  it('still builds the board: three empty columns saying nothing here yet, counts of 0', async () => {
    const html = await render('en', { ...fixture(), tasks: [] });
    expect(texts(html, 'column-count')).toEqual(['0', '0', '0']);
    expect(texts(html, 'column-empty')).toEqual(Array(3).fill('nothing here yet'));
    const empties = [...html.matchAll(/<p[^>]*data-empty[^>]*>/g)].map((match) => match[0]);
    expect(empties.filter((tag) => /\shidden\b/.test(tag))).toHaveLength(0);
    expect(html).not.toContain('data-card');
    expect(texts(html, 'board-updated')).toEqual(['updated 24.12.2026']);
  });
});
