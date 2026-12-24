import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { sidecarDir, sidecarText } from '../scripts/lib/pdf-sidecar';
import { readPdfLinks } from '../scripts/lib/pdf-text';
import { getCv } from '../src/lib/cv';
import { pdfContacts } from '../src/lib/cv-pdf';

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

afterAll(() => {
  rmSync(outDir, { recursive: true, force: true });
  rmSync(sidecarDir(outDir), { recursive: true, force: true });
});

describe('deploy build', () => {
  it('fails without SITE_URL', () => {
    const run = build({ DEPLOY: 'true' });
    expect(run.status).not.toBe(0);
    expect(run.output).toContain('SITE_URL is required when DEPLOY=true');
  }, 60_000);

  it('writes absolute canonical and hreflang links with SITE_URL, and the hashed CSP', async () => {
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
    // f5 (MP-PDF-02, -04): the PDFs name the deployed address and the templates are gone.
    for (const locale of ['en', 'uk'] as const) {
      const text = sidecarText(outDir, `cv/cv-bohdan-razhyk-${locale}.pdf`);
      expect(text).toContain('github.com/phase1912 · example.pages.dev');
      // Criterion 2's link check on a build with SITE_URL, as every deploying CI run makes it:
      // the links the PDF opens are the contacts' addresses, the site's as Chromium writes it.
      const pdf = readFileSync(join(outDir, `cv/cv-bohdan-razhyk-${locale}.pdf`));
      const links = (await readPdfLinks(pdf)).map((link) => link.url);
      expect(links.at(-1)).toBe('https://example.pages.dev/');
      expect(links).toEqual(
        pdfContacts(getCv(locale), 'https://example.pages.dev').map((contact) => contact.href),
      );
    }
    expect(existsSync(join(outDir, '_print'))).toBe(false);
  }, 120_000);
});
