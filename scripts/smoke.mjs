/**
 * `npm run smoke -- <url> [--analytics]`: checks a deployed copy of the site (criteria 1, 8,
 * 9 and 10 of the f2 plan; MP-SHELL-13, -19, -21; MP-CV-01; MP-PDF-04; MP-PROJECTS-01;
 * MP-LEGAL-01; MP-TASKS-09 with the f10 board). Both homes, both CV pages, both CV PDFs, both projects indexes, a project page
 * and both legal pages answer 200; the homes show the footer e-mail as a plain `mailto:` link
 * (a host's e-mail obfuscation would rewrite it); unknown addresses in both languages answer
 * 404 with the 404 page; the writing section (`/writing/`, `/uk/writing/` and the two `rss.xml`
 * feeds, f11; the Ukrainian feed only when the Ukrainian index links it) answers 200 exactly when the English home links to it (a build with a post) and 404
 * when it does not; the tasks board (`/now/`, `/uk/now/`) answers 200 exactly when the
 * English home links to it (a build with a data feed) and 404 when it does not; every page carries the security headers and sets no cookie by header.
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

/** The pause between retries; `SMOKE_RETRY_MS` shortens it for the script's own tests. */
const sleep = (ms) =>
  new Promise((done) => setTimeout(done, Number(process.env.SMOKE_RETRY_MS ?? ms)));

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

/** The failures of one page and its body: status, text, headers, cookies, and a home's own content. */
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
  return { failures, body };
}

/**
 * The tasks board exists only in a build with a data feed, and then the home links to it: the
 * board's pages are expected to answer 200 when the English home (`body`) has `href="/now/"`,
 * and 404 (no page at all) when it has not. Without a home body nothing is known about them.
 */
function boardPages(body) {
  if (body === null) return [];
  const linked = body.includes('href="/now/"');
  return ['/now/', '/uk/now/'].map((path) =>
    linked
      ? { path, status: 200, text: 'data-testid="board"', home: false }
      : { path, status: 404, text: 'data-testid="not-found-en"', home: false },
  );
}

/**
 * The writing section exists only in a build with a post, and then the home links to it (MP-HOME-16,
 * MP-SHELL-05): its index pages and the English feed are expected to answer 200 when the English
 * home (`body`) has `href="/writing/"`, and 404 when it has not. The Ukrainian feed exists only
 * when the Ukrainian index links it (a language with no post of its own has none, f11): that
 * index is read here, so the feed is expected exactly when it is linked. Without a home body
 * nothing is known.
 */
async function writingPages(body) {
  if (body === null) return [];
  const linked = body.includes('href="/writing/"');
  const present = [
    { path: '/writing/', status: 200, text: 'data-testid="writing-list"', home: false },
    { path: '/uk/writing/', status: 200, text: 'data-testid="writing-list"', home: false },
    { path: '/rss.xml', status: 200, text: '<rss version="2.0"', home: false },
  ];
  if (!linked) return [...present, { path: '/uk/rss.xml', status: 200, text: '' }].map(absent);
  let ukLinked = false;
  try {
    const index = await fetchPage(`${base}/uk/writing/`, 3);
    ukLinked = (await index.text()).includes('href="/uk/rss.xml"');
  } catch {
    // The page itself is checked (and reported) on its own.
  }
  const feed = { path: '/uk/rss.xml', home: false };
  return [
    ...present,
    ukLinked
      ? { ...feed, status: 200, text: '<rss version="2.0"' }
      : absent({ ...feed, status: 200, text: '' }),
  ];
}

/** The same page as one that must not exist: the 404 page, in the page's language. */
function absent(page) {
  const text = page.path.startsWith('/uk/')
    ? 'data-testid="not-found-uk"'
    : 'data-testid="not-found-en"';
  return { ...page, home: false, status: 404, text };
}

/** One page's failures; a request that cannot be made at all is a failure line, not a crash. */
async function checkSafely(page, attempts) {
  try {
    return await checkPage(page, attempts);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { failures: [`${page.path}: the request failed (${reason})`], body: null };
  }
}

const failures = [];
const first = await checkSafely(PAGES[0], 12);
failures.push(...first.failures);
const pages = [...PAGES, ...boardPages(first.body), ...(await writingPages(first.body))];
for (const page of pages.slice(1)) failures.push(...(await checkSafely(page, 3)).failures);
for (const failure of failures) console.error(failure);
if (failures.length > 0) {
  console.error(`smoke failed on ${base}: ${failures.length} problem(s).`);
  process.exit(1);
}
console.log(`smoke passed on ${base}: ${pages.length} pages, headers present.`);
