# Data feed: activity numbers and public tasks

How the site gets the monorepo's activity numbers and public tasks (feature f6). The home page
is its first reader (f8: heatmap, counts, task preview — `home.md`); the tasks page is the second
(f10: the board of every task and its "updated" date — `tasks.md`). The owner's one-time setup is in
`../setup.md` (section 8).

## Where it comes from

- The private monorepo (`phase1912/budget-planner`) runs the workflow **Site feed** every night
  at 03:47 UTC. It reads the monorepo's own history and issues with the built-in, read-only
  token and writes `feed.json`; it runs this repository's stop-list check over the file
  (below); then it pushes it, as `github-actions[bot]`, to `feed.json` at the root of `main` in
  **`phase1912/my-profile-data`** — a separate public repository that holds nothing else, with
  Actions turned off — over SSH with a deploy key (`SITE_FEED_DEPLOY_KEY`) that can write only
  there. `generatedAt` changes every run, so there is a commit every night; that is intended:
  the tasks page's "updated" date stays true.
- Why a separate repository: a deploy key with write access can do whatever a collaborator
  can, workflow files included. Pushed into this repository, a workflow could reach its
  Cloudflare token and stop list; the data repository holds no secret and runs no workflow.
  Whoever got hold of the key could still, until it is deleted, put any text that passes the
  checks below on the live site the next night (the stop list runs in the monorepo, before the
  push, so they would skip it), or remove `feed.json` so the site shows no feed. A ruleset on
  the data repository's `main` blocks deleting the branch and force pushes, so its history
  stays and the last good feed can be restored. Setting up and replacing the key:
  `../setup.md` section 8.
- The site never holds a token to private code; the only key points the other way, and this
  repository has none. Nothing is committed here at night: the nightly build reads the data
  repository.
- The data repository is public: each night's `feed.json` can be read by anyone the moment it
  is pushed, and every version stays in its history. A title published once stays public there
  after its `public` label is removed. To purge it: delete the data repository, create it again
  empty with a new deploy key (`../setup.md` section 8, steps 1–3) and run **Site feed** by
  hand; copies others made before cannot be recalled.
- What is counted: non-merge commits since 2026-08-18 on every branch that exists on GitHub,
  by anyone but bots, by day in Europe/Warsaw; pull requests merged since that day; active days
  (days with at least one commit). A commit counts only while a branch still reaches it:
  deleting a branch that was never merged lowers the counts of the past days it touched
  (merged work stays, as the monorepo merges with merge commits). Only numbers leave the
  monorepo — no commit message, name, e-mail or branch name.
- Which tasks: issues labelled `public`, open or closed as completed (closed as not planned
  are left out). The app comes from `app:budget-planner`, `app:life-planner` or
  `app:accounts` (an issue without one is skipped); kind `bug` from the `bug` label, otherwise
  `feature`; status `done` when closed, `in-progress` with the `in-progress` label, otherwise
  `next`. The title is shown as written; the note and the Ukrainian texts come only from
  marked lines of the body (`Public note:`, `Public title (uk):`, `Public note (uk):`); the
  body itself never leaves. The dates are the days, in Europe/Warsaw, the issue was opened,
  last updated and closed.

## The shape (version 1)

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
      "noteUk": null,
      "openedAt": "2026-12-01",
      "updatedAt": "2026-12-20",
      "closedAt": null
    }
  ]
}
```

| Field                                     | What                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| `version`                                 | `1`; another version fails (a new shape is a new version and a site change) |
| `generatedAt`                             | when the monorepo made it, UTC with `Z`                                     |
| `since`                                   | the first day counted                                                       |
| `timeZone`                                | `Europe/Warsaw`, the zone the days are counted in                           |
| `activity.days`                           | `YYYY-MM-DD` (a day in Europe/Warsaw) → commits that day; days without commits are left out |
| `activity.commits`                        | the sum of `days`                                                           |
| `activity.pullRequests`                   | merged pull requests since `since`                                          |
| `activity.activeDays`                     | how many days `days` lists                                                  |
| `tasks[].app`                             | `budget-planner`, `life-planner` or `accounts`                              |
| `tasks[].kind`                            | `bug` or `feature`                                                          |
| `tasks[].status`                          | `next`, `in-progress` or `done`                                             |
| `tasks[].title`                           | the issue's title                                                           |
| `tasks[].note`, `titleUk`, `noteUk`       | from the marked lines, `null` when the issue has none                       |
| `tasks[].openedAt`, `updatedAt`, `closedAt` | `YYYY-MM-DD`, days in Europe/Warsaw; `closedAt` is `null` unless the task is done |

Every key is always present (a missing one fails like an unknown one); an absent text is
`null`, never `""` and never left out. The types (`Feed`, `FeedTask`, `FeedActivity`,
`FeedApp`, `TaskKind`, `TaskStatus`) are exported from `src/lib/feed.ts`.

## Text rules (the contract with the producer)

The site's schema and the monorepo's producer apply exactly these rules to every text field
(`title`, `titleUk`, `note`, `noteUk`), and both run the same test vectors,
`tests/fixtures/feed-text-vectors.json` (the producer keeps a copy), so a text one side accepts
is never refused by the other:

- **Length, in Unicode code points** (an emoji counts as 1: `[...text].length` in JavaScript,
  `len(text)` in Python): `title` and `titleUk` 1–120, `note` and `noteUk` 1–240. `titleUk`,
  `note` and `noteUk` may instead be `null`.
- **Refused anywhere:** every code point of general category `Cc` (U+0000–U+001F and
  U+007F–U+009F: tab, line feed and carriage return included), U+2028, U+2029, U+202A–U+202E
  and U+2066–U+2069 (the bidirectional embeddings, overrides and isolates).
- **Blank, so refused:** nothing is left after removing the JavaScript whitespace — U+0009–
  U+000D, U+0020, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000,
  U+FEFF (what `\s` matches) — and the zero-width characters U+200B–U+200D, U+2060, U+FEFF.
  Python's `strip()` and `isspace()` use another set (no U+FEFF, no U+200B), so the producer
  lists these code points itself.
- **Everything else is allowed**, including emoji, zero-width joiners and soft hyphens inside
  a text, and spaces around it (texts are shown as written).

## The checks (`src/lib/feed.ts`)

`feedSchema` (zod) refuses, naming the field (`tasks.0.title: must be at most 120
characters`):

- an unknown field anywhere, or a missing one;
- a date that is not a real calendar date (`2026-02-30`), a `generatedAt` that is not UTC;
- a day outside `since` … the day of `generatedAt` in `timeZone` (23:30 UTC is already the
  next day in Warsaw), a day count that is not a positive whole number, `since` after that day;
- `commits` other than the sum of `days`, `activeDays` other than their count, a
  `pullRequests` that is not a whole number of at least 0;
- an unknown app, kind or status; more than 300 tasks;
- a text that breaks the text rules above: too long, blank, or with a refused character;
- `closedAt` set on a task that is not done, or missing on a done one; `updatedAt` or
  `closedAt` before `openedAt`; any task date after the day the feed was made.

The schema transforms nothing: `getFeed()` returns the file's data unchanged.

## How a build gets it

1. `npm run feed:pull` (`scripts/feed-pull.ts`) reads `https://github.com/phase1912/my-profile-data.git`,
   branch `main`, anonymously — no token, no credential helper, no prompt: the repository is
   public — and fetches that one commit at depth 1 into a throwaway repository, so the checkout
   gains no branch, no `FETCH_HEAD` and never becomes shallow. It writes `feed.json` byte for
   byte to `src/data/feed.json` (git-ignored). `FEED_REPO` and `FEED_REF` name another source
   (the tests use throwaway local repositories); `FEED_FILE` names another target.
   - **No feed yet** (prints it, removes a stale copy, exits 0): the repository does not exist
     — as now, until the owner creates it — or is empty (no `main`), or has no `feed.json`.
     Anonymously, git cannot tell a missing repository from a private one: GitHub answers
     both with a login request (or "Repository not found"), so both count as no feed; a
     data repository made private by mistake shows as "no feed yet", not as an error.
   - **Any other failure** — no network, DNS, TLS, a server error, a timeout, a `feed.json`
     over 4 MiB (above any valid feed) — fails the pull with `feed:pull failed: …` (exit 1),
     so a build never quietly loses its data.
   - Which git answers mean "missing" is decided by `isNotFound()` in
     `scripts/lib/feed-source.ts`, tested on recorded messages. The read ignores the user's
     global and system git config (`GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`),
     so no local URL rewrite or proxy changes what it reads.
2. The build step `feedCheck()` (`scripts/lib/feed-check.ts`, first in `astro.config.mjs`)
   reads the feed through `getFeed()` before any page is built and logs what it found. A feed
   that is not JSON or breaks a check fails the build with the file and the field, so CI
   deploys nothing and the last good site stays live. No feed is not a failure.
3. The pages call `getFeed()` — the home page (`src/pages/index.astro` and its Ukrainian twin,
   `home.md`), the tasks page (`src/pages/[now].astro` and `uk/[now].astro`, `tasks.md`) and the
   header (`now/` is ready exactly when there is a feed): the feed, or `null` when there is none
   — then the blocks that need it are not drawn and the board's pages are not built, never
   filled with zeros or sample data. The home page
   draws the commits per day up to the feed's own day (`feedDay()`: the day of `generatedAt` in
   `timeZone`), the three totals as they are, and up to four tasks.

CI's Checks job runs `npm run feed:pull` just before `npm run build`, on pull requests, on
`main` and on the nightly schedule (`delivery.md`).

## When a bad feed fails every site build

Every site build pulls the live feed, so a feed that breaks a check fails Checks on every pull
request, every push to `main` and the nightly run until a good feed is published. The live site
stays as it was.

1. **See which field.** In the failed run: **Checks** → the `npm run build` step prints
   `feed.json is invalid:` and one line per problem, such as
   `tasks.3.title: must not contain a control character` (field paths and counts only, never
   the texts). Locally: `npm run feed:pull && npm run build`. `tasks.3` is the fourth task in
   <https://github.com/phase1912/my-profile-data/blob/main/feed.json>.
2. **Fix it where it comes from.** A task's text: in the monorepo, edit the issue's title or
   its marked line, or remove its `public` label. Counts or dates: a bug in the producer, to
   fix in the monorepo.
3. **Publish a good feed.** Monorepo → **Actions** → **Site feed** → **Run workflow**; then
   re-run the failed CI run here, or wait for the nightly run.
4. **If the monorepo cannot be fixed soon:** delete `feed.json` in the data repository on
   GitHub (the file → **⋯** → **Delete file** → commit to `main`). Every build then passes
   without the feed's blocks; the next nightly push brings the feed back, so fix step 2 first.

## Checked before it is public (`check-content --files`)

The data repository is readable by anyone the moment the feed is pushed, so the monorepo's
`check` job runs this repository's stop-list check over the file first, on a runner without the key:

```sh
node scripts/check-content.ts --files feed.json
```

from a checkout of this repository's `main`, with the same `STOP_WORDS_B64` and the Node version of its `.nvmrc`, and
no `npm ci` (the check uses no package). `--files` reads only the named files, as text, relative
to the working folder: no `dist/`, no git. A hit prints `stop-list entry #<n> found in
feed.json:<line>` — never the entry or the line's text — and exits 1, which stops the push; a
missing or binary file fails too. The home page draws the task titles, so the site's own check
(`npm run check:content` over `dist/`) reads them again in every build that has a feed.

## The schedule

- 03:47 UTC: the monorepo pushes the feed to the data repository (a commit every night).
- 04:23 UTC: this repository's CI builds, checks and deploys `main` with the new feed, like a
  push to `main` (`.github/workflows/ci.yml`, `schedule`). GitHub runs schedules on the default
  branch only, so the nightly build starts once the epic is merged; GitHub may start a
  scheduled run some minutes late.
- GitHub turns off a public repository's schedules after 60 days without activity in it. The
  nightly push lands in the data repository, not here, so after 60 days without a commit here
  the nightly build stops (GitHub e-mails a warning first); a commit, or **Actions** → **CI**
  → **Enable workflow**, turns it back on.

## Local use

- `npm run feed:pull`, then `npm run dev` or `npm run build`. Without a published feed it says
  "no feed yet" and the site builds without the feed's blocks.
- To try the pages with a feed before there is one: `FEED_FILE=tests/fixtures/feed-valid.json
  npm run dev`, or `tests/fixtures/feed-home.json` for a full heatmap (the B-home board's own day
  counts, 1,786 commits on 102 days, and five made-up tasks). Both are test data — never deploy
  a build made from them: a deploy build (`DEPLOY=true` or a `SITE_URL`) with a `FEED_FILE` under
  `tests/` stops before any page is built (`fixtureFeedProblem` in `scripts/lib/feed-check.ts`).
- To pull from somewhere else: `FEED_REPO=<repository> FEED_REF=<branch> npm run feed:pull`.

## Tests

- `tests/feed.test.ts` — the schema and `getFeed()` on `tests/fixtures/feed-valid.json`: read
  unchanged, `null` without a file, each broken rule refused with its field named.
- `tests/feed-text.test.ts` — the text rules on the shared vectors
  (`tests/fixtures/feed-text-vectors.json`), in every text field.
- `tests/feed-build.test.ts` — a real `astro build` passes with a valid feed and logs it (and the
  home page draws its block), and stops on a broken one, naming the field.
- The home page's own tests (`home.md`, "Tests") read the feed with and without a file.
- `tests/feed-pull.test.ts` — the pull against throwaway repositories standing in for the data
  repository (`FEED_REPO`): with the feed, without `feed.json`, empty, missing, a file over the
  limit; and an unreachable default source under a hostile global git config (all proxies
  pointed at a closed port, so no test reaches the network). `FEED_*` from the shell running
  the tests does not leak in.
- `tests/feed-source.test.ts` — `isNotFound()` on recorded git and GitHub messages.
- `tests/ci-workflow.test.ts` — the workflow: Checks pulls the feed before the build, the
  nightly schedule, and a scheduled run on `main` deploys and `CI result` requires it.
- `tests/check-content.test.ts` — `--files` with the made-up test list: a listed word in a
  feed title fails by entry number and line only.
