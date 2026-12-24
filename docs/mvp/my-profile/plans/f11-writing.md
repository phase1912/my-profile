# Tasks and writing · f11 Writing: posts, the index and RSS

**Status:** done · **Epic PR:** phase1912/my-profile#7 · **Inventory:** MP-POST-01..10, MP-WRITING-01, MP-SHELL-05,
MP-HOME-15/16

## What the person can do
When the owner adds his first post as a markdown file, the site grows a writing section: a `writing/` item in
the header, the latest posts on the home page, an index of all posts, a page per post with its contents, share
links and the next post, and an RSS feed. Until then none of it exists — no empty index, no "coming soon".

## Source
- Design: `B-post` → MP-POST-01..10; the writing index `B-writing` (drawn on the canvas on the existing templates,
  2026-12-24) → MP-WRITING-01; the home's writing rows on `B-home` → MP-HOME-15; the header item MP-SHELL-05.
- Owner: card 2 (no posts at launch: the writing section and nav item hidden; templates built so posts can be
  added later; the first post's text is the owner's — MP-POST-11, later), card 4 item 3 (a post in one language is
  listed in both languages and opens in its own language with a note such as "only in English").

## Scope
- Covers: MP-POST-01..10, MP-WRITING-01, MP-SHELL-05, MP-HOME-15, MP-HOME-16 (no section without posts).
- Later: MP-POST-11 (the first post's text, by the owner).

## Decisions (mine, 2026-12-24, to revisit)
- **Posts as files:** `src/content/posts/{en,uk}/<slug>.md` with front matter (title, lead, date, tags, `draft`);
  one schema for both languages; a post may exist in one language only. A `draft: true` post is shown by
  `npm run dev` only, never built.
- **Nothing without a post:** with no built post there is no `/writing/`, no post page, no `rss.xml`, no `writing/`
  in the header and no writing section on the home page.
- **One language only:** the other language's index lists the post with a note ("only in English" / «лише
  українською») and links to the post in its own language; the post page's language switch leads to the other
  language's writing index instead of a missing twin.
- **Read time:** words ÷ 200, rounded up, at least 1 minute, in the page's words.
- **Code highlighting:** at build time, with classes or CSS variables only — no `style=` attributes (the CSP has no
  inline styles); colours from the tokens in both themes.
- **Contents and copy link:** "on this page" links work without JavaScript; with it, the current heading is
  highlighted while scrolling. Copy link needs JavaScript and is not drawn without it; LinkedIn share is a plain link
  (new tab). Both scripts join the repo's list of allowed client scripts (`CLAUDE.md`).
- **RSS:** `/rss.xml` (English posts) and `/uk/rss.xml` (Ukrainian), RSS 2.0 written by the build without a new
  dependency; the post's `rss` link points at its language's feed, and each page with posts names it in `<head>`.
- **Home:** the latest three posts of the page's language (one-language posts included with their note), as
  `B-home` draws the rows; `all posts →` to the index.
- **Highlighting is quiet:** keywords and type names coloured as `B-post` draws them, strings in the accent and
  comments muted; operators and member names stay the plain code colour (design review, 2026-12-24).
- **Phone order:** "on this page" comes after the author row, before the body; share stays after the article.
- **Feeds per language:** a language with no post of its own has no `rss.xml` and no feed link.
- **What a post may hold:** markdown and plain HTML written by the owner, but never `<script>` or `<iframe>` (the
  build refuses them) — the closed list of client scripts holds.
- **Tests:** a test-only post (both languages, and one in English only) built into a throwaway site like the feed
  test builds — never in `src/content/posts/`, so the real site stays without posts.

## Backend
None.

## Client
- Content collection `posts`, schema in `src/lib/`; pages `src/pages/writing/index.astro`, `[slug].astro` and their
  `uk/` twins (generated only when posts exist); `rss.xml` endpoints; components in `src/components/writing/`;
  the home's writing section; `src/config/nav.ts` `writing/` ready exactly when a post is built.
- Scripts: contents highlight and copy link in `src/scripts/`, reduced motion respected (no smooth scroll with it).

## Impact on what exists
- Nothing changes on the deployed site while there is no post (proved by the real build's tests).
- With posts: the header, the home page and the sweeps of epics 1–3 pick up the new pages; the CSP gains the new
  scripts' hashes; `CLAUDE.md`/`AGENTS.md` list the two new client scripts.

## Steps
- [x] content model and test post · - [x] post page · - [x] index, home section, nav · - [x] RSS · - [x] scripts
- [x] Ukrainian · - [x] a test per criterion · - [x] docs

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | no post | the site is built | no `/writing/`, no post page, no `rss.xml`, no `writing/` in the header, no writing section on the home page | MP-HOME-16, MP-SHELL-05 |
| 2 | test posts, `/writing/` at 1280 px, dark | it opens | it matches `B-writing`: prompt, title, intro, posts newest first with date, read time and tags, `rss`, `← home`; `writing/` current in the header | MP-WRITING-01, MP-SHELL-05 |
| 3 | a post at 1280 px, dark | it opens | it matches `B-post`: breadcrumb `~/writing / <slug>`, meta (date, read time, tags), title, lead, author row with photo | MP-POST-01, 02, 03 |
| 4 | the post's markdown | the page is built | headings, paragraphs, a quote and highlighted code render; no `style=` attribute anywhere | MP-POST-04 |
| 5 | the contents | a heading link is pressed, the page scrolled | it jumps to the heading; with JavaScript the current heading is highlighted; without it the links still work | MP-POST-06 |
| 6 | the end of a post | `← all posts` and `next post →` are pressed | the index and the next post open in the same language; the last post has no `next post →` | MP-POST-05 |
| 7 | share | LinkedIn and copy link are pressed | LinkedIn opens its share page for the post in a new tab; copy puts the post's address on the clipboard and says copied; no copy button without JavaScript | MP-POST-07 |
| 8 | `rss` | it is pressed | the language's RSS feed opens: valid RSS 2.0 listing that language's posts with title, link, date and lead | MP-POST-08 |
| 9 | posts as files | a post lacks a required field, or a draft exists | the build fails naming the file and field; the draft is not built | MP-POST-09, 02 |
| 10 | a post in English only | `/uk/writing/` opens | it lists the post with «лише англійською» and links to the English post; the English post's language switch leads to `/uk/writing/` | MP-POST-10 |
| 11 | posts exist | `/` opens | the writing section shows the latest three posts as `B-home` draws them, with `all posts →` | MP-HOME-15 |
| 12 | 375 / 768 / 1280 px, both themes, both languages, reduced motion or not | the pages open | no sideways scroll, 44 px targets, Ukrainian words, nothing animates with reduced motion | MP-POST-01..10, MP-WRITING-01 |
| 13 | the repository | all checks run | pass with no warnings, Chromium and WebKit; epics 1–2 scenarios and f10 stay green | — |

## Area documents
- `docs/features/writing.md` (new: how to add a post, one-language posts, drafts, RSS); `docs/features/home.md`,
  `docs/features/shell.md`.

## Risks and open questions
- None open; the first post's text stays with the owner.

## Review
- Design (2026-12-24): 2 differences — code highlighting louder than `B-post` (now keywords, types, strings,
  comments only) and the end links not underlined — fixed; "on this page" moved before the body on a phone.
- Code (2026-12-24): 1 major — a flaky contents test — and minors (empty feeds, copy link without a clipboard,
  `<script>`/`<iframe>` in posts, unknown files in the posts folder…) — fixed. Re-check found the phone's reading
  order still put the contents after the body — fixed in the DOM (one article laid out as a grid) with a
  `compareDocumentPosition` test.

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | todo → planned | f10 committed; the writing index drawn on the canvas |
| 2026-12-24 | planned → building | canvas version `1798132783-d895` holds `B-writing` |
| 2026-12-24 | verifying → building | reviews: highlighting, end links, flaky test; re-check: reading order |
| 2026-12-24 | building → done | reading order fixed and tested |
