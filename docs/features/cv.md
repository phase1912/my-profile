# CV data and the CV page

The CV's one source (feature f3, inventory `MP-CV-05..10, 12, 16`): one JSON file per language,
checked at build time. The CV page (f4) and the PDF (f5) render the same facts from it, so the
two formats cannot drift apart, and the two languages are held to the same structure, names and
dates by `check:i18n` (the order of points inside a project is checked by hand — see below).

## The page (`/cv/`, `/uk/cv/`, feature f4)

Twins `src/pages/cv.astro` and `src/pages/uk/cv.astro` render `getCv(locale, today)` through
`src/components/cv/`: `Cv` (the frame and the "updated" line), `CvHeader`, `CvSection` (a
titled block), `CvExperience` → `CvJob` → `CvProject`, and `CvAside` (skills, education,
languages, the note — a plain column, not an `<aside>` landmark: it is core content). Wording
helpers live in `src/lib/cv-format.ts`.

- **Header (MP-CV-01, -03):** the portrait (empty `alt`: the name is the heading beside it),
  `$ cat cv.md`, the name (`basics.name`), the role line from the dictionaries (`person.role`,
  as the boards print it — not `basics.label`), then `<country> · N years of experience`
  (`yearsOfExperience` on the build date; Ukrainian takes the plural form, `7 років досвіду`).
  Buttons, 46 px tall on a phone and 50 px from 768 px as drawn: `email` (`mailto:` the CV's
  e-mail), `linkedin` and `github` (the CV's profiles, new tab, `rel="noopener"`).
- **`↓ cv.pdf` (MP-CV-02, f5):** an accent button (`bg-accent`, text `on-accent`: dark ink on
  the dark theme's green, white on the light theme's), 50 px tall, JetBrains Mono bold; on a
  phone the whole row above the other three (15 px type, as `B-cv-phone`), from 768 px the first
  of the row (14 px, 20 px side padding, as `B-cv-desktop`). It links `/cv/cv-bohdan-razhyk-<lang>.pdf`
  of the page's language with `download`; the arrow is hidden from screen readers, which hear
  "cv.pdf (download the CV as a PDF, in English)". It renders only in a production build (none
  in `astro dev`, which prints no PDF), and the build fails if any page links a PDF it did not
  write, so the button never leads nowhere. Paper leaves it out.
- **Experience (MP-CV-05):** per job the name, the position — or, when the job has a `url`,
  its address as plain text (`gaurastudio.com`, as drawn; no link) — and the period
  (`08.2026 → now` / `→ дотепер`). Then `x.intro` and `x.platform` (after the word "Platform:"),
  both when both exist: from 768 px each on a line of its own; on a phone one muted line joins
  position (or address), intro and platform with ` · `, as `B-cv-phone` draws it. Every project:
  name · note, period (`now` → "now"/"зараз", or the year), technologies joined by ` · `, every
  point. Then "Achievements:" and the stored text as it is.
- **Side column:** skills one row per group (`name`, keywords joined by commas); education as a
  bold title `<institution> — <area>` over a muted `<studyType> · <period> · <location> ·
  <note>` (decision D1, close to the boards: the boards abbreviate Woolf's degree as
  "MSc" and keep DonNTU's area in the muted line, which the data cannot say without a field of
  its own); languages as `<language>` and `<fluency>`; the note about the PDF and the phone.
- **Updated (MP-CV-12):** `updated 23.12.2026` / `оновлено 23.12.2026` from
  `meta.lastModified`, the last line of the page above the shared footer (right-aligned from
  768 px, as the board puts it in its footer row).
- Section titles are `## summary`, `## experience`… in English and `## про мене`, `## досвід`…
  in Ukrainian: they are the content of the CV, unlike commands and paths (`cat cv.md`,
  `email`, `github`), which read the same in both languages.
- Contract tests: `e2e/cv-content.spec.ts` reads every rendered field with `innerText` (so a CSS
  case change shows) at 375 and 1280 px against the data files, and proves the comparison fails
  when the intro, platform, a project's period or note, the position, the "Achievements:" label,
  the phone line or the education line is removed, or the case is changed (on the
  achievements, the summary, the role and a skill group). `tests/cv-job.test.ts` renders `CvJob`
  through Astro's container API (Vitest runs on Astro's Vite config) with a job that has both an
  intro and a platform, which neither data file has, and expects both lines.

### Layouts (MP-CV-13, -14)

| Width | Layout |
| --- | --- |
| below 768 px | `B-cv-phone`: 80 px photo beside the prompt and the name, the role and years under them, the three buttons sharing the width; the summary in a card; experience on a timeline (1 px `line-strong` rule, 11 px dots: filled accent while the job runs, a hollow `muted` ring after it ended; period above the name; a project's period right after its name, wrapping with it, on 19 px name lines); 36 px from the timeline to `## skills`; skills, education, languages as open sections; languages two to a line (`English — Upper-Intermediate · Ukrainian — Native`) |
| 768–1023 px | one column with the desktop's cards: 120 px photo, buttons at the right (wrapping under the name when the row is short), experience in one card with hairlines (`line-soft`) between jobs, projects on a 2 px rule (accent while running) with the period at the top right |
| from 1024 px | `B-cv-desktop`: two columns, main `2 1 560px` (summary, experience) and side `1 1 300px` (skills, education, languages, note), 32 px apart (D4: from 1024, though the board's own flex rules would pair them from about 970 px) |

Both themes work at every width. Colours come from tokens only (the test reads text, fills,
every border side, outlines, decorations and `::before`/`::after`/`::marker`); the CV added
`line-soft` (hairlines between jobs: light `#EAEEF2` from the board, dark `#21262D`) and `tech`
(the stack lines: light `#0969DA`, dark `#79B8FF`, both from the boards). The dark `line-soft` is
not drawn on any board and was chosen to sit between the ground and `line`.

### Print (MP-CV-15)

The page prints its own Console content (D3; the A4 PDF of the CV is f5). Printing is light
whatever the theme: `@media print` in `tokens.css` repeats the light values
(`tests/tokens.test.ts` keeps them equal), and `global.css` forces `color-scheme: light` on the
root over the theme script's inline style, with `html` and `body` on white (`surface`), so
"background graphics" on still gives white paper. Header, footer, menu and the note are not
printed; the cards lose their borders, padding and fills; the timeline loses its rule and dots;
the columns become one; the buttons become plain links followed by their address
(`data-print-href`: `email (hello@gaurastudio.com)`, `github (github.com/phase1912)`), the
address laid out as text after the word (the print rule resets any `hit-area` positioning of
`::after`). No page ends on a section title or a job's head (`break-after: avoid`); a project, a
skill group, a school, the languages and the achievements never split (`break-inside: avoid`).
Margins 16 × 14 mm. Chrome evaluates print media queries against the paper width (A4 is past
768 px), so paper gets the 768+ layout in one column.

`e2e/cv-print.spec.ts` checks the styles under print media in both engines, and checks the
real breaks on an A4 PDF that Chromium prints with an outline (`e2e/pdf-outline.ts` reads each
heading's page and top): a section title or school leaves room for a line of what follows on
its page, a job's heading shares its page with its first project's, and a project's heading
has its stack line and first point under it on the same page. Every printed link is checked,
and one is given `hit-area` in the browser to prove the reset keeps its address after the text.

## The PDF (`/cv/cv-bohdan-razhyk-en.pdf`, `…-uk.pdf`, feature f5)

The CV as an A4 PDF in the layout of the owner's original CV (`original-cv-2026-03.pdf`;
canvas page "CV as PDF", artboards `PDF-1..4`, inventory `MP-PDF-01..08`), built from the same
`getCv(locale)` as the page, so the two cannot drift. **Where the artboards and the original
differ, the original wins** (decisions of 2026-12-24, D1–D6): its type, sizes, spacing, margins,
indents and page breaks, measured from that PDF with pdf.js.

- **Template:** `src/pages/[dir]/[cv].astro` builds `/_print/cv-en/` and `/_print/cv-uk/`
  (two parameters, because Astro skips `_` folders; no catch-all route), each a whole document
  of its own — `src/components/cv-pdf/` (`CvPdf`, `CvPdfJob`, `CvPdfProject`,
  `CvPdfSegments`) and `src/styles/cv-pdf.css`, no site header, footer, theme or script,
  `noindex`, linked from nowhere. Wording in `src/lib/cv-pdf.ts`; headings and labels in the
  dictionaries (`cv.pdf`: Summary / Про мене, Hard skills / Технічні навички, Projects: /
  Проєкти:, Present / дотепер, "(current)" / "(поточний)", the degree line).
- **Layout (the original, in points):** `@page` A4 with 2 cm (56.7 pt) above, 56 pt below and
  36 pt at the sides; black ink on white (paper is not themed — the PDF stylesheet is the one
  exception to the Tokens rule). Fonts self-hosted with `@fontsource`: Nunito Sans 400/600/700/900
  (for the original's Avenir Next Regular, Medium and Bold; 900 for the name) in Latin, Latin Extended and Cyrillic,
  Playfair Display 700 (for its Didot) and Noto Sans Symbols 400 for the one glyph neither has
  (→, in the Price Waterfall point).
  - Name 14 pt in Nunito Sans Black (its strokes and ink match the original's Avenir Next Bold;
    Nunito's Bold is a quarter lighter), upper case, tracked 0.089em to the original's 142 pt
    width, centred; title
    12 pt Playfair, centred; contacts 9 pt on 14.4 pt lines, centred; body 10 pt on 14 pt lines;
    the summary on 15.4 pt lines, justified.
  - Section heads 10 pt semibold (Nunito Sans has no medium heavy enough for Avenir Next
    Medium), upper case, tracked 0.1em, centred, 23.4 pt baseline under a rule.
  - Rules 1 pt black, 11 pt under the last baseline above, after Summary, Languages and Work
    experience. A rule closes what is above it (`break-before: avoid`): it stays at the foot of
    that page, and Education then opens its page without one, as in the original. Chromium
    paints a box on whole pixels, so the rule is a 1 px box scaled to 4/3.
  - Bullets as the original's: a dot (exactly 5 px, 3.75 pt, so pixel rounding never squashes
    one) 10 pt before the text, drawn in the flow so the PDF keeps the reading order. Points and
    Achievements paragraphs are justified, their last line left; no hyphenation.
  - 3 pt between blocks and between points (17 pt baseline to baseline), 14 pt between jobs.
  - A job: the company bold (with `· gaurastudio.com`, plain text, for the independent work),
    the position bold with the dates at the right in regular weight (`08.2026 - Present`),
    then 28.3 pt in: "Platform:" (bold label), "Projects:", each project's name (note in
    brackets, "(current)" for a running one), "Technologies:" and its points 28.4 pt further
    in; "Achievements:" with the text as stored. `x.intro` is not printed.
  - Education: institution and place, then the degree (in area) with the note's parts and the
    dates; 18.4 pt between a school's lines, 27.4 pt between schools, as the original.
- **Contacts (D3, D4):** e-mail, LinkedIn and GitHub, each a link; the site (host of `SITE_URL`,
  linked as `https://host/`, the form a PDF link takes) **only when the build has `SITE_URL`** — CI builds, or `npm run pdf:private --site`.
  Without it the line has no site: the bare domain still redirects elsewhere.
- **No lone "·" (D5):** the contacts and a school's degree line are parts (`CvPdfSegments`, never
  broken inside) joined by " · " separators. Before printing, `tidySeparators` lays the page out
  at the paper's text width and turns each separator that would end or start a line into a line
  break, so a wrapped line never ends or starts with "·" (the Ukrainian Woolf line; the private
  copy's longer contacts).
- **Page breaks (D1, MP-PDF-06), as the original:** a project — name, stack and every point —
  never splits; nor do an achievements paragraph, a school or the languages block. A section
  head sits inside the block of what follows it (Work experience with the first job), and a
  job's head inside the block of its whole first project, so no `break-after` rule is needed. Both languages print on five pages today (the original printed four
  with less content); Education sits alone on the last English page, as in the original.
- **Bookmarks (D6):** the name is a paragraph, so the PDF's bookmarks start at the five
  sections, the jobs under Work experience and each job's projects under it.
- **Printing (`scripts/lib/cv-pdf-build.ts`, the `cv-pdf` integration):** in
  `astro:build:done`, before the `security-headers` step, it serves the built site on
  127.0.0.1 (`serve-dir.ts`), opens each template in Playwright's Chromium, waits until every
  face (Nunito Sans 400/600/700/900, Playfair Display 700) has loaded, tidies the separators
  (at the text width the template's own `@page` margins leave) and
  prints with `preferCSSPageSize`, backgrounds, `tagged` and `outline` (`cv-pdf-print.ts`).
  `pdf-fonts.ts` then reads every `/FontName` and `/BaseFont` of the PDF and fails the build on
  a font outside Nunito Sans, Playfair Display and Noto Sans Symbols (each matched exactly, so
  `NotoSansSymbols2` fails), on any Type3 font (what a
  system fallback becomes) and on a font that is not embedded — so no glyph ever depends on the
  machine's fonts. `pdf-info.ts` appends an incremental update with the title (the template's
  `<title>`), the author (the CV's name) and a fresh modification date. Then `writeSidecars`
  extracts each PDF's public text with pdf.js into `dist-pdf-text/` (below), `checkPdfLinks`
  fails the build if a page links a PDF of this site that was not written (`href`, `src` and
  `content` values, relative or absolute on `SITE_URL`, with a query or fragment), and
  `removePrintTemplates` deletes `_print/`, the stylesheet and fonts only the templates used,
  and any sitemap entry for them (`dist-prune.ts`).
- **PDF text (MP-PDF-02):** `dist-pdf-text/cv/<file>.pdf.txt` beside `dist/` (git-ignored,
  never deployed): the PDF's SHA-256 on the first line, then the text of its pages, the
  addresses its links open, its title and author, and its bookmarks, read with pdf.js
  (`pdf-text.ts`). `check:content` scans it in place of the PDF and fails when it is missing or
  its hash is not the PDF's (`pdf-sidecar.ts`). Letter-spaced lines (the name, section heads)
  come out of pdf.js with a space between every letter; `pdf-text.ts` joins them back, keeping
  only gaps wider than twice the narrowest one, which restores the English word spaces but may
  join Cyrillic words (`БОГДАНРАЖИК`) — those words come from the data and the dictionaries,
  which the check reads as files, and from the bookmarks, which keep their spaces.
- **Private copy (MP-PDF-05):** `npm run pdf:private` (`scripts/pdf-private.ts`) reads
  `private/contact.json` (`{"phone": "…"}`, git-ignored; `--contact <file>`, `--out <folder>`
  and `--site <https://…>` change the defaults), builds the site into a throwaway folder with
  `CV_PDF_TEMPLATES_ONLY=true` (the build keeps the templates and prints nothing; refused for
  `dist/`; `tests/projects-build.test.ts` and the e2e home builds in `e2e/home-sites.ts` use it
  too, to build a throwaway copy without Chromium), prints both PDFs with the phone as the first
  part of the contacts line, in the browser only, and writes them with mode 0600 to `private/out/`, then deletes the throwaway
  build.
  - It refuses to run when `CI` is set, and writes only under `private/` or outside the
    repository, checked where the folder really is (symlinks resolved, letter case ignored on
    macOS), so `public/`, `dist/`, `DIST/x` or a symlink into them are refused.
  - It never prints the phone (a wrong contact file is named, its value never shown) and drops
    `DEBUG`/`PWDEBUG` so Playwright cannot log it.
  - The site appears in its contacts only with `--site` or `SITE_URL`. The throwaway build
    resets Astro's shared `.astro/` cache, so a running `npm run dev` reloads.
  - `check:content` and the git hooks refuse any tracked or staged PDF, so the copy cannot be
    committed (`docs/features/delivery.md`).
- **Rebuilding:** `npm run build` (Chromium from `npx playwright install chromium` once);
  after changing the CV data, the dictionaries' `cv.pdf` words or `cv-pdf.css`, rebuild and
  look at both PDFs; `tests/pdf-glyphs.test.ts` fails first if new text needs a glyph that the
  rule's own `font-family` stack (body or title) does not cover with the imported subsets.
- **Tests:**
  - `e2e/cv-pdf.spec.ts` (Chromium's run): both files A4, four or five pages, tagged, `/Lang`,
    title and author, only the approved fonts embedded, no template, style or font of the
    templates left in `dist/`, `/_print/…` answers 404; the Black name face; the symbols face
    exactly when the text has a character Nunito Sans lacks; the English text equals the approved
    text (`tests/fixtures/cv-pdf.ts`) word for word with the build's years and site; the links;
    the bookmarks tree; the Ukrainian structure.
  - `e2e/cv-pdf-checks.ts` holds the layout check (sizes, centring, margins, justification,
    indents, 17 pt between points, school spacing, three 1 pt rules and their distances, no line
    starting or ending with "·", justified points and Achievements, 3.6 pt bullets 10 pt
    before the text, every rule under text on its page) and the break check (every heading where its bookmark points
    and sharing its page with what follows; every project, achievements line, school and the
    languages whole; nothing in the foot margin), run on the public PDFs and on the private
    copy. Chromium places each line on a whole pixel, so distances are checked within 0.8 pt.
  - `e2e/cv-pdf-button.spec.ts`: `↓ cv.pdf` in Chromium and WebKit at 375, 768 and 1280 px, both
    themes, both languages: colours, size, place, and the download equals the built file.
  - `e2e/cv-pdf-private.spec.ts` (its own Playwright project, after the others, one test at a
    time): `pdf:private` with a long made-up phone and `--site`: both PDFs 0600, the phone first,
    the layout and break checks pass, `dist/` and `git status` unchanged, the log never shows the
    phone; refusals in CI and for `dist/private`, `public/cv`, the repository root, `DIST/x` and
    a symlink into `dist/`; a contact file of the wrong shape.
  - Vitest: `cv-pdf.test.ts` (wording), `pdf-glyphs.test.ts` (every printed character of both
    templates within the imported @fontsource subsets), `pdf-fonts.test.ts`, `pdf-info.test.ts`,
    `dist-prune.test.ts`, `private-contact.test.ts`, `deploy-build.test.ts` (the PDFs name
    `example.pages.dev` and link exactly the contacts' addresses, as on every deploying CI
    run), `check-content.test.ts` and `hooks.test.ts` (PDF text scanned; missing
    or stale text fails; a committed or staged PDF fails).

## Files

| Path                     | What                                                                    |
| ------------------------ | ----------------------------------------------------------------------- |
| `src/content/cv/en.json` | The English CV — the approved wording of the canvas artboards `PDF-1..4` |
| `src/content/cv/uk.json` | The Ukrainian CV: the same structure, order and counts                  |
| `src/lib/cv-schema.ts`   | The zod schema and the `Cv` type (plain module, usable anywhere)        |
| `src/content.config.ts`  | The `cv` content collection (glob loader over the two files, the schema) |
| `src/lib/cv.ts`          | `getCv(locale, today?)`, `parseCv(data, today)`, `yearsOfExperience`    |
| `src/lib/cv-format.ts`   | `formatMonth`, `formatPeriod`, `formatDay`, `shortUrl` (the page's wording), `yearsSince` (the years, shared with the tests) |
| `src/lib/cv-pdf.ts`      | The PDF's file names, template paths and wording (`pdfPeriod`, `pdfContacts`, `pdfSkillLines`…) |
| `src/pages/[dir]/[cv].astro`, `src/components/cv-pdf/`, `src/styles/cv-pdf.css` | The print templates of the PDF |
| `scripts/lib/cv-pdf-build.ts`, `cv-pdf-print.ts`, `pdf-fonts.ts`, `pdf-info.ts`, `pdf-text.ts`, `pdf-sidecar.ts`, `dist-prune.ts`, `serve-dir.ts` | The build step that prints the PDFs |
| `scripts/pdf-private.ts`, `scripts/lib/private-contact.ts` | `npm run pdf:private` |

`getCv` imports the JSON file and parses it with the schema (it works in pages and in Vitest
alike); the content collection runs the same schema in `astro check` and `astro build`, so a
missing, mistyped or unknown field stops both and names its path (`work.1.position: …`).

## Shape

[JSON Resume](https://jsonresume.org/schema) names where they exist, so a future CV builder can
read the file; our own fields sit under `x`. Every object is strict: a field the schema does not
know (a `phone`, a typo) fails like a missing one.

- `basics`: `name`, `label`, `email` (always `hello@gaurastudio.com`), `summary`,
  `location.countryCode` (`PL`) and `location.country`, `profiles` [{`network`, `username`,
  `url`}] (GitHub, LinkedIn); `x.careerStart` (`2019-12`).
- `work` [{`name`, `position`, `url` (optional, https only), `startDate`, `endDate` (`null` =
  present; never before `startDate`), `x.intro` (optional), `x.platform` (optional),
  `x.projects` [{`id`, `name`, `note` (optional), `period` (optional: `now` or a year),
  `technologies` [], `highlights` []}], `x.achievements`}].
  - `x.intro` is the intro line under an employer (the independent job's "Two products of my
    own…"); `x.platform` is the employer's platform **without** its label (AllVue's "Everest —
    trading in 2025, credit since 2026"); the renderer supplies the word "Platform:" in its
    language.
  - `x.achievements` is stored exactly as the boards print it after the "Achievements:" label:
    lower-case start, names in their own case. Renderers print the label and the text as they
    are and never change the text's case.
- `skills` [{`id`, `name` (the group's label), `keywords` []}] in fine groups — `languages`,
  `back-end`, `front-end`, `ai`, `cloud-devops`, `databases`, `tools`, `markup` — so the page
  and the PDF group them their own way (the PDF prints `back-end` + `front-end` as one
  "Frameworks and Libraries" line).
- `education` [{`institution`, `area`, `studyType` (optional), `startDate`, `endDate`
  (`null` = present; never before `startDate`), `location`, `x.note` (optional: thesis,
  "degree pending")}].
- `languages` [{`language`, `fluency`, `x.code`}]: `x.code` (ISO 639-1: `en`, `uk`, `ru`,
  `pl`) keeps the languages in the same order in both files.
- `meta.lastModified`: an ISO date (`YYYY-MM-DD`) that exists — the page's "updated" line.

Links (`profiles[].url`, `work[].url`) must be `https://`: they go into `href`, so
`javascript:` or `data:` can never slip in.

### Where it departs from JSON Resume

A builder that validates against the JSON Resume schema must allow these, all deliberate:

- `basics.location.country` (JSON Resume has `countryCode`, `city`, `region`… but no country name).
- `education[].location` (not a JSON Resume field).
- `endDate: null` for "now": JSON Resume leaves `endDate` out instead; we keep the key so both
  files have the same keys and "present" is said, not implied.
- Education dates may be a bare year (`2009`), which JSON Resume's ISO 8601 pattern allows.
- The `{years}` token inside `basics.summary` (below).
- Everything under `x`: `basics.x.careerStart`, `work[].x.intro`, `work[].x.platform`,
  `work[].x.projects` (with `id`, `note`, `period`), `work[].x.achievements`,
  `education[].x.note`, `languages[].x.code`; and `skills[].id`.

## Which renderer shows what

| Field                        | CV page (f4)          | PDF (f5)                                     |
| ---------------------------- | --------------------- | -------------------------------------------- |
| `work[].x.intro`             | yes, under the employer | no (`PDF-1` draws none)                    |
| `work[].x.platform`          | yes                   | yes, as "Platform: …" with the bold label (`PDF-2`) |
| `work[].url`                 | address as plain text | address as plain text after the company |
| `work[].x.projects[].period` | yes (`now`, a year)   | `now` only, as "(current)"                   |
| `skills`                     | one row per group     | `back-end` + `front-end` as "Frameworks and Libraries" |

Dates are data, never words: `YYYY-MM` (education may give a bare year, `YYYY`, as the old
diploma does), `null` for "now"; the page and the PDF word them per language (`08.2026 → now`,
`08.2026 - Present`). A project's `period` is `now` or a year for the same reason.

**Years of experience** are never written. The summary holds the token `{years}`; `getCv`
replaces it with `yearsOfExperience(cv, today)` — whole years since `careerStart`, counted in
months (UTC), so it reads 7 on 2026-12-23 and 8 from 2027-12-01. `today` is the build date:
from 1 December each build says the new number on its own. CI rebuilds and deploys `main`
every night (04:23 UTC, `delivery.md`), so the new number is live by the first morning of
December.

Numbers in Ukrainian text use a non-breaking space (U+00A0) as the thousands separator
(`1 786`), so they never wrap; a test refuses an ordinary space between digits.

## What the CV may say (public repository)

- Hosting is described as **Google Cloud** only; nothing about where else anything runs.
- Receipt reading only in general words — the approved point is "Receipt reading from photos,
  from text recognition to categorised budget lines"; no technical detail.
- No employer's internal project or team names. AllVue's projects are "Document-intelligence
  workflow", "MCP server for Everest", "AI extraction of credit documents" and "Financial
  Trading Platform"; Everest may be named; the MCP server works with any MCP agent (Claude,
  Copilot, Cursor as examples).
- No phone number and no personal e-mail; the only e-mail is `hello@gaurastudio.com`. The copy
  of the PDF with the phone is built locally by `npm run pdf:private` from the untracked
  `private/contact.json`, never from these, and never into `dist/`.
- No placeholder text.

Guards: `tests/cv-rules.test.ts` (every capitalised word of the AllVue entry, Latin or
Cyrillic, sentence starts and project names included, against an allow-list per language — a
new name fails until added on purpose; the independent entry's hosting and receipt words;
e-mail, phone and number-spacing patterns), `tests/cv-data.test.ts` (the English file against
the artboards' text in `tests/fixtures/cv-pdf.ts`, the years, `lastModified`, Woolf),
`tests/cv-schema.test.ts` (paths of failing fields, https links, date order, the collection's
schema and files), and `npm run check:content` with the owner's private stop list over both
files.

## Editing the CV

1. Change **both** files in the same commit: the same item in the same place. Keep the order
   of jobs, projects, points, skill groups, education entries and languages identical.
2. `npm run check:i18n` compares the pair key by key and item by item: a missing or extra key or
   item (named by its index), an empty text, or a different `id`, language `code`, date,
   `period`, address, `email`, `network`, `username`, `countryCode`, `careerStart`,
   `lastModified`, technology or skill keyword fails. These must-be-equal fields apply to the CV
   only (`SAME_FIELDS` in `scripts/lib/i18n-check.ts`), not to other content.
   - Technology lists and skill keywords are names: they stay in English in both files.
   - **Not machine-checked:** the order of points inside a project (and of the education
     entries' texts). Points carry no ids, so two swapped points in one language pass every
     check; keep the order by hand and compare the files side by side when moving a point.
3. Set `meta.lastModified` to the day of the change in both files (a test requires a real
   day, equal in both, not in the future).
4. A new or reworded English point that changes the approved CV: update
   `tests/fixtures/cv-pdf.ts` too (it is the approved text), and the owner's PDF artboards.
5. Run the whole chain from `CLAUDE.md`; `check:content` must pass on the new words.

Technology, product and company names stay as they are in Ukrainian; a finance term with no
settled Ukrainian equivalent keeps the English term in brackets ("випуск (issue)",
"сертифікати про дотримання ковенантів (compliance certificates)"); a Ukrainian gloss may follow a
term the same way ("графіки погашення (амортизація)"). The owner proofreads the
Ukrainian text before release.
