import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import Home from '../src/components/home/Home.astro';
import HomeActivity from '../src/components/home/HomeActivity.astro';
import HomeHeatmap from '../src/components/home/HomeHeatmap.astro';
import { wordsFor, type Locale } from '../src/i18n';
import { getCv, yearsOfExperience } from '../src/lib/cv';
import { getFeed, type Feed } from '../src/lib/feed';
import { ME } from '../src/lib/home';
import { getProjects } from '../src/lib/projects';
import { motionBootScript } from '../src/scripts/head';
import { longFeed } from '../e2e/home-sites';

// Criteria 6–9 and 11 of docs/mvp/my-profile/plans/f8-home.md on the home page's components,
// rendered by Astro's container API with a feed (tests/fixtures/feed-home.json: the board's
// day counts and made-up tasks) and without one, whatever src/data/ holds. The browser side
// (motion, widths, the real build) is in e2e/home*.spec.ts.

const FIXTURE = 'tests/fixtures/feed-home.json';
const TODAY = new Date('2026-12-24T12:00:00Z');

function fixture(): Feed {
  const feed = getFeed(FIXTURE);
  if (!feed) throw new Error(`${FIXTURE} is missing`);
  return feed;
}

async function render(locale: Locale, feed: Feed | null, today = TODAY): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Home, { props: { locale, feed, today } });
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

/** The text inside every element carrying `data-testid="<id>"`: tags dropped, spaces plain. */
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

/** The value of `name` on every heatmap cell, in the page's order (newest week first). */
const cellAttr = (html: string, name: string): string[] =>
  [...html.matchAll(new RegExp(`<span[^>]*data-day="[^"]+"[^>]*>`, 'g'))].map(
    (match) => new RegExp(`${name}="([^"]*)"`).exec(match[0])?.[1] ?? '',
  );

describe('criterion 6 · MP-HOME-12, -13, -18 · a valid feed draws the activity block', () => {
  it('draws a cell per day with its label and step, the feed’s counts and the caption', async () => {
    const feed = fixture();
    const html = await render('en', feed);
    const days = cellAttr(html, 'data-day').sort();
    expect(days).toHaveLength(129);
    expect(days[0]).toBe('2026-08-18');
    expect(days.at(-1)).toBe('2026-12-24');
    const titles = cellAttr(html, 'title');
    expect(titles).toContain('Tue 18 Aug: 33 commits');
    expect(titles).toContain('Thu 24 Dec: 0 commits');
    expect(new Set(cellAttr(html, 'data-step'))).toEqual(new Set(['0', '1', '2', '3', '4']));
    expect(texts(html, 'count-commits')).toEqual(['1,786']);
    expect(texts(html, 'count-pull-requests')).toEqual(['391']);
    expect(texts(html, 'count-active-days')).toEqual(['102']);
    expect(texts(html, 'activity-prompt')).toEqual(['$ git log --since 2026-08-18']);
    expect(texts(html, 'activity-caption')).toEqual([wordsFor('en').home.activity.caption]);
    expect(html).toMatch(
      /role="img" aria-label="1,786 commits on 102 days since 18 August 2026" data-testid="heatmap"/,
    );
    expect(html, 'no cell is a tab stop').not.toMatch(/data-day="[^"]+"[^>]*tabindex/);
  });

  it('keeps the heatmap and drops the tasks when the feed has no task', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(HomeActivity, {
      props: { locale: 'en', feed: { ...fixture(), tasks: [] } },
    });
    expect(html).toContain('data-testid="heatmap"');
    expect(html).not.toContain('data-testid="tasks"');
  });
});

describe('criterion 7 · MP-HOME-14 · the tasks preview', () => {
  it('lists four tasks in order with their status and app, and `all tasks →` to the board', async () => {
    const html = await render('en', fixture());
    expect(texts(html, 'task-title')).toEqual([
      'Test fixture: a newer task in progress',
      'Test fixture: an older task in progress, AccountsService.RefreshTokenRotationHandlerConcurrencyGuard',
      'Test fixture: the next task',
      'Test fixture: a bug fixed lately',
    ]);
    expect(texts(html, 'task-status')).toEqual(['in progress', 'in progress', 'next', '✓ fixed']);
    expect(texts(html, 'task-app')).toEqual([
      'accounts',
      'budget planner',
      'life planner',
      'life planner',
    ]);
    expect(texts(html, 'all-tasks')).toEqual(['all tasks →']);
    expect(html).toMatch(/<a href="\/now\/"[^>]*data-testid="all-tasks"/);
  });
});

describe('criterion 8 · MP-HOME-12..14 · no feed, no activity block', () => {
  it('draws no heatmap, counts or tasks, and the hero and the projects stay whole', async () => {
    const html = await render('en', null);
    for (const id of ['home-activity', 'heatmap', 'tasks', 'count-commits']) {
      expect(html, id).not.toContain(`data-testid="${id}"`);
    }
    expect(html).not.toMatch(/Activity &amp; now|git log|issues --open/);
    expect(html).toContain('data-testid="hero"');
    expect(html).toContain('data-testid="code-card"');
    for (const project of getProjects('en')) {
      expect(html).toContain(`data-testid="project-card-${project.slug}"`);
    }
  });
});

describe('criterion 9 · MP-HOME-15, -16 · no posts, no writing section', () => {
  it('has no writing section with a feed or without one', async () => {
    for (const html of [await render('en', fixture()), await render('uk', null)]) {
      expect(html).not.toMatch(/Writing|writing\/|id="writing"/);
    }
  });
});

describe('criterion 11 · MP-HOME-01..18 · the Ukrainian home', () => {
  it('words the activity and the tasks in Ukrainian; untranslated titles stay marked English', async () => {
    const html = await render('uk', fixture());
    const uk = wordsFor('uk').home;
    expect(cellAttr(html, 'title')).toContain('Вт 18 серпня: 33 коміти');
    expect(texts(html, 'count-commits')).toEqual(['1 786']);
    expect(texts(html, 'task-status')).toEqual(['у роботі', 'у роботі', 'далі', '✓ виправлено']);
    expect(texts(html, 'task-title')).toEqual([
      'Тестові дані: новіша задача в роботі',
      'Test fixture: an older task in progress, AccountsService.RefreshTokenRotationHandlerConcurrencyGuard',
      'Тестові дані: наступна задача',
      'Тестові дані: нещодавно виправлена помилка',
    ]);
    expect(html).toMatch(/lang="en" data-testid="task-title">Test fixture: an older/);
    expect(texts(html, 'all-tasks')).toEqual(['усі задачі →']);
    expect(html).toMatch(/<a href="\/uk\/now\/"[^>]*data-testid="all-tasks"/);
    expect(html).toContain(uk.sections.projects);
    expect(html).toContain(uk.sections.activity);
  });

  it('keeps the code card as written, marked English, in both languages', async () => {
    const [en, uk] = [await render('en', null), await render('uk', null)];
    expect(texts(uk, 'code')).toEqual(texts(en, 'code'));
    expect(uk).toMatch(/<pre lang="en"/);
  });
});

describe('MP-HOME-07 · the me.ts card says only what the CV and the project files say', () => {
  const cv = getCv('en', TODAY);
  const skills = cv.skills.flatMap((group) => group.keywords);
  const loose = (text: string): string => text.toLowerCase().replace(/[^a-z]/g, '');

  it('holds the role, the stack, the day job, the apps and the country of the CV', () => {
    expect(loose(ME.role)).toBe(loose(cv.basics.label));
    for (const item of ME.stack) expect(skills, item).toContain(item);
    const current = cv.work.filter((job) => job.endDate === null).map((job) => job.name);
    expect(current).toContain(ME.dayJob);
    const names = getProjects('en').map((project) => project.name);
    for (const app of ME.ownApps) expect(names, app).toContain(app);
    expect(ME.basedIn).toBe(cv.basics.location.country);
  });

  it('counts the years from the CV', async () => {
    const years = yearsOfExperience(cv, TODAY);
    expect(texts(await render('en', null), 'code')[0]).toContain(`experience: ${years}, // years`);
  });

  it('keeps each string whole and wraps a line under its key', async () => {
    const html = await render('en', null);
    const lines = html.match(/<span class="block pl-hang -indent-hang">/g) ?? [];
    expect(lines).toHaveLength(8);
    expect(html).toContain(
      '<span class="text-accent whitespace-nowrap">&quot;Budget Planner&quot;</span>, <span class="text-accent whitespace-nowrap">&quot;Life Planner&quot;</span>',
    );
  });

  it('types a six-letter prompt in both languages (the animation has six steps)', () => {
    expect(wordsFor('en').hero.prompt).toHaveLength(6);
    expect(wordsFor('uk').hero.prompt).toHaveLength(6);
  });
});

describe('MP-HOME-01 · the paragraph and the card count the same years', () => {
  for (const [today, years] of [
    [TODAY, 7],
    [new Date('2027-12-24T12:00:00Z'), 8],
  ] as const) {
    it(`${years} years on ${today.toISOString().slice(0, 10)}, in both languages`, async () => {
      for (const locale of ['en', 'uk'] as const) {
        const html = await render(locale, null, today);
        expect(texts(html, 'intro')).toEqual([wordsFor(locale).hero.intro(years)]);
        expect(texts(html, 'code')[0]).toContain(`experience: ${years}, // years`);
      }
    });
  }

  it('writes the years in words from five to fifteen, in digits beyond', () => {
    const [en, uk] = [wordsFor('en').hero, wordsFor('uk').hero];
    expect(en.intro(7)).toMatch(/^Seven years of business/);
    expect(en.intro(15)).toMatch(/^Fifteen years /);
    expect(en.intro(16)).toMatch(/^16 years /);
    expect(uk.intro(7)).toMatch(/^Сім років розробки/);
    expect(uk.intro(9)).toMatch(/^Дев’ять років /);
    expect(uk.intro(21)).toMatch(/^21 рік /);
    expect(uk.intro(23)).toMatch(/^23 роки /);
  });
});

describe('MP-HOME-12 · a year of weeks: all 53 from 768 px, the latest 13 on a phone', () => {
  it('draws 53 weeks, the 40 older ones from 768 px only, the 13 latest named on their own', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(HomeHeatmap, {
      props: { locale: 'en', feed: longFeed(60) },
    });
    const weeks = [
      ...html.matchAll(/<span class="([^"]*)" data-week="([^"]+)">([\s\S]*?)<\/span><span/g),
    ];
    expect(weeks).toHaveLength(53);
    const wide = weeks.filter((week) => (week[1] ?? '').includes('max-md:hidden'));
    expect(wide).toHaveLength(40);
    const phone = weeks
      .slice(40)
      .map((week) => /<span class="md:hidden">([^<]*)/.exec(week[3] ?? '')?.[1] ?? '');
    expect(phone).toEqual(['Jul', '', 'Aug', '', '', '', '', 'Sep', '', '', '', 'Oct', '']);
    expect((html.match(/data-day=/g) ?? []).length).toBe(52 * 7 + 2);
  });
});

describe('MP-HOME-17 · the typing switch', () => {
  /** Runs the exact inline script against a stand-in window; returns the attributes set. */
  function boot(reduce: boolean | null): Record<string, string> {
    const attrs: Record<string, string> = {};
    const win = {
      document: {
        documentElement: { setAttribute: (name: string, v: string) => void (attrs[name] = v) },
      },
      ...(reduce === null ? {} : { matchMedia: () => ({ matches: reduce }) }),
    };
    new Function('window', motionBootScript())(win);
    return attrs;
  }

  it('marks the page for motion only when reduced motion is not asked for', () => {
    expect(boot(false)).toEqual({ 'data-motion': '' });
    expect(boot(true)).toEqual({});
    expect(boot(null), 'a browser without matchMedia stays still').toEqual({});
  });
});
