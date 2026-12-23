import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { headersFor, parseHeaders } from '../scripts/lib/pages-headers';
import {
  collectInlineHashes,
  fillHeaders,
  MAX_LINE,
  PLACEHOLDERS,
  type InlineHashes,
} from '../scripts/lib/security-headers';

const sha = (text: string): string =>
  `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const empty = (): InlineHashes => ({ scripts: new Set(), styles: new Set() });

describe('inline hashes for the CSP', () => {
  it('hashes inline scripts and styles but not scripts loaded by address', () => {
    const hashes = empty();
    const html =
      '<style>a{}</style><script>boot()</script><script type="module">x()</script><script src="/a.js"></script>';
    collectInlineHashes(html, 'index.html', hashes);
    expect([...hashes.scripts]).toEqual([sha('boot()'), sha('x()')]);
    expect([...hashes.styles]).toEqual([sha('a{}')]);
  });

  it('fails the build on a style or handler attribute the policy would block', () => {
    expect(() => collectInlineHashes('<p style="color:red">', 'a.html', empty())).toThrow(
      'a.html: a "style" attribute',
    );
    expect(() => collectInlineHashes('<a onclick="x()">', 'b.html', empty())).toThrow('onclick');
  });

  it('fills both placeholders and refuses a template without them', () => {
    const hashes = empty();
    hashes.scripts.add("'sha256-b'").add("'sha256-a'");
    const template = `script-src 'self' ${PLACEHOLDERS.scripts}; style-src 'self' ${PLACEHOLDERS.styles}`;
    expect(fillHeaders(template, hashes)).toBe(
      "script-src 'self' 'sha256-a' 'sha256-b'; style-src 'self' ",
    );
    expect(() => fillHeaders("script-src 'self'", hashes)).toThrow('_headers lacks');
  });

  it('refuses a filled line Cloudflare would drop (2,000 characters or more)', () => {
    const hashes = empty();
    for (let i = 0; hashes.scripts.size < 40; i += 1) hashes.scripts.add(sha(`script ${i}`));
    const template = `/*\n  Content-Security-Policy: script-src 'self' ${PLACEHOLDERS.scripts}; style-src ${PLACEHOLDERS.styles}`;
    expect(() => fillHeaders(template, hashes)).toThrow(`_headers line 2 reaches ${MAX_LINE}`);
  });
});

describe('_headers rules', () => {
  it('tells paths from headers by the path rule and drops over-long lines', () => {
    const long = `  X-Long: ${'a'.repeat(2000)}`;
    const parsed = parseHeaders(
      `/a\n  X-Url: https://x.test\n${long}\nhttps://host.test/b\n  X-B: 1`,
    );
    expect(parsed).toEqual([
      { pattern: '/a', headers: [['X-Url', 'https://x.test']] },
      { pattern: 'https://host.test/b', headers: [['X-B', '1']] },
    ]);
  });

  const rules = parseHeaders(
    '# comment\n/*\n  X-One: 1\n  X-Two: a\n/_astro/*\n  Cache-Control: immutable\n  X-Two: b\n',
  );

  it('applies every matching rule, joining a repeated header', () => {
    expect(headersFor(rules, '/uk/')).toEqual({ 'x-one': '1', 'x-two': 'a' });
    expect(headersFor(rules, '/_astro/a.css')).toEqual({
      'x-one': '1',
      'x-two': 'a, b',
      'cache-control': 'immutable',
    });
  });
});
