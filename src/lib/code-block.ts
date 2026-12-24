/**
 * Drawn text blocks — a project's diagram (f7) and the home page's `me.ts` card (f8) — as the
 * inside of their `<pre>`, coloured by role. Built as one string so no template whitespace can
 * creep into the drawing; every text is escaped.
 */

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (value: string): string => value.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);

/** The colour of each role; the comment tone is `muted`, the nearest token to #8B949E. */
const TONES = {
  tech: 'text-tech',
  accent: 'text-accent',
  comment: 'text-muted',
  keyword: 'text-keyword',
} as const;

/**
 * One stretch of a line and its colour. A project file's diagram uses the first three tones;
 * `keyword` is code's. A `whole` stretch (a string literal) never breaks across lines.
 */
export interface CodeSegment {
  text: string;
  tone?: keyof typeof TONES | undefined;
  whole?: boolean | undefined;
}

type Lines = readonly (readonly CodeSegment[])[];

const segmentHtml = (part: CodeSegment): string => {
  const classes = [part.tone ? TONES[part.tone] : '', part.whole ? 'whitespace-nowrap' : '']
    .filter(Boolean)
    .join(' ');
  return classes ? `<span class="${classes}">${escape(part.text)}</span>` : escape(part.text);
};

/** A text diagram, drawn as is: its lines joined by line breaks (an empty line is `[]`). */
export function diagramHtml(lines: Lines): string {
  return lines.map((line) => line.map(segmentHtml).join('')).join('\n');
}

/**
 * Code that may wrap on a narrow screen: each line a block with a hanging indent
 * (`pl-hang -indent-hang`, four glyphs), so a wrapped line goes on under its key, never at the
 * left edge; `whole` stretches keep together, so a line breaks after a comma.
 */
export function codeHtml(lines: Lines): string {
  return lines
    .map(
      (line) => `<span class="block pl-hang -indent-hang">${line.map(segmentHtml).join('')}</span>`,
    )
    .join('');
}
