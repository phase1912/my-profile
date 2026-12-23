# Foundation and CV · f4 CV page

**Status:** done · **Epic PR:** phase1912/my-profile#2 (draft) · **Inventory:** MP-CV-01, 03, 04, 05, 08, 09, 10, 11, 12, 13, 14, 15; MP-SHELL-06, 07, 11

## What the person can do
A recruiter opens `/cv` (or `/uk/cv`) on a phone or a laptop and reads Bohdan's full CV in the Console design:
photo, name, role, years of experience, summary, every employer with its projects, technologies, points and
achievements, skills, education and languages — in either theme. The header gains its first section, `cv/`, and a
phone menu. Printing the page gives a clean light one-column CV.

## Source
- Design: `B-cv-desktop` (two columns, drawn light) and `B-cv-phone` (one column with a timeline, drawn dark) →
  inventory `MP-CV`; the header's nav and phone menu → `MP-SHELL-06, 07, 11`.
- Data: `src/content/cv/{en,uk}.json` through `getCv(locale)` (f3). Decisions: footer on every page with the page's own
  line above it (card 5), phone header one row (card 5), both themes everywhere (card 3).

## Scope
- Covers: MP-CV-01 (header with photo, prompt, name, role, "Poland · N years"), 03 (email / linkedin / github
  buttons), 04, 05, 08, 09, 10 (rendered), 11 (the note about the PDF and the phone), 12 ("updated <date>" above the
  footer), 13 (both themes), 14 (phone layout), 15 (print); MP-SHELL-06 (`cv/` in the nav), 07 (current section),
  11 (phone menu).
- Leaves for later: MP-CV-02 (`↓ cv.pdf`) — f5 adds the button when the file exists, so no dead control ships now.

## Client
- Pages `src/pages/cv.astro` and `src/pages/uk/cv.astro` (twins), one `Cv` component tree:
  `CvHeader`, `CvSummary`, `CvExperience` (company → projects), `CvSkills`, `CvEducation`, `CvLanguages`, `CvNote`.
- Layout: from 1024 px two columns as `B-cv-desktop` (main 2/3: summary and experience; aside 1/3: skills, education,
  languages, note); below 768 px one column as `B-cv-phone` (timeline with dots, current jobs filled); 768–1023 one
  column with the desktop's card style. Sizes, spacing and type from the boards; colours from tokens in both themes.
- Dates shown as `MM.YYYY → now` / `→ теперішній час`-style per language from the data's `YYYY-MM`; years computed by
  `yearsOfExperience`. "updated" date localised.
- Nav: `cv` becomes `ready` in `src/config/nav.ts`; the desktop nav shows `cv/` with `aria-current="page"` on the CV
  pages. Phone menu (drawn as a button on `B-cv-phone`; the panel is not drawn — mine): a 44 × 44 button after the
  theme icon opens a panel under the header with the ready sections as full-width 48 px rows; it closes on a choice,
  Escape or a tap outside; `aria-expanded`, `aria-controls`, focus moves into the panel and back to the button.
- Print stylesheet: light colours, one column, no header, footer, nav or buttons, links' addresses printed after
  their text, page breaks never inside a project block.
- Words: section titles (`## summary`, `## experience`, …), button labels, the note, "updated" — in both dictionaries.

## Impact on what exists
- The header and footer (f1) gain the nav item and the menu button; f1's tests for "nav shows no section" change to
  "nav shows the ready sections"; the phone header stays one row (MP-SHELL-20) with the menu at its end.
- The temporary home is unchanged (its buttons come with epic 2).
- `check:content` now sees the rendered CV in `dist/`.

## Steps
- [x] nav + phone menu · - [x] CV components and both pages · - [x] layouts at three widths · - [x] print
- [x] words in both languages · - [x] tests per criterion

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | the CV data | `/cv` and `/uk/cv` open | the whole CV renders in that language: header (photo, `$ cat cv.md`, name, role, "Poland · 7 years of experience"), summary, all five employers with every project, technology list, point and achievement, skills, education, languages | MP-CV-01, 04, 05, 08, 09, 10 |
| 2 | the CV header | email, linkedin, github are pressed | `mailto:hello@gaurastudio.com`, the LinkedIn and GitHub profiles (new tab, noopener) | MP-CV-03 |
| 3 | a 1280 px screen | `/cv` opens | two columns as `B-cv-desktop` (experience left, skills / education / languages / note right) | MP-CV-13 |
| 4 | a 375 px phone | `/cv` opens | one column with the timeline as `B-cv-phone`; no sideways scroll at 375, 768, 1280 | MP-CV-14, MP-SHELL-17 |
| 5 | either theme | the CV opens at each width | it reads well in dark and light; colours only from tokens | MP-CV-13 |
| 6 | the CV pages | the header is shown at 1280 | `cv/` is in the nav and marked current; on the home page it is not current | MP-SHELL-06, 07 |
| 7 | a phone | the menu button is pressed | a panel lists the sections; choosing `cv/` opens the CV; Escape or a tap outside closes it; focus returns to the button | MP-SHELL-11 |
| 8 | the CV page | it is printed | light, one column, no header / footer / buttons; no project block split across pages | MP-CV-15 |
| 9 | the CV page | its end is reached | the note (PDF and phone) and "updated 23.12.2026" sit above the footer, in the page's language | MP-CV-11, 12 |
| 10 | `/cv` | `укр` is pressed | `/uk/cv` opens; canonical and hreflang point at the twin pages | MP-SHELL-08 |
| 11 | the CV page | it is checked for controls | no `↓ cv.pdf` button yet (f5) — no control leads nowhere | MP-CV-02 (f5) |
| 12 | the repository | all checks run | pass with no warnings, Chromium and WebKit | — |

## Area documents
- `docs/features/cv.md` — the page, its layouts, print; `docs/features/shell.md` — the nav's first section and the menu.

## Risks and open questions
- The phone menu panel is not drawn: mine, kept in the Console style; the design review checks it against the boards'
  language.

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-23 | verifying → building | code review: 1 blocking (print: the address drawn over the link), 2 major (side-column page breaks; renderer fields untested); design review: 14 differences (print overlap, plain-text domain, page breaks, dark print paper, phone details); my decisions recorded in decisions.md |

## Review
2026-12-23 · `code-reviewer`: 1 blocking (print drew the address over the link), 2 major (side-column page breaks;
renderer fields untested), minors — fixed. `design-reviewer`: 14 differences — 12 fixed, 2 settled by my decisions
(education titles, the phone employer line). Narrow re-checks: code 20/21 fixed, 4 test gaps; design 10 fixed, 2 side
effects (menu panel edge, 19 px project names) — all fixed in a last round, each new test proven to fail without its
fix; no third review (kit rule), my own look at 375 / 1280 and the open menu. Proof: 160 unit tests, 79 e2e (Chromium
+ WebKit; the A4 PDF test in Chromium), print tests (`e2e/cv-print.spec.ts`), the content contract
(`e2e/cv-content.spec.ts`), `check:i18n`, `check:content`, `npm audit` 0.
