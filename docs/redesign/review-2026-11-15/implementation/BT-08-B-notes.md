# BT-08 · Implementer B · notes (source only, not built)

20 November 2026. The parent asked for BT-08 in source only; nothing is built until the round-7 verdicts arrive. Every check below ran against dev servers, not a build:
- 5404, on fixture 8175;
- 5406, on my own moments fixture copy 8176 (`MOCK_MOMENTS=1`).

The review fixtures 8100 and 8101 and the previews 5301–5304 were not touched. Screens are in `BT-08-B/`.

## 1. R items

| R | What changed | Where |
|---|---|---|
| R-075 workspace width | **Width:** one 1120 px maximum (`--workspace-max`) on every customer and booster workspace page, left-aligned beside the rail. The spare width goes to the end gutter, through a padding percentage of the page column.<br>**Overview layout:** two columns from 1200: the work at 8/12, and a rail at 4/12.<ul><li>Below 1200 it is one column: the work, then the rail, then Selling and help.</li><li>**Rail blocks:** Your wallet; Next session (the first upcoming session, only if one exists); Recent messages (up to three, moved out of "Needs you"). A block shows only when it has content.</li></ul>**Product names:** "Pay for Legend to Mythic · USD 20.00". In-progress rows are titled by the product, never "Mobile Legends". | `ui/tokens.css`, `ui/workspace.css`, `account/overview.tsx/.css`, `orders/product-names.ts` (new) |
| R-076 orders list | The card title is the product; the meta line is kind · game · ref (mono). The jade next-action line is kept. | `orders/list.tsx` |
| R-077 order record | **Title:** the page h1 is the product title at 32 px. The words change in place from "Order details" once the record loads, through a new `usePageTitle`, so nothing moves (R-007).<br>**Header:** one status pill, then "Fixed package · Mobile Legends · `208636ff`" (ref in mono), then a "Copy" button named "Copy order reference". It announces "Reference copied." through a status line; if the copy fails, that line gives the full reference. The record's own "Order 208636ff" heading, the eyebrow, and the "Full order reference" disclosure are gone.<br>**Removed:** the Refresh button and the "Updated …" line. Polling is unchanged.<br>**Banner chip:** on the customer record, the banner's chip shows only when it names a turn ("Your turn", "Booster's turn"). "Finished", "In progress", "Paused" and "Closed" would repeat the pill.<br>**Latest update:** keeps its From → To chips. The reason is plain 14 px `--text-muted`, with no box, then "By PLAYORA support · 2 h ago" with the absolute time in the tooltip (existing `RelativeTime`).<br>**Forecast:** the customer reads "Your booster's schedule changed. We'll confirm a new finish date." Staff and booster keep the staff wording. | `ui/page-header.tsx`, `identity/identity.tsx`, `ui/record-shell.tsx` (`bare`), `orders/customer-workspace.tsx`, `order-status-banner.tsx`, `order-workspace.css`, `fulfillment/work-summary.tsx`, `panel.tsx` |
| R-079 / I-5 moments (B side) | **Root:** `root.tsx` provides A's `OrderMomentContext` with `orderMomentRuntime`. `loadMoments` and the `moment-wiring` import are removed.<br>**Status card:** `section.order-status-banner` is the moment's region. It carries `ref`, `data-moment` and `data-moment-play`. The four moment regions are no longer rendered, and the request moment is retired.<br>**Steps:** each `li` has `data-step` (`ordered`, `requested`, `price-accepted`, `paid`, `in-progress` or `done`) and `data-state` (`done`, `current` or `todo`). It holds a `.order-step-fill`, the jade segment, and a still `.order-step-check` on each reached step except "In progress".<br>**Ladder:** a boost's read-only climb (`ClimbLadder`, shared with the package page) sits in the card above the steps. It is the R-077 rank recap and the completed moment's fill. `RankLadder` takes `firstFill`; the record passes `pending ‖ (completed && play)`, so the ladder never draws full and then empties.<br>**CSS:** `order-moment.motion.css` (A) is imported right after the card's CSS. | `root.tsx`, `customer-workspace.tsx`, `order-status-banner.tsx`, `experience/order-progress.tsx`, `catalog/rank-ladder.tsx`, `package-ladder.tsx` |
| I-5 money hooks | `data-money-slot` sits on:<ul><li>the accepted total;</li><li>"Amount due";</li><li>the mobile pay bar amount;</li><li>the wallet split amounts;</li><li>"Paid USD …".</li></ul>`data-money-card` is on the Accepted total section, the Payment card and the paid receipt. No amount sits inside a step. | `customer-workspace.tsx`, `payments/checkout.tsx` |
| R-080 conversation | "Show earlier messages" is a centred 14 px jade text button, no longer a jade-filled button. "Send message" is the conversation's only primary (checked at 1440 and 390). | `support/thread.tsx`, `chat.css` |
| R-081 sell page | **Page, not a dialog:** `/sell/new?slug=…` shows the form as the page. `FormDialog` has a `page` mode with the same guards, rendered inline with no portal or modal. Its title becomes the page h1 ("Sell your Mobile Legends account"), and the game chooser steps aside. The chooser stays for a paused or unknown game.<br>**Steps:** the stepper heads the page. Its steps stay deep-linkable (`&draft=…&step=media`).<br>**Leaving:** there is no close button. "← Selling" leaves, and the record draft boundary asks first when there is unsaved work or an upload. Editing a submitted draft (`/sell/:id`) keeps the modal.<br>**Validation:** focus goes to the first wrong field, one message per field. "N fields need an answer" appears only with four or more failures; it reads "need attention" when some are not missing answers. An issue with no field on screen still shows its own message.<br>**Numbers:** numeric inputs are 12ch wide. A unit that is only a number is no longer shown, so there is no more "Hero · 1". | `support/forms/dialog.tsx`, `submissions/sell-dialog.tsx`, `pages.tsx`, `sell.css`, `catalog/dynamic-form.tsx` (`shownUnit`) |

## 2. With A (I-5)

- **Handoff:** A's H-BT08-1 is applied as written.
- **Flicker fix:**
  - **Found:** on the completed boost, the ladder drew full at about 265 ms, then emptied about 15–30 ms later when the moment latched, then filled.
  - **Asked:** A to expose `pending` from `useOrderMoment`. A added it, with a synchronous flag read.
  - **Result:** the ladder now starts `pending` and fills once; on 5406, `first=pending → initial → change`.
- **Moments checked on 5406** (fresh browser, 1440 × 900):
  - `…0005/payment` gets `data-moment="payment"` with play and seen, and its flag is written.
  - `…0007/progress` gets `completed` with play and seen, its flag is written, and the ladder fills.
  - On a second visit, play is false.
- **On 8175** (no `MOCK_MOMENTS`) no moment qualifies, because the 24-hour window has passed. That is expected.
- **Lifecycle hops for A:**
  - `/account` → "Orders" rail link.
  - `/orders` → whole-card links to `…0005` and `…0007`.
  - On the record: the "Payment" and "Progress & sessions" section links.
  - Every page has a `main h1`; on the record it is the product.
- **Retired:** the `MomentRegionsContext` and `useMomentRegions` imports are gone from B's files, and A has removed those exports.
- **A's three asks (H-BT08-2), done:**
  - `firstFill = pending ‖ (completed && play)`;
  - a read-only ladder with `firstFill` false renders `data-fill="still"`, with no transition, so a moment withdrawn while pending never grows back; on 5406, the paid boost `…0005` shows `still`;
  - the hook result is destructured, for `react-hooks/refs`.
- **A's featured-row question:** the boosting list, shop and accounts rows are client-rendered after `/discovery?metrics=off` (only the hub is server-seeded). Build 9 shows one row each after that read.

## 3. Checks (source, dev server)

**Code checks:**
- typecheck, ESLint (with Stylelint) and Prettier: clean on this source;
- **first full Vitest run:** 383/385 files passed, with 5 failures:
  - 3 in `resale/delivery.test.tsx`, which expected the neutral "In progress" banner chip that R-077 removes on the customer record (test updated);
  - 2 in A's `scenes/moment-region.test.tsx`, which pass when that file is run alone (reported to A);
- **second full run:** typecheck, lint and format exit 0; 2,901 of 2,901 tests passed. The exit was 1 only because two of A's temporary probe files (`scenes/zz-delay-probe*.test.tsx`) were deleted mid-run, so the coverage gate was not reached.
- **third full run** (`npm test`, coverage gate): exit 0, 385 files, 2,901 tests passed. This includes A's `moment-region` fix (`settle()` now waits for every digest it started).
- Exit codes and summaries are in `BT-08-B/checks/`.

**New or extended tests:**
- `orders/product-names.test.ts`
- `account/overview.test.tsx`: the rail, next session and recent messages; a product-named pay row with no hex reference.
- `orders/customer-filters.test.tsx`: product title.
- `orders/workspace.test.tsx`: no heading of its own, no Refresh or "Updated", a named copy button, the reference in mono.
- `experience/order-progress.test.tsx`: `data-step` and `data-state`, fill and check.
- `submissions/sell-dialog.test.tsx`: the count at five failures and not at three; no "· 1".
- `submissions/pages.test.tsx`: a page with no dialog and no close button; the back link.
- `resale/delivery.test.tsx`: no status chip in the customer banner when it names no turn.

**Dev-server screens** (no sideways scroll at any width checked):

| Page | Widths |
|---|---|
| `/account` (two columns from 1200) | 1440, 1200, 1199, 390 |
| `/orders` | 1440, 390 |
| `…0004`, `…0007/progress`, `…0005/payment` | 1440, 390 |
| `/sell/new?slug=mobile-legends`, empty and errors | 1440, 768, 390 |
| a support thread | 1440, 390 |

## 4. Open

- **R-081 labels are catalog content:** "Heroes owned", "Skins owned", "Ranked matches played" and sentence-case help ("What is your account's highest rank?"). The intake labels ("Hero", "Skin ", "Matches") and help ("what is your account highest rank") are authored in the MLBB catalog, not in code. They change through the catalog editor (an owner or staff edit and a new catalog version). Code now removes the "· 1" (a numeric unit), sets the 12ch inputs and handles validation.
- **R-076 / §6.1:** shop and account orders have no product field, so their titles stay "Shop purchase" and "Account purchase", as the plan allows.
- **R-077 goal line:** "The goal: Mobile Legends → Mobile Legends" in Order details comes from the server's shared fields (fixture data). The card's ladder now carries the real rank recap.
- **The sell page's "Leave":** a pre-draft visitor who wants another game goes back through "← Selling", then picks "Sell an account" again. Previously, closing returned straight to the tiles.
- **Booster rail (R-075, "next session and pay"):** this is BT-09 (R-094). Only the shared 1120 px maximum width reaches booster pages now.
