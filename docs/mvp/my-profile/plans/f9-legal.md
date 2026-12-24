# Home, projects and legal · f9 Legal and support

**Status:** done · **Epic PR:** phase1912/my-profile#4 · **Inventory:** MP-LEGAL-01..06

## What the person can do
Anyone looking for an app's privacy policy, terms, help or how to delete their data finds them for every app on one
page, `/legal/` (and `/uk/legal/`), with a direct way to write to the developer and the facts a store or a regulator
asks for: who he is, where, in which languages.

## Source
- Design: `B-legal` (desktop, dark) → inventory MP-LEGAL-01..07.
- Owner: card 4 item 1 (Budget Planner's "delete my account and data" opens its Help page; the Accounts card is cut),
  card 1 item 2 (status page later), card 1 item 3 (hello@gaurastudio.com), card 5 (full footer).
- Addresses: `decisions.md` "Found in the code" — budget.gaurastudio.com `/privacy`, `/terms`, `/help`;
  family.gaurastudio.com `/privacy`, `/terms`, `/support`, `/delete-account`.

## Scope
- Covers: MP-LEGAL-01, 02, 03, 05, 06, 08 (the footer link, added 2026-12-24).
- Cut or later: MP-LEGAL-04 (Accounts card — cut, 2026-12-23), MP-LEGAL-07 and the board's
  "status: all systems operational" line (status page later — no claim without monitoring).

## Decisions (mine, 2026-12-24, to revisit)
- **How people get here:** the footer gains one link to `/legal/` ("legal & support") on every page in both
  languages, in the copyright row as `B-status` draws it — but at the right: B-home and every other board keep the
  copyright at the left, and B-home wins (changed in the build and the design review, 2026-12-24). On `/legal/`
  itself it is marked as the current page. Inventory MP-LEGAL-08.
- **One source for the addresses:** the legal cards, the project pages and the footer's app columns all read the
  project files (the footer's old copy from f1 is removed — code review, 2026-12-24).
- **Facts from the CV:** the facts box takes the country and the languages from the CV files; only the words the CV
  lacks ("independent developer", "European Union") live in the dictionaries.
- **Cards from the project data:** the two app cards take their status, name, store name and legal links from f7's
  project content files (one source for the addresses); the card's sub-lines ("Budget Agent in the stores", "The
  family planner") come from the board and live in the same files.
- **Link marks:** `↗` for pages on another site that open in a new tab, `→` for an app's own help or delete page,
  as drawn; every outside link opens a new tab with `rel="noopener"` and says so to screen readers.
- **Contact block:** follows `B-legal` (13 px prompt, 6 px gap — f2 design review), not the footer's.
- **Phone:** cards stack; each link row is a 44 px target; the facts become label over value.

## Backend
None.

## Client
- Pages `src/pages/legal.astro` and `src/pages/uk/legal.astro`; components in `src/components/legal/` (or reuse
  f7's `LegalLinks`); the footer link; words in `en.ts`/`uk.ts`; the contact facts in both languages.

## Impact on what exists
- The footer changes on every page: shell tests, the epic 1 scenarios and the epic sweep run again; the sweep picks up
  the new page.
- `scripts/smoke.mjs` and the CSP test's page list gain `/legal/` and `/uk/legal/`.

## Steps
- [x] page and cards · - [x] contact block · - [x] footer link · - [x] Ukrainian · - [x] a test per criterion · - [x] docs

## Acceptance criteria
| # | Given | When | Then | Items |
|---|---|---|---|---|
| 1 | `/legal/` at 1280 px, dark | it opens | title, intro, the Budget Planner and Life Planner cards and the contact block match `B-legal`; no Accounts card; no status line | MP-LEGAL-01, 02, 03, 05 |
| 2 | Budget Planner's card | its links are pressed | privacy and terms open budget.gaurastudio.com `/privacy`, `/terms` in a new tab; help and "delete my account and data" open `/help` | MP-LEGAL-02 |
| 3 | Life Planner's card | its links are pressed | family.gaurastudio.com `/privacy`, `/terms`, `/support`, `/delete-account` | MP-LEGAL-03 |
| 4 | the contact block | the e-mail is pressed | the mail app opens to hello@gaurastudio.com; developer, country and languages are shown | MP-LEGAL-05, 06 |
| 5 | any page | the footer's `legal & support` is pressed | `/legal/` opens in the same language | MP-LEGAL-08 |
| 6 | 375 / 768 / 1280 px, both themes | the page opens | no sideways scroll, 44 px targets, one column on a phone | MP-LEGAL-01..06 |
| 7 | `/uk/legal/` | it opens | every word Ukrainian except names and addresses | MP-LEGAL-01..06 |
| 8 | the repository | all checks run | pass with no warnings, Chromium and WebKit; epic 1 scenarios stay green | — |

## Area documents
- `docs/features/legal.md` (new); `docs/features/shell.md` (the footer link).

## Risks and open questions
- None open; the app pages linked to are the apps' own and are not changed here.

## Review
- Design (2026-12-24): matches `B-legal` to the pixel; 1 major — the footer link and the copyright were swapped
  against `B-status` (decided: B-home's row wins, the link stays at the right); minor: the last row's focus ring lost
  its corners — fixed; the footer link got its own inventory item (MP-LEGAL-08).
- Code (2026-12-24): 1 major — the footer kept its own copy of the apps' addresses — fixed (one source); minor:
  `aria-current` on the footer link, a fragile "status" check, Budget Planner's sub-line read as "in both stores",
  facts typed twice, the delivery doc's smoke list — fixed. The epic 1 sweep's 180 s budget is justified (load).

## Log
| Date | From → to | Why |
|---|---|---|
| 2026-12-24 | planned → building | f8 committed |
| 2026-12-24 | verifying → building | reviews: the footer's second copy of the addresses; the footer row's order decided |
| 2026-12-24 | building → done | re-check clean |
