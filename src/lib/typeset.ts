/**
 * Two typesetting rules for the words a page lays out, in both languages: no line starts with
 * a dash (the space before `—` or `–` becomes a non-breaking one), and a product name never
 * breaks inside (`Budget Planner`, `Life Planner`, `Budget Agent`, `Google Play`, `App Store`,
 * `Google Cloud`, in any letter case). The text keeps every other character; tests read it with
 * whitespace normalised, so the non-breaking spaces compare as spaces.
 */
const NBSP = '\u00a0';
const DASH = / ([—–])/g;
const NAMES = /\b(budget planner|life planner|budget agent|google play|app store|google cloud)\b/gi;

/** `text` with its dashes held to the word before and its product names held together. */
export function typeset(text: string): string {
  return text.replace(DASH, `${NBSP}$1`).replace(NAMES, (name) => name.replace(' ', NBSP));
}
