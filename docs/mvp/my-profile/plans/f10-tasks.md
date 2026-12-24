# Tasks and writing · f10 Tasks and bugs board

**Status:** done · **Epic PR:** phase1912/my-profile#7 · **Inventory:** MP-TASKS-01, 03..11; MP-SHELL-04; MP-HOME-14 (`all tasks →`)

## What the person can do
Anyone opening `now/` (or `/uk/now/`) sees the owner's public tasks and bugs on one board — next, in progress,
done, each with its count — and narrows it by app and by kind. The board is the nightly feed's tasks; the page
says when they were last refreshed. From the home page, `all tasks →` leads here.

## Source
- Design: `B-tasks` (desktop, dark) → inventory MP-TASKS-01..11; the header's `now/` item (MP-SHELL-04).
- Owner: card 2 (the monorepo sends the data), MP-TASKS-02 report a bug — later (2026-12-23); the footer decision
  of 2026-12-23 (`updated <date>` above the footer).
- Data: f6's feed (`getFeed()`, `docs/features/feed.md`): every issue labelled `public`, open or closed as completed,
  up to 300; `titleUk`/`noteUk` when the issue has them.

## Scope
- Covers: MP-TASKS-01, 03..11, MP-SHELL-04, and MP-HOME-14's `all tasks →` link.
- Later: MP-TASKS-02 (report a bug — no button now).

## Decisions (mine, 2026-12-24, to revisit)
- **No feed, no page:** without a feed `/now/` and `/uk/now/` are not built (they answer the 404 page), the header
  has no `now/` and the home page no `all tasks →` — the same rule as the home's activity block. The CI build
  has no feed until the owner's data repository exists, so the deployed site shows none of it until then.
- **Columns:** next (newest opened first), in progress (latest updated first), done (latest closed first); every
  task of the feed is shown — the owner marks only a few public. Each column's count follows the filters.
- **Filters:** two groups of toggle buttons (`aria-pressed`), app and kind, combined; one choice per group, `all
  apps` / `everything` by default. The choice is kept in the address (`?app=life-planner&kind=bug`, replaced, not
  pushed) so a link can be shared and a reload keeps it; unknown values are ignored. The tasks filters are the
  client script the repo's rules allow; without JavaScript every card shows and the filter bar is not drawn (no
  dead controls). Filtering is instant (nothing animates).
- **Announced:** each filter change is announced to screen readers by a short polite status line ("showing 2 of
  6 tasks"); the first load is not announced. The filter bar takes its place from the first paint when JavaScript
  runs, so the board never jumps (code review, 2026-12-24).
- **Zero tasks:** a feed with no task still builds the board; its three columns say "nothing here yet".
- **Empty states:** a column with nothing under the current filters says so ("nothing here for this filter";
  with no filter, "nothing here yet"), in both languages.
- **Card:** app, kind, title, note — title and note in Ukrainian on `/uk/now/` when the feed has them, otherwise as
  written; long words wrap.
- **Updated:** `updated dd.mm.yyyy` above the footer is the feed's `generatedAt` as a day in Europe/Warsaw, like the
  CV page's updated line.
- **Phone:** the board is desktop only; on a phone the columns stack (next, in progress, done), the filter groups
  wrap, every button is a 44 px target. Light theme from the tokens.

## Backend
None.

## Client
- `src/pages/now.astro` and `src/pages/uk/now.astro` (or one route that is only generated with a feed); components
  in `src/components/tasks/`; the filters script in `src/scripts/`; words in `en.ts`/`uk.ts`.
- `src/config/nav.ts`: `now/` is ready exactly when the build has a feed; the home's tasks preview gains
  `all tasks →` under the same condition.
- Reuse f8's task helpers (`src/lib/tasks.ts`: labels, titles) and the feed test builds (`e2e/home-sites*.ts`).

## Impact on what exists
- The header changes on every page when a feed exists: shell tests, the epic 1 and 2 sweeps run again.
- The home's tasks preview (f8) gains its link: `home.spec`/`home-feed.spec` assert it now appears with a feed.
- The CSP: a new client script; its hash must reach `_headers` like the others; the smoke and CSP page lists gain
  `/now/` only when the build has a feed.

## Steps
- [x] page, board and cards · - [x] filters and the address · - [x] nav and `all tasks →` · - [x] Ukrainian
- [x] a test per criterion · - [x] docs

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | a feed, `/now/` at 1280 px, dark | it opens | it matches `B-tasks`: prompt, title, intro, both filter groups, three columns with counts, cards, the caption, `updated <date>`; no `+ report a bug` | MP-TASKS-01, 05, 06, 08, 11 |
| 2 | the board | `life planner` is pressed | only Life Planner's cards show, the button reads as pressed, the counts follow | MP-TASKS-03 |
| 3 | `life planner` pressed | `bugs` is pressed | only Life Planner's bugs show; `all apps` and `everything` bring every card back | MP-TASKS-04 |
| 4 | a filter that leaves a column empty | it is applied | that column says there is nothing here for this filter | MP-TASKS-07 |
| 5 | a filter chosen | the page is reloaded or its address opened elsewhere | the same filter is applied; unknown values in the address are ignored | MP-TASKS-03, 04 |
| 6 | no JavaScript, or reduced motion | the page loads | without JavaScript every card shows and no filter bar is drawn; nothing animates either way | MP-TASKS-03..05 |
| 7 | the feed's tasks | the page is built | each column in its order; on `/uk/now/` titles and notes in Ukrainian where the feed has them | MP-TASKS-05, 06, 09 |
| 8 | no feed | the site is built | no `/now/` page, no `now/` in the header, no `all tasks →` on the home page | MP-TASKS-09, MP-SHELL-04, MP-HOME-14 |
| 9 | a feed | `now/` in the header or `all tasks →` on the home page is pressed | the board opens in the same language; `now/` is marked current there | MP-SHELL-04, MP-HOME-14 |
| 10 | 375 / 768 / 1280 px, both themes | the page opens | columns stacked on a phone, no sideways scroll, 44 px targets | MP-TASKS-01..08 |
| 11 | `/uk/now/` | it opens | every word Ukrainian except names, app names in the cards' code style and commands | MP-TASKS-01..11 |
| 12 | the repository | all checks run | pass with no warnings, Chromium and WebKit; epic 1 and 2 scenarios stay green | MP-TASKS-10 |

## Area documents
- `docs/features/tasks.md` (new); `docs/features/feed.md` (its second reader); `docs/features/home.md`
  (`all tasks →`); `docs/features/shell.md` (`now/`).

## Risks and open questions
- None open; the report-a-bug button stays out until there is a back end.

## Review
- Design (2026-12-24): matches `B-tasks` by measurement; 1 minor — the intro's wording — restored to the board's.
  The 44 px filter buttons (board 40) and the CV-style `updated` line are intended.
- Code (2026-12-24): 1 major — filter changes were not announced to screen readers — fixed with a polite status
  line; minor: the filter bar's layout shift, a re-parsed query in the click handler, a mislabelled test id, the
  smoke script's uncaught throw, `getFeed()` re-reads, the zero-task feed untested — all fixed. Re-check:
  `differences: 0`.

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | todo → planned | epic 3 started |
| 2026-12-24 | planned → building | issue #6, PR #7 |
| 2026-12-24 | verifying → building | code review: no live region |
| 2026-12-24 | building → done | re-check clean |
