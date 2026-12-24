# Epic · Tasks and writing

**Level:** epic (3 of 3) · **Status:** verifying · **Issue:** phase1912/my-profile#6 · **Branch:** `feature/my-profile-now-writing` (cut
from `main` after epic 2 merged, 2026-12-24) · **PR:** phase1912/my-profile#7 (draft) ·
**Progress page:** https://claude.ai/artifact/3m7ABqAhhDSfiBuVoVoJhG

## What a person gets
Anyone curious what the owner is working on opens `now/`: the public tasks and bugs of his apps on one board
(next, in progress, done), filtered by app and by kind, refreshed every night from the same feed as the home
page. When the owner publishes his first post, a writing index, the post page and an RSS feed appear; until
then nothing about writing is shown.

## Source
- Design: `B-tasks` → inventory `MP-TASKS`; `B-post` → `MP-POST`; the writing index (`MP-WRITING-01`) is not
  drawn and is drawn on the canvas on the existing templates before it is built (owner, 2026-12-23).
- Data: the nightly feed (f6, `docs/features/feed.md`); posts are markdown files per language (MP-POST-09).
- Later, by the owner: report a bug (MP-TASKS-02, needs a back end), the first post's text (MP-POST-11), the
  status page (MP-STATUS).

## Features, in order
| # | Feature | Source ids | Plan | Status |
|---|---|---|---|---|
| 10 | Tasks and bugs board with filters | MP-TASKS-01, 03..11; MP-SHELL `now/`; MP-HOME-14 (`all tasks →`) | `plans/f10-tasks.md` | done |
| 11 | Post template, writing index, RSS (hidden until the first post; the index drawn on the canvas first) | MP-POST-01..10, MP-WRITING-01, MP-SHELL `writing/`, MP-HOME-15/16 | `plans/f11-writing.md` | done |

Order: the board first (its data exists and it fills the last nav gap the feed can fill); writing second, since
nothing of it is visible before the owner's first post.

## End-to-end scenarios — the epic's acceptance criteria
| # | A person… | …does, from start to end | …and then | Test |
|---|---|---|---|---|
| 1 | a developer at a laptop, on a site built with a feed | opens `/` → `all tasks →` → `now/` → picks `life planner`, then `bugs` → clears to `all apps` | only that app's bugs show, the column counts follow, the empty columns say so; all cards return | `e2e/epic3.spec.ts › developer filters the board` |
| 2 | the same site built with no feed yet | opens `/` and looks for `now/` | no `now/` in the nav, no `all tasks →`, `/now/` is the 404 page | `e2e/epic3.spec.ts › no feed, no board` |
| 3 | a Ukrainian visitor on a 375 px phone | opens `/uk/now/` | Ukrainian words, task titles in Ukrainian where the feed has them, the columns stacked, no sideways scroll, filters reachable | `e2e/epic3.spec.ts › ukrainian visitor on a phone` |
| 4 | a reader, on a site built with a test post | `writing/` → the post → `next post →` → `← all posts` → `rss` | the index lists the posts newest first, the post renders its headings and code, the RSS lists the same posts; built with no post, none of it exists | `e2e/epic3.spec.ts › reader follows the writing` |
| 5 | anyone, with reduced motion or not | opens every page of the epic in both languages and themes at 375, 768, 1280 | no animation with reduced motion; no sideways scroll, no placeholder text, every page and its twin hold the same content | `e2e/epic3.spec.ts › every page, every width` |

## Decisions
| Date | Question | Answer |
|---|---|---|
| 2026-12-23 | Report a bug | later: a form once there is a back end; no button now (owner) |
| 2026-12-23 | Posts at launch | none; writing hidden until the first post; templates built (owner, card 2) |
| 2026-12-24 | The tasks page without a feed | not built at all: no `now/` nav item, no `all tasks →`, `/now/` answers 404 — the same rule as the home's activity block (me — `plans/f10-tasks.md`) |

## Impact on what exists
- The header gains `now/` (MP-SHELL) when a feed exists, `writing/` when a post exists; the home page gains
  `all tasks →` (MP-HOME-14) and, with posts, its writing section (MP-HOME-15/16).
- The CSP: the filters are a new client script (allowed by the repo's rules); its hash reaches `_headers`.
- The epic 1 and 2 sweeps pick up the new pages.

## Area documents
- `docs/features/tasks.md` (new), `docs/features/writing.md` (new); `docs/features/home.md`,
  `docs/features/shell.md`, `docs/features/feed.md` (its second reader).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | todo → building | epic 2 merged; branch cut from `main` |
| 2026-12-24 | building → verifying | f10 and f11 committed; the five scenarios in `e2e/epic3.spec.ts` green in Chromium and WebKit (full suite 288 passed) |
