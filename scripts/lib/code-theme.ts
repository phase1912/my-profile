/**
 * The Shiki theme for code in posts (B-post): only four things are coloured — keywords
 * (including `decimal`, `string`), type names, strings and comments; operators, member
 * accesses, method names and punctuation stay the plain code colour. A theme cannot name a
 * class, so each role has a sentinel colour that `code-classes.ts` swaps for a `code-<role>`
 * class (the real colours are tokens in `src/styles/post.css`, in both themes).
 */

/** The sentinel colour of each role; never reaches a page. */
export const ROLE_COLOURS = {
  keyword: '#ff0001',
  type: '#ff0002',
  string: '#ff0003',
  comment: '#ff0004',
} as const;

export type CodeRole = keyof typeof ROLE_COLOURS;

const rule = (role: CodeRole, scope: string[]) => ({
  scope,
  settings: { foreground: ROLE_COLOURS[role] },
});

/** The theme: a plain foreground and one rule per role, by TextMate scope. */
export const codeTheme = {
  name: 'post-code',
  type: 'dark' as const,
  fg: '#ff0000',
  bg: '#ff0000',
  settings: [
    rule('keyword', [
      'keyword',
      'storage',
      'keyword.type',
      'storage.type',
      'constant.language',
      'variable.language',
    ]),
    rule('type', [
      'entity.name.type',
      'entity.name.class',
      'support.type',
      'support.class',
      'entity.other.inherited-class',
    ]),
    rule('string', ['string']),
    rule('comment', ['comment']),
    // Operators stay plain even though TextMate files them under `keyword`; the ones that are
    // words (`new`, `with`, `typeof`) are keywords again.
    { scope: ['keyword.operator'], settings: { foreground: '#ff0000' } },
    rule('keyword', [
      'keyword.operator.new',
      'keyword.operator.expression',
      'keyword.operator.wordlike',
    ]),
  ],
};
