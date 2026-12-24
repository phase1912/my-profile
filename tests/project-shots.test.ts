import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getProjects } from '../src/lib/projects';
import { locales } from '../src/i18n';

// Criterion 7 of docs/mvp/my-profile/plans/f7-project-pages.md (MP-PROJECT-10, MP-HOME-10): the
// Life Planner screenshots are the real app's screens on demo data, kept as files with a note
// of how they were made. What the pictures show was checked by eye; this keeps what a machine
// can: every project picture is a small 720 px JPEG with nothing hidden in it, and the note.

const FOLDER = 'src/assets/projects';
const LIFE_PLANNER = ['life-planner-today.jpg', 'life-planner-lists.jpg'];
/** The most a picture may weigh: anything bigger stays in the public history for good. */
const MAX_BYTES = 250 * 1024;

/** A JPEG's marker segments before the image data, and its width and height. */
function jpegSegments(path: string): { markers: number[]; width: number; height: number } {
  const bytes = readFileSync(path);
  expect([bytes[0], bytes[1]], `${path} is a JPEG`).toEqual([0xff, 0xd8]);
  const markers: number[] = [];
  let size = { width: 0, height: 0 };
  for (let at = 2; at < bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1] ?? 0;
    const length = bytes.readUInt16BE(at + 2);
    markers.push(marker);
    if (marker >= 0xc0 && marker <= 0xc3) {
      size = { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    if (marker === 0xda) break;
    at += 2 + length;
  }
  return { markers, ...size };
}

/** The folder's pictures; dotfiles such as Finder's `.DS_Store` are not part of the site. */
function pictures(): string[] {
  return readdirSync(FOLDER).filter((name) => !name.startsWith('.'));
}

describe('criterion 7 · MP-PROJECT-10 · project pictures and the demo-data screens', () => {
  it('every project picture is a 720 px wide JPEG under 250 KB, no PNG left', () => {
    const files = pictures();
    expect(files.filter((name) => !name.endsWith('.jpg'))).toEqual([]);
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const name of files) {
      expect(jpegSegments(`${FOLDER}/${name}`).width, name).toBe(720);
      expect(statSync(`${FOLDER}/${name}`).size, name).toBeLessThanOrEqual(MAX_BYTES);
    }
  });

  it('no picture carries metadata: no APP segment (EXIF, XMP, ICC, JFIF) and no comment', () => {
    for (const name of pictures()) {
      const extra = jpegSegments(`${FOLDER}/${name}`).markers.filter(
        (marker) => (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe,
      );
      expect(extra, name).toEqual([]);
    }
  });

  it('the two Life Planner screens keep the phone’s 9 : 19.5 shape (390 × 844)', () => {
    for (const name of LIFE_PLANNER) {
      const jpeg = jpegSegments(`${FOLDER}/${name}`);
      expect([jpeg.width, jpeg.height], name).toEqual([720, 1558]);
    }
  });

  it('Life Planner shows exactly those two screens, on its card and on its page', () => {
    for (const locale of locales) {
      const project = getProjects(locale).find((item) => item.slug === 'life-planner');
      const page = project?.media.kind === 'screenshots' ? project.media.shots : [];
      expect(project?.card.shots.map((shot) => shot.image)).toEqual(LIFE_PLANNER);
      expect(page.map((shot) => shot.image)).toEqual(LIFE_PLANNER);
    }
  });

  it('docs/features/projects.md tells how they were made, on fictional demo data', () => {
    const doc = readFileSync('docs/features/projects.md', 'utf8');
    for (const name of LIFE_PLANNER) expect(doc).toContain(name);
    expect(doc).toMatch(/fictional demo data/);
    for (const person of ['Anna', 'Max', 'Emma', 'Leo']) expect(doc).toContain(person);
    expect(doc).toMatch(/no server, no database/i);
    expect(doc, 'no word on where the app keeps its session').not.toMatch(/localStorage/);
  });
});
