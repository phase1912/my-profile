# One-time setup for deploys

> **First: add the `STOP_WORDS_B64` secret (step 3). CI stays red without it**: the stop-list
> check fails on purpose when it has no list.

What the owner does once so CI can deploy the site to Cloudflare Pages. Until steps 1–3 are
done, CI still runs every check and skips the deploy with the notice "Deploy skipped". No
value from these steps is ever written into this repository.

## 1. A Cloudflare API token for Pages only

1. Sign in at <https://dash.cloudflare.com>, open the profile menu (top right) → **My Profile**
   → **API Tokens** → **Create Token**.
2. Choose **Create Custom Token** (**Get started**).
3. Name it, for example `my-profile deploy`.
4. **Permissions:** one row — **Account** · **Cloudflare Pages** · **Edit**. Nothing else.
5. **Account Resources:** **Include** · your account.
6. Leave the rest as it is, **Continue to summary** → **Create Token**, and copy the token. It
   is shown only once.

## 2. The account id

In the dashboard open **Workers & Pages** (or the account's home page): the **Account ID** is in
the right-hand column, with a copy button. It is not a secret, but it stays out of the
repository anyway.

## 3. Repository secrets

In GitHub: **phase1912/my-profile** → **Settings** → **Secrets and variables** → **Actions** →
**New repository secret**, once for each:

| Name                    | Value                                                  |
| ----------------------- | ------------------------------------------------------ |
| `STOP_WORDS_B64`        | your local `private/stop-words.txt` as one base64 line |
| `CLOUDFLARE_API_TOKEN`  | the token from step 1                                  |
| `CLOUDFLARE_ACCOUNT_ID` | the id from step 2                                     |

The stop list goes in as **one base64 line**, never as the plain list: GitHub hides every line
of a multi-line secret on its own in the public logs, and a short entry hidden as `***` in an
ordinary log line would give the entry away. On the Mac, from the repository folder, this
copies the line to the clipboard; paste it as the value of `STOP_WORDS_B64`:

```sh
base64 -i private/stop-words.txt | tr -d '\n' | pbcopy
```

Or set all three with the GitHub CLI (the first command reads the file directly, the other two
ask for the value, so nothing stays in the shell history):

```sh
base64 -i private/stop-words.txt | tr -d '\n' | gh secret set STOP_WORDS_B64
gh secret set CLOUDFLARE_API_TOKEN
gh secret set CLOUDFLARE_ACCOUNT_ID
```

The list has one entry per line; blank lines and lines starting with `#` are skipped (start an
entry with `\#` for a literal `#`). When you change your local list, set the secret again.
Without it the CI stop-list check fails — on purpose, so a forgotten secret can never let a
listed word through. Pull requests from forks get no secrets, so their check fails too.
Dependabot (weekly update pull requests, `.github/dependabot.yml`) reads its own secrets, not
the Actions ones. To let its pull requests pass the stop-list check, add the same line under
**Settings** → **Secrets and variables** → **Dependabot** → **New repository secret**, named
`STOP_WORDS_B64`, or:

```sh
base64 -i private/stop-words.txt | tr -d '\n' | gh secret set STOP_WORDS_B64 --app dependabot
```

Dependabot runs never deploy, so they need no Cloudflare secret.

The check also runs on your Mac before every commit message and every push (the git hooks in
`.githooks`, turned on by `npm install`), because a word pushed to a public branch is public
at once. `git push --no-verify` skips the hook; don't.

## 4. The first deploy

Re-run the latest CI run (**Actions** → the run → **Re-run all jobs**, or **Run workflow** on
`main`) or push a commit. CI runs on every pull request, every push to `main` and every night
on `main` (04:23 UTC, to publish the data feed of section 8), in four jobs plus a summary:

1. **Site address** reads the Pages project `bohdan-razhyk` and creates it (production branch
   `main`) if it does not exist yet, and gives the run the site's address.
2. **Checks** builds the site once, for that address, and runs every check and browser test on
   that build.
3. **Content** scans that same build, the committed files, every line the branch's commits add
   and their messages for the stop list.
4. **Deploy** uploads that same build:
   - a push to `main` → production, at `https://bohdan-razhyk.pages.dev` (if that name was
     taken, Cloudflare adds a suffix; the run reads the real address and shows it in its
     summary);
   - a pull request from this repository → a preview address, shown in the run summary.
5. **CI result** passes only when the jobs above did what this run needed.

A smoke test then checks the deployed site: both home pages with the footer e-mail, the 404
page and the security headers.

Once a deploy has worked, add the repository **variable** (not a secret) `DEPLOY_ENABLED` =
`true` (**Settings** → **Secrets and variables** → **Actions** → **Variables**). From then on a
missing or renamed Cloudflare secret fails the run instead of quietly skipping the deploy.

## 5. Web Analytics

**Workers & Pages** → **bohdan-razhyk** → **Metrics** → **Web Analytics** → **Enable**.
Cloudflare then adds its beacon to every page from the next deployment on (re-run the last
`main` run to get it at once). It sets no cookie, so the site needs no cookie banner. The site's
security policy already allows the beacon.

Then add the repository variable `ANALYTICS_ON` = `true`: the smoke test fails from then on
whenever a deployed home page lacks the beacon. Once, on the live site, open the browser's
developer tools and check that `beacon.min.js` loads and that no cookie appears under
**Application** → **Cookies** (no automatic check can see a cookie set by the beacon itself).

## 6. The e-mail hello@gaurastudio.com

The footer links to `hello@gaurastudio.com`. To receive that mail:

1. Cloudflare dashboard → the `gaurastudio.com` domain → **Email** → **Email Routing** →
   **Get started** / **Enable**, and let Cloudflare add the records it lists.
2. **Destination addresses** → add your own mailbox and confirm the e-mail Cloudflare sends.
3. **Routing rules** → **Create address**: `hello` → **Send to** your mailbox.
4. Send a test message to `hello@gaurastudio.com`.

These records (MX, SPF and DKIM on the domain itself) are added by Cloudflare, outside any code
that manages the zone's other records. Add them to that code when it is next changed, so a later
apply keeps them.

## 7. Recommended: protect `main`

**Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**
(<https://github.com/phase1912/my-profile/settings/rules>):

- **Target branches:** the default branch.
- **Require a pull request before merging.**
- **Require status checks to pass:** add only `CI result`. It fails unless Site address,
  Checks and Content succeeded and Deploy succeeded whenever the run deploys. Do not require
  the other jobs by name: a job skipped because an earlier one failed counts as passed.
- **Block force pushes.**

It guards `main` against mistakes. It is not what keeps the data feed's deploy key away: that
key has no access to this repository at all (section 8).

## 8. The nightly data feed

The home page's activity and the tasks page come from a small file, `feed.json`, that the
private monorepo (`phase1912/budget-planner`) writes every night to a separate public
repository, `phase1912/my-profile-data` (`features/feed.md`). It writes with a deploy key that
can write only to that repository, which holds no secret. This repository gets no key, and
nothing here holds a token to the monorepo. Whoever got hold of the key still could not reach
this site's secrets or the monorepo; but until the key is deleted they could put any text that
passes the feed's checks on the live site (the next nightly build publishes it), or remove the
feed so the site shows none. The ruleset in step 2 keeps them from deleting the branch or
rewriting its history, so the last good feed can always be restored.

Until these steps are done the site builds without those blocks ("no feed yet") — by design,
not a failure. Steps 1–5 can be done at any time; step 6 after the monorepo's pull request is
reviewed.

1. **Create the empty data repository.** <https://github.com/new>: owner `phase1912`, name
   `my-profile-data`, **Public**, and nothing to add — no README, no `.gitignore`, no licence
   (an empty repository is read as "no feed yet"). Or:

   ```sh
   gh repo create phase1912/my-profile-data --public \
     --description 'Nightly data feed for the developer site'
   ```

2. **Lock it down.** In **phase1912/my-profile-data**:
   - **Settings** → **Actions** → **General** → **Actions permissions** → **Disable actions**
     → **Save**. It needs no workflow, so one pushed there does not run.
   - **Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**
     (<https://github.com/phase1912/my-profile-data/settings/rules>): name `main`,
     **Enforcement status** Active, **Target branches** → **Add target** → **Include by
     pattern** `main`; under rules tick only **Restrict deletions** and **Block force
     pushes**; leave the bypass list empty (never add **Deploy keys**) → **Create**.

   Or both at once:

   ```sh
   gh api -X PUT repos/phase1912/my-profile-data/actions/permissions -F enabled=false
   gh api -X POST repos/phase1912/my-profile-data/rulesets --input - <<'JSON'
   {"name": "main", "target": "branch", "enforcement": "active",
    "conditions": {"ref_name": {"include": ["refs/heads/main"], "exclude": []}},
    "rules": [{"type": "deletion"}, {"type": "non_fast_forward"}]}
   JSON
   ```

3. **The deploy key, made in a temporary folder and uploaded straight away.** In one Terminal
   window, from any folder:

   ```sh
   keys="$(mktemp -d)"
   ssh-keygen -t ed25519 -N '' -C 'site feed deploy key' -f "$keys/site-feed"
   gh repo deploy-key add "$keys/site-feed.pub" \
     --repo phase1912/my-profile-data --title 'site feed' --allow-write
   gh secret set SITE_FEED_DEPLOY_KEY --repo phase1912/budget-planner < "$keys/site-feed"
   rm -rf "$keys"
   ```

   The key has no passphrase because the nightly job uses it unattended; after the last line
   it exists only on GitHub — its public half as the data repository's deploy key, its private
   half as the monorepo's secret, which GitHub never shows again. Without the GitHub CLI, after
   the `ssh-keygen` line: `pbcopy < "$keys/site-feed.pub"` and paste it in **phase1912/my-profile-data**
   → **Settings** → **Deploy keys** → **Add deploy key**
   (<https://github.com/phase1912/my-profile-data/settings/keys/new>), title `site feed`, tick
   **Allow write access**, **Add key**; then `pbcopy < "$keys/site-feed"` and paste it in
   **phase1912/budget-planner** → **Settings** → **Secrets and variables** → **Actions** →
   **New repository secret**
   (<https://github.com/phase1912/budget-planner/settings/secrets/actions/new>), name
   `SITE_FEED_DEPLOY_KEY`; then `pbcopy < /dev/null` and `rm -rf "$keys"`. The key goes into
   those two GitHub forms and nowhere else — not into this repository, not into a chat.

4. **The stop list → the monorepo,** as the secret `STOP_WORDS_B64`, the same base64 line as
   in this repository (section 3). From this repository's folder:

   ```sh
   base64 -i private/stop-words.txt | tr -d '\n' | gh secret set STOP_WORDS_B64 --repo phase1912/budget-planner
   ```

   When your stop list changes, set `STOP_WORDS_B64` again in both repositories.

5. **The labels in the monorepo.** **phase1912/budget-planner** → **Issues** → **Labels** →
   **New label** (<https://github.com/phase1912/budget-planner/labels>): `public`,
   `app:budget-planner`, `app:life-planner`, `app:accounts`, `in-progress` (`bug` exists
   already). Or:

   ```sh
   for label in public app:budget-planner app:life-planner app:accounts in-progress; do
     gh label create "$label" --repo phase1912/budget-planner
   done
   ```

   Then label the issues to show: `public` plus one `app:` label (an issue without one is
   skipped). Its title is public from the next night on, exactly as written, and it stays in
   the data repository's public history after the label is removed (`features/feed.md` says
   how to purge it). A note and the Ukrainian texts come only from lines in the issue's body
   that start with `Public note:`, `Public title (uk):` or `Public note (uk):`; the rest of the
   body never leaves the monorepo.

6. **The first run.** Once the monorepo's pull request is merged: **phase1912/budget-planner**
   → **Actions** → **Site feed** → **Run workflow** (on its default branch). It writes
   `feed.json` into the data repository (<https://github.com/phase1912/my-profile-data> then
   shows it). The site picks it up in its nightly run at 04:23 UTC, or at once with
   **Actions** → **CI** → **Run workflow** on `main` here.

**Replacing the key** (lost, or seen anywhere it should not be): delete it in the data
repository (**Settings** → **Deploy keys** → **Delete**) and redo step 3; the old key stops
working the moment it is deleted, and `gh secret set` replaces the monorepo's secret.

**Keeping the nightly build on:** GitHub turns off this repository's schedule after 60 days
without a commit here (the nightly push goes to the data repository) and e-mails a warning
first. A commit, or **Actions** → **CI** → **Enable workflow**, turns it back on.

## Later: a custom domain

1. Add the domain in **Workers & Pages** → **bohdan-razhyk** → **Custom domains**.
2. Turn off Cloudflare's **Email Address Obfuscation** for that host (the domain → **Rules** →
   **Configuration Rules** → a rule for the host with Email Obfuscation off). Left on, it
   rewrites the footer's `mailto:` link into a script, and the smoke test fails.
3. Add a repository **variable** (not a secret) `SITE_URL` with its address, for example
   `https://example.com`. The next deploy builds `canonical` and `hreflang` links with it and
   smoke-tests it.
