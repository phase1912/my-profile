# My Profile — decisions

Every question asked and the owner's answer, dated. The owner is Bohdan Razhyk.

## Sources

- **Design:** canvas https://claude.ai/artifact/Nu8PKrnPMgexmuDL1iZMay — page "Site designs",
  direction B (Console) artboards `B-home`, `B-cv-phone`, `B-cv-desktop`, `B-project`, `B-tasks`,
  `B-post`, `B-legal`, `B-status`; page "CV as PDF", artboards `PDF-1`..`PDF-4`. Directions A and C
  are rejected alternatives (`not-screens.md`). Saved outside git in `~/Library/Caches/my-profile-design/`.
- **CV facts:** the owner's CV of 2026-03 (`~/Library/Caches/my-profile-design/original-cv-2026-03.pdf`)
  plus the owner's words of 2026-12-23. The original CV wins on the PDF's typography; the canvas wins
  on the site.
- **Meaning of `data: have` in a new site:** the content is known (CV, owner's answers, existing URLs)
  and the static build serves it; `missing` means an outside service, a pipeline or content nobody has yet.

## Decided before this plan (owner, 2026-12-23)

- Product: a personal developer site, main name "Bohdan Razhyk", on gaurastudio.com; English and Ukrainian.
- Direction B (Console) chosen: dark by default with a light theme; typing `$ whoami`, a commit heatmap
  with real counts, project screenshots, the owner's photo.
- Content: hosting is described as Google Cloud only; receipt reading only in general words, with no
  technical detail; no employer's internal project or team names; Everest may be named; the
  MCP server works with any MCP agent (Claude, Copilot, Cursor). CV as detailed as the original.
- CV PDF: its own A4 template in the original layout, built at build time from the same data with
  Playwright; the copy with the phone is built locally from an untracked file.
- Size: a project of 3 epics — (1) foundation and CV with PDF, (2) home, project pages, legal,
  (3) tasks, writing, status. A pull request per epic.
- Repository: a separate public GitHub repository (created only on the owner's word).
- Hosting: Cloudflare Pages; a temporary pages.dev address for now. The final address (root
  gaurastudio.com or a subdomain such as profile.gaurastudio.com) is decided later; the root's
  current redirect to budget.gaurastudio.com stays untouched.
- Future idea, not in this project: the owner's own CV-builder app; the CV data is kept JSON Resume-like
  so a builder can read it later.

## Found in the code (2026-12-23)

- Budget Planner: budget.gaurastudio.com `/privacy`, `/terms`, `/help`; deleting an account is only inside
  the app (no public page).
- Life Planner: family.gaurastudio.com `/privacy`, `/terms`, `/support`, `/delete-account`.
- Accounts (identity): no public pages.
- DNS of gaurastudio.com is on Cloudflare, managed by Terraform in the planning-apps monorepo.

## Open questions (asked 2026-12-23)

Answers are written below as they come.

### Card 1 — 2026-12-23

1. **Data for the heatmap, counts and tasks** (MP-HOME-12..14, MP-TASKS-05..10) — owner likes a token
   but asked whether it can be stolen; if it is not safe, the grid waits. → follow-up asked in card 2.
2. **Status page** (MP-STATUS-01..05, MP-LEGAL-07) — **later**: no page and no links until monitoring is
   decided; no fake data on the site.
3. **E-mail** (MP-SHELL-13, MP-CV-03, MP-LEGAL-06) — **hello@gaurastudio.com with Cloudflare Email
   Routing** forwarding to the owner's mail; the owner turns it on in Cloudflare, I give the steps.
4. **Report a bug** (MP-TASKS-02) — **later**: a form on the site once there is a back end; no button now.

### Card 2 — 2026-12-23

1. **Data pipeline** (MP-HOME-12..14, MP-TASKS-05,06,09,10) — **the monorepo sends the data**: a nightly
   workflow in the private monorepo computes the counts, the daily commit grid and the issues labelled
   `public` with its built-in token, and writes a small JSON into the site repository with a deploy key
   that can only write to the site; the site rebuilds on that push. No token to the private code lives
   in the public repository. Needs a small PR in the monorepo (merged on the owner's word).
2. **Life Planner screenshots** (MP-HOME-10) — **real screenshots** captured from the local Life Planner on
   demo data (never the owner's real data); the drawn mocks are not shipped.
3. **Undrawn pages** (MP-PROJECTS-01, MP-WRITING-01, MP-PROJECT-10) — **build them on the drawn
   templates**: a projects index like the home list, a writing index, and project pages for Life Planner
   and Accounts on the Budget Planner template. They are drawn on the canvas before they are built.
4. **Posts at launch** (MP-HOME-15/16, MP-POST-11) — **none**: the writing section on the home page and
   the writing/ nav item are hidden while there are no posts; the post and writing templates are built so
   the owner can add posts later; the first post's text is the owner's (later).

### Card 3 — 2026-12-23

1. **Ukrainian** (MP-SHELL-16, MP-PDF-08) — **I translate, the owner reads** before release; the build fails
   when a text lacks one of the two languages.
2. **Languages and addresses** (MP-SHELL-08) — **`/` English, `/uk/` Ukrainian**; the switch remembers the
   choice; no automatic redirect by browser language.
3. **Default theme** (MP-SHELL-10) — **dark until the visitor switches**; the choice is remembered.
4. **Analytics** (new, MP-SHELL-19) — **Cloudflare Web Analytics**: no cookies, no banner.

### Card 4 — 2026-12-23

1. **Legal links** (MP-LEGAL-02, MP-LEGAL-04, MP-PROJECT-08) — Budget Planner's "delete my account and
   data" opens its **Help page**; the **Accounts card is cut** (its rules live in each app's policy).
2. **Monorepo data PR during the freeze** — **may merge, on the owner's word** (it reads history and issues
   only and deploys no app).
3. **Post in one language** (MP-POST-10) — listed in both languages, opens in its own language with a
   note such as "only in English".
4. **Design sources** — only the canvas and the old CV; nothing else.

All open questions are answered; no item waits.

### Card 5 — 2026-12-23 (after the f1 reviews)

1. **Footer on inner pages** (MP-SHELL-12) — **the full footer on every page** (contact and legal links); a
   page's own extra line ("updated", "rss", "← all projects") sits at the end of the page, above the footer.
2. **Phone header** (MP-SHELL-20) — **one row, as on `B-cv-phone`**: `~/bohdan-razhyk` · a link to the other
   language · a borderless theme icon · the menu (f4). The logo reads the same on every page.

Decided by me after the reviews, to revisit:
- A **404 page** in both languages (MP-SHELL-21): Cloudflare Pages otherwise serves the home page with 200 for
  any unknown address.
- The language links carry a marker so a choice made in a new tab is stored too; the stored-language redirect
  keeps the query and the anchor, and goes only to pages that have a twin in the other language.
- Commits in this public repository use the GitHub no-reply address (set in the repository's git config).
- Browser tests run in Chromium and WebKit (Safari's engine).

Decided by me after the f1 re-checks (2026-12-23), to revisit:
- The desktop language switch and footer links keep the drawn spacing; their 44 × 44 touch area is invisible
  around the text.
- In Ukrainian at 768 px, "Підтримка" may wrap to a second row in the footer (the drawn column cannot hold it).
- An unknown address under `/uk/` shows the one bilingual 404 in the English frame.
- The light footer, hero, phone header and 404 are not drawn; they follow the light palette of `B-cv-desktop`.

Decided by me during f2 (2026-12-23), to revisit:
- CI runs on pushes to `main` and on pull requests only; each epic's pull request is opened early as a draft, so
  every push runs CI and gets a preview address. (Changes "the PR at the end of the epic" to "a draft PR from the
  start, marked ready at the end".)
- The Cloudflare and stop-list secrets stay repository-wide: pull-request previews need the token, and pull
  requests from forks never receive secrets.
- The stop list lives only in the one-line base64 secret `STOP_WORDS_B64` and the git-ignored local file; the
  check covers the build, every tracked file, every added line of the pushed commits and their messages.
- Branch protection (the owner's setting) should require only the final "CI result" job.

Decided by me after the f4 reviews (2026-12-23), to revisit:
- Education titles on the CV page follow `B-cv-desktop`: "Woolf — MSc Computer Science", "IT STEP Academy — Software
  Engineering"; period, place and note in the muted line.
- On the phone each employer has one muted line (position or site plus its intro / platform), as on `B-cv-phone`.
- Printing the CV page gives the page's own content on white paper; the A4 PDF in the original layout is f5.
- The CV page switches to two columns at 1024 px.
- The phone shows every skill group from the data.
- `gaurastudio.com` under the independent job is plain text, not a link (the domain currently redirects elsewhere).
- The phone menu works without JavaScript too.
- Education titles read "<institution> — <area>" ("Woolf — Computer Science"); the degree stays in the muted line, so no new data field is needed.
- The CV PDF's contacts line shows the site's address only when the build knows it (`SITE_URL`, set in CI and for
  `npm run pdf:private` when given); without it the address is left out rather than pointing at a domain that still
  redirects elsewhere.
- The CV PDF follows the owner's original CV where it differs from the artboards: a project is never split across
  pages; name ≈ 14 pt bold, section heads medium weight, body ≈ 10 pt, rules ≈ 1 pt black, ≈ 3 pt between points,
  black ink. Its contacts stay clickable links; it carries bookmarks for every section and job; no line starts or
  ends with a lone "·".
- The CV PDF's section heads use Nunito Sans 600 (500 is visibly lighter than the original's Avenir Next Medium); it prints on five pages per language.
- The PDFs' text sidecar may split letter-spaced lines (the name, section heads) into pieces; that is accepted: every
  word the PDFs print comes from committed files (`src/content/cv/*.json`, `src/i18n/*.ts`) that `check:content`
  scans whole, so the sidecar is a second net, not the only one.

Decided by me during f6 (2026-12-24), to revisit:
- The nightly feed is written to a separate, empty public repository `phase1912/my-profile-data`, not into this
  repository. A deploy key with write access can push workflow files to any branch, and a workflow there runs with
  that repository's secrets (the Cloudflare token, the stop list); the data repository has none, so a leaked key
  gains nothing. This refines card 2 ("writes a small JSON into the site repository"): still no token to private code
  in public, and the key still writes to one public place only.
- The projects index and the Life Planner and Accounts pages were drawn on the canvas (2026-12-24, version
  `1798102651-e08e`) on the Budget Planner template, with facts only from the owner's notes and the monorepo's own
  docs; unknown or not-yet-public facts are left out (Life Planner's prices — switched off; a public web link — not
  open to outside testers yet; "built by me, alone" — not confirmed for the two new pages). Life Planner is "in
  development" with store labels "soon"; Accounts is "in production" and names its security only in general words.
- Life Planner's sub-line says it is made for families living in Poland (its planned store name); the owner may drop it.

Decided by me after the f7 reviews (2026-12-24), to revisit:
- Non-current nav items are muted everywhere, the phone menu included (the canvas showed them in the text colour only
  because of an accidental global link rule).
- The page's own back line (`← all projects`, `← home`) keeps the boards' 1 px rule above it, then the full footer.
- Budget Planner's and Accounts' "how it's built" blocks are lists of parts (`$ cat parts.txt`), not `tree` output:
  Budget Planner's real folders would name more of the receipt reading than the public-text rule allows, and Accounts
  has no folder of that name (its code is split across the monorepo); Life Planner's `tree` shows its real folders.
- Life Planner's "PL large / EN large" chips on the Lists screenshot are the app's own control ("Which name is large",
  its locale key `big`), not test data.
- Project screenshots enter the repository as 720-px-wide JPEGs (the pages never show them wider); Life Planner's
  slots use the screenshots' own 9 : 19.5 ratio like Budget Planner's.
- Accounts' diagram comment uses the `muted` token (the board's #8B949E is outside the palette); on a phone the diagram
  scrolls inside its card with a visible cue.
- Product names never break across lines; Ukrainian lines never start with a dash; "pull request" → «запит на злиття»,
  "in production" → «працює».
- Life Planner's "how it's built" text says Swift on the iPhone and Java on Android (the board said "Swift and Java
  pieces for the iPhone"; Java does not run on an iPhone — a fact fix, both languages).
- Accepted after the f7 re-check: Life Planner's Today screenshot shows its own translucent tab bar with the composer
  faintly under it (that is how the app draws it); on a phone the Accounts diagram's scroll fade overlaps the right
  edge of its keyboard focus ring.

Decided by me for f8 (2026-12-24), to revisit:
- With no feed the home draws no activity block and no tasks preview (no zeros, no sample data); a feed with no open or
  closed task drops only the tasks preview.
- The heatmap keeps the board's half-width card: from 768 px every week since 2026-08-18 (up to the latest 53), cells
  at the board's size while they fit, shrinking when there are more; a phone shows the latest 13 weeks with their own
  month names. Known minor, later: past ~40 weeks the first month name can touch the next at 1024 px, and 53 weeks give
  ~5.7 px cells at 1024–1050 px.
- The newest cell is the feed's own day (it shows that day's commits so far); 17 Aug, before `since`, is an empty slot.
- The tasks preview marks a closed bug `✓ fixed` and any other closed task `✓ done`; the app sits on a second muted
  line under the title.
- `$ whoami`'s cursor blinks five times, then stays solid (WCAG 2.2.2); the board blinks forever.
- The hero's years are counted from the CV like the `me.ts` card (words from five to fifteen, digits beyond).
- The `me.ts` card is the same in both languages (code, marked `lang="en"`); its `// years` comment uses `muted`.
- The counts label says «пул-реквести», as the Ukrainian CV does.

Decided by me for f9 (2026-12-24), to revisit:
- The footer's `legal & support` link sits in the copyright row at the right: `B-status` draws it at the left with the
  copyright at the right, but B-home and every other board keep the copyright at the left, and B-home wins.
- Every app address on the site (legal page, project pages, footer) comes from the project files; the footer's f1
  copy is gone.
- Budget Planner's sub-line on the legal page names its store name ("Called Budget Agent in the stores"), so it does
  not read as "in both stores" while the iPhone version is in review.
- The legal page's two cards stretch to half the width each (the board's grid does the same once the Accounts card is
  cut); the full footer stays on this page too.

Decided by me for f10 (2026-12-24), to revisit:
- The tasks board is built only when the build has a feed: no `now/` in the header, no `all tasks →`, and `/now/`
  answers the 404 page without one; a feed with no task builds the board with three "nothing here yet" columns.
- The filters are kept in the address (replaced, not pushed); without JavaScript every card shows and no filter bar
  is drawn; each change is announced by a polite status line.
- Filter buttons are 44 px tall (the board draws 40) for the touch-target rule; the `updated` line sits like the CV
  page's; light-theme values of the new `well`, `chip-on` and `lilac` tokens are mine.
- The intro keeps the board's "Found a bug? Tell me — it will show up here once I pick it up." with no button: the
  footer e-mail is the way to tell (report a bug stays later).
- The writing index was drawn on the canvas (2026-12-24, version `1798132783-d895`, board `B-writing`) from the
  B-projects frame, B-home's writing rows and B-post's meta line; its dates, read times and tags are sample values on
  the board only — the site shows only real posts.

Decided by me for f11 (2026-12-24), to revisit:
- Writing exists only with a built post: no `/writing/`, post pages, `rss.xml`, `writing/` item or home section
  before the owner's first post; test posts live under `tests/` and a deploy build refuses them.
- Code in posts is highlighted quietly: keywords and types as `B-post` draws them, strings in the accent, comments
  muted; posts may hold plain HTML but never `<script>` or `<iframe>`.
- The home's writing rows show the post's date (the board's "soon" was for posts not yet written) and end with
  `all posts →`, like `ls projects/ →`; on a phone "on this page" sits before the body.
- A post in one language is listed in the other with «лише англійською» / "only in Ukrainian"; each language's RSS
  holds its own posts only.
