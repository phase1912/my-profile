import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { BEACON_TAG, startStaticSite } from '../e2e/static-server';
import { folderWith, removeTempFolders } from './cli';

afterAll(removeTempFolders);

// The smoke test the deploy job runs (criteria 1, 8, 9 and 10), tried against a local copy of
// a site served the way Cloudflare Pages serves it.

const HEADERS = readFileSync('public/_headers', 'utf8')
  .replace('{{inline-script-hashes}}', "'sha256-test'")
  .replace('{{inline-style-hashes}}', '');

const EMAIL = '<a href="mailto:hello@gaurastudio.com">hello@gaurastudio.com</a>';
const SITE: Record<string, string> = {
  'index.html': `<h1>Bohdan Razhyk</h1>${EMAIL}`,
  'uk/index.html': `<h1>Богдан Ражик</h1>${EMAIL}`,
  'cv/index.html': '<section data-testid="cv-header"></section>',
  'uk/cv/index.html': '<section data-testid="cv-header"></section>',
  'projects/index.html': '<section data-testid="projects-list"></section>',
  'uk/projects/index.html': '<section data-testid="projects-list"></section>',
  'projects/accounts/index.html': '<section data-testid="project-overview"></section>',
  'legal/index.html': '<div data-testid="legal-apps"></div>',
  'uk/legal/index.html': '<div data-testid="legal-apps"></div>',
  'cv/cv-bohdan-razhyk-en.pdf': '%PDF-1.4 en',
  'cv/cv-bohdan-razhyk-uk.pdf': '%PDF-1.4 uk',
  '404.html': '<p data-testid="not-found-en"></p><p data-testid="not-found-uk"></p>',
  _headers: HEADERS,
};

/** Serves `files` locally and runs the smoke script against it, asynchronously. */
async function smoke(
  files: Record<string, string>,
  options: { inject?: string; args?: string[]; env?: Record<string, string> } = {},
): Promise<{ status: number | null; output: string }> {
  const site = await startStaticSite(folderWith(files), options.inject ?? '');
  try {
    return await new Promise((done) => {
      const env = { ...process.env, ...options.env };
      if (!options.env?.['ANALYTICS_ON']) delete env['ANALYTICS_ON'];
      const child = spawn(
        process.execPath,
        ['scripts/smoke.mjs', site.url, ...(options.args ?? [])],
        { env },
      );
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
      child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
      child.on('close', (status) => done({ status, output }));
    });
  } finally {
    await site.close();
  }
}

describe('smoke test', () => {
  it('passes a site with both homes, both CV pages and PDFs, the projects, the legal pages, the e-mail, the 404 page and the headers', async () => {
    const run = await smoke(SITE);
    expect(run.output).toContain('smoke passed');
    expect(run.output).toContain('/: analytics beacon absent');
    expect(run.status).toBe(0);
  });

  it('fails a site without the headers or the 404 page', async () => {
    const without404 = Object.fromEntries(Object.entries(SITE).filter(([p]) => p !== '404.html'));
    const run = await smoke({ ...without404, _headers: '' });
    expect(run.status).toBe(1);
    expect(run.output).toContain('/: content-security-policy missing or wrong');
    expect(run.output).toContain('/no-such-page/: status 200, expected 404');
  });

  it('fails when the e-mail was rewritten by an obfuscation script', async () => {
    const hidden = '<a href="/cdn-cgi/l/email-protection#abc">[email&#160;protected]</a>';
    const run = await smoke({ ...SITE, 'index.html': `<h1>Bohdan Razhyk</h1>${hidden}` });
    expect(run.status).toBe(1);
    expect(run.output).toContain('/: the footer e-mail is not a plain mailto link');
  });

  it('with analytics on, fails without the beacon and passes with it', async () => {
    const missing = await smoke(SITE, { env: { ANALYTICS_ON: 'true' } });
    expect(missing.status).toBe(1);
    expect(missing.output).toContain('/: the analytics beacon is missing');
    const flagged = await smoke(SITE, { args: ['--analytics'] });
    expect(flagged.output).toContain('/uk/: the analytics beacon is missing');
    const present = await smoke(SITE, { inject: BEACON_TAG, args: ['--analytics'] });
    expect(present.output).toContain('smoke passed');
    expect(present.status).toBe(0);
  });

  it('fails a deployment that lost the projects pages (MP-PROJECTS-01)', async () => {
    const withoutProjects = Object.fromEntries(
      Object.entries(SITE).filter(([path]) => !path.startsWith('projects/')),
    );
    const run = await smoke(withoutProjects);
    expect(run.status).toBe(1);
    expect(run.output).toContain('/projects/: status 404, expected 200');
    expect(run.output).toContain('/projects/accounts/: status 404, expected 200');
  });

  it('fails a deployment that lost the legal pages (MP-LEGAL-01)', async () => {
    const withoutLegal = Object.fromEntries(
      Object.entries(SITE).filter(([path]) => !path.includes('legal/')),
    );
    const run = await smoke(withoutLegal);
    expect(run.status).toBe(1);
    expect(run.output).toContain('/legal/: status 404, expected 200');
    expect(run.output).toContain('/uk/legal/: status 404, expected 200');
  });

  it('fails a deployment without the CV PDFs (MP-PDF-04)', async () => {
    const withoutPdf = Object.fromEntries(
      Object.entries(SITE).filter(([path]) => !path.endsWith('-uk.pdf')),
    );
    const run = await smoke(withoutPdf);
    expect(run.status).toBe(1);
    expect(run.output).toContain('/cv/cv-bohdan-razhyk-uk.pdf: status 404, expected 200');
  });
});

describe('smoke test, the tasks board', () => {
  it('expects the tasks board exactly when the home links to it (MP-TASKS-09, f10)', async () => {
    const link = '<a href="/now/">now/</a>';
    const board = { 'now/index.html': '<div data-testid="board"></div>' };
    const ukBoard = { 'uk/now/index.html': '<div data-testid="board"></div>' };
    const withBoard = await smoke({
      ...SITE,
      'index.html': `<h1>Bohdan Razhyk</h1>${EMAIL}${link}`,
      ...board,
      ...ukBoard,
    });
    expect(withBoard.output).toContain('smoke passed');
    expect(withBoard.output).toContain('19 pages');
    const lost = await smoke({ ...SITE, 'index.html': `<h1>Bohdan Razhyk</h1>${EMAIL}${link}` });
    expect(lost.status).toBe(1);
    expect(lost.output).toContain('/now/: status 404, expected 200');
    const leaked = await smoke({ ...SITE, ...board });
    expect(leaked.status).toBe(1);
    expect(leaked.output).toContain('/now/: status 200, expected 404');
  });

  it('reports a home page that cannot be fetched as a failure line, not a crash', async () => {
    const site = await startStaticSite(folderWith(SITE));
    await site.close();
    const run = await new Promise<{ status: number | null; output: string }>((done) => {
      const child = spawn(process.execPath, ['scripts/smoke.mjs', site.url], {
        env: { ...process.env, SMOKE_RETRY_MS: '1' },
      });
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
      child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
      child.on('close', (status) => done({ status, output }));
    });
    expect(run.status).toBe(1);
    expect(run.output).toMatch(/^\/: the request failed/m);
    expect(run.output).toContain('smoke failed');
    expect(run.output).not.toContain('at async');
  });
});

describe('smoke test, the writing section', () => {
  it('expects the writing section exactly when the home links to it (MP-HOME-16, f11)', async () => {
    const link = '<a href="/writing/">writing/</a>';
    const home = `<h1>Bohdan Razhyk</h1>${EMAIL}${link}`;
    const written = {
      'writing/index.html': '<ul data-testid="writing-list"></ul>',
      'uk/writing/index.html': '<ul data-testid="writing-list"></ul><a href="/uk/rss.xml">rss</a>',
      'rss.xml': '<rss version="2.0"></rss>',
      'uk/rss.xml': '<rss version="2.0"></rss>',
    };
    const withWriting = await smoke({ ...SITE, 'index.html': home, ...written });
    expect(withWriting.output).toContain('smoke passed');
    expect(withWriting.output).toContain('19 pages');
    const lost = await smoke({ ...SITE, 'index.html': home });
    expect(lost.status).toBe(1);
    expect(lost.output).toContain('/writing/: status 404, expected 200');
    expect(lost.output).toContain('/rss.xml: status 404, expected 200');
    const leaked = await smoke({ ...SITE, 'rss.xml': written['rss.xml'] });
    expect(leaked.status).toBe(1);
    expect(leaked.output).toContain('/rss.xml: status 200, expected 404');
  });

  it('expects the Ukrainian feed exactly when the Ukrainian index links it (f11)', async () => {
    const home = `<h1>Bohdan Razhyk</h1>${EMAIL}<a href="/writing/">writing/</a>`;
    const english = {
      'writing/index.html': '<ul data-testid="writing-list"></ul>',
      'uk/writing/index.html': '<ul data-testid="writing-list"></ul>',
      'rss.xml': '<rss version="2.0"></rss>',
    };
    // Only English posts: the Ukrainian index lists them without an rss link, and has no feed.
    const noUkFeed = await smoke({ ...SITE, 'index.html': home, ...english });
    expect(noUkFeed.output).toContain('smoke passed');
    // A Ukrainian index that links a feed which is not there is a failure.
    const ukFeedLost = await smoke({
      ...SITE,
      'index.html': home,
      ...english,
      'uk/writing/index.html': '<ul data-testid="writing-list"></ul><a href="/uk/rss.xml">rss</a>',
    });
    expect(ukFeedLost.status).toBe(1);
    expect(ukFeedLost.output).toContain('/uk/rss.xml: status 404, expected 200');
  });
});
