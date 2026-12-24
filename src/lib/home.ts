import type { CodeSegment } from './code-block';

/**
 * The facts of the home page's `me.ts` card (MP-HOME-07), as B-home writes them. Each is true
 * of the CV and the project files, and `tests/home.test.ts` holds them to those files: the role
 * and the country are the CV's, the day job is a current job in it, the stack is in its skills
 * and the own apps are projects. The years are not written here: the page counts them from the
 * CV (`yearsOfExperience`), so they grow on their own. The card is code, the same in both
 * languages.
 */
export const ME = {
  role: 'Full-stack developer',
  stack: ['.NET', 'React', 'Python'],
  dayJob: 'AllVue',
  ownApps: ['Budget Planner', 'Life Planner'],
  basedIn: 'Poland',
} as const;

/** A string literal in the accent, kept on one line. */
const string = (text: string): CodeSegment => ({
  text: JSON.stringify(text),
  tone: 'accent',
  whole: true,
});

/** `["a", "b"]`: the brackets and commas plain, each string in the accent. */
const list = (items: readonly string[]): CodeSegment[] => [
  { text: '[' },
  ...items.flatMap((item, index) =>
    index === 0 ? [string(item)] : [{ text: ', ' }, string(item)],
  ),
  { text: ']' },
];

/** One `  key: value,` line of the object. */
const field = (key: string, value: CodeSegment[]): CodeSegment[] => [
  { text: `  ${key}: ` },
  ...value,
  { text: ',' },
];

/**
 * The card's code, line by line, coloured as drawn: `const` a keyword, strings in the accent,
 * the years a number (the `tech` blue), `// years` a comment.
 */
export function meCode(years: number): CodeSegment[][] {
  return [
    [{ text: 'const', tone: 'keyword' }, { text: ' me = {' }],
    field('role', [string(ME.role)]),
    field('stack', list(ME.stack)),
    [
      { text: '  experience: ' },
      { text: String(years), tone: 'tech' },
      { text: ', ' },
      { text: '// years', tone: 'comment' },
    ],
    field('dayJob', [string(ME.dayJob)]),
    field('ownApps', list(ME.ownApps)),
    field('basedIn', [string(ME.basedIn)]),
    [{ text: '};' }],
  ];
}
