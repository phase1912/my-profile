# Home, projects and legal · f8 Home

**Status:** done · **Epic PR:** phase1912/my-profile#4 · **Inventory:** MP-HOME-01..18

## What the person can do
A visitor landing on `/` (or `/uk/`) meets the owner: his photo, `$ whoami` typing itself, his name, role and a
short paragraph, the CV download and a code card with his facts. Below, his three projects with real
screenshots lead to their pages, and an activity block shows the commit heatmap since 2026-08-18, the counts
and the next public tasks from the nightly feed.

## Source
- Design: `B-home` (desktop, dark) → inventory MP-HOME-01..18. The heatmap's colour steps and day labels come
  from the board's logic: Monday-first weeks, five steps (none, under 10, under 25, under 50, 50 and more),
  each cell labelled "Mon 17 Aug: 12 commits".
- Owner: card 2 (feed; real Life Planner screenshots; no posts at launch → the writing section is not shown),
  card 5 (full footer); "motion is a feature" (the typing and rising stay; reduced motion turns them off).
- Data: f6's feed (`getFeed()`), f7's project content and card.

## Scope
- Covers: MP-HOME-01..14, 17, 18; MP-HOME-15/16 as "not shown while there are no posts".
- Leaves for later: `all tasks →` appears when the tasks page exists (f10); the writing list with the first post
  (f11 / the owner's post).

## Decisions (mine, 2026-12-24, to revisit)
- **No feed, no block:** without a feed the activity block (heatmap, counts, caption) and the tasks preview are
  not drawn at all — no zeros, no sample data (epic scenario 4). With a feed whose task list has no open task
  the preview is left out; the heatmap still shows.
- **Tasks preview:** up to four tasks: in-progress first, then next, newest first within each; if fewer than four
  are open, the most recently closed fill the rest: a closed bug marked `✓ fixed` (as the board draws it), any
  other closed task `✓ done`. Titles in the page's language when the feed has a Ukrainian text, otherwise as
  written; long titles wrap. The app sits on a second muted line under the title (rows 72 px, the card keeps
  the board's height) — changed in the build, 2026-12-24.
- **Heatmap width:** from 768 px it shows every week since 2026-08-18 up to 53 weeks (then the latest 53) in the
  board's half-width card: cells keep the board's size while the weeks fit and shrink when there are more; on a
  phone the latest 13 weeks with their own month names. Never a sideways scroll. The day label is each cell's
  native tooltip and its accessible name is a summary ("1,270 commits on 102 days since 18 August 2026"); cells
  are not tab stops. Day labels follow the page's language.
- **Motion:** `$ whoami` types once on load, then name, role and paragraph rise in once; the cursor blinks five
  times, then stays solid (nothing blinks longer than five seconds, WCAG 2.2.2). With
  `prefers-reduced-motion` everything is shown at once, nothing moves (MP-HOME-17). Without JavaScript the text
  is simply there (the typing script only animates what the HTML already holds).
- **Screenshots:** Budget Planner — the owner's App Store store images (as drawn); Life Planner — f7's two real
  screenshots on demo data. Same images in both languages.
- **Phone:** the board is desktop only; on a phone the hero stacks (photo, prompt, name, text, buttons, then the
  code card), projects stack one per row with screenshots side by side, the heatmap fits its width. Light theme
  from the tokens (the board is dark only).
- **Writing:** the section and the `writing/` nav item stay hidden until a post exists.

## Backend
None.

## Client
- `src/pages/index.astro` and `src/pages/uk/index.astro` replace today's placeholder home.
- Components (`src/components/home/`): hero (photo, typed prompt, buttons), code card, projects list (reuses
  f7's card), activity (heatmap, counts, caption), tasks preview.
- Script: the typing animation in `src/scripts/` (allowed by the repo's rules), honouring reduced motion.
- Heatmap colour steps as tokens in `src/styles/tokens.css` for both themes.
- Words: every label in `en.ts`/`uk.ts`; the hero paragraph and code-card facts in both languages (I translate,
  the owner reads).

## Impact on what exists
- The home page today is f1's placeholder: its tests (shell, epic 1 scenarios that walk `/`) must stay green or
  change with a reason; the epic 1 sweep reads every page from `dist/`.
- `getFeed()` gets its first reader: the content check now scans task titles drawn on the page.
- The CSP: the typing script is a new inline or bundled script — its hash must reach `_headers` like the others.

## Steps
- [x] hero and typing · - [x] code card · - [x] projects list · - [x] activity and tasks from the feed
- [x] Ukrainian · - [x] a test per criterion · - [x] docs

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | `/` at 1280 px, dark | it opens | the hero matches `B-home`: 96 px rounded photo, `$ whoami`, name, role, paragraph, `↓ cv.pdf`, `cd projects/`, the `me.ts` card | MP-HOME-01, 02, 07 |
| 2 | the page loads with motion allowed | it is watched | `$ whoami` types once with a blinking cursor, then name, role and paragraph rise in once | MP-HOME-03, 04 |
| 3 | `prefers-reduced-motion: reduce` (or no JavaScript) | the page loads | everything is shown at once; no animation runs | MP-HOME-17 |
| 4 | the hero | `↓ cv.pdf` and `cd projects/` are pressed | the PDF of the page's language downloads; the page moves to the projects section | MP-HOME-05, 06 |
| 5 | the projects section | it is shown | Budget Planner (status, text, stack, `google play ↗`, `how it's built →`, two screenshots), Life Planner (two real screenshots), Accounts; `ls projects/ →` opens the index | MP-HOME-08..11 |
| 6 | a valid feed | the page is built | one cell per day since 2026-08-18 in five steps, each named "day: n commits"; commits, pull requests and active days equal the feed's; the caption under it | MP-HOME-12, 13, 18 |
| 7 | the feed's tasks | the page is built | up to four tasks in the stated order with their status and app; no `all tasks →` until the tasks page exists | MP-HOME-14 |
| 8 | no feed | the page is built | no activity block, no tasks preview, no zeros; the rest of the page is whole | MP-HOME-12..14 |
| 9 | no posts | the page is built | no writing section and no `writing/` nav item | MP-HOME-15, 16 |
| 10 | 375 / 768 / 1280 px, both themes | the page opens | no sideways scroll; touch targets at least 44 px; the heatmap fits its width | MP-HOME-01..14 |
| 11 | `/uk/` | it opens | every word is Ukrainian except names, stack and the code card's code; day labels in Ukrainian | MP-HOME-01..18 |
| 12 | the repository | all checks run | pass with no warnings, Chromium and WebKit; epic 1 scenarios stay green | — |

## Area documents
- `docs/features/home.md` (new).
- `docs/features/feed.md`: its first reader.

## Risks and open questions
- The hero paragraph names the day job (AllVue, as on the board and the CV); no internal project or team names.

## Review
- Design (2026-12-24): 0 differences above minor, 5 minor — the code card's split strings and the Accounts card's
  empty links row fixed; the comment colour (muted token, as f7) and the Life Planner Today capture kept; the
  newest cell stays the feed's own day, 17 Aug an empty slot.
- Code (2026-12-24): 4 major (long task titles scrolled sideways, the heatmap held ~28 weeks, the hero's years
  written by hand, shared e2e temp builds) and 9 minor — all fixed. Narrow re-check: `differences: 0`; left minor:
  once the feed passes ~40 weeks the forced first month name can touch the next one at 1024 px, and 53 weeks give
  ~5.7 px cells at 1024–1050 px (decisions.md).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | planned → building | f7 committed |
| 2026-12-24 | verifying → building | code review: 4 major; the heatmap rule, `✓ fixed`, the task rows and the cursor written into the decisions |
| 2026-12-24 | building → done | re-check clean |
