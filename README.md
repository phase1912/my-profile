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
npm run dev        # http://localhost:4330
npm run build      # writes dist/
npm run preview    # serves dist/ at http://localhost:4331
```

## Checks

```sh
npm run format:write && npm run lint && npm run check   # Prettier, ESLint, astro check
npm test                                                # Vitest
npx playwright install chromium webkit                  # once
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
