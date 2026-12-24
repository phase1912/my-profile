import { expect, test, type Page } from '@playwright/test';
import { wordsFor, type Locale } from '../src/i18n';
import { COLOURS } from './helpers';
import {
  INDEX,
  LOCALES,
  openPost,
  postAddress,
  startPosts,
  stopPosts,
  TITLES,
} from './writing-data';

// Criteria 5–7 of docs/mvp/my-profile/plans/f11-writing.md (MP-POST-05, -06, -07) on the build
// with the test posts: the contents, the end of a post and the share card. Criteria 1–4:
// writing.spec.ts; 8–12: writing-more.spec.ts.

test.beforeAll(startPosts);
test.afterAll(stopPosts);

const FIRST = 'test-first';

/** Scrolls to the top or the bottom without gliding, and waits until the page is there. */
async function jumpTo(page: Page, where: 'top' | 'bottom'): Promise<void> {
  await page.evaluate((target) => {
    const top = target === 'top' ? 0 : document.documentElement.scrollHeight;
    window.scrollTo({ top, behavior: 'instant' });
  }, where);
  await expect
    .poll(() =>
      page.evaluate((target) => {
        const bottom =
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        return target === 'top' ? window.scrollY === 0 : bottom;
      }, where),
    )
    .toBe(true);
}

test('MP-POST-06 a contents link jumps to its heading and, with JavaScript, the current heading is marked while scrolling (criterion 5)', async ({
  page,
  isMobile,
}) => {
  await openPost(page, postAddress('en', FIRST), isMobile ? 375 : 1280);
  const links = page.getByTestId('post-contents').getByRole('link');
  await expect(links).toHaveText(['Why a test post', 'A little code', 'What comes last']);
  await expect(links.first()).toHaveAttribute('href', '#why-a-test-post');
  // Before any scrolling the first heading is the current one, in the accent.
  await expect(links.first()).toHaveAttribute('aria-current', 'true');
  await expect(links.first()).toHaveCSS('color', COLOURS.darkAccent);
  await expect(links.nth(1)).not.toHaveAttribute('aria-current', 'true');
  await links.nth(1).click();
  await expect(page).toHaveURL(/#a-little-code$/);
  const heading = page.locator('#a-little-code');
  await expect(links.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(links.first()).not.toHaveAttribute('aria-current', 'true');
  expect((await heading.boundingBox())?.y ?? -1).toBeLessThan(400);
  expect((await heading.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(0);
  // Scrolling to the end marks the last heading (a short last section never reaches the top).
  // Each jump is instant and waited for, so nothing depends on how fast the machine is.
  await jumpTo(page, 'bottom');
  await expect(links.nth(2)).toHaveAttribute('aria-current', 'true');
  await expect(links.nth(1)).not.toHaveAttribute('aria-current', 'true');
  // And back to the top marks the first again.
  await jumpTo(page, 'top');
  await expect(links.first()).toHaveAttribute('aria-current', 'true');
});

test('MP-POST-06 reduced motion: the anchors do not glide; otherwise they may (criterion 5)', async ({
  page,
}) => {
  await openPost(page, postAddress('en', FIRST));
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('MP-POST-06 MP-POST-07 the contents links still work and no copy button is drawn (criteria 5, 7)', async ({
    page,
  }) => {
    await openPost(page, postAddress('en', FIRST));
    const links = page.getByTestId('post-contents').getByRole('link');
    await expect(links).toHaveCount(3);
    await expect(links.first()).not.toHaveAttribute('aria-current', 'true');
    await links.nth(2).click();
    await expect(page).toHaveURL(/#what-comes-last$/);
    const top = (await page.locator('#what-comes-last').boundingBox())?.y ?? -1;
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(400);
    // The copy button exists only for a page with JavaScript; LinkedIn is a plain link.
    await expect(page.getByTestId('copy-link')).toBeHidden();
    await expect(page.getByTestId('share-linkedin')).toBeVisible();
    await expect(page.getByRole('button', { name: 'copy link' })).toHaveCount(0);
  });
});

for (const locale of LOCALES) {
  test(`MP-POST-05 ← all posts and next post → open the ${locale} index and the next post; the last post has none (criterion 6)`, async ({
    page,
  }) => {
    const t = wordsFor(locale).writing.post;
    const slugs = Object.keys(TITLES[locale]).filter((slug) => slug !== 'test-english-only');
    const second = slugs[1] ?? '';
    const third = slugs[2] ?? '';
    await openPost(page, postAddress(locale, FIRST));
    const next = page.getByTestId('post-next');
    await expect(next).toHaveText(`${t.next}: ${TITLES[locale][second]} →`);
    await next.click();
    await expect(page).toHaveURL(new RegExp(`${postAddress(locale, second)}$`));
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TITLES[locale][second] ?? '');
    await page.getByTestId('post-next').click();
    await expect(page).toHaveURL(new RegExp(`${postAddress(locale, third)}$`));
    // The oldest post is the last: it links back to the index only.
    await expect(page.getByTestId('post-next')).toHaveCount(0);
    await expect(page.getByTestId('post-back')).toHaveText(`← ${t.back}`);
    await page.getByTestId('post-back').click();
    await expect(page).toHaveURL(new RegExp(`${INDEX[locale]}$`));
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.getByTestId('writing-list')).toBeVisible();
  });
}

test('MP-POST-07 LinkedIn opens its share page for the post in a new tab (criterion 7)', async ({
  page,
  context,
}) => {
  await context.route('https://www.linkedin.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>share stub</title>' }),
  );
  await openPost(page, postAddress('en', FIRST));
  const link = page.getByTestId('share-linkedin');
  await expect(link).toHaveText('linkedin');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  const href = (await link.getAttribute('href')) ?? '';
  const share = new URL(href);
  expect(share.origin + share.pathname).toBe('https://www.linkedin.com/sharing/share-offsite/');
  expect(new URL(share.searchParams.get('url') ?? '').pathname).toBe(postAddress('en', FIRST));
  const [popup] = await Promise.all([context.waitForEvent('page'), link.click()]);
  await popup.waitForLoadState('domcontentloaded');
  expect(popup.url()).toBe(href);
  // The post page itself stays where it was.
  await expect(page).toHaveURL(new RegExp(`${postAddress('en', FIRST)}$`));
});

for (const locale of LOCALES as readonly Locale[]) {
  test(`MP-POST-07 copy link puts the ${locale} post's address on the clipboard and says copied (criterion 7)`, async ({
    page,
    context,
    browserName,
  }) => {
    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }
    // WebKit has no clipboard-read permission: record what is written, and write it for real too.
    await page.addInitScript(() => {
      const board = navigator.clipboard;
      const original = board.writeText.bind(board);
      (window as unknown as { __copied: string[] }).__copied = [];
      board.writeText = async (text: string) => {
        (window as unknown as { __copied: string[] }).__copied.push(text);
        await original(text).catch(() => undefined);
      };
    });
    const t = wordsFor(locale).writing.post;
    await openPost(page, `${postAddress(locale, FIRST)}?lang=${locale}#a-little-code`);
    const button = page.getByTestId('copy-link');
    await expect(button).toHaveText(t.copy);
    await button.click();
    await expect(button).toHaveText(t.copied);
    await expect(page.locator('[data-copy-status]')).toHaveText(t.copied);
    // The canonical address, the one LinkedIn gets: built from the site's public address (a test
    // build has none, so `http://localhost`), never from the address the page was opened at.
    const address = new URL(postAddress(locale, FIRST), 'http://localhost').href;
    const shared = new URL((await page.getByTestId('share-linkedin').getAttribute('href')) ?? '');
    expect(shared.searchParams.get('url')).toBe(address);
    const written = await page.evaluate(
      () => (window as unknown as { __copied: string[] }).__copied,
    );
    expect(written).toEqual([address]);
    if (browserName === 'chromium') {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
    }
    // It says copy link again after a moment.
    await expect(button).toHaveText(t.copy, { timeout: 5000 });
  });
}

test('MP-POST-07 a refused copy says so; without a clipboard the button is not shown (criterion 7)', async ({
  page,
}) => {
  const t = wordsFor('en').writing.post;
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  await openPost(page, postAddress('en', FIRST));
  const button = page.getByTestId('copy-link');
  await button.click();
  await expect(button).toHaveText(t.copyFailed);
  await expect(page.locator('[data-copy-status]')).toHaveText(t.copyFailed);
  await expect(button).toHaveText(t.copy, { timeout: 5000 });
});

test('MP-POST-07 a browser with no clipboard gets no copy button', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
  await openPost(page, postAddress('en', FIRST));
  await expect(page.getByTestId('copy-link')).toBeHidden();
  await expect(page.getByTestId('share-linkedin')).toBeVisible();
});

test('MP-POST-06 on a phone the contents come after the author row and before the body; share stays last (criterion 12)', async ({
  page,
}) => {
  await openPost(page, postAddress('en', FIRST), 375);
  const top = async (id: string): Promise<number> =>
    (await page.getByTestId(id).boundingBox())?.y ?? -1;
  const order = [
    await top('post-author'),
    await top('post-contents'),
    await top('post-body'),
    await top('post-end'),
    await top('post-share'),
  ];
  expect(order, 'author < contents < body < end < share').toEqual([...order].sort((a, b) => a - b));
  expect(new Set(order).size).toBe(5);
  const contents = await page.getByTestId('post-contents').boundingBox();
  expect(contents?.width ?? 0, 'full width').toBeGreaterThan(320);
  // At 1280 px it is the side column again, beside the article.
  await openPost(page, postAddress('en', FIRST), 1280);
  expect((await page.getByTestId('post-contents').boundingBox())?.x ?? 0).toBeGreaterThan(800);
});

for (const width of [375, 1280]) {
  test(`MP-POST-06 the DOM order is the reading order at ${width} px: contents before the body's first heading, share last; one article, one complementary, two navigations (criterion 12)`, async ({
    page,
    browserName,
  }) => {
    await openPost(page, postAddress('en', FIRST), width);
    const order = await page.evaluate(() => {
      const at = (selector: string): Element => {
        const found = document.querySelector(selector);
        if (!found) throw new Error(selector);
        return found;
      };
      const before = (first: Element, second: Element): boolean =>
        Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
      const headings = [...document.querySelectorAll('main h1, main h2')].map((h) => h.tagName);
      return {
        authorContents: before(
          at('[data-testid="post-author"]'),
          at('[data-testid="post-contents"]'),
        ),
        contentsFirstHeading: before(
          at('[data-testid="post-contents"]'),
          at('[data-testid="post-body"] h2'),
        ),
        bodyEnd: before(at('[data-testid="post-body"]'), at('[data-testid="post-end"]')),
        endShare: before(at('[data-testid="post-end"]'), at('[data-testid="post-share"]')),
        headings,
      };
    });
    expect(order).toEqual({
      authorContents: true,
      contentsFirstHeading: true,
      bodyEnd: true,
      endShare: true,
      headings: ['H1', 'H2', 'H2', 'H2'],
    });
    const main = page.locator('main');
    await expect(main.getByRole('article')).toHaveCount(1);
    await expect(main.getByRole('complementary')).toHaveCount(1);
    await expect(main.getByRole('navigation')).toHaveCount(2);
    await expect(main.getByRole('navigation', { name: 'On this page' })).toHaveCount(1);
    await expect(main.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(1);
    // Keyboard (WebKit does not Tab to links by default): the first Tab after the breadcrumb
    // reaches the contents, before the code block or any link below.
    test.skip(browserName === 'webkit', 'WebKit does not Tab to links');
    await page.locator('[data-testid="breadcrumb"] a').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('post-contents').getByRole('link').first()).toBeFocused();
  });
}
