# My Profile — working rules

The personal developer site of Bohdan Razhyk: a static Astro site (TypeScript strict,
Tailwind CSS 4), English at `/` and Ukrainian at `/uk/`, dark and light themes. No back end.
The repository is **public**: everything committed here is visible to anyone.

`AGENTS.md` is this file, word for word, for editors that do not read `CLAUDE.md`. Change
both copies in one commit.

## Where things are

| Path                     | What                                                                     |
| ------------------------ | ------------------------------------------------------------------------ |
| `src/pages/`             | Pages; every page exists in English and under `src/pages/uk/`            |
| `src/layouts/Base.astro` | The frame: `<html lang>`, theme, hreflang, the inline head script        |
| `src/components/`        | Header, footer and page parts; they render, they do not fetch            |
| `src/i18n/`              | Interface words (`en.ts`, `uk.ts` typed as `en`) and path helpers        |
| `src/config/`            | Nav sections (`ready` flag) and outside links                            |
| `src/content/cv/`        | The CV, one JSON file per language (`docs/features/cv.md`)               |
| `src/content/projects/`  | One JSON file per project and language (`docs/features/projects.md`)     |
| `src/content/posts/`     | Posts `<en\|uk>/<slug>.md`; none yet (`docs/features/writing.md`)        |
| `src/assets/projects/`   | Project screenshots: 720 px JPEGs, no metadata, under 250 KB             |
| `src/lib/`               | Loaders, schemas, wording (`getCv`, `getFeed`, `getProjects`, `typeset`) |
| `src/data/`              | Git-ignored: the nightly data feed `npm run feed:pull` writes            |
| `src/styles/tokens.css`  | Colour tokens for both themes, mapped into Tailwind in `global.css`      |
| `src/scripts/`           | The only client code: theme, language memory, phone menu, typing switch  |
| `e2e/`                   | Playwright, one test per acceptance criterion, named by its inventory id |
| `tests/`                 | Vitest for helpers and scripts                                           |
| `scripts/`               | Checks, smoke test, build steps, `pdf:private`, `feed:pull`              |
| `tools/deploy/`          | The deploy job's own locked wrangler; nothing else installs it           |
| `.githooks/`             | Local stop-list guards on commit messages and pushes                     |
| `public/_headers`        | Security headers for Cloudflare Pages; the build fills in the CSP hashes |
| `docs/mvp/my-profile/`   | Inventory, decisions, plans, progress                                    |
| `docs/features/`         | How each area works today (`projects.md`: the projects pages)            |

## Commands

- `npm install` once (Node 24, `.nvmrc`), then `npx playwright install chromium webkit`: the
  build prints the CV PDFs with Chromium.
- `npm run dev` — port 4330. `npm run preview` — serves `dist/` on port 4331. Never use 5173
  or 4321, and never stop a process you did not start.
- `npm run feed:pull` — copies the data feed (`feed.json` in the public repository
  `phase1912/my-profile-data`, written nightly by the private monorepo) to the git-ignored
  `src/data/feed.json`; "no feed yet" without one.
  The build reads it through `getFeed()` and fails on a feed that breaks its schema
  (`docs/features/feed.md`); `FEED_FILE` names another file.
- `npm run build` also prints `dist/cv/cv-bohdan-razhyk-{en,uk}.pdf` from internal print
  templates it then deletes, and writes their text to `dist-pdf-text/` for `check:content`
  (`docs/features/cv.md`).
- `npm run pdf:private` — the PDFs with the owner's phone, from the git-ignored
  `private/contact.json`, into `private/out/` (`--site <https://…>` adds the site's address);
  refuses in CI and writes only under `private/` or outside the repository. Never open, print
  or copy the files in `private/`; no PDF or office document is ever committed
  (`check:content` and the `pre-commit` / `pre-push` hooks refuse one).
- Before a commit, with no warnings left:
  `npm run format:write && npm run lint && npm run check && npm test && npm run check:i18n && npm run build && npm run test:e2e && npm run check:content && npm audit`.
- `npm run check:content` reads the owner's stop list from `private/stop-words.txt`
  (git-ignored) and checks the build (the PDFs through their extracted text), the committed
  files, every line the branch's commits add and their messages.
  Never print, copy or commit that list; the check reports entry numbers only. The git hooks
  in `.githooks` (turned on by `npm install`) run it on commit messages and before a push, and
  refuse a staged document before a commit.
- CI (`.github/workflows/ci.yml`) runs the same checks and deploys to Cloudflare Pages, on
  pull requests, pushes to `main` and every night on `main` (the feed); how it works is in
  `docs/features/delivery.md`, the owner's one-time setup in `docs/setup.md`.
  The Cloudflare token and the stop list stay out of every step that runs the site's npm
  dependencies; branch protection requires only the `CI result` check.

## Rules

- **Two languages.** Every word a visitor reads is in `src/i18n/en.ts` and `src/i18n/uk.ts`;
  a missing key fails `astro check`. A new page gets its Ukrainian twin under `src/pages/uk/`.
- **Phone first.** Base classes are the phone; `md:`/`lg:` add wider layouts. No sideways
  scroll at 375 px, touch targets at least 44 px, checked at 375, 768 and 1280 px in both
  themes.
- **Tokens only.** Colours come from `src/styles/tokens.css` through Tailwind's names
  (`bg-ground`, `text-muted`, `border-line`…); Tailwind's own palette is switched off. Type,
  spacing and radii the design needs beyond Tailwind's scale go into `@theme` in `global.css`.
  The one exception is the CV PDF's own stylesheet (`src/styles/cv-pdf.css`): paper is not
  themed, so it sets its black and white and its point sizes itself, from the original CV.
- **Static HTML.** No client JavaScript except the theme toggle, the language memory, the
  phone menu, the typing animation, the tasks filters, the post's contents highlight and its
  copy-link button. Reduced motion turns every animation off.
- **No dead links.** A nav section shows only when its page exists (`ready` in
  `src/config/nav.ts`).
- **Limits.** A file stays under 400 lines, a function under 60; ESLint `complexity` 15, no
  `any`.
- **Public text.** Hosting is described as Google Cloud only; receipt reading only in general
  words; no employer's internal project or team names; no phone number or personal e-mail; no
  placeholder text or fake data.

## Dependencies

- `package.json` `overrides` forces svgo's `css-select` to `^7.0.0` and `css-what` to `^8.1.0`.
  Astro 7 depends on svgo 4.1.0, which still asks for `css-select` 6 and `css-what` 7; those
  versions (and `domutils` 3) carry the advisories GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942,
  GHSA-9j36-46c5-8qff and the `domutils` ones fixed after 4.0.2. svgo was checked to optimise
  SVGs correctly on the newer versions. Astro runs svgo only on imported SVG files.
  **Drop the override** when an svgo release depends on `css-select` 7 / `css-what` 8.1 or
  later (or Astro stops using svgo), then confirm `npm audit` stays at 0.
- `pdfjs-dist` (reads the built PDFs' text) brings `@napi-rs/canvas`, an optional native
  binary for drawing pages, which nothing here uses. It stays: without it pdf.js prints
  polyfill warnings on every build (the build must have none), and stubbing it would mean a
  fake package with fake classes. It runs only in the Checks job, which holds no secret; the
  Content and Deploy jobs never install it.
- `@fontsource/noto-sans-symbols` gives the CV PDF the glyphs Nunito Sans lacks (→);
  `tests/pdf-glyphs.test.ts` keeps every printed character within the imported subsets.
- `npm audit` must report 0 vulnerabilities before a commit.

## Comments

- **Docstrings:** every public function, and every component with logic, gets one: its
  business purpose and non-obvious contract, 3–8 lines, citing the requirement id when one
  demands it. Self-evident UI primitives need none.
- **Inline comments:** only for the why the code cannot say. At most 5 lines; never restate
  the code; no commented-out code.

## Git

- One issue and one pull request per epic, one commit per feature.
- `main` is never pushed to; it is merged only with green CI, on the owner's word.
- Stage named files only (`git add <paths>`), never `git add -A`.
- Imperative subject under ~70 characters, a body saying why.
- No `Co-Authored-By` trailers, AI attribution or similar metadata in commits or pull requests.
