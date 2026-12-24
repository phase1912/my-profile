# Home, projects and legal · f6 Nightly data feed

**Status:** done · **Epic PR:** phase1912/my-profile#4 · **Inventory:** MP-HOME-12, 13, 14 (data);
MP-TASKS-05, 06, 09, 10, 11 (data)

## What the person can do
Nothing visible yet: this feature makes the numbers real. Every night the private monorepo counts its own
commits, pull requests and public tasks and hands this repository a small JSON file; every build of the site
reads it. The home page (f7) and the tasks page (epic 3) only draw it. No token to the private code ever
lives in this public repository.

## Source
`decisions.md` card 2, item 1 (owner, 2026-12-23): a nightly monorepo workflow, its built-in token, a
deploy key that can write only to the site; the site rebuilds after it. Inventory notes on MP-HOME-12..14 and
MP-TASKS-05, 06, 09, 10, 11.

## Scope
- Covers: the feed's shape and checks, how it reaches every build, the nightly rebuild, the monorepo's
  workflow and script (a PR there), the owner's setup.
- Leaves for later: drawing the heatmap, counts and task preview — f7; the tasks board and its
  "updated <date>" — f10 (epic 3).

## Decisions (mine, 2026-12-24, to revisit)
- **Where the feed lives:** a separate, empty **public** repository `phase1912/my-profile-data`, one file
  `feed.json` on its `main`, written only by the monorepo's workflow. It holds no secrets: a write deploy key
  can push workflow files to any branch of its repository, and such a workflow would run with that
  repository's secrets — so the key must never have write access to the site repository (changed on
  2026-12-24 after the site builder found this; the first draft used a `data` branch of the site repository).
  Nothing is committed to the site every night.
- **How builds get it:** each build (CI on pull requests, `main` and the nightly schedule; locally
  `npm run feed:pull`) fetches `feed.json` from the data repository anonymously into the git-ignored
  `src/data/feed.json`. With no branch or
  file the build passes and the blocks that need it are not drawn — never zeros or sample data. A feed that
  breaks the schema fails the build, so a bad night keeps the last good site live.
- **When:** the monorepo runs at 03:47 UTC; the site builds and deploys `main` at 04:23 UTC (GitHub runs
  schedules on the default branch only, so this starts once the epics are merged).
- **What is counted:** non-merge commits on every branch pushed to GitHub since 2026-08-18, by anyone but
  bots, bucketed by day in Europe/Warsaw; merged pull requests since that day; active days = days with at least
  one commit. Only numbers leave the monorepo — no messages, names, e-mails or branch names.
- **Which tasks:** issues labelled `public`, open or closed as completed (closed as not planned are left
  out). App from `app:budget-planner`, `app:life-planner`, `app:accounts` (an issue without one is skipped);
  kind `bug` from `bug`, otherwise `feature`; status `done` when closed, `in-progress` with the
  `in-progress` label, otherwise `next`. The title is shown as written; a note and Ukrainian texts come only
  from marked lines in the body (`Public note:`, `Public title (uk):`, `Public note (uk):`) — the body
  itself never leaves.
- **Checked before it is public:** the data repository is readable by anyone the moment it is pushed, so the
  monorepo's publish job runs this repository's stop-list check over the file first (`check-content
  --files`), with the same `STOP_WORDS_B64`; a hit stops the push and prints entry numbers only. The site
  build validates the feed's shape on every build; its stop-list check sees the texts once a page draws them
  (f8, f10).
- **Three jobs, one kind of secret each:** `build` reads the monorepo's history and issues with the
  built-in token (read-only) and holds nothing else; `check` runs this public repository's stop-list check
  with the stop list and no key; `push` holds only the deploy key, runs no site code, and pushes the artifact
  only if its hash equals the one `build` reported (both with `permissions: {}`). Code from the public
  repository never runs next to a token to the private one, nor on the runner that holds the key (changed after
  the f6 review: the first version ran the check and the push in one job).

## Feed shape (version 1)
```json
{
  "version": 1,
  "generatedAt": "2026-12-24T03:47:12Z",
  "since": "2026-08-18",
  "timeZone": "Europe/Warsaw",
  "activity": {
    "days": { "2026-08-18": 14, "2026-08-19": 9 },
    "commits": 23,
    "pullRequests": 4,
    "activeDays": 2
  },
  "tasks": [
    {
      "app": "budget-planner",
      "kind": "bug",
      "status": "in-progress",
      "title": "…",
      "note": "…",
      "titleUk": "…",
      "noteUk": "…",
      "openedAt": "2026-12-01",
      "updatedAt": "2026-12-20",
      "closedAt": null
    }
  ]
}
```
Checks: no unknown fields; days only between `since` and `generatedAt`, each a positive whole number;
`commits` equals the sum of `days`, `activeDays` their count; `pullRequests` a whole number; at most 300
tasks; titles 1–120 characters, notes up to 240, no control characters; `closedAt` set exactly when
`status` is `done`; dates real calendar dates.

## Backend
None on the site. In the monorepo (PR on branch `feature/site-feed`, made in a temporary worktree outside the
main folder, removed after the push):
- `scripts/site-feed/` — `build_feed.py`, `feed_rules.py`, `feed_check.py` (standard library only; `git log`
  and the GitHub API with `GITHUB_TOKEN`; writes `feed.json`) and their unittest suites, fixtures only; a
  test that reads the workflow (criterion 7). PR phase1912/budget-planner#2151.
- `.github/workflows/site-feed.yml` — `schedule` + `workflow_dispatch` (and `build` alone on pull requests that
  touch it), `ubuntu-latest`, actions pinned by SHA. Jobs: `build` (contents/issues/pull-requests: read;
  fetch-depth 0; lint, `mypy --strict`, tests; the feed and its SHA-256 as outputs), `check` (`permissions: {}`;
  a no-credentials clone of `phase1912/my-profile@main`; `check-content --files` with `STOP_WORDS_B64` in that
  step only), `push` (`permissions: {}`; only `SITE_FEED_DEPLOY_KEY`; no site code; verifies the SHA-256, then
  pushes `feed.json` to `phase1912/my-profile-data` `main` over SSH with GitHub's pinned host keys, as
  `github-actions[bot]`). `push` and `check` run only from `main`.

## Client (this repository)
- `src/lib/feed.ts`: zod schema, `getFeed()` → the feed or `null`; `FEED_FILE` overrides the path (tests).
- `scripts/feed-pull.ts` (`npm run feed:pull`): fetch `feed.json` from `phase1912/my-profile-data`, write
  `src/data/feed.json`; "no feed yet" and exit 0 when the repository or file is missing; `.gitignore` gains
  `src/data/`.
- `scripts/check-content.ts --files <paths>`: scan only the named files (used by the monorepo).
- `.github/workflows/ci.yml`: the Checks job pulls the feed before the build; a nightly `schedule` builds and
  deploys `main`; `CI result` counts a scheduled deploy like a push to `main`.
- Words: none (nothing is drawn yet).

## Impact on what exists
- Callers: none read a feed today (searched `src/` for `feed`); f7 and f10 will.
- CI: one more step in Checks (a shallow fetch of one file), a nightly run (about four minutes of
  GitHub-hosted time in this public repository, which is free); deploys now also come from the schedule.
- Monorepo: one script folder, one workflow and one operations doc; no app, package, server or deploy changes, so the Budget Planner
  freeze rule (no merge touching `budget-planner/`, `dotnet/`, `identity/`, `packages/py`) is not crossed;
  still merged only on the owner's word. About a minute of private-repository minutes a night.
- Public repositories lose scheduled workflows after 60 days without activity in that repository; GitHub
  warns the owner by e-mail first and re-enabling is one click (the nightly push lands in the data
  repository, so it does not count for the site).
- A feed the site rejects fails every site build (pull requests too) until it is fixed: the producer applies the
  same rules first, and `docs/features/feed.md` has the runbook (fix or unlabel the issue, run "Site feed").
- Suites: this repository's whole chain; the monorepo PR runs its own CI.

## Steps
- [x] schema and loader with tests · - [x] feed pull · - [x] `check-content --files` · - [x] CI schedule and
  pull · - [x] monorepo script, tests, workflow, PR · - [x] docs and the owner's setup

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | a valid `feed.json` in the data repository | `npm run feed:pull && npm run build` (or CI) runs | `getFeed()` returns it unchanged and the build passes | MP-HOME-12, 13, 14 |
| 2 | no data repository, an empty one, or no file | the same runs | "no feed yet", the build passes, `getFeed()` is `null` | MP-HOME-12 |
| 3 | a feed with a broken rule (unknown field, a day outside the range, counts that do not add up, an unknown app, a 121-character title, `closedAt` on an open task) | the build runs | it fails naming the field; nothing is deployed | MP-HOME-13, MP-TASKS-06 |
| 4 | the workflow file | it is linted and read | Checks pulls the feed before the build; a nightly schedule builds, checks and deploys `main`; `CI result` requires the deploy on scheduled runs | MP-TASKS-10 |
| 5 | a feed whose title holds a stop-list entry (made-up list) | `check-content --files feed.json` runs | it exits 1 and prints the entry number and line only | MP-TASKS-09 |
| 6 | a fixture history and fixture issues | `build_feed.py` runs | days bucketed in Europe/Warsaw, merges and bots left out, merged PRs counted, labels mapped to app/kind/status, notes only from the marked lines, unlabelled and not-planned issues skipped, no name or e-mail in the output | MP-HOME-12, 13, MP-TASKS-05, 06, 09 |
| 7 | the monorepo workflow | it is read by a test | `build` has read-only permissions and no deploy key or stop list; `check` runs the site's stop-list check with no key; `push` holds only the key, runs no site code, verifies the feed's hash and pushes only `phase1912/my-profile-data` `main`; build → check → push | MP-TASKS-09 |
| 8 | the repository | all checks run | pass with no warnings | — |

## Area documents
- `docs/features/feed.md` (new): the shape, where it comes from, the checks, the schedule, the setup.
- `docs/features/delivery.md`: the feed step and the nightly build. `docs/setup.md`: the owner's steps.

## Owner's steps (after the monorepo PR is reviewed)
1. Create the empty public repository `phase1912/my-profile-data` (or let me, on his word) with Actions turned
   off and a ruleset on `main` that blocks deletion and force pushes; make a key pair in a temporary folder on
   his Mac (I give the commands; the key never passes through me) and delete it after step 3.
2. Add its public half to `phase1912/my-profile-data` — never to the site repository — as a deploy key with
   write access.
3. Add its private half to `phase1912/budget-planner` as the secret `SITE_FEED_DEPLOY_KEY`, and the same
   `STOP_WORDS_B64` as in this repository.
4. Protect this repository's `main` (already on the list) — good practice; the key has no access here at all.
5. Create the labels `public`, `app:budget-planner`, `app:life-planner`, `app:accounts`, `in-progress` in the
   monorepo (I can do it on his word) and label the issues he wants shown.
6. Merge the monorepo PR on his word; after this epic is merged (the check it runs lives in the site's
   `main`), run "site feed" once by hand to write the first `feed.json`.

## Risks and open questions
- Until the owner's steps are done the site shows no activity or tasks — by design, not a failure.
- Issue titles are public the moment they are labelled `public`; the stop-list check is the net, the label is
  the decision.

## Review
2026-12-24 · `code-reviewer` over both repositories: 5 major (the producer could publish texts the site rejects;
the site's code ran on the runner holding the deploy key; the owner's keys folder named in public docs; criteria 4
and 1 untested), 8 minor, 7 nits — fixed. Before the review the site builder found that a write deploy key on the
site repository could run workflows with its secrets; the feed moved to a separate data repository. Re-check: all
majors fixed; 20,375 random texts gave the same verdict on both sides; the producer now runs the site's own vector
file (`scripts/site-feed/feed-text-vectors.json`, shown failing on a wrong vector); wording nits fixed by me.
Accepted: a title made only of other invisible code points (e.g. U+00AD, U+3164) passes both sides — the owner's
label is the decision. Proof: `tests/feed.test.ts`, `tests/feed-text.test.ts`, `tests/feed-pull.test.ts`,
`tests/feed-source.test.ts`, `tests/feed-build.test.ts`, `tests/ci-workflow.test.ts`, `tests/check-content.test.ts`;
the monorepo's 45 unit tests (PR phase1912/budget-planner#2151).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | verifying → done | re-check clean of majors; last nits fixed by me |
| 2026-12-24 | verifying → building | code review: 5 major (producer could publish texts the site rejects; site code ran on the runner holding the key; the owner's keys folder in public docs; criteria 4 and 1 untested) and minors — fixes under way |
| 2026-12-24 | building → building | the site builder found that a write deploy key on the site repository could run workflows with its secrets; the feed moves to a separate public data repository with no secrets |
