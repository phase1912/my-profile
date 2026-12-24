/**
 * `npm run pdf:private` (MP-PDF-05): the CV PDFs with the owner's phone in the contacts line,
 * for the recruiters he writes to himself. Reads the phone from the git-ignored
 * `private/contact.json` (`{"phone": "…"}`), builds the site into a throwaway folder that
 * keeps the print templates, prints both languages with the phone added in the browser only,
 * and writes them (mode 0600) to `private/out/`. Refuses to run in CI and writes only under
 * `private/` or outside the repository: the public site and git never hold the number.
 *
 * Options: `--contact <file>` and `--out <folder>` replace the two default paths (the tests
 * use a fixture); `--site <https://…>` puts the site's address in the contacts line (as
 * `SITE_URL` does; without either the line has no site). The throwaway build resets Astro's
 * shared cache (`.astro/`), so a running `npm run dev` reloads. Exits 1 on any failure, naming
 * the step but never the phone.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { TEMPLATES_ONLY } from './lib/cv-pdf-build.ts';
import { printCvPdfs } from './lib/cv-pdf-print.ts';
import { outFolderAllowed, readPhone } from './lib/private-contact.ts';
import { siteUrlFor } from './lib/site-url.ts';

const ROOT = resolve(import.meta.dirname, '..');
const ASTRO = join(ROOT, 'node_modules', 'astro', 'bin', 'astro.mjs');
/** Debug switches that would make Playwright log what the page is given — the phone. */
const QUIET = ['DEBUG', 'PWDEBUG', 'DEBUG_FILE'];

/** The value after a command-line option, or the default. */
function option(argv: string[], name: string, fallback?: string): string | undefined {
  const index = argv.indexOf(name);
  return index === -1 ? fallback : (argv[index + 1] ?? fallback);
}

/** Builds the site with its print templates into `outDir`; rejects when the build fails. */
function buildTemplates(outDir: string, siteUrl: string | undefined): Promise<void> {
  const env: NodeJS.ProcessEnv = { ...process.env, [TEMPLATES_ONLY]: 'true' };
  delete env['SITE_URL'];
  if (siteUrl) env['SITE_URL'] = siteUrl;
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [ASTRO, 'build', '--outDir', outDir], {
      cwd: ROOT,
      env,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    child.on('error', fail);
    child.on('close', (status) =>
      status === 0 ? done() : fail(new Error('the throwaway build failed (its errors are above)')),
    );
  });
}

/** The checks before anything is read: not CI, an allowed output folder, a contact file. */
function refusal(contact: string, out: string): string | null {
  if (process.env['CI'])
    return 'pdf:private refuses to run in CI: the phone stays on this machine.';
  if (!outFolderAllowed(out, ROOT)) {
    return 'pdf:private writes only under private/ or outside the repository; choose another --out.';
  }
  if (!existsSync(contact)) {
    return `${relative(ROOT, contact)} not found; create it as {"phone": "+48 …"}.`;
  }
  return null;
}

async function main(argv: string[]): Promise<number> {
  for (const name of QUIET) Reflect.deleteProperty(process.env, name);
  const contact = resolve(option(argv, '--contact') ?? join(ROOT, 'private', 'contact.json'));
  const out = resolve(option(argv, '--out') ?? join(ROOT, 'private', 'out'));
  const refused = refusal(contact, out);
  if (refused) {
    console.error(refused);
    return 1;
  }
  const site = option(argv, '--site', process.env['SITE_URL']);
  let siteUrl: string | undefined;
  try {
    siteUrl = siteUrlFor({ DEPLOY: site ? 'true' : undefined, SITE_URL: site });
  } catch {
    console.error(
      "--site (or SITE_URL) must be the site's https:// address, e.g. https://name.pages.dev",
    );
    return 1;
  }
  const phone = readPhone(readFileSync(contact, 'utf8'), relative(ROOT, contact));
  const build = mkdtempSync(join(tmpdir(), 'my-profile-private-'));
  try {
    await buildTemplates(build, siteUrl);
    const written = await printCvPdfs({ siteDir: build, outDir: out, phone, mode: 0o600 });
    console.log(`pdf:private wrote ${written.map((file) => relative(ROOT, file)).join(', ')}`);
    return 0;
  } finally {
    rmSync(build, { recursive: true, force: true });
  }
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`pdf:private failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
