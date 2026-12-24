import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { pdfFileName, pdfPath } from '../src/lib/cv-pdf';
import { builtPdf } from './cv-pdf-data';
import { COLOURS, presetStorage } from './helpers';

// Criterion 7 of docs/mvp/my-profile/plans/f5-cv-pdf.md (MP-CV-02), in Chromium and WebKit:
// the button of each language's CV page downloads that language's built PDF, as drawn on
// B-cv-phone (the whole row, above the other buttons) and B-cv-desktop (first of the row).

/** The button's fill and text in each theme, as the boards draw them (tokens accent, on-accent). */
const PAINT = {
  dark: { fill: COLOURS.darkAccent, text: COLOURS.darkGround },
  light: { fill: COLOURS.lightAccent, text: COLOURS.lightSurface },
} as const;

for (const { locale, path } of [
  { locale: 'en', path: '/cv/' },
  { locale: 'uk', path: '/uk/cv/' },
] as const) {
  for (const theme of ['dark', 'light'] as const) {
    test(`MP-CV-02 ↓ cv.pdf downloads the ${locale} PDF at 375, 768 and 1280 px, ${theme} theme (criterion 7)`, async ({
      page,
    }) => {
      const expected = createHash('sha256').update(builtPdf(locale)).digest('hex');
      await presetStorage(page, { theme });
      for (const width of [375, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const button = page.getByTestId('cv-download');
        await expect(button).toHaveText(/↓ cv\.pdf/);
        await expect(button).toHaveAttribute('href', pdfPath(locale));
        await expect(button).toHaveAttribute('download', pdfFileName(locale));
        await expect(button).toHaveCSS('background-color', PAINT[theme].fill);
        await expect(button).toHaveCSS('color', PAINT[theme].text);
        const box = await button.boundingBox();
        const email = await page.getByTestId('cv-contact-email').boundingBox();
        expect(box?.height, '50 px, past the 44 px target').toBe(50);
        if (width === 375) {
          expect(box?.width, 'the whole row on a phone').toBe(335);
          expect(email?.y ?? 0, 'above email, linkedin and github').toBeGreaterThan(box?.y ?? 0);
        } else {
          expect(email?.x ?? 0, 'first of the row from 768 px').toBeGreaterThan(box?.x ?? 0);
          expect(email?.y).toBe(box?.y);
        }
        const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
        expect(download.suggestedFilename()).toBe(pdfFileName(locale));
        const saved = readFileSync(await download.path());
        expect(createHash('sha256').update(saved).digest('hex'), 'the built file').toBe(expected);
      }
    });
  }
}
