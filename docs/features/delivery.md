# Delivery: checks, CI and deploy

How a change gets checked and goes live (feature f2). The owner's one-time Cloudflare and
GitHub setup is in `../setup.md`.

## CI (`.github/workflows/ci.yml`)

Runs on every pull request, every push to `main`, every night on `main` (`schedule`, 04:23
UTC, below) and by hand (**Run workflow**), on GitHub-hosted runners; branches reach CI
through their pull request (the epic's PR is opened as a draft early). Runs of the same pull
request (or of `main`) replace each other, except on `main`, where a run is never cut short
mid-deploy (a nightly run waits behind a running one). Five jobs:

1. **Site address** — decides whether the run deploys: `main` (a push, the nightly schedule or
   a run by hand → production) or a pull request whose branch is in this repository (a
   preview), never a Dependabot run (a scheduled run is never counted as one, whichever account
   last touched the schedule), and only when `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` exist;
   otherwise it ends with the notice "Deploy skipped" (an error instead once the variable
   `DEPLOY_ENABLED` is `true`, except for Dependabot). When it deploys, it reads the Pages
   project `bohdan-razhyk` through the Cloudflare API with `curl` and creates it with production
   branch `main` if it is missing. It fails when the project's production branch is not `main`
   or it reports no `*.pages.dev` address. `SITE_URL` is the variable `SITE_URL` (a custom
   domain) when set, otherwise `https://<subdomain>.pages.dev`.
2. **Checks** — `npm ci`, `npm audit` (the site and `tools/deploy`), `format:check`, `lint`,
   `check` (astro check, TypeScript strict), Playwright install (Chromium and WebKit with their
   system packages — **before** the tests and the build: the build prints the CV PDFs with
   Chromium, and a Vitest test runs a whole deploy build), `test` (Vitest), `check:i18n`,
   `feed:pull` (the data feed from the public repository `phase1912/my-profile-data`, read
   anonymously; none yet → "no feed yet", `feed.md`), `build` (a feed that breaks its schema fails it, so nothing deploys),
   `test:e2e` (Chromium and WebKit on an iPhone screen, against its own preview server). A run that deploys builds once with `DEPLOY=true` and the real `SITE_URL`, so the
   PDFs' contacts line names that address. The built `dist/` (hidden files included, the PDFs
   in `dist/cv/` among them) is kept as the artifact `site-dist` for a day, and the PDFs' text
   the build extracted (`dist-pdf-text/`) as the artifact `pdf-text`; browser traces of failed
   tests for 7 days.
3. **Content** — the stop-list check on that same `dist/` and on the whole history the run
   adds (below). It checks out with full history, sets up Node, downloads `site-dist` into
   `dist/` and `pdf-text` into `dist-pdf-text/`, and runs `node scripts/check-content.ts`: no
   `npm ci`, no package code, and `STOP_WORDS_B64` only in that step. It also reads the branch
   name and the pull request's title and body.
4. **Deploy** — after the three. Installs only `tools/deploy` (wrangler, exact version, its own
   lockfile, `npm ci --ignore-scripts`), downloads the tested `dist/` (the CV PDFs included; the
   PDF text is not downloaded, so it never ships), refuses it if it holds
   server code (`_worker.js`, `_routes.json`, `functions/`), runs
   `wrangler pages deploy dist --branch <branch> --commit-hash <the branch's commit>`, then
   `node scripts/smoke.mjs` on the deployment address, and on `main` on `SITE_URL` too. The run
   summary lists the deployment, the branch alias and the site address.
5. **CI result** — always runs; fails unless Site address, Checks and Content succeeded and
   Deploy succeeded when the run deploys (a push to `main`, the nightly schedule, a run by hand
   on `main`, a pull request from this repository), or was skipped when it does not. It is the
   one check branch protection requires: GitHub counts a job skipped after a failed one as
   passed, so requiring the jobs one by one would let a broken run through.

Where the secrets go: the Cloudflare token only into the `curl` step of **Site address** and the
wrangler step of **Deploy**; the stop list only into the check step of **Content**. No step that
runs the site's npm dependencies (install scripts, Astro, Vite, Tailwind, tests) has either.

The secrets are repository-wide, not in a GitHub Environment: pull request previews need the
token on branches other than `main`, and pull requests from forks never receive repository
secrets, so no outside contributor's code runs with them. Anyone who can push a branch here
can read them through a changed workflow; today that is only the owner. The data feed's deploy
key (f6) is not one of them: it has write access only to `phase1912/my-profile-data`, a
separate public repository that holds no secret and has Actions turned off, and this
repository has no deploy key at all. A deploy key can push workflow files too, so in this
repository a leaked one could have reached these secrets; in the data repository it can only
change or remove the feed, which the site's schema still checks (`feed.md`).

Dependabot (`.github/dependabot.yml`) opens weekly update pull requests for the actions, the
site's packages and `tools/deploy`. They run the checks with their own copy of
`STOP_WORDS_B64` (a Dependabot secret) and never deploy.

`tests/ci-workflow.test.ts` reads this workflow and fails when Checks no longer pulls the feed
before the build, the nightly schedule is gone, or a scheduled run on `main` no longer deploys
with `CI result` requiring it (it runs the gate's and the result's own scripts with bash).

Other rules: permissions are read-only (`contents: read`); actions are pinned by commit SHA
(the version in a comment), and Dependabot bumps them; checkouts keep no credentials; branch
names, pull request text, the site address and the deployment address reach shell steps
through `env`, never inside the script text.

## The nightly build (`schedule`)

At 04:23 UTC, after the private monorepo's **Site feed** job (03:47 UTC) has pushed the feed
to `phase1912/my-profile-data`, CI runs on `main` exactly as for a push to `main`: the feed is pulled, the site
is built, checked and stop-list checked, and deployed to production, so the day's numbers and
tasks go live without a commit. GitHub runs schedules on the default branch only, so this
starts once the epic is merged. A broken feed fails Checks; the deploy is skipped and the last
good site stays live (CI result fails, so the run shows red). GitHub turns the schedule off
after 60 days without a commit to this repository (the nightly push goes to the data
repository); a commit or **Actions** → **CI** → **Enable workflow** turns it back on. How the
feed is made and checked: `feed.md`.

## The address rule (`SITE_URL`)

- `scripts/lib/site-url.ts`, read by `astro.config.mjs`. With `DEPLOY=true` the build stops
  unless `SITE_URL` is an `https://` origin (no path); with it, every page's `canonical` and
  `hreflang` links are absolute. Previews use the production address too, so their
  `canonical` links point at the real site.
- A local build needs neither variable; its links stay root-relative. The browser tests read
  the same two variables, so they pass on either build.

## Security headers (`public/_headers`)

- Cloudflare Pages reads `dist/_headers`. Every path gets a Content-Security-Policy,
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy` that turns off
  camera, microphone and geolocation. `/_astro/*` (file names carry a content hash) is cached
  for a year as `immutable`.
- The policy allows scripts and styles from the site itself, Cloudflare's analytics beacon
  (`static.cloudflareinsights.com`, reporting to `cloudflareinsights.com`), images from the
  site and `data:`, fonts from the site; no framing, no `<base>`, forms only to the site.
- Inline code is allowed by hash only, never `unsafe-inline`. After the build, the
  `security-headers` integration (`scripts/lib/security-headers.ts`) hashes every inline
  `<script>` and `<style>` in `dist/**/*.html` (the head script, the shell script Astro
  inlines, the critical style) and writes the hashes into `dist/_headers` in place of the
  `{{inline-script-hashes}}` / `{{inline-style-hashes}}` placeholders. The `cv-pdf` step runs
  before it (`astro.config.mjs` lists it first) and has already deleted the CV's print
  templates, so nothing of theirs is hashed. The build fails on a
  `style="…"` or `on…="…"` attribute (the policy would block it) and on any `_headers` line of
  2,000 characters or more (Cloudflare drops such a line, which would ship no CSP at all).
- Astro's own CSP option was not used: it writes a `<meta>` tag, which cannot carry
  `frame-ancestors`, and a second policy would only narrow the header's.
- `e2e/security-headers.spec.ts` serves `dist/` with its `_headers` close to how Pages does
  (`e2e/static-server.ts` and `scripts/lib/pages-headers.ts`, an approximation: first free
  port from 4340, path lines by Cloudflare's rule, its line and rule limits) and checks the
  headers, that no page logs a CSP violation, that the theme and language scripts still work,
  and that an unhashed inline script is blocked. MP-SHELL-19's local test injects the beacon
  tag, answers the beacon with a stand-in script and checks it loads and reports under the
  policy with no cookie; a second test proves that check fails when the beacon sets a cookie.

## Language check (`npm run check:i18n`, MP-SHELL-16)

- `src/i18n/uk.ts` against `en.ts`, key by key: a missing key, an empty string, a key only in
  Ukrainian or a value of another shape fails, naming the file and the key path.
- Every file under `src/content/` carries its language in a folder (`cv/uk/jobs.md`), its name
  (`cv/uk.json`) or the last part before the extension (`posts/hello.uk.md`). Each entry must
  exist in `en` and `uk` and must not be empty; JSON entries are also compared key by key and
  item by item (an array item missing or extra is named by its index). For the CV
  (`src/content/cv/*.json`, `SAME_FIELDS` in `scripts/lib/i18n-check.ts`) the data and name
  fields — `id`, language `code`, dates, `period`, addresses, `email`, `network`, `username`,
  `countryCode`, `careerStart`, `lastModified`, every `technologies` and `keywords` item — must
  be equal in both, so items stay in the same order; other content has no such fields yet. A file with no
  language marker is listed as language-neutral data and not compared. The CV's own schema is
  in `cv.md`.

## Stop-list check (`npm run check:content`)

- Reads what this public repository publishes, from git rather than the disk:
  - every text file in `dist/` (HTML, XML, SVG, JSON, scripts, styles, text — images and fonts
    skipped, a kind it cannot read fails). The built `_headers` is skipped: its random CSP
    hashes could hit a short entry by chance; its text is `public/_headers`;
  - every PDF in `dist/` through its text: reading a PDF needs a package and this check runs
    without npm, so the build (f5) writes each PDF's text with pdf.js to
    `dist-pdf-text/<path>.pdf.txt`, the PDF's SHA-256 on its first line, then the text of its
    pages, the addresses its links open, its title and author, and its bookmarks. The check
    scans that text under the PDF's own name (`dist/cv/cv-bohdan-razhyk-en.pdf:12`, the line of the
    extracted text) and fails when the text is missing or its hash is not the PDF's, so a stale
    or absent text never lets a PDF through unread (`scripts/lib/pdf-sidecar.ts`). A side file
    rather than text inside `dist/` keeps it out of the deploy without changing the tested
    artifact;
  - no document in git: a PDF, office or e-book file (`DOCUMENT` in
    `scripts/lib/repo-documents.ts`), or any file whose bytes start with `%PDF-` whatever its
    name, in the checked tip, in the index (local runs) or added by a commit of the range
    (renames counted as adds, so a PDF renamed in and deleted later is still seen) fails the
    check, named by where it is (`HEAD cv.pdf`, `staged …`, `commit <id> …`). Its words cannot
    be scanned, the site's PDFs are build products, and the CV copy with the phone (`npm run
    pdf:private`) must never reach this public repository;
  - every file of the commit being checked (`HEAD`, or the pushed tip), read from git's
    objects, so a word fixed only on disk is still found (binaries skipped by kind and by a
    NUL byte; `package-lock.json` included);
  - every line each commit of the range adds (`git log -p -U0`), so a word added in one
    commit and removed in the next is found in the commit that added it
    (`commit <id> <path>:<line>`), and the commits' messages;
  - locally also files changed or new on disk (`uncommitted <path>`), as an early warning;
  - in CI the branch name (it also becomes a preview host name) and the pull request's title
    and body.
- The range is `origin/main..HEAD` (CI fetches the whole history); on `main`, where that is
  empty, the last commit, so a squash-merge message is read; every commit when there is no
  `origin/main`.
- Out of reach: a pull request's title or body edited after its last push (no new run), review
  comments, and anything written on GitHub outside the repository.
- The list comes from `STOP_WORDS_B64`, one base64 line. In CI (`CI=true`) a missing or empty
  value fails with "stop list missing"; locally the git-ignored `private/stop-words.txt` is
  read, and its absence fails with the same words. The plain multi-line form is not used: the
  runner masks each line of a multi-line secret separately in every log of the job, which
  would expose short entries as `***`.
- One entry per line; blank lines and `#` lines are skipped (`\#` starts a literal `#`); an
  entry's number is its line in the list. Matching ignores case and folds typographic
  apostrophes; spaces inside an entry match any whitespace (line breaks too); an entry of up
  to four letters matches whole words only, a longer one anywhere. Markup is read three ways
  — as written with character references decoded (`&amp;`, `&#99;`, `&shy;`), with tags
  dropped, and with tags as spaces — and soft breaks (soft hyphen, zero-width characters) are
  ignored, so `Blue <em>Heron</em>` and `Zebra<wbr>corp` are found. Markdown, MDX and Astro get
  a fourth view without `*`, `_`, `` ` `` and `~` markers, so `Blue *Heron*` is found. JSON and
  scripts are read through `\uXXXX` escapes.
- A finding prints the entry number, the file (or `commit <id> message`) and the line, never
  the entry or the line's text: CI logs of a public repository are public.
- **Local guards** (`.githooks`, turned on by `npm install` through the `prepare` script,
  which sets `core.hooksPath`): `pre-commit` refuses a staged document
  (`--staged-documents`, no stop list needed); `commit-msg` checks the whole message file being written,
  git's comment lines included (with `-m "#2 …"` such a line stays); `pre-push` checks what the
  push sends — the files of the pushed tip, every line the pushed commits add and their
  messages (`--repo --tip <sha> --commits <range>`). CI can only find a word after it is public.
- **Named files only** (`--files <path…>`): reads just those files as text — no `dist/`, no
  git — with the same list and the same entry-number-only report. The private monorepo's
  `check` job runs `node scripts/check-content.ts --files feed.json` before its `push` job pushes the data
  feed, which is public the moment it lands (`feed.md`).

## Smoke test (`node scripts/smoke.mjs <url> [--analytics]`)

`/` and `/uk/` answer 200 with the name and the footer e-mail as a plain `mailto:` link showing
the address (an e-mail obfuscation rewrite fails it); `/cv/`, `/uk/cv/` and both CV PDFs
(`/cv/cv-bohdan-razhyk-en.pdf`, `…-uk.pdf`) answer 200; so do both projects indexes
(`/projects/`, `/uk/projects/`) and a project page (`/projects/accounts/`), each showing its
list or overview, and both legal pages (`/legal/`, `/uk/legal/`) with their app cards;
`/no-such-page/` and `/uk/no-such-page/`
answer 404 with the 404 page; every one carries the security headers with the script hashes
and sets no cookie by header. With `--analytics` or `ANALYTICS_ON=true` (the repository
variable, once Web Analytics is on) both homes must carry the beacon; otherwise its presence is
only logged. The first request is retried for up to a minute while a fresh deployment comes up.

## Taking something down

Cloudflare Pages keeps every deployment reachable at its own `<hash>.bohdan-razhyk.pages.dev`
address. When text must disappear, deploy the fix and then delete the older deployments in
**Workers & Pages** → **bohdan-razhyk** → **Deployments** (each one's menu → **Delete**).
