import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFiles } from './files.ts';

/** The placeholders `public/_headers` carries in its Content-Security-Policy. */
export const PLACEHOLDERS = {
  scripts: '{{inline-script-hashes}}',
  styles: '{{inline-style-hashes}}',
} as const;

/** The CSP hashes of a page's inline `<script>` and `<style>` elements. */
export interface InlineHashes {
  scripts: Set<string>;
  styles: Set<string>;
}

const hashOf = (body: string): string =>
  `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;

/**
 * Collects the hashes of every inline script and style in one page into `into`. A `style`
 * attribute or an `on…` handler attribute would be blocked by the policy, so it fails the
 * build here instead of failing silently in a visitor's browser.
 */
export function collectInlineHashes(html: string, file: string, into: InlineHashes): void {
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\ssrc\s*=/i.test(match[1] ?? '')) into.scripts.add(hashOf(match[2] ?? ''));
  }
  for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    into.styles.add(hashOf(match[1] ?? ''));
  }
  const blocked = /<[a-z][^>]*\s(style|on[a-z]+)\s*=/i.exec(html);
  if (blocked) {
    throw new Error(`${file}: a "${blocked[1] ?? ''}" attribute would be blocked by the CSP`);
  }
}

/** Cloudflare Pages drops any `_headers` line this long, with only a warning in the deploy log. */
export const MAX_LINE = 2000;

/**
 * Puts the collected hashes into the headers file's placeholders; both must be present.
 * Throws when a filled line reaches Cloudflare's limit, which would ship the site with no
 * CSP at all.
 */
export function fillHeaders(template: string, hashes: InlineHashes): string {
  for (const placeholder of Object.values(PLACEHOLDERS)) {
    if (!template.includes(placeholder)) throw new Error(`_headers lacks ${placeholder}`);
  }
  const list = (set: Set<string>): string => [...set].sort().join(' ');
  const filled = template
    .replaceAll(PLACEHOLDERS.scripts, list(hashes.scripts))
    .replaceAll(PLACEHOLDERS.styles, list(hashes.styles));
  const long = filled.split('\n').findIndex((line) => line.length >= MAX_LINE);
  if (long !== -1) {
    throw new Error(
      `_headers line ${long + 1} reaches ${MAX_LINE} characters; Cloudflare drops it`,
    );
  }
  return filled;
}

/**
 * Writes the built site's `_headers`: the template from `public/_headers` with the hashes of
 * every inline script and style the pages carry (the theme's head script, the shell script
 * Astro inlines, the critical style), so the CSP allows exactly those and nothing else.
 */
export function writeHeaders(outDir: string): void {
  const hashes: InlineHashes = { scripts: new Set(), styles: new Set() };
  for (const file of listFiles(outDir, outDir).filter((path) => path.endsWith('.html'))) {
    collectInlineHashes(readFileSync(join(outDir, file), 'utf8'), file, hashes);
  }
  const target = join(outDir, '_headers');
  writeFileSync(target, fillHeaders(readFileSync(target, 'utf8'), hashes));
}

/** The Astro integration that runs `writeHeaders` once the build has written `dist/`. */
export function securityHeaders(): {
  name: string;
  hooks: { 'astro:build:done': (options: { dir: URL }) => void };
} {
  return {
    name: 'security-headers',
    hooks: { 'astro:build:done': ({ dir }) => writeHeaders(fileURLToPath(dir)) },
  };
}
