# Stack — My Profile

A static site: Astro + TypeScript, Tailwind CSS, content in files, no back end. Hosted on
Cloudflare Pages. Proposed 2026-12-23; the owner sees it with the plan.

## Run it locally
- `npm install` once; `npm run dev -- --port 4330` (never 5173, the owner's live preview of
  Budget Planner; never 4321 if another Astro project runs).
- `npm run build` writes `dist/` (pages and both CV PDFs); `npm run preview -- --port 4331`
  serves the build.
- `npm run pdf:private` builds the CV PDF with the phone from `private/contact.json`
  (git-ignored) into `private/out/`; never committed, never deployed.

## Checks before a commit
- `npm run format:write && npm run lint && npm run check` — Prettier, ESLint (complexity 15,
  max-lines-per-function 60, no `any`), `astro check` (TypeScript strict).
- `npm run check:i18n` — every text and every CV field exists in `en` and `uk`; fails otherwise.
- `npm run check:content` — the content files match their schemas (zod), and no word from the
  owner's private stop list appears in public text. The list never lives in this public
  repository: CI reads it from the one-line base64 secret `STOP_WORDS_B64`, a local run from
  `private/stop-words.txt` (git-ignored). It scans the build, every tracked file and the branch's commit messages;
  `.githooks/pre-push` and `commit-msg` run it before anything leaves the machine.
- `npm test` — Vitest for data, schemas and helpers.
- Files stay under 400 lines; functions under 60.

## Browser tests
- Playwright against `npm run preview`, one test per inventory control named by its id
  (`MP-SHELL-09 theme toggle survives a reload`), plus each epic's end-to-end scenarios.
- The PDF test opens the built PDF and reads its text: the name, every employer, no phone.

## Widths and devices
- 375, 768, 1280 px; phone first (base classes are the phone, `md:`/`lg:` add wider
  layouts); no sideways scroll at 375; touch targets 44 px. Both themes at each width.
- Print: the CV page under print media emulation.

## Layers and rules
- `src/content/` holds data (CV per language, projects, posts later); `src/i18n/` holds the
  interface words; pages read content through typed loaders, components only render.
- Colours, spacing and type come from the tokens in `src/styles/tokens.css` (dark and light);
  no raw values in components.
- No client JavaScript except the theme toggle, the language memory, the phone menu, the
  typing animation and the tasks filters; everything else is static HTML.
- Reduced motion turns every animation off.
- Public text rules (owner, 2026-12-23): hosting is described as Google Cloud only; receipt reading
  in general words; no employer's internal project or team names.

## CI and deploy
- GitHub Actions on GitHub-hosted runners (public repository): checks, tests, build, Playwright.
- Deploy with `wrangler pages deploy dist` using a Cloudflare token limited to Pages
  (secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, created by the owner). Pull requests
  get a preview address; `main` goes to the project's pages.dev address.
- The data feed (epic 2) arrives as a commit from the monorepo's nightly workflow with a deploy key
  that can write only to this repository; the site holds no token to the monorepo.

## Commits and PRs
- One issue and one PR per epic, one commit per feature; `main` is never pushed to and is merged
  only with green CI, on the owner's word.
- Imperative subject under ~70 characters, body says why; no `Co-Authored-By` or AI attribution.
- `CLAUDE.md` and `AGENTS.md` carry the same text (the owner's convention).
