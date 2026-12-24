# Home, projects and legal · f7 Project pages and the projects index

**Status:** done · **Epic PR:** phase1912/my-profile#4 · **Inventory:** MP-PROJECT-01..11, MP-PROJECTS-01,
MP-SHELL-03

## What the person can do
A visitor opens `projects/` from the header and sees the owner's three projects — Budget Planner, Life Planner
and Accounts — each with its status, a short text, its stack and real screenshots. Each opens a page that tells
what the project does, how it is built, its milestones and where its privacy policy, terms and support live.
Everything is in English and Ukrainian.

## Source
- Design: `B-project` (Budget Planner page); `B-projects`, `B-project-life-planner`, `B-project-accounts`
  (drawn on the canvas on 2026-12-24 on that template, canvas version `1798102651-e08e`; their facts come from
  the owner's notes and the monorepo's docs, summarised in `decisions.md`).
- Inventory: MP-PROJECT-01..11, MP-PROJECTS-01, MP-SHELL-03.
- Owner: card 2 item 2 (Life Planner screenshots are real, on demo data), card 2 item 3 (undrawn pages on the
  templates), card 4 item 1 (Budget Planner's "delete my data" opens its Help page), card 5 (full footer).

## Scope
- Covers: `/projects/`, `/projects/budget-planner/`, `/projects/life-planner/`, `/projects/accounts/` and their
  `/uk/` twins; the header's `projects/` item; real Life Planner screenshots on demo data.
- Leaves for later: the home page's project list — f8 (it reuses this feature's project data and card).

## Decisions (mine, 2026-12-24, to revisit)
- **Content:** one JSON file per project and language in a `projects` content collection
  (`src/content/projects/<lang>/<slug>.json`), checked by a zod schema and by `check:i18n` (same structure,
  links, dates and stack in both languages) — adding a project adds its pages (MP-PROJECT-11). The order of the
  index comes from a field, not from file names.
- **Phone:** the boards are desktop only; on a phone every block stacks in one column in the design's order,
  screenshots side by side and scaled, the facts as label over value — the same rules as the CV page's phone
  layout. Checked at 375, 768 and 1280 px.
- **Footer:** the full footer on every page (card 5), not the boards' short one; the page's own `← all projects`
  (`← home` on the index) sits above it.
- **Screenshots:** Budget Planner — the owner's Google Play store images (MP-PROJECT-03) on its page and the
  App Store images on the index (as on the home board); they are English and shown on both language versions.
  Life Planner — captured from the real Life Planner web app on fictional demo data (no real person, family or
  account), at phone size, by running its frontend from a temporary checkout of the monorepo with its API
  answered by demo fixtures in the browser (no server, no database, nothing of the owner's); the frames on the
  boards are filled with these. Accounts has no screens: its text diagram stays. Images go through Astro's image
  pipeline (sized, modern formats, lazy below the fold, `alt` in both languages).
- **Public wording:** the Accounts page names security properties in general words only (no algorithms,
  lifetimes or retention periods). Life Planner's store labels read "soon" until a listing is live.

## Backend
None.

## Client
- Content: `src/content/projects/{en,uk}/{budget-planner,life-planner,accounts}.json`; schema in
  `src/content.config.ts`; a loader in `src/lib/` that returns a language's projects in order.
- Pages: `src/pages/projects/index.astro`, `src/pages/projects/[slug].astro` and their `/uk/` twins.
- Components (`src/components/projects/`): the project card (shared with f8), hero with store links, facts,
  features grid, stack chips with the `tree` block, milestones, the legal row (or Accounts' policy line),
  breadcrumb.
- Nav: `projects/` turns `ready` (MP-SHELL-03); current on the index and every project page.
- Words: new keys in `en.ts` and `uk.ts` for every label; project texts in the content files. I translate,
  the owner reads.

## Impact on what exists
- Callers: the header nav (`src/config/nav.ts`) gains a ready section — every page's header changes, so the
  shell's tests and the epic 1 scenarios (`e2e/epic1.spec.ts`, its sweep reads the pages from `dist/`) run
  again and must stay green; the sweep picks up the new pages by itself.
- `check:i18n` learns the new collection; `check:content` scans the new pages and the images' `alt`.
- Budget Planner's and Life Planner's legal pages are only linked to; their addresses are the ones in
  `decisions.md` ("Found in the code").
- Life Planner's checkout is temporary and read-only for the screenshots; nothing is pushed to the monorepo,
  and its main folder is never touched.

## Steps
- [x] Life Planner screenshots on demo data · - [x] content and schema · - [x] pages and components · - [x] nav
- [x] Ukrainian texts · - [x] a test per criterion · - [x] docs

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | any page | the header is shown | `projects/` is in the nav and current on the index and the three project pages, in both languages | MP-SHELL-03 |
| 2 | `/projects/` at 1280 px | it opens | the three projects as on `B-projects`: status, name, text, stack, links, screenshots; each `how it's built →` opens its page | MP-PROJECTS-01 |
| 3 | `/projects/budget-planner/` at 1280 px | it opens | the page matches `B-project`: breadcrumb, hero, two Google Play screenshots, facts, six features, how it's built with chips and tree, milestones, legal row | MP-PROJECT-01..07 |
| 4 | Budget Planner's page | `google play ↗` and the legal links are pressed | the store page opens in a new tab; privacy, terms, support open budget.gaurastudio.com `/privacy`, `/terms`, `/help`; "delete my data" opens `/help`; `app store — soon` is a label, not a link | MP-PROJECT-02, 08 |
| 5 | the breadcrumb and `← all projects` | they are pressed | the projects index opens in the same language | MP-PROJECT-01, 09 |
| 6 | Life Planner's and Accounts' pages | they open | they follow their boards; Life Planner's legal links open family.gaurastudio.com `/privacy`, `/terms`, `/support`, `/delete-account`; Accounts shows its policy line with both apps' privacy links | MP-PROJECT-10 |
| 7 | the Life Planner screenshots | they are inspected | they are the real app's screens with fictional demo data only (no real names, e-mails or addresses), as files in the repository with a note of how they were made | MP-PROJECT-10, MP-HOME-10 |
| 8 | a new JSON file for a fourth project in both languages | the site builds | its card appears on the index and its page exists; a file in one language only fails `check:i18n` | MP-PROJECT-11 |
| 9 | a 375 px phone, either theme | each of the four pages opens | one column, no sideways scroll, touch targets at least 44 px, screenshots scaled | MP-PROJECT-01..10 |
| 10 | `/uk/projects/…` | it opens | every word is Ukrainian except names and stack; the language switch leads to the twin | MP-PROJECT-01..10 |
| 11 | the repository | all checks run | pass with no warnings, Chromium and WebKit; the epic 1 scenarios stay green | — |

## Area documents
- `docs/features/projects.md` (new): the content files, the pages, the screenshots and how to add a project.
- `docs/features/shell.md`: `projects/` is ready.

## Risks and open questions
- Life Planner's frontend may need more of its API answered than a fixture can give cheaply; if a screen
  cannot be shown honestly with demo fixtures, I stop and ask rather than draw a mock.
- "Made for families living in Poland" on Life Planner's board reflects its planned store name; the owner may
  want it removed before the listing is live (listed for him).

## Review
2026-12-24 · `code-reviewer`: 2 major (7.6 MB of PNGs headed for public history; where Life Planner keeps its session
named in the doc), 9 minor, 10 nits — fixed (six 720-px JPEGs, 829 KB). `design-reviewer`: 9 differences (Lists
shot cut mid-page, nav colour, back-line rule, diagram colour and focus, Ukrainian line breaks, the phone menu's
sliver) — fixed or settled in `decisions.md`; Lists retaken from the top. Re-checks: code 19 of 21 fixed, the rest
fixed by me (chips confirmed as the app's own, diagram label, image test, docs); design all fixed; accepted: the
Today shot shows the app's own translucent tab bar, and on a phone the diagram's scroll fade overlaps the right edge
of its focus ring. Life Planner's "how it's built" text names Swift on the iPhone and Java on Android (a fact fix
over the board). Proof: `e2e/projects.spec.ts`, `e2e/projects-detail.spec.ts`, `e2e/projects-layout.spec.ts`,
`e2e/nav.spec.ts`, `tests/projects*.test.ts`, `tests/project-shots.test.ts`, `tests/typeset.test.ts`,
`tests/i18n-check.test.ts`; 343 unit, 134 e2e.

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | verifying → done | re-checks clean; last small fixes by me |
| 2026-12-24 | verifying → building | code review: 2 major (7.6 MB of PNGs for public history; a session detail in the doc) + minors; design review: 9 differences (Life Planner Lists shot cut mid-page, nav colour, back-line rule, diagram cue, Ukrainian line breaks) — decisions recorded, fixes and a retake under way |
