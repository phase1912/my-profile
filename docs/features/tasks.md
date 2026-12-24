# Tasks and bugs board

The owner's public tasks and bugs on one page: next, in progress and done, narrowed by app and
by kind (feature f10, plan `docs/mvp/my-profile/plans/f10-tasks.md`, inventory `MP-TASKS-01`,
`03..11`, `MP-SHELL-04`, `MP-HOME-14`). English at `/now/`, Ukrainian at `/uk/now/`. Design
`B-tasks` (desktop, dark). `MP-TASKS-02` (report a bug) is later: there is no button, because
the site has no back end.

## No feed, no page

The board is the data feed's tasks (`docs/features/feed.md`). The pages are one route with a
parameter, `src/pages/[now].astro` and `src/pages/uk/[now].astro`, whose `getStaticPaths` returns
a path only when `getFeed()` is not `null`. Without a feed Astro writes no file, so `/now/` and
`/uk/now/` answer the 404 page; the header and phone menu have no `now/` (`needsFeed` in
`src/config/nav.ts`) and the home page's tasks card (also feed-only) has no `all tasks →`. The
CI build has no feed until the owner's data repository exists, so the deployed site shows none
of it until then. `scripts/smoke.mjs` expects the board's pages to answer 200 exactly when the
English home links to `/now/`, and 404 otherwise.

## What the page shows (`src/components/tasks/`)

1. **Top** (`TasksPage`, MP-TASKS-01) — `$ issues --public`, `Tasks & bugs`, the intro. No
   `+ report a bug`.
2. **Filters** (`TaskFilters`, MP-TASKS-03, -04) — two groups of toggle buttons, `aria-pressed`:
   app (`all apps`, `budget planner`, `life planner`, `accounts`) and kind (`everything`,
   `features`, `bugs`), pill buttons 44 px high (the board draws 40). The bar is drawn `hidden`.
3. **Columns** (`TaskColumn`, MP-TASKS-05) — `next`, `in progress`, `done`, each with a dot, a
   count and its cards; side by side from 1280 px (each at least 354 px wide, so two per row
   never fit at 768 px), stacked below. Order (`boardColumns` in `src/lib/board.ts`): next by
   `openedAt`, in progress by `updatedAt`, done by `closedAt`, newest first, ties in the feed's
   order. Every task of the feed is shown.
4. **Card** (`TaskCard`, MP-TASKS-06) — the app with its dot (accent, `lilac`, `tech`), the kind
   as a pill (`bug` in the `keyword` colour), the title, the note when there is one. On `/uk/now/`
   the title and note are `titleUk` / `noteUk` when the feed has them, otherwise as written and
   marked `lang="en"` (`taskTitle`, `taskNote` in `src/lib/tasks.ts`, shared with the home's
   preview). Long words break (`wrap-anywhere`).
5. **Caption and updated** (MP-TASKS-08, -11) — the caption, then `updated dd.mm.yyyy` (the
   feed's `generatedAt` as a Warsaw day, `formatDay`, like the CV page's line) above the footer.

New tokens for the board (`tokens.css`, both themes and print): `well` (a column's ground),
`chip-on` (a pressed button's fill) and `lilac` (Life Planner's dot).

## The filters (`src/scripts/tasks-filter.ts`, MP-TASKS-03..07)

The one client script of the page, small and typed; its rules live in `src/lib/board.ts` (type
imports only, so the feed's schema does not reach the browser).

- Reads `?app=…&kind=…` from the address; an unknown value means `all`. Shows the bar.
- A press sets that group's value; both groups combine (`matchesFilter`). Cards are shown with
  the `hidden` attribute, counts are recomputed, buttons' `aria-pressed` follow. Nothing
  animates.
- A column left with no card says `nothing here for this filter` under a filter and `nothing
  here yet` without one (the same line is in the page for a column with no task at all).
- The address is replaced, not pushed (`history.replaceState`): `all` leaves its parameter out
  and other parameters (`?lang=`) are kept, so a link can be shared and a reload keeps the
  choice.
- The filter bar is `display: none` unless the head script (`head-boot.js`) has marked `<html>`
  with `data-js`: with JavaScript it takes its place from the first paint (nothing jumps when
  the script runs); without it the bar is not drawn and every card shows — no control that does
  nothing. No inline `style` or `on…` attribute is used anywhere (the CSP); the script is hashed into
  `dist/_headers` like the others.

- After each press a visually hidden `role="status"` (polite) line says what is left, from
  templates rendered into the board (`now.statusPlain`, `statusFiltered`: `Showing 1 of 6
  tasks: life planner, bugs`) and the pressed buttons' labels; never on load, never from the
  address.

## Rebuild schedule (MP-TASKS-10)

The board stays fresh because the site rebuilds nightly and on every push, which is CI's job,
not the page's: `tests/ci-workflow.test.ts` ("runs on a nightly schedule at 04:23 UTC") proves
the schedule, and `docs/features/delivery.md` describes it. `getFeed()` is read once per build
process per file (`src/lib/feed.ts`), so the header's link and the page always agree. A feed
with no task still builds the board: three columns saying `nothing here yet`.

## Words

`src/i18n/en.ts` / `uk.ts`, `now` (and `home.tasks.all`). The command and the app names are the
same in both languages.

## Tests

- `tests/board.test.ts` — the column order, the filter's parse and write, unknown values, the
  note's language; the lists equal the feed's.
- `tests/board-page.test.ts` — the page rendered by Astro's container API from
  `tests/fixtures/feed-home.json`: order, cards, Ukrainian, no report button, no JavaScript.
- `e2e/tasks.spec.ts` (criteria 1–7) and `e2e/tasks-site.spec.ts` (criteria 8–12), named by
  inventory id, on the builds `e2e/home-sites.ts` makes (with the fixture, with no feed), in
  Chromium and WebKit; `scripts/smoke.mjs` is tested in `tests/smoke.test.ts`.
