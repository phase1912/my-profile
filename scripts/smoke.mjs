/**
 * `npm run smoke -- <url> [--analytics]`: checks a deployed copy of the site (criteria 1, 8,
 * 9 and 10 of the f2 plan; MP-SHELL-13, -19, -21; MP-CV-01; MP-PDF-04; MP-PROJECTS-01;
 * MP-LEGAL-01). Both homes, both CV pages, both CV PDFs, both projects indexes, a project page
 * and both legal pages answer 200; the homes show the footer e-mail as a plain `mailto:` link
 * (a host's e-mail obfuscation would rewrite it); unknown addresses in both languages answer
 * 404 with the 404 page; every page carries the security headers and sets no cookie by header.
 * With `--analytics` (or ANALYTICS_ON=true) both homes must carry Cloudflare's analytics
 * beacon; without it its presence is only logged. A fresh deployment can take a moment to
 * answer, so the first request is retried for up to a minute. Exits 1 with one line per failure.
 */
const args = process.argv.slice(2);
const base = args.find((arg) => !arg.startsWith('--'))?.replace(/\/$/, '');
const analyticsRequired = args.includes('--analytics') || process.env.ANALYTICS_ON === 'true';
if (!base || !/^https?:\/\//.test(base)) {
  console.error('usage: node scripts/smoke.mjs <https://deployment-address> [--analytics]');
  process.exit(2);
}

const EMAIL = 'hello@gaurastudio.com';
const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';

const PAGES = [
  { path: '/', status: 200, text: 'Bohdan Razhyk', home: true },
  { path: '/uk/', status: 200, text: 'Богдан Ражик', home: true },
  { path: '/cv/', status: 200, text: 'data-testid="cv-header"', home: false },
  { path: '/uk/cv/', status: 200, text: 'data-testid="cv-header"', home: false },
  { path: '/projects/', status: 200, text: 'data-testid="projects-list"', home: false },
  { path: '/uk/projects/', status: 200, text: 'data-testid="projects-list"', home: false },
  { path: '/projects/accounts/', status: 200, text: 'data-testid="project-overview"', home: false },
  { path: '/legal/', status: 200, text: 'data-testid="legal-apps"', home: false },
  { path: '/uk/legal/', status: 200, text: 'data-testid="legal-apps"', home: false },
  { path: '/cv/cv-bohdan-razhyk-en.pdf', status: 200, text: '%PDF-', home: false },
  { path: '/cv/cv-bohdan-razhyk-uk.pdf', status: 200, text: '%PDF-', home: false },
  { path: '/no-such-page/', status: 404, text: 'data-testid="not-found-en"', home: false },
  { path: '/uk/no-such-page/', status: 404, text: 'data-testid="not-found-uk"', home: false },
];

/** Header name → what its value must contain. */
const HEADERS = {
  'content-security-policy': "frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=()',
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Fetches a page without following redirects, retrying while the deployment warms up. */
async function fetchPage(url, attempts) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { redirect: 'manual' });
      if (response.status < 500 || attempt >= attempts) return response;
      await response.body?.cancel();
    } catch (error) {
      if (attempt >= attempts) throw error;
    }
    await sleep(5000);
  }
}

/** The failures of a home page's own content: the e-mail link and the analytics beacon. */
function homeFailures(path, body) {
  const failures = [];
  if (!body.includes(`href="mailto:${EMAIL}"`) || !body.includes(`>${EMAIL}<`)) {
    failures.push(`${path}: the footer e-mail is not a plain mailto link showing the address`);
  }
  const beacon = body.includes(BEACON);
  if (analyticsRequired && !beacon) failures.push(`${path}: the analytics beacon is missing`);
  if (!analyticsRequired) console.log(`${path}: analytics beacon ${beacon ? 'present' : 'absent'}`);
  return failures;
}

/** The failures of one page: status, text, headers, cookies, and a home's own content. */
async function checkPage({ path, status, text, home }, attempts) {
  const response = await fetchPage(`${base}${path}`, attempts);
  const body = await response.text();
  const failures = [];
  if (response.status !== status) {
    failures.push(`${path}: status ${response.status}, expected ${status}`);
  }
  if (!body.includes(text)) failures.push(`${path}: the page does not show what it should`);
  for (const [name, expected] of Object.entries(HEADERS)) {
    if (!(response.headers.get(name) ?? '').includes(expected)) {
      failures.push(`${path}: ${name} missing or wrong`);
    }
  }
  if (!/script-src 'self' 'sha256-/.test(response.headers.get('content-security-policy') ?? '')) {
    failures.push(`${path}: the CSP lacks the inline script hashes`);
  }
  if (response.headers.get('set-cookie')) failures.push(`${path}: a cookie is set`);
  if (home) failures.push(...homeFailures(path, body));
  return failures;
}

const failures = [];
for (const [index, page] of PAGES.entries()) {
  failures.push(...(await checkPage(page, index === 0 ? 12 : 3)));
}
for (const failure of failures) console.error(failure);
if (failures.length > 0) {
  console.error(`smoke failed on ${base}: ${failures.length} problem(s).`);
  process.exit(1);
}
console.log(`smoke passed on ${base}: ${PAGES.length} pages, headers present.`);
