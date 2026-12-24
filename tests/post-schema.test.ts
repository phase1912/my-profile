import { describe, expect, it } from 'vitest';
import { issuesOf } from '../src/lib/issues';
import { DEFAULT_POSTS_DIR, postsDir, testPostsProblem } from '../src/lib/post-source';
import { isoDay, postSchema, rawHtmlProblem, readMinutes, wordCount } from '../src/lib/post-schema';

// Criteria 4 (read time), 9 (a post lacks a field) and the build guard of
// docs/mvp/my-profile/plans/f11-writing.md, on the plain modules the collection shares.

const valid = { title: 'A title', lead: 'A lead.', date: '2026-01-12' };
const problems = (data: unknown): string => {
  const result = postSchema.safeParse(data);
  return result.success ? '' : issuesOf(result.error);
};
const words = (count: number): string => Array.from({ length: count }, () => 'word').join(' ');

describe('MP-POST-09 the front matter schema', () => {
  it('accepts the three required fields and defaults the tags and the draft mark', () => {
    const post = postSchema.parse(valid);
    expect(post.tags).toEqual([]);
    expect(post.draft).toBe(false);
    expect(isoDay(post.date)).toBe('2026-01-12');
  });

  it('accepts a date YAML already parsed, and the tags a post may carry', () => {
    const post = postSchema.parse({
      ...valid,
      date: new Date('2026-12-22T00:00:00Z'),
      tags: ['.net', 'c#', 'architecture'],
      draft: true,
    });
    expect(isoDay(post.date)).toBe('2026-12-22');
    expect(post.draft).toBe(true);
  });

  it.each(['title', 'lead', 'date'])('names %s when it is missing', (field) => {
    const data = Object.fromEntries(Object.entries(valid).filter(([name]) => name !== field));
    expect(problems(data)).toContain(`${field}:`);
  });

  it('names a blank title, a date that does not exist and a typo in a field name', () => {
    expect(problems({ ...valid, title: '   ' })).toContain('title:');
    expect(problems({ ...valid, date: '2026-02-30' })).toContain('date:');
    expect(problems({ ...valid, tittle: 'x' })).toMatch(/Unrecognized key|tittle/);
  });

  it('refuses an untidy tag and more than six tags', () => {
    expect(problems({ ...valid, tags: ['Architecture'] })).toContain('tags.0:');
    expect(problems({ ...valid, tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })).toContain('tags:');
  });
});

describe('MP-POST-02 the read time', () => {
  it('is the words divided by 200, rounded up, at least a minute', () => {
    expect(readMinutes('')).toBe(1);
    expect(readMinutes(words(1))).toBe(1);
    expect(readMinutes(words(200))).toBe(1);
    expect(readMinutes(words(201))).toBe(2);
    expect(readMinutes(words(1000))).toBe(5);
    expect(readMinutes(words(1001))).toBe(6);
  });

  it('counts words, not markdown marks, fences or link addresses', () => {
    const markdown =
      '## A heading\n\n> a quote\n\n- an item\n\n```cs\nvar x = 1;\n```\n\n[a link](https://example.com/very/long/address) **bold**';
    // heading 2, quote 2, item 2, code 3 (`var x = 1;`), link 2, bold 1.
    expect(wordCount(markdown)).toBe(12);
  });

  it('counts Ukrainian words', () => {
    expect(wordCount('Це тестовий допис — без латиниці.')).toBe(5);
  });
});

describe('where the posts are read from', () => {
  it('is the repository folder unless POSTS_DIR names another', () => {
    expect(postsDir({})).toBe(DEFAULT_POSTS_DIR);
    expect(postsDir({ POSTS_DIR: ' tests/fixtures/posts ' })).toBe('tests/fixtures/posts');
    expect(postsDir({ POSTS_DIR: '  ' })).toBe(DEFAULT_POSTS_DIR);
  });

  it('refuses test posts in a deploy build, by DEPLOY or by SITE_URL, and only there', () => {
    const tests = { POSTS_DIR: 'tests/fixtures/posts' };
    expect(testPostsProblem({ ...tests, DEPLOY: 'true' }, '/repo')).toContain('holds test posts');
    expect(testPostsProblem({ ...tests, SITE_URL: 'https://example.com' }, '/repo')).toContain(
      'POSTS_DIR=tests/fixtures/posts',
    );
    expect(testPostsProblem({ ...tests, POSTS_DIR: './tests' }, '/repo')).toBeNull();
    expect(
      testPostsProblem({ ...tests, POSTS_DIR: './tests', DEPLOY: 'true' }, '/repo'),
    ).not.toBeNull();
    expect(testPostsProblem(tests, '/repo')).toBeNull();
    expect(testPostsProblem({ DEPLOY: 'true' }, '/repo')).toBeNull();
    expect(testPostsProblem({ POSTS_DIR: 'drafts', DEPLOY: 'true' }, '/repo')).toBeNull();
    expect(testPostsProblem({ POSTS_DIR: 'mytests', DEPLOY: 'true' }, '/repo')).toBeNull();
  });
});

describe('raw HTML in a post', () => {
  it.each([
    ['<script>alert(1)</script>', 'script'],
    ['Text <SCRIPT src="x.js"></SCRIPT>', 'script'],
    ['<iframe src="https://example.com"></iframe>', 'iframe'],
    ['< script>x</ script>', 'script'],
  ])('refuses %s', (markdown, element) => {
    expect(rawHtmlProblem(markdown)).toContain(`<${element}>`);
  });

  it('lets a post show the tags in code, and other raw HTML pass', () => {
    expect(rawHtmlProblem('Use `<script>` carefully.')).toBeNull();
    expect(rawHtmlProblem('```html\n<script src="x.js"></script>\n```\n')).toBeNull();
    expect(rawHtmlProblem('~~~\n<iframe></iframe>\n~~~')).toBeNull();
    expect(
      rawHtmlProblem('Press <kbd>Ctrl</kbd><br>and <details><summary>x</summary></details>'),
    ).toBeNull();
    expect(rawHtmlProblem('```\ncode\n```\n<script>bad()</script>')).toContain('<script>');
  });
});
