import { describe, expect, it } from 'vitest';
import { alternatesFor, canonicalFor, homeOf, pathIn, wordsFor } from '../src/i18n';
import { en } from '../src/i18n/en';
import { uk } from '../src/i18n/uk';

describe('pathIn', () => {
  it.each([
    ['/', 'uk', '/uk/'],
    ['/uk/', 'en', '/'],
    ['/uk', 'en', '/'],
    ['/cv/', 'uk', '/uk/cv/'],
    ['/uk/cv/', 'en', '/cv/'],
    ['/uk/cv/', 'uk', '/uk/cv/'],
    ['/cv/', 'en', '/cv/'],
    ['cv/', 'uk', '/uk/cv/'],
    ['/ukraine/', 'uk', '/uk/ukraine/'],
  ] as const)('%s in %s is %s', (path, target, expected) => {
    expect(pathIn(path, target)).toBe(expected);
  });
});

describe('languages', () => {
  it('knows each language home', () => {
    expect(homeOf('en')).toBe('/');
    expect(homeOf('uk')).toBe('/uk/');
  });

  it('serves each language its own words', () => {
    expect(wordsFor('en').person.name).toBe('Bohdan Razhyk');
    expect(wordsFor('uk').person.name).toBe('Богдан Ражик');
  });

  it('has the same keys in both dictionaries', () => {
    const keys = (value: object, prefix = ''): string[] =>
      Object.entries(value).flatMap(([key, child]) =>
        child && typeof child === 'object' ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
      );
    expect(keys(uk)).toEqual(keys(en));
  });
});

describe('alternatesFor', () => {
  it('is root-relative while the public address is unknown', () => {
    expect(alternatesFor('en', '/', '/uk/', undefined)).toEqual([
      { hreflang: 'en', href: '/' },
      { hreflang: 'uk', href: '/uk/' },
      { hreflang: 'x-default', href: '/' },
    ]);
  });

  it('is absolute once SITE_URL gives the site', () => {
    const site = new URL('https://profile.example.test');
    expect(alternatesFor('uk', '/uk/cv/', '/cv/', site)).toEqual([
      { hreflang: 'en', href: 'https://profile.example.test/cv/' },
      { hreflang: 'uk', href: 'https://profile.example.test/uk/cv/' },
      { hreflang: 'x-default', href: 'https://profile.example.test/cv/' },
    ]);
  });

  it('is empty for a page without a twin', () => {
    expect(alternatesFor('en', '/', null, undefined)).toEqual([]);
  });
});

describe('canonicalFor', () => {
  it('is the page path, root-relative while the public address is unknown', () => {
    expect(canonicalFor('/uk/', undefined)).toBe('/uk/');
    expect(canonicalFor('/?lang=en', undefined)).toBe('/');
  });

  it('is absolute once SITE_URL gives the site, without query or anchor', () => {
    const site = new URL('https://profile.example.test');
    expect(canonicalFor('/uk/cv/?lang=uk#jobs', site)).toBe('https://profile.example.test/uk/cv/');
  });
});
