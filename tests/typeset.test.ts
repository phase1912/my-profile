import { describe, expect, it } from 'vitest';
import { typeset } from '../src/lib/typeset';

// The f7 review's typesetting rules (docs/features/projects.md): no line starts with a dash,
// and no product name breaks inside, in both languages.

const NBSP = '\u00a0';

describe('typeset', () => {
  it('holds a dash to the word before it', () => {
    expect(typeset('one sign-in — every app')).toBe(`one sign-in${NBSP}— every app`);
    expect(typeset('його правила — частина')).toBe(`його правила${NBSP}— частина`);
    expect(typeset('2019 – 2026')).toBe(`2019${NBSP}– 2026`);
  });

  it('keeps product names whole, in any case', () => {
    expect(typeset('спільні з Budget Planner і Life Planner.')).toBe(
      `спільні з Budget${NBSP}Planner і Life${NBSP}Planner.`,
    );
    expect(typeset('google play — soon')).toBe(`google${NBSP}play${NBSP}— soon`);
    expect(typeset('on Google Cloud, in App Store review, as Budget Agent')).toBe(
      `on Google${NBSP}Cloud, in App${NBSP}Store review, as Budget${NBSP}Agent`,
    );
    expect(typeset('a budget planner for life')).toBe(`a budget${NBSP}planner for life`);
    expect(typeset('plain words stay')).toBe('plain words stay');
  });
});
