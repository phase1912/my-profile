/** One rule of a Cloudflare Pages `_headers` file: a path pattern and the headers it adds. */
export interface HeaderRule {
  pattern: string;
  headers: [string, string][];
}

/** Cloudflare's limits: longer lines are dropped, rules past the hundredth are ignored. */
const MAX_LINE = 2000;
const MAX_RULES = 100;

/**
 * Reads a `_headers` file close to how Cloudflare Pages does (an approximation for local
 * tests, not a copy): a line starting with `/` or `scheme://` is a path pattern, a
 * `Name: value` line is a header of the pattern above it, `#` lines are comments, lines of
 * 2,000 characters or more are dropped and only the first 100 rules count. Not covered:
 * `! Name` unsets and `:placeholder` patterns, which this site does not use.
 */
export function parseHeaders(text: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#') || raw.length >= MAX_LINE) continue;
    if (/^([^\s]+:\/\/|\/)/.test(line)) {
      rules.push({ pattern: line, headers: [] });
      continue;
    }
    const colon = line.indexOf(':');
    const rule = rules.at(-1);
    if (colon > 0 && rule) {
      rule.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
    }
  }
  return rules.slice(0, MAX_RULES);
}

/** Whether a request path matches a rule's pattern; `*` matches any run of characters. */
export function matches(pattern: string, path: string): boolean {
  const source = pattern
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${source}$`).test(path);
}

/** The headers a path gets: every matching rule applies, a repeated name joined by commas. */
export function headersFor(rules: HeaderRule[], path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rule of rules.filter((r) => matches(r.pattern, path))) {
    for (const [name, value] of rule.headers) {
      const key = name.toLowerCase();
      out[key] = out[key] === undefined ? value : `${out[key]}, ${value}`;
    }
  }
  return out;
}
