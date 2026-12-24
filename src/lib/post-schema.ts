import { z } from 'astro/zod';

/**
 * The shape of one post's front matter (MP-POST-09, -02): `src/content/posts/<lang>/<slug>.md`,
 * the file name being the post's address (`/writing/<slug>/`). Strict, so a typo (`tittle`) fails
 * like a missing field, and Astro names the file and the field. Plain module (no
 * `astro:content`): the collection, the pages and Vitest share it.
 */

/** Text a reader sees: never empty (MP-SHELL-16). */
const text = (max: number) => z.string().trim().min(1).max(max);
/** A tag as the board shows it: lowercase, `.net` and `c#` allowed. */
const tag = z
  .string()
  .regex(/^[a-z0-9.][a-z0-9.+#-]{0,23}$/, 'expected a short lowercase tag such as "architecture"');

/** The words per minute a reader is assumed to read at (MP-POST-02). */
export const WORDS_PER_MINUTE = 200;

/** A post's front matter: the title, the lead under it, its day, its tags and the draft mark. */
export const postSchema = z.strictObject({
  title: text(120),
  lead: text(320),
  date: z
    .union([z.iso.date({ error: 'expected a real calendar date (YYYY-MM-DD)' }), z.date()], {
      error: 'expected a real calendar date (YYYY-MM-DD)',
    })
    .transform((day) => (typeof day === 'string' ? new Date(`${day}T00:00:00Z`) : day)),
  tags: z.array(tag).max(6).default([]),
  draft: z.boolean().default(false),
});

export type PostData = z.infer<typeof postSchema>;

/** The post's day as `YYYY-MM-DD` (UTC, so the day does not move with the build's zone). */
export const isoDay = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * The words a reader reads in a post's markdown: fences and heading, quote, list and emphasis
 * marks are dropped, a link counts as its text, and a word needs a letter or a digit. Code
 * counts, as it is read too.
 */
export function wordCount(markdown: string): number {
  const plain = markdown
    .replace(/^```.*$/gm, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#~|-]+/g, ' ');
  return plain.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** The read time in whole minutes: words ÷ 200, rounded up, at least 1 (MP-POST-02). */
export function readMinutes(markdown: string): number {
  return Math.max(1, Math.ceil(wordCount(markdown) / WORDS_PER_MINUTE));
}

/** The elements a post may not carry: they would run code or load another page. */
const FORBIDDEN_ELEMENT = /<\s*\/?\s*(script|iframe)\b/i;

/**
 * The reason a post's markdown must be refused, or null (the site's closed list of scripts must
 * hold): a raw `<script>` or `<iframe>` element. Code in a fence or in backticks may show them,
 * so those are blanked first. Other raw HTML passes; its `style` and `on…` attributes are
 * stopped by the build's CSP check.
 */
export function rawHtmlProblem(markdown: string): string | null {
  const shown = markdown
    .replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, ' ')
    .replace(/`[^`\n]*`/g, ' ');
  const found = FORBIDDEN_ELEMENT.exec(shown)?.[1]?.toLowerCase();
  return found ? `contains a <${found}> element, which a post may not have` : null;
}
