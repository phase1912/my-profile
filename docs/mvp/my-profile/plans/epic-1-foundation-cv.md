# Epic · Foundation and CV

**Level:** epic (1 of 3) · **Status:** done (merged 2026-12-24, cb29db2; f2 criteria 7–10 wait for the owner's Cloudflare setup) · **Issue:** phase1912/my-profile#1 ·
**Branch:** `feature/my-profile-foundation-cv` · **PR:** — · **Progress page:** https://claude.ai/artifact/3m7ABqAhhDSfiBuVoVoJhG

## What a person gets
A recruiter opens the site on a phone or a laptop, reads Bohdan's full CV in English or Ukrainian,
in a dark or light theme, and downloads it as a PDF in the layout of his original CV. The site has its
frame — header, footer, navigation, language switch, theme toggle — and deploys itself to Cloudflare
Pages on every merge. Until epic 2, the home page is a short hero that leads to the CV.

## Source
- Design: `B-cv-desktop`, `B-cv-phone`, the header and footer of every B board, `PDF-1`..`PDF-4`
  → inventory screens `MP-SHELL`, `MP-CV`, `MP-PDF`.
- CV facts: the original CV (2026-03) and the owner's words of 2026-12-23 (`../decisions.md`).

## Features, in order
| # | Feature | Source ids | Plan | Status |
|---|---|---|---|---|
| 1 | Site shell: Astro, tokens for both themes, header, footer, theme toggle, `/` and `/uk/`, a short temporary home, lint and tests | MP-SHELL-01, 02, 08, 09, 10, 12, 14, 15, 17, 18, 20, 21 | `plans/f1-site-shell.md` | done |
| 2 | CI and deploy: i18n and content checks, GitHub Actions, Cloudflare Pages, e-mail link, analytics | MP-SHELL-13, 16, 19 | `plans/f2-ci-deploy.md` | committed; 7–10 wait for Cloudflare setup |
| 3 | CV data: one JSON Resume-like file per language with a schema; the banned-words check | MP-CV-05..10, 12, 16; MP-SHELL-16 | `plans/f3-cv-data.md` | done |
| 4 | CV page: phone and desktop, both themes, buttons, print styles; the nav's first section cv/ and the phone menu | MP-CV-01..04, 11, 13..15; MP-SHELL-06, 07, 11 | `plans/f4-cv-page.md` | done |
| 5 | CV as PDF: the A4 template in the original layout, Playwright print at build time in `en` and `uk`, the private copy with the phone | MP-PDF-01..08; MP-CV-02 | `plans/f5-cv-pdf.md` | done |

Order: the shell and the checks first (every later feature lands on them), the data before the
page, the page before the PDF (the PDF reuses its data loaders).

## End-to-end scenarios — the epic's acceptance criteria
| # | A person… | …does, from start to end | …and then | Test |
|---|---|---|---|---|
| 1 | a recruiter on a 375 px phone | opens `/` → menu → cv/ → scrolls to Education → taps ↓ cv.pdf | gets `cv-bohdan-razhyk-en.pdf`; its text has the name, all five employers and no phone number; no sideways scroll on the way | `e2e/epic1.spec.ts › recruiter on a phone` |
| 2 | a Ukrainian reader | opens `/cv` → switches to укр → reloads → opens `/` | stays in Ukrainian (`/uk/cv`, `/uk/`); the PDF button gives `cv-bohdan-razhyk-uk.pdf` | `e2e/epic1.spec.ts › ukrainian reader` |
| 3 | a visitor who likes light | opens the site (dark) → switches to light → goes to cv/ → reloads | the light theme stays; a fresh browser opens dark again | `e2e/epic1.spec.ts › theme is remembered` |
| 4 | a recruiter at a laptop | opens `/cv` at 1280 px → prints the page | the print view is light, one column, without header, footer or buttons | `e2e/epic1.spec.ts › cv prints cleanly` |
| 5 | anyone | opens every page of the epic in both languages and themes at 375, 768, 1280 | no sideways scroll, every text present in both languages, no banned word | `e2e/epic1.spec.ts › every page, every width` |

## Scenario proof
2026-12-24 · `e2e/epic1.spec.ts` (+ `e2e/epic1-sweep.ts`): all five pass in Chromium and WebKit (iPhone); each was
broken once on purpose and failed for its own break (a dropped employer and a fake phone in the PDF; no language
redirect; the theme stored under a wrong key; the header printed; sideways scroll, an unfilled token, Cyrillic in
English, English in Ukrainian, a missing point in one language). Row 5's stop-list part is `npm run check:content`
over `dist/` and the PDFs' text — tests never read the private list.

## Decisions
| Date | Question | Answer |
|---|---|---|
| 2026-12-23 | Languages and addresses | `/` English, `/uk/` Ukrainian; the switch remembers; no redirect by browser language |
| 2026-12-23 | Default theme | dark until the visitor switches; remembered |
| 2026-12-23 | Ukrainian texts | I translate, the owner reads before release; the build fails on a missing language |
| 2026-12-23 | PDF | own A4 template in the original layout; Playwright at build time; private copy with the phone built locally |
| 2026-12-23 | E-mail | hello@gaurastudio.com via Cloudflare Email Routing, turned on by the owner |
| 2026-12-23 | Analytics | Cloudflare Web Analytics, no cookies, no banner |
| 2026-12-23 | Home until epic 2 | mine: a short hero (photo, name, role, ↓ cv.pdf, cv/) so `/` is never empty — revisit with the owner |

## Impact on what exists
- A new repository; nothing else changes. The planning-apps monorepo, Budget Planner, Life Planner
  and the identity service are not touched by this epic.
- DNS: none — the site lives on its pages.dev address; the root gaurastudio.com keeps redirecting to
  budget.gaurastudio.com.
- Outside services the owner sets up: the GitHub repository (on his word), a Cloudflare Pages project
  with a token limited to Pages, Email Routing for hello@, Web Analytics.

## Area documents
`docs/features/shell.md` (frame, themes, languages), `docs/features/cv.md` (CV data, page and PDF).

## Later or cut, by the owner
- Status page (MP-STATUS) — later (2026-12-23).
- Final address — later (2026-12-23).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-23 | — → planned | discovery closed; all questions answered |
| 2026-12-23 | planned → building | repository created (owner's word), issue #1, f1 planned |
