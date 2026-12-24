import { describe, expect, it } from 'vitest';
import {
  dayOf,
  nextPost,
  newestFirst,
  ownPosts,
  postPath,
  rowsFor,
  rssPath,
  twinPath,
  writingPath,
  type PostMeta,
} from '../src/lib/post-list';
import { rssFeed, xmlEscape } from '../src/lib/rss';

// Criteria 2, 6, 8 and 10 of docs/mvp/my-profile/plans/f11-writing.md on the lists' rules: the
// order, the one-language rows, the twin and the next post, and the RSS document.

const post = (locale: 'en' | 'uk', slug: string, date: string): PostMeta => ({
  locale,
  slug,
  title: `${slug} ${locale}`,
  lead: 'lead',
  date: new Date(date),
  tags: [],
  minutes: 1,
});
const posts = [
  post('en', 'second', '2026-01-05'),
  post('uk', 'second', '2026-01-05'),
  post('en', 'first', '2026-01-12'),
  post('uk', 'first', '2026-01-12'),
  post('en', 'english-only', '2026-01-20'),
  post('uk', 'ukrainian-only', '2026-01-15'),
];
const slugs = (list: readonly { slug: string }[]): string[] => list.map((p) => p.slug);

describe('addresses', () => {
  it('puts a post at its own language’s writing address', () => {
    expect(writingPath('en')).toBe('/writing/');
    expect(writingPath('uk')).toBe('/uk/writing/');
    expect(postPath(post('en', 'first', '2026-01-12'))).toBe('/writing/first/');
    expect(postPath(post('uk', 'first', '2026-01-12'))).toBe('/uk/writing/first/');
    expect(rssPath('en')).toBe('/rss.xml');
    expect(rssPath('uk')).toBe('/uk/rss.xml');
  });
});

describe('MP-WRITING-01 the order', () => {
  it('is newest first, and by slug on the same day', () => {
    const tie = [post('en', 'b', '2026-01-01'), post('en', 'a', '2026-01-01'), ...posts];
    expect(slugs(newestFirst(tie.filter((p) => p.locale === 'en')))).toEqual([
      'english-only',
      'first',
      'second',
      'a',
      'b',
    ]);
  });

  it('formats the day as YYYY-MM-DD', () => {
    expect(dayOf(post('en', 'x', '2026-01-05'))).toBe('2026-01-05');
  });
});

describe('MP-POST-10 one-language posts', () => {
  it('lists the other language’s one-language posts, marked, and no twin twice', () => {
    expect(rowsFor(posts, 'uk').map((row) => [row.post.slug, row.post.locale, row.only])).toEqual([
      ['english-only', 'en', 'en'],
      ['ukrainian-only', 'uk', null],
      ['first', 'uk', null],
      ['second', 'uk', null],
    ]);
    expect(rowsFor(posts, 'en').map((row) => [row.post.slug, row.post.locale, row.only])).toEqual([
      ['english-only', 'en', null],
      ['ukrainian-only', 'uk', 'uk'],
      ['first', 'en', null],
      ['second', 'en', null],
    ]);
  });

  it('finds a post’s twin, and none for a one-language post', () => {
    expect(twinPath(posts, post('en', 'first', ''))).toBe('/uk/writing/first/');
    expect(twinPath(posts, post('uk', 'first', ''))).toBe('/writing/first/');
    expect(twinPath(posts, post('en', 'english-only', ''))).toBeNull();
  });
});

describe('MP-POST-05 the next post', () => {
  it('is the next older post of the same language; the last has none', () => {
    const english = ownPosts(posts, 'en');
    expect(slugs(english)).toEqual(['english-only', 'first', 'second']);
    expect(nextPost(posts, english[0] as PostMeta)?.slug).toBe('first');
    expect(nextPost(posts, english[1] as PostMeta)?.slug).toBe('second');
    expect(nextPost(posts, english[2] as PostMeta)).toBeNull();
    const ukrainian = ownPosts(posts, 'uk');
    expect(slugs(ukrainian)).toEqual(['ukrainian-only', 'first', 'second']);
    expect(nextPost(posts, ukrainian[0] as PostMeta)?.slug).toBe('first');
  });
});

describe('MP-POST-08 RSS 2.0', () => {
  it('escapes markup characters and drops what XML forbids', () => {
    expect(xmlEscape(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; &apos;Jerry&apos;&lt;/a&gt;',
    );
    expect(xmlEscape('a\u0000b\u0008c\u000Bd\ufffee')).toBe('abcde');
    expect(xmlEscape('Привіт, світе')).toBe('Привіт, світе');
  });

  it('writes one escaped item per post in the given order, with an absolute address', () => {
    const xml = rssFeed({
      title: 'Writing & <notes>',
      description: 'd',
      link: 'https://example.com/writing/',
      self: 'https://example.com/rss.xml',
      language: 'en',
      items: [
        {
          title: 'Newer & <better>',
          link: 'https://example.com/writing/newer/',
          date: new Date('2026-01-12T00:00:00Z'),
          lead: 'A "lead" & more',
        },
        {
          title: 'Older',
          link: 'https://example.com/writing/older/',
          date: new Date('2026-01-05T00:00:00Z'),
          lead: 'lead',
        },
      ],
    });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')).toBe(true);
    expect(xml).toContain('<title>Writing &amp; &lt;notes&gt;</title>');
    expect(xml).toContain('<title>Newer &amp; &lt;better&gt;</title>');
    expect(xml).toContain('<description>A &quot;lead&quot; &amp; more</description>');
    expect(xml).toContain('<pubDate>Mon, 12 Jan 2026 00:00:00 GMT</pubDate>');
    expect(xml).toContain('<lastBuildDate>Mon, 12 Jan 2026 00:00:00 GMT</lastBuildDate>');
    expect(xml.indexOf('Newer')).toBeLessThan(xml.indexOf('Older'));
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml).not.toMatch(
      /<(?!\/?(rss|channel|title|link|description|language|atom:link|lastBuildDate|item|guid|pubDate)\b|\?xml)/,
    );
  });

  it('writes a valid empty channel for no items', () => {
    const xml = rssFeed({
      title: 't',
      description: 'd',
      link: 'l',
      self: 's',
      language: 'uk',
      items: [],
    });
    expect(xml).not.toContain('<item>');
    expect(xml).not.toContain('lastBuildDate');
    expect(xml).toContain('<language>uk</language>');
  });
});
