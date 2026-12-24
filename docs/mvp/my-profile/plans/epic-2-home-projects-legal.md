# Epic · Home, projects and legal

**Level:** epic (2 of 3) · **Status:** done · **Issue:** phase1912/my-profile#3 ·
**Branch:** `feature/my-profile-home-projects-legal` (cut from epic 1's branch; its PR targets `main` since epic 1
merged on 2026-12-24) · **PR:** phase1912/my-profile#4 (draft) ·
**Progress page:** https://claude.ai/artifact/3m7ABqAhhDSfiBuVoVoJhG

## What a person gets
A visitor landing on the site meets the owner: his photo, a typed `$ whoami`, what he does, and his three
projects with real screenshots. Each project has its own page: what it does, how it is built, its milestones
and its legal links. The home page shows how busy the work is: a commit heatmap since 2026-08-18, the counts
and the next public tasks, refreshed every night without any token to the private code in the public
repository. Anyone looking for an app's privacy policy, terms or support finds them on one legal page.

## Source
- Design: `B-home`, `B-project`, `B-legal` → inventory `MP-HOME`, `MP-PROJECT`, `MP-LEGAL`; the undrawn
  projects index (`MP-PROJECTS-01`) and the Life Planner and Accounts pages (`MP-PROJECT-10`) are drawn on
  the canvas before they are built (owner, 2026-12-23).
- Data: card 2 of `decisions.md` — the monorepo sends the data.

## Features, in order
| # | Feature | Source ids | Plan | Status |
|---|---|---|---|---|
| 6 | Nightly data feed from the monorepo: commit grid, counts, public tasks | MP-HOME-12, 13, 14 (data); MP-TASKS-05, 06, 09, 10, 11 (data) | `plans/f6-data-feed.md` | done |
| 7 | Project pages and the projects index (the index, Life Planner and Accounts pages drawn on the canvas first) | MP-PROJECT-01..11, MP-PROJECTS-01, MP-SHELL-03 | `plans/f7-project-pages.md` | done |
| 8 | Home: hero, projects with screenshots, activity, open tasks | MP-HOME-01..18 | `plans/f8-home.md` | planned |
| 9 | Legal and support | MP-LEGAL-01..06 | `plans/f9-legal.md` | planned |

Order: the feed's shape first (the home page and, in epic 3, the tasks page read it); the project pages before
the home page, whose `how it's built →` and `ls projects/ →` link to them (no dead links); legal last (it only
links out). Changed on 2026-12-24: the first draft put the home page before the pages it links to. The writing section of the home page stays hidden
while there are no posts (MP-HOME-15/16); the status link waits (MP-LEGAL-07).

## End-to-end scenarios — the epic's acceptance criteria
| # | A person… | …does, from start to end | …and then | Test |
|---|---|---|---|---|
| 1 | a recruiter on a 375 px phone | opens `/` → watches `$ whoami` type → `cd projects/` → Budget Planner's `how it's built →` → reads the page → `← all projects` | the projects index lists Budget Planner, Life Planner and Accounts; no sideways scroll on the way | `e2e/epic2.spec.ts › recruiter meets the projects` |
| 2 | a Ukrainian visitor | opens `/uk/` → the projects index → Life Planner's page → its legal row | everything is in Ukrainian; privacy, terms, support and delete-account point at family.gaurastudio.com | `e2e/epic2.spec.ts › ukrainian visitor` |
| 3 | a curious developer at a laptop | opens `/` → hovers heatmap days → reads the counts → `all tasks →` is shown only once the tasks page exists | each cell names its day and count from the nightly feed; the counts equal the feed's; the four newest open public tasks are listed | `e2e/epic2.spec.ts › activity from the feed` |
| 4 | the same site built with no feed yet | opens `/` | the activity and tasks blocks are absent — no zeros, no sample data — and the rest of the page is whole | `e2e/epic2.spec.ts › no feed, no fake numbers` |
| 5 | someone looking for an app's policy | footer → legal → each app card | Budget Planner's links open budget.gaurastudio.com `/privacy`, `/terms`, `/help` (delete-account goes to `/help`), Life Planner's open family.gaurastudio.com; the e-mail opens the mail app | `e2e/epic2.spec.ts › legal links` |
| 6 | anyone, with reduced motion or not | opens every page of the epic in both languages and themes at 375, 768, 1280 | no animation with reduced motion; no sideways scroll, no placeholder text, every page and its twin hold the same content | `e2e/epic2.spec.ts › every page, every width` |

## Decisions
| Date | Question | Answer |
|---|---|---|
| 2026-12-23 | Where the heatmap, counts and tasks come from | the monorepo's nightly workflow sends a JSON with a deploy key that writes only to this repository (owner, card 2) |
| 2026-12-23 | Life Planner screenshots | real ones from Life Planner on demo data, never the owner's data (owner, card 2) |
| 2026-12-23 | Undrawn pages | drawn on the canvas on the existing templates before they are built (owner, card 2) |
| 2026-12-24 | How the feed reaches the build | it lives in a separate public repository with no secrets, `phase1912/my-profile-data`; every build fetches it; with none the dependent blocks are hidden (me — `plans/f6-data-feed.md`) |

## Impact on what exists
- The private monorepo gets one nightly workflow and a small script (no app, server or deploy changes); its PR
  is merged only on the owner's word. It runs on GitHub-hosted minutes, about a minute a night.
- A new public repository `phase1912/my-profile-data` holds only `feed.json`; this repository gains a nightly scheduled build and deploy, and
  new pages; epic 1's pages keep working (the header gains `projects/` once its page exists, MP-SHELL-03).
- Released apps, their servers and the legal pages at budget.gaurastudio.com and family.gaurastudio.com are
  only linked to, never changed.

## Area documents
- `docs/features/feed.md` (new): the data feed, its shape, its checks and the owner's setup.
- `docs/features/home.md`, `docs/features/projects.md`, `docs/features/legal.md` (new).
- `docs/features/delivery.md`, `docs/features/shell.md`: the nightly build and the `projects/` nav item.

## Later or cut, by the owner
- The Accounts card on the legal page — cut (2026-12-23).
- The status link (MP-LEGAL-07) — later, with the status page (2026-12-23).
- The writing section on the home page — hidden until the first post (2026-12-23).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | todo → building | epic 1's PR is ready; branch cut from it |
| 2026-12-24 | building → verifying | f6–f9 committed; the six scenarios in `e2e/epic2.spec.ts` green in Chromium and WebKit (full suite 192 passed) |
| 2026-12-24 | verifying → done | CI green; PR #4 merged into main (4b96908) |
