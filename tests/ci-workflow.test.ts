import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { folderWith, removeTempFolders } from './cli';

// Criterion 4 of docs/mvp/my-profile/plans/f6-data-feed.md (MP-TASKS-10): the workflow itself.
// No YAML parser is a dependency, so the file is read by its indentation; the deploy decision
// is checked by running the workflow's own gate and result scripts with bash.

afterAll(removeTempFolders);

const WORKFLOW = '.github/workflows/ci.yml';
const lines = readFileSync(WORKFLOW, 'utf8').split('\n');
const indentOf = (line: string): number => line.length - line.trimStart().length;
const isContent = (line: string): boolean => line.trim() !== '' && !line.trim().startsWith('#');

/** The lines nested under the first line of `within` that matches `header`. */
function section(header: RegExp, within: string[] = lines): string[] {
  const start = within.findIndex((line) => header.test(line));
  const head = within[start];
  if (head === undefined) throw new Error(`${WORKFLOW} has no line matching ${header}`);
  const body: string[] = [];
  for (const line of within.slice(start + 1)) {
    if (isContent(line) && indentOf(line) <= indentOf(head)) break;
    body.push(line);
  }
  return body;
}

/** The whole step (`- …` list item) of `within` that holds a line matching `key`. */
function step(within: string[], key: RegExp): string[] {
  const at = within.findIndex((line) => key.test(line));
  const keyLine = within[at];
  if (keyLine === undefined) throw new Error(`${WORKFLOW} has no step with ${key}`);
  let start = at;
  while (start > 0 && !/^\s+- /.test(within[start] ?? '')) start -= 1;
  const head = within[start] ?? '';
  return [head.replace('- ', '  '), ...section(/.*/, within.slice(start))];
}

/** The script of the `run: |` block in `within`, dedented. */
function script(within: string[]): string {
  const body = section(/^\s+run: \|$/, within).filter((line) => line.trim() !== '');
  const indent = Math.min(...body.map(indentOf));
  return body.map((line) => line.slice(indent)).join('\n');
}

/** The `${{ … }}` text of an `env` entry, also when folded over several lines (`>-`). */
function expression(within: string[], name: string): string {
  const start = within.findIndex((line) => line.trim().startsWith(`${name}:`));
  const first = within[start];
  if (first === undefined) throw new Error(`no ${name} in ${WORKFLOW}`);
  const folded = first.trim().endsWith('>-')
    ? section(new RegExp(`^\\s+${name}: >-$`), within)
    : [];
  const text = [first.slice(first.indexOf(':') + 1), ...folded].join(' ');
  const match = /\$\{\{([\s\S]*)\}\}/.exec(text);
  if (!match?.[1]) throw new Error(`${name} is not an expression`);
  return match[1];
}

/**
 * A GitHub expression of `==`, `!=`, `&&`, `||`, string literals and `github.*` values,
 * evaluated for `context`: the names are replaced by their values and the rest must be
 * operators and quotes, so nothing else can run.
 */
function evaluate(source: string, context: Record<string, string>): unknown {
  const js = source
    .replace(/github(\.[a-z_]+)+/g, (name) => {
      const value = context[name];
      if (value === undefined) throw new Error(`no value for ${name}`);
      return `'${value}'`;
    })
    .replace(/([!=])=/g, '$1==');
  if (!/^(\s|'[^']*'|[()&|!=])*$/.test(js)) throw new Error(`cannot evaluate: ${js}`);
  return new Function(`return (${js});`)() as unknown;
}

/** Runs a workflow script as GitHub does (`bash -eo pipefail`), with `env` and an output file. */
function runStep(
  body: string,
  env: Record<string, string>,
): { status: number | null; outputs: string; log: string } {
  const outputs = join(folderWith({ out: '' }), 'out');
  const run = spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', body], {
    env: { PATH: process.env['PATH'] ?? '', GITHUB_OUTPUT: outputs, ...env },
    encoding: 'utf8',
  });
  return {
    status: run.status,
    outputs: readFileSync(outputs, 'utf8'),
    log: `${run.stdout}${run.stderr}`,
  };
}

const jobs = section(/^jobs:$/);
const SCHEDULED_ON_MAIN = {
  'github.event_name': 'schedule',
  'github.ref': 'refs/heads/main',
  'github.actor': 'dependabot[bot]',
  'github.head_ref': '',
  'github.repository': 'phase1912/my-profile',
  'github.event.pull_request.head.repo.full_name': '',
};

describe('criterion 4 · MP-TASKS-10 · the workflow pulls the feed and deploys every night', () => {
  it('Checks pulls the feed before the build', () => {
    const steps = section(/^ {4}steps:$/, section(/^ {2}checks:$/, jobs));
    const pull = steps.findIndex((line) => /^\s+- run: npm run feed:pull$/.test(line));
    const build = steps.findIndex((line) => /^\s+- run: npm run build$/.test(line));
    expect(pull, 'npm run feed:pull in Checks').toBeGreaterThan(-1);
    expect(build, 'npm run build in Checks').toBeGreaterThan(pull);
  });

  it('runs on a nightly schedule at 04:23 UTC', () => {
    const schedule = section(/^ {2}schedule:$/, section(/^on:$/)).filter(isContent);
    expect(schedule.map((line) => line.trim())).toStrictEqual(["- cron: '23 4 * * *'"]);
  });

  it('a scheduled run on main deploys to production, and CI result requires that deploy', () => {
    const site = section(/^ {2}site:$/, jobs);
    expect(evaluate(expression(site, 'WANTS_DEPLOY'), SCHEDULED_ON_MAIN), 'wants a deploy').toBe(
      true,
    );
    expect(
      evaluate(expression(site, 'DEPENDABOT'), SCHEDULED_ON_MAIN),
      'never a Dependabot run',
    ).toBe(false);
    const gate = step(site, /^\s+id: gate$/);
    const decided = runStep(script(gate), {
      WANTS_DEPLOY: 'true',
      DEPENDABOT: 'false',
      HAS_SECRETS: 'true',
    });
    expect(decided.outputs).toContain('deploy=true');
    expect(evaluate(expression(section(/^ {2}deploy:$/, jobs), 'BRANCH'), SCHEDULED_ON_MAIN)).toBe(
      'main',
    );

    const result = script(section(/^ {2}result:$/, jobs));
    const passed = {
      SITE: 'success',
      CHECKS: 'success',
      CONTENT: 'success',
      DEPLOYS: 'true',
      EVENT: 'schedule',
    };
    const skipped = runStep(result, { ...passed, DEPLOY: 'skipped' });
    expect(skipped.status, 'a skipped deploy fails the run').toBe(1);
    expect(skipped.log).toContain('Deploy was skipped, expected success');
    expect(runStep(result, { ...passed, DEPLOY: 'success' }).status).toBe(0);
  });
});
