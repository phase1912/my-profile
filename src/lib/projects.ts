import type { ImageMetadata } from 'astro';
import { locales, pathIn, type Locale } from '../i18n';
import { issuesOf } from './issues';
import { projectSchema, type DiagramLine, type ProjectData } from './project-schema';

export type {
  DiagramLine,
  ProjectData,
  ProjectMedia,
  ProjectShot,
  ProjectStore,
} from './project-schema';

/** A project of one language with its address: the file name, `budget-planner`. */
export interface Project extends ProjectData {
  slug: string;
}

/** Every project file of every language, by its path (`../content/projects/en/x.json`). */
const projectFiles: Record<string, unknown> = import.meta.glob('../content/projects/*/*.json', {
  eager: true,
  import: 'default',
});

/** The pictures the files may name, through Astro's image pipeline. */
const pictureFiles: Record<string, ImageMetadata> = import.meta.glob<ImageMetadata>(
  '../assets/projects/*.{png,jpg,jpeg,webp}',
  { eager: true, import: 'default' },
);

const FILE = /(?:^|\/)projects\/([^/]+)\/([^/]+)\.json$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** One file parsed with the schema; throws naming the file and every failing field. */
function parseFile(path: string, data: unknown): ProjectData {
  const result = projectSchema.safeParse(data);
  if (result.success) return result.data;
  throw new Error(`${path} is invalid:\n${issuesOf(result.error)}`);
}

/** Where a file lies: its language folder and its slug; throws on any other place or name. */
function placeOf(path: string): { locale: Locale; slug: string } {
  const [, folder = '', slug = ''] = FILE.exec(path) ?? [];
  const locale = locales.find((code) => code === folder);
  if (!locale || !SLUG.test(slug)) {
    throw new Error(`${path}: expected projects/<${locales.join('|')}>/<lowercase-dashed>.json`);
  }
  return { locale, slug };
}

/** Throws when a slug lacks a language or two projects of a language share a place. */
function checkPairs(byLocale: Record<Locale, Project[]>): void {
  const slugs = new Set(locales.flatMap((code) => byLocale[code].map((p) => p.slug)));
  for (const code of locales) {
    const own = byLocale[code];
    for (const slug of slugs) {
      if (!own.some((p) => p.slug === slug))
        throw new Error(`projects/${code}/${slug}.json is missing`);
    }
    const orders = own.map((p) => p.order);
    if (new Set(orders).size !== orders.length) {
      throw new Error(`projects/${code}: two projects share an order (${orders.join(', ')})`);
    }
  }
}

/** Throws when a project names a picture that is not in `src/assets/projects/`. */
function checkPictures(projects: Project[], pictures: Record<string, ImageMetadata>): void {
  const known = new Set(Object.keys(pictures).map((path) => path.split('/').at(-1)));
  for (const project of projects) {
    const shots = project.media.kind === 'screenshots' ? project.media.shots : [];
    for (const shot of [...project.card.shots, ...shots]) {
      if (!known.has(shot.image)) {
        throw new Error(`${project.slug}: src/assets/projects/${shot.image} does not exist`);
      }
    }
  }
}

/**
 * Every language's projects from raw files (path → parsed JSON), each list in the index's
 * order (MP-PROJECT-11): each file must pass the schema, sit in a language folder, exist in
 * every language and name pictures that exist, and no two projects of a language may share an
 * order. Throws on the first problem, naming the file, so a broken project stops the build
 * rather than leaving a page or a twin behind. The pages read the repository's files through
 * `getProjects`; tests pass their own.
 */
export function parseProjects(
  files: Record<string, unknown>,
  pictures: Record<string, ImageMetadata> = pictureFiles,
): Record<Locale, Project[]> {
  const byLocale = Object.fromEntries(locales.map((code) => [code, [] as Project[]])) as Record<
    Locale,
    Project[]
  >;
  for (const [path, data] of Object.entries(files)) {
    const { locale, slug } = placeOf(path);
    byLocale[locale].push({ ...parseFile(path, data), slug });
  }
  checkPairs(byLocale);
  for (const code of locales) {
    byLocale[code].sort((a, b) => a.order - b.order);
    checkPictures(byLocale[code], pictures);
  }
  return byLocale;
}

let cached: Record<Locale, Project[]> | undefined;

/** One language's projects in the index's order, from `src/content/projects/<locale>/`. */
export function getProjects(locale: Locale): Project[] {
  cached ??= parseProjects(projectFiles);
  return cached[locale];
}

/** A picture named by a project file, ready for `<Picture>`. */
export function pictureOf(name: string, pictures = pictureFiles): ImageMetadata {
  const found = Object.entries(pictures).find(([path]) => path.endsWith(`/${name}`));
  if (!found) throw new Error(`src/assets/projects/${name} does not exist`);
  return found[1];
}

/** The index's address in a language: `/projects/`, `/uk/projects/`. */
export function projectsPath(locale: Locale): string {
  return pathIn('/projects/', locale);
}

/** A project page's address in a language: `/projects/budget-planner/`. */
export function projectPath(locale: Locale, slug: string): string {
  return pathIn(`/projects/${slug}/`, locale);
}

/** A milestone's date as the boards print it: `08.2026`, `16.11.2026`; `next` when null. */
export function milestoneDate(date: string | null, next: string): string {
  if (date === null) return next;
  return date.split('-').reverse().join('.');
}

/** Whether a picture's own shape (width / height) is within 2 % of `ratio`. */
export function fillsSlot(picture: { width: number; height: number }, ratio: number): boolean {
  return Math.abs(picture.width / picture.height / ratio - 1) <= 0.02;
}

/** The two phone-screen shapes the boards draw: a 9 : 16 Android frame, a 9 : 19.5 iPhone one. */
export const PHONE_SHAPES = ['9/16', '9/19.5'] as const;
export type PhoneShape = (typeof PHONE_SHAPES)[number];

/**
 * The phone shape a screenshot has (within 2 %), so its slot takes the picture's own shape
 * and shows no empty band; `null` for any other picture, which then keeps its exact ratio.
 */
export function phoneShape(picture: { width: number; height: number }): PhoneShape | null {
  const ratios: Record<PhoneShape, number> = { '9/16': 9 / 16, '9/19.5': 9 / 19.5 };
  return PHONE_SHAPES.find((shape) => fillsSlot(picture, ratios[shape])) ?? null;
}

/** One line of the `tree` or parts block: its branch, the folder and the spaces up to the notes. */
export interface TreeLine {
  branch: string;
  path: string;
  pad: string;
  note: string;
}

/** The tree or parts block's lines as drawn: `├── ` for each folder, `└── ` for the last. */
export function treeLines(built: ProjectData['built']): TreeLine[] {
  return built.tree.map((item, index) => ({
    branch: index === built.tree.length - 1 ? '└── ' : '├── ',
    path: item.path,
    pad: ' '.repeat(built.column - item.path.length),
    note: item.note,
  }));
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (value: string): string => value.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);
const TONES = { tech: 'text-tech', accent: 'text-accent', comment: 'text-muted' } as const;

/**
 * A text diagram as the inside of its `<pre>`: lines joined by line breaks, each coloured
 * segment in a span (the comment tone is `muted`, the nearest token to the board's #8B949E).
 * Built as one string so no template whitespace can creep into the drawing; every text is
 * escaped.
 */
export function diagramHtml(lines: DiagramLine[]): string {
  return lines
    .map((line) =>
      line
        .map((part) =>
          part.tone
            ? `<span class="${TONES[part.tone]}">${escape(part.text)}</span>`
            : escape(part.text),
        )
        .join(''),
    )
    .join('\n');
}
