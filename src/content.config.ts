import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { cvSchema } from './lib/cv-schema';

/** Where the CV's entries come from: one file per language, its name the entry's id. */
export const CV_FILES = { pattern: '*.json', base: './src/content/cv' } as const;

/**
 * The site's content collections. `cv`: one entry per language (`en`, `uk`) from
 * `src/content/cv/<locale>.json`, validated by the shared schema at `astro check` and at build
 * time, so a missing or mistyped field stops both and names its path (MP-CV-16).
 */
const cv = defineCollection({
  loader: glob(CV_FILES),
  schema: cvSchema,
});

export const collections = { cv };
