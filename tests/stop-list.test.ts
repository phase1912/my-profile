import { describe, expect, it } from 'vitest';
import {
  findMatches,
  loadStopList,
  MISSING_MESSAGE,
  parseStopList,
  StopListMissing,
} from '../scripts/lib/stop-list';
import { decodeEntities, decodeJsonEscapes, textViews } from '../scripts/lib/text-views';
import { LIST } from './cli';

// Criteria 3 and 4 of docs/mvp/my-profile/plans/f2-ci-deploy.md. The words below are test
// words made up for these tests, not the owner's list.

const where = (text: string | string[], file = 'f.html'): string[] =>
  findMatches(text, file, parseStopList(LIST)).map((m) => `#${m.entry} ${m.file}:${m.line}`);

const html = (markup: string): string[] => where(textViews('p.html', markup) ?? []);

describe('stop-list matching', () => {
  it('numbers entries by their line in the list and skips blanks and comments', () => {
    expect(parseStopList(LIST).map((entry) => entry.number)).toEqual([2, 4, 5, 6, 7, 8]);
  });

  it('ignores case and finds a long entry inside a longer word', () => {
    expect(where('ok\nAt ZEBRACORPORATION we')).toEqual(['#2 f.html:2']);
  });

  it('matches a short entry only as a whole word, in any script', () => {
    expect(where('quxx and squx')).toEqual([]);
    expect(where('a qux.', 'g.txt')).toEqual(['#4 g.txt:1']);
    expect(where('котик')).toEqual([]);
    expect(where('мій кіт')).toEqual(['#6 f.html:1']);
  });

  it('treats any whitespace inside an entry as a gap, across lines too', () => {
    expect(where('a Blue\n   heron')).toEqual(['#5 f.html:1']);
  });

  it('reads a leading \\# as a literal # and folds typographic apostrophes', () => {
    expect(where('tag #hashtag')).toEqual(['#7 f.html:1']);
    expect(where("Mr O'Brien")).toEqual(['#8 f.html:1']);
  });
});

describe('how files are read', () => {
  it('decodes character references and JSON escapes', () => {
    expect(decodeEntities('Zebra&#99;orp &amp; &#x51;ux')).toBe('Zebracorp & Qux');
    expect(decodeJsonEscapes('"Zebra\\u0063orp"')).toBe('"Zebracorp"');
    expect(where(textViews('a.json', '{"a":"Zebra\\u0063orp"}') ?? [])).toEqual(['#2 f.html:1']);
    expect(textViews('cv.pdf', '%PDF')).toBeNull();
  });

  it('finds an entry split by tags or soft breaks (reviewer cases)', () => {
    expect(html('<p>Blue <em>Heron</em></p>')).toEqual(['#5 f.html:1']);
    expect(html('<a href="/x">Blue</a> Heron')).toEqual(['#5 f.html:1']);
    expect(html('Blue<br>Heron')).toEqual(['#5 f.html:1']);
    expect(html('Zebra<wbr>corp')).toEqual(['#2 f.html:1']);
    expect(html('Zebra&shy;corp')).toEqual(['#2 f.html:1']);
    expect(html('Zebra<span>corp</span>')).toEqual(['#2 f.html:1']);
    expect(html('Zebra\u200Bcorp and Zebra\u00ADcorp')).toEqual(['#2 f.html:1']);
  });

  it('finds an entry split by Markdown emphasis or inline HTML in .md, .mdx and .astro', () => {
    const md = (path: string, text: string): string[] => where(textViews(path, text) ?? []);
    expect(md('a.md', 'Blue *Heron*')).toEqual(['#5 f.html:1']);
    expect(md('a.md', '**Zebra**corp')).toEqual(['#2 f.html:1']);
    expect(md('a.mdx', 'Zebra<b>corp</b>')).toEqual(['#2 f.html:1']);
    expect(md('a.md', '`Zebra`~~corp~~')).toEqual(['#2 f.html:1']);
    expect(md('A.astro', '<p>Blue <em>Heron</em></p>')).toEqual(['#5 f.html:1']);
    expect(md('a.txt', 'Blue *Heron*')).toEqual([]);
  });

  it('keeps line numbers when a tag spans lines', () => {
    expect(html('<p\n class="a">ok</p>\n<b>Zebra</b>corp')).toEqual(['#2 f.html:3']);
  });
});

describe('where the list comes from', () => {
  const local = (text: string | null) => () => text;
  const base = { localPath: 'private/stop-words.txt' };
  const encoded = Buffer.from(LIST).toString('base64');

  it('fails in CI without STOP_WORDS_B64, even when a local file exists', () => {
    const load = () => loadStopList({ ...base, encoded: ' ', ci: true, readLocal: local(LIST) });
    expect(load).toThrow(StopListMissing);
    expect(load).toThrow(MISSING_MESSAGE);
  });

  it('reads the local file outside CI and fails with the same words without it', () => {
    const entries = loadStopList({
      ...base,
      encoded: undefined,
      ci: false,
      readLocal: local(LIST),
    });
    expect(entries).toHaveLength(6);
    const load = () =>
      loadStopList({ ...base, encoded: undefined, ci: false, readLocal: local(null) });
    expect(load).toThrow(`${MISSING_MESSAGE}: put one entry per line in private/stop-words.txt`);
  });

  it('decodes STOP_WORDS_B64 and refuses a value that is not base64', () => {
    const entries = loadStopList({ ...base, encoded, ci: true, readLocal: local(null) });
    expect(entries.map((e) => e.number)).toEqual([2, 4, 5, 6, 7, 8]);
    const plain = () =>
      loadStopList({ ...base, encoded: 'one\ntwo words', ci: true, readLocal: local(null) });
    expect(plain).toThrow('STOP_WORDS_B64 is not a base64 line');
  });
});
