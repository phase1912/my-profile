# Foundation and CV · f5 CV as PDF

**Status:** done · **Epic PR:** phase1912/my-profile#2 (draft) · **Inventory:** MP-PDF-01..08; MP-CV-02

## What the person can do
A recruiter presses `↓ cv.pdf` on the CV page and gets Bohdan's CV as an A4 PDF in the layout of his original CV,
in the page's language. Bohdan builds a private copy with his phone number on his own machine, for the
recruiters he writes to himself.

## Source
- Design: canvas page "CV as PDF", artboards `PDF-1`..`PDF-4` (saved in `~/Library/Caches/my-profile-design/`) →
  inventory `MP-PDF`; typography from the original CV of 2026-03 (`original-cv-2026-03.pdf` in the same folder),
  which wins on type.
- Data: `getCv(locale)` (f3). Decisions: PDF built at build time with Playwright; the phone only in the private copy
  built locally from an untracked file; en and uk (cards 3 and 4 of `../decisions.md`).

## Scope
- Covers: MP-PDF-01 (A4 layout), 02 (contacts without phone), 03 (sections), 04 (built at build time), 05 (private
  copy), 06 (page breaks), 07 (file names), 08 (Ukrainian PDF); MP-CV-02 (`↓ cv.pdf` on the CV page, phone and desktop).
- Leaves for later: the home page's `↓ cv.pdf` — epic 2 (f7) uses the same file.

## Client and build
- **Template:** an internal page per language (`/_print/cv-en/`, `/_print/cv-uk/`, `noindex`, not linked, removed
  from `dist/` after printing) rendering the CV data in the original layout: centred tracked name, serif title,
  centred contacts line (e-mail, LinkedIn, GitHub as links, and the site's address only when `SITE_URL` is set), centred
  uppercase section heads, 1 pt black rules after Summary / Languages / Work experience, companies with role and dates on
  one line, "Projects:", project names, "Technologies:", points, "Achievements:", education with places and dates.
  Fonts self-hosted (Nunito Sans, Playfair Display, with Cyrillic; every character covered by an approved face).
  Flowing A4 with the original CV's page geometry (2 cm top and bottom, 36 pt sides): a project, an education entry and the languages block are
  never split; headings never end a page. Type follows the original CV where it differs from the artboards.
- **Printing:** an Astro integration (or a post-build script run by `npm run build`) starts the built site, opens each
  template in Playwright Chromium and writes `dist/cv/cv-bohdan-razhyk-en.pdf` and `…-uk.pdf` (A4, print
  backgrounds, PDF title and author metadata, selectable text, fonts embedded).
- **Private copy:** `npm run pdf:private` reads `private/contact.json` (`{"phone": "…"}`, git-ignored), builds both PDFs
  with the phone in the contacts line into `private/out/`; refuses to run in CI; never writes into `dist/`.
- **Button:** `↓ cv.pdf` on the CV page (`B-cv-desktop` and `B-cv-phone` styles) links the PDF of the page's language
  with `download`; shown only when the file exists in the build.
- **Checks:** the build writes each PDF's text (with link URIs, title, author, outline) to a hash-bound sidecar in
  `dist-pdf-text/` that the npm-free Content job scans with the stop list; any tracked PDF fails the check; a test reads both PDFs and asserts the name, all five employers, the section heads, the page count range and
  that no phone number appears.
- **CI:** Playwright Chromium is installed before the build in the Checks job (the build now prints PDFs); the Deploy
  job ships the PDFs from the tested `dist/`.

## Impact on what exists
- `npm run build` now needs Playwright's Chromium locally and in CI (installed before the build); build time grows by
  a few seconds.
- The content check's "a PDF it cannot read fails" rule becomes "PDFs are read and scanned".
- The CV page gains the button; its tests that "no ↓ cv.pdf yet" flip.
- New fonts (Nunito Sans, Playfair Display, Noto Sans Symbols) and `pdfjs-dist` (text reading in the Checks job only).
- CI: Playwright Chromium installed before the unit tests and the build; a second artifact `pdf-text` for the Content job.
- Hooks: a new `pre-commit` refuses staged documents (PDF and office files); `check:content` refuses tracked ones.
- The private copy's command refuses any output outside `private/**` or outside the repository.

## Steps
- [x] print template · - [x] fonts · - [x] print step in the build · - [x] private command · - [x] button
- [x] PDF text sidecar for the content check · - [x] tests · - [x] CI order

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | `npm run build` | it finishes | `dist/cv/cv-bohdan-razhyk-en.pdf` and `…-uk.pdf` exist, A4, with selectable text and embedded fonts; the print templates are not in `dist/` | MP-PDF-04, 07 |
| 2 | the English PDF | its text is read | name, title, contacts (e-mail, LinkedIn, GitHub, site) and no phone; Summary, Hard skills, Languages, Work experience, Education in order; all five employers with their projects | MP-PDF-02, 03 |
| 3 | the PDFs | they are compared with the original CV (and `PDF-1`..`PDF-4`) | the layout matches the original: centred tracked name, serif title, centred section heads, 1 pt rules, Projects / Technologies / Achievements blocks, justified text, dates right-aligned | MP-PDF-01 |
| 4 | a long project near a page end | the PDF is printed | its heading and first lines are never split from each other; no line is cut | MP-PDF-06 |
| 5 | the Ukrainian PDF | its text is read | the same structure in Ukrainian, Cyrillic rendered with the embedded fonts | MP-PDF-08 |
| 6 | `private/contact.json` with a phone | `npm run pdf:private` runs locally | both PDFs with the phone appear in `private/out/`; nothing in `dist/` or git changes; in CI the command refuses | MP-PDF-05 |
| 7 | the CV page in either language, phone and desktop | `↓ cv.pdf` is pressed | the PDF of that language downloads | MP-CV-02 |
| 8 | the built PDFs | `check:content` runs | their text is scanned with the stop list (entry numbers only) | MP-PDF-02 |
| 9 | CI | the Checks job runs | Chromium is installed before the build; the PDFs are part of the tested artifact that is deployed | MP-PDF-04 |
| 10 | the repository | all checks run | pass with no warnings, Chromium and WebKit | — |

## Area documents
- `docs/features/cv.md` — the PDF, the private copy, how to rebuild them.

## Risks and open questions
- Page count: the canvas drew four pages; with the original CV's 10 pt type, 3 pt gaps and whole projects the CV
  prints on five (Education alone on the last page, as in the original). Tests accept four or five.

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | verifying → building | code review: 1 likely blocking (the arrow glyph fell back to a system font), 3 major (private copy could be written anywhere; committed PDFs unscanned; private copy's layout unchecked); design review: 4 projects split across pages, type differs from the original CV, lone separators, bookmarks — decisions recorded |

## Review
2026-12-24 · `code-reviewer`: 1 likely blocking (the arrow fell back to a system font), 3 major (private copy could be
written anywhere; committed PDFs unscanned; private copy's layout unchecked), minors — fixed. `design-reviewer`: projects
split across pages, type off the original CV, lone separators, bookmarks — fixed per my decisions (the original CV
wins). Re-checks: code — 1 new blocking (trailing slash in the site link would fail every deploying CI run) and
minors; design — name weight, justification, rule placement, bullets — all fixed in a last round, each new test
failing without its fix. Proof: `e2e/cv-pdf.spec.ts`, `e2e/cv-pdf-private.spec.ts`, `e2e/cv-pdf-button.spec.ts`,
`tests/deploy-build.test.ts` (a build with `SITE_URL` as in CI), `tests/pdf-*.test.ts`, `tests/check-content.test.ts`;
194 unit, 96 e2e, `check:content` 207 texts, `npm audit` 0; my own side-by-side of page 1 with the original CV.
5 pages per language.
