import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { wordsFor } from '../src/i18n';
import { listFiles } from '../scripts/lib/files';
import { COLOURS } from './helpers';
import { homeSite } from './home-sites';
import { THEMES, tokenRgb } from './home-data';
import {
  boxOf,
  builtHtml,
  expectNear,
  FEED,
  HOME,
  INDEX,
  LOCALES,
  openPost,
  postAddress,
  served,
  startPosts,
  stopPosts,
  TITLES,
} from './writing-data';

// Criteria 1–4 of docs/mvp/my-profile/plans/f11-writing.md (MP-WRITING-01, MP-POST-01..04,
// MP-SHELL-05, MP-HOME-16): the real `dist/` has no writing at all; the build with the test posts
// (tests/fixtures/posts, built once per run by Playwright's global setup) draws the index and a
// post as B-writing and B-post do. Criteria 5–7: writing-post.spec.ts; 8–12:
// writing-more.spec.ts.

test.beforeAll(startPosts);
test.afterAll(stopPosts);

test('MP-HOME-16 MP-SHELL-05 no post: no writing pages, no feed, no nav item, no home section (criterion 1)', async ({
  page,
  isMobile,
}) => {
  // The real build: the repository's posts folder holds no post.
  const files = listFiles('dist', 'dist');
  expect(files.filter((file) => /(^|\/)(writing|rss\.xml)/.test(file))).toEqual([]);
  for (const [file, html] of builtHtml('dist')) {
    expect(html, file).not.toMatch(/href="[^"]*(writing|rss\.xml)/);
    expect(html, file).not.toContain('application/rss+xml');
  }
  for (const path of [...Object.values(INDEX), ...Object.values(FEED), '/writing/test-first/']) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
  }
  for (const locale of LOCALES) {
    await page.goto(HOME[locale]);
    await expect(page.getByTestId('nav-writing')).toHaveCount(0);
    await expect(page.locator('#writing')).toHaveCount(0);
    await expect(page.getByTestId('home-writing')).toHaveCount(0);
    if (isMobile) {
      await page.getByTestId('menu-button').click();
      await expect(
        page.getByTestId('menu-panel').getByRole('link', { name: /writing/ }),
      ).toHaveCount(0);
    }
  }
});

test('MP-WRITING-01 MP-SHELL-05 the index matches B-writing at 1280 px, dark (criterion 2)', async ({
  page,
}) => {
  await openPost(page, INDEX.en);
  const t = wordsFor('en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page).toHaveTitle(t.writing.title);
  await expect(page.getByTestId('writing-prompt')).toHaveText('$ ls writing/');
  expectNear(await boxOf(page.getByTestId('writing-prompt')), [40, 113, 1200, 18], 'prompt');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('~/writing');
  await expect(title).toHaveCSS('font-size', '60px');
  expectNear(await boxOf(title), [40, 143, 1200, 64], 'title');
  await expect(page.getByTestId('writing-lead')).toHaveText(t.writing.intro);
  await expect(page.getByTestId('writing-lead')).toHaveCSS('color', COLOURS.darkMuted);
  expectNear(await boxOf(page.getByTestId('writing-lead')), [40, 219, 680, 56], 'intro');
  // Posts newest first, each a whole-row link: day, tags, title, read time.
  const rows = page.getByTestId('writing-row');
  await expect(rows.getByTestId('post-title')).toHaveText(Object.values(TITLES.en));
  await expect(rows.nth(0)).toHaveAttribute('href', postAddress('en', 'test-english-only'));
  await expect(rows.nth(1).getByTestId('post-meta')).toHaveText('2026-01-12 · test · architecture');
  await expect(rows.nth(1).getByTestId('post-tag').first()).toHaveCSS('color', COLOURS.darkAccent);
  await expect(rows.nth(1).getByTestId('post-meta')).toHaveCSS('font-size', '13px');
  await expect(rows.nth(1).getByTestId('post-title')).toHaveCSS('font-size', '20px');
  await expect(rows.nth(1).getByTestId('post-read')).toHaveText(t.writing.readTime(1));
  const first = await boxOf(rows.nth(0));
  expectNear(first, [40, 308, 1200, 86], 'first row');
  const second = await boxOf(rows.nth(1));
  expect(second[1], 'rows are 88 px apart').toBe((first[1] ?? 0) + (first[3] ?? 0) + 1);
  await expect(page.getByTestId('rss')).toHaveText('rss');
  await expect(page.getByTestId('rss')).toHaveAttribute('href', '/rss.xml');
  await expect(page.getByTestId('back-home')).toHaveText('← home');
  await expect(page.getByTestId('back-home')).toHaveAttribute('href', '/');
  // writing/ is the current section of the header.
  const current = page.getByTestId('nav-writing');
  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(current).toHaveCSS('color', COLOURS.darkAccent);
  await expect(
    page.getByRole('navigation', { name: t.header.navLabel }).getByRole('link'),
  ).toHaveText(['projects/', 'now/', 'writing/', 'cv/']);
  // The feed is named in <head>, and the page has no sample text.
  await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveCount(1);
});

test('MP-POST-01 MP-POST-02 MP-POST-03 a post matches B-post at 1280 px, dark (criterion 3)', async ({
  page,
}) => {
  await openPost(page, postAddress('en', 'test-first'));
  const t = wordsFor('en');
  await expect(page).toHaveTitle(t.writing.post.title(TITLES.en['test-first'] ?? ''));
  const crumb = page.getByTestId('breadcrumb');
  await expect(crumb).toHaveText('~/writing / test-first');
  await expect(crumb.getByRole('link')).toHaveAttribute('href', INDEX.en);
  await expect(crumb.locator('[aria-current="page"]')).toHaveText('test-first');
  expectNear(await boxOf(crumb), [40, 73, 1200, 37], 'breadcrumb');
  const meta = page.getByTestId('post-meta');
  await expect(meta).toHaveText('2026-01-12 · 1 min read · test · architecture');
  expectNear(await boxOf(meta), [40, 138, 720, 17], 'meta');
  await expect(meta.getByTestId('post-tag').first()).toHaveCSS('color', COLOURS.darkAccent);
  const title = page.getByTestId('post-heading');
  await expect(title).toHaveText(TITLES.en['test-first'] ?? '');
  await expect(title).toHaveCSS('font-size', '54px');
  expectNear(await boxOf(title), [40, 169, 720, 117], 'title');
  const lead = page.getByTestId('post-lead');
  await expect(lead).toHaveCSS('font-size', '21px');
  await expect(lead).toHaveCSS('color', 'rgb(201, 209, 217)');
  expectNear((await boxOf(lead)).slice(0, 3), [40, 306, 720], 'lead');
  const author = page.getByTestId('post-author');
  expectNear((await boxOf(author)).slice(2), [720, 74], 'author row');
  await expect(author).toContainText('Bohdan Razhyk');
  await expect(author).toContainText(t.writing.post.authorRole);
  const photo = page.getByTestId('post-photo');
  expectNear((await boxOf(photo)).slice(2), [40, 40], 'photo');
  await expect(photo).toHaveCSS('border-top-left-radius', '10px');
  await expect(photo).toHaveJSProperty('complete', true);
  // The article is 720 px wide beside the 260 px side column, 64 px apart.
  expectNear(
    (await boxOf(page.getByTestId('post-contents'))).slice(0, 3),
    [824, 138, 260],
    'contents',
  );
  expectNear((await boxOf(page.getByTestId('post-top'))).slice(2, 3), [720], 'article text');
});

test('MP-POST-04 the markdown renders as headings, paragraphs, a quote and highlighted code, with no style attribute anywhere (criterion 4)', async ({
  page,
}) => {
  await openPost(page, postAddress('en', 'test-first'));
  const body = page.getByTestId('post-body');
  await expect(body.getByRole('heading', { level: 2 })).toHaveText([
    'Why a test post',
    'A little code',
    'What comes last',
  ]);
  await expect(body.getByRole('heading', { level: 2 }).first()).toHaveCSS('font-size', '26px');
  await expect(body.getByRole('heading', { level: 2 }).first()).toHaveAttribute(
    'id',
    'why-a-test-post',
  );
  await expect(body.locator('> p')).toHaveCount(4);
  await expect(body.locator('> p').first()).toHaveCSS('font-size', '18px');
  const quote = body.locator('blockquote');
  await expect(quote).toHaveText('A test quote: the page draws it with a bar at the left.');
  await expect(quote).toHaveCSS('border-left-color', COLOURS.darkAccent);
  await expect(quote).toHaveCSS('border-left-width', '3px');
  await expect(body.locator('li')).toHaveCount(2);
  // No `style=` in any built page of the posts build, and none in a post's DOM but the theme's
  // own `color-scheme` on <html>, which the head script sets.
  for (const [file, html] of builtHtml(homeSite('posts'))) {
    expect(html, file).not.toMatch(/<[a-z][^>]*\sstyle\s*=/i);
  }
  const styled = await page.evaluate(
    () =>
      [...document.querySelectorAll('[style]')].filter((el) => el !== document.documentElement)
        .length,
  );
  expect(styled).toBe(0);
  // A draft is never built, in any language.
  expect(existsSync(`${homeSite('posts')}/writing/test-draft`)).toBe(false);
  expect(readFileSync(`${homeSite('posts')}/writing/index.html`, 'utf8')).not.toContain('a draft');
  expect(served().url).toContain('http');
});

test('MP-POST-04 code colours only keywords, types, strings and comments, as B-post draws it, in both themes (criterion 4)', async ({
  page,
}) => {
  await openPost(page, postAddress('en', 'test-first'));
  const card = page.getByTestId('post-body').locator('.code-card');
  await expect(card.locator('.code-title')).toHaveText('Test.cs');
  await expect(card.locator('.code-lang')).toHaveText('c#');
  await expect(card).toHaveCSS('border-top-left-radius', '12px');
  await expect(card.locator('pre')).toContainText('public sealed record Money(decimal Amount');
  const roles = {
    keyword: ['mp-keyword', 'public'],
    type: ['mp-tech', 'Money'],
    string: ['mp-accent', 'test'],
    comment: ['mp-muted', '// A test comment.'],
  } as const;
  // Nothing in the code carries any other role: operators, member accesses and method names are plain.
  const classes = await card
    .locator('pre span[class]')
    .evaluateAll((spans) =>
      [
        ...new Set(spans.flatMap((span) => [...span.classList]).filter((name) => name !== 'line')),
      ].sort(),
    );
  expect(classes).toEqual(['code-comment', 'code-keyword', 'code-string', 'code-type']);
  const plain = card.locator('pre span:not([class])', { hasText: 'Currency == other.Currency' });
  for (const theme of THEMES) {
    if (theme === 'light') await page.locator('[data-theme-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const [role, [token, text]] of Object.entries(roles)) {
      await expect(card.locator(`.code-${role}`, { hasText: text }).first()).toHaveCSS(
        'color',
        tokenRgb(theme, token),
      );
    }
    // Plain code is the code card's own colour (`text-soft`).
    await expect(plain.first()).toHaveCSS('color', tokenRgb(theme, 'mp-text-soft'));
  }
});

test('MP-POST-05 the end-of-post links are underlined like ← home, rss and the breadcrumb (criterion 6)', async ({
  page,
}) => {
  await openPost(page, postAddress('en', 'test-first'));
  for (const id of ['post-back', 'post-next']) {
    await expect(page.getByTestId(id)).toHaveCSS('text-decoration-line', 'underline');
  }
  await expect(page.getByTestId('rss')).toHaveCSS('text-decoration-line', 'underline');
});
