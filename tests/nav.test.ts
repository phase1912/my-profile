import { describe, expect, it } from 'vitest';
import { isCurrentSection, navSections, readySections } from '../src/config/nav';

const cv = navSections.find((section) => section.id === 'cv');
const projects = navSections.find((section) => section.id === 'projects');

describe('nav', () => {
  it('shows the sections whose page is built: projects/ since f7, cv/ since f4', () => {
    expect(readySections(navSections, false).map((section) => section.id)).toEqual([
      'projects',
      'cv',
    ]);
  });

  it('MP-SHELL-04 shows now/ exactly when the build has a feed, between projects/ and cv/', () => {
    expect(readySections(navSections, true).map((section) => section.id)).toEqual([
      'projects',
      'now',
      'cv',
    ]);
    expect(readySections().map((section) => section.id)).not.toContain('now');
  });

  it('MP-SHELL-05 shows writing/ exactly when the build has a post, between now/ and cv/', () => {
    expect(readySections(navSections, true, true).map((section) => section.id)).toEqual([
      'projects',
      'now',
      'writing',
      'cv',
    ]);
    expect(readySections(navSections, false, true).map((section) => section.id)).toEqual([
      'projects',
      'writing',
      'cv',
    ]);
    expect(readySections(navSections, true, false).map((section) => section.id)).not.toContain(
      'writing',
    );
    expect(readySections().map((section) => section.id)).not.toContain('writing');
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

  it.each([
    ['/projects/', true],
    ['/projects/budget-planner/', true],
    ['/uk/projects/', true],
    ['/uk/projects/accounts', true],
    ['/', false],
    ['/cv/', false],
    ['/projectsx/', false],
  ] as const)('MP-SHELL-03 projects/: %s → %s', (self, expected) => {
    expect(projects && isCurrentSection(projects, self)).toBe(expected);
  });

  it('marks nothing on a page without an address (the 404)', () => {
    expect(cv && isCurrentSection(cv, null)).toBe(false);
  });
});
