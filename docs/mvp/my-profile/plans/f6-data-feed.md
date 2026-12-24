# Home, projects and legal · f6 Nightly data feed

**Status:** planned · **Epic PR:** phase1912/my-profile#4 · **Inventory:** MP-HOME-12, 13, 14 (data);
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
- **Where the feed lives:** the site repository's `data` branch, one file `feed.json`, written only by the
  monorepo's workflow. `main` stays protected, so the deploy key cannot touch it; nothing is committed to
  `main` every night.
- **How builds get it:** each build (CI on pull requests, `main` and the nightly schedule; locally
  `npm run feed:pull`) fetches `data:feed.json` into the git-ignored `src/data/feed.json`. With no branch or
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
- **Checked before it is public:** the `data` branch is readable by anyone the moment it is pushed, so the
  monorepo's publish job runs this repository's stop-list check over the file first (`check-content
  --files`), with the same `STOP_WORDS_B64`; a hit stops the push and prints entry numbers only. The site
  build checks it again.
- **Two jobs, two kinds of secret:** the monorepo's `build` job reads its history and issues with the
  built-in token (read-only) and holds nothing else; the `publish` job has no token to the monorepo
  (`permissions: {}`), checks out only this public repository's `main`, and holds the deploy key and the
  stop list. Code from the public repository never runs next to a token to the private one.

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
- `tools/site-feed/build_feed.py` — standard library only; reads `git log` and the GitHub API with
  `GITHUB_TOKEN`; writes `feed.json`. `tools/site-feed/test_build_feed.py` (unittest, fixtures only).
- `.github/workflows/site-feed.yml` — `schedule` + `workflow_dispatch`, `ubuntu-latest`, 5-minute timeout;
  jobs `build` (contents/issues/pull-requests: read; fetch-depth 0; tests; build; artifact) and `publish`
  (`permissions: {}`; download; checkout `phase1912/my-profile@main` without credentials; stop-list check;
  push to `data` over SSH with `SITE_FEED_DEPLOY_KEY`, only when the file changed, as
  `github-actions[bot]`). Actions pinned by SHA.

## Client (this repository)
- `src/lib/feed.ts`: zod schema, `getFeed()` → the feed or `null`; `FEED_FILE` overrides the path (tests).
- `scripts/feed-pull.ts` (`npm run feed:pull`): fetch `origin data`, write `src/data/feed.json`; "no feed
  yet" and exit 0 when the branch is missing; `.gitignore` gains `src/data/`.
- `scripts/check-content.ts --files <paths>`: scan only the named files (used by the monorepo).
- `.github/workflows/ci.yml`: the Checks job pulls the feed before the build; a nightly `schedule` builds and
  deploys `main`; `CI result` counts a scheduled deploy like a push to `main`.
- Words: none (nothing is drawn yet).

## Impact on what exists
- Callers: none read a feed today (searched `src/` for `feed`); f7 and f10 will.
- CI: one more step in Checks (a shallow fetch of one file), a nightly run (about four minutes of
  GitHub-hosted time in this public repository, which is free); deploys now also come from the schedule.
- Monorepo: two new files and one workflow; no app, package, server or deploy changes, so the Budget Planner
  freeze rule (no merge touching `budget-planner/`, `dotnet/`, `identity/`, `packages/py`) is not crossed;
  still merged only on the owner's word. About a minute of private-repository minutes a night.
- Public repositories lose scheduled workflows after 60 days without activity; the nightly push to `data`
  keeps it active.
- Suites: this repository's whole chain; the monorepo PR runs its own CI.

## Steps
- [ ] schema and loader with tests · - [ ] feed pull · - [ ] `check-content --files` · - [ ] CI schedule and
  pull · - [ ] monorepo script, tests, workflow, PR · - [ ] docs and the owner's setup

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | a valid `feed.json` on the `data` branch | `npm run feed:pull && npm run build` (or CI) runs | `getFeed()` returns it unchanged and the build passes | MP-HOME-12, 13, 14 |
| 2 | no `data` branch or no file | the same runs | "no feed yet", the build passes, `getFeed()` is `null` | MP-HOME-12 |
| 3 | a feed with a broken rule (unknown field, a day outside the range, counts that do not add up, an unknown app, a 121-character title, `closedAt` on an open task) | the build runs | it fails naming the field; nothing is deployed | MP-HOME-13, MP-TASKS-06 |
| 4 | the workflow file | it is linted and read | Checks pulls the feed before the build; a nightly schedule builds, checks and deploys `main`; `CI result` requires the deploy on scheduled runs | MP-TASKS-10 |
| 5 | a feed whose title holds a stop-list entry (made-up list) | `check-content --files feed.json` runs | it exits 1 and prints the entry number and line only | MP-TASKS-09 |
| 6 | a fixture history and fixture issues | `build_feed.py` runs | days bucketed in Europe/Warsaw, merges and bots left out, merged PRs counted, labels mapped to app/kind/status, notes only from the marked lines, unlabelled and not-planned issues skipped, no name or e-mail in the output | MP-HOME-12, 13, MP-TASKS-05, 06, 09 |
| 7 | the monorepo workflow | it is read by a test | `build` has read-only permissions and no deploy key or stop list; `publish` has `permissions: {}`, checks out only `phase1912/my-profile`, runs the stop-list check before the push and pushes only `data` | MP-TASKS-09 |
| 8 | the repository | all checks run | pass with no warnings | — |

## Area documents
- `docs/features/feed.md` (new): the shape, where it comes from, the checks, the schedule, the setup.
- `docs/features/delivery.md`: the feed step and the nightly build. `docs/setup.md`: the owner's steps.

## Owner's steps (after the monorepo PR is reviewed)
1. Make a key pair on his Mac (I give the command; the key never passes through me).
2. Add its public half to `phase1912/my-profile` as a deploy key with write access.
3. Add its private half to `phase1912/budget-planner` as the secret `SITE_FEED_DEPLOY_KEY`, and the same
   `STOP_WORDS_B64` as in this repository.
4. Protect this repository's `main` (already on the list) — it is what keeps the deploy key off `main`.
5. Create the labels `public`, `app:budget-planner`, `app:life-planner`, `app:accounts`, `in-progress` in the
   monorepo (I can do it on his word) and label the issues he wants shown.
6. Merge the monorepo PR on his word, then run "site feed" once by hand to create the `data` branch.

## Risks and open questions
- Until the owner's steps are done the site shows no activity or tasks — by design, not a failure.
- Issue titles are public the moment they are labelled `public`; the stop-list check is the net, the label is
  the decision.

## Review
—

## Log
| Date | From → to | Why |
|---|---|---|
