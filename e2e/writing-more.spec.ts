import { expect, test } from '@playwright/test';
import { pathIn, wordsFor } from '../src/i18n';
import { pageProblems, sidewaysScroll } from './epic1-sweep';
import { presetStorage, storeNow, touchTargetMisses } from './helpers';
import { THEMES, WIDTHS } from './home-data';
import {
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

// Criteria 8, 10, 11 and 12 of docs/mvp/my-profile/plans/f11-writing.md (MP-POST-08, -10,
// MP-HOME-15, MP-WRITING-01) on the build with the test posts. Criterion 9 (a post lacks a
// field, a draft) is tests/posts-build.test.ts; 1–7: writing.spec.ts and writing-post.spec.ts.

test.beforeAll(startPosts);
test.afterAll(stopPosts);

/** The feed's document, read in the page as XML: its channel's words and every item's. */
async function readFeed(page: import('@playwright/test').Page, path: string) {
  return page.evaluate(async (address) => {
    const response = await fetch(address);
    const doc = new DOMParser().parseFromString(await response.text(), 'application/xml');
    const text = (parent: Element, name: string): string =>
      parent.getElementsByTagName(name)[0]?.textContent ?? '';
    const channel = doc.getElementsByTagName('channel')[0];
    return {
      type: response.headers.get('content-type') ?? '',
      broken: doc.getElementsByTagName('parsererror').length,
      root: doc.documentElement.tagName,
      version: doc.documentElement.getAttribute('version'),
      channels: doc.getElementsByTagName('channel').length,
      title: channel ? text(channel, 'title') : '',
      link: channel ? text(channel, 'link') : '',
      language: channel ? text(channel, 'language') : '',
      items: [...doc.getElementsByTagName('item')].map((item) => ({
        title: text(item, 'title'),
        link: text(item, 'link'),
        guid: text(item, 'guid'),
        date: text(item, 'pubDate'),
        lead: text(item, 'description'),
      })),
    };
  }, path);
}

for (const locale of LOCALES) {
  test(`MP-POST-08 rss opens the ${locale} feed: valid RSS 2.0 with that language's posts, newest first (criterion 8)`, async ({
    page,
  }) => {
    const t = wordsFor(locale).writing;
    await openPost(page, INDEX[locale]);
    await page.getByTestId('rss').click();
    await expect(page).toHaveURL(new RegExp(`${FEED[locale]}$`));
    const feed = await readFeed(page, FEED[locale]);
    expect(feed.broken).toBe(0);
    expect(feed.type).toContain('xml');
    expect([feed.root, feed.version, feed.channels]).toEqual(['rss', '2.0', 1]);
    expect(feed.title).toBe(t.feedTitle);
    expect(feed.language).toBe(locale);
    expect(new URL(feed.link).pathname).toBe(INDEX[locale]);
    const own = Object.keys(TITLES[locale]).filter((slug) => locale === 'en' || slug !== 'x');
    // This language's posts only: the English-only post is in the English feed alone.
    expect(feed.items.map((item) => item.title)).toEqual(own.map((slug) => TITLES[locale][slug]));
    for (const item of feed.items) {
      expect(new URL(item.link).origin, 'absolute address').toMatch(/^https?:/);
      expect(item.guid).toBe(item.link);
      expect(Number.isNaN(Date.parse(item.date))).toBe(false);
      expect(item.lead.length).toBeGreaterThan(10);
    }
    const dates = feed.items.map((item) => Date.parse(item.date));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
    expect(new URL(feed.items[0]?.link ?? '').pathname).toBe(postAddress(locale, own[0] ?? ''));
  });
}

test('MP-POST-08 every page with a post names its language’s feed in <head>; the post page links it too (criterion 8)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    for (const path of [HOME[locale], INDEX[locale], postAddress(locale, 'test-first')]) {
      await openPost(page, path);
      const link = page.locator('link[rel="alternate"][type="application/rss+xml"]');
      await expect(link, path).toHaveCount(1);
      expect(new URL((await link.getAttribute('href')) ?? '', served().url).pathname).toBe(
        FEED[locale],
      );
    }
    await openPost(page, postAddress(locale, 'test-first'));
    await expect(page.getByTestId('rss')).toHaveAttribute('href', FEED[locale]);
  }
});

test('MP-POST-10 a post in English only is listed in the Ukrainian index with «лише англійською» and opens in English (criterion 10)', async ({
  page,
}) => {
  const note = wordsFor('uk').writing.only.en;
  await openPost(page, INDEX.uk);
  const rows = page.getByTestId('writing-row');
  await expect(rows).toHaveCount(4);
  const row = rows.first();
  await expect(row).toHaveAttribute('href', postAddress('en', 'test-english-only'));
  await expect(row).toHaveAttribute('hreflang', 'en');
  await expect(row.getByTestId('post-title')).toHaveText(TITLES.en['test-english-only'] ?? '');
  await expect(row.getByTestId('post-title')).toHaveAttribute('lang', 'en');
  await expect(row.getByTestId('post-only')).toHaveText(note);
  expect(note).toBe('лише англійською');
  await expect(rows.nth(1).getByTestId('post-only')).toHaveCount(0);
  await row.click();
  await expect(page).toHaveURL(new RegExp(`${postAddress('en', 'test-english-only')}$`));
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // No twin: no hreflang pair, and the language switch leads to the Ukrainian index.
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-uk-href', /.+/);
  const switchLink = page.locator('[data-testid="lang-switch"] a[hreflang="uk"]');
  expect(await switchLink.getAttribute('href')).toMatch(/^\/uk\/writing\/(\?lang=uk)?$/);
  await switchLink.click();
  await expect(page).toHaveURL(/\/uk\/writing\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  // The English index lists no note, and a post with a twin leads to its twin. (The switch above
  // stored Ukrainian, which would send an English page with a twin to its twin: choose English.)
  await storeNow(page, { lang: 'en' });
  await openPost(page, INDEX.en);
  await expect(page.getByTestId('post-only')).toHaveCount(0);
  await openPost(page, postAddress('en', 'test-first'));
  const twin = page.locator('[data-testid="lang-switch"] a[hreflang="uk"]');
  expect(await twin.getAttribute('href')).toContain(postAddress('uk', 'test-first'));
  await expect(page.locator('link[rel="alternate"][hreflang="uk"]')).toHaveCount(1);
});

test('MP-POST-10 a stored Ukrainian choice does not take the English-only post away from a visitor who opened its link (criterion 10)', async ({
  page,
}) => {
  await presetStorage(page, { lang: 'uk' });
  await openPost(page, postAddress('en', 'test-english-only'));
  await expect(page).toHaveURL(new RegExp(`${postAddress('en', 'test-english-only')}$`));
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // A post that has a twin does follow the stored choice, as every page with a twin does.
  await openPost(page, postAddress('en', 'test-first'));
  await expect(page).toHaveURL(new RegExp(`${postAddress('uk', 'test-first')}$`));
});

test('MP-HOME-15 the home page lists the latest three posts of its language with all posts → (criterion 11)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    const t = wordsFor(locale);
    await openPost(page, HOME[locale]);
    const section = page.getByTestId('home-writing');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(
      `03 ${t.home.sections.writing}`,
    );
    await expect(page.locator('#writing')).toHaveCount(1);
    const titles = section.getByTestId('home-post-title');
    const expected = ['test-english-only', 'test-first', 'test-second'];
    await expect(titles).toHaveText(
      expected.map((slug) => TITLES[locale][slug] ?? TITLES.en[slug] ?? ''),
    );
    await expect(section.getByTestId('home-post-day')).toHaveText([
      '2026-01-20',
      '2026-01-12',
      '2026-01-05',
    ]);
    await expect(section.getByTestId('home-all-posts')).toHaveText(t.home.allPosts);
    await expect(section.getByTestId('home-all-posts')).toHaveAttribute('href', INDEX[locale]);
    await expect(section.getByTestId('home-post').first().getByTestId('post-only')).toHaveCount(
      locale === 'uk' ? 1 : 0,
    );
    // A row opens its post, in the post's own language; the fourth post is left out.
    await expect(section.getByRole('link', { name: /third|третій/ })).toHaveCount(0);
    await section.getByTestId('home-post').nth(1).click();
    await expect(page).toHaveURL(new RegExp(`${postAddress(locale, 'test-first')}$`));
  }
  // The header and the menu link writing/ in this build.
  await openPost(page, '/');
  await expect(page.getByTestId('nav-writing')).toHaveAttribute('href', '/writing/');
});

test('MP-POST-01..10 MP-WRITING-01 MP-SHELL-05 phone menu: writing/ is in the menu and current on its pages (criterion 11)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    await openPost(page, INDEX[locale], 375);
    await page.getByTestId('menu-button').click();
    const item = page.getByTestId('menu-panel').getByRole('link', { name: 'writing/' });
    await expect(item).toHaveAttribute('href', INDEX[locale]);
    await expect(item).toHaveAttribute('aria-current', 'page');
    await openPost(page, postAddress(locale, 'test-first'), 375);
    await page.getByTestId('menu-button').click();
    await expect(
      page.getByTestId('menu-panel').getByRole('link', { name: 'writing/' }),
    ).toHaveAttribute('aria-current', 'page');
  }
});

const PAGES = [
  ...LOCALES.flatMap((locale) => [HOME[locale], INDEX[locale], postAddress(locale, 'test-first')]),
  postAddress('en', 'test-english-only'),
];

test('MP-POST-01..10 MP-WRITING-01 at 375, 768 and 1280 px in both themes: no sideways scroll, 44 px targets, nothing animates with reduced motion (criterion 12)', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  await openPost(page, '/');
  for (const theme of THEMES) {
    await presetStorage(page, { theme, lang: 'en' });
    for (const width of WIDTHS) {
      for (const path of PAGES) {
        await openPost(page, path, width);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const where = `${path} ${theme} ${width}px`;
        const overflow = await sidewaysScroll(page);
        if (overflow > 0) problems.push(`${where}: scrolls sideways by ${overflow}px`);
        problems.push(
          ...(await touchTargetMisses(page, 'main a, main button')).map((m) => `${where}: ${m}`),
        );
        problems.push(
          ...(await page.evaluate(() =>
            document.getAnimations().map(() => `${where}: an animation runs`),
          )),
        );
        problems.push(...(await pageProblems(page)).map((p) => `${where}: ${p}`));
      }
    }
  }
  expect(problems).toEqual([]);
});

test('MP-POST-06 MP-POST-07 the post page runs under the site’s own CSP: no violation, no error, no extra request (criterion 12)', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(event.effectiveDirective);
    });
  });
  const requests: string[] = [];
  page.on('request', (request) => {
    if (['fetch', 'xhr', 'script'].includes(request.resourceType())) requests.push(request.url());
  });
  await openPost(page, postAddress('en', 'test-first'));
  const loaded = requests.length;
  await page.getByTestId('post-contents').getByRole('link').nth(1).click();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(requests.length, 'scrolling and the contents fetch nothing').toBe(loaded);
  const violations = await page.evaluate(
    () => (window as unknown as { __csp?: string[] }).__csp ?? [],
  );
  expect(violations).toEqual([]);
  expect(problems).toEqual([]);
});

test('MP-POST-02 a Ukrainian post speaks Ukrainian: read time, share, breadcrumb and the end of the page (criterion 12)', async ({
  page,
}) => {
  const words = wordsFor('uk').writing;
  await openPost(page, postAddress('uk', 'test-first'));
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByTestId('post-meta')).toHaveText(
    `2026-01-12 · ${words.readTime(1)} · test · architecture`,
  );
  await expect(page.getByTestId('post-heading')).toHaveText(TITLES.uk['test-first'] ?? '');
  await expect(page.getByTestId('post-contents')).toContainText(words.post.contents);
  await expect(page.getByTestId('post-share')).toContainText(words.post.share);
  await expect(page.getByTestId('copy-link')).toHaveText(words.post.copy);
  await expect(page.getByTestId('post-back')).toHaveText(`← ${words.post.back}`);
  await expect(page.getByTestId('breadcrumb')).toContainText('~/writing / test-first');
  await expect(page).toHaveTitle(words.post.title(TITLES.uk['test-first'] ?? ''));
  expect(await pageProblems(page)).toEqual([]);
  await storeNow(page, { lang: 'uk' });
  await openPost(page, INDEX.uk);
  await expect(page.getByTestId('writing-prompt')).toHaveText('$ ls writing/');
  await expect(page.getByTestId('writing-lead')).toHaveText(words.intro);
  await expect(page.getByTestId('back-home')).toHaveText(`← ${words.home}`);
  expect(pathIn(INDEX.uk, 'en')).toBe(INDEX.en);
  expect(await pageProblems(page)).toEqual([]);
});
