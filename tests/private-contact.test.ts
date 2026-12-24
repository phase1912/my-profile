import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { isInside, outFolderAllowed, readPhone } from '../scripts/lib/private-contact';
import { sidecarContent, sidecarDir, sidecarText } from '../scripts/lib/pdf-sidecar';
import { folderWith, removeTempFolders } from './cli';

afterAll(removeTempFolders);

// MP-PDF-05 (the private copy's input) and MP-PDF-02 (the PDF text beside the build). The
// end-to-end runs are in e2e/cv-pdf-private.spec.ts and tests/check-content.test.ts.

describe('readPhone (MP-PDF-05)', () => {
  it('reads the phone of {"phone": "…"}', () => {
    expect(readPhone('{"phone": " +00 123 456 789 "}', 'f.json')).toBe('+00 123 456 789');
  });

  it('refuses another shape without repeating the value', () => {
    for (const json of ['nope', '{"tel":"+00 1"}', '{"phone":"call me"}', '{"phone":12}']) {
      expect(() => readPhone(json, 'private/contact.json')).toThrow(/private\/contact\.json/);
      try {
        readPhone(json, 'private/contact.json');
      } catch (error) {
        expect(String(error)).not.toContain('call me');
      }
    }
  });
});

describe('where the private copy may go (MP-PDF-05)', () => {
  it('tells whether a path is a folder or inside it', () => {
    expect(isInside('/a/dist', '/a/dist')).toBe(true);
    expect(isInside('/a/dist/x', '/a/dist')).toBe(true);
    expect(isInside('/a/dist-pdf-text', '/a/dist')).toBe(false);
  });

  it('allows private/ and folders outside the repository only, wherever a path really leads', () => {
    const repo = folderWith({ 'dist/index.html': 'x', 'public/a.txt': 'x', 'private/.keep': '' });
    const outside = folderWith({});
    expect(outFolderAllowed(join(repo, 'private/out'), repo)).toBe(true);
    expect(outFolderAllowed(join(outside, 'cv'), repo)).toBe(true);
    for (const refused of ['dist/x', 'public', '.', 'src/new']) {
      expect(outFolderAllowed(join(repo, refused), repo), refused).toBe(false);
    }
    symlinkSync(join(repo, 'public'), join(outside, 'into-public'));
    expect(outFolderAllowed(join(outside, 'into-public', 'cv'), repo), 'a symlink in').toBe(false);
    if (process.platform === 'darwin') {
      expect(outFolderAllowed(join(repo, 'DIST/x'), repo), 'the same folder on macOS').toBe(false);
    }
  });
});

describe('PDF text beside the build (MP-PDF-02)', () => {
  it('lives next to the build folder and is read back only for the same PDF', () => {
    expect(sidecarDir('/a/dist/')).toBe('/a/dist-pdf-text');
    const root = folderWith({ 'dist/cv/a.pdf': '%PDF one' });
    const dist = join(root, 'dist');
    mkdirSync(join(root, 'dist-pdf-text', 'cv'), { recursive: true });
    const file = join(root, 'dist-pdf-text', 'cv', 'a.pdf.txt');
    writeFileSync(file, sidecarContent(Buffer.from('%PDF one'), 'Text of it'));
    expect(sidecarText(dist, 'cv/a.pdf')).toBe('Text of it');
    writeFileSync(join(dist, 'cv', 'a.pdf'), '%PDF two');
    expect(() => sidecarText(dist, 'cv/a.pdf')).toThrow('another build');
  });
});

describe('the throwaway build of the private copy (MP-PDF-05)', () => {
  it('keeps the templates only outside dist/, and refuses the public build folder', async () => {
    const { buildCvPdfs, TEMPLATES_ONLY } = await import('../scripts/lib/cv-pdf-build');
    const log = { info: (): void => undefined };
    vi.stubEnv(TEMPLATES_ONLY, 'true');
    try {
      await expect(buildCvPdfs('/a/dist/', '/a/dist', log)).rejects.toThrow('only for the private');
      await expect(buildCvPdfs('/tmp/x', '/a/dist', log)).resolves.toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
