import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// Criterion 5 of docs/mvp/my-profile/plans/f2-ci-deploy.md, end to end: a real `astro build`
// as the deploy job runs it, into a throwaway folder so dist/ is left alone.

const outDir = mkdtempSync(join(tmpdir(), 'my-profile-deploy-'));

function build(env: Record<string, string>): { status: number | null; output: string } {
  const clean = { ...process.env };
  delete clean['SITE_URL'];
  delete clean['DEPLOY'];
  const run = spawnSync('npx', ['astro', 'build', '--outDir', outDir], {
    env: { ...clean, ...env },
    encoding: 'utf8',
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

afterAll(() => rmSync(outDir, { recursive: true, force: true }));

describe('deploy build', () => {
  it('fails without SITE_URL', () => {
    const run = build({ DEPLOY: 'true' });
    expect(run.status).not.toBe(0);
    expect(run.output).toContain('SITE_URL is required when DEPLOY=true');
  }, 60_000);

  it('writes absolute canonical and hreflang links with SITE_URL, and the hashed CSP', () => {
    const run = build({ DEPLOY: 'true', SITE_URL: 'https://example.pages.dev' });
    expect(run.status, run.output).toBe(0);
    const home = readFileSync(join(outDir, 'uk/index.html'), 'utf8');
    expect(home).toContain('<link rel="canonical" href="https://example.pages.dev/uk/">');
    for (const [lang, path] of [
      ['en', '/'],
      ['uk', '/uk/'],
      ['x-default', '/'],
    ]) {
      expect(home).toContain(
        `<link rel="alternate" hreflang="${lang}" href="https://example.pages.dev${path}">`,
      );
    }
    expect(readFileSync(join(outDir, '_headers'), 'utf8')).toMatch(/script-src 'self' 'sha256-/);
  }, 120_000);
});
