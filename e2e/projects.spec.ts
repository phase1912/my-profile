import { expect, test, type Locator, type Page } from '@playwright/test';
import { wordsFor } from '../src/i18n';
import { pageProblems } from './epic1-sweep';
import { COLOURS } from './helpers';
import {
  boxOf,
  DARK_PROGRESS,
  indexPath,
  LOCALES,
  mark,
  pagePath,
  printedDate,
  projectFile,
  SLUGS,
  squash,
  type Locale,
  type ProjectFile,
  type Slug,
} from './projects-data';

// One test per acceptance criterion of docs/mvp/my-profile/plans/f7-project-pages.md, in
// Chromium and WebKit; criteria 7 and 9 are in projects-layout.spec.ts, 8 in Vitest
// (projects-build.test.ts), 11 is the whole chain. Words are compared with the content files.

const ALL_PAGES = LOCALES.flatMap((locale) => [
  indexPath(locale),
  ...SLUGS.map((slug) => pagePath(locale, slug)),
]);

/** The visible text of a locator, whitespace squashed. */
const textOf = async (locator: Locator): Promise<string> => squash(await locator.innerText());

/** Every store and legal page opens as a stub, so a new tab never leaves the machine. */
async function stubOutside(page: Page): Promise<void> {
  await page
    .context()
    .route(
      /^https:\/\/(play\.google\.com|budget\.gaurastudio\.com|family\.gaurastudio\.com)\//,
      (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
    );
}

/** Presses a link that opens a new tab; returns the address the new tab opened. */
async function newTabFrom(page: Page, link: Locator): Promise<string> {
  const [opened] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
  await opened.waitForLoadState();
  const url = opened.url();
  await opened.close();
  return url;
}

test('MP-SHELL-03 projects/ is in the nav and current on the index and every project page (criterion 1)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const path of ALL_PAGES) {
    await page.goto(path);
    const item = page.getByTestId('nav-projects');
    await expect(item, path).toHaveText('projects/');
    await expect(item).toHaveAttribute(
      'href',
      path.startsWith('/uk/') ? '/uk/projects/' : '/projects/',
    );
    await expect(item).toHaveAttribute('aria-current', 'page');
    await expect(item).toHaveCSS('color', COLOURS.darkAccent);
    await expect(item).toHaveCSS('font-weight', '700');
    await expect(page.getByTestId('nav-cv')).not.toHaveAttribute('aria-current');
  }
  for (const path of ['/', '/uk/', '/cv/']) {
    await page.goto(path);
    await expect(page.getByTestId('nav-projects')).not.toHaveAttribute('aria-current');
  }
  await page.goto('/');
  await page.getByTestId('nav-projects').click();
  await expect(page).toHaveURL('/projects/');
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/uk/projects/life-planner/');
  await page.getByTestId('menu-button').click();
  const rows = page.getByTestId('menu-panel').getByRole('link');
  await expect(rows).toHaveText(['projects/', 'cv/']);
  await expect(rows.first()).toHaveAttribute('aria-current', 'page');
  await expect(rows.first()).toHaveAttribute('href', '/uk/projects/');
});

/** One card against its file: status, name, text, stack, links and screenshots. */
async function expectCard(page: Page, locale: Locale, slug: Slug): Promise<void> {
  const file = projectFile(locale, slug);
  const words = wordsFor(locale);
  const card = page.getByTestId(`project-card-${slug}`);
  const status = card.getByTestId('card-status');
  await expect(status).toHaveText(`${mark(file.tone)} ${file.status.short}`);
  await expect(status).toHaveCSS(
    'color',
    file.tone === 'live' ? COLOURS.darkAccent : DARK_PROGRESS,
  );
  await expect(card.getByRole('heading', { level: 2 })).toHaveText(file.name);
  await expect(card.getByTestId('card-summary')).toHaveText(file.summary);
  await expect(card.getByTestId('card-stack')).toHaveText(file.card.stack.join(' · '));
  const more = card.getByTestId('card-more');
  expect(await textOf(more)).toBe(`${words.projects.more} →`);
  // Each card's link is named after its project, so a screen reader's link list tells them apart.
  await expect(more).toHaveAccessibleName(words.projects.moreLabel(file.name));
  await expect(more).toHaveAttribute('href', pagePath(locale, slug));
  for (const store of file.stores) {
    const link = card.getByTestId(`card-store-${store.id}`);
    await expect(link).toHaveCount(store.url ? 1 : 0);
    if (store.url) {
      await expect(link).toHaveAttribute('href', store.url);
      await expect(link).toHaveAttribute('target', '_blank');
      expect(await textOf(link)).toContain(`${words.project.stores[store.id]} ↗`);
    }
  }
  const shots = card.locator('img');
  await expect(shots).toHaveCount(file.card.shots.length);
  for (const [index, shot] of file.card.shots.entries()) {
    await expect(shots.nth(index)).toHaveAttribute('alt', shot.alt);
    await expect(shots.nth(index)).toHaveAttribute(
      'src',
      new RegExp(shot.image.replace(/\.[a-z]+$/, '')),
    );
  }
}

test('MP-PROJECTS-01 the index shows the three projects as B-projects draws them (criterion 2)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const locale of LOCALES) {
    await page.goto(indexPath(locale));
    const cards = page.locator('article');
    await expect(cards).toHaveCount(SLUGS.length);
    expect(await cards.evaluateAll((all) => all.map((el) => el.dataset['testid']))).toEqual(
      SLUGS.map((slug) => `project-card-${slug}`),
    );
    for (const slug of SLUGS) await expectCard(page, locale, slug);
  }
  await page.goto('/projects/');
  await expect(page.locator('h1')).toHaveCSS('font-size', '60px');
  const first = await boxOf(page, 'project-card-budget-planner');
  const second = await boxOf(page, 'project-card-life-planner');
  expect([first.x, first.width, Math.round(first.height)]).toEqual([40, 1200, 506]);
  expect(Math.round(second.y - first.y - first.height), '16 px between cards').toBe(16);
  const shot = await boxOf(page, 'shot-budget-agent-app-store-en-01-home');
  expect([Math.round(shot.x), Math.round(shot.width), Math.round(shot.height)]).toEqual([
    780, 206, 446,
  ]);
  for (const slug of SLUGS) {
    await page.goto('/projects/');
    await page.getByTestId(`project-card-${slug}`).getByTestId('card-more').click();
    await expect(page).toHaveURL(pagePath('en', slug));
    await expect(page.locator('h1')).toHaveText(projectFile('en', slug).name);
  }
});

/** The facts card against the file, label over value. */
async function expectFacts(page: Page, file: ProjectFile): Promise<void> {
  for (const fact of file.facts) {
    const row = page.getByTestId(`fact-${fact.id}`);
    await expect(row.locator('dt')).toHaveText(fact.label);
    await expect(row.locator('dd')).toHaveText(fact.value);
  }
  await expect(page.getByTestId('project-facts').locator('dt')).toHaveCount(file.facts.length);
}

/** Features, chips, tree and milestones against the file. */
async function expectSections(page: Page, locale: Locale, slug: Slug): Promise<void> {
  const file = projectFile(locale, slug);
  for (const feature of file.features) {
    const card = page.getByTestId(`feature-${feature.id}`);
    await expect(card.locator('h3')).toHaveText(feature.title);
    await expect(card.locator('p')).toHaveText(feature.text);
  }
  await expect(page.getByTestId('built-text')).toHaveText(file.built.text);
  const words = wordsFor(locale).project;
  await expect(page.getByTestId('tree-prompt')).toHaveText(
    `$ ${file.built.listing === 'tree' ? words.treePrompt(slug) : words.partsPrompt}`,
  );
  await expect(page.getByTestId('built-stack').locator('li')).toHaveText(file.built.stack);
  const paths = page.getByTestId('tree-path');
  await expect(paths).toHaveText(
    file.built.tree.map((item, i, all) => `${i === all.length - 1 ? '└──' : '├──'} ${item.path}`),
  );
  await expect(page.getByTestId('tree-note')).toHaveText(file.built.tree.map((item) => item.note));
  const lefts = await page
    .getByTestId('tree-note')
    .evaluateAll((notes) => notes.map((note) => Math.round(note.getBoundingClientRect().left)));
  expect(new Set(lefts).size, 'every note starts in one column').toBe(1);
  const next = wordsFor(locale).project.next;
  const milestones = page.getByTestId('milestone');
  await expect(milestones.locator('p:first-child')).toHaveText(
    file.milestones.map((m) => printedDate(m.date, next)),
  );
  await expect(milestones.locator('p:last-child')).toHaveText(file.milestones.map((m) => m.title));
  await expect(milestones.last()).toHaveCSS('border-top-style', 'dashed');
  await expect(milestones.first()).toHaveCSS('border-top-color', COLOURS.darkAccent);
}

test('MP-PROJECT-01..07 Budget Planner’s page matches B-project (criterion 3)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/projects/budget-planner/');
  const file = projectFile('en', 'budget-planner');
  expect(await textOf(page.getByTestId('breadcrumb'))).toBe('~/projects / budget-planner');
  await expect(page.getByTestId('project-status')).toHaveText(`● ${file.status.long}`);
  await expect(page.locator('h1')).toHaveText('Budget Planner');
  await expect(page.locator('h1')).toHaveCSS('font-size', '68px');
  await expect(page.getByTestId('project-tagline')).toHaveText(file.tagline);
  await expect(page.getByTestId('store-google-play')).toHaveCSS(
    'background-color',
    COLOURS.darkAccent,
  );
  await expect(page.getByTestId('store-app-store')).toHaveText('app store — soon');
  const shots = page.getByTestId('project-shots').locator('img');
  await expect(shots).toHaveCount(2);
  for (const [i, name] of ['google-play-en-01-home', 'google-play-en-02-receipt'].entries()) {
    await expect(shots.nth(i)).toHaveAttribute('src', new RegExp(name));
    expect((await shots.nth(i).boundingBox())?.width, 'two 337 px screenshots').toBeCloseTo(
      337.3,
      0,
    );
  }
  const facts = await boxOf(page, 'project-facts');
  expect([Math.round(facts.x), Math.round(facts.width)], 'facts beside them').toEqual([805, 435]);
  await expectFacts(page, file);
  await expect(page.getByTestId('project-features').locator('h3')).toHaveCount(6);
  await expectSections(page, 'en', 'budget-planner');
  // Budget Planner's block lists its parts, not real folders.
  await expect(page.getByTestId('tree-prompt')).toHaveText('$ cat parts.txt');
  await expect(page.getByTestId('project-legal').getByRole('link')).toHaveText(
    file.legal.links.map((link) => `${link.label} ${wordsFor('en').footer.newTab}`),
  );
  expect(await textOf(page.getByTestId('back-projects'))).toBe('← all projects');
});

test('MP-PROJECT-02 MP-PROJECT-08 google play opens the store in a new tab; legal links open the app’s pages (criterion 4)', async ({
  page,
}) => {
  await stubOutside(page);
  for (const locale of LOCALES) {
    await page.goto(pagePath(locale, 'budget-planner'));
    const store = page.getByTestId('store-google-play');
    await expect(store).toHaveAttribute('target', '_blank');
    await expect(store).toHaveAttribute('rel', /\bnoopener\b/);
    expect(await newTabFrom(page, store)).toBe(
      'https://play.google.com/store/apps/details?id=app.budgetagent',
    );
    const expected = { privacy: '/privacy', terms: '/terms', support: '/help', delete: '/help' };
    for (const [id, path] of Object.entries(expected)) {
      const link = page.getByTestId(`project-legal-${id}`);
      await expect(link).toHaveAttribute('href', `https://budget.gaurastudio.com${path}`);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    expect(await newTabFrom(page, page.getByTestId('project-legal-delete'))).toBe(
      'https://budget.gaurastudio.com/help',
    );
    const label = page.getByTestId('store-app-store');
    expect(await label.evaluate((el) => [el.tagName, el.closest('a')])).toEqual(['SPAN', null]);
    await expect(page.getByRole('link', { name: /app store/ })).toHaveCount(0);
  }
});

test('MP-PROJECT-01 MP-PROJECT-09 MP-PROJECTS-02 the breadcrumb and ← all projects open the index, ← home the home page, in the same language (criterion 5)', async ({
  page,
}) => {
  for (const locale of LOCALES) {
    for (const slug of SLUGS) {
      for (const id of ['breadcrumb', 'back-projects']) {
        await page.goto(pagePath(locale, slug));
        const link =
          id === 'breadcrumb' ? page.getByTestId(id).getByRole('link') : page.getByTestId(id);
        await link.click();
        await expect(page).toHaveURL(indexPath(locale));
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
      }
    }
    await page.getByTestId('back-home').click();
    await expect(page).toHaveURL(locale === 'uk' ? '/uk/' : '/');
  }
});

test('MP-PROJECT-10 Life Planner’s page follows its board (criterion 6)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/projects/life-planner/');
  const life = projectFile('en', 'life-planner');
  await expect(page.getByTestId('project-status')).toHaveText('◐ in development');
  await expect(page.getByTestId('project-status')).toHaveCSS('color', DARK_PROGRESS);
  await expect(page.getByTestId('store-google-play')).toHaveText('google play — soon');
  await expect(page.getByTestId('store-app-store')).toHaveText('app store — soon');
  await expect(page.getByTestId('project-hero').getByRole('link')).toHaveCount(0);
  await expectFacts(page, life);
  await expectSections(page, 'en', 'life-planner');
  await expect(page.getByTestId('tree-prompt')).toHaveText('$ tree life-planner -L 1');
  // Its screens fill 9 : 19.5 slots, their own shape: no empty band beside them.
  for (const shot of await page.getByTestId('project-shots').locator('img').all()) {
    const [own, slot] = await shot.evaluate((img) => [
      img.getBoundingClientRect().toJSON() as DOMRect,
      (img.parentElement as HTMLElement).getBoundingClientRect().toJSON() as DOMRect,
    ]);
    expect(Math.round(own?.width ?? 0)).toBe(Math.round(slot?.width ?? 1));
    expect((own?.width ?? 0) / (own?.height ?? 1)).toBeCloseTo(9 / 19.5, 2);
  }
  for (const [id, path] of Object.entries({
    privacy: '/privacy',
    terms: '/terms',
    support: '/support',
    delete: '/delete-account',
  })) {
    await expect(page.getByTestId(`project-legal-${id}`)).toHaveAttribute(
      'href',
      `https://family.gaurastudio.com${path}`,
    );
  }
});

test('MP-PROJECT-10 Accounts’ page follows its board (criterion 6)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/projects/accounts/');
  const accounts = projectFile('en', 'accounts');
  await expect(page.getByTestId('project-status')).toHaveText(`● ${accounts.status.long}`);
  await expect(page.locator('[data-testid^="store-"]')).toHaveCount(0);
  const diagram = page.getByTestId('project-diagram').locator('pre');
  await expect(diagram).toHaveAttribute('role', 'img');
  await expect(diagram).toHaveAttribute(
    'aria-label',
    accounts.media.kind === 'diagram' ? accounts.media.label : '',
  );
  expect((await diagram.textContent())?.split('\n')[1]).toBe(
    '                 ├──→ accounts ──→ one person · one family · their sessions',
  );
  const facts = await boxOf(page, 'project-facts');
  expect([Math.round(facts.x), Math.round(facts.width)]).toEqual([789, 451]);
  await expectFacts(page, accounts);
  await expectSections(page, 'en', 'accounts');
  await expect(page.getByTestId('tree-prompt')).toHaveText('$ cat parts.txt');
  await expect(page.getByTestId('legal-note')).toHaveText(accounts.legal.note ?? '');
  await expect(page.getByTestId('project-legal').getByRole('list')).toHaveAccessibleName(
    wordsFor('en').project.policiesLabel,
  );
  await expect(page.getByTestId('project-legal-budget-planner-privacy')).toHaveAttribute(
    'href',
    'https://budget.gaurastudio.com/privacy',
  );
  await expect(page.getByTestId('project-legal-life-planner-privacy')).toHaveAttribute(
    'href',
    'https://family.gaurastudio.com/privacy',
  );
});

test('MP-PROJECT-01..10 the Ukrainian pages speak Ukrainian; the language switch leads to the twin (criterion 10)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const sections = wordsFor('uk').project.sections;
  for (const slug of SLUGS) {
    await page.goto(pagePath('uk', slug));
    const file = projectFile('uk', slug);
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.locator('h1')).toHaveText(file.name);
    await expect(page.getByTestId('project-tagline')).toHaveText(file.tagline);
    await expect(page.locator('main h2')).toHaveText([
      `01 ${sections.features}`,
      `02 ${sections.built}`,
      `03 ${sections.milestones}`,
    ]);
    await expectFacts(page, file);
    await expectSections(page, 'uk', slug);
    expect(await pageProblems(page), pagePath('uk', slug)).toEqual([]);
    await page.getByTestId('lang-switch').getByRole('link', { name: 'en', exact: true }).click();
    await expect(page).toHaveURL(pagePath('en', slug));
    await page.getByTestId('lang-switch').getByRole('link', { name: 'укр', exact: true }).click();
    await expect(page).toHaveURL(pagePath('uk', slug));
  }
  await page.goto('/uk/projects/');
  expect(await pageProblems(page)).toEqual([]);
  await expect(page.getByTestId('projects-lead')).toHaveText(wordsFor('uk').projects.intro);
  for (const slug of SLUGS) await expectCard(page, 'uk', slug);
});
