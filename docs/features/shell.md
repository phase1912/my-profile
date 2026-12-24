# Site shell

The frame every page shares: header, footer, themes, languages and the 404 page (feature f1,
inventory `MP-SHELL`).

## Layout

- The content column is 1200 px wide with the gutter (20–40 px) outside it, so at 1280 px the
  content starts 40 px from each edge (`max-w-page`, `box-content`, `px-gutter`).
- A page tells `Base.astro` its language and its twin in the other language (`twin: null`
  when it has none). The twin feeds the language links, the hreflang alternates and the
  stored-language redirect.

## Header

- **Phone (below 768 px, MP-SHELL-20):** one row — the logo `~/bohdan-razhyk`, a link to the
  other language only (muted, 44 × 44), a borderless theme icon button and the menu button
  (below).
- **From 768 px:** the logo, the nav, `en | укр` (the current one accent-coloured with
  `aria-current="page"`) and the bordered theme button.
- The logo opens the home page of the current language (MP-SHELL-02).
- Nav: the sections in `src/config/nav.ts` (`projects/`, `now/`, `writing/`, `cv/`). A section
  shows only when its `ready` flag is true, which the feature that builds its page sets; while
  none is ready neither the nav nor the menu button is rendered, so no link leads nowhere.
  Ready today: `projects/` (f7, `docs/features/projects.md`) and `cv/` (f4), so the phone
  menu's first row, where opening it puts the focus, is `projects/`. `now/` (MP-SHELL-04, f10) is
  ready exactly when the build has a data feed (`needsFeed` in the section, `readySections(sections,
  hasFeed)`, the header passing `getFeed() !== null`): that is also when `/now/` and `/uk/now/` are
  built (`docs/features/tasks.md`), so without a feed there is neither the link nor the page. It
  sits between `projects/` and `cv/` and is current on the board in both languages.
  `writing/` (MP-SHELL-05, f11) is ready exactly when the build has a post (`needsPosts`,
  `readySections(sections, hasFeed, hasPosts)`, the header passing `await hasPosts()`): the same
  condition that builds `/writing/` (`docs/features/writing.md`). It sits between `now/` and `cv/`.
- A page with no twin may name where the other-language link leads (`switchTo` on `Base`/`Header`):
  a one-language post leads to the other language's writing index; without it, to that language's
  home. With a post built, every page's `<head>` names its language's RSS feed.
- Nav links are muted (accent on hover), in the nav and the phone menu alike: the boards' text
  colour on them came from a global `a` rule, not a decision. The section the page lies in (`isCurrentSection`:
  `/cv/` and `/uk/cv/`, `/projects/` and every page under it in both languages, with or
  without the trailing slash) is accent-coloured, bold and carries `aria-current="page"`
  (MP-SHELL-03, -06, -07), in the nav and in the phone menu.
- **Phone menu (MP-SHELL-11, `PhoneMenu.astro`, `src/scripts/menu.ts`):** a `<details>` whose
  borderless 44 × 44 summary (three lines; a cross while open) ends the phone row and opens a
  panel just under the header's hairline on the page ground: the prompt `$ ls ~/` (hidden from
  screen readers), then each ready section as a full-width 48 px mono row between `line-soft`
  hairlines inside the gutter, the last row closing with `line`, then solid ground down to the
  bottom of the screen (at least the screen's height under the header), so no part of the page
  shows under the open menu; the panel draws no edge-to-edge line. The panel is not drawn on the boards; it follows the header's Console style. Without
  JavaScript the browser opens and closes it, so a phone reaches every section. The script adds
  `aria-expanded` (the label stays "Menu" / "Меню"; `aria-controls="phone-menu"`); opening moves
  focus to the first row; Escape or the summary again closes it and focus returns to the
  summary; a tap on the panel's blank ground closes it (the open panel covers the page below the header) (focus returns to the summary
  when it would fall to the page);
  Tab past the last row closes it; choosing a row closes it and opens the page; widening past
  768 px closes it; Back never restores it open. From 768 px it does not show.
- Theme button (MP-SHELL-09): sun while dark, moon while light; its `aria-label` says what it will
  do. A click flips `data-theme` on `<html>` and stores `theme`. A page restored by Back
  re-reads the stored theme.
- Every control takes taps over at least 44 × 44 px. Links drawn narrower (`en`, `укр`, footer
  links such as `Terms`) keep the board's spacing (10 px around `|`, 16 px to the theme button,
  18 px between legal links) and get an invisible centred hit area (`hit-area` utility).

## Themes

- Bordered buttons use `line-strong` (dark `#3A424E`, light `#D0D7DE`), as the boards draw them.
- Tokens in `src/styles/tokens.css` under `[data-theme="dark"]` (from the B-home board) and
  `[data-theme="light"]` (from B-cv-desktop); only tokens a component uses exist, in both themes.
  Tailwind reads them through `@theme inline` in `global.css`.
- Every page is served with `data-theme="dark"` (MP-SHELL-10). `<head>` inlines the tokens with
  the page ground, so the first paint is already dark (or light) before the stylesheet arrives,
  then the head script (`src/scripts/head-boot.js`, inlined by `src/scripts/head.ts`) applies a
  stored `light` and the matching `color-scheme` before the body is parsed.

## Languages

- English at `/`, Ukrainian at `/uk/`; words in `src/i18n/en.ts`, and `uk.ts` is typed as the
  same shape, so a missing key fails `astro check`. Terminal-style words (`whoami`, `contact`,
  paths, `github`) are in both dictionaries with the same text.
- Language links carry a marker (`?lang=en`, `?lang=uk`). The head script stores it and removes
  it from the address, so a choice made in a new tab is kept too.
- On an English page that has a twin, the head script opens the Ukrainian twin when the stored
  `lang` is `uk`, keeping the query and the anchor (the twin is in `data-uk-href`). A page
  without a twin is never redirected. Nothing is chosen by the browser's language.
- The storage keys live in `STORAGE_KEYS` (`src/scripts/storage.ts`) and are baked into the
  head script at build time.
- `hreflang` alternates (both languages and `x-default` = English) on pages with a twin, and a
  `canonical` link (the page's own path, no query) on every page but the 404; both absolute when
  `SITE_URL` is set at build time, root-relative until then. A deploy build requires it
  (`docs/features/delivery.md`).

## Blocked storage

Reading and writing `localStorage` is wrapped: when the browser blocks it, the site shows dark
and English, the toggle still works for the open page, and no error is thrown.

## Footer (the same on every page)

- `$ contact`, then the e-mail `hello@gaurastudio.com` on a row of its own (MP-SHELL-13): a
  `mailto:` link showing the address, 20 px, weight 500, underlined as the board draws it,
  44 px tall with the `hit-area` utility; the address lives in `contactEmail`
  (`src/config/links.ts`) and is the same in both languages. Cloudflare Email Routing forwards
  it to the owner (`docs/setup.md`). Then GitHub and LinkedIn (MP-SHELL-14).
- Legal links per app (MP-SHELL-15): Budget Planner budget.gaurastudio.com `/privacy`,
  `/terms`, `/help`; Life Planner family.gaurastudio.com `/privacy`, `/terms`, `/support`. They
  come from the project files (`legal.links`) through `footerApps` (`src/lib/legal.ts`), which
  `Base.astro` passes in: the same addresses as the legal page and the project pages, so the
  three cannot disagree. Each column is an app with `legal.page`, labelled by its folder
  (`budget-planner/`), in the projects' order. Columns as drawn: contact `2 1 280px`, each app
  `1 1 200px`; the links never break inside a word.
- Every footer link but the e-mail opens in a new tab with `rel="noopener"`.
- Copyright line (MP-SHELL-18), with `legal & support` (`правова інформація і підтримка`,
  MP-LEGAL-08) in the same row: a link to the legal page of the page's language (`/legal/`,
  `/uk/legal/`; the bilingual 404 links the English one), muted mono 13 px and underlined, accent
  on hover, with the `hit-area` utility, and `aria-current="page"` on the legal page itself.
  `B-status` draws this link at the left of its short footer with the © at the right; the full
  footer keeps B-home's row (the © at the left, where every board puts it), so the link takes
  the free right side (decided 2026-12-24). On a phone it wraps under the ©. How
  the page works: `docs/features/legal.md`.
- A page's own extra line ("updated", "rss", "← all projects") goes at the end of its content,
  above the footer; the back lines (`← all projects`, `← home`) are `BackLine.astro`, with the
  boards' 1 px rule 56 px under the last block and the link 24 px under it.
- Header and footer are not printed (`print:hidden`); printing is always light (`@media print`
  in `tokens.css` repeats the light theme, a test keeps the two equal).

## 404 (MP-SHELL-21)

- One page, `src/pages/404.astro` → `dist/404.html`, which Cloudflare Pages serves with status
  404 for any unknown address. It speaks both languages (a heading, a sentence and a link to each
  language's home), because a separate Ukrainian page under `/uk/` would depend on a lookup the
  local preview cannot reproduce. It has no twin, no hreflang, no canonical and `noindex`; neither
  language link is marked current. Its home links carry the language marker (`/?lang=en`,
  `/uk/?lang=uk`), so the choice made there wins over a stored one.

## Analytics (MP-SHELL-19)

Cloudflare Web Analytics, switched on by the owner in the Pages project (`docs/setup.md`).
Cloudflare adds its beacon to every page; the site carries no analytics code of its own. No
cookie is set, so there is no banner.

## Security headers

Every page is served with a Content-Security-Policy that allows only the site's own files, the
inline head script and style by their hashes, and the analytics beacon; plus `nosniff`, no
framing, a strict referrer policy and camera, microphone and geolocation off. How the hashes
are made and checked: `docs/features/delivery.md`. A component must not use `style="…"` or
`on…=` attributes: the build fails on them.
