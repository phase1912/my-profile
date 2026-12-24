# my-profile

The personal developer site of Bohdan Razhyk, full-stack developer (.NET & React): who I am,
my CV, the apps I build and what I'm working on. English at `/`, Ukrainian at `/uk/`; dark and
light themes.

A static site built with [Astro](https://astro.build), TypeScript and Tailwind CSS. It has no
back end.

## Run it

Needs Node 24 (`nvm use` reads `.nvmrc`).

```sh
npm install
npx playwright install chromium webkit   # once: the build prints the CV PDFs with Chromium
npm run dev        # http://localhost:4330
npm run build      # writes dist/, the CV PDFs in dist/cv/ included
npm run preview    # serves dist/ at http://localhost:4331
npm run pdf:private  # the CV PDFs with a phone number, into private/out/ (see below)
npm run feed:pull  # the nightly data feed into src/data/ ("no feed yet" without one)
```

`pdf:private` reads the phone from `private/contact.json` (`{"phone": "…"}`, git-ignored),
never runs in CI and writes only under `private/` (`--site https://…` adds the site's
address); the PDFs on the site carry no phone number. How the PDFs are made:
`docs/features/cv.md`. Where the activity numbers and public tasks come from:
`docs/features/feed.md`.

## Checks

```sh
npm run format:write && npm run lint && npm run check   # Prettier, ESLint, astro check
npm test                                                # Vitest
npm run check:i18n                                      # every text in both languages
npm run build && npm run test:e2e                       # Playwright against the built site
npm run check:content                                   # the private stop list (see below)
```

`check:content` needs the owner's stop list in `private/stop-words.txt` (git-ignored) or in
`STOP_WORDS_B64`; without it the check fails. `npm install` also turns on the git hooks in
`.githooks`, which run the same check on commit messages and before a push. CI and deploys:
`docs/features/delivery.md`.

## Licence

Code is under the MIT licence (see [LICENSE](LICENSE)). Texts, the CV, photos and screenshots
are © Bohdan Razhyk, all rights reserved.
