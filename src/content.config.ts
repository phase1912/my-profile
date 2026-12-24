import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import type { Loader } from 'astro/loaders';
import { cvSchema } from './lib/cv-schema';
import { postSchema } from './lib/post-schema';
import { hasPostFiles, postsDir, testPostsProblem } from './lib/post-source';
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

/**
 * The posts' loader: Astro's `glob` loader, except that a folder with no post is an empty
 * collection without the loader's "no files found" warning (the real site has none yet; a
 * build prints no warning). A first post added under `npm run dev` needs the server restarted.
 */
function postsLoader(): Loader {
  const base = postsDir();
  const files = glob({ pattern: '*/*.md', base });
  return {
    name: 'posts',
    load: async (context) => {
      if (hasPostFiles(base)) await files.load(context);
      else context.store.clear();
    },
  };
}

const problem = testPostsProblem(process.env);
if (problem) throw new Error(problem);

/**
 * The posts (MP-POST-09): `<language>/<slug>.md`, front matter checked by `postSchema` so a
 * missing field stops the build naming the file and the field. The folder is empty in the
 * repository (the real site has no post yet) and `POSTS_DIR` points tests at another one;
 * a deploy build refuses a folder under `tests/`. Drafts are filtered in `getPosts`.
 */
const posts = defineCollection({ loader: postsLoader(), schema: postSchema });

/** The site's content collections. */
export const collections = { cv, projects, posts };
