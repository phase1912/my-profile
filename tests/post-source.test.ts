import { afterAll, describe, expect, it } from 'vitest';
import { hasPostFiles, postsLayoutProblem } from '../src/lib/post-source';
import { folderWith, removeTempFolders } from './cli';

afterAll(removeTempFolders);

// Plan f11, criterion 9: anything in the posts folder that is not `<en|uk>/<slug>.md` is named,
// never ignored; dot files are left alone.

const POST = '---\ntitle: A\nlead: B\ndate: 2026-01-01\n---\nBody\n';

describe('the posts folder layout', () => {
  it('accepts <en|uk>/<slug>.md files and dot files', () => {
    const root = folderWith({ 'en/a.md': POST, 'uk/a.md': POST, '.DS_Store': '', 'en/.keep': '' });
    expect(postsLayoutProblem(root)).toBeNull();
    expect(hasPostFiles(root)).toBe(true);
  });

  it('names a file that is not markdown', () => {
    const root = folderWith({ 'en/a.md': POST, 'en/b.mdx': POST });
    expect(postsLayoutProblem(root)).toContain('b.mdx is not a post');
    expect(() => hasPostFiles(root)).toThrow(/b\.mdx/);
  });

  it('names a folder other than en and uk, and a file beside them', () => {
    expect(postsLayoutProblem(folderWith({ 'de/a.md': POST }))).toContain('de is not a language');
    expect(postsLayoutProblem(folderWith({ 'en/a.md': POST, 'notes.md': POST }))).toContain(
      'notes.md is not a language folder',
    );
  });

  it('names a folder inside a language folder', () => {
    expect(postsLayoutProblem(folderWith({ 'en/2026/a.md': POST }))).toContain(
      '2026 is not a post',
    );
  });

  it('is empty without a folder or without files', () => {
    expect(hasPostFiles('/no/such/folder')).toBe(false);
    expect(hasPostFiles(folderWith({ 'en/.keep': '' }))).toBe(false);
  });
});
