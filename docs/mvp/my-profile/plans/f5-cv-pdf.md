# Foundation and CV · f5 CV as PDF

**Status:** planned · **Epic PR:** phase1912/my-profile#2 (draft) · **Inventory:** MP-PDF-01..08; MP-CV-02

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
  centred contacts line (e-mail, LinkedIn, GitHub, the site's address from `SITE_URL` or gaurastudio.com), centred
  uppercase section heads, 2 px rules after Summary / Languages / Work experience, companies with role and dates on
  one line, "Projects:", project names, "Technologies:", points, "Achievements:", education with places and dates.
  Fonts self-hosted (Nunito Sans, Playfair Display, with Cyrillic). Flowing A4 with 1.3 cm margins: blocks keep
  together (`break-inside: avoid` on a project's head and first lines; headings never end a page).
- **Printing:** an Astro integration (or a post-build script run by `npm run build`) starts the built site, opens each
  template in Playwright Chromium and writes `dist/cv/cv-bohdan-razhyk-en.pdf` and `…-uk.pdf` (A4, print
  backgrounds, PDF title and author metadata, selectable text, fonts embedded).
- **Private copy:** `npm run pdf:private` reads `private/contact.json` (`{"phone": "…"}`, git-ignored), builds both PDFs
  with the phone in the contacts line into `private/out/`; refuses to run in CI; never writes into `dist/`.
- **Button:** `↓ cv.pdf` on the CV page (`B-cv-desktop` and `B-cv-phone` styles) links the PDF of the page's language
  with `download`; shown only when the file exists in the build.
- **Checks:** the content check reads the PDFs' text (a PDF text extractor dev dependency) and scans it with the stop
  list; a test reads both PDFs and asserts the name, all five employers, the section heads, the page count range and
  that no phone number appears.
- **CI:** Playwright Chromium is installed before the build in the Checks job (the build now prints PDFs); the Deploy
  job ships the PDFs from the tested `dist/`.

## Impact on what exists
- `npm run build` now needs Playwright's Chromium locally and in CI (installed before the build); build time grows by
  a few seconds.
- The content check's "a PDF it cannot read fails" rule becomes "PDFs are read and scanned".
- The CV page gains the button; its tests that "no ↓ cv.pdf yet" flip.

## Steps
- [ ] print template · - [ ] fonts · - [ ] print step in the build · - [ ] private command · - [ ] button
- [ ] PDF text reading in the content check · - [ ] tests · - [ ] CI order

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | `npm run build` | it finishes | `dist/cv/cv-bohdan-razhyk-en.pdf` and `…-uk.pdf` exist, A4, with selectable text and embedded fonts; the print templates are not in `dist/` | MP-PDF-04, 07 |
| 2 | the English PDF | its text is read | name, title, contacts (e-mail, LinkedIn, GitHub, site) and no phone; Summary, Hard skills, Languages, Work experience, Education in order; all five employers with their projects | MP-PDF-02, 03 |
| 3 | the PDFs | they are compared with `PDF-1`..`PDF-4` and the original CV | the layout matches: centred tracked name, serif title, centred section heads, thick rules, Projects / Technologies / Achievements blocks, dates right-aligned | MP-PDF-01 |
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
- Page count: the canvas drew four pages; the flowing template may end on three or four — both are fine as long as
  criterion 4 holds.

## Review
—
