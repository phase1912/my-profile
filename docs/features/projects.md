# Projects: the index and the project pages

The owner's projects (feature f7, inventory `MP-PROJECTS-01`, `MP-PROJECT-01..11`, `MP-SHELL-03`):
`/projects/` lists them as cards, and every project has a page at `/projects/<slug>/`, both in
English and under `/uk/`. Each project is one JSON file per language; adding a project adds its
card and its pages.

## Pages

| Address | Source | Design |
| --- | --- | --- |
| `/projects/`, `/uk/projects/` | `src/pages/projects/index.astro`, `src/pages/uk/projects/index.astro` → `ProjectsIndex` | `B-projects` |
| `/projects/<slug>/`, `/uk/projects/<slug>/` | `src/pages/projects/[slug].astro`, `src/pages/uk/projects/[slug].astro` → `ProjectPage` | `B-project` (Budget Planner), `B-project-life-planner`, `B-project-accounts` |

The boards are on the design canvas (version `1798102651-e08e`; copies are kept outside the
repository). Every page has its twin in the other language, the header's `projects/` is current
on all of them, and the full footer closes each page, with the page's own line above it:
`← home` on the index, `← all projects` on a project page.

### The index (`ProjectsIndex`)

`$ ls projects/`, the title `~/projects` (a path, the same in both languages, like the
breadcrumb), its line, then one `ProjectCard` per project in the files' `order`, and `← home`.
Only the first card's screenshots load at once.

### The project card (`ProjectCard`, shared with the home page in f8)

Status (`●` accent while `live`, `◐` amber `progress` while in development; the mark is hidden
from screen readers), name, `summary`, the stack line (`card.stack` joined by ` · `), a link per
store that has a `url` (`google play ↗`, new tab) and `how it's built →` to the page (a screen
reader hears `how it's built: Budget Planner`, so the cards' links differ), beside the two
`card.shots`. A project with no card screenshots (Accounts) gets the compact card: smaller name,
the stack at the right. Props: `level` (2 on the index, 3 under a section heading), `more`
(whether to link the page), `eager` (the first card on a page).

### A project page (`ProjectPage`)

In order, each a component in `src/components/projects/`:

1. `ProjectBreadcrumb` — `~/projects / <slug>`: the first part opens the index of the same
   language; the second is the page (`aria-current`).
2. `ProjectHero` — `status.long`, the name, `tagline`; at the right a store with a `url` is an
   accent button that opens the store in a new tab, a store without one a dashed label
   (`app store — soon`), never a link. A project without stores shows none.
3. `ProjectOverview` — the page's two screenshots (`media.kind: "screenshots"`) or, for a
   project without screens, its text diagram (`media.kind: "diagram"`, `$ cat flow.txt`, one
   `label` for screen readers), beside `ProjectFacts` (`$ cat facts.yaml`, label over value).
   Below 768 px the diagram scrolls sideways inside its card; a fade at its right edge (surface
   to transparent) says so, and its focus ring is drawn 2 px inside it, so nothing clips it.
4. `ProjectFeatures` — `01 What it does`: the features as cards, as many 300 px columns as fit.
5. `ProjectBuilt` — `02 How it's built`: `built.text`, the stack chips, and a card that draws
   `built.tree` like `tree` output: the slug, then each name after `├── ` (`└── ` for the last),
   padded to `built.column` characters, and its note. Its prompt follows `built.listing`:
   `tree` — `$ tree <slug> -L 1`, only when the names are the project's real top-level folders
   (Life Planner); `parts` — `$ cat parts.txt`, a list of the project's parts drawn the same
   way (Budget Planner, whose real folders are not shown, and Accounts, whose folder in the
   monorepo has another name and whose .NET rewrite lives elsewhere). Each note wraps in its own
   column, so a narrow screen never breaks the drawing.
6. `ProjectMilestones` — `03 Milestones`: a 2 px accent rule per dated step, a dashed one for
   the step ahead (`date: null`, printed `next` / `далі`). Dates print as `08.2026`,
   `16.11.2026` in both languages.
7. `ProjectLegal` + `LegalLinks` — `$ legal --app <slug>` and the app's own pages, each in a new
   tab, in a list named like the footer's (`Budget Planner: legal pages`); with a `note`
   (Accounts, which has no pages of its own) the note stands above the links to the apps'
   policies, in a list named "The apps' privacy policies".
8. `BackLine` (`src/components/BackLine.astro`) — `← all projects`.

Every outside link (stores, legal pages) opens in a new tab with `rel="noopener"` and says so
to screen readers, as in the footer.

### The back line

As the boards' short footer draws it: a 1 px `line` rule 56 px under the last block (on the
index, under the list's 8 px padding), the link 24 px under the rule, 24 px of space, then the
full footer with its own rule.

### Typesetting

Every running text the pages lay out (titles, paragraphs, facts, features, notes, link names) goes through
`typeset` (`src/lib/typeset.ts`), in both languages; short labels such as store labels and stack chips are too
short to break and skip it:
the space before `—` or `–` becomes a non-breaking one, so no line starts with a dash, and
product names (`Budget Planner`, `Life Planner`, `Budget Agent`, `Google Play`, `App Store`,
`Google Cloud`, any letter case) are held together with a non-breaking space. The content files
keep ordinary spaces.

## Layout

At 1280 px the blocks stand as the boards draw them. The boards size boxes by their content
(`content-box`) while the site uses `border-box`, so the flex utilities in `global.css` add a
padded box's padding and border to its basis (screenshots `2 1 570px`, facts `1 1 350px`,
Accounts' diagram `2 1 522px`, tree `1 1 442px`, a card's screenshot `1 1 142px`), and the
card's hairline sits outside the picture.

Below 768 px (not drawn; the CV page's phone rules): every block in one column in the boards'
order — hero text, stores, screenshots, facts, features, text, chips, tree, milestones, legal
row; the screenshots stay side by side and shrink (the 180 px minimum applies from 768 px); the
cards' and the screenshot card's padding is 20 and 16 px; the Accounts legal note and links
align left. Every link is at least 44 px tall (`min-h-11`, or the `hit-area` utility on the
breadcrumb and the back line).

New tokens: the colour `progress` (dark `#F2B84B` from the boards; light `#9A6700`, not drawn,
4.6:1 on the light ground), the type `text-project`, `text-page-title`, `text-tagline`, the
tracking `title` and `prompt`, the line heights `stack` (1.7) and `code` (1.85), the radii
`card` (14 px) and `shot` (18 px), the widths `tagline`, `card-text`, `lead`. The diagram's
comment colour (`#8B949E` on the board) is the `muted` token.

## Screenshots

Every picture in `src/assets/projects/` is a JPEG 720 px wide, quality 90, with no metadata
(no EXIF, XMP, ICC, JFIF or comment segment), under 250 KB: made with `sharp`
(`resize({ width: 720 })`, `jpeg({ quality: 90 })`, which writes no metadata). The pages get
them through Astro's image pipeline (`<Picture>`): AVIF with a WebP fallback, at the widths
their slot needs (card 140–416 px, page 180–692 px), with `alt` in both languages from the
content files. The page's screenshots and the index's first card load at once; the other cards'
load lazily.

Each slot takes the picture's own phone shape (`phoneShape`): 9 : 16 or 9 : 19.5, so a picture
fills its slot with no empty band; any other picture keeps its exact ratio.

- **Budget Planner** — the owner's store images, English on both language versions (the
  boards place them so): Google Play's `budget-agent-google-play-en-01-home.jpg` and
  `…-02-receipt.jpg` (720 × 1280, 9 : 16) on its page; App Store's
  `budget-agent-app-store-en-01-home.jpg` and `…-02-receipt.jpg` (720 × 1564, 9 : 19.5) on its
  card.
- **Life Planner** — `life-planner-today.jpg` and `life-planner-lists.jpg` (720 × 1558,
  9 : 19.5), real screens of the Life Planner web app on fictional demo data, on its card and
  on its page, both in 9 : 19.5 slots.
- **Accounts** — no screens; its text diagram stands in their place.

### How the Life Planner screenshots were made (2026-12-24)

- The Life Planner frontend from a temporary, read-only checkout of the monorepo (its
  `life-planner/` and `packages/` identical to main at the time), installed with
  `npm ci -w life-planner/frontend --ignore-scripts` and run with Vite on a local port, with
  its API and sign-in addresses pointed at ports where nothing listens. No server, no database,
  no account and no real token were used, and nothing was pushed.
- A Playwright script in Chromium answered every API request from in-browser fixtures —
  fictional demo data shaped to the app's own API schema — let the dev server's own files
  through and aborted every other request; the run logged no unanswered request and no console
  error. The signed-in state was faked in the browser with dummy values, as the app's own
  end-to-end tests do, in English, and the clock was fixed at Wednesday 14 October 2026, 07:40,
  Europe/Warsaw.
- 390 × 844 CSS pixels at 3×, page screenshots without device frame or browser chrome, the
  app's English interface in its dark "night" look; then each master was turned into the
  720 px JPEG above.
- The demo family "Our family": Anna, Max, Emma and Leo — first names only, no surnames, phone
  numbers, addresses or photos; the only e-mails are `example.com` ones kept in the faked user
  and never on screen.
  - **Today**, unscrolled, as Anna: a school run, a dentist, football practice and a family
    dinner.
  - **Lists**, unscrolled, as Emma (a child, so the app shows the list without its add-by-phrase
    card and the whole list fits above the tab bar): the shared shopping list with four items —
    apples, tomatoes, milk, cheese — under the shop's Polish names, as the app shows them.
- To renew them: the same steps from a fresh temporary checkout; never capture the app with
  real data or a real account.

## Content files

`src/content/projects/<en|uk>/<slug>.json`; the file name is the address. Checked three times:
the content collection's zod schema (`src/lib/project-schema.ts`, in `astro check` and the
build), the loader (`getProjects` in `src/lib/projects.ts`: both languages present, no two
projects sharing an `order`, every picture in `src/assets/projects/`; it throws, so a broken
project stops the build) and `npm run check:i18n` (below).

| Field | What |
| --- | --- |
| `order` | Place on the index (and the home page), 1 first |
| `name` | The project's name, the same in both languages |
| `tone` | `live` or `progress`: the status colour and mark |
| `status.short`, `status.long` | The card's and the hero's status words |
| `summary` | The card's text |
| `tagline` | The hero's line, and the page's meta description |
| `stores` | `[{ id: "google-play" \| "app-store", url? }]`: linked with `url`, "soon" without |
| `card.stack`, `card.shots` | The card's stack line and two screenshots (`{ image, alt }`), or none: the compact card |
| `media` | `{ kind: "screenshots", shots }` (exactly two) or `{ kind: "diagram", label, lines }` — `lines` are arrays of `{ text, tone? }` segments (`tech`, `accent`, `comment`); `[]` is an empty line |
| `facts` | `[{ id, label, value }]` |
| `features` | `[{ id, title, text }]` |
| `built` | `{ text, stack, listing: "tree" \| "parts", column, tree: [{ path, note }] }` |
| `milestones` | `[{ date: "YYYY-MM" \| "YYYY-MM-DD" \| null, title }]` |
| `legal` | `{ note?, page?: { line }, links: [{ id, label, url }] }` — `page` gives the app its card on the legal page and its column in the footer (`docs/features/legal.md`), and then requires links with the ids `privacy`, `terms`, `support` and `delete` |

Every object is strict (an unknown field fails), every text non-empty, every link `https://`,
every date real. Interface words around the content (section titles, `next`, `soon`,
`cat facts.yaml`, `cat parts.txt`, store names) live in the dictionaries under `projects` and
`project`.

### check:i18n

The two files of a project must have the same structure, item by item, and the same
`order`, `name`, `tone`, ids, `url`s, `image`s, `date`s, both `stack` lists, the tree's
`listing`, `path`s and `column`, and the media's `kind` (`PROJECT_SAME_FIELDS` in
`scripts/lib/i18n-check.ts`). A project file in one language only fails, naming the missing
file.

## Adding a project

1. Write `src/content/projects/en/<slug>.json` and `src/content/projects/uk/<slug>.json` with
   the next `order`; put its pictures in `src/assets/projects/` as 720 px JPEGs made the same
   way (phone screenshots; read each before committing and make sure nothing private shows).
2. `npm run check:i18n` and `npm run build`: the card appears on both indexes and both pages
   exist (`tests/projects-build.test.ts` proves this on a throwaway copy with a made-up fourth
   project). The tests read the list of projects from the files, so they walk the new one too.
3. The home page (f8) picks it up through the same `getProjects`.

## What the pages may say (public repository)

Hosting is Google Cloud only; receipt reading in general words ("receipt photo → categorised
lines"); no internal project or team names; the Accounts page names its security in general
words only (short-lived signed tokens, refresh tokens that work once), no algorithms,
lifetimes or retention periods. Facts come from the boards; nothing is added. The real folder
names of Budget Planner are not shown.

## Tests

- `e2e/projects.spec.ts` (Chromium and WebKit): criteria 1–6 and 10 — the nav item, the index
  against the content files and the board's sizes, Budget Planner's page block by block, the
  store and legal links (the store opens a new tab), the breadcrumb and `← all projects`, Life
  Planner's and Accounts' pages (prompts, 9 : 19.5 slots, list names), the Ukrainian pages'
  words and the language switch.
- `e2e/projects-layout.spec.ts`: criterion 9 — every page of both languages at 375, 768 and
  1280 px in both themes: no sideways scroll, every link a 44 px target, one column and the
  screenshots side by side on a phone; criterion 7's pictures on the page.
- `e2e/projects-detail.spec.ts`: no line starts with a dash and no product name breaks, at 375,
  768 and 1280 px on all pages; the back line's rule and spacing; Accounts' diagram on a phone
  (the fade, the whole focus ring).
- Vitest: `projects.test.ts` (loader, schema, wording helpers), `projects-build.test.ts`
  (criterion 8 on a throwaway copy), `project-shots.test.ts` (criterion 7: the JPEGs' width,
  weight and lack of metadata, this note), `typeset.test.ts`, `i18n-check.test.ts` (the project
  pairs), `nav.test.ts`, `smoke.test.ts` (the deploy smoke opens the projects pages).
