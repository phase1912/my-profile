import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Every file under `root`, sorted, as paths relative to `cwd` with `/` separators; none when
 * `root` does not exist. Shared by the checks and the headers build step.
 */
export function listFiles(root: string, cwd: string): string[] {
  let names: string[];
  try {
    names = readdirSync(root);
  } catch {
    return [];
  }
  return names.sort().flatMap((name) => {
    const full = join(root, name);
    if (statSync(full).isDirectory()) return listFiles(full, cwd);
    return [relative(cwd, full).split(sep).join('/')];
  });
}
