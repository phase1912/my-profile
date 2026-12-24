import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { cvSchema } from './lib/cv-schema';
import { projectSchema } from './lib/project-schema';

/** Where the CV's entries come from: one file per language, its name the entry's id. */
export const CV_FILES = { pattern: '*.json', base: './src/content/cv' } as const;

/** Where the projects come from: `<language>/<slug>.json`, the entry's id `en/budget-planner`. */
export const PROJECT_FILES = { pattern: '*/*.json', base: './src/content/projects' } as const;

/**
 * The CV (MP-CV-16): one entry per language (`en`, `uk`) from `src/content/cv/<locale>.json`,
 * validated by the shared schema at `astro check` and at build time, so a missing or mistyped
 * field stops both and names its path. The pages read the same files through `getCv`.
 */
const cv = defineCollection({
  loader: glob(CV_FILES),
  schema: cvSchema,
});

/**
 * The projects (MP-PROJECT-11): one entry per project and language, checked by the same schema
 * the loader runs. The pages read the same files through `getProjects` (`src/lib/projects.ts`),
 * which also checks that both languages and every picture exist.
 */
const projects = defineCollection({
  loader: glob(PROJECT_FILES),
  schema: projectSchema,
});

/** The site's content collections. */
export const collections = { cv, projects };
