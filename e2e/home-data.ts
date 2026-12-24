import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { ME } from '../src/lib/home';

/** Both languages' home pages. */
export const HOME_PATHS = ['/', '/uk/'] as const;
export const THEMES = ['dark', 'light'] as const;
export const WIDTHS = [375, 768, 1280] as const;

/** What the `me.ts` card reads, as B-home writes it, with the years the build counted. */
export function expectedCode(years: number): string {
  const list = (items: readonly string[]): string => `[${items.map((i) => `"${i}"`).join(', ')}]`;
  return [
    'const me = {',
    `  role: "${ME.role}",`,
    `  stack: ${list(ME.stack)},`,
    `  experience: ${years}, // years`,
    `  dayJob: "${ME.dayJob}",`,
    `  ownApps: ${list(ME.ownApps)},`,
    `  basedIn: "${ME.basedIn}",`,
    '};',
  ].join('\n');
}

/** A token's colour in a theme, as the browser reports it: `--mp-heat-2` → `rgb(…)`. */
export function tokenRgb(theme: 'dark' | 'light', token: string): string {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const start = css.indexOf(`[data-theme='${theme}']`);
  const body = css.slice(start, css.indexOf('}', start));
  const hex = new RegExp(`--${token}:\\s*#([0-9a-f]{6})`, 'i').exec(body)?.[1];
  if (!hex) throw new Error(`no ${token} in the ${theme} theme`);
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** How the heatmap shows its weeks at the open page's width. */
export interface HeatmapFit {
  /** Every week's Monday, oldest first, as the page holds them. */
  weeks: string[];
  /** The weeks on screen, oldest first. */
  shown: string[];
  /** The month names above the weeks on screen ('' for none). */
  months: string[];
  /** The narrowest cell on screen, in px. */
  cell: number;
  /** Cells outside the heatmap's box, shown weeks that are not the latest, or out of order. */
  problems: string[];
}

/**
 * Which week columns the heatmap shows and whether each one is whole: every cell on screen lies
 * inside the heatmap's box, the weeks on screen are the latest ones in the page's order, and they
 * run from the oldest at the left to the newest at the right.
 */
export function heatmapFit(page: Page): Promise<HeatmapFit> {
  return page.getByTestId('heatmap').evaluate((grid) => {
    const edge = grid.getBoundingClientRect();
    const labels = [...grid.querySelectorAll<HTMLElement>('[data-week]')];
    const shown = labels.filter((label) => label.checkVisibility());
    const cells = [...grid.querySelectorAll<HTMLElement>('[data-day]')].filter((cell) =>
      cell.checkVisibility(),
    );
    const problems: string[] = [];
    for (const cell of cells) {
      const box = cell.getBoundingClientRect();
      if (box.left < edge.left - 0.5 || box.right > edge.right + 0.5) {
        problems.push(`the cell of ${cell.dataset['day']} is outside the heatmap`);
      }
    }
    if (shown.some((label, index) => labels[labels.length - shown.length + index] !== label)) {
      problems.push('the weeks on screen are not the latest ones');
    }
    const lefts = shown.map((label) => label.getBoundingClientRect().left);
    if (lefts.some((left, index) => index > 0 && left <= (lefts[index - 1] ?? 0))) {
      problems.push('the weeks do not run from the oldest at the left to the newest');
    }
    return {
      weeks: labels.map((label) => label.dataset['week'] ?? ''),
      shown: shown.map((label) => label.dataset['week'] ?? ''),
      months: shown.map((label) => label.innerText.trim()),
      cell: Math.min(...cells.map((cell) => cell.getBoundingClientRect().width)),
      problems,
    };
  });
}
