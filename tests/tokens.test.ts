import { describe, expect, it } from 'vitest';
import tokensCss from '../src/styles/tokens.css?raw';

/** The declarations of the first rule after `marker` (inside a media block too), normalised. */
function block(marker: string): string {
  const end = tokensCss.indexOf('}', tokensCss.indexOf(marker));
  const start = tokensCss.lastIndexOf('{', end);
  const body = tokensCss.slice(start + 1, end);
  return body.replace(/\s+/g, ' ').trim();
}

describe('tokens', () => {
  it('prints with exactly the light theme (MP-CV-15)', () => {
    const light = block("[data-theme='light']");
    expect(light).toContain('--mp-ground');
    expect(block('@media print')).toBe(light);
  });

  it('defines the same tokens in both themes', () => {
    const names = (css: string): string[] => [...css.matchAll(/--mp-[a-z-]+/g)].map((m) => m[0]);
    expect(names(block("[data-theme='dark']"))).toEqual(names(block("[data-theme='light']")));
  });
});
