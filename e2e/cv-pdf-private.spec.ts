import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { listFiles } from '../scripts/lib/files';
import { pdfText } from '../scripts/lib/pdf-text';
import { pdfFileName } from '../src/lib/cv-pdf';
import { expectOriginalLayout, expectWholeBlocks } from './cv-pdf-checks';

// Criterion 6 of docs/mvp/my-profile/plans/f5-cv-pdf.md (MP-PDF-05): `npm run pdf:private`
// with a made-up phone in a fixture file (never the owner's `private/contact.json`). It builds
// and prints, so it runs in its own Playwright project after the others, one test at a time.

/** A long number that is nobody's, in the shape the contact file takes. */
const FAKE_PHONE = '+00 (000) 000-00-00-00';
const SITE = 'https://bohdan-razhyk.pages.dev';

/** Runs the private command without blocking the worker; `CI` is removed unless given. */
function runPrivate(
  args: string[],
  env: Record<string, string> = {},
): Promise<{ status: number | null; output: string }> {
  const clean = { ...process.env };
  delete clean['CI'];
  delete clean['SITE_URL'];
  return new Promise((done) => {
    const child = spawn(process.execPath, ['scripts/pdf-private.ts', ...args], {
      env: { ...clean, ...env },
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('close', (status) => done({ status, output }));
  });
}

/** Every file of the built site with its hash, and git's view of the working tree. */
function snapshot(): string {
  const files = listFiles('dist', process.cwd()).map((file) => {
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
    return `${file} ${hash}`;
  });
  const status = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' });
  return `${files.join('\n')}\n--\n${status}`;
}

let root = '';
test.beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'my-profile-private-test-'));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A contact file holding `data` in the test's throwaway folder. */
function contactWith(data: unknown): string {
  const file = join(root, 'contact.json');
  writeFileSync(file, JSON.stringify(data));
  return file;
}

test('MP-PDF-05 writes both PDFs with the phone, laid out and broken like the public ones; dist/ and git stay as they were (criterion 6)', async () => {
  test.setTimeout(240_000);
  const out = join(root, 'out');
  const before = snapshot();
  const run = await runPrivate([
    '--contact',
    contactWith({ phone: FAKE_PHONE }),
    '--out',
    out,
    '--site',
    SITE,
  ]);
  expect(run.status, run.output).toBe(0);
  expect(run.output, 'the phone is never printed to the log').not.toContain(FAKE_PHONE);
  for (const locale of ['en', 'uk'] as const) {
    const file = join(out, pdfFileName(locale));
    expect(statSync(file).mode & 0o777, 'readable by the owner only').toBe(0o600);
    const pdf = readFileSync(file);
    const text = await pdfText(pdf);
    expect(
      text.split('\n').slice(2, 4).join(' '),
      `${locale}: the phone opens the contacts`,
    ).toMatch(/^\+00 \(000\) 000-00-00-00 · hello@gaurastudio\.com/);
    expect(text, 'the site the owner named').toContain('bohdan-razhyk.pages.dev');
    await expectOriginalLayout(pdf, locale, `private ${locale}`);
    await expectWholeBlocks(pdf, locale, `private ${locale}`);
  }
  expect(snapshot(), 'the public build and the working tree are untouched').toBe(before);
});

test('MP-PDF-05 refuses in CI, and any folder in the repository but private/ (criterion 6)', async () => {
  const contact = contactWith({ phone: FAKE_PHONE });
  const ci = await runPrivate(['--contact', contact, '--out', join(root, 'ci-out')], {
    CI: 'true',
  });
  expect(ci.status).toBe(1);
  expect(ci.output).toContain('refuses to run in CI');
  expect(existsSync(join(root, 'ci-out')), 'nothing written').toBe(false);
  // dist/ and public/ (shipped), the repository's root (tracked), dist/ by another letter case
  // (the same folder on macOS) and a symlink from outside into dist/.
  const link = join(root, 'link-to-dist');
  symlinkSync(resolve('dist'), link);
  for (const out of ['dist/private', 'public/cv', '.', 'DIST/x', join(link, 'x')]) {
    const run = await runPrivate(['--contact', contact, '--out', out]);
    expect(run.status, out).toBe(1);
    expect(run.output, out).toContain('writes only under private/ or outside the repository');
  }
  expect(existsSync('dist/private') || existsSync('dist/x') || existsSync('public/cv')).toBe(false);
});

test('MP-PDF-05 a contact file of the wrong shape, or a bad --site, fails without echoing the phone (criterion 6)', async () => {
  const contact = contactWith({ telephone: '+00 999 888 777' });
  const run = await runPrivate(['--contact', contact, '--out', join(root, 'bad-out')]);
  expect(run.status).toBe(1);
  expect(run.output).toContain('needs "phone"');
  expect(run.output).not.toContain('999');
  const site = await runPrivate([
    '--contact',
    contactWith({ phone: FAKE_PHONE }),
    '--out',
    join(root, 'site-out'),
    '--site',
    'http://not-https.dev/path',
  ]);
  expect(site.status).toBe(1);
  expect(site.output, 'names the option given').toContain('--site (or SITE_URL) must be');
});
