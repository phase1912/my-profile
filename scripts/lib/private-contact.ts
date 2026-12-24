import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

/**
 * The private copy's input and output (MP-PDF-05): `private/contact.json`, git-ignored,
 * holding `{"phone": "…"}`, and the folder the PDFs with the phone go to. Errors name the file
 * and the expected shape, never the value, so a typo cannot print the number into a log.
 */

/** The phone from the contact file's text; throws when the shape or the number is wrong. */
export function readPhone(json: string, file: string): string {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error(`${file} is not JSON; expected {"phone": "+48 …"}`);
  }
  const phone =
    typeof data === 'object' && data !== null && 'phone' in data ? data.phone : undefined;
  if (typeof phone !== 'string' || !/^\+?[0-9][0-9 ()-]{5,23}$/.test(phone.trim())) {
    throw new Error(`${file} needs "phone": digits, spaces, brackets or dashes, "+" first`);
  }
  return phone.trim();
}

/**
 * Where `path` really is: its nearest existing folder resolved through every symlink (and,
 * on macOS, to the disk's own letter case), with the parts that do not exist yet after it.
 */
export function realLocation(path: string): string {
  let existing = resolve(path);
  const rest: string[] = [];
  while (!existsSync(existing)) {
    rest.unshift(basename(existing));
    existing = dirname(existing);
  }
  return join(realpathSync.native(existing), ...rest);
}

/** Whether `path` is `folder` itself or inside it, letter case ignored where the disk ignores it. */
export function isInside(path: string, folder: string): boolean {
  const fold = (text: string): string =>
    process.platform === 'darwin' || process.platform === 'win32' ? text.toLowerCase() : text;
  const between = relative(fold(folder), fold(path));
  return between === '' || (!between.startsWith('..') && !isAbsolute(between));
}

/**
 * Whether the private copy may be written to `out`: inside the repository only under
 * `private/` (git-ignored), or anywhere outside the repository — checked where the folder
 * really is, so `DIST/x` on a case-insensitive disk or a symlink into `public/` is refused.
 */
export function outFolderAllowed(out: string, repository: string): boolean {
  const target = realLocation(out);
  const root = realLocation(repository);
  if (!isInside(target, root)) return true;
  return isInside(target, join(root, 'private'));
}
