# Foundation and CV · f1 Site shell

**Status:** done · **Epic PR:** — (issue phase1912/my-profile#1) · **Inventory:** MP-SHELL-01, 02, 08, 09, 10, 12, 14, 15, 17, 18, 20, 21

## What the person can do
A visitor opens the site's address and sees its frame in the Console design: a header with the logo,
the language switch and the theme toggle, a footer with GitHub, LinkedIn and every app's legal links,
and a short home hero with Bohdan's photo, name and role. They switch between English (`/`) and
Ukrainian (`/uk/`) and between the dark and light themes, and the site remembers both.

## Source
Inventory `MP-SHELL` (boards: the header and footer of every B board; light colours from
`B-cv-desktop`, dark from `B-home`). Decisions of 2026-12-23 in `../decisions.md` (cards 3 and 4).

## Scope
- Covers: MP-SHELL-01, 02, 08, 09, 10, 12, 14, 15, 17, 18, 20 (phone header), 21 (404); the shell's words in both languages
  (part of MP-SHELL-16).
- Leaves for later:
  - MP-SHELL-06 (cv/), 07 (current section), 11 (phone menu) — f4, when the CV page gives the nav its
    first item; until then the nav shows no section, so no link is dead.
  - MP-SHELL-03 (projects/) — f8; MP-SHELL-04 (now/) — f10; MP-SHELL-05 (writing/) — f11.
  - MP-SHELL-13 (e-mail), MP-SHELL-16's checks, MP-SHELL-19 (analytics) — f2.

## Backend
None: a static site.

## Client
- **Project:** Astro (latest stable, 7.x), TypeScript strict, Tailwind CSS 4 through `@tailwindcss/vite`,
  npm, Node 24 (`.nvmrc`). Fonts self-hosted from `@fontsource` (IBM Plex Sans 400/500/600,
  JetBrains Mono 400/500/700, with Cyrillic) — no requests to Google.
- **Tokens** `src/styles/tokens.css`: CSS variables under `[data-theme="dark"]` and
  `[data-theme="light"]`, mapped into Tailwind's theme. Dark (from `B-home`): ground `#0D1117`,
  surface `#161B22`, line `#2A313C`, strong line `#3A424E`, text `#E6EDF3`, soft text `#C9D1D9`,
  muted `#9DA7B3`, accent `#5EE0A0`, blue `#79B8FF`, amber `#F2B84B`, coral `#FF9B85`. Light (from
  `B-cv-desktop`): ground `#F6F8FA`, surface `#FFFFFF`, line `#D0D7DE`, faint line `#EAEEF2`, text
  `#1F2328`, soft text `#3D444D`, muted `#59636E`, accent `#1A7F37`, blue `#0969DA`, amber `#9A6700`.
- **Layout** `src/layouts/Base.astro`: `<html lang>` and `data-theme`, title and description per
  page, `hreflang` alternates for the two languages, an inline script in `<head>` that sets the
  theme before paint (stored choice, else dark) and, on an English page, opens its Ukrainian
  twin when the stored language is `uk`.
- **Header** `src/components/Header.astro`: logo `~/bohdan-razhyk` (home of the current language),
  the nav slot fed by `src/config/nav.ts` (sections with a `ready` flag, none ready in f1),
  `en | укр` links to the same page in each language (each link carries a `?lang=` marker that the
  head script stores and removes, so a new tab counts too), the theme button (sun in dark, moon in
  light; `aria-label` says what it will do). Below 768 px the header is one row: the logo, one link
  to the other language and a borderless theme icon (MP-SHELL-20, owner 2026-12-23).
- **Footer** `src/components/Footer.astro`: `$ contact` block with GitHub and LinkedIn (new tab,
  `rel="noopener"`), legal links — Budget Planner: budget.gaurastudio.com `/privacy`, `/terms`,
  `/help`; Life Planner: family.gaurastudio.com `/privacy`, `/terms`, `/support` — and the
  copyright line. The e-mail slot comes in f2.
- **Temporary home** `src/pages/index.astro` and `src/pages/uk/index.astro`: the hero of `B-home`
  without the code card, typing or buttons (they come with epic 2) — photo, `$ whoami`, name,
  role, paragraph. Photo at `src/assets/bohdan.jpg` through Astro's image pipeline.
- **Words** `src/i18n/en.ts` and `src/i18n/uk.ts`; `uk` is typed as the same shape as `en`, so a
  missing key fails `astro check`.
- **Repository files:** `README.md` (what the site is, how to run it, and the content notice: code
  under MIT, texts, CV, photos and screenshots © Bohdan Razhyk, all rights reserved), `LICENSE`
  kept (MIT, code only), `CLAUDE.md` = `AGENTS.md` (this repo's rules from `../stack.md`),
  `.gitignore` (`node_modules`, `dist`, `private/`, `.astro`), Prettier and ESLint configs,
  `npm` scripts `dev`, `build`, `preview`, `check`, `lint`, `format:write`, `test`, `test:e2e`.
- **Tests:** Vitest for the i18n helpers (path in the other language, stored choice); Playwright
  (`e2e/shell.spec.ts`) — one test per criterion, named by its inventory id.

## Impact on what exists
- A new repository; the planning-apps monorepo, its apps and the identity service are untouched
  (nothing reads this repository).
- The legal links point at pages that exist today (checked in the code on 2026-12-23).
- No DNS change; nothing is deployed until f2.

## Steps
- [ ] project, configs, fonts, tokens · - [ ] layout, header, footer, i18n · - [ ] temporary home
- [ ] repository files · - [ ] unit tests · - [ ] a Playwright test per criterion

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | the built site | `/` opens at 1280 px | the header shows the logo, `en | укр` and the theme button; the footer shows GitHub, LinkedIn, both apps' legal links and the copyright line; the nav shows no section | MP-SHELL-01, 12, 18 |
| 2 | any page in either language | the logo is clicked | the home page of the same language opens | MP-SHELL-02 |
| 3 | a fresh browser with no stored choice | any page opens | it renders dark from the first paint (no light flash), `data-theme="dark"` | MP-SHELL-10 |
| 4 | the dark theme | the theme button is pressed | the page turns light, the button's icon and label change; after a reload and on another page it is still light | MP-SHELL-09 |
| 5 | `/` in English | `укр` is clicked | `/uk/` opens with Ukrainian words and `<html lang="uk">`; `укр` is marked current | MP-SHELL-08 |
| 6 | Ukrainian chosen earlier | `/` is opened again | `/uk/` opens; clicking `en` then stores English and `/` stays English | MP-SHELL-08 |
| 7 | the footer | a legal or profile link is checked | each points at its address (BP `/privacy`, `/terms`, `/help`; LP `/privacy`, `/terms`, `/support`; github.com/phase1912; the LinkedIn profile) and opens in a new tab with `rel="noopener"` | MP-SHELL-14, 15 |
| 8 | both themes, both languages | `/` and `/uk/` open at 375, 768, 1280 px | no sideways scroll; every header and footer control is at least 44 × 44 px | MP-SHELL-17 |
| 9 | the temporary home | it opens in each language | the photo, `$ whoami`, name, role and paragraph show in that language; no link leads nowhere | MP-SHELL-02 (frame) |
| 10 | a 375 px phone | any page opens | the header is one row: `~/bohdan-razhyk`, one link to the other language, a borderless theme icon | MP-SHELL-20 |
| 11 | an unknown address under `/` or `/uk/` | it is opened | one 404 page with an English and a Ukrainian block, each linking its home, served with status 404 and `noindex` | MP-SHELL-21 |
| 12 | the repository | `npm run lint`, `npm run check`, `npm test`, `npm run test:e2e` (Chromium and WebKit) run | all pass with no warnings | — |

## Area documents
- `docs/features/shell.md` — new: the frame, themes, languages, the nav's `ready` rule, the legal links.

## Risks and open questions
- Theme flash on slow devices — the inline head script runs before CSS paints; tested by criterion 3.
- Stored choices blocked (private mode) — the site falls back to dark and English without errors.
- Decided by me, to revisit: the nav shows only ready sections (no dead links); the temporary home has
  no buttons until the CV page and PDF exist.

## Review
2026-12-23 · `code-reviewer` (first pass: 1 blocking — commit e-mail, fixed in the repository's git config;
3 major — touch-target widths, the size test, no 404; 14 minor; 11 nits) and `design-reviewer` (6
differences — column width, phone header, footer columns, photo border, line heights, target widths).
All fixed; the owner decided the footer and the phone header (card 5). Narrow re-checks by fresh agents:
code — nothing blocking or major left (canonical, the 404's `aria-current`, the logo test fixed after);
design — all six fixed, two side effects (switch spacing, 404 links and border) fixed after. Left as decided:
the Ukrainian footer wraps at 768 px; the 404 is one bilingual page. Proof: `e2e/shell.spec.ts` (15 tests ×
Chromium and WebKit, 30 passed), `tests/*.test.ts` (31 passed), lint / `astro check` / Prettier clean,
`npm audit` 0. Reports: `~/Library/Caches/my-profile-design/reviews/f1-*.md` (outside git).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-23 | building → verifying | review fixes done; criterion 11 is one bilingual 404 page (a per-language 404 needs Cloudflare's own lookup, not testable with astro preview) |
| 2026-12-23 | verifying → building | reviews: 1 blocking (commit e-mail — fixed in git config), 3 major (touch-target widths, the size test, no 404), design differences (width 1200, phone header, footer columns, photo border, line heights); owner answered footer and phone header (card 5); criteria 10–12 added |
| 2026-12-23 | building → building | built on Astro 5.18; `npm audit` showed 9 advisories (1 critical) fixed only in Astro 7 — the plan's "5.x" was wrong; upgrading to 7.x before verifying |
