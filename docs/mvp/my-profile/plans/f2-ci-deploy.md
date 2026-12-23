# Foundation and CV · f2 CI and deploy

**Status:** blocked: criteria 7–10 wait for the owner's Cloudflare setup · **Epic PR:** — (issue phase1912/my-profile#1) · **Inventory:** MP-SHELL-13, 16, 19, 21 (on the real host)

## What the person can do
Every change to the site is checked by CI and, once merged, goes live on Cloudflare Pages by itself; a
pull request gets its own preview address. Visitors can write to hello@gaurastudio.com from the footer,
the site counts visits without cookies, and no public page can carry a word from the owner's private
stop list or a text that exists in only one language.

## Source
Inventory `MP-SHELL` (13, 16, 19, 21), decisions of 2026-12-23 (`../decisions.md` cards 1, 3, 5), the f1
code re-check (absolute canonical and hreflang must be required before deploy), `../stack.md` "CI and deploy".

## Scope
- Covers: MP-SHELL-13 (e-mail link), MP-SHELL-16 (the language check), MP-SHELL-19 (analytics, enabled by
  the owner on the Pages project), MP-SHELL-21 checked on Cloudflare itself; CI, deploy, stop-list check,
  security headers, absolute `canonical` / `hreflang`.
- Leaves for later: the CV content the checks will cover — f3 adds it; the data-feed commit — f6.

## Backend
None. Outside services, set up by the owner (steps in `docs/setup.md`, written in this feature):
- **Cloudflare Pages** project `bohdan-razhyk` (address `bohdan-razhyk.pages.dev` if free) — Direct
  Upload; the workflow creates it if missing. Token limited to *Account · Cloudflare Pages · Edit*.
- **Repository secrets:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `STOP_WORDS_B64` (the stop list as one
  base64 line, so GitHub's per-line masking cannot reveal entries in public logs).
- **Email Routing** for hello@gaurastudio.com → the owner's mailbox.
- **Web Analytics** switched on in the Pages project's settings (Cloudflare injects the beacon; no code).
- **Branch protection** on `main` (require CI, no direct pushes) — the owner's choice.

## Client and tooling
- **Footer:** `hello@gaurastudio.com` as a `mailto:` link with the address visible as text, both languages,
  44 × 44 touch area (as the `B-home` board draws it).
- **`npm run check:i18n`:** every dictionary key and every content entry under `src/content/` exists in
  `en` and `uk` (empty strings fail); names the missing key and file.
- **`npm run check:content`:** scans `dist/` text (HTML, XML, JSON, the PDF text later; HTML also with tags and
  soft breaks removed), `src/content/`, every tracked file of the repository and the branch's commit messages
  for the stop list; a `pre-push` / `commit-msg` hook runs it locally. The list comes from `STOP_WORDS_B64` in CI or
  `private/stop-words.txt` locally; missing in CI → fail, never skip. Matches are reported by **entry
  number, file and line — never the word itself** (CI logs of a public repository are public).
- **`SITE_URL`:** the deploy build fails without it; `canonical` and `hreflang` become absolute. The
  workflow reads the Pages project's address from Cloudflare (or a repository variable `SITE_URL` once a
  custom domain exists).
- **Security headers** in `public/_headers`: a Content-Security-Policy that allows only this site's own
  scripts plus the hashed inline head script (Astro's CSP support if it covers it) and Cloudflare's
  analytics beacon; `X-Content-Type-Options: nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`;
  `frame-ancestors 'none'`; a minimal `Permissions-Policy`; long cache for hashed assets.
- **CI** `.github/workflows/ci.yml` (pull requests and pushes): Node 24, `npm ci`, format check, lint,
  `astro check`, unit tests, i18n check, build, Playwright (Chromium and WebKit, its own preview server),
  content check. **Deploy** (same workflow, after the checks): `main` → production; a pull request from this
  repository → a preview; then a smoke test against the deployed address.

## Impact on what exists
- f1's footer gains the e-mail row (the footer grows by one row, as on the board); its tests are updated.
- `canonical` / `hreflang` change from root-relative to absolute in deploy builds only; local builds keep
  working without `SITE_URL`.
- Nothing outside this repository changes in code. The site stays on its pages.dev address; the owner's Email Routing
  step adds apex MX/SPF/DKIM records to gaurastudio.com through Cloudflare (no existing apex mail records, nothing
  collides); they live outside the monorepo's DNS-as-code until someone adds them there.

## Steps
- [ ] footer e-mail · - [ ] check scripts with tests · - [ ] `SITE_URL` rule · - [ ] `_headers` and CSP
- [ ] CI and deploy workflow · - [ ] `docs/setup.md` · - [ ] tests per criterion

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | the footer in either language | it is shown | `hello@gaurastudio.com` is a `mailto:` link with the address as its text and a 44 × 44 touch area | MP-SHELL-13 |
| 2 | a dictionary key or content entry present in one language only (or empty) | `npm run check:i18n` runs | it fails naming the key and file; with both languages it passes | MP-SHELL-16 |
| 3 | a built page containing a stop-list entry | `npm run check:content` runs | it fails with the entry's number, the file and the line, and never prints the entry | MP-SHELL-16 |
| 4 | CI without `STOP_WORDS_B64` | the content check runs | it fails with "stop list missing"; locally a missing `private/stop-words.txt` gives the same clear message | — |
| 5 | a deploy build | `SITE_URL` is missing | the build fails; with it, every page's `canonical` and `hreflang` are absolute | — |
| 6 | a pull request from this repository | CI runs | format, lint, types, unit, i18n, build, e2e (Chromium + WebKit) and content checks run; any failure fails the run; deploy runs only after all pass | — |
| 7 | a push to `main` with green checks | the workflow finishes | the site is live on the Pages address; a pull request gets a preview address | — |
| 8 | the deployed site | the smoke test runs | `/` and `/uk/` answer 200; `/no-such-page/` and `/uk/no-such-page/` answer 404 with the 404 page | MP-SHELL-21 |
| 9 | the deployed site | a page is fetched | the security headers are present; the page loads with no CSP errors in Chromium | — |
| 10 | Web Analytics switched on by the owner | a page is loaded | the beacon loads, no cookie is set | MP-SHELL-19 |
| 11 | the repository | all local checks run | they pass with no warnings; CI is green on the branch | — |

## Area documents
- `docs/features/shell.md` — the e-mail row, analytics, security headers.
- `docs/features/delivery.md` — new: CI, deploy, the checks, the stop list rule, `SITE_URL`.

## Risks and open questions
- The address `bohdan-razhyk.pages.dev` may be taken; Cloudflare then adds a suffix — the workflow reads the
  real address, nothing is hard-coded. (Project name decided by me; easy to change before the first deploy.)
- Criteria 7–10 need the owner's Cloudflare setup; until then CI runs the checks and skips the deploy with a
  clear message, and those criteria wait.

## Review
2026-12-23 · `design-reviewer` on the footer e-mail: no differences. `code-reviewer`: 5 major (token reachable by
npm code; multi-line secret masking; tracked files and commit messages not scanned; tag-split words; criterion 10
unprovable), 19 minor, 7 nits — fixed. Narrow re-check: 2 new major from the fixes (pre-push read the disk, not the
pushed commits; a failed Site job skipped Checks) — fixed: history-aware scan of committed files, added lines and
messages, an always-run "CI result" job, the stop-list check in its own job without npm. No third review (kit
rule); my own check: secrets sit only in the curl step, the deploy step and the npm-free Content step; leak tests
(A) and (B) refused by the real hooks and found in CI mode. Proof: 85 unit tests (`tests/*`), 42 e2e (21 ×
Chromium and WebKit), `check:i18n`, `check:content` (113 texts, 0 matches), actionlint, `npm audit` 0.
Criteria 7–10 need the owner's Cloudflare secrets and settings (`docs/setup.md`).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-23 | verifying → building | re-check: 2 new major (the pre-push hook read the disk, not the pushed commits — history leaks; a failed Site job skipped Checks, which GitHub treats as passing) — history-aware scan, a final always-run "CI result" job, the stop-list check in its own job without npm |
| 2026-12-23 | verifying → building | code review: 5 major (token reachable by npm code in the deploy job; multi-line secret masking can reveal the stop list; the check skipped tracked files and commit messages; tag-split words missed; criterion 10 not provable) — restructured into site / checks / deploy jobs, one build, base64 secret, repo-wide scan with hooks; design review: no differences |
