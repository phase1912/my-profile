# CV data

The CV's one source (feature f3, inventory `MP-CV-05..10, 12, 16`): one JSON file per language,
checked at build time. The CV page (f4) and the PDF (f5) render the same facts from it, so the
two formats cannot drift apart, and the two languages are held to the same structure, names and
dates by `check:i18n` (the order of points inside a project is checked by hand — see below).

## Files

| Path                     | What                                                                    |
| ------------------------ | ----------------------------------------------------------------------- |
| `src/content/cv/en.json` | The English CV — the approved wording of the canvas artboards `PDF-1..4` |
| `src/content/cv/uk.json` | The Ukrainian CV: the same structure, order and counts                  |
| `src/lib/cv-schema.ts`   | The zod schema and the `Cv` type (plain module, usable anywhere)        |
| `src/content.config.ts`  | The `cv` content collection (glob loader over the two files, the schema) |
| `src/lib/cv.ts`          | `getCv(locale, today?)`, `parseCv(data, today)`, `yearsOfExperience`    |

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
| `work[].x.projects[].period` | yes (`now`, a year)   | `now` only, as "(current)"                   |
| `skills`                     | one row per group     | `back-end` + `front-end` as "Frameworks and Libraries" |

Dates are data, never words: `YYYY-MM` (education may give a bare year, `YYYY`, as the old
diploma does), `null` for "now"; the page and the PDF word them per language (`08.2026 → now`,
`08.2026 - Present`). A project's `period` is `now` or a year for the same reason.

**Years of experience** are never written. The summary holds the token `{years}`; `getCv`
replaces it with `yearsOfExperience(cv, today)` — whole years since `careerStart`, counted in
months (UTC), so it reads 7 on 2026-12-23 and 8 from 2027-12-01. `today` is the build date:
from 1 December each build says the new number on its own. There is no scheduled build yet, so
until epic 2's nightly data feed commits, the number changes when something deploys.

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
  of the PDF with the phone is built locally from an untracked file (f5), never from these.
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
