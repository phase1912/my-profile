# Home page

The page at `/` and `/uk/` (feature f8, plan `../mvp/my-profile/plans/f8-home.md`, inventory
`MP-HOME-01..18`, design board `B-home`, desktop and dark only). A visitor meets the owner, his
projects and — when the nightly feed exists — how busy the work is.

## Pages

| Address | Source |
| --- | --- |
| `/`, `/uk/` | `src/pages/index.astro`, `src/pages/uk/index.astro` → `src/components/home/Home.astro` |

The page passes `getFeed()` (`src/lib/feed.ts`, `feed.md`) to `Home`: the feed, or `null` when
none was pulled. `Home` draws, in order, each a component in `src/components/home/`:

1. `HomeHero` — the hero with `HomeCodeCard`.
2. `HomeProjects` — `01 Projects`.
3. `HomeActivity` — `02 Activity & now`, only with a feed; inside it `HomeHeatmap` and
   `HomeTasks`.

4. `HomeWriting` — `Writing` (MP-HOME-15), only with a post (below).

With no post (MP-HOME-16) the section is not drawn and the header's `writing/` is hidden.

## The hero (MP-HOME-01..07)

- The 96 px photo (Astro's image pipeline, 192 px for dense screens, a 1 px border outside it),
  `$ whoami`, the name, the role and the paragraph (`hero.intro(years)` in the dictionaries: its
  years counted from the CV, the same number as the card's, in words from five to fifteen —
  "Seven years", «Сім років» — and in digits beyond), then
  `↓ cv.pdf` and `cd projects/`, and at the right the `me.ts` card. Below about 990 px the card
  goes under the text; on a phone everything stacks: photo and prompt, name, text, buttons, card.
- `↓ cv.pdf` (MP-HOME-05) downloads the PDF of the page's language
  (`/cv/cv-bohdan-razhyk-{en,uk}.pdf`, `cv.md`). Like the CV page's button it exists only in a
  production build: the build's `cv-pdf` step prints the files and fails if any PDF link would
  lead nowhere. `cd projects/` (MP-HOME-06) is a link to `#projects`, the projects section.
- The `me.ts` card (MP-HOME-07): the owner's facts as a TypeScript object, coloured like code
  (`const` in `keyword`, strings in the accent, the years in `tech`, the comment muted). The facts
  are `ME` in `src/lib/home.ts`; `tests/home.test.ts` holds them to the CV and the project files.
  The years are counted from the CV (`yearsOfExperience`), so they grow on their own. The code is
  the same in both languages and marked `lang="en"`. It is drawn by `codeHtml`
  (`src/lib/code-block.ts`, shared with the project diagrams' `diagramHtml`): each line a block
  with a hanging indent of four glyphs, each string literal kept whole, so on a phone (and at
  990–1100 px) a long line breaks after a comma and goes on under its key.

### Motion (MP-HOME-03, -04, -17)

As the board times it: `whoami` types in six steps (0.3 s delay, 0.8 s), the cursor blinks, the
name and the role rise in at 1.2 s, the paragraph and the buttons at 1.5 s; each runs once. The
cursor stops after five blinks, so nothing on the page blinks longer than five seconds (WCAG
2.2.2); the board blinks it for ever.

Every word is in the HTML. An inline script just before the hero
(`src/scripts/motion-boot.js`, inlined by `motionBootScript()` in `src/scripts/head.ts`) marks
`<html>` with `data-motion` unless the visitor asked for reduced motion; the stylesheet animates
only under that mark and while `prefers-reduced-motion: no-preference` holds (the `animated:`
variant and `--animate-*` in `src/styles/home.css`). So with reduced motion, or without
JavaScript, everything is shown at once and nothing moves. The script runs before the hero is
parsed, so the first paint already knows; its hash reaches the CSP like the head script's
(`scripts/lib/security-headers.ts` hashes every inline script of the build).

While it types, the word is clipped to `--spacing-typed: 3.6em`, six JetBrains Mono glyphs of
0.6 em; standing still it is plain text, never clipped. Not `6ch`: the font's subset faces
(`@fontsource/*/latin-400.css` and the rest) carry no `unicode-range`, so the browser measures
`ch` on the last-declared (Cyrillic) face, which has no "0", and takes 0.5 em. The prompt must stay
six characters in both languages (a test checks).

## Projects (MP-HOME-08..11)

`01 Projects` and `ls projects/ →` (the index of the same language), then one `ProjectCard`
(`projects.md`) per project in the files' `order`, as `h3`: Budget Planner with its two App Store
images and `google play ↗` / `how it's built →`, Life Planner with its two real screenshots on
demo data, Accounts as the compact row without a link (`more` is off for a card without
screenshots, MP-HOME-11; with no link the card draws no links row, so it keeps the board's
height). The cards reuse the project files' `card.shots`; nothing is duplicated.
Screenshots load lazily.

## Activity and tasks (MP-HOME-12..14, -18)

Drawn only with a feed. Without one there is no `02` section at all — no heatmap, counts, caption
or tasks, never zeros or sample data — and the page ends with the projects.

- **Heatmap** (`HomeHeatmap`, data from `heatmapWeeks` in `src/lib/heatmap.ts`): Monday-first
  week columns from the week of the feed's `since` to the week of the feed's own day (`feedDay`:
  the day of `generatedAt` in Europe/Warsaw), at most the latest 53. One cell per day from
  `since` to that day (the newest is the feed's own day, with its commits so far); days before or
  after are empty slots. Five steps (`heatStep`): none, under
  10, under 25, under 50, 50 and more, coloured `heat-0`..`heat-4` (`tokens.css`: dark from the
  board, light GitHub's contribution greens). Each cell's native tooltip names its day in the
  page's language (`Mon 17 Aug: 12 commits`, `Пн 17 серпня: 12 комітів`, `home.activity.day`).
  Month names (`monthLabels`) stand above the column holding the month's first day, and above
  the first column shown unless the very next column starts a month (the names would overlap);
  `Mon`, `Wed`, `Fri` at the left; `less … more` under it (hidden from screen readers).
- **Every week from 768 px, no script, never a sideways scroll** (`grid-heatmap` and `heat-cell`
  in `src/styles/home.css`): one grid column per week, flowing down eight rows (the month, then
  Monday to Sunday). A week's column is the board's 18 px (a 14 px cell and its 4 px gap) and
  shrinks evenly when more weeks share the card than fit at that size, never wider; a cell takes
  14/18 of it, square, with 2/18 above and below, so cells and gaps shrink together. In the
  board's half-width card at 1280 px, 28 weeks fit at full size; 53 weeks (the cap) draw cells of
  about 7.5 px, left-aligned as drawn.
- **On a phone (below 768 px)** the latest 13 weeks (`PHONE_WEEKS`), at most at full size, with
  month names computed for those 13 (each week's label holds both names; one shows per width).
  The older weeks carry `max-md:hidden`.
- **Screen readers:** the heatmap is one `role="img"` named by the whole period's summary
  (`1,786 commits on 102 days since 18 August 2026`, `home.activity.summary`), at every width; no
  cell is a tab stop.
- **Counts** (MP-HOME-13): `activity.commits`, `pullRequests` and `activeDays`, the feed's own
  totals, in the page's number format (`1,786`, `1 786`). Then the caption (MP-HOME-18).
- **Tasks** (`HomeTasks`, MP-HOME-14, `previewTasks` in `src/lib/tasks.ts`): up to four — those in
  progress, then the next ones, the newest (opened, then updated) first within each; when fewer
  than four are open, the most recently closed fill the rest. Status in the accent (`in
  progress`), amber (`next`) or muted (`✓ done`, and `✓ fixed` for a closed bug, as the board draws
  it); the title muted when closed; the app under the title (`budget planner`, as the tasks page's
  filters name it). On `/uk/` a task shows `titleUk` when the feed has it, otherwise its title as
  written, marked `lang="en"`. A long word in a title (a path, an identifier) breaks anywhere
  (`wrap-anywhere`) rather than push the page sideways. A feed with no open and no closed task leaves the preview out; the
  heatmap stays. `all tasks →` (`home.tasks.all`, `data-testid="all-tasks"`) stands at the right
  of the `$ issues --open` prompt, a 44 px target in the page's language (`/now/` or `/uk/now/`,
  `docs/features/tasks.md`): the card exists only with a feed and so does the board, so the link
  never leads to the 404 page.

## Writing (f11, MP-HOME-15, -16)

`HomeWriting` shows the latest three posts of the page's language (`rowsFor(posts, locale)`,
`src/lib/post-list.ts`; the pages pass `await getPosts()`), as B-home draws the rows: the title at
the left (20 px, 500), the day at the right, hairlines between. A post that exists only in the
other language is listed too, with its note (`only in English` / «лише англійською») under the
title, and opens in its own language. `all posts →` leads to the index. The number is `03` after the
activity section and `02` when there is no feed. Details: `writing.md`.

## Words

Every label is in `src/i18n/en.ts` / `uk.ts` under `home` (commands and paths — `cd projects/`,
`ls projects/`, `git log --since`, `issues --open`, `me.ts` — are the same in both); the hero's
words are under `person` and `hero`; Ukrainian plurals come from `pluralUk`.

## Tests

- `tests/heatmap.test.ts` — steps, Monday-first weeks, the range's ends, month names (the whole
  range and the phone's 13 weeks), 40- and 60-week feeds and the 53-week cap, the feed's day
  across midnight, the labels and summaries in both languages.
- `tests/tasks.test.ts` — the preview's order and fill-in, `✓ fixed`, the titles' language.
- `all tasks →` is asserted in `tests/home.test.ts` and `e2e/home-feed.spec.ts` (present with a
  feed, absent without).
- `tests/home.test.ts` — the components rendered by Astro's container API with
  `tests/fixtures/feed-home.json` (the board's own day counts, made-up tasks) and with no feed;
  the `me.ts` facts against the CV and the projects, the code card's wrapping; the paragraph and
  the card counting the same years (7, and 8 a year later); a 60-week heatmap (53 weeks, 40 of
  them from 768 px only, the phone's own month names); the typing switch.
- `tests/feed-check.test.ts` — a deploy build (`DEPLOY=true` or a `SITE_URL`) refuses a
  `FEED_FILE` under `tests/` (`fixtureFeedProblem` in `scripts/lib/feed-check.ts`).
- `tests/feed-build.test.ts` — a real build with `tests/fixtures/feed-valid.json` draws the block.
- `e2e/home.spec.ts` — on `dist/`: the hero against the board at 1280 px, the motion, reduced
  motion and no JavaScript, the downloads and `cd projects/`, the projects, no writing section,
  375 / 768 / 1280 in both themes, the Ukrainian page; and the build shows the activity exactly
  when it had a feed.
- `e2e/home-feed.spec.ts` — Playwright's global setup (`e2e/home-sites-setup.ts`) builds the site
  four times into a fresh temporary folder of the run (`HOME_SITES_DIR`; the teardown deletes it,
  so overlapping runs never share builds): with the home fixture (one task title holds a long
  unbroken identifier), with no feed, and with made-up feeds of 40 and 60 weeks (`longFeed` in
  `e2e/home-sites.ts`), whatever `src/data/` holds. The spec serves each with its own `_headers`
  (CSP included): cells, steps, colours and counts, the tasks, no feed, the heatmap at every width
  (every week up to 53 from 768 px, cells of at least 6 px inside the card, the phone's latest 13
  with their own month names), the Ukrainian labels, the typing switch under the CSP.
