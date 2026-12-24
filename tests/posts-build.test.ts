import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { folderWith, removeTempFolders } from './cli';

// Criterion 9 of docs/mvp/my-profile/plans/f11-writing.md end to end: a real `astro build` of a
// post that lacks a required field fails, naming the file and the field, before any page is
// written; a deploy build refuses the test posts; a draft is not built. Throwaway folders.

afterAll(removeTempFolders);

interface Build {
  status: number | null;
  output: string;
  outDir: string;
}

/** Builds into a throwaway folder with `env` added; never prints PDFs, never reads a feed. */
function build(env: Record<string, string>): Build {
  const outDir = join(folderWith({}), 'dist');
  // Vitest sets NODE_ENV, DEV, MODE and more, which would make the child build a development
  // one (drafts shown); a real build has none of them, nor a deploy's variables.
  const own = Object.entries(process.env).filter(
    ([name]) =>
      !/^(NODE_ENV|DEV|PROD|MODE|BASE_URL|TEST|FORCE_COLOR|DEPLOY|SITE_URL)$/.test(name) &&
      !name.startsWith('VITEST'),
  );
  const merged: NodeJS.ProcessEnv = {
    ...Object.fromEntries(own),
    FEED_FILE: join(outDir, 'no-feed.json'),
    CV_PDF_TEMPLATES_ONLY: 'true',
    NO_COLOR: '1',
    ...env,
  };
  const run = spawnSync('npx', ['astro', 'build', '--outDir', outDir], {
    env: merged,
    encoding: 'utf8',
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}`, outDir };
}

const POST = (extra: string): string => `---\n${extra}\n---\n\nBody.\n`;

describe('the build reads the posts', () => {
  it('criterion 9 · MP-POST-09 a post without a title fails the build, naming the file and the field', () => {
    const root = folderWith({
      'en/broken.md': POST("lead: 'A lead.'\ndate: 2026-01-01"),
      'en/fine.md': POST("title: 'Fine'\nlead: 'A lead.'\ndate: 2026-01-02"),
    });
    const run = build({ POSTS_DIR: root });
    expect(run.status).not.toBe(0);
    expect(run.output).toContain('broken.md');
    expect(run.output).toMatch(/title/);
    expect(existsSync(join(run.outDir, 'index.html')), 'no page was built').toBe(false);
  }, 240_000);

  it('criterion 9 · MP-POST-09 a file outside <en|uk>/<slug>.md names its place', () => {
    const root = folderWith({
      'en/Bad_Name.md': POST("title: 'Fine'\nlead: 'A lead.'\ndate: 2026-01-02"),
    });
    const run = build({ POSTS_DIR: root });
    expect(run.status).not.toBe(0);
    expect(run.output).toMatch(/expected posts\/<en\|uk>\/<lowercase-dashed>\.md/);
  }, 240_000);
});

describe('the build refuses what is not a post', () => {
  it('criterion 9 · a raw <script> or <iframe> in a post fails the build naming the file, code may show them', () => {
    const bad = folderWith({
      'en/scripted.md': POST("title: 'Bad'\nlead: 'A lead.'\ndate: 2026-01-02").replace(
        'Body.',
        'Body <script>alert(1)</script>',
      ),
    });
    const run = build({ POSTS_DIR: bad });
    expect(run.status).not.toBe(0);
    expect(run.output).toContain('posts/en/scripted.md contains a <script> element');
    const fine = folderWith({
      'en/code.md': POST("title: 'Fine'\nlead: 'A lead.'\ndate: 2026-01-02").replace(
        'Body.',
        'Use `<script>` in code:\n\n```html\n<script src="x.js"></script>\n```',
      ),
    });
    const ok = build({ POSTS_DIR: fine });
    expect(ok.status, ok.output).toBe(0);
    expect(readFileSync(join(ok.outDir, 'writing/code/index.html'), 'utf8')).not.toMatch(
      /<script src="x\.js"/,
    );
  }, 240_000);

  it('criterion 9 · a .mdx file or a folder other than en and uk fails the build naming it', () => {
    const mdx = build({
      POSTS_DIR: folderWith({ 'en/a.mdx': POST("title: 'A'\nlead: 'B'\ndate: 2026-01-02") }),
    });
    expect(mdx.status).not.toBe(0);
    expect(mdx.output).toContain('a.mdx is not a post');
    const folder = build({
      POSTS_DIR: folderWith({ 'de/a.md': POST("title: 'A'\nlead: 'B'\ndate: 2026-01-02") }),
    });
    expect(folder.status).not.toBe(0);
    expect(folder.output).toContain('is not a language folder');
  }, 240_000);
});

describe('the build and the test posts', () => {
  it('a deploy build refuses the test posts, so none can be published', () => {
    const run = build({
      POSTS_DIR: 'tests/fixtures/posts',
      DEPLOY: 'true',
      SITE_URL: 'https://example.pages.dev',
    });
    expect(run.status).not.toBe(0);
    expect(run.output).toContain('holds test posts: a deploy build never reads them');
    expect(existsSync(join(run.outDir, 'index.html'))).toBe(false);
  }, 240_000);

  it('criterion 9 · a draft is not built, and a post that is not a draft is', () => {
    const root = folderWith({
      'en/draft.md': POST("title: 'A draft'\nlead: 'A lead.'\ndate: 2026-01-01\ndraft: true"),
      'en/live.md': POST("title: 'Live'\nlead: 'A lead.'\ndate: 2026-01-02"),
    });
    const run = build({ POSTS_DIR: root });
    expect(run.status, run.output).toBe(0);
    expect(existsSync(join(run.outDir, 'writing/live/index.html'))).toBe(true);
    expect(existsSync(join(run.outDir, 'writing/draft'))).toBe(false);
    expect(readFileSync(join(run.outDir, 'rss.xml'), 'utf8')).not.toContain('A draft');
    expect(readFileSync(join(run.outDir, 'writing/index.html'), 'utf8')).not.toContain('A draft');
    // Only English posts: the Ukrainian index lists the post with its note, and has no page of it,
    // no feed, no feed link and no `rss` (a language with no post of its own has none).
    expect(existsSync(join(run.outDir, 'uk/writing/live'))).toBe(false);
    expect(existsSync(join(run.outDir, 'uk/rss.xml'))).toBe(false);
    const ukIndex = readFileSync(join(run.outDir, 'uk/writing/index.html'), 'utf8');
    expect(ukIndex).not.toContain('rss');
    expect(readFileSync(join(run.outDir, 'writing/index.html'), 'utf8')).toContain(
      'href="/rss.xml"',
    );
    expect(readFileSync(join(run.outDir, 'uk/writing/index.html'), 'utf8')).toContain(
      'лише англійською',
    );
  }, 240_000);

  it('criterion 1 · MP-HOME-16 with no post nothing exists and the build prints no warning', () => {
    const run = build({ POSTS_DIR: folderWith({ 'en/.keep': '' }) });
    expect(run.status, run.output).toBe(0);
    expect(run.output).not.toMatch(/warn/i);
    for (const file of ['writing', 'rss.xml', 'uk/writing', 'uk/rss.xml']) {
      expect(existsSync(join(run.outDir, file)), file).toBe(false);
    }
    expect(readFileSync(join(run.outDir, 'index.html'), 'utf8')).not.toContain('writing');
  }, 240_000);
});
