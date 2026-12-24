import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { EXTRA_SLUG, extraFiles, realSlugs } from './projects-helpers';
import { runScript } from './cli';

// Criterion 8 of docs/mvp/my-profile/plans/f7-project-pages.md (MP-PROJECT-11): a fourth
// project's two files make the site build its card and its pages; one language alone fails
// `check:i18n`. Both run on a throwaway copy of the site, never on the repository's files.

const REPO = resolve('.');
/** What a build of the site reads; node_modules is linked, not copied. */
const SITE_PARTS = [
  'astro.config.mjs',
  'package.json',
  'tsconfig.json',
  'src',
  'public',
  'scripts',
];
const copies: string[] = [];

afterAll(() => {
  for (const root of copies.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** A copy of the site with the given extra files written into it. */
function siteWith(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'my-profile-site-'));
  copies.push(root);
  for (const part of SITE_PARTS) cpSync(join(REPO, part), join(root, part), { recursive: true });
  symlinkSync(join(REPO, 'node_modules'), join(root, 'node_modules'), 'dir');
  for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text);
  return root;
}

/**
 * Builds a copy into `out/`, printing no PDF (the step that needs Chromium). The copy links the
 * repository's node_modules, so it shares Astro's image cache there with any other build.
 */
function build(root: string): { status: number | null; output: string } {
  const env: NodeJS.ProcessEnv = { ...process.env, CV_PDF_TEMPLATES_ONLY: 'true' };
  delete env['SITE_URL'];
  delete env['DEPLOY'];
  const run = spawnSync(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', join(root, 'out')],
    { cwd: root, env, encoding: 'utf8' },
  );
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

const read = (root: string, path: string): string => readFileSync(join(root, 'out', path), 'utf8');

describe('criterion 8 · MP-PROJECT-11 · adding a project adds its card and its pages', () => {
  it('a fourth project in both languages builds a card on each index and both pages', () => {
    const root = siteWith(extraFiles());
    const run = build(root);
    expect(run.status, run.output).toBe(0);
    for (const prefix of ['', 'uk/']) {
      const index = read(root, `${prefix}projects/index.html`);
      expect(index).toContain(`data-testid="project-card-${EXTRA_SLUG}"`);
      expect(index).toContain(`href="/${prefix}projects/${EXTRA_SLUG}/"`);
      const cards = [...index.matchAll(/data-testid="project-card-([a-z-]+)"/g)].map((m) => m[1]);
      expect(cards).toEqual([...realSlugs(), EXTRA_SLUG]);
      const page = read(root, `${prefix}projects/${EXTRA_SLUG}/index.html`);
      expect(page).toContain(
        '<h1 class="mt-3.5 mb-0 text-project font-semibold">Example Tool</h1>',
      );
    }
    expect(runScript('scripts/check-i18n.ts', root).status).toBe(0);
    expect(existsSync(join(REPO, 'src/content/projects/en', `${EXTRA_SLUG}.json`))).toBe(false);
  }, 240_000);

  it('the project in English only fails check:i18n, naming the missing Ukrainian file', () => {
    const root = siteWith(extraFiles(['en']));
    const run = runScript('scripts/check-i18n.ts', root);
    expect(run.status).toBe(1);
    expect(run.output).toContain(
      `src/content/projects/uk/${EXTRA_SLUG}.json: (the whole entry) is missing`,
    );
    expect(build(root).output).toContain(`projects/uk/${EXTRA_SLUG}.json is missing`);
  }, 240_000);
});
