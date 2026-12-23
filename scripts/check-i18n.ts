/**
 * `npm run check:i18n` (MP-SHELL-16): every interface word and every content entry exists in
 * English and Ukrainian and none is empty. The dictionaries are already typed alike, so
 * `astro check` catches a missing key too; this check also names empty strings and content
 * files, and runs in CI before the build. Exits 1 with one line per gap.
 */
import { en } from '../src/i18n/en.ts';
import { uk } from '../src/i18n/uk.ts';
import { listFiles } from './lib/files.ts';
import { checkContent, compareTrees, describeGap, readText, type Gap } from './lib/i18n-check.ts';

const CONTENT_ROOT = 'src/content';

const gaps: Gap[] = [
  ...compareTrees(en, en, 'src/i18n/en.ts'),
  ...compareTrees(en, uk, 'src/i18n/uk.ts'),
];
const files = listFiles(CONTENT_ROOT, process.cwd());
const content = checkContent(files, readText);
gaps.push(...content.gaps);

for (const path of content.neutral) {
  console.log(`${path}: no language marker, treated as language-neutral data`);
}
if (gaps.length > 0) {
  for (const gap of gaps) console.error(describeGap(gap));
  console.error(`check:i18n failed: ${gaps.length} gap(s) between English and Ukrainian.`);
  process.exit(1);
}
console.log(
  `check:i18n passed: dictionaries match; ${files.length - content.neutral.length} content file(s) in both languages.`,
);
