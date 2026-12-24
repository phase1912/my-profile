import { describe, expect, it } from 'vitest';
import { criticalStyle, headBootScript } from '../src/scripts/head';
import { STORAGE_KEYS } from '../src/scripts/storage';

interface Run {
  theme: string | null;
  colorScheme: string;
  visibility: string;
  replacedWith: string | null;
  address: string;
  stored: Record<string, string>;
}

/** Runs the exact inline script a page ships against a stand-in window. */
function boot(
  href: string,
  stored: Record<string, string> | 'blocked',
  ukHref: string | null,
): Run {
  const attrs: Record<string, string> = { 'data-theme': 'dark' };
  if (ukHref) attrs['data-uk-href'] = ukHref;
  const data = stored === 'blocked' ? {} : { ...stored };
  const style = { colorScheme: '', visibility: '' };
  const run = { replacedWith: null as string | null, address: href };
  const storage = {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
  };
  const win = {
    document: {
      documentElement: {
        style,
        getAttribute: (name: string) => attrs[name] ?? null,
        setAttribute: (name: string, value: string) => void (attrs[name] = value),
      },
    },
    get localStorage() {
      if (stored === 'blocked') throw new DOMException('denied', 'SecurityError');
      return storage;
    },
    location: { href, replace: (to: string) => void (run.replacedWith = to) },
    history: {
      state: null,
      replaceState: (_s: unknown, _t: string, to: string) => void (run.address = to),
    },
  };
  new Function('window', headBootScript())(win);
  return { theme: attrs['data-theme'] ?? null, ...style, ...run, stored: data };
}

const page = 'https://site.test/';

describe('head boot script', () => {
  it('marks the page as having JavaScript, before the first paint (f10)', () => {
    expect(headBootScript()).toContain("setAttribute('data-js', '')");
  });

  it('sets dark when nothing is stored', () => {
    const run = boot(page, {}, '/uk/');
    expect([run.theme, run.colorScheme, run.replacedWith]).toEqual(['dark', 'dark', null]);
  });

  it('applies a stored light theme and ignores an unknown one', () => {
    expect(boot(page, { theme: 'light' }, null).colorScheme).toBe('light');
    expect(boot(page, { theme: 'sepia' }, null).theme).toBe('dark');
  });

  it('opens the Ukrainian twin, keeping the query and the anchor, and hides the old page', () => {
    const run = boot('https://site.test/cv/?ref=x#jobs', { lang: 'uk' }, '/uk/cv/');
    expect(run.replacedWith).toBe('/uk/cv/?ref=x#jobs');
    expect(run.visibility).toBe('hidden');
  });

  it('stays on a page without a twin', () => {
    expect(boot(page, { lang: 'uk' }, null).replacedWith).toBeNull();
  });

  it('stores the language a switch link carries, cleans the address and stays', () => {
    const run = boot('https://site.test/?lang=en&ref=x#top', { lang: 'uk' }, '/uk/');
    expect(run.stored['lang']).toBe('en');
    expect(run.address).toBe('/?ref=x#top');
    expect(run.replacedWith).toBeNull();
  });

  it('ignores a marker that is not a language', () => {
    const run = boot('https://site.test/?lang=fr', {}, '/uk/');
    expect(run.stored['lang']).toBeUndefined();
    expect(run.address).toBe('https://site.test/?lang=fr');
  });

  it('falls back to dark and English without throwing when storage is blocked', () => {
    const run = boot('https://site.test/?lang=uk', 'blocked', '/uk/');
    expect([run.theme, run.replacedWith]).toEqual(['dark', null]);
  });

  it('uses the storage keys of STORAGE_KEYS', () => {
    expect(headBootScript()).toContain(JSON.stringify(STORAGE_KEYS));
    expect(headBootScript()).not.toContain('@param');
  });
});

describe('critical style', () => {
  it('carries both themes and paints the ground before the stylesheet', () => {
    expect(criticalStyle()).toContain("[data-theme='light']");
    expect(criticalStyle()).toContain('html{background-color:var(--mp-ground)');
  });
});
