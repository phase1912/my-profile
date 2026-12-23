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
`main`) or push a commit. CI runs on every pull request and every push to `main`, in four
jobs plus a summary:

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

## 7. Optional: protect `main`

**Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**:

- **Target branches:** the default branch.
- **Require a pull request before merging.**
- **Require status checks to pass:** add only `CI result`. It fails unless Site address,
  Checks and Content succeeded and Deploy succeeded whenever the run deploys. Do not require
  the other jobs by name: a job skipped because an earlier one failed counts as passed.
- **Block force pushes.**

## Later: a custom domain

1. Add the domain in **Workers & Pages** → **bohdan-razhyk** → **Custom domains**.
2. Turn off Cloudflare's **Email Address Obfuscation** for that host (the domain → **Rules** →
   **Configuration Rules** → a rule for the host with Email Obfuscation off). Left on, it
   rewrites the footer's `mailto:` link into a script, and the smoke test fails.
3. Add a repository **variable** (not a secret) `SITE_URL` with its address, for example
   `https://example.com`. The next deploy builds `canonical` and `hreflang` links with it and
   smoke-tests it.
