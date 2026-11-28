# Real product defects found by the e2e suite (release-prep step 2)

Each is reported to the coordinator before any product code changes.

| # | Where | What | Proposed fix | Status |
|---|---|---|---|---|
| D1 | Home, 320 px, text 200% (`layout.spec` "public browsing reflows") | 14 px sideways overflow. At 64 px the hero h1's longest word is about 313 px, wider than the 288 px of content, so it widens `.home-hero .wrap` | `overflow-wrap: break-word` on `.home-title` | reported, awaiting ruling |
| D2 | Admin record editors since L4: the news editor (`news-editor-validation` at 768 and 1280), the shop editor's price notices (`supplier-price-sync` "approved draft availability blocker", 6 cases) the accounts inventory editor (`account-ownership` media and skin-total, 5 cases: "Listing media" and "Account card summary" are `<h3>`), the customer seller workspace (`selling-flow`: "PLAYORA is preparing your listing", "Your seller proceeds", 12 cases), the admin submission's "Seller media" (2 cases), and the `/sell/new` page (4 cases: step heading "Photos & video" is `<h3>`, and the form page's title paragraph renders empty, so there's no h2 between the page h1 and the step h3) | axe `heading-order`: section headings are `<h3>` directly under the record's h1. The news editor has Publication, Private preview · saved revision, A newer article version is available, and Revision & publication history; the shop editor's `price-alerts.tsx` has Supplier status and the badge label. L4 promoted the record title from h2 to h1, but the sections stayed h3 | make those section headings `<h2>` (`app/news/editor.tsx`, `app/shop/price-alerts.tsx`, and the accounts editor sections) | reported (widened) |
| D3 | Admin record pages: the news editor, product sourcing and the accounts editor ("Account listing" twice) below 768, and the discount editor even at 1440 ("Discount" and "Shop week") | two h1s are exposed: the page header's ("Article editor", "Product sourcing") and the record's ("Article …", "Product product-86"). L4 says the record title is the single h1 | the page header's h1 should stay suppressed while the editor is locked (`useOwnPageHeading` in `record-shell.tsx`) | to report |
| D4 | Delivery review (`WorkspaceDialog`) under phone emulation (Pixel 7: touch, `isMobile`) | Browser Back with an unsaved decision note leaves the record without the leave prompt, and the draft is lost (3 of 3 reproductions). The same flow at 390 px without phone emulation, and the settings `FormDialog` with emulation, show the prompt correctly. The readiness review saw the same failure on the pre-redesign baseline, so it existed before the redesign | not yet traced. The difference is in how the native modal `<dialog>` handles history on touch devices (its `cancel` and close-watcher path) versus the `useBlocker` guard | pre-existing, to report |
| D5 | Customer wallet top-up whose invoice comes back as "terms review" (`wallet221` "provider terms review exits preparation with a support path") | The customer gets no feedback. The page moves to `/account/wallet?topup=<id>` and renders the "Your top-up" dialog with "Invoice terms under review" and its support path, but the dialog stays closed (`open=false`). Cause in `app/wallet/page.tsx`: when the first wallet read is already non-payable (`reviewing`), `setArmed(false)` runs during render. The effect that clears the `prepareWalletTopup` navigation state then returns early (`if (!armed …)`), the state is never cleared, and `autoPreparing` stays true, which keeps the receipt dialog closed | clear the `prepareWalletTopup` navigation state whenever it matches the current top-up, not only while armed (the effect's `!armed` guard). A few lines in `app/wallet/page.tsx` | to report |
| D6 | Admin person wallet (`/admin/finance/wallets/:id`) below 768 | "Grant spending credit" is not offered on a phone, and nothing says why. The other phone-locked finance decisions (later refund, booster pay, resolve delivery) show the J2 note card "Editing needs a larger screen. Open this page on a computer to make changes." | show `PhoneEditNote` where the grant entry point is hidden. Or rule that this page needs no note, and I'll change the 4 test cases to expect the button hidden without one | ruling needed (design consistency, minor) |
| D7 | Admin data tables from 1280 px with a long primary cell (`supplier-price-sync` "products … without overflow at 1440", Shop products; `account-ownership` "inventory separates ownership at 1440", Accounts inventory) | the page scrolls sideways (table 1,627 px in a 1,071 px column; document 1,933 px). From 1280, `data-table.css` sets the region to `overflow: visible`, so the header can stick under the page header, and lets cells wrap, but keeps `td[data-primary]` `nowrap`. A long product name therefore can neither wrap nor scroll. Real build 31 data has short names, so the review never hit it | let the primary cell's text wrap (`overflow-wrap: anywhere` on the row link, or drop `nowrap` for `td[data-primary]`) from 1280, keeping the pills, money and times `nowrap` | to report |
| D8 | Purchase review dialog at 320 × 800 with text at 200% (`readability` "SIMPLE234 enlarged purchase review", 2 cases) | the dialog keeps its sticky header and footer (`form-dialog-sticky`), which take nearly the whole height, so the scrolling body is 70 px tall (content 2,359 px). At 1024 × 600 it correctly scrolls as a whole. The readiness review saw the same failure on the pre-redesign baseline | drop the sticky header and footer when they'd leave the body too short, so the whole dialog scrolls (as it already does at 1024 × 600) | pre-existing, to report |
| D9 | `/sell/new` step 1 (`selling-flow` "sell start, step 1 layout", 320 and 1280) | the step's primary action ("Save and add photos") starts 10 px off the fields' left edge. R1-14 has the footer start at the form body's left edge. The dialog version met this; the R-081 page version doesn't | align `.form-page-foot` with the form body's inline start | minor, to report |
| D10 | Custom boost configurator on a paused service (`rank-goal` "unavailable service … at 1280", both projects), found and fixed by A | **Repro:** live-estimate fixture, `/games/mobile-legends/boosting/custom?paused=1` at 1280. The form's fieldset is disabled, so the Now/Goal radios, steppers and stars are disabled. But the Rank Ladder's track stations (`div role="option"`) still answered: a click on "Mythic" made the current rank Mythic, and Enter (in Goal mode) made the goal Mythic. A disabled fieldset doesn't disable a div. Below 768 the From/To buttons were correctly disabled. **The old test checked nothing:** "unavailable service keeps artwork and disabled selection controls" looped over the retired rank radio groups, found none, and passed on build 31 (`R28-A/e2e/before.json`: its 2 passes are the only rank-goal passes out of 52). The rewritten case failed on the changed climb ("Current: Mythic, 0 stars", "Goal: Mythic, 0 stars"; `R28-A/e2e/run1`–`run4`, `after.json`) | **Fixed by A** (coordinator ruling: "real defect, D10… fix approved, and you write it"). `app/catalog/rank-ladder.tsx`: a `disabled` prop. The ladder also reads a disabled ancestor fieldset (`useSyncExternalStore`, with a MutationObserver on `disabled`) and checks it again on every click and key. While disabled, every station has `aria-disabled="true"` and `tabindex="-1"`, click/Space/Enter and the fix button do nothing, and the mode switch, From/To rows and fix button are `disabled`. `rank-ladder.css`: `[data-disabled]` stations and mode options at 0.45 with a not-allowed cursor, like the disabled radios. Unit tests (`rank-ladder.test.tsx` "disabled ladder (D10)"): the prop, and a fieldset that locks and unlocks. e2e: all 10 stations `aria-disabled` and `tabindex -1`, opacity 0.45, and click, Space and Enter leave the climb unchanged with 0 estimate/validate requests. Result: rank-goal 60/60 and mlbb-catalog 12/12 (`R28-A/e2e/after-d10.json`); catalog, orders and home unit tests 826/826 | fixed in source (A), for build 32 |
| D11 | Paused game's custom boost (`game-configuration` "wildrift …", desktop and mobile; persisted, also reproduced locally on the server's synthetic paused game) | "Ordering is paused for this game." shows and the fields are disabled, but the primary "Continue" (`.selection-bar-continue`) is a live button with neither `disabled` nor `aria-disabled`. Clicking it does nothing: no message, no move, focus stays on it. The baseline expected it disabled | mark the step button `aria-disabled` while the service is paused, with the paused note as its description, the way the incomplete-climb Continue already does | to report |
| D12 | The D8 legacy service 404 (`/games/:slug/services/missing`, `game-shell` "game identity leads into …", desktop and mobile; reproduced locally) | the "This option is unavailable" page has no `<title>`. axe `document-title` (serious, WCAG 2.4.2). The h1, the "Back to game services" link and the 404 status are right | give the route's error branch a title such as "Option unavailable — PLAYORA" (`routes/legacy-service.tsx` meta) | to report |

## Fixes for build 32 (approved D1–D9, 27 November)

Proven in source on the fixture specs, and on a private build (5431–5433) before build 32. Nothing is committed.

### D1: home h1 at 320 px with 200% text
- **Change:** `app/home/home.css`, `.home-title { overflow-wrap: anywhere }`.
- **Measured on build 31 with the rule injected:**
  - Min-content drops from 313 to 65 px at 200% (157 to 32 at 100%).
  - At 320/200% the title fits (288 px) and the ladder rows and actions end at the content edge (304).
  - At 390, 768, 1024 and 1440 at 100%, the title's width and height (line breaks and size) are unchanged.
- **Hub:** `h1.display` already breaks `anywhere` (workspace rule), and no hub overflows at 320/200% (all six games measured). No change there.
- **Still open (D1b, needs a ruling):** with the title fixed, home still scrolls 14 px at 320/200%. The homepage service rows' text (`.service-row-name` / `-line`, "Accounts…") is a flex item that can't shrink below its longest word, and its right edge is at 334 px. Two options, both measured:
  - (a) `.service-row-text { min-inline-size: 0; overflow-wrap: anywhere }` clears the scroll but breaks "Accounts" over three lines at 200%.
  - (b) Below 480, `.service-row-text { flex: 1 1 8em; min-inline-size: 0 }` puts the text under the picture at 200%, unbroken, and clears the scroll. But it also changes the Boosting row at 320/100% (176 to 212 px).
  - I've applied neither.

### D2: section headings h3 → h2 under a record or page h1
- **How the look is kept:** a mirror of L4's `.record-title`. `h2.section-heading` keeps the h3 look, and `h3.subsection-heading` keeps the h4 look. Rules are in `app/ui/base.css`, `app/ui/type-scale.css`, `app/admin/admin.css` and `app/experience/experience.css`, at unchanged specificity (`:where`).
- **Files:**
  - `app/news/editor.tsx`: A newer article version, Private preview, Publication, Revision & publication history.
  - `app/shop/price-alerts.tsx`: Supplier status and the price-alert badge heading.
  - `app/shop/editor.tsx`: A newer revision, Review and publish, Availability, Feature this product, Stock capacity, Published revisions.
  - `app/shop/fields.tsx`: Product details, Reviewed supplier offer / Required delivery details, Variants and prices, Delivery information, Delivery and commercial terms.
  - `app/resale/listing-media.tsx`: Listing media and Seller originals; Pictures and Earlier pictures become h3 subsections.
  - `app/resale/summary-fields.tsx`: Account card summary.
  - `app/resale/inventory.tsx`: Public account characteristics, Preview & publication.
  - `app/resale/offers.tsx`: Your seller proceeds / Seller payout.
  - `app/submissions/workspace.tsx`: Requested changes and Private account details; Seller notes becomes an h3 subsection.
  - `app/submissions/record-parts.tsx`: Submission history, Review decision / Before commercial acceptance.
  - `app/submissions/sell-media.tsx`: Seller media.
  - `app/submissions/selling-progress.tsx`: the next-step title, Before publishing and both "unavailable" headings; Before this account can go live becomes an h3 subsection.
  - `app/submissions/seller-discount.tsx`: Price and discount; its h4s become h3 subsections and its h5 becomes h4.
  - `app/submissions/sell-dialog.tsx`: on the `/sell/new` page the step headings are h2 and their parts h3. Inside the reopened-sale dialog they stay h3 and h4 under the dialog's h2.
- **CSS selectors that named an h3 or h4,** now `:is()` to cover both: `selling-progress.css`, `listing-media.css`, `sell.css`, `seller-discount.css`, `shop.css` (already covered h2).
- **Unit test:** `app/submissions/workspace.test.tsx` now reads its section headings at level 2.
- **Evidence:**
  - A before/after computed-style capture of every visible heading at every axe checkpoint in the four affected specs: 138 heading × width pairs, 0 changed (font size, weight, line height, letter spacing, stretch, margins, colour).
  - axe heading-order is clean in all four specs: news-editor-validation, supplier-price-sync, account-ownership and selling-flow.
- **The "empty title paragraph" on `/sell/new`:** it doesn't exist. The chooser's "Sell your account" h2 and its paragraph are `display: none` once the form opens. The page's h1 comes from `usePageTitle`, and the steps are now h2 under it.

### D3: one h1 per page state
- **Not a product defect.** On the real build 31 (admin on 5302, signed in as the mock owner) every record has exactly one h1 at 390 (locked), 1024 and 1440: the news editor, accounts editor, product editor and discount editor.
- **Where the second h1 came from:** the fixtures render a `PageHeader` with no `PageTitleProvider` (the app's Identity frame provides one), so `useOwnPageHeading` couldn't remove the page header's h1.
- **Test-support fix:** the news-editor and supplier-routing ("Product sourcing") fixtures now wrap the page in `PageTitleProvider` and add the root `RouteFocus`, plus a list route to navigate from.
- **New regression** at 390 and 1024 in `news-editor-validation` and `supplier-routing`: after a client-side move into the record there is exactly one h1, it is the record's title (`.record-title`), and it has focus. It passes on both projects.
- No editor needed a product change.

### D4: Back loses the draft
- **Root cause:** a timing race, not emulation.
  - `useRecordDraft` reported the draft through `useEffect` into the boundary's state, and the router's blocker function only saw `dirty` after a second render and React Router's own registration effect.
  - A Back within that window, measured at tens of ms and longer on a slow device, went through unguarded.
  - It failed 9 of 10 on mobile and, on a loaded machine, 10 of 10 on desktop. With a 300 ms pause before Back it passed every time.
  - A real phone can take that path: Back right after typing.
- **Fix:** `app/ui/record-drafts.tsx`, 17 changed lines. The boundary keeps a ref of the live drafts, updated synchronously in `update`, and the blocker reads it. `useRecordDraft` reports in `useLayoutEffect`, so the guard is current in the same task as the edit.
- **Evidence:** workspace-dialog passes 40 of 40 (both projects, 5 repeats). Vitest passes in full.

### D5: wallet top-up in terms review
- **Change:** `app/wallet/page.tsx`. The hand-off navigation state is cleared whenever it names this top-up (`handedOff`), not only while armed.
- **New test** in `app/wallet/page.test.tsx`: with "terms review" as the first read, "Your top-up" opens with the status and "Contact support" (`/support`), there's no preparation dialog, and the amount is unchanged. It fails without the fix.
- wallet221 passes 34 of 34.

### D6: grant has no phone note
- **Change:** `app/wallet/person.tsx` adds `PhoneEditNote` beside the hidden "Grant spending credit".
- The 4 cases now get past the note. They then exposed one more outdated expectation: below 768 the staff menu is a sheet (`aria-expanded`), not a dialog (DESIGN §6.4). That check was retargeted.
- wallet222 passes 56 of 56.

### D7: long primary cell from 1280
- **Change:** `app/ui/data-table.css`. From 1280, `td[data-primary]` and its row link wrap anywhere; pills, money and times stay `nowrap`.
- **New regression** in `supplier-price-sync` at 1280 and 1440, using the fixture's long product name:
  - no page scroll, the table within its region, the cell inside it and wrapped;
  - the header sticky at `--header-h`, with no scroll container trapping it.
- It fails without the fix. supplier-price-sync and account-ownership pass (112, plus 2 declared skips).

### D8: purchase review at 320 × 800 with 200% text
- **Change:** `app/orders/purchase-review-dialog.css`, below 768 only. One scroll surface: the header scrolls with the body, and the pay footer is sticky and never scrolls on its own.
- **Measured:**
  - At 320×800/200% the footer is 229 px, so the body gets 571 px (more than half) once the 501 px header scrolls away.
  - At 390×844/100%: footer 69 px.
  - At 1024×600 nothing changes (same 536 px dialog, its own rules).
- **Strengthened** readability "SIMPLE234 enlarged" below 768: the footer is sticky, the header isn't, and the body has at least half the viewport. It fails on the old CSS.
- readability, checkout-preparation, discount-customer and shop-sorting pass, 106 of 106.

### D9: `/sell/new` actions 10 px off the fields
- **Cause:** step 1's fieldset (there only to disable its fields while busy; its legend is visually hidden) kept the browser's 2 px groove frame and 12 px padding on the page, because it isn't inside a card (S-04). That set the fields 14 px in from the step heading, the help and the actions. Steps 2 and 3 have no fieldset, so indenting the footer would misalign them.
- **Change:** `app/submissions/sell.css`, `.form-page .sell-step-panel > fieldset { border: 0; padding: 0 }`. Fields, heading, help and actions now share one edge on every step.
- The dialog version is unchanged. selling-flow and media202 pass in full.

### D1b, D11–D14 (rulings of 27 November)
- **D1b, option (c), a text-size-aware stack.**
  - Change: `app/catalog/service-rows.css`. `.service-row` is an inline-size container, and `@container (inline-size < 12em)` gives `.service-row-text` `flex-basis: 100%; min-inline-size: 0`. Below 480 px the row already wraps, so the text takes its own line under the picture.
  - A 320 px row is 18em at 100% and 9em at 200%; container-query em follows the enlarged text in Chromium.
  - At 320, 390, 768, 1024 and 1440 at 100%, every service row on home and the hub, with its children, matches build 31 to 0.01 px.
  - At 320/200% home's sideways scroll goes from 14 px to 0, with no mid-word break in any row.
  - **Limit:** WebKit isn't available locally, so container-query em is verified in Chromium only, unless the reviewers' runs include WebKit.
- **Home h1 at 320/200%, ruling (i):** its longest words (about 313 px at 64 px) are wider than the 288 px content, so with D1's `overflow-wrap: anywhere` "diamonds" and "accounts" break mid-word there. Reflow (WCAG 1.4.10) outranks the unbroken word. At 100% the h1 is unchanged at every width. Considered and rejected:
  - (ii) Capping the h1's size so the word fits. It defeats the 200% text resize (WCAG 1.4.4).
  - (iii) `hyphens: auto` on the h1. It risks changing line breaks at 100%.
- **D11:** `app/catalog/dynamic-form.tsx`. On a paused or unavailable service the step Continue (bar and card) gets `aria-disabled="true"` plus `aria-describedby` pointing at the form's "This isn’t available to order right now." note, which is now focusable. A press focuses the note and doesn't navigate.
  - Regression: game-configuration's paused case.
- **D12:** `app/routes/legacy-service.tsx` meta: "Option unavailable — PLAYORA", noindex.
  - Unit test in `routes/catalog.test.tsx`. game-shell's axe check has no `document-title` violation.
- **D13:** `app/account/overview.tsx`. "Start with a game" is one `<nav aria-label="Start with a game">`. Each game is a `div.overview-start` with its name in a `strong` that has an id and a `ul` with `aria-labelledby` pointing at it. Same classes, unchanged look.
  - Component test with two live games named "Dota 2": one navigation, two lists named "Dota 2", own links.
- **D14 (pre-existing in build 31): `/games` scrolled 70 px sideways at 320/200%.** Until D1 was fixed, layout.spec stopped at home and never reached it.
  - Change: `app/catalog/public-discovery.css`. `.game-row` is an inline-size container with `flex-wrap: wrap`; the text has `flex: 1` (basis 0), so the wrap never triggers at normal sizes. `@container (inline-size < 12em)` gives `.game-row-text` `flex-basis: 100%`.
  - Every game row, with its children, matches build 31 at all five widths at 100%.
  - At 320/200% the scroll is 0 and no word breaks.

### D2, round 29 miss (held for build 33)
- **Finding:** impeccable found the admin news editor's Write section (`?section=editor`) still failing axe `heading-order` at 768, 1024 and 1440. "Article body" (`app/news/blocks.tsx`) was an `<h3>` directly under the record's h1.
- **Fix:** `h2.section-heading`, with the same look as the other D2 headings.
- **Why the suite missed it:** news-editor-validation ran axe only on the Publication section, so the Write section was never checked.
- **New case** at 768, 1024 and 1440: open the Write section with its body blocks, then run axe. It fails with the old h3 (`heading-order`) and passes with the fix.
- news-editor-validation passes 28/28, and the app/news unit tests pass.

### D7 follow-up, round 29 (in progress; held for build 33)
- **Cause:** neither issue comes from D7.
  - With the D7 rule reverted, "Game" and "Reduction" still break mid-word ("Reduction" even at 1440).
  - The accounts table spilled worse without D7: at 1280, 133 px past its region and a 69 px page scroll, against 22 px with D7.
  - The header breaks happen because from 1280 `.data-table :is(th, td) { white-space: normal }` lets header cells wrap, and each sort button takes the workspace's `overflow-wrap: anywhere`.
  - The accounts spill: the columns' minimum widths add up to about 933 px in a 911 px region. "Buyer pays USD 48.00" alone is a 170 px no-wrap cell.
- **Change so far (source only):**
  - `app/ui/data-table.css`: from 1280, `thead th { white-space: nowrap }`.
  - `app/resale/inventory.tsx` + `ownership.css`: from 1280, the cell's "Buyer pays" prefix is visually hidden and kept for screen readers (the art director's option). The cell's text content is unchanged.
- **Sweep** (24 admin pages × 768–1440, private build vs build 32, both on 8150):
  - accounts and discounts are fixed at 1280, 1366 and 1440;
  - every table is still sticky;
  - nothing changed below 1280.
- **Open:** the nowrap headers make `/admin/orders` spill 17 px at 1280 (table 927 in 911). "Status" is 166 px wide and "Assigned booster" 133. Not fixed yet.
- **Also not done yet:** adding accounts and discounts to the D7 regression.

### Round 29, consolidated (build 33)
This replaces the "D7 follow-up, round 29 (in progress)" notes above.
- **Headers and reference buttons:** from 1280 they wrap only between words, never inside one, per the coordinator's ruling. In `app/ui/data-table.css`, `.data-table :is(thead th, .data-table-sort, .identity-ref-button) { overflow-wrap: normal }` overrides the workspace's inherited `anywhere` (`workspace.css`). The never-wrap header version is dropped.
  - "Assigned booster" can wrap at its space, so `/admin/orders` fits at 1280.
  - "Game", "Reduction" and refs such as "c0ffee00" stay whole.
- **Accounts price cells:** from 1280 the "Buyer pays" prefix stays visual-only. It is hidden on screen and still read by screen readers.
- **Regression:** `tests/e2e/table-fit.ts` (`tableFitProblems`) checks for no page scroll, no spill past the region, a sticky header, and no mid-word break in headers or reference buttons. Desktop project only.
  - Runs on `/admin/accounts` and `/admin/orders` (account-ownership) and on `/admin/discounts` (discount-admin), at 1280, 1366 and 1440.
  - The account-ownership fixture gained an `/admin/orders` route (the real `OrderList admin` in the admin shell) with c0ffee00 references.
  - With the rule removed, 6 cases fail ("Game", "Reduction" ×3, "c0ffee00"); with it, all pass.
- **Sweep:** 24 admin pages at 768–1440, private build against build 32 on the same data. Accounts, discounts and orders are clean at 1280–1440, every table stays sticky, and nothing changes below 1280. 0 problems in 90 page-and-width combinations.
- **Follow-ups, not in build 33:**
  - D11's four near-identical "not available" messages on a paused page (impeccable, P3);
  - the admin overview at 390, 26 px taller (design-pro, uninvestigated);
  - no leave guard on the customer order composer, and "Report a problem" loses typed text on Back. Both were there before the redesign; the owner will decide.
| D15 | Customer sign-in from the configurator (`orders.spec` "customers submit, revise…"; server: lands on `/account`) | "Sign in to continue" sends the buyer to `/login?returnTo=/games/{slug}/boosting/custom?step=review`. After sign-in they land on `/account`, so they lose their place. `portalReturn` (`app/identity/portal.ts`) checks `returnTo` against `customerRoutes`. Its game pattern still lists the pre-D8 `/games/:slug/(boost\|accounts\|shop\|news)`, so the D8 `/boosting` and `/boosting/:service` paths are rejected. The same function's `step=review` handling already expects `/boosting/` paths | add `boosting` to the game pattern (`(?:boost\|boosting\|accounts\|shop\|news)`), plus a `portal.test.ts` case for `/games/x/boosting/custom?step=review` | to report |

### Round 30 (build-32 snapshots)
| ID | Where | What | Proposed fix | Status |
|---|---|---|---|---|
| D16 | Purchase review at 320 × 450 with text at 200% (`shop-purchase` `integratedCapture`, line 183; reproduced on the private build against 8150) | My D8 change keeps the pay footer sticky at every phone height. At 200% text the footer is 352 px of a 450 px screen, so the consent checkbox, centred in the scroll area, is completely covered (9 of 9 hit points land on the footer's `span.quiet`). WCAG 2.4.11. The pre-D8 baseline passed this check and failed later, at line 196 | keep the footer sticky only from 600 px tall: in `purchase-review-dialog.css`, inside the phone block, `@media not (min-height: 600px) { .form-dialog-foot { position: static } }`. Probed by injecting the rule: 320 × 450 at 100% and 200% clean (footer static), 320 × 800 at 100% and 200% clean and still sticky, so the D8 readability case is unchanged | fixed (approved): `purchase-review-dialog.css` |
| D17 | Admin directories below 1024 (identity owner; snapshot and source) | Under 1024 a directory is a card list with one link per card (G6). A customer's or booster's card opens their wallet record, and the wallet record has no way to their access record. Between 768 and 1023, where editing is allowed, staff can't suspend, change or erase a customer's or booster's access without typing `?access=<id>`. Below 768 this may be intended (R-088) | add a "Manage access" link to the person record (wallet page), or let the card link open access as it does for staff | fixed (option 1): "Manage access" on the person-wallet header |
