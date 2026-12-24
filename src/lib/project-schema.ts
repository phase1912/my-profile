import { z } from 'astro/zod';

/**
 * The shape of one project in one language (MP-PROJECT-11): `src/content/projects/<lang>/
 * <slug>.json`, the file name being the project's address (`/projects/<slug>/`). Everything a
 * visitor reads on its card (MP-PROJECTS-01) and its page (MP-PROJECT-01..10) is here; the
 * interface words around it (section titles, `next`, `soon`) are in the dictionaries. Every
 * object is strict, so a typo fails like a missing field, naming its path. Plain module (no
 * `astro:content`): the content collection, the loader and Vitest share it.
 */

/** Text a reader sees: never empty (MP-SHELL-16). */
const text = z.string().trim().min(1);
/** A lowercase id that stays the same in every language (`check:i18n` compares it). */
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'expected a lowercase-dashed id');
/** A link a page puts into `href`: https only, so no `javascript:` or `data:` can slip in. */
const link = z.url({ protocol: /^https$/, error: 'expected an https:// address' });
/** A picture in `src/assets/projects/`, by its file name. */
const image = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*\.(png|jpe?g|webp)$/, 'expected an image file name');
/** A milestone's day (`YYYY-MM-DD`, a real date) or month (`YYYY-MM`). */
const day = z.union([
  z.iso.date(),
  z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM or YYYY-MM-DD'),
]);

/** A screenshot and its description for people who cannot see it. */
const shot = z.strictObject({ image, alt: text });

/** A store listing: linked once `url` is known, a "soon" label until then (MP-PROJECT-02). */
const store = z.strictObject({ id: z.enum(['google-play', 'app-store']), url: link.optional() });

/** One stretch of a text diagram's line, coloured by its role. */
const segment = z.strictObject({
  text: z.string().regex(/\S/, 'expected some visible text'),
  tone: z.enum(['tech', 'accent', 'comment']).optional(),
});

/**
 * What stands beside the facts: two phone screenshots, side by side as drawn, or — for a
 * project without screens (Accounts) — a text diagram, `lines` of coloured segments (an empty
 * line is `[]`) with one `label` that says it all to a screen reader.
 */
const media = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('screenshots'), shots: z.array(shot).length(2) }),
  z.strictObject({
    kind: z.literal('diagram'),
    label: text,
    lines: z.array(z.array(segment)).min(1),
  }),
]);

/** One line of the `tree` or parts block: a folder or part (`phone/`) and what it holds. */
const treeItem = z.strictObject({
  path: z.string().regex(/^[a-z0-9]+([.-][a-z0-9]+)*\/?$/, 'expected a folder name'),
  note: text,
});

const built = z
  .strictObject({
    text,
    /** The stack chips, in the board's order; names, the same in every language. */
    stack: z.array(text).min(1),
    /**
     * `tree`: the project's real top-level folders (`$ tree <slug> -L 1`); `parts`: a list of
     * its parts drawn the same way (`$ cat parts.txt`), for a project whose folders are not
     * shown.
     */
    listing: z.enum(['tree', 'parts']),
    /** Where the notes start: the width of the folder column, in characters, as drawn. */
    column: z.int().min(4).max(24),
    tree: z.array(treeItem).min(1),
  })
  .refine((value) => value.tree.every((item) => item.path.length < value.column), {
    path: ['column'],
    message: 'narrower than a folder name',
  });

/** A milestone: a day or month, or `null` for the next one (drawn with a dashed rule). */
const milestone = z.strictObject({ date: day.nullable(), title: text });

/**
 * The legal row: the app's own pages, or — for a service without pages of its own — a `note`
 * above links to the apps' policies (MP-PROJECT-08, -10).
 */
const legal = z.strictObject({
  note: text.optional(),
  links: z.array(z.strictObject({ id, label: text, url: link })).min(1),
});

/** One language's project, as `src/content/projects/<lang>/<slug>.json` holds it. */
export const projectSchema = z.strictObject({
  /** The project's place on the index (and on the home page), 1 first; equal in both languages. */
  order: z.int().positive(),
  name: text,
  /** `live` (accent, ●) or `progress` (amber, ◐): the status line's colour and mark. */
  tone: z.enum(['live', 'progress']),
  /** The status on the card (`short`) and on the page's hero (`long`). */
  status: z.strictObject({ short: text, long: text }),
  /** The card's text (MP-PROJECTS-01). */
  summary: text,
  /** The hero's line under the name (MP-PROJECT-02). */
  tagline: text,
  stores: z.array(store),
  /** The card's stack line and two screenshots, or none: then it is the compact card. */
  card: z.strictObject({
    stack: z.array(text).min(1),
    shots: z.array(shot).refine((shots) => shots.length === 0 || shots.length === 2, {
      message: 'expected two screenshots or none',
    }),
  }),
  media,
  facts: z.array(z.strictObject({ id, label: text, value: text })).min(1),
  features: z.array(z.strictObject({ id, title: text, text })).min(1),
  built,
  milestones: z.array(milestone).min(1),
  legal,
});

/** The parsed project of one language, without its address. */
export type ProjectData = z.infer<typeof projectSchema>;
export type ProjectShot = z.infer<typeof shot>;
export type ProjectStore = z.infer<typeof store>;
export type ProjectMedia = ProjectData['media'];
export type DiagramLine = Extract<ProjectMedia, { kind: 'diagram' }>['lines'][number];
