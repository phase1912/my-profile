# Legal and support

One page with every app's privacy policy, terms, help and the way to delete an account and its
data, a direct way to write to the developer and the facts a store or a regulator asks for
(feature f9, plan `docs/mvp/my-profile/plans/f9-legal.md`, inventory `MP-LEGAL-01..06`, `-08`). English
at `/legal/`, Ukrainian at `/uk/legal/`.

## Pages

| Address | Source | Design |
| --- | --- | --- |
| `/legal/`, `/uk/legal/` | `src/pages/legal.astro`, `src/pages/uk/legal.astro` → `LegalPage` | `B-legal` (desktop, dark) |

Each page names the other as its twin (hreflang, the language switch). No nav section leads
here: the way in is the footer's `legal & support` link on every page (MP-LEGAL-08,
`docs/features/shell.md`), marked `aria-current="page"` on the legal page itself.
The board's copy is kept outside the repository with the other boards.

## What the page shows (`src/components/legal/`)

1. **Title and intro** (MP-LEGAL-01) — `$ ls legal/`, `Legal & support`, the line under it.
2. **A card per app** (`LegalCard`, MP-LEGAL-02, -03) — the status line (`ProjectStatus` at
   12 px: `● live on Google Play`, `◐ in development`), the name, the line under it, then a
   52 px row per page between hairlines:

   | Row | Budget Planner | Life Planner | Mark |
   | --- | --- | --- | --- |
   | Privacy policy | budget.gaurastudio.com/privacy | family.gaurastudio.com/privacy | `↗` |
   | Terms of use | budget.gaurastudio.com/terms | family.gaurastudio.com/terms | `↗` |
   | Help and support | budget.gaurastudio.com/help | family.gaurastudio.com/support | `→` |
   | Delete my account and data | budget.gaurastudio.com/help | family.gaurastudio.com/delete-account | `→` |

   Budget Planner has no public delete page: deleting an account happens in the app, and its
   Help page says how (owner, card 4). The marks are as drawn — `↗` a policy to read, `→` a
   place to act — and hidden from screen readers. Every row is an outside page: it opens in a
   new tab with `rel="noopener"` and screen readers hear `(opens in a new tab)`. The rows' focus
   ring is drawn 2 px inside the row, and the last row's link is rounded like the card's inner
   corner (`rounded-b-card-inner`, 13 px: the card's 14 px less its border), so the card's
   rounded edge does not clip the ring.
3. **Contact** (`LegalContact`, MP-LEGAL-05, -06) — as `B-legal` draws it, not the footer:
   `$ contact` at 13 px, the line on what to write about, the e-mail 6 px under it (a
   `mailto:` link, 20 px, weight 500, 44 px tall, no new tab; `contactEmail` in
   `src/config/links.ts`, the footer's address). Beside it the facts — developer, country,
   languages — label over value, from the CV (below).

Not built: the **Accounts** card (MP-LEGAL-04, cut on 2026-12-23: the accounts service has no
public pages, its rules are part of each app's privacy policy) and the board's footer line
`status: all systems operational` with the status page (MP-LEGAL-07, later): the site makes no
claim about uptime while nothing monitors it.

## Where the words and addresses live

- **Addresses, names, status, the line under the name** — the project files
  (`src/content/projects/<lang>/<slug>.json`, `docs/features/projects.md`): `legal.links` (the
  same entries the project page's legal row uses) and `legal.page.line` ("Called Budget Agent in
  the stores" — its store name, not a claim that it is in both stores — / "The family planner").
  A project with `legal.page` gets a card, in the projects' order; the schema then requires
  links with the ids `privacy`, `terms`, `support`, `delete` (`LEGAL_ROW_IDS` in
  `src/lib/project-schema.ts`). Accounts has no `legal.page`, so no card.
- **`legalApps`** (`src/lib/legal.ts`) picks the apps and their rows from the projects.
  **`footerApps`** gives the footer's columns from it (privacy, terms, support), so the footer
  on every page, this page and the project pages share one set of addresses. **`legalPath`**
  gives `/legal/` or `/uk/legal/`, **`isLegalPage`** marks the footer link current.
- **The facts** — `developerFacts` takes the name (`basics.name`), the country
  (`basics.location.country`) and the languages (`languages`, in the CV's order) from the CV of
  the same language (`getCv`), so the CV and this page cannot disagree; the dictionary adds only
  what the CV lacks: "independent developer", "European Union", and the list's form (Ukrainian
  lowercases every name after the first).
- **Interface words** — `legal` in `src/i18n/en.ts` and `uk.ts`: title, intro, the rows' names
  (the board's "Help and support", "Delete my account and data", not the project page's
  shorter labels), the contact line and the facts' labels and added words; `footer.legal` is
  the footer link.

## Layout

At 1280 px every block stands where `B-legal` draws it; with two cards instead of three the
board's own grid (as many 320 px columns as fit, `grid-legal`) gives two 592 px columns. The
contact card and the facts are `flex-legal-contact` (`2 1 420px`) and `flex-legal-facts`
(`1 1 280px`), each basis plus its padding and border, since the board sizes boxes by their
content. 48 px of space separates the contact block from the footer, as the board draws it.

At 768 px the two cards stay side by side and the contact card and the facts stack. Below
768 px everything is one column; the rows stay 52 px tall, the facts label over value. The
light theme is not drawn: it uses the light tokens like every other page.

## Tests

- `e2e/legal.spec.ts` (Chromium and WebKit), one test per criterion: the board at 1280 px
  (positions, sizes, colours, no Accounts card, no status line); Budget Planner's and Life
  Planner's rows (address, new tab, `noopener`, the screen-reader name, the mark, the tab each
  opens, the last row's rounded corner); the contact block (the facts equal the CV's); the
  footer link (MP-LEGAL-08) on every built page in its language, current only on the legal
  pages, pressed from three pages; 375 / 768 / 1280 px in both themes (no sideways scroll, 44 px
  targets, one column on a phone); the Ukrainian page (no English left but names, addresses and
  commands).
- `tests/legal.test.ts` (Vitest): `legalApps`, `footerApps` (the same addresses as the cards),
  `developerFacts` (the CV's own name, country and languages), `legalPath`, `isLegalPage`, the
  schema's refusal of a card without its four links.
- The epic 1 sweep (`e2e/epic1.spec.ts`, "every page, every width") and the CSP and smoke page
  lists (`e2e/security-headers.spec.ts`, `scripts/smoke.mjs`) include both pages.
