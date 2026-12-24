import { expect, test, type Page } from '@playwright/test';
import { COLOURS } from './helpers';

// Criteria 6 and 7 of docs/mvp/my-profile/plans/f4-cv-page.md: the nav's first section and
// the phone menu (MP-SHELL-06, -07, -11), in Chromium and WebKit.

/** The phone menu's button and panel on the open page. */
function menu(page: Page): {
  button: ReturnType<Page['locator']>;
  panel: ReturnType<Page['locator']>;
} {
  return { button: page.getByTestId('menu-button'), panel: page.getByTestId('menu-panel') };
}

/** A visible element's box; fails the test when it has none. */
async function rect(
  locator: ReturnType<Page['locator']>,
): Promise<{ x: number; y: number; width: number; height: number; bottom: number }> {
  const found = await locator.boundingBox();
  if (!found) throw new Error('the element is not visible');
  return { ...found, bottom: found.y + found.height };
}

/** The open panel: full-width rows inside the gutter, under the header, closed on ground. */
async function expectPanelShape(page: Page): Promise<void> {
  const { panel } = menu(page);
  const row = await rect(panel.getByRole('link', { name: 'cv/' }));
  expect(row.height).toBeGreaterThanOrEqual(48);
  expect(Math.round(row.width), 'a full-width row').toBe(335);
  expect(Math.round(row.x), 'inside the gutter').toBe(20);
  // The rows' hairlines run inside the gutter; the panel draws no edge-to-edge line of its own.
  await expect(panel).toHaveCSS('border-bottom-width', '0px');
  const last = panel.locator('li').last();
  await expect(last).toHaveCSS('border-bottom-color', COLOURS.darkLine);
  const box = await rect(panel);
  const header = await rect(page.locator('header'));
  expect(Math.round(box.y), 'under the header').toBe(Math.round(header.bottom));
  await expect(panel, 'a solid page-ground fill').toHaveCSS('background-color', COLOURS.darkGround);
  expect(box.bottom, 'ground under the closing rule').toBeGreaterThanOrEqual(
    (await rect(last)).bottom + 12,
  );
}

test('MP-SHELL-06 MP-SHELL-07 cv/ is in the nav and current on the CV pages only (criterion 6)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [path, href] of [
    ['/cv/', '/cv/'],
    ['/uk/cv/', '/uk/cv/'],
  ] as const) {
    await page.goto(path);
    const item = page.getByTestId('nav-cv');
    await expect(item).toHaveText('cv/');
    await expect(item).toHaveAttribute('href', href);
    await expect(item).toHaveAttribute('aria-current', 'page');
    await expect(item).toHaveCSS('color', COLOURS.darkAccent);
    await expect(item).toHaveCSS('font-weight', '700');
  }
  for (const path of ['/', '/uk/']) {
    await page.goto(path);
    const item = page.getByTestId('nav-cv');
    await expect(item).toBeVisible();
    await expect(item).not.toHaveAttribute('aria-current');
    await expect(item).toHaveCSS('color', COLOURS.darkMuted);
  }
  await page.goto('/');
  await page.getByTestId('nav-cv').click();
  await expect(page).toHaveURL('/cv/');
});

test('MP-SHELL-11 the phone menu opens, leads to the CV and closes on Escape or a tap on its ground (criterion 7)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const { button, panel } = menu(page);
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toHaveAttribute('aria-controls', 'phone-menu');
  await expect(button).toHaveAttribute('aria-label', 'Menu');
  const size = await button.boundingBox();
  expect([size?.width, size?.height]).toEqual([44, 44]);
  await expect(panel).toBeHidden();

  await button.click();
  await expect(panel).toBeVisible();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button, 'one stable label; the state is aria-expanded').toHaveAttribute(
    'aria-label',
    'Menu',
  );
  // Opening moves focus to the first row: projects/ since f7 (MP-SHELL-03).
  await expect(panel.getByRole('link')).toHaveText(['projects/', 'cv/']);
  await expect(panel.getByRole('link', { name: 'projects/' })).toBeFocused();
  await expectPanelShape(page);

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');

  // The panel covers the page; a tap on its blank ground below the rows closes it.
  await button.click();
  await expect(panel).toBeVisible();
  const ground = await rect(panel);
  await panel.click({ position: { x: 30, y: ground.height - 40 } });
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await panel.getByRole('link', { name: 'cv/' }).click();
  await expect(page).toHaveURL('/cv/');
  await expect(menu(page).panel).toBeHidden();
  await menu(page).button.click();
  await expect(menu(page).panel.getByRole('link', { name: 'cv/' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(menu(page).button).toBeHidden();
  await expect(menu(page).panel).toBeHidden();
  await expect(menu(page).button, 'widening closes it').toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(menu(page).panel).toBeHidden();
});

test('MP-SHELL-11 Tab past the last section closes the menu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/cv/');
  const { button, panel } = menu(page);
  await button.click();
  await expect(panel.getByRole('link', { name: 'projects/' })).toBeFocused();
  await page.getByTestId('cv-contact-email').focus();
  await expect(panel).toBeHidden();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('cv-contact-email')).toBeFocused();
});

test('MP-SHELL-11 without JavaScript the menu still opens and leads to the CV', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 375, height: 800 },
  });
  const page = await context.newPage();
  await page.goto('/');
  const { button, panel } = menu(page);
  await expect(panel).toBeHidden();
  await button.click();
  await expect(panel).toBeVisible();
  await panel.getByRole('link', { name: 'cv/' }).click();
  await expect(page).toHaveURL('/cv/');
  await context.close();
});

test('MP-SHELL-11 the phone menu works from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/uk/cv/');
  const { button, panel } = menu(page);
  await expect(button).toHaveAttribute('aria-label', 'Меню');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.getByRole('link', { name: 'projects/' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  await page.keyboard.press('Space');
  await expect(panel).toBeVisible();
  // The script moves focus to the first row once the panel opens; Enter then opens that row.
  await expect(panel.getByRole('link', { name: 'projects/' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/uk/projects/');
});

test('MP-SHELL-11 the 404 has the menu; nothing in it is current', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/no-such-page/');
  const { button, panel } = menu(page);
  await button.click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('link', { name: 'cv/' })).not.toHaveAttribute('aria-current');
  await expect(panel.getByRole('link', { name: 'cv/' })).toHaveAttribute('href', '/cv/');
});

test('MP-SHELL-11 the open menu covers the page under the header; the rows not open are muted', async ({
  page,
}) => {
  for (const path of ['/projects/budget-planner/', '/uk/cv/', '/']) {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(path);
    await menu(page).button.click();
    const panel = menu(page).panel;
    await expect(panel).toBeVisible();
    // Every point from the header's rule to the bottom of the screen is the panel, not the page.
    const uncovered = await panel.evaluate((el) => {
      const top = (document.querySelector('header') as HTMLElement).getBoundingClientRect().bottom;
      const misses: string[] = [];
      for (let y = Math.ceil(top) + 1; y < window.innerHeight; y += 8) {
        for (const x of [5, 187, 370]) {
          if (!el.contains(document.elementFromPoint(x, y))) misses.push(`${x},${y}`);
        }
      }
      return misses;
    });
    expect(uncovered, `${path}: the page shows under the open menu`).toEqual([]);
    const rows = panel.getByRole('link');
    for (const row of await rows.all()) {
      const current = (await row.getAttribute('aria-current')) === 'page';
      await expect(row).toHaveCSS('color', current ? COLOURS.darkAccent : COLOURS.darkMuted);
    }
  }
});
