import { describe, expect, it } from 'vitest';
import { markedHref, storeChoice, STORAGE_KEYS, type ChoiceStore } from '../src/scripts/storage';

const blocked: ChoiceStore = {
  setItem: () => {
    throw new DOMException('denied', 'SecurityError');
  },
};

describe('storeChoice', () => {
  it('stores and reports success', () => {
    const data: Record<string, string> = {};
    const store: ChoiceStore = { setItem: (key, value) => (data[key] = value) };
    expect(storeChoice(() => store, 'theme', 'light')).toBe(true);
    expect(data['theme']).toBe('light');
  });

  it('reports failure without throwing when storage is blocked or missing', () => {
    expect(storeChoice(() => blocked, 'theme', 'light')).toBe(false);
    expect(storeChoice(() => null, 'theme', 'light')).toBe(false);
    expect(
      storeChoice(
        () => {
          throw new DOMException('denied', 'SecurityError');
        },
        'theme',
        'light',
      ),
    ).toBe(false);
  });
});

describe('markedHref', () => {
  it('adds the language marker to a link', () => {
    expect(markedHref('/uk/', 'uk')).toBe(`/uk/?${STORAGE_KEYS.marker}=uk`);
  });
});
