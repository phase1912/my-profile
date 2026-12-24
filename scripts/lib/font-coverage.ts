import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Which characters the CV PDF's self-hosted fonts cover (MP-PDF-01, -08), read from the
 * stylesheet: its `@fontsource` imports (each subset's Unicode ranges come from the package's
 * `unicode.json`) and the `font-family` stack of each rule. Shared by the glyph test and the
 * PDF test; needs no package.
 */

/** Inclusive code point ranges. */
export type Ranges = [number, number][];

/** `Nunito Sans` → `nunito-sans`: the @fontsource package of a family. */
export const packageOf = (family: string): string => family.toLowerCase().replace(/\s+/g, '-');

/** The Unicode ranges of the subsets `css` imports, by @fontsource package. */
export function importedRanges(css: string, modules = 'node_modules'): Map<string, Ranges> {
  const ranges = new Map<string, Ranges>();
  for (const [, pkg = '', subset = ''] of css.matchAll(
    /@import '@fontsource\/([\w-]+)\/([\w-]+?)-\d+\.css'/g,
  )) {
    const file = join(modules, '@fontsource', pkg, 'unicode.json');
    const spec = (JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>)[subset];
    if (!spec) throw new Error(`${pkg} has no subset ${subset}`);
    const list = ranges.get(pkg) ?? [];
    for (const part of spec.split(',')) {
      const [from = '', to] = part.trim().replace(/^U\+/, '').split('-');
      list.push([parseInt(from, 16), parseInt(to ?? from, 16)]);
    }
    ranges.set(pkg, list);
  }
  return ranges;
}

/** The quoted families of the `font-family` declared by the rule for `selector` in `css`. */
export function familyStack(css: string, selector: string): string[] {
  const rule = new RegExp(`(^|\\n)${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css);
  const declaration = /font-family:\s*([^;]+);/.exec(rule?.[2] ?? '');
  if (!declaration) throw new Error(`no font-family for ${selector}`);
  return [...(declaration[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '');
}

/** Whether `char` is in `ranges`. */
export function covered(ranges: Ranges, char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return ranges.some(([from, to]) => code >= from && code <= to);
}

/** The ranges a stack of families covers together, from what `css` imports. */
export function stackRanges(css: string, families: string[], modules?: string): Ranges {
  const imported = importedRanges(css, modules);
  return families.flatMap((family) => imported.get(packageOf(family)) ?? []);
}
