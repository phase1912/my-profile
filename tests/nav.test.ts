import { describe, expect, it } from 'vitest';
import { isCurrentSection, navSections, readySections } from '../src/config/nav';

const cv = navSections.find((section) => section.id === 'cv');

describe('nav', () => {
  it('shows the sections whose page is built: cv/ since f4', () => {
    expect(readySections().map((section) => section.id)).toEqual(['cv']);
  });

  it('shows only ready sections, in order', () => {
    const sections = navSections.map((section) => ({
      ...section,
      ready: section.id === 'cv' || section.id === 'projects',
    }));
    expect(readySections(sections).map((section) => section.id)).toEqual(['projects', 'cv']);
  });
});

describe('isCurrentSection (MP-SHELL-07)', () => {
  it.each([
    ['/cv/', true],
    ['/cv', true],
    ['/uk/cv/', true],
    ['/uk/cv', true],
    ['/cv/?lang=en', true],
    ['/', false],
    ['/uk/', false],
    ['/cvx/', false],
    ['/projects/', false],
  ] as const)('%s → %s', (self, expected) => {
    expect(cv && isCurrentSection(cv, self)).toBe(expected);
  });

  it('marks nothing on a page without an address (the 404)', () => {
    expect(cv && isCurrentSection(cv, null)).toBe(false);
  });
});
