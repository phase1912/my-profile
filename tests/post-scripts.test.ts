import { describe, expect, it } from 'vitest';
import { currentIndex } from '../src/scripts/post-contents';

// MP-POST-06 (plan f11, criterion 5): the pure part of the contents script; the browser
// behaviour of both scripts is in e2e/writing-post.spec.ts.

describe('currentIndex, the heading the reader is in', () => {
  const line = 270;
  it('is the first heading before any has reached the line', () => {
    expect(currentIndex([500, 900, 1400], line, false)).toBe(0);
  });
  it('is the last heading above the line', () => {
    expect(currentIndex([-800, 120, 700], line, false)).toBe(1);
    expect(currentIndex([-800, -300, 100], line, false)).toBe(2);
  });
  it('is the last heading at the bottom of the page, whatever its place', () => {
    expect(currentIndex([-800, -300, 600], line, true)).toBe(2);
  });
  it('is none without headings', () => {
    expect(currentIndex([], line, false)).toBe(-1);
  });
});
