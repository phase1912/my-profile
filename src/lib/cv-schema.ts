import { z } from 'astro/zod';

/**
 * The shape of one language's CV (MP-CV-16): JSON Resume (jsonresume.org) names where they
 * exist, our own fields under `x`, so a future CV builder can read the file. Every object is
 * strict: an unknown field (a `phone`, a typo) fails like a missing one, naming its path.
 * Dates are data, never text: `YYYY-MM` (education may give a year only), `null` = present.
 * Plain module (no `astro:content`), so the content collection, the pages and Vitest share it.
 */

/** Text a reader sees: never empty (MP-SHELL-16). */
const text = z.string().trim().min(1);
const words = z.array(text).min(1);
/** A month, `YYYY-MM`. */
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM');
/** A month or a bare year (`YYYY`): the old diploma is known by years only. */
const monthOrYear = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, 'expected YYYY-MM or YYYY');
/** A calendar date, `YYYY-MM-DD`, that exists. */
const isoDate = z.iso.date();
/** A lowercase id that stays the same in every language (`check:i18n` compares it). */
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'expected a lowercase-dashed id');
/** A link a page puts into `href`: https only, so no `javascript:` or `data:` can slip in. */
const link = z.url({ protocol: /^https$/, error: 'expected an https:// address' });

/** `YYYY` as the year's first or last month, so a bare year compares with a month. */
const asMonth = (date: string, edge: '01' | '12'): string =>
  date.length === 4 ? `${date}-${edge}` : date;

/** Whether a period ends no earlier than it starts (`null` = still running). */
const inOrder = (period: { startDate: string; endDate: string | null }): boolean =>
  period.endDate === null || asMonth(period.endDate, '12') >= asMonth(period.startDate, '01');
const ORDER_ERROR = { path: ['endDate'], message: 'ends before it starts' };

const project = z.strictObject({
  id,
  name: text,
  /** A short aside next to the name, e.g. the store name. */
  note: text.optional(),
  /** When it ran, as data: `now` or a year; the page words it per language. */
  period: z
    .union([z.literal('now'), z.string().regex(/^\d{4}$/, 'expected now or YYYY')])
    .optional(),
  technologies: words,
  highlights: words,
});

const job = z
  .strictObject({
    name: text,
    position: text,
    url: link.optional(),
    startDate: month,
    endDate: month.nullable(),
    x: z.strictObject({
      /** The intro line under the employer; only the CV page shows it. */
      intro: text.optional(),
      /** The employer's platform, without its label (the renderer words "Platform:"). */
      platform: text.optional(),
      projects: z.array(project).min(1),
      /** As the boards print it after "Achievements:" — renderers never change its case. */
      achievements: text,
    }),
  })
  .refine(inOrder, ORDER_ERROR);

const profile = z.strictObject({
  network: text,
  username: text,
  url: link,
});

const basics = z.strictObject({
  name: text,
  label: text,
  email: z.email(),
  summary: text,
  location: z.strictObject({
    countryCode: z.string().regex(/^[A-Z]{2}$/, 'expected an ISO 3166-1 alpha-2 code'),
    country: text,
  }),
  profiles: z.array(profile).min(1),
  /** The first month of paid work: years of experience are computed from it, never written. */
  x: z.strictObject({ careerStart: month }),
});

const skillGroup = z.strictObject({ id, name: text, keywords: words });

const education = z
  .strictObject({
    institution: text,
    area: text,
    studyType: text.optional(),
    startDate: monthOrYear,
    endDate: monthOrYear.nullable(),
    location: text,
    /** E.g. the thesis and that the degree is still pending. */
    x: z.strictObject({ note: text }).optional(),
  })
  .refine(inOrder, ORDER_ERROR);

/** `x.code` (ISO 639-1) keeps the languages in the same order in every file. */
const language = z.strictObject({
  language: text,
  fluency: text,
  x: z.strictObject({ code: z.string().regex(/^[a-z]{2}$/, 'expected an ISO 639-1 code') }),
});

/** One language's whole CV, as `src/content/cv/<locale>.json` holds it. */
export const cvSchema = z.strictObject({
  basics,
  work: z.array(job).min(1),
  skills: z.array(skillGroup).min(1),
  education: z.array(education).min(1),
  languages: z.array(language).min(1),
  meta: z.strictObject({ lastModified: isoDate }),
});

/** The parsed CV of one language. */
export type Cv = z.infer<typeof cvSchema>;
export type CvJob = Cv['work'][number];
export type CvProject = CvJob['x']['projects'][number];
