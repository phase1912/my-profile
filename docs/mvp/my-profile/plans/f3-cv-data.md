# Foundation and CV · f3 CV data

**Status:** done · **Epic PR:** phase1912/my-profile#2 (draft) · **Inventory:** MP-CV-05..10, 12, 16; MP-SHELL-16 (content)

## What the person can do
Nothing visible yet: this feature gives the CV one source. Bohdan's whole CV — summary, five employers with
their projects, technologies, points and achievements, skills, education, languages — lives in one data file
per language, checked at build time, so the CV page (f4) and the PDF (f5) render the same facts in English
and Ukrainian and can never drift apart.

## Source
- Content: the approved CV in the original layout, canvas page "CV as PDF", artboards `PDF-1`..`PDF-4`
  (saved in `~/Library/Caches/my-profile-design/PDF-*.dc.html`) — **the canonical wording**; the CV page
  boards `B-cv-desktop` / `B-cv-phone` show the same facts.
- Owner decisions of 2026-12-23 (`../decisions.md`): no employer's internal project or team names (Everest may be
  named), hosting described as Google Cloud only, receipt reading in general words, the MCP server works with
  any MCP agent, Woolf degree pending (thesis: Budget Planner), AllVue still current, indie work since 08.2026,
  Musician project uses MySQL only, I translate to Ukrainian and the owner reads it.
- Format: JSON Resume (jsonresume.org) names where they exist, so a future CV builder can read the file.

## Scope
- Covers: MP-CV-05 (experience), 06 (AllVue names rule), 07 (hosting / receipt-reading rule), 08 (skills),
  09 (education), 10 (languages), 12 (updated date), 16 (one data file feeds page and PDF); the content half of
  MP-SHELL-16 (both languages for every entry).
- Leaves for later: rendering — f4 (page), f5 (PDF); contacts' site address comes from `SITE_URL` at render.

## Backend
None. Data and build-time checks only.

## Client and data
- **Files:** `src/content/cv/en.json` and `src/content/cv/uk.json`.
- **Shape** (JSON Resume names; extensions marked `x`):
  - `basics`: `name`, `label`, `email` (hello@gaurastudio.com), `summary`, `location.countryCode` (PL) and
    `location.country`, `profiles` [{`network`, `username`, `url`}] for GitHub and LinkedIn; `x.careerStart`
    `2019-12` (years of experience are computed, never written).
  - `work` [{`name`, `position`, `startDate` `YYYY-MM`, `endDate` `YYYY-MM` or null for now, `x.intro` (the page's
    intro line, optional), `x.platform` (the PDF's "Platform:" line without its label, optional), `x.projects` [{`id`, `name`, `note` (optional, e.g. "Budget Agent on Google Play"),
    `period` (optional: "now", "2026", "2025"), `technologies` [], `highlights` []}], `x.achievements`}].
  - `skills` [{`id`, `name` (the group's label), `keywords` []}] in fine groups (languages, back end, front end,
    AI, cloud and DevOps, databases, tools, markup) so the page and the PDF can group them their own way.
  - `education` [{`institution`, `area`, `studyType`, `startDate`, `endDate` or null, `location`, `x.note`
    (e.g. thesis and "degree pending")}].
  - `languages` [{`language`, `fluency`, `x.code`}] — the code keeps the order checkable across languages.
  - `meta.lastModified` (ISO date) — the page's "updated" line.
- **Schema:** an Astro content collection (`src/content.config.ts`, file loader, zod) — a wrong or missing field
  fails `astro check` / the build with its path.
- **Loader:** `src/lib/cv.ts` — `getCv(locale)` returns the parsed, typed CV; `yearsOfExperience(cv, today)`.
- **Ukrainian:** written in full by the builder (natural, professional Ukrainian; technology and product names stay
  as they are); the owner proofreads before release.

## Impact on what exists
- `check:i18n` (f2) now finds a real content pair and compares it key by key and item by item.
- `check:content` (f2) scans `src/content/` — the CV text is held to the stop list.
- Nothing rendered changes; no route is added.

## Steps
- [ ] schema and loader · - [ ] `en.json` from PDF-1..4 · - [ ] `uk.json` · - [ ] parity and content tests

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | the CV data | a field is missing or of the wrong type in either language | `astro check` / the build fails naming the field's path | MP-CV-16 |
| 2 | the two files | they are compared | same structure: the same jobs, projects, points, skill groups, education entries and languages in the same order, no empty text; `check:i18n` fails on any gap | MP-CV-16, MP-SHELL-16 |
| 3 | the English file | it is checked against the approved CV | every employer, role, period, project, technology list, point and achievement of `PDF-1`..`PDF-4` is present with the same wording | MP-CV-05, 08, 09, 10 |
| 4 | the AllVue entry | it is read | its projects are "Document-intelligence workflow", "MCP server for Everest", "AI extraction of credit documents", "Financial Trading Platform"; no internal project or team name; the MCP server names Claude, Copilot and Cursor as examples | MP-CV-06 |
| 5 | the independent entry | it is read | hosting appears only as Google Cloud; receipt reading only as "receipt reading from photos, from text recognition to categorised budget lines" | MP-CV-07 |
| 6 | `basics.x.careerStart` 2019-12 | years of experience are computed on 2026-12-23 | the result is 7; it grows on its own each December | MP-CV-01 (data) |
| 7 | the data | it is scanned | no phone number and no personal e-mail; the e-mail is hello@gaurastudio.com | MP-PDF-02 |
| 8 | `meta.lastModified` | the loader reads it | it is a valid ISO date and is exposed for the page's "updated" line | MP-CV-12 |
| 9 | Woolf | the education entry is read | MSc Computer Science, 2024-09 to now, note "thesis: Budget Planner · degree pending" (Ukrainian equivalent in `uk.json`) | MP-CV-09 |
| 10 | the repository | all checks run | format, lint, types, unit, `check:i18n`, build, e2e, `check:content` and `npm audit` pass with no warnings | — |

## Area documents
- `docs/features/cv.md` — new: the data's shape, its JSON Resume mapping, the rules for what the CV may say.

## Risks and open questions
- The Ukrainian text is mine; the owner proofreads it before the epic's PR is marked ready.
- The canonical wording is the PDF artboards; where the CV page board differs, the PDF wins (the page shows the
  same facts in its own layout).

## Review
2026-12-23 · `code-reviewer`: 3 major (drift in technologies, keywords and language order not caught; per-job
`summary` meant two things; one mistranslation), minors and nits — fixed (names identical in both files and compared
item by item, `x.code` per language, `x.intro` / `x.platform`, https-only links, end ≥ start, achievements stored as
printed, Ukrainian terms glossed). Narrow re-check: 23 of 25 fixed, nothing blocking; the date test's time-zone
slack and two doc lines fixed by me. Known limit: the order of points inside a project is checked by hand. Proof:
129 unit tests (`tests/cv-*.test.ts`, `tests/i18n-check.test.ts`), the PDF fixture test (every point of PDF-1..4
word for word), `check:i18n`, `check:content`, build, 42 e2e, `npm audit` 0. Rendering (MP-CV-05, 08, 09, 10, 12)
is verified in f4 and f5.

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-23 | verifying → building | code review: 3 major — `check:i18n` missed changed technologies/keywords and language order; per-job `summary` meant two things (split into `x.intro` and `x.platform`); one mistranslation (compliance certificates) — plus minors (https-only URLs, end ≥ start, achievements stored as printed) |
