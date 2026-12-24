# Writing: posts, the index and RSS

Feature f11 (plan `../mvp/my-profile/plans/f11-writing.md`, inventory `MP-POST-01..10`,
`MP-WRITING-01`, `MP-SHELL-05`, `MP-HOME-15/16`; boards `B-post`, `B-writing`, `B-home`).
**Until the first post exists none of this exists**: no `/writing/`, no post page, no `rss.xml`, no
`writing/` in the header or menu, no section on the home page, no feed link in `<head>`.

## Adding a post

1. Create `src/content/posts/en/<slug>.md` (and `src/content/posts/uk/<slug>.md` for the
   Ukrainian text). The file name is the address (`/writing/<slug>/`, `/uk/writing/<slug>/`):
   lowercase letters, digits and dashes. Create the folders if they are not there yet.
2. Front matter, all strict (a typo in a name fails the build):

   ```yaml
   ---
   title: 'Moving a live app from Python to .NET'
   lead: 'One or two sentences under the title; also the RSS description.'
   date: 2026-12-22
   tags: [.net, architecture]
   draft: false
   ---
   ```

   `title`, `lead` and `date` are required; `tags` (up to six, lowercase) and `draft` are not.
3. The body is markdown: `##` headings (they make the "on this page" list), paragraphs, lists,
   quotes, links and fenced code. A fence may name a file: ` ```cs title="Money.cs" `.
4. `npm run build` fails naming the file and the field when a post breaks the schema
   (`src/lib/post-schema.ts`). Anything in the posts folder that is not `<en|uk>/<slug>.md` (a
   `.mdx` file, a folder other than `en` and `uk`, a folder inside one, a stray file) fails the
   build naming it, instead of being ignored; dot files are left alone.

**HTML in a post.** A post is markdown, and plain inline HTML such as `<kbd>`, `<br>` or
`<details>` passes through. A raw `<script>` or `<iframe>` element fails the build naming the file
(the site's list of client scripts is closed; code in a fence or backticks may show them). `style`
and `on…` attributes would be blocked by the CSP, so the build's CSP check fails on them too.

**One language only.** A post may exist in one language. The other language's index and home
section list it with a note (`only in English`, «лише українською») and link to the post in its own
language. That post has no twin: no `hreflang`, no stored-language redirect, and its language
switch leads to the other language's writing index.

**Drafts.** `draft: true` posts show under `npm run dev` (marked `draft` where the day would be)
and are never built. A first post added while `npm run dev` runs needs the server restarted.

**Read time** is words ÷ 200, rounded up, at least 1, in the page's words (`readMinutes`).

## Pages

| Address | Source |
| --- | --- |
| `/writing/`, `/uk/writing/` | `src/pages/{,uk/}writing/[...slug].astro` → `WritingRoute` → `WritingIndex` |
| `/writing/<slug>/`, `/uk/writing/<slug>/` | the same route → `PostPage` (+ `PostContents`, `PostShare`) |
| `/rss.xml`, `/uk/rss.xml` | `src/pages/{,uk/}[rss].xml.ts` → `feedFor` (`src/lib/post-feed.ts`) |

`getStaticPaths` of all of them is empty without a post, so no file is written. Newest post first;
the next post is the next older one of the same language, the oldest has none. One `article` in this DOM
order: meta, title, lead, author row, "on this page", body, `← all posts`/next, share (so keyboard,
screen-reader and phone order agree). Below 960 px it is one column; from 960 px a CSS grid moves the
contents and the share card into the 260 px side column (`PostPage`, `PostContents`, `PostShare`).

## RSS

RSS 2.0 written by `rssFeed` (`src/lib/rss.ts`, no dependency): one channel per language with that
language's own posts (the one-language posts of the other language are not in it), each item with
title, absolute link (`SITE_URL`; `http://localhost` in a local build), day and lead; all text is
XML-escaped. A language with no post of its own has no feed, no feed link in `<head>` and no `rss`
on its index (the index still lists the other language's posts with their notes); otherwise every
page names its language's feed in `<head>`.

## Code highlighting

Markdown code is highlighted at build time by Astro's Shiki with a four-role theme
(`scripts/lib/code-theme.ts`): keywords (`keyword` token), type names (`tech`), strings (accent) and
comments (muted) are coloured, as `B-post` draws it; operators, member accesses, method names and
punctuation stay the plain code colour. Shiki writes colours as `style` attributes, which the CSP
forbids (the build fails on any), so `scripts/lib/code-classes.ts` turns each role's sentinel colour
into a `code-<role>` class and drops every `style`, and wraps the block in a card with the file name
and language (`src/styles/post.css` colours the roles from the tokens in both themes).

## Scripts

- `src/scripts/post-contents.ts`: marks the contents link of the heading being read with
  `aria-current="true"` (IntersectionObserver, plus a once-per-frame scroll check for the page's
  end). The links are plain anchors and work without it; smooth scrolling is on in CSS only without
  reduced motion.
- `src/scripts/copy-link.ts`: `copy link` puts the post's canonical address (the `SITE_URL`-based
  one LinkedIn gets, in the button's `data-address`) on the clipboard and says `copied`; a refused
  write says `couldn't copy`; the button is drawn only with JavaScript (`data-js`) and hidden where
  the browser has no clipboard.

LinkedIn share is a plain link in a new tab.

## Tests and test posts

- Test posts live in `tests/fixtures/posts/` (made-up, never deployed). `POSTS_DIR` points a build
  at another folder (`src/lib/post-source.ts`); a deploy build (`DEPLOY` or `SITE_URL`) refuses a
  folder under `tests/`. Playwright's global setup builds them as the `posts` site
  (`e2e/home-sites.ts`).
- `tests/post-schema.test.ts`, `post-list.test.ts` (order, one-language rows, next post, RSS),
  `post-scripts.test.ts`, `posts-build.test.ts` (real builds: a bad post, the deploy guard, drafts,
  no post → nothing and no warning), `nav.test.ts`, `smoke.test.ts`, `i18n-check.test.ts`.
- `e2e/writing.spec.ts` (criteria 1–4), `writing-post.spec.ts` (5–7), `writing-more.spec.ts`
  (8, 10–12); the real `dist/` proves criterion 1.
- `check:i18n` lets a post exist in one language (`ONE_LANGUAGE_ENTRIES`).
