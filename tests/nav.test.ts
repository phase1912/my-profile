import { describe, expect, it } from 'vitest';
import { navSections, readySections } from '../src/config/nav';

describe('nav', () => {
  it('shows no section until its page is built (f1)', () => {
    expect(readySections()).toEqual([]);
  });

  it('shows only ready sections, in order', () => {
    const sections = navSections.map((section) => ({
      ...section,
      ready: section.id === 'cv' || section.id === 'projects',
    }));
    expect(readySections(sections).map((section) => section.id)).toEqual(['projects', 'cv']);
  });
});
