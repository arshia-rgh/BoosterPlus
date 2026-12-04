# e2e spec changes (release-prep step 2)

One entry per changed spec: the failure, why it was outdated, and what replaced it. No assertion was removed without an equivalent on the current design.

## loading.spec.ts (before: 6 failed; after: 8 of 8)
- **Failure:** `.playora-loading` was not found while the workspace session read was pending.
- **Why:** workspace loading is now a content skeleton (`ListSkeleton`, DESIGN §15.6 item 31: "Skeletons or the single-ring loader"); the single-ring `Loading` shows only on the sign-in entry route.
- **Change:** the pending state is the `status` "Loading your workspace…" with `.list-skeleton`. The reduced-motion check on the orbit and trail became "nothing in the skeleton animates" (it never does). The orbit's own check moved to the compact test, which still renders the single-ring loader: it animates, and stops under reduced motion. Every other assertion is unchanged (no authorized content, no sign-in form, no overflow, axe, recovery after retry).

## recovery-foundation.spec.ts (before: 4 failed; after: 6 of 6)
- **Failure 1:** waited for the "Checking your sign-in" heading and `.ui-panel-state[data-kind="loading"]`.
  - **Why:** LOADING151 removed the loading heading, and the panel is now the skeleton.
  - **Change:** the test now asserts that the heading is absent, and that the skeleton is the single `status`, fills its frame's content box, has a first line over 70 px, has nothing animated and no overflow, and hides every row from assistive tech.
- **Failure 2:** `getByRole("alert")` matched two elements.
  - **Why:** the page also has an empty global assertive live region (DESIGN §9, 4.1.3).
  - **Change:** the assertion now finds the alert that carries the UTC cooldown time and checks that it is visible.

## catalog.spec.ts (before: 5 failed; after: 14 of 14)
- **Home h1:** the old copy "Boosting, accounts and top-ups for" changed to the reviewed copy (132cd3c1), and the test now asserts the whole h1, "Rank boosts, diamonds and accounts for Mobile Legends." That is stricter than the old prefix check.
- **"Choose a service" → `#home-services` focus:**
  - **Why:** the hero no longer has that jump link. D4 and owner decision 2 put every service link in the hero itself.
  - **Change:** the test now asserts the hero's "Mobile Legends services" navigation lists Boosting, Shop, Accounts and News in order, that no "Choose a service" link remains, and that a keyboard user can focus Boosting and follow it to `/games/mobile-legends/boosting`.
- **Server batches 2–3, persisted catalog (catalog.spec.ts:4):** the server's lead game is not Mobile Legends, so the fixed name failed there.
  - **Change:** the test now reads the game name from the hero navigation's own label ("{game} services") and asserts the exact h1 `Rank boosts, diamonds and accounts for {game}.`.
  - The Boosting link must match `/games/{slug}/boosting`, and the keyboard follow must land on that link's own `href`.
  - Locally it is still the same exact assertion on "Mobile Legends" (14 of 14 again). Needs a server rerun.
- **`/games` heading:** "Find your game." became the page's h1 "Games" (`game-pages.tsx`), and the test now asserts it as a level-1 heading.
- **404 "All games":** the header's Games menu also has an "All games" link (D2), so the test now clicks the one in `main`. The 404 status and the no-reflection check are unchanged.
- **`/account` sign-in title:** "Sign in" became "Sign in to PLAYORA" (`identity.tsx`), matching the admin and Pro titles.

## contact.spec.ts (before: 2 failed; after: 2 of 2)
- **Failure:** the support e-mail link matched two elements.
- **Why:** the R21 footer also carries the support e-mail.
- **Change:** the page's link is now checked inside `main`, with the same `mailto` and visibility assertions. A new check confirms that the footer has exactly one link to that address. It checks the exact `href`, because on phones the footer folds its sections into disclosures.

## layout.spec.ts (before: 3 failed; after: 3 of 4, the fourth is a real defect)
- **Google message:** the copy changed from "Google sign-in is currently unavailable. Continue with email." to "Google sign-in is unavailable right now." (`identity.tsx`).
- **"Lost access to your email?" closed by a second click:**
  - **Why:** since UX163, recovery is a modal, so the test's second click hit the open dialog.
  - **Change:** the test now closes the dialog with its "Close account recovery" button, asserts the dialog is hidden and asserts focus returns to the trigger. That is new coverage of the modal's focus return.
- **Still failing, a real defect** (reported to the coordinator): "public browsing reflows" on desktop, home at 320 px with text at 200%, overflows by 14 px. At 64 px the hero h1's longest word is about 313 px, wider than the 288 px of content width, so it stretches `.home-hero .wrap`. The proposed fix is `overflow-wrap: break-word` on `.home-title`. It awaits the coordinator's ruling.

## featured-offers.spec.ts (before: 8 failed; after: 8 of 8)
- **Why:** under R-035 and P-2 the hub's featured row became the shared plate-card row. `.featured-offer`, its badge, the urgent chip and `.featured-price` are gone.
- **Change:**
  - **Cards:** now `.home-offer.plate-card`.
  - **Badge:** "Featured badge present" became "no `.badge` in the row" (R-035: no badge).
  - **Disclaimer:** a new check asserts it appears exactly once under the row.
  - **Colours:** the price is still the money colour; the "N remaining" line and the end time must not be.
  - **Tooltip:** the end-time tooltip is "30 Oct, 13:01 UTC", because the shared date format drops the current year (`app/ui/format.ts`).
  - **Unchanged:** the relative-time labels, hour-boundary update, no-pseudo-effects, no-lift, overflow and axe checks.

## featured207-review.spec.ts (before: 12 failed; after: 22 of 22)
- **Why:** the same R-035 row.
- **Change:**
  - **Cards:** `.featured-offer` became `.home-offer.plate-card`, and the chip head `.featured-offer-head` became the metadata line `.home-offer-meta`. The "title first, then labels" geometry and DOM-order checks are kept.
  - **News card:** now the card titled "Patch notes".
  - **Footnote:** the per-card footnote became the single row note `.home-offer-note`, asserted once and visible, with the price also visible. The colour-contrast scan now covers the whole row.
  - **Focus ring:** since R-035 made whole-card links, the 2 px solid ring is drawn on the card (`.home-offer:has(.home-offer-link:focus-visible)`), and the test now measures it there.

## supplier-attention.spec.ts (before: 8 failed; after: all pass)
- **Failure:** `getByRole("note")` resolved to two elements.
- **Why:** the admin phone note (Round 11 J2, `PhoneEditNote`, `data-phone-only`) is also a note on the delivery page.
- **Change:** the test now finds the note that carries "Duplicate delivery risk." and checks that it is visible. It is the same assertion, scoped to the right note.

## wanted-accounts.spec.ts (before: 2 failed; after: all pass)
- **Phone-note copy:** "Use a larger screen for editing." became "Editing needs a larger screen. Open this page on a computer to make changes." (J2), and the test asserts the full text.
- **"Add wanted account" below 768:** the test expected `toBeDisabled`; it now expects `toBeHidden`. J2 hides edit entry points below 768 (`data-edit-entry`) instead of disabling them, which still means "no way to change it here". The 768 path (button works, frameless fieldset, no overflow) is unchanged.

## supplier-routing, news-editor-validation, discount-admin (phone-note copy)
- The phone note's text filter changed from "Use a larger screen for editing." to "Editing needs a larger screen." (J2). The visibility assertion is unchanged. Their other failures are listed in their own entries.

## news-editor-validation.spec.ts (before: 8 failed; after: 14 of 18, the other 4 are a real defect)
- **Phone read-only test (320, 390):**
  - **Failure:** the test expected the editor's fields to be visible but disabled.
  - **Why:** R-088 and Round 10 (H1) changed that. Below 768 an admin editor shows only the record header and the "Editing needs a larger screen." card. Form regions, section tabs and section content are not shown, even from a direct `?section=` link.
  - **Change:** the test now asserts the note, the record h1 (L4) and the saved title in the record header, and that Title, Save draft, the review checkbox and the Preview and Publication tabs are hidden. For direct `?section=preview` and `?section=publication` links it asserts the note shows and that "Sources and rights" and "Publish saved revision now" are hidden. No overflow, version unchanged, 0 publications: as before.
  - **Ready signal:** the `open()` helper waits for the record h1 below 768 instead of the Title field.
- **Still failing, a real defect** ("blank defaults … at 768/1280", 4 cases): axe `heading-order`.
  - **Cause:** the news editor's section headings are `<h3>` directly under the record's h1. The pre-redesign record title was an h2 (`headingLevel={2}`, under the page h1). Round 12 (L4) made the record title the single h1, but the sections stayed `<h3>`.
  - **Status:** reported to the coordinator.

## seller-offer-validation.spec.ts (before: 8 failed; after: all pass)
- The status pill reads "Offer: Offered", because pills are sentence case (`pillText`, `list-rows.tsx`). The test expected "Offer: offered".

## supplier-routing.spec.ts (before: 4 failed; after: 20 of 20)
- **Why:** below 768 the sourcing region is not shown (R-088, Round 10 H1). The test expected it to be readable with disabled buttons.
- **Change:**
  - **Phone:** the test now asserts the note, the record h1 and the product summary line are visible, and that the "Private supplier offers" region, "Review source" and "Save private supplier offer" are hidden.
  - **axe:** the phone scan now covers `main`, because `.routing-workspace` isn't rendered there.
  - **Ready signal:** `open()` waits for the record h1 below 768.

## discount-admin.spec.ts (before: 24 failed; after: 44 of 44)
- **Record heading:** "Shop week" is now asserted as level 1 instead of 2. Round 12 (L4) makes the record title the page's h1.
- **`readOnlyEditor` (below 768):** the helper now asserts the note card, that Name, Discount, "Start discount" and "Save changes" are hidden (R-088: the form region isn't shown), no overflow, and axe. It used to expect them visible but disabled.
- **New `decisionsHidden` helper (J2):** below 768 a decision form isn't shown, so "Approve discount" and "Reject" are hidden and the note shows.
- **Create flow below 768:** "New discount" is not offered there (R-088), and the test asserts it hidden. A direct `/admin/discounts/new` shows the read-only state. The full create, start, edit and end flow still runs at 1440 and 820.
- **Seller requests below 768:** the request stays readable, with the same assertions as before ("Waiting for review", buyer preview "10% off", the column rule, overflow, targets, axe). Deciding is asserted hidden. Approve and reject still run at 1440 and 820.
- **Held replacement below 768:** decisions hidden. At 768+ the disabled Approve with its accessible description and the enabled Reject are unchanged.
- **Product editor rows below 768:** "Add a discount" leads to the read-only editor. At 768+ the "Chosen items" check is unchanged.
- **No-effect state below 768:** the record content is hidden (Round 10 H1), so the test asserts the note and that the message is hidden. At 768+ it's unchanged.

## checkout-preparation.spec.ts (before: 2 failed; after: 8 of 8)
- **Failure:** "failed debit requires review" expected Pay to be disabled after a failed debit.
- **Why:** FLOW231 made Pay always pressable. A failed debit clears the consent tick, and pressing Pay without it names the missing tick on the checkbox. The readiness review saw this fail identically on the baseline.
- **Change:** after the failed debit the test asserts the tick is cleared and Pay is enabled. Pressing Pay shows "Tick this to agree before paying.", the checkbox has `aria-invalid="true"`, and still only 1 POST is sent. The fresh-consent retry that follows is unchanged.

## workspace-dialog.spec.ts (before: 8 failed; after: 7 of 8, the 8th is pre-existing defect D4)
- **Why:** Round 8 (F6) made the leave prompt a modal `alertdialog`, "Leave without saving these changes?", over the review. Its heading takes focus, and the buttons are "Stay" (primary) and "Leave without saving". The old prompt was an inline `alert` with "Stay on review" and "Discard drafts and leave".
- **Change:**
  - The guard is now located by its alertdialog name, and focus is asserted on its heading.
  - Leaving is enabled when idle and disabled while pending, as before.
  - "Stay" closes the prompt and returns to the review with the draft preserved and the note focused.
  - Back then "Leave without saving" leaves the record.
  - The old "no dialog while the guard shows" check became "the guard is the top layer": the prompt is a modal over the review, and Playwright's actionability check confirms "Stay" is not covered.
- **Still failing:** mobile "browser Back … over delivery review" is a real, pre-existing defect (D4). Under phone emulation, Back leaves without the prompt and the draft is lost.

## mobile-panels.spec.ts (before: 6 failed; after: 6 of 6)
- **Why:** LISTS232 moved every queue onto the shared `ListFilters`: a "Filter orders" or "Filter assignments" region with search, Search, a Filters modal and removable chips. `.order-filters`, `.list-filter-bar` as the customer root and `.compact-list-filters` are gone. R-017 adds that a list shows no filters before there is a record.
- **Change:**
  - **Customer:** with no orders the test asserts no filter bar and the "No orders yet" empty state (R-017). It then opens `/orders?search=mobile`, the filtered state, where the bar must show.
  - **All three portals:** the filter region is visible and under 390 px tall, as before.
  - **Admin:** "More filters" and its inline "Game slug" became the Filters dialog. The test sets Game slug, applies it, asserts the URL has `game=mobile-legends` and that a "Remove game slug filter: mobile-legends" chip shows, then uses "Clear all" and asserts both are gone.
  - **Unchanged:** the header, bottom bar and 16 px input checks.
- **Note:** the readiness review called the booster and admin cases an environment limit. Here, in path mode, they render and pass.

## placeholder-games.spec.ts (before: 4 failed; after: 4 of 4)
- **Why:** R-037 changed the games directory. Live games are rows (`.game-row` links in the "Live games" list), and "Coming later" games are a plain list, not paused cards.
- **Change:** the test now asserts exactly one live link, to `/games/mobile-legends`, with services in the order Boosting, Shop, Accounts, News. "Coming later" lists 5 items with no links and no service labels, and `main` contains exactly one link. The game page checks are unchanged.

## supplier-shop fixture and supplier-shop.spec.ts / supplier-delivery-categories.spec.ts (before: 26 + 2 failed; after: 70 of 70)
- **Fixture (test support only):** `tests/fixtures/supplier-shop/fixture.tsx` now imports `app/shop/shop-direction.css` and `app/ui/primitives/aperture.css`, as the production game route does.
  - Without them, the shop detail art had 0 height and its decorative amount tile was 1,481 px tall, covering "Review order" below 768. That one cause produced most of the timeouts.
  - The real build 31 page doesn't have the problem; it's not a product defect.
- **Spec changes:**
  - "Continue to payment" now links to `/orders/synthetic-order/payment`, the route-based order sections.
  - The FORMS217 quantity field is the "Packs" stepper (R-066). The 1–3 range message and the totals are unchanged.
  - The linked-supplier refresh below 768 asserts the refresh button is hidden and nothing is posted (J2 / R-088). The full flow runs at 768+.
  - The toolbar gap test: the toolbar is hidden at 390 (R-088). The equal-gap and left-edge check now runs at 768, the narrowest width that shows it, over the toolbar's `.btn` and `[data-edit-entry]` children.
  - The delivery queue below 768 is a list of rows, so the lookup helper reads list items there and table cells from 768. It checks the same values.

## shop-sorting.spec.ts and its fixture (before: 12 failed; after: 24 of 24)
- **Why:** P-2 (DESIGN §6.7, one tile language). Shop tiles are typographic plates with **no image**: the amount numeral and unit, a region marker top left and a kind glyph top right. Item art shows only on the product page, in its aperture. The old tests checked card pictures: the eager first image, the opacity fade, "Artwork unavailable" on cards, responsive card sources and the shared-art amount tile.
- **Change:**
  - **Streamed list:** the first card's plate shows "55", and no card has a picture other than its region flags. The other checks (controls, single read, overflow, axe, paging) are unchanged.
  - **Shared-art item (275 Diamonds):** its plate shows "275" over "Diamonds", with no picture.
  - **Region badge:** measured against the plate's top-left corner instead of the old art frame. Same 16 px tolerance.
  - **Image loading** (pending opacity 0, alt "Mobile Legends artwork", opacity 1 after release): moved to the product page `/games/example/shop/product-0`, where item art still loads. The filter-modal part is unchanged.
  - **Failed artwork:** tiles have no pictures to fail, so "Artwork unavailable" is asserted on the product page after the images are aborted.
  - **Responsive sources:** moved to the product page of the uploaded-art item. Its aperture uses the content renditions (`app/artwork/image.tsx`): "wide-small" at 320 and "wide" at 1024. The old card test expected "thumb" and "card".
  - **D8:** the production server's 301 from `?service=boost&path=packages` is covered by `tests/seo.test.mjs`. This client-only fixture now opens `/games/example/boosting` itself and checks the same page: Custom boost, Packages, no "Boosting type" navigation, axe.
- **Fixture (test support):**
  - the uploaded-art product is `product-responsive`, both listed and openable;
  - a `/games/example/boosting` route renders `BoostingPage`, as `routes/game-boosting.tsx` does.

## discount-customer.spec.ts (before: 12 failed; after: 50 of 50)
- **Package tiles:** a P-2 package tile is one whole-card link (`.package-card`), not an `article`. The price-range assertions are unchanged.
- **Shop quantity:** "Quantity" became the R-066 "Packs" stepper.
- **Cards view ("real artwork"):**
  - "immersive-card with loaded pictures" became "plate-card".
  - Package tiles have no pictures, and the account plates' rank emblems (the only tile images left) each load.
  - The account without screenshots shows its `glory` emblem plate, and its long copy starts below the plate at 200% text. The "8 px under the placeholder label" check became "at or below the plate's bottom". No internal overflow and `expectAccountTextFits`: unchanged.
- **Shop cards:** "immersive-card" became "plate-card", and tiles have no pictures beyond region flags. The pass's old "O fallback" became its name plate, "Weekly Diamond Pass" (§6.7, passes).
- **Reduced-motion test:** the card picture became the tile's plate. It keeps no transform on hover, the same box and no transform animation. The transition is asserted at most 0.01 ms, because reduced motion collapses every duration token to that value (DESIGN §10). The old test expected exactly "0s".
- **Accepted order list:** the fixture order now carries its `title` (H3, from the order's own snapshot), as current API responses do. Without it, the list falls back to a catalog read the isolation layer flags as unexpected. The strict no-unexpected-request check is kept.

## wallet221.spec.ts (before: 8 failed; after: 32 of 34, the other 2 are real defect D5)
- **"Back to your order":** now `/orders/<id>/payment` (route-based order sections).
- **"Refresh wallet":**
  - **Why:** R-013 removed the control. The wallet re-reads when the visitor returns, at most every 30 s (`useRefreshOnReturn`).
  - **Change:** the test installs the page clock, asserts no Refresh control exists, moves 31 s forward and sends `focus`. That exercises the R-013 path. The "Continue top-up" link, the single write and zero departures are unchanged.
- **Held amount:** "USD 15.00" now appears twice (the balance and the activity list). The test checks it inside the "Your wallet balance" region.
- **Still failing, a real defect (D5):** "provider terms review". The receipt dialog with the review status is rendered but never opened.

## wallet222.spec.ts (before: 14 failed; after: 30 of 34, the other 4 await the D6 ruling)
- **Overview heading:** the admin overview's h1 is "Overview". "Operations overview" is now its region name.
- **New helper `phoneDecisionsHidden` (J2 / R-088):** below 768 a finance decision isn't offered, and its note card shows.
  - **390:** asserted for later refund ("Review remaining USD 12.34"), booster pay ("Pay … USD 25.00"), the grant ("Grant spending credit") and resolve delivery ("Mark order failed"). Those flows still run in full at 1440, 1280 and 768.
  - **Seller settlement:** opening that review stays available on phones, because it's reading. The test keeps the original steps there at every width.
- **"Mark order failed" review:** at 390 the test asserts the decision is hidden, then runs the full review at 768.
- **"Refund actions share a left edge when wrapped on phones":** on phones the decision isn't offered (asserted at 390). The equal-left-edge check now runs at 768 with 200% text, which makes the two actions wrap. The test fails if they don't wrap, so the check can't pass vacuously.
- **Still failing (4 cases, D6):** the person wallet hides "Grant spending credit" at 390 without the J2 note. The test expects the note; this needs a ruling.

## live-estimate.spec.ts and its fixture (before: 18 failed; after: 18 of 18)
- **Why:** the configurator is now one page per step: Goal, then Details (`?step=details`), then Review. Its action sits in the selection summary (R-061, R-062, D2): the card's button from 1440, the sticky 64 px bar's button below 1440. There is no `.configuration-actions` row and no "Price & selections" sheet.
- **`stepButton`:** now finds the visible one of `.selection-card-continue` / `.selection-bar-continue` with the exact name.
- **Coupon test:**
  - Continue with an unavailable code keeps the error-summary link and focuses the field, as before, and the page stays on Goal.
  - A valid code moves to Details (asserted by URL), where the coupon field isn't shown.
  - "Review order" at the order stage then returns to the coupon with its error.
  - The amounts are unchanged.
- **Live price test:**
  - The bar threshold is 1440 (D2), not 1024.
  - Below 1440 the test measures the bar's one height (R-045) across the failure, manual-review and cleared states. From 1440 the card's top and the step button hold still, as before.
  - The sheet checks became checks on the card itself:
    - there's no "Price & selections" button;
    - the bar repeats the estimate for sight only (`aria-hidden`), visible below 1440 and hidden from 1440;
    - the card carries "Our team confirms the final price." (the provisional-estimate sentence is gone);
    - the "Price breakdown" disclosure opens by keyboard and shows the line;
    - axe passes, and the disclosure closes with focus kept.
  - Gutters: unchanged.
- **Gutters test:**
  - The accounts and shop sections are D8 paths (`/accounts`, `/shop`), not the old `?service=` queries.
  - F-05 (round 23): the game FAQ shows where the catalog has entries for that page's service (`game-shell.tsx`). This catalog's entries are untagged boosting ones, so it shows on the hub and the boosting pages. On the baseline it was on every sub-page.
  - So accounts and shop assert no FAQ and align their content with their own h1; the package page still aligns with the FAQ.
  - `gutterLayout` falls back to the page h1 when there's no FAQ.
- **Fixture:** `accounts` and `shop` child routes render `GameAccounts` and `GameShop`, as `routes/game-accounts.tsx` and `routes/game-shop.tsx` do.

## suppliers.spec.ts (before: 6 failed; after: 8 of 8)
- **Why:** J2 / R-088. Below 768 the supplier library is for reading: "Review …", "Import private catalog", "Save private offer", "Enable live purchases" and "Pause new live purchases" aren't offered, and the note card shows.
- **Change:**
  - **New helper `phoneLocked`:** asserts the note and that the named entry points are hidden.
  - **Library:** the responsive loop ends at 320, where reviewing is asserted hidden. The pricing review runs at 1440. After the offer loop ends at 320, the form is asserted hidden, and the save runs at 1440. Prices and messages are unchanged.
  - **Recovery:** import is asserted hidden at 390, then the cancel, conflict, discard, reload, save and session-change flow runs at 768.
  - **Live purchasing at 390 and 320:** enable and pause are both asserted hidden, with no overflow. The full enable, pause and unconfigured-pause flow still runs at 1440.
- **Observation for the owner (not a test issue):** an administrator on a phone can't pause live supplier purchases. That follows from R-088, but pausing is an emergency action.

## supplier-price-sync.spec.ts (before: 17 failed; after: 45 of 52, the other 7 are real defects)
- **Why:** four tests opened the shop editor at 390, where R-088 / H1 hide the record content (price notice, toolbar, sections).
- **Change:**
  - Those tests run at 768, the narrowest width with the editor. Their assertions are unchanged.
  - A new test, "below 768 the shop editor is for reading", keeps phone coverage. At 390 it asserts the note card, the record h1, a hidden price notice and toolbar, and no overflow.
- **Still failing, real defects:**
  - D2 (6 cases): the price-notice `<h3>` sits under the record h1.
  - D7 (1 case, desktop 1440): a long product name widens the Shop products table and scrolls the page.

## readability.spec.ts and its fixture (before: 12 failed; after: 22 of 24, the other 2 are pre-existing defect D8)
- **Package form:**
  - "Region (required)" and "Server … (required)" became "Where you play (required)" (region and server in one choice) and "Your timezone (required)".
  - The two are one column at every width now, so "top-aligned in a row (768+)" became "same left edge, second below the first" at every width.
  - "Review order" still focuses the first invalid field with `aria-invalid`.
  - FAQ, axe and overflow: unchanged.
- **`/forms`:**
  - **Refresh button:** R-013 removed "Refresh privacy requests", and the test asserts it's gone. The secondary-treatment check (under 46 px, transparent) moved to "Complete form", a secondary action outside a form.
  - **Fixture:** the readability fixture now answers `GET /api/v1/orders` with one order. Before, it answered 404, so the list showed its error. Under R-017 a list shows its filter bar only once there's a record, and the order filter-bar geometry checks are unchanged.
- **Still failing, pre-existing defect D8 (2 cases):** "SIMPLE234 enlarged purchase review" at 320 × 800.

## account-ownership.spec.ts (before: 33 failed; after: 50 of 58, plus 2 deliberate width skips; the other 6 are real defects)
- **"Add a PLAYORA account":** below 768, J2 doesn't offer it, and the test asserts it hidden there. Its 44 px height is checked from 768.
- **`.context-back` (the record's own back link):**
  - **Why:** gone. The editor returns through the admin breadcrumb's parent link, which carries the list's query (`recordListSearch`, 04 §14.2).
  - **Change:** the new `backToList` helper uses that link. The filter-persistence assertions are unchanged, and they pass, so the filters survive the round trip.
- **Editor tests at 390 and 320:**
  - **Why:** R-088 / H1 lock the editor there (note card and record header only).
  - **Change:** the new `phoneEditorLocked` helper asserts the note, the record h1 and hidden section tabs, plus the specific hidden content (ownership panel, "Listing media", "Use seller's summary for review") and no overflow. The editing parts run from 768/820.
- **Editing journeys with no explicit width:**
  - **Why:** the mobile project ran them at the Pixel 7 width, where editing doesn't exist.
  - **Change:** the new `editingViewport` helper widens to 768 (touch emulation kept), the narrowest editing width. "A seller summary with no total" moves from 390 to 768 for the same reason.
- **Still failing, real defects:**
  - D7 (1 case): the inventory at 1440 overflows on a long primary cell.
  - D2 (5 cases): "Listing media" and "Account card summary" are `<h3>` under the record h1.
- **Skips:** 2 are the spec's existing `test.skip(project !== "desktop", "desktop widths")` on the media test. That's a width binding, not a hidden failure.

## selling-flow.spec.ts (before: 25 failed; after: 25 passed, 11 deliberate width skips; the other 20 are real defects)
- **Why:** R-081 made `/sell/new` a full page with a three-step stepper, not a dialog. Reopening a saved sale still uses the dialog, so only the five `/sell/new` tests changed:
  - "new listing and new submission return";
  - "sell dialog requires a profile picture";
  - "sell start, step 1 layout";
  - "sell dialog uncertain creation";
  - "sell dialog at 200% text".
- **Change:**
  - **Form and labels:** the form is found as the page region "Sell your Mobile Legends account". Labels are matched as "Account title (required)" and "Region (required)". `.form-dialog-foot` is now `.form-page-foot`.
  - **"Close form":** it doesn't exist on the page, and the tests assert it absent.
    - The draft's return is checked by opening the sale's record (`/sell/<id>?section=details`, which shows "Continue selling").
    - The unsaved-edit and uncertain-submission prompts became the page's `beforeunload` protection: closing with `runBeforeUnload` must raise a `beforeunload` prompt.
  - **Profile step geometry:** dialog head and foot sizes and Close on the title row don't apply. The test keeps Back and "Review submission" as 44 px targets on one row, the action wider at 320, and the "Draft saved" placement.
  - **200% text:** the page footer follows the form, so its buttons are scrolled to before the in-viewport check.
- **Still failing, real defects:**
  - D2 (18 cases): `<h3>` section headings under the page or record h1, in the seller workspace, the admin seller media, and the `/sell/new` page, which has no h2 between its h1 and the step h3.
  - D9 (2 cases): the step-1 primary action is 10 px off the fields' left edge.
- **Skips:** the 11 are the spec's existing `test.skip(project !== "desktop", …)` width bindings.

## media202-review.spec.ts and its fixture (before: 37 failed; after: 148 passed, 0 failed; the 148 skips are the spec's own width-to-project bindings)
- **"sell dialog … slots" (16 cases, now 20 of 20 with the desktop widths):**
  - **Why:** the readiness review put these down to load timing; they fail with "Timed out: dialog seasons preview". The real cause is the redesign's slot order: required uploads first (Profile, then the video), optional screenshots last (seasons, other). The fixture script addressed slots by position.
  - **Fixture (test support only):** `dialogSlot()` in `tests/fixtures/media202/fixture.tsx` now finds each slot by its title. The scripted states and every assertion are unchanged.
- **Account detail without screenshots ("detail-none"):** R-070 replaced "No screenshots provided" with the listing's typographic card (`.account-type-card`, decorative, `aria-hidden`). The test asserts the card and that the old text and "View full screen" are absent.
- **Failing screenshots ("detail-failures", viewer, R2-04):**
  - **Why:** R-070 (round 7) removes a screenshot that fails from the gallery entirely: no frame, label, thumbnail or viewer item. That supersedes R2-04's "failed thumbnail shows a neutral glyph".
  - **Change:**
    - The caption is "Reviewed screenshot 1 of 2" (the loaded picture and the video), with 2 strip buttons.
    - The viewer reads "Video, 2 of 2", offers exactly "Picture 1" and the video (no "Picture 2"), and shows no failed thumbnail.
    - The video-failure and Try-again checks are unchanged.
- **Slots:** Profile and the skins video are both required, so the test now asserts two visible "Required" tags.
- **R2-02 footer:** "Back" at 320 is asserted at the 44 px target size (DESIGN §9). The older 96 px floor isn't in the redesigned button system. The one-line label, left edge and shared row are unchanged.
- **MEDIA203 validation:**
  - **Why:** R-081 / R-011 replaced the "Fields to check" list. Four or more failures add one count line, `role="alert"` ("5 fields need an answer"); fewer show only the field notes.
  - **Change:**
    - With 5 failures the test asserts the count line, and that each of the five fields is marked invalid on the field itself.
    - After fixes leave 3, 2 or 1 failures, it asserts no count line.
    - The hidden dependent field leaves no "Phone model" text anywhere.
    - Focus order, notes, rings and overflow checks are unchanged.

## immersive-card-text-resize.spec.ts (before: 40 failed; after: 64 of 64)
- **Why:** P-2. Tiles are plates, never pictures. The test's "images present / failed" premise (card art loads, or shows "Artwork unavailable") no longer applies.
- **Change:** only the image checks changed.
  - **Per tile:** one plate, no picture other than rank emblems and region flags, and no "Artwork unavailable".
  - **Emblems:** 2 per package and 1 per account. With images aborted, each emblem keeps the neutral icon (RANK198, as before).
  - **News and accounts:** this fixture gives them only shared key art, so they're text-led (R-073) and typographic (R-070).
  - **Staff preview:** the "account card preview" (`preview` + `previewImage`) deliberately shows the uploaded picture, so it keeps the original picture checks (loads, or shows the fallback when aborted).
  - **Unchanged:** the 100%/200% text-resize containment, the clamps, the fixed card dimensions, overflow and focus checks.

## immersive-cards.spec.ts and its fixture (before: 72 failed; after: 74 of 74)
- **Fixture (test support):** `tests/fixtures/immersive-cards/fixture.tsx` now imports `app/ui/site-chrome.css`. Every root renders the site chrome, which carries the base `.icon` size. Without it the service-row icons rendered at 300 px and pushed the rows to 430 px wide at 390, which the real build 31 doesn't do (358 px).
- **Hub and sections loop (40 cases):**
  - **Service rows:** the hub's service cards are now `.service-row` (R-034).
  - **Game bar:** every game page, the hub included, has it (R-038). The old test asserted none on the hub.
  - **Edges:** each is measured on the band's content box (`.game-local-content > :first-child`), because P-6 bands are full bleed.
  - **FAQ:** F-05 (round 23) shows it where the catalog has entries for that page's service (see the live-estimate note), so it's on the hub and boosting and asserted absent elsewhere.
  - **Package tiles:** each is one whole-card link to its package (§6.7). It used to be a "View package" link inside.
  - **Kept:** containment, overflow, axe, the no-rule parting, and the at-least-32 px gap before the FAQ.
- **Tile shape (short copy, regular accounts):** the 25 rem minimum and the square shape went with the immersive card. P-2 tiles are a 4:3 plate with the copy below, at every grid width, and the test asserts that, with copy containment and no overflow.
- **Staff account preview:**
  - It keeps its 16:10 picture with the copy below and the 23 rem cap. The old 25 rem minimum is gone.
  - Without a screenshot, its frame shows the typographic account card (R-070), not "No account screenshot".
- **Keyboard navigation:** back on the shop list, the page's h1 is "Mobile Legends shop", not the hub header.
- **Paused service:** a row containing `.service-row-paused` that reads "Ordering temporarily unavailable" and has no link. Track fitting is measured on the rows.
- **Hub header (P-5, R-039):**
  - The 21:9 banner is checked.
  - From 1024 the text takes columns 1–5 and the banner sits after it on the same row, wider. Below 1024 the banner is full width with the text under it.
  - The header keeps the content's edges.
- **Missing account artwork at 200% text:** the account without screenshots shows its rank plate, and the long copy stays below the plate inside the card. Text fits and there's no overflow.

# Persisted specs (server only)

These need the persisted backend, so they can't run here in full. Each edit was made from the server's error text. Where a spec only needs a game slug, I ran it locally against my private mock API copy on 8151. That copy has the server's own synthetic game (`catalog_test.go` `catalogConfig`: one required "Mode" select, a "pack/basic" package and one FAQ), plus a paused copy. Everything here needs a server rerun.

## account.spec.ts (server: 1 failed each project)
- **Failure:** the "No active orders" heading wasn't found.
- **Why:** the copy review (132cd3c1) renamed the empty overview "Start with a game", with each live game's service links (`overview.tsx`, also unit-tested in `overview.test.tsx`).
- **Change:** the test now asserts the exact "Start with a game" heading. Not run locally (it needs sign-in).

## Admin overview heading (catalog-admin.spec.ts, identity.spec.ts ×3, operations-journey.ts)
- **Failure:** the heading "Operations overview" wasn't found.
- **Why:** the admin overview's h1 is "Overview", and "Operations overview" is now the name of its region (`operations/overview.tsx`; the same retarget as wallet222).
- **Change:** each place asserts the level-1 heading "Overview" and the region "Operations overview".
- **operations-journey:** "Background tasks needing attention" became the counted alert heading `N background task(s) need(s) attention` (R-083). It's matched as exactly that sentence, with either number form.

## reports-journey.ts (operations.spec.ts "audited operational report")
- **Failure:** the label "From date (UTC, inclusive)" wasn't found.
- **Why:** the report filters are now labeled From, Until and Search. The UTC inclusion rule and the search scope moved to one help line, and the button is "Apply" (`reports/pages.tsx`).
- **Change:** the test asserts the help line's exact text, fills From, Until and Search by their exact labels, and presses Apply. The preview heading, export and privacy checks are unchanged.

## identity.spec.ts "email signup …": the Refresh sessions button
- **Why:** R-013 removed "Refresh sessions". The list re-reads on return and after actions (`identity.tsx` SessionList).
- **Change:** the test asserts the "This device" heading once the list loads, and that no "Refresh sessions" button exists.
- **Not explained by the error text:** on the server, identity.spec's sign-in helper never found the email field on `/account` (4 tests), while account.spec's identical sign-in got through. The CSP test (`:369`) also failed simply loading `/account`. This looks environmental, not a design change, because the label "Email address" is unchanged. It needs the server's `error-context.md`.

## catalog-refinement.spec.ts (now passes locally, desktop and mobile, on the synthetic game)
- **Why:** D8 moves `?path=custom` and `?path=packages` to `/games/{slug}/boosting/custom` (single service) and `/games/{slug}/boosting` (301; `routes/game.tsx`). The "Boosting type" tabs, the `.game-stage` art and compact header, and the intent-carrying "← All games" link went with the old stage.
- **Change:**
  - The URL is now the D8 path, kept across reload. The game bar's "Boosting" link carries `aria-current="page"` (R-038, replacing the tab's `aria-current`), and the hub header is absent off the hub (P-5).
  - On the custom path there's still no "Fixed packages" heading.
  - Back returns to `/games?path=…`, and Forward restores the D8 path.
  - The estimate's in-flight state is now "Updating…" inside the "Price estimate" region (R-045, same-height row).
- **Retired:** "← All games" keeping the intent, because the intent lives in the path now. The packages page no longer hides custom boosting, because the boosting list holds both.

## game-artwork.spec.ts (MLBB and the column test pass locally against real slugs; the other games need the server's data)
- **Why:** P-5 / R-039 removed the hub's stage: the catalog hero art, the drifting backdrop and its `data-motion` modes, "← All games", and the 400 px service cards.
- **Per-game test:**
  - The hub header's h1 is the game's name, and the catalog's own hero image is not rendered.
  - No `.game-backdrop`, and no looping or long (over 5 s) animation in the header under either motion setting (D3). A short load fade doesn't count.
  - No motion-preference control, and axe passes.
  - With every picture aborted: the h1 stays, no broken image shows, "Choose a service" and the game bar stay, and there's no sideways scroll.
- **Column test:**
  - It checks the service rows (R-034) instead of the cards, at the same 8 widths.
  - Two columns from 768 (`service-rows.css`). Below that the rows stack inside the grid.
  - The height floor is the row's 88 px.
- **Server data note:** the persisted discovery games have synthetic slugs, so they get no owner-approved banner and show the name alone. That is the P-5 rule.

## game-configuration.spec.ts (now passes locally for the five active games on the synthetic game; "wildrift" is defect D11)
- **Why:**
  - R-061: an early Continue names each missing Goal answer, and a required choice reads "Choose an option." (reviewed in rounds 4, 18 and 20).
  - R-062: Goal, then Details (`?step=details`), then Review (`?step=review`, opened by "Review order").
- **Change:**
  - The inline note and the error-summary link now read "Choose an option." / "Mode: Choose an option.". Focus and `aria-invalid` are unchanged.
  - After Mode, Continue lands on `step=details`. "Review order" then opens `step=review` with "Sign in to continue".
  - The h1 identity, the summary's "Solo" and "Edit choices" restoring Solo are unchanged.
- **Still failing, real defect D11:** on the paused game, Continue isn't disabled and does nothing.

## game-shell.spec.ts (passes locally up to D12)
- **Service rows:** the hub's Boosting card is a `.service-row` (R-034).
- **Section h1s:** L4 / R-038 give each section page its own h1, "{game} boosting" and "{game} reviews", so those are asserted after Back and after reload.
- **Persistence check:**
  - **Why:** d9a067d9 replaced the removed "← Back to choose a service" click with `page.goto`. A full page load can never keep the marked element, so the check couldn't pass.
  - **Change:** the mark now goes on the game bar, the shell's persistent part (R-038, `game-shell.tsx`). The moves are client-side through the bar's game link, then Reviews, and the mark must survive.
- **Still failing, real defect D12:** the legacy 404 page has no `<title>`.

# Test changes made with the D1–D9 fixes

- **wallet222.spec.ts, "Finance task navigation … 390":** after D6 the test reached its phone-menu check, which expected a `dialog`. Below 768 the staff menu is a sheet (DESIGN §6.4, `admin/shell.tsx`): Menu is `aria-expanded`, the rest of the page inert, and Escape closes it and returns focus. The test now asserts those: expanded, the "Staff navigation" sheet visible, Escape hides it, collapsed, Menu focused.
- **news-editor-validation.spec.ts, supplier-routing.spec.ts:** new D3 regression at 390 and 1024. After a client-side move into the record there is one h1, it is the record title, and it has route focus. The two fixtures now wrap the page in `PageTitleProvider` with the root `RouteFocus`, as the app does, and gain a list route to navigate from.
- **supplier-price-sync.spec.ts:** new D7 regression at 1280 and 1440. The long product name wraps in its cell, there's no page or table overflow, and the header is sticky at `--header-h` with no scroll container trapping it.
- **readability.spec.ts, "SIMPLE234 enlarged purchase review":** strengthened for D8 below 768. The footer is sticky, the header isn't, and the body has at least half the viewport.
- **app/wallet/page.test.tsx:** new D5 regression. `mount` gained an optional navigation-state argument.
- **app/submissions/workspace.test.tsx:** "puts Seller media at the top" reads the section headings at level 2 (D2) and also asserts that Seller media is present.

## home.spec.ts (server: 20 failed each project; now 40 of 40 locally on build 33's private copy with real slugs, needs a server rerun)
The homepage and hub were redesigned (P-1, P-4, P-5, R-034, R-035, R-038, D9, 04 §2.6), so most of this spec tested retired features. Each test keeps its subject and its kind of assertion.
- **Reflow at seven viewports:**
  - The h1 sits inside `.home-hero`, and there's no sideways scroll.
  - The retired `.ascend-hero`, `.world-showcase` and `#rank-journey` are asserted absent.
  - The hero and the service-rows section are captured.
  - The hero has the D4 links now, so the old "no links in the hero" check is retired.
- **Introductions → service rows:**
  - The five-tab "Explore PLAYORA services" explorer and the "Choose your game" picker are gone.
  - The test now checks one whole-row link per active service of the lead game, in order, each with its `serviceHref`. The lead game's services are read from the catalog (`activeServices`).
  - The D9 "coming later" line may only link to "See all games".
  - The first row navigates and its h1 takes focus.
  - The 200%-text reflow check is kept.
- **Game discovery:**
  - Owner decision 2 puts the service rows before the featured offers, which reverses the STATS234 order check.
  - The game bar keeps its mark across client moves (R-038), the boosting and accounts pages focus their own h1, and returning goes through the bar's game link ("← Back to choose a service" is gone).
  - The account search, reload and back checks are unchanged, and axe passes.
  - The accounts leg runs when the hub offers Accounts.
- **Framing ×6:** the hub header (banner, thumbnail or name, P-5) replaces the stage art. At 1280, 768 and 320: the header and h1 are visible and there's no overflow. axe passes.
- **Motion and FAQ:** `data-motion` lives on `html` (DESIGN §10.2 rule 4). It's absent once hydrated and the device doesn't reduce motion, and it's "reduce" when the device does, live and after reload. The no-control, no-statistics-disclosure, FAQ keyboard and axe checks are unchanged.
- **No-JS and failed artwork:**
  - The origin now comes from the project's baseURL (it was hard-coded to 4173).
  - The hero's service links are native anchors.
  - With every picture aborted, the h1 and Questions are readable and a hero link navigates.
  - The old service-scene and "Choose your game" steps are retired.
- **Transfer and CLS budgets:** `.home-title` replaces `.hero-content`. The picture count is the P-4 portal plate: 1 when it shows (from 1024), else 0. The scroll sampling runs over the service rows. The CLS, 1 MiB, remote, CSP and full-scroll completeness checks are unchanged.
- **Reviews:** 04 §2.6 replaced the carousel.
  - While reviews fail there's no section and no "temporarily unavailable" text.
  - With 8 published, exactly 3 cards show with no carousel buttons, the refunded one has no "Verified buyer", and "All reviews" links to the game's reviews.
  - The unreadable-figures checks are kept, and axe passes.
- **Footer:** the horizon picture went with the R21 footer. With every picture failing at 320, the phone footer's "Help" disclosure opens by keyboard and "How PLAYORA works" navigates.

## Batch 10 (server-only specs, from the build-32 server log; each needs a server rerun)
- **account.spec.ts:** the bell link is now found in the header (`banner`). The rail also has a "Notifications" link, so `/^Notifications/` matched two elements.
- **hosted-checkout.ts (payments.spec):** the paid line now names its source, "Paid USD 12.34 from your wallet" (`checkout.tsx`). The check is still an exact pattern.
- **stats-recovery.spec.ts:** the homepage's hero figures line is retired (R-034), so the homepage case now reads the Boosting service row's "At least N options" (from `service_floors.boost`), like the game case. 4/4 locally.
- **scene-switching.spec.ts:**
  - "Delayed artwork" now holds every hub picture (the stage art is gone, P-5). Navigation must still complete, the game bar keeps its mark (R-038), and returning focuses the hub h1 (DESIGN §7.4).
  - The "discovery failures" test moved to a component test, `app/catalog/featured-offers.test.tsx` ("shows nothing for a failed or mismatched read and recovers on the next one"). The hub and service pages now get their offers with the page (BT-06), so a browser can't fail that read on its own. The component test covers each case: a failed read and a mismatched release show nothing (§1.3 principle 7) and keep the page's own content and the FAQ; one boost offer shows no highlights (F-09); two do.
  - 2/2 e2e and 9/9 unit locally.
- **shop-promotion.spec.ts:** admin shop filters are the shared ListFilters (LISTS232). The "Filters" button opens the "Filter products" dialog, where the test sets "Purchase availability" and presses Apply filters. The empty-state and return checks are unchanged.
- **motion-recording.spec.ts:** the homepage scroll reveals ("explorer-enter") and the hub's drifting backdrop are retired (R-033, D3, P-5). It still records video of the homepage scroll and a hub. It now asserts no looping or over-5 s animation, with and without reduced motion, and `html[data-motion="reduce"]` when reduced. 2/2 locally.
- **orders.spec.ts:** fails on a real product defect, D15, not a test problem.

## Batch 11 (server-only specs, from the build-32 snapshots; each needs a server rerun)
- **catalog-admin.spec.ts:** the card and starter rows are found in the "Game catalogs" table by their slug cell. A `catalogModule` helper opens the "Catalog & shop" sidebar group first (R-082: groups other than the current one start collapsed).
- **identity.spec.ts:**
  - The administrator and owner open the "Work" sidebar group before clicking Orders (R-082), on both projects.
  - The owner's Boosters and Customers checks no longer look for "Active". R-004 removed the default state, so an active account shows nothing. The check is now: the target's row is present and shows neither "Suspended" nor "Profile erased".
  - Below 1024 a directory is a card list labelled like the table (R-089), so the staff click and the row checks accept either form (`directory()` helper: region or list, row or list item).
  - The owner's "Manage access" on a customer still uses the desktop row menu. On phones it waits on the ruling for D17.
- **shop.spec.ts:**
  - "← Shop products" is now the breadcrumb's "Shop products" link (both uses). The leave-guard and return-context checks are unchanged.
  - On the mobile project, R-088 (round 10, H1): at phone width the test asserts there is no visible create entry and `?new=1` shows no panel. Authoring then continues at 768 × 1024, so the full flow still runs on the mobile project.
- **fulfillment.spec.ts:** the same R-088 handling on the admin page. At phone width the assignment form is hidden; the assignment runs at 768.
  - The desktop run timed out in the booster or buyer context, which the snapshot doesn't capture. Needs the server trace.
- **submissions.spec.ts:** both projects timed out in the seller context, which the snapshot doesn't capture. Needs the server trace.
- **shop-purchase.spec.ts:** fails on D16 (my D8 regression), not a test problem.
- **Heading order (D2, new misses):** `operations/jobs.tsx` task detail is now `h2.section-heading`, `operations/attempts.tsx` attempt headings `h3.subsection-heading` (were h4), and `site/editor.tsx` "Review saved revision" and "Published history" are `h2.section-heading`. The existing persisted axe checks on those pages are the ones that found them. Unit tests for app/operations and app/site: 32/32.

## Batch 10 follow-up (server results on build 33: 5 passed, 3 failed per project)
- **payments.spec.ts:**
  - The order's Help link is now scoped to the "Order sections" navigation. The header's Help link (/contact) also matched, so the locator hit strict mode. The record shell labels that navigation `${title} sections` on every width.
  - On mobile the policy editor is phone-locked (R-088): the test asserts "Editing needs a larger screen." and a hidden "Payment wording" at phone width, then edits at 768 × 1024.
- **shop-promotion.spec.ts:**
  - "← Shop products" is now the breadcrumb's "Shop products" link (R-092). The availability/q/game return-context checks are unchanged.
  - On mobile, at 393 the product editor shows the phone-lock note and no "Featured offers" link (R-088). Editing continues at 768. Its phone captures still run at 393 and 320, then return to 768, as the desktop captures already end at 768.
- **shop-purchase.spec.ts:** D16 (see defects.md, Round 30).

## Discount badge (design-pro round 30, coordinator request)
- DESIGN §6.6: the discount badge is the shared Badge `discount` kind, `--money` text on `--surface-3` with `--radius-xs`, never a champagne fill.
- Every discount tag drew the legacy filled champagne pill (`price.css`: `--offer-fill: var(--money)`). They now carry `badge` plus `data-kind="discount"` from `ui/primitives/badge.css`, which wins over the legacy layer:
  - `ui/price.tsx`: the `Price` badge, the `PriceLines` total badge and `OfferTag`. These cover the accounts list "40% off", storefront cards, package tiles, shop prices, the admin discount list and the discount records.
  - `ui/price-range.tsx`: the range badge.
  - `orders/list.tsx`: the order row badge.
- `price.test.tsx` now finds the breakdown's discount line as `.ui-price-lines > [data-kind="discount"]`, because the total's badge also carries `data-kind="discount"`. It also asserts the badge class and kind. 400/400 in app/ui and app/orders.
- **Not a badge, left alone and reported:** the seller-discount percentage chip's pressed state (`submissions/seller-discount.css`) is also a champagne fill. It's a selection control, which Direction C would make jade.

## Build 34 (coordinator rulings, 27 November)
- **D16 (approved):** in `orders/purchase-review-dialog.css`, the phone pay footer is static below 600 px tall (`@media not (min-height: 600px)` inside the phone block) and stays sticky from 600.
  - Regressions: shop-purchase's `integratedCapture` (server), plus a 320 × 450 run of readability "SIMPLE234 enlarged purchase review". Below 600 tall it asserts a static footer, and at every size it hit-tests that nothing covers the focused consent checkbox. 6/6 locally; with the rule removed, both 320 × 450 cases fail.
- **D17 (option 1):** `wallet/person.tsx` adds "Manage access" to the header line ("Customer wallet · email · Manage access"), only with the `admin` capability (which both directories require). It links to `/admin/customers` or `/admin/team/boosters` with `?search=<email>&access=<id>`. The email search puts the person on the first page; the access record only opens for a person on the current page. Cards still open the wallet (G6).
  - Unit tests (`wallet/review-dialogs.test.tsx`): the customer and booster link targets, and no link without the permission.
  - `identity.spec.ts`: on the mobile project the owner's access steps run at 768 × 1024 and go card → wallet → Manage access → access record. Desktop keeps the row menu. The phone size is restored afterwards.
- **Five axe hits (threejs round 29):**
  - `/account/wallet`: `SpendingCreditSummary` takes `level`. The customer wallet passes 2, because R-015 removed the panel h2, which made this a redesign regression. It renders `h2.section-heading`, so it looks the same; elsewhere it stays h3 under an h2.
  - `/reviews/{id}` and `/admin/reviews/{id}`: "PLAYORA response" and "Publication decision" are `h2.section-heading`. Without a response, the decision heading also followed the h1 directly. This markup is unchanged since HEAD.
  - `/sell/{id}`: the request card is a plain `div` (the D13 approach). A sale can list several requests, all named "Request awaiting review". Unchanged since HEAD.
  - `/admin/finance/wallet-activity`: the credit-sources group in each entry is a plain `div`, not a named section. Unchanged since HEAD.
  - Axe cases:
    - `wallet222.spec.ts` `capture()` now also runs `heading-order` and `landmark-unique`; its WCAG-tag run doesn't include these best-practice rules. It gains a capture of the wallet itself after the receipt closes, and two admin activity entries with credit sources. With the two wallet fixes reverted, 8 cases fail; with them, 56/56 pass.
    - The fixture's `later-refund` scene now has the "Order delivery" h2 that the real page and the other scenes have. The new rule had flagged its missing parent heading.
    - The reviews are covered by the persisted review journey's full axe checks (`review-journey.ts`, run by `fulfillment.spec`), which build 32 never reached.
    - The sell card: a unit assertion that it is not a region. The fixture has only one pending request, which can't trip the rule.
  - Retargeted: `seller-discount.test.tsx` and `discount-customer.spec.ts` find "Request awaiting review" by its heading. `phone-lock.test.ts` expects `h2.section-heading` for "Publication decision", still with `data-edit-entry`.
- **Seller discount chip:** the pressed state is jade, with a `--action` border on `--surface-3` and `--text` (§3.5: a selection; a percentage is not money). It was a champagne fill.
- **Build-32 traces:**
  - fulfillment desktop stalled on the pay-acceptance checkbox. The label date uses the shared format ("27 Nov", year only when not this year), and the test expected "Nov 27, 2026". The pattern now matches the current format, with an optional year.
  - fulfillment mobile was the R-088 assign (batch 11).
  - submissions, both projects: the stepped sell form is a page at `/sell/new` (MEDIA202 UX §2), a named region like selling-flow.spec, not a dialog. The trace's last frame shows the form rendered as "Sell your Intake desktop account". The locator is now a region.

## Round 31 for build 35: every record section (design-pro P3), held for build 35
- **Reported:** `reviews/pages.tsx` "Review revision history" (`?section=history`) and "Accepted publication policy" (`?section=policy`) were h3 straight under the record h1. Both are now `h2.section-heading`, with the same look.
- **Sweep:** every record page with section tabs, on the private build against 8150. A script opens up to six records from each list and runs axe `heading-order` and `landmark-unique` on every section tab: customer orders, sales and reviews; admin orders, submissions, reviews, shop products, news and accounts; booster orders. 272 section views, plus the site editor's three tabs (`/admin/content?section=…`).
  - It found two more:
    - **Shop editor `?section=routing`:** "Supplier offers" was an h3 under the h1 (`suppliers/routing-workspace.tsx`). It is now `h2.section-heading`. Its two h4 subheads ("2. Review the supplier offer", "Saved imported reference") became `h3.subsection-heading`, so they don't skip a level under the new h2. `routing-workspace.css` follows the new tags (margin on `h2, h3, h4`; 1rem on `h4, .subsection-heading`), so nothing moves.
    - **News editor `?section=preview`:** an article whose first heading block is a subheading (level 3) rendered it as h4 after h2, which skips a level. The same happens on the public page (h3 after h1). In `news/content.tsx` a subheading with no section heading before it now takes the section level and keeps the subheading look: preview `h3.subsection-heading`; published `h2.section-heading.news-subheading`, sized like h3 in `news-public.css`. Subheadings after a section heading are unchanged.
  - After the fixes, the full sweep shows 0 failures (below).
- **Looping case:** `tests/e2e/section-axe.ts` has `everySectionAxe(page)`. It waits for the record's section tabs, visits each, checks the tab is current, runs the two rules, and returns to the start. It's called from:
  - fixture specs (run locally, 8/8):
    - supplier-shop (shop editor; with the old "Supplier offers" h3 it fails on `?section=routing`);
    - account-ownership (PLAYORA listing);
    - selling-flow (seller sale and staff submission);
    - news-editor-validation (news editor);
  - persisted (server): the review journey (admin and buyer review records); fulfillment (booster, admin and customer order records at the end). Fulfillment's timeout goes from 240 s to 300 s for the extra ~20 axe runs.
- **Unit:** `news/content.test.tsx` covers a leading subheading in preview and published, plus a nested one. `phone-lock.test.ts` is unchanged here.

## Round 31 additions (ui-ux-pro-max, impeccable), also held for build 35
1. **Wallet heading look (my regression in build 34).** On `/account/wallet` the spending-credit heading is `h2.section-heading` inside `.account-panel`. `.workspace-experience .account-panel h2` (0,2,1) out-ranked `.wallet-credit-summary :is(h2, h3)` (0,1,1), which gave 20 px and 0/12 px margins instead of 18.4 px and 8/8.
   - Fix: in `account/account.css` that panel rule is now `h2:where(:not(.section-heading))`. A D2 heading keeps its h3 look; real panel h2s are unchanged and the specificity is the same.
   - Method: every D2 heading is compared with a clone of its old tag (h3 or h4, without the D2 class) inserted in the same place; any difference in size, weight, line height, letter spacing, stretch or margins is reported.
   - Before the fix this flagged only the wallet heading (18.4→20 px, margins 8/8→0/12, line height and letter spacing). The review records, sell, shop editor, jobs, site editor and news preview all matched.
   - After: see the sweep result.
2. **Duplicate restore notices.** Not a double restore. The custom configurator page (`catalog/public.tsx`) had its own "Check your restored choices…" notice, frozen in state since the R-044 step work. The form (`DynamicForm`) shows "We restored your last choices…" with Start over (04 §5.2).
   - Both have been in `HEAD`. Before D15 a sign-in never returned here, and HEAD's page notice cleared with the `?step` param.
   - The page notice also claimed a restore when nothing was saved, for example on a reload of `?step=details`.
   - Removed the page notice. The form's notice is the one restore notice.
   - Tests: the two reload tests (`boost-journey.test.tsx`, `review-address.test.tsx`) now assert no "restored" claim when nothing was saved. A new `review-address` case seeds a draft and expects exactly one notice, with the choice restored.
3. **Sign-in return from order sections.** Customer order sections are paths (03 §3.1, route `orders/:id/:section?`, already in HEAD). `portalReturn` allowed only `/orders/{id}` and the older `?section=` form, so `/orders/{id}/help` fell back to `/account`.
   - This was already so in HEAD (and so in build 31). It isn't intended, because the same sections are allowed as `?section=`, and the shop outcome links to `/orders/{id}/help`.
   - Added `orders/{id}(/(messages|progress|delivery|payment|help))?`, the exact customer list from the `?section=` rule. Overview stays the bare path.
   - `portal.test.ts` accepts all five plus the bare order. It rejects: `//evil…`, `https://evil…`, `../../admin`, `/help/extra`, `/overview`, an unknown section, backslash and `%2F` forms, and the same path on the admin and booster portals.
4. **`/admin/jobs?task=` footer shift.** The first paint has the table skeleton and no task panel, with the footer visible at y 685 (1440) or 610 (1024). When the list arrives (about 60 ms) the 484 px task panel renders and pushes the footer below the fold: CLS 0.026 at 1440 and 0.044 at 1024. The plain list doesn't shift, because the table skeleton reserves its rows.
   - Fix: while a `?task=` is selected and the list is loading, `jobs.tsx` renders the panel's section with a `Skeleton`. `.task-pending { min-block-size: 30rem }` in `ui/secondary.css`, not inline, because of the CSP.
5. **`/admin/finance/wallet-activity` repeated title (design-taste, R-015).** The panel's "Wallet activity" h2 repeated the page h1, and its section has no name, so no landmark needed it.
   - Removed the h2 in `wallet/staff-history.tsx`.
   - The entries would then have been h3 straight under the h1, so `WalletEntryReceipt` takes `level`. The staff list passes 2: entry titles are `h2.section-heading` and credit sources `h3.subsection-heading`, the D2 look. The receipt dialog keeps 3.
   - `wallet.css`: `.wallet-entry :is(h3:where(:not(.subsection-heading)), .section-heading)` keeps the 0.25 rem title margin on both levels without touching the sources.
   - Private build: the headings are h1, then h2 per entry, then h3 sources. The look probe shows 0 differences against the old h3/h4, and axe heading-order and landmark-unique are clean.
   - `wallet222` fixture: the finance route now has the h1 the real route's Identity frame gives it (`financeTitle(view)`). The spec asserts "Wallet activity" appears exactly once. 56/56.
6. **New customer header (threejs).** `identity.spec` "email signup…" now goes to `/` after sign-up. It asserts the header's wallet chip (`/^Wallet, cash USD …/`) and "Account menu" are visible, and that there's no "Sign in" link. Then it returns to `/account`. Needs a server rerun; if it fails there, it's a defect to report first.
   - Mock evidence: with the review shortcut (`as=new`) the header is right. After a real UI sign-up with a fresh email, the mock returns session 200 but 401 `sign_in_required` from `/wallet/balance` and `/me/overview`, and the header shows "Sign in". The mock only knows its seeded people, so that looks like a fixture limit; the server run decides.

## Build 34 server run triage (desktop 12, mobile 15 failures)
**Already fixed in build-35 source:** orders:42 (D15: the sign-in return to `custom?step=review`).

**Outdated tests, fixed for build 35:**
- **catalog-admin:57**
  - Desktop: the "Shop availability" select now sits inside the "Service descriptions and availability" disclosure, so it's checked after the disclosure opens.
  - Mobile: R-088. At phone width it asserts "Editing needs a larger screen." and no "New coupon", then builds the catalog at 768. `catalogModule` opens "Menu" only below 768. The mobile capture loop runs at 768 instead of 320.
- **fulfillment:17:** progress reads "Reported progress: 80%" with a bar, and the save says "Progress saved: 80%. …" (work-summary.tsx, actions.tsx). The old wording was "80% reported complete".
- **identity:111 (administrator, both projects):** the staff access record is a modal and the test never closed it, so the sidebar (desktop) and Menu (mobile) couldn't be clicked. It now closes it.
- **identity:111 (owner, mobile):** below 768 "Find a module" is a toggle button that shows the search row; the test opens it first.
- **news:34:**
  - Desktop: "Back to articles" is the breadcrumb's "News", which keeps `q`, game and state.
  - Mobile: R-088 at the editor, then 768. Mobile captures return to 768.
- **payments:7 (both):** after "Send", the report dialog closes itself (cases.tsx: open only while no case is active). `isVisible()` caught it mid-fade, and the Close click then waited on a gone button until the 300 s timeout. The test now asserts the dialog closes.
- **shop-promotion:24 (both):** the URL was read right after the breadcrumb click, before the client navigation finished. It now waits for `/admin/shop?` first. The snapshot's links carry `q`, game and `availability=available`.
- **shop:12 (both):** the leave guard is one of two alerts; the other is the shell's empty live alert region. It's now matched by its text.
- **submissions:45 (both):** R-081 has no error-summary link for a field with its own message (a count only from four failures). The test asserts there's no link and no count; focus, `aria-invalid` and the description are still checked. Added to retired.md.
- **admin-policy:86:**
  - Desktop: support hours are published on Contact (04 §11), not the homepage, so the test checks "Support hours: Synthetic test support · UTC" on `/contact`, after axe on `/`.
  - Mobile: R-088 at the content editor, then 768. The capture loop runs at 768. The customer context keeps the project's viewport instead of copying the staff page's.
- **shop-purchase:97 (both):** customer order sections are paths (03 §3.1), so the test expects `/orders/{id}/payment`, and the order ID is the third segment, not the last.
  - The same path change is applied where these specs weren't reached yet: orders.spec (twice), order-workspace-journey (payment and messages URLs, the ID, and the recovery sign-in link's `returnTo` to `/orders/{id}`), and resale-journey (URL and ID).
- **media-playback:205 (mobile):** R-088 at the news editor, then 768.

**Environment candidates (need a clean rerun):**
- **support:17 (both):** before any sign-in, `GET /api/v1/auth/portals/admin/session` returned 502, so the admin login showed "Connection unavailable" and the test never got a form.
- **home:393 (mobile):** this isn't a CLS or transfer regression. CLS was 0 and transfer 320,781 bytes at 412 × 839, and every budget assertion passed. The completeness check failed only because the homepage's one discovery read (`/catalog/games/discovery-dota-desktop-…/discovery`, the lead game from the shared test database) returned 429 during the parallel run.

**Real defects:** none found.

## Round 32 and the build-35 server run (desktop 13, mobile 13 failures), for build 36
**Look fix (impeccable P3):**
- **Problem:** on the customer order record, "PLAYORA response" (`h2.section-heading`) was 20 px. `.customer-order-workspace .catalog-section h2` (1.25rem) caught it, while the old h3 had taken 1rem from the h3 rule beside it.
- **Fix in `orders/order-workspace.css`:** the h2 rule is `h2:where(:not(.section-heading))`, and the h3 rule is `:is(h3, .section-heading)`.
- **Why the probe missed it:** it compares only headings the mock renders, and the mock's order records show no review response unless the order's review has one. The sweep now also visits `/orders/{id}/progress` and `/delivery` for the two mock reviews with a PLAYORA response, and prints every heading it measured.
  - On build 35 it reproduced 16 → 20 px on both records. After the fix: 305 headings, 0 differences; axe clean on 309 views.
- **Static review of the ~20 D2 headings the mock never renders:** I read every ancestor-scoped `h2` rule that sets size, margins or weight (about 110) and every `h4` rule without `.subsection-heading` (9). Apart from the order record, those that can hold a D2 heading already treat both levels alike: `.listing-originals > :is(h2, h3)`, `.sale-next :is(h2, h3)`, `.sell-step-panel > :is(h2, h3)`, the form-rhythm rule, and the `:is(h4, .subsection-heading)` rules. `.seller-discount-preview h4` styles a plain h4 on purpose.

**Outdated tests, fixed:**
- **catalog-admin:**
  - The section select and the section navigation can both show, so the visibility check takes the first of either.
  - The 768–1279 rail lists module links directly, so `catalogModule` (and identity's `openGroup`) open a group only when the button exists.
- **fulfillment:** the customer order h1 is the product title (record shell). The record region named "Order {id}" is asserted instead, plus a visible h1.
- **news:** an article on the game placeholder shows no cover (R-073), so there's no failed-art fallback. It now asserts the h1, no placeholder image and no fallback. Added to retired.md.
- **orders:**
  - D15's return URL may already have dropped `?step=review` (R-044), so either address is accepted. Mobile had passed D15 and then lost the race.
  - The motion state is `html[data-motion="reduce"]` (DESIGN §10.2), not `.experience[data-motion="reduced"]` (2 places).
- **payments (seller-offer step, both):** the backend has required a ready skins video at submit since SIMPLE234 (`d83cd0f9`, before the redesign). `resale-journey` added only the profile picture.
  - New `addSkinsVideo` in `seller-media.ts` uses the sell form's chunked flow (`POST /media/videos` with chunk checksums, `PUT …/chunks/{n}/bytes`, `POST …/finalize`, poll `…/status` until ready, bind slot "video").
  - This failure predates the redesign; the run never reached it before.
- **shop-promotion:** the offer card has one link, its title (no "Review shop item").
- **shop:** the state reads "Published · Revision 3" and "Paused · Revision 5" (AB1 `pillText`); 4 places.
- **submissions:**
  - "Edit and resubmit" opens the sell form as a modal dialog, so the form locator accepts the page region or the dialog.
  - Mobile: the staff review decision is phone-locked (R-088), so the decision runs at 768.
- **support (both):** the way back is the breadcrumb's "Messages", with the inbox search (was "← Inbox"). This run got past sign-in, so the build-34 502 didn't recur.
- **admin-policy (both):** the content editor's kind is a segmented control (group "Editor", R-084), not a select. A new `editorKind()` helper clicks the button and checks `aria-pressed` (3 places).
- **shop-purchase:**
  - Desktop: the way back is the breadcrumb's "Shop deliveries".
  - Mobile: the delivery action is phone-locked (R-088). Staff act at 768, and the staff captures that end at phone width return to 768 before the next action.
- **identity:38 (mobile):** below 1024 there's no "Account menu"; the Menu sheet carries the account (DESIGN §7.1). The test asserts the wallet chip, no visible header "Sign in", and a Menu sheet showing "Your account" and no "Sign in".
  - On the private build: signed-in Maya gives wallet 1 / "Your account" 1 / "Sign in" 0, and signed-out gives 0 / 0 / 1, so the check tells the two apart.
  - Desktop identity:38 passed on the server, so a brand-new customer's header is right on the real backend.

**Environment candidates:** media202-review:948 ("news-article at 768") and :1333 ("listing media … at 1280"), desktop only. The page never became ready, the snapshot is empty, and the same cases at other widths passed in the same run. Both pass locally.

## Round 33: D15 sign-in race (threejs P2, build 36), for build 37
- **Symptom:** in threejs's runs (`threejs/screenshots/r33/d15-*/nav.jsonl`, 4 of the 6 recorded), `/login?returnTo=…` became `/login?step=details` and the buyer landed on `/account`.
- **Cause:** the review flow's own address writes in `catalog/public.tsx` (`reviewRoute.set` and `decline`, called from the form's effects, including the Forward check that settles asynchronously) can run after the buyer followed "Sign in to continue".
  - A search-only write then replaces or resolves against the pending or just-committed `/login`.
  - React Router applies the new location in a transition, so the configurator can stay mounted (effects still running) while `/login`'s code loads.
- **Fix, at the one source of those writes:** `reviewRoute.set` and `decline` write only while the configurator is still where the router is going:
  - the page is still mounted;
  - navigation is idle, or pending to this same path;
  - the browser path still equals the one recorded for this page while idle (the URL changes before React swaps the page out).
  - `navigate(-1)` from `set(false)` is covered by the same check.
- **Audit of other dialog URL writes:**
  - `resale/market.tsx`: `step()` on the account purchase review (close, back, Continue) and the filters.
  - `shop/public.tsx`: options and the filters; its review `close` sets local state only.
  - `catalog/public.tsx` PackageDetails `setKey`; `orders/request-recovery.tsx`; `submissions/pages.tsx`.
  - These all run only on a user's own click. The form dialog calls `close` only from Escape and its close button, never when the native dialog closes on unmount.
  - Only the configurator's `reviewRoute` wrote the address from effects or async results.
- **Regression** (`review-address.test.tsx`, "a review check that settles during the sign-in navigation…"): `/login`'s loader is held open, a Forward check that fails late is released while the sign-in navigation is pending, and the test asserts the router lands on `/login?returnTo=…`.
  - Old code: fails, staying on `/games/game/boosting/custom?step=details`. New code: passes. 385/385 in app/catalog.
- **orders.spec:** asserts the `/login` the click opened keeps its exact `returnTo` once settled (before `signIn` reloads it), and that sign-in returns to the exact configurator path. The query isn't asserted: R-044 drops `?step` when the page shows Goal.
  - This replaces my round-32 "either address" regex, which had read build 35's mobile failure as the R-044 drop.
- **Browser proof** (private build, mock 8150): 20/20 desktop (1440) and 20/20 mobile (Pixel 7) sign-in returns kept `returnTo`, landed on `/games/mobile-legends/boosting/custom` and restored the draft. With `/login` and the checks delayed: 10/10 on each.
  - I couldn't reproduce threejs's loss locally on build 36: 0/23 normal, and 0/8 with `/login`'s data and code and the checks delayed.
  - So the regression test is the failing-then-passing proof. threejs's own repeat on build 37 is the field check.

## Round 33: weights above 600 (design-pro), for build 37
- **Shop completion heading:** "Your order is finished." (`.order-status-banner > h2`) was 20 px at 700. It now takes the h3 tier: `font-size: var(--fs-h3); font-weight: 600`.
- **Sweep:** every `font-weight: 700|800|900|bold|bolder` in `app/**/*.css` is now 600; only the weight changed. DESIGN §2.2 stops at 600, and the Playora Sans variable face is declared `400 600`, so the browser already drew these at 600 or synthesised bold.
- 68 declarations in 30 files:
  - orders/order-workspace.css 11; submissions/seller-discount.css 5, sell.css 5, selling-progress.css 1;
  - media/slot.css 5, viewer.css 3, download.css 2; experience/experience.css 3;
  - admin/admin.css 3, operations.css 1; account/overview.css 3;
  - ui/price.css 2, secondary.css 1, price-range.css 1, feedback.css 1;
  - support/forms/forms.css 2, support/chat.css 2; suppliers/routing-review.css 2, suppliers.css 1, automation.css 1;
  - shop/shop.css 2; fulfillment/progress-sessions.css 2; discounts/discounts.css 2;
  - wallet/wallet.css 1; resale/account-presentation.css 1; payments/cases.css 1; orders/admin-workspace.css 1; news/news.css 1; catalog/admin-workspace.css 1; artwork/artwork.css 1.

## Round 33: wallet activity eyebrow (ui-ux-pro-max), for build 37
- **Finding:** unknown entry kinds fell back to "Wallet activity", repeating the page title as each entry's eyebrow.
- **Are the fixture's kinds real?** No. The backend's kinds (`wallet_activity.go`) are purchase, refund, legacy_refund, legacy_seller_payout, seller_proceeds, booster_earnings, topup, withdrawal_hold, withdrawal_release, withdrawal_completed and grant. The mock's admin wallet-activity rows use generated kind strings that the backend never sends.
- **Real kinds that reached the fallback:** `legacy_refund` and `legacy_seller_payout`. They now read "Refund" and "Account sale proceeds".
- **Fallback:** an unknown kind shows no eyebrow (and no kind before the date in the list), never "Wallet activity". The labels moved to a `Map`, so `constructor` or `toString` can't match an object property.
- **Unit case** (`wallet/activity.test.tsx`): `legacy_refund` reads "Refund"; `mystery_adjustment`, `constructor` and `toString` render no `.eyebrow` and no "Wallet activity".

## Build 36 server run triage (desktop 8, mobile 9 failures), for build 37
Evidence: `.cache/redesign31/build36-{desktop,mobile}.log` and `build36-context/`. Two real product defects (fixed in shared code, with regressions), one environment failure, and the rest tests outdated by the redesign. No assertion was weakened; retired checks are in retired.md.

| Spec | Verdict | What changed |
|---|---|---|
| catalog-admin:63 (both) | Outdated test, then a **product defect** further on | See below |
| orders:42 (both) | **Product defect** | The summary card's and bar's Continue ignored a chosen image still being checked (see below) |
| support:17 desktop | **Product defect** | "Manage conversation" was an h3 straight after the page h1 (axe heading-order). It's now `h2.section-heading`; `.chat-staff-controls .section-heading` keeps its 1rem look. Regression: `staff-controls.test.tsx` checks the tag is H2 (fails on the old h3) |
| support:17 mobile | Environment | The admin conversation list answered 502 twice (trace: `GET /api/v1/admin/conversations?…search=Pre-sales+mobile…` → 502), the same proxy failure as in build 34. The desktop fix covers the heading on mobile too |
| payments:7 (both) | Outdated test | AB1 `pillText` capitalises states: "Offer: Offered". The journey's later "Transfer: delivered" would fail the same way, so it's now "Transfer: Delivered" (`resale-journey.ts`) |
| shop-promotion:24 (both) | Outdated test | R-066: an item that only has the game's shared art shows a typed tile, so blocking the shared file can't produce "Artwork unavailable". The spec now asserts `.shop-detail-art .shop-amount-tile` is shown and "Artwork unavailable" is absent. The own-art fallback stays covered by `shop/artwork.test.tsx` |
| fulfillment:18 (both) | Outdated test | R-092: "Latest update" moved from the header into the Activity section. The spec opens Activity before checking "Status changed from In progress to Completed." |
| shop-purchase:97 (both) | Outdated test | Round 8 (F6): the leave prompt is the shared alertdialog "Leave without saving these changes?", with its heading focused and "Stay" as the primary, as asserted in workspace-dialog.spec |
| admin-policy:95 (both) | Outdated test | The report filters are "From" and "Until", with the UTC rule in one note ("Dates are UTC: From is included, Until is not."), now asserted. The button is "Apply" (was "Preview report"). The backend basis text "Receipts first recorded" is unchanged |
| shop:12 (mobile) | Outdated test | R-088: at 393 px the product editor is read-only ("Editing needs a larger screen.", no section links). The phone pass now asserts that state (note, revision, no Details link, no overflow, axe), then walks the sections at 768, as staff do. Desktop keeps 1440 and 768 |

### catalog-admin's customer half
The run stopped at the public hub's `data-copy-side`. Everything after it had never run since the redesign, so I rebuilt it against the real UI in a scratch harness (`frontend/.cache/r37-harness/`, ignored, not part of the build). The harness renders `GameShell`, `GamePage`, `BoostingPage`, `ServicePage` and `PackagePage` with the release this run actually published (taken from the trace's publish response). It mocks validate, estimate and discount with the backend's messages (`catalog/answers.go`, `coupon_store.go`). The spec's own customer steps, copied mechanically, then pass on desktop 1280 and phone 393.
- **Hub (P-5, R-039):** the synthetic game has no approved art, so its header is the h1 alone: no banner, no thumbnail, no `.game-stage`, plus axe. Copy side, framing and the art-failure fallback apply to the editor preview only (retired.md).
- **Navigation (R-034, 04 §5.1):** the hub's whole-row "Boosting" link goes to `/games/{slug}/boosting`, then "Build a custom boost" goes to `/boosting/custom`, and both URLs are asserted. This replaces `.game-service-card` and "Choose Duo boost".
- **Three steps (R-062):** Play mode and Matches are on Goal, then Continue. The win-rate preference is the radio-card group "Requested win rate" (04 §5.2). "Review order" opens the review dialog, whose "Details (go back)" (on every width) returns to Details. The coupon is on Goal, reached through "Goal (go back)". The "Price & selections" sheet is gone (R-061); the summary card's "Price breakdown" disclosure is checked instead.
- **Product defect (dynamic-form.tsx), and the fix:**
  - Bug: "Single hero" is optional, so it sits on Details. "Hero", which it reveals and requires, has a `required_when`, so it stayed on Goal. Choosing "Yes" on Details added a required answer to a step the buyer had already left, and "Review order" went ahead without it.
  - Fix: a field whose visibility depends only on optional preferences joins them on Details.
  - MLBB is unaffected: its only conditional field, `coordination`, is on the fulfillment stage.
  - Regression in `dynamic-form-upload.test.tsx`: Hero appears on Details after Single hero is set to Yes. It fails on the old rule.
- **Package half:** passes as it was (the eligibility error, the purchase review, the coupon error and its link, the coupon estimate, axe, no overflow).
- **Not run locally:** the steps that need the backend between admin edits (the price after republishing, the stale-catalog conflict, Review order disabled while paused, 404 after archive). Their selectors are unchanged and were checked to exist.

### orders:42, the summary's Continue during an image check
- Bug: since R-062 moved Continue into the summary card and the bar, `SelectionSummary`'s button had no disabled state for a chosen image that is still being checked. The form's own button and "Edit choices" were disabled. The bar's button stayed enabled, and the submit handler silently returned.
- Fix: a `barDisabled` prop, which dynamic-form sets from `uploadPending`. The visible reason ("Finish checking or remove the selected image before continuing.") was already there.
- Regression in `dynamic-form-upload.test.tsx`: with the image control busy, every "Review order" is disabled. It fails without the prop.

## Round 34: weights between 601 and 999 (impeccable P3), for build 38
- **Finding:** round 33's sweep matched only 700/800/900/bold/bolder. Another 35 declarations in 14 files were above 600: 650 ×28, 750 ×5 (price.css, discounts.css) and 620 ×2. In the browser, dt, dd, legend, links, `.wallet-disclosure-title` and `.discount-percent` computed 650 or 750. The face stops at 600, so nothing looked different.
- **Fix:** all 35 are 600. Files: account/overview, catalog/catalog-snapshot, catalog/discovery, catalog/form-rhythm, discounts/discounts, orders/order-workspace, orders/progressive-details, resale/account-presentation, ui/forms, ui/immersive-card, ui/list-rows, ui/price, ui/secondary, wallet/wallet.
- **Guard** (`stylelint.config.mjs`, run by `npm run lint`):
  - `declaration-property-value-allowed-list` lets `font-weight` be only 100–600, `normal` or `inherit`.
  - The `font` shorthand rejects `bold`, `bolder` and 601–999.
  - `tokens.css` additionally allows the @font-face ranges (`400 600`, `100 900`).
  - A scratch probe confirmed it rejects `font-weight: 650`, `font-weight: bold` and `font: 700 1rem/1.2 serif`, and accepts 560. The current stylesheets pass it.
- **Browser check** (private build, 26 pages across the three apps at 1440): the only elements above 600 are browser defaults, `strong` (`bolder`) and `th` (`bold`), at 700. There's no base rule for them, per the coordinator.

## Build 37 server run triage (desktop 5 failures; mobile pending), for build 38
Evidence: `.cache/redesign31/build37-context/build37-desktop-results/`. One product defect (fixed in shared code with a regression), one environment failure, three outdated tests.

| Spec | Verdict | What changed |
|---|---|---|
| fulfillment:18 | **Product defect** | See below |
| orders:42 | Outdated test | R-077: the customer record's h1 names the product ("Rank boost"); the game is in the meta line, and the one status pill is `.order-record-meta .list-pill` (round 8, F3). The three customer checks now assert those. The admin record's `.record-status .status` (line 378) is unchanged |
| payments:7 | Outdated test | It waited 300 s for "View screenshot 2". The journey injected two screenshots with a browser route on `/api/v1/accounts/{id}`, but the account page renders on the server (`.data`, INDEXING236), so no browser request exists to intercept. The trace shows none; the page had the R-070 type card. The journey now asserts the real state (type card, no "View full screen", axe). The gallery's thumbnails, viewer, Escape and focus return are covered by media202-review.spec (retired.md) |
| support:17 | Environment | The first `GET /api/v1/auth/portals/admin/session` returned 502, the only API error in the trace. The admin sign-in correctly showed "Connection unavailable" with "Retry connection", so "Work email address" never appeared. The same proxy family as builds 34 and 36 |
| shop-purchase:97 | Outdated test | K7 (round 11) removed the delivery section's Order and Delivery tiles, which printed the raw state ("completed" twice). The spec now asserts the pill reads "Completed", the status card's h2 "Your order is finished.", and no raw "completed" in the delivery section |

### fulfillment:18, the missing "Your order is finished."
- Bug: on a completed boost the status card wraps its heading and reason in `RankUp` (P-3). `RankUp` returned `null` when the order's answers make no climb, as with this run's fixed package. That dropped the card's own h2 and reason too: the region showed only "Leave a review" and the latest update.
- Fix: `RankUp` renders its children unwrapped in that case.
- Regression: `orders/rank-up.test.tsx` checks the heading and reason are kept. It fails on `return null`.
- On a real climb, the heading is the card's h2 under the rank block. The rank line is a `p`, so the heading role and level are unchanged.

## support.spec alone on snapshot37 (no 502), for the next build
Evidence: `.cache/redesign31/support37b-context/` (desktop and mobile). Without the admin-session 502, both projects failed later, at line 289: expected 2 links "New support reply · Unread", received 0.
- **Verdict: outdated test.** R-016 (agreed at round 0; implemented in BT-02, `BT-02-B.md`) replaced "· Unread" text and per-row "Mark read" buttons with one row pattern: the whole row is the link, unread is a jade dot plus ", unread" for screen readers, the time is on the right, and there's one "Mark all read". BT-02-B records that customers' notices behave as before (opening a row marks it read only for staff).
- **Spec change** (`support.spec.ts`):
  - Two links named `/^New support reply, unread\b/`, and no per-row "Mark read".
  - "Mark all read" then leaves 0 unread, both `/^New support reply\b/` rows, and no "Mark all read" button.
  - The old check marked one row read. The new one marks every unread row through the same per-notice endpoint, so it asserts more.
- **Private build, 1440 and Pixel 7:** the activity rows' accessible names read "{label}, unread {time}", with one "Mark all read" and no per-row buttons. Mark-all wasn't driven on the mock, because its read state doesn't persist.
- **Still unverified:** the rest of the spec after this point (the support mail and `qualifyIncomingUnread`) hasn't reached the server since the 502s began. Nothing in it uses the retired patterns.

## Build 38 server run triage (desktop 5), for build 39
| Spec | Verdict | Status |
|---|---|---|
| orders:366 | Outdated test | Fixed. The admin list uses ListFilters, so the search button is "Search"; "Filter orders" is the dialog title |
| fulfillment:146 (review-journey.ts:145) | Outdated test | Fixed. J7 (round 11): "Withdraw my review" opens the alertdialog "Withdraw your review?" (heading focused), and the spec now confirms in it. The dialog closes on success (`reviews/form.tsx`) |
| support:89 | Environment | First admin session read returned 502 (old spec; the R-016 fix waits for the solo run) |
| payments:530 | **Product defect** | Fixed; see below |
| media-playback:271 | Test race | Fixed by the coordinator while I was rate-limited, reviewed and kept. Publish waits on `previewReady` (`news/editor.tsx`), which runs only when the saved preview has loaded. The spec left Preview at once, so `previewed` stayed empty and Publish correctly stayed disabled. The spec now waits for the `/preview?revision=` response and for "Loading saved preview…" to clear, then asserts "Saved revision preview checked; no publication validation issues." It also sets the R-088 read-only check at phone width, editing from 768. The other news specs already wait for the preview |

### payments:530, the buyer's "View account access in chat" stayed on Delivery
- Bug: `resale/delivery.tsx` is shared by the staff record and the customer order. Its seven section links were bare `?section=…` (chat, help or payment). On a staff record that's right. But a customer order's sections are paths (03 §3.1), so on `/orders/{id}/delivery` the link resolved to `/orders/{id}/delivery?section=messages&channel=support`. The path section won, so the buyer stayed on Delivery and never saw "View form". The trace shows the buyer page stuck on `/delivery`.
- Fix: every link goes through `sectionLocation` (`ui/record-section.ts`), with `&channel=support` appended after the section. Customers get `/orders/{id}/messages?channel=support`. Staff hrefs are unchanged (`?section=messages&channel=support`).
- Tests (`resale/delivery.test.tsx`):
  - The coordinator moved the existing cases to the real paths, so they fail on the old code.
  - I kept the staff query order of HEAD.
  - New regression: a delivered account's chat help links to `/orders/order/messages?channel=support` for the customer and `/admin/orders/order?section=messages&channel=support` for staff.
- Same pattern, checked: `shop/supplier-delivery.tsx` gave customers `/orders/{id}?section=messages`. The legacy redirect resolved it, but round 8 F8 says customer links never use `?section=`, so it's now `orderSectionPath(id, "messages")`. `supplier-flows.test.tsx` expects `/orders/synthetic-order/messages`. `resale/offers.tsx` renders only in the submissions workspace (`/sell/{id}`, admin submissions), which keeps query sections, so it's unchanged.
- Private build: on every mock customer order's `/delivery`, the 13 in-section links all use paths, and none uses `?section=`.

## Five-spec rerun on snapshot38b (desktop: payments and media-playback pass), for build 39
Evidence: `.cache/redesign31/rerun38b-context/rerun38b-desktop-results/`. All three remaining failures are outdated tests; no product code changed.

| Spec | Verdict | What changed |
|---|---|---|
| support:293 (my R-016 version) | Outdated test (my pattern) | The trace's `/me/notifications` held two unread `conversation_customer` "New support reply" notices, so the data was right. A row link's computed name joins its parts: "New support reply , unread 27 Nov, 13:04" (label, the screen-reader ", unread", then the time's full date). `^New support reply, unread` couldn't match the space. The unread locator is now `/^New support reply\b.*, unread\b/`, and the total stays `/^New support reply\b/`. Both checked against the real names on the private build |
| orders:367 | Outdated test | The admin queue's row link is "Order {first 8}" (`admin-list.tsx` rowLink, the word in sans and the ID in mono), not the full UUID. It now clicks `Order ${orderID.slice(0, 8)}` exactly |
| fulfillment:176 (review-journey.ts) | Outdated test | DESIGN §6.9 put source links in each row's Actions menu, and a closed menu is `hidden`, so `.first()` only searched the menu that was opened. The first file belonged to an order, so its menu had only "View source order". The journey now picks the `tr` whose menu holds "Open authorized conversation", opens that row's menu, and clicks the link. R-088 hides the row menu below 768 (`[data-edit-entry]`), so a phone run moves to 768 for this staff step and restores its size afterwards. Not run locally: the mock has no conversation-linked files |
| orders:349 (mobile only) | Outdated test | On the phone the run stopped earlier, at the media directory's `Actions for File` button: R-088 hides admin row menus and edit entries below 768. The staff page now moves to 768 before the media step and stays there for the rest of the journey (it edits the order's decisions next). Desktop is unchanged. The mobile fulfillment:176 and support:293 failures are identical to desktop and covered by the fixes above |

## rerun38d, and an end-to-end read of fulfillment, orders and support, for build 39
Each spec only ever shows its first broken step, so this time I read the three specs and every helper they call (review-journey, chat-ux-fixtures, chat-form-journey, unread-fixtures, order-workspace-journey, availability-journey, integrated-capture, purchase-review) against the current app.
- **Method:** a script compared every name, label, text and toHaveText/toContainText string in those files with `frontend/app` and `backend/internal` (case-sensitive). Each miss was read by hand; most were test data the spec types itself. The steps a run already passed were not changed.
- **No product defect found.** Only spec files changed.

| Where | Verdict | Change |
|---|---|---|
| fulfillment:619, :640 | Outdated (AB1) | Session headings are `pillText(state)`: "Proposed" and "Confirmed" (were lowercase). Nothing else in these specs asserts a raw lowercase state |
| integrated-capture.ts (orders:382, :447) | Outdated (R-088) | The short-height and 200% text capture shrinks to 320 wide, where the admin hides every edit entry, such as "Request clarification" and the quote review. Admin pages (`/admin…`) are now checked at 768, their narrowest working width; customer and booster pages keep 320. Only orders.spec calls it on admin pages |
| support (stall at chat-ux-fixtures.ts:38) | Outdated (R-080) | "Earlier messages" is now the quiet text button "Show earlier messages". The R-016 notice step before it passed |
| availability-journey.ts (orders:675) | Outdated (LISTS232, J3, R-091) | The alerts status filter is in the "Filter this list" dialog, opened by "Filters", which the journey now opens. The status reads "Suppressed". Below 1024 the directory is a card list (the table and its column headers are hidden), so the 768 staff run reads `list "Availability subscriptions"`. Checked on the private admin build at 1280 and 768: the Filters dialog, Status field, Apply, and the table and card lists. The mock has no suppressed rows, so "Suppressed" itself is checked only on the server |
| orders.spec (read through) | Current | "← Media", "Revise request", "Check selections", "Accept quote", the quote fields, "Cancel unpaid order", "Selections & reorder", favourites ("Order journey game / Rank boost" comes from the server) and "1 of 1 details added" all exist. The package steps passed in the catalog-admin harness |
| support and chat-ux-fixtures (read through) | Current | "← Inbox" (customer pages have no breadcrumb parent, so RecordReturn shows), "Filter conversations", "Remove status filter: With support" (`customerStateLabel("open")`), "Internal note" (the composer label for internal audience), "Attach image", "Close attachments", "Details & actions", "New messages" and "Conversation access is unavailable." all exist |
| fulfillment after 620 (read through) | Current | `/^Review proposed session:/` (the label keeps the raw state), "Session action reason", "Review confirmation", "Confirm session", "Customer-visible update", "Start work" and "Progress percent (0–99)" all exist; the booster capture stays at 320 |

## rerun38e (desktop: support passes), for build 39
| Spec | Verdict | Change |
|---|---|---|
| fulfillment:641 | Outdated (timing) | "Confirm session" closes "Review session", but while it fades out its own h3 "Confirmed" is still in the tree beside the record's h4, so strict mode saw two. The levels are right, not a D2 miss: the record's h4 sits under the section h3 "Play-together sessions", and the panel's h3 under its own title. The spec now waits for exactly one "Confirmed" heading (`toHaveCount(1)`, which retries without a strict-mode error), then checks it's visible |
| orders:401, :480 and order-workspace-journey.ts:161 | Outdated (R-013) | The customer order has no "Refresh order" button; `orders/detail.tsx` re-reads on `visibilitychange` (and every 30 s). The trace shows the buyer's `/orders/{id}` without the button, and the click waiting for it. The buyer's three refreshes now dispatch `visibilitychange` (`returnToTab`). The admin record still has "Refresh order" (`admin-workspace.tsx`), so orders:427 is unchanged. No other removed refresh button is used in these specs |

## rerun38f: two product defects, for build 39
| Spec | Verdict | Change |
|---|---|---|
| fulfillment (section-axe.ts:22, admin order `?section=messages`) | **Product defect** (a11y) | The Messages section's audience toggle ("Private support" / "Shared chat", `support/order-messages.tsx`) marked its shown channel `aria-current="page"` beside the section tab. The page was plain `?section=messages` (default channel, support), so two links claimed to be the current page, one of them pointing to a different URL. The audience is a view inside the section, so the shown one is now `aria-current="true"`; the styling uses `[aria-current]`, so it looks the same. Regression in `order-messages.test.tsx` (fails on `"page"`). The test helper also now walks only the record's own `nav.record-sections[aria-label$=" sections"]` (the toggle reuses the class) |
| orders:504 | **Product defect** (keyboard, screen reader) | "Accept quote" navigated to `?section=payment` with `{ focusPayment: true }`. Customer order sections are paths (03 §3.1), so the route redirected to `/orders/{id}/payment`, and the redirect dropped the state; the Payment heading never took focus. `orders/parts.tsx` now navigates straight to `sectionLocation(…, "payment")` with the state. `workspace.test.tsx` now expects the path, no query and the kept state (fails on the old navigation). Same family: the shop and supplier purchase flows (`shop/public.tsx`, `shop/supplier-purchase.tsx`) also sent customers to `/orders/{id}?section=payment`; they now use `paymentPage()` (path plus `focusPayment`). Their leave guard lets only `committed.current` through, so that is set to the payment path. `purchase.test.tsx` and `supplier-flows.test.tsx` routes now use `/orders/:id/:section?` and assert the path and focus state |
- **Private build:** on two admin orders with the audience toggle, the record nav has one current page ("Messages & proof") and the toggle has "Private support" as `aria-current="true"`. Accepting the mock quote 869e825c lands on `/orders/869e825c…/payment` with the Payment h2 focused.
- **Checks:** typecheck, lint, format, `contract:check` and `test:server` all pass; Vitest 419 files, 3,165 tests; build and budgets unchanged (shared CSS 8,749).
- **Side note, not changed:** the admin sidebar's "Orders" link and the breadcrumb's last item also carry `aria-current="page"`. They're separate navs following their own standard patterns, so I left them.

## rerun38g (desktop: 8 of 10 specs pass), for build 39
| Spec | Verdict | Change |
|---|---|---|
| supplier-shop:121, :671 | Fixture fallout from rerun38f | The purchase now lands on `/orders/{id}/payment` (`paymentPage`), but the fixture's stand-in route was only `/orders/:id`. It's now `/orders/:id/:section?`, and both cases also assert the URL `/orders/{id}/payment` and `history.state.usr.focusPayment === true`, as the coordinator asked. 58/58 supplier-shop cases pass locally on both projects |
| orders:519 | **Product defect** (a11y) | With the customer's "Accepted agreement" disclosure open, the page had two regions with that name: the disclosure panel (a region named by its trigger) and an inner `<section aria-label="Accepted agreement">`. That's axe `landmark-unique`. The inner section loses its `aria-label` (the panel is the region); its h2 stays for the heading outline. Regression in `workspace.test.tsx`: one region after opening (fails on the old markup). The admin record's single "Accepted agreement" section has no disclosure, so it's unchanged |
- **Private build:** on all 12 mock customer orders with an agreement, opening it gives one region and no `landmark-unique` or `heading-order` violations.
- **Checks:** typecheck, lint, format, `contract:check` and `test:server` all pass; Vitest 419 files, 3,166 tests.

## rerun38h (desktop: 29 passed, orders:603 left), for build 39
| Spec | Verdict | Change |
|---|---|---|
| orders:603 | Outdated test (F-04) | On a fixed package, `dynamic-form.tsx` renders the Selection summary (with "N of N details added", its progress bar and "Selections changed…") only once a coupon has priced the package: F-04, the art director's package composition (rounds 23 and 24, PASS), where the sticky price card carries the price. This journey uses no coupon, so there's no summary. The spec now asserts no Selection summary, the price card (`.package-buy .package-price`) showing USD 12.34, and "Synthetic delivery instructions" nowhere as page text (it kept the old privacy check). The steps after it were checked against the source: the consent label (`orders/submit.tsx`), "Continue to payment" (via `paymentPage`), "Check payment instructions" and "Accepted total" all exist |
- The rerun38h archive was truncated when I read it, so this was triaged from the coordinator's report and the code; the failure snapshot wasn't seen.

## rerun38i (orders reaches availability-journey), for build 39
| Spec | Verdict | Change |
|---|---|---|
| orders, via availability-journey.ts:157 | Outdated test | On the unsubscribe page, `getByRole("status")` matched the page's own confirmation ("These availability emails are stopped…") and the empty `<div role="status" aria-live="polite">` of `ToastRegion`. That region is mounted once in `root.tsx` on every page, beside an assertive alert region, to announce toasts; it's intended, not a stray announcer. The assertion is now `getByRole("status").filter({ hasText: "emails are stopped" })`. No other unscoped `getByRole("status"|"alert")` is left in these specs or their helpers |

## Round 36 AK1 and a whole-app sweep of customer `?section=` links, for build 40
**AK1 (art director, P2):** on a completed shop order, "View delivery proof in Messages" (or "Open order Messages") went to `/orders/{id}/delivery?channel=support`, so the tab stayed Delivery. `shop/delivery.tsx` built `{ pathname: location.pathname, search: "?section=messages&channel=support" }`, the staff pattern. It now goes through `sectionLocation`. Customers get `/orders/{id}/messages?channel=support`, staff keep `?section=messages&channel=support`.

**Sweep.** I searched all of `app/` for `section=`, `set("section"`, `section: "…"`, `to="?…"` and `{ pathname: location.pathname, search: … }`, and sorted every hit by who can reach it.

Changed (customer-reachable), each with a regression that fails on the old code:
| Site | Before | Now |
|---|---|---|
| `shop/delivery.tsx` proof / "Open order Messages" link | `?section=messages&channel=support` on the Delivery path | `/orders/{id}/messages?channel=support` (`delivery.test.tsx`, customer and staff) |
| `fulfillment/coordination.tsx` "Open the shared chat" (`local`, used by the customer workspace's Progress) | `?section=messages&channel=coordination` on the Progress path, so the customer stayed on Progress | `/orders/{id}/messages?channel=coordination` (`coordination.test.tsx`, customer and staff) |
| `support/order-messages.tsx` audience toggle | worked, but added `?section=messages` on the customer's Messages path (round 8 F8: never `?section=` for customers) | `/orders/{id}/messages?channel=…` (`order-messages.test.tsx`) |
| `identity/portal.ts` sign-in return | kept `channel` only on `/orders/{id}?section=messages`, so a customer on `/orders/{id}/messages?channel=coordination` came back on the support chat | also keeps `channel` on `/orders/{id}/messages` (`portal.test.ts`; other sections and unknown channels are still dropped) |

Already right (customer), from earlier rounds: `resale/delivery.tsx` (`sectionLocation`), `orders/parts.tsx` and the shop/supplier purchase flows (`paymentPage`), `shop/supplier-delivery.tsx` (`orderSectionPath`), `orders/clarity-link.tsx` (used by checkout's "Message support"; it already calls `sectionLocation`), and the customer workspace's section tabs (`record-shell`, `sectionLocation`).

Left as they are (not a customer order path):
- **Seller records `/sell/{id}`**, which keep query sections by design (03 §3.1 makes only customer *orders* paths): `resale/offers.tsx` (payout, messages, agreement links) and `identity/portal.ts`'s `/sell` section.
- **Admin only:** `payments/finance-context.ts`, `case-queue.tsx`, `reconciliation.tsx`, `finance.tsx`, `resale/inventory.tsx`, `resale/ownership.tsx`, `resale/payout-queue.tsx`, `shop/wallet-refund.tsx` (the `/admin/orders` link), `shop/queue.tsx`, `shop/supplier-resolution.tsx`, `shop/supplier-recipient.tsx`, `shop/price-alerts.tsx`, `shop/editor.tsx`, `shop/validation.tsx`, `shop/list.tsx`, `discounts/seller-requests.tsx`, `earnings/final-pay.tsx`, `catalog/admin.tsx`, `news/editor.tsx`, `news/validation.tsx`, `privacy/pages.tsx`, and the admin branches of `shop/supplier-delivery.tsx` and `identity/portal.ts`.
- **Booster only:** `fulfillment/booster-workspace.tsx`, `fulfillment/agenda.tsx`.
- **Not sections:** `news/public.tsx` and `news/list.tsx` (paging), `ui/data-table.tsx` and `ui/list-navigation.tsx` (list paging).

**Private build, maya at 1280 and 390:**
- 54cdc1db "View delivery proof in Messages", 208636ff "Open the shared chat" and 2beb26da "Ask about this delivery" each land on `/orders/{id}/messages?channel=…`, with the Messages tab current and the conversation shown.
- No e2e spec expected the old customer URLs; the remaining `section=messages` uses in specs are seller `/sell` pages or fixtures.

**Checks:** typecheck, lint, format, `contract:check` and `test:server` all pass; Vitest 419 files, 3,172 tests; private build 0, shared CSS 8,749. Private manifests: storefront ab0f0490, admin ca7d469b, booster 46bacfd4 (booster changed because `coordination.tsx` is shared; its staff output is unchanged by test).

### identity/portal.ts: the return allowlist after the round-36 channel change (D15)
Rejections already covered, with the existing test names (`portal.test.ts`):
- **"rejects cross-portal routes, normalized traversal and secret query data"**: `//evil.test`, `https://evil.test`, `/admin/../orders`, `/orders/./x`, `/orders/%2e%2e/admin`, `/orders/%252e%252e`, `/orders\x`, `/orders\n` and `/unknown` all return null for the customer portal. It also rejects `/admin/orders` for customer, `/booster/orders` for admin and `/orders` for booster. It now also rejects `/booster/orders` for customer, which wasn't asserted before.
- **"keeps only bounded customer and admin order conversation channels through sign-in"**: the query-form channel stays bounded (wrong section, unknown channel).

Tightened channel pass-through: `channel` now passes only when it appears **once** and is written **literally** as `support` or `coordination`. That's checked on the raw query, so a percent-encoded value is never decoded into a match. It's accepted only on `/orders/{id}?section=messages` (customer and admin) or the exact customer path `/orders/{id}/messages`. Before this, a duplicated `channel` kept its first value and `%73upport` decoded to "support"; both produced a canonical, harmless address, but now they're dropped. New test **"passes only one literal known channel, on the exact customer Messages path (round 36, D15)"** covers:
- dropped: `Support`, `support%20`, `%73upport`, `coordination%00`, `support&channel=coordination`, `coordination&channel=internal` and an empty channel;
- the query form with a duplicate;
- `/orders/{id}/help?channel=support` loses the channel, and `/orders/{id}/messages/x` is rejected;
- the customer path is rejected for the admin and booster portals.

It fails on the previous decoding version and passes now.

While running the catalog tests repeatedly, `boost-journey.test.tsx` "retired variants require an explicit current selection and preserve history" failed once in about 20 folder runs. It asserted the picker's state right after `router.navigate(-1)` without waiting, which is an old test and unrelated to these changes. The same assertion is now inside `waitFor` (nothing weakened). Full Vitest: 419 files, 3,173 tests.

## Round 37 (impeccable P3): "Edit or withdraw from your purchase" lands on the review, for build 41
- **Symptom:** on `/reviews/{id}`, the link went to `/orders/{id}?section=progress#purchase-review`, and the buyer arrived at the top of Progress with "Your purchase review" far below.
- **Three causes, found by checking each step in the browser:**
  1. The link used the legacy `?section=` form (my round-36 sweep missed it, because its fragment sits after a template expression).
  2. On an **in-app** navigation, React Router follows the server redirect for the route data without the hash, so the hash is lost. A server loader never receives the fragment, so no server-side redirect can add it back.
  3. Even at the correct address, nothing scrolled. The browser's own fragment scroll runs before the panel exists: the order shows behind its skeleton until its first work read (R-007), and the review loads after that. This also affected **old bookmarks**. On a full load the browser does keep the fragment through the 302 (RFC 7231 §7.1.2; checked: the address became `/orders/{id}/progress#purchase-review`), but the page stayed at scroll 0.
- **Fixes:**
  - `reviews/pages.tsx`: the customer link is `orderSectionPath(id, "progress") + "#purchase-review"`. Staff keep `/admin/orders/{id}?section=fulfillment#purchase-review`.
  - `reviews/form.tsx`: when the address's hash is `#purchase-review`, the panel scrolls itself into view once it has layout (`getClientRects`; a ResizeObserver waits while the record is hidden). This covers in-app links, the review link and old bookmarks, for customers and staff.
  - No change to `routes/order.tsx`: its 302 already lets the browser carry the fragment on a full load. On an in-app navigation the fragment never reaches it, and after the sweeps no in-app link uses the legacy order form.
- **Regressions (each fails on the old code):** `reviews/pages.test.tsx` checks the link address for the customer and staff. `reviews/form.test.tsx` checks the panel is scrolled into view when the address names it.
- **Fragment sweep:** the only order URL with a `#` fragment in the app is this link. Other fragment links are in-page (`#main`, `#story-end`, `#wanted-accounts`, `#package-delivery-details`, article sections) or a game page (`/games/…/accounts#wanted-accounts`).
- **Private build, 1440 and 390:** clicking the link and loading the old bookmark both end at `/orders/f188c5f3…/progress#purchase-review` with the panel at the top of the view (88 px and 80 px from the top, clear of the sticky header).
- **Checks:** typecheck, lint, format, `contract:check` and `test:server` all pass; Vitest 419 files, 3,176 tests. Private manifests: storefront 31ebce26, admin 2f04fb97, booster ede9a1ca.

## Round 38: the purchase-review link by order kind, CLS on landing, focus (design-pro P2 ×2, impeccable P3), for build 42
**1. Wrong section for shop and account orders (P2).** A customer order has either Progress (boosts) or Delivery (shop and account), never both, and `#purchase-review` lives in that one. The review page doesn't know the order kind, and the API is out of scope.
- `ui/record-shell.tsx` takes `aliases`; the customer workspace passes `{ progress: "delivery" }` for shop and account, or `{ delivery: "progress" }` for boosts. A link to the other kind's section renders this order's section at once (no Overview flash), and the replace that keeps the address honest now keeps the hash.
- The review link and old `?section=progress#purchase-review` bookmarks (the route redirects them to `/progress`) therefore land on `/delivery#purchase-review` for shop and account orders and `/progress#purchase-review` for boosts.
- Regression: `orders/workspace.test.tsx`, one case each for shop, account and boost (fails without the alias).

**2. Layout shift on landing (P2, §11.3).** Traced frame by frame: the record reveals after its first reads (R-007), and two things scrolled to the panel in that same frame:
- my round-37 ResizeObserver scroll;
- on the alias replace, React Router's own hash scroll (it scrolls to `#id` even with `preventScrollReset`).

A scroll in the reveal frame turns the footer's move far down the page into a counted shift (0.42–0.57). The cause is fixed, not reduced:
- The panel scrolls two animation frames after it has layout, so the reveal paints first, while the footer is off-screen.
- While a `#purchase-review` arrival is pending, the panel has no `id`, so neither the browser nor the router can jump to it early. The id returns right after the arrival scroll, and pages without the hash have it from the start.
- `.purchase-review-panel` keeps R-026's `scroll-margin-top`, so the landing spacing is unchanged.

Measured on the private build (cold loads, 5 each, with and without the hash, at 1440, 1024 and 390, for boost f188c5f3, shop 54cdc1db and account 2beb26da): CLS 0 on all 90 loads. Before the fix it was 0.4764 at 1024, 0.23 at 390, and up to 0.57 on the alias path.

**3. Focus (P3).** After the arrival scroll, "Your purchase review" (`h2`, tabindex −1) takes focus, as `focusPayment` does for Payment.
- It used to stay on the order h1 because both route-focus helpers (`ui/route-focus.tsx`, site-wide, which also scrolls the h1 into view; and `account/route-focus.tsx`) focus the page h1 on every path change, including the alias replace.
- Both now leave a destination with a `#fragment` to its target, as a browser does. Hash-only changes on the same path already kept the page.
- Regressions: one in each `route-focus.test.tsx` (fails on the old code), and `reviews/form.test.tsx` checks no early id, the scroll, the focused heading and the id returning (fails on the old code).

**Private build, 1440, 1024 and 390, every case** (boost legacy, shop path, shop legacy, account path): the right tab is current, the panel is at the top of the view (88 px and 80 px, below the 65 px and 57 px sticky header), "Your purchase review" is focused, and CLS is 0.

**Checks:** typecheck, lint, Stylelint, format, `contract:check` and `test:server` all pass; Vitest 419 files, 3,181 tests; private build 0, shared CSS 8,749. Private manifests: storefront ae415a39, admin c2e69890, booster 3e2255e5.

## Round 39: AL1, a #fragment arrival whose target renders late (art director P2, design-taste), for build 43
**Repro on build 42.** `/games/mobile-legends/accounts#wanted-accounts` stayed at scrollY 0 with focus on `body`, on both cold loads and client navigation. The section was at y 1,635 (1440) and 3,374 (390).
- `section#wanted-accounts` is not in the server HTML: `curl` finds no `id="wanted-accounts"`. It renders after its client fetch, so the browser's fragment scroll and React Router's hash scroll both run before it exists.
- Cold loads have been like this since the feature shipped. Since round 38's fragment rule, client navigation was also left with focus on `body`; build 41 focused the page h1 instead.
- Build 42 had no `wanted.tsx` arrival effect. An interim one I wrote after build 42 was never built, and it is replaced by the shared fix below.

**Fix, once, in the shared `ui/route-focus.tsx`** (`RouteFocus`, used by the storefront and booster roots). On a first load or a path change with a `#fragment`, `arrive()` does the following:
- It waits up to 2 s for the target, with a MutationObserver on new nodes and `id` changes.
- Two animation frames after the target appears, it calls `scrollIntoView({ block: "start" })`, so the target's scroll-margin and the page's scroll-padding apply. Waiting two frames means whatever revealed the target paints first, so the scroll is never part of that frame's layout shift (§11.3, as in round 38).
- It focuses the target if it can take focus (natively focusable or has a `tabindex`); otherwise it focuses the page h1 without scrolling.
- A page that lands its own target wins. `#purchase-review` focuses its heading before its id appears, so `arrive()` finds that deliberate focus and does nothing: no second scroll, and no focus taken.
- A client navigation whose target never appears falls back to the h1 after 2 s, as build 41 did. On a first load, the browser's focus is kept.

The old `scroll-margin-top: 6rem` on `.wanted-accounts` (`resale/marketplace.css`) predates R-026's header scroll-padding and stacked on top of it, leaving the heading 224 px down, so it was removed. R-026's `section[id]` margin now applies, as it does everywhere else; the in-page "Wanted accounts ↓" link lands at the same place. `account/route-focus.tsx` (`/account` workspace and the admin app) is unchanged: it still skips hash destinations, and its only hash target is `#purchase-review`, which lands itself.

**Regressions** in `ui/route-focus.test.tsx`:
- New:
  - a late target after a client navigation;
  - a late target on the first load;
  - falling back to the h1 when the target never appears.
- All three fail on build 42's `route-focus.tsx`.
- A fourth case guards `#purchase-review`: a page that lands its own target is left alone, with no scroll and its own focus kept.

**Private build:**
- **Cold loads** of `/games/mobile-legends/accounts#wanted-accounts`, 5 each at 1440, 1024 and 390:
  - the section top is 144 px (1440 and 1024) or 136 px (390), below the header and game bar;
  - focus is on the section, and the next Tab goes to "Sell your account";
  - CLS is 0, and axe (WCAG 2.2 AA plus best practice) is clean.
- **Client arrival from the hub**, with a real click routed to that address, 5 each at 1440, 1024 and 390: the same top, focus on the section, and CLS 0.
  - A scripted `router.navigate()` with no input scores 0.25 (1440) to 0.30 (390). That is the hub-to-service transition itself: the same with no hash and for `/shop`, from `wrap` and `game-post-statistics` moving up. Real clicks score 0.
- **`#purchase-review`**, cold loads, 5 each at 1440, 1024 and 390, for orders f188c5f3, 54cdc1db and 2beb26da (45 loads): CLS 0, exactly one scroll of the panel, "Your purchase review" focused, and the panel at 88 px (1440 and 1024) or 80 px (390). That is unchanged from build 42.

**Fixture specs on that private build, both projects:** `readability.spec.ts` (including the `#purchase-review` rating, edit and notes focus at lines 214–234), `game-retry.spec.ts` (`…/reviews?mode=…#details`, then retry and recovered focus) and `wanted-accounts.spec.ts`: 74 of 74 passed. On build 42's private build, readability and game-retry were 38 of 38.

**Checks:**
- Typecheck, lint, Stylelint, format, `contract:check` and `test:server` all pass. Lint first caught a void-returning arrow in `arrive()`; it now has braces, with no change in behaviour, and the build was redone and re-probed after the fix.
- Vitest: 419 files, 3,184 tests.
- Private manifests: storefront f48641f4, admin 133662d7 (changes because of the shared `marketplace.css`), booster c7d54f86 (changes because of the shared `route-focus.tsx`).
- Held for build 43.

## Build-42 mobile server failures (coordinator triage)
- **`rank-goal.spec.ts:905`** "failed emblem…" (mobile) failed at `open()`: "Your goal" was not found. This is not a regression and the spec is unchanged.
  - In the trace, 102 of 261 requests failed with `net::ERR_NETWORK_CHANGED`. All of them were the fixture Vite server's app modules, none the deliberately aborted rank artwork. The fixture app never mounted.
  - That is a network change on the test host, not app behaviour, and `/boosting/custom` uses neither of build 42's changes.
  - On private build 43 the test passed 10 of 10 (`--repeat-each 10`, mobile project).
- **`shop-purchase.spec.ts:97`** "@global-policy…" (mobile): the staff "Action" combobox at 768 timed out. This is not a regression, and it's the same network fault (trace from the coordinator's complete `build42-context/shop-purchase/`).
  - The row link (`/admin/orders/89324c57…?section=…`) was clicked at 393 px. The client navigation began loading the order record's lazy route assets, and 12 of them, including `order-admin-DRo7BR_x.js`, failed at 16:39:01.79 with `net::ERR_NETWORK_CHANGED`.
  - The console shows "Failed to fetch dynamically imported module", then React Router's "Error loading route module … reloading page…". The page reloaded `/admin/shop/orders?queue=ready`, which is where the failure snapshot is: still the deliveries list.
  - `toBeHidden()` on "Action" then passed trivially on the list, and after the resize to 768 there was no record to show it.
  - The record shell, its aliases and the route focus never ran: the record route never loaded. The phone lock was not involved.
- **Strengthened, test-only (`shop-purchase.spec.ts`):** right after the row click, `await expect(page).toHaveURL((url) => url.pathname === \`/admin/orders/${order}\`)`. A failed navigation now fails at the click, and the phone-width `toBeHidden()` can no longer pass on the list.
  - The spec needs the real backend (`signIn` and identity fixtures), so it can't run on my mock. Prettier, ESLint and typecheck pass, and `--list` shows it on desktop and mobile.
  - On private build 43 with the mock, the same predicate passes after clicking a shop order row at 393 and 1440, and fails on the list when it should (shown with a 1.5 s timeout).
  - The spec itself runs in the next persisted server run.
- **Sweep of the 23 persisted specs** for a negative assertion (`toBeHidden`, `toHaveCount(0)`, `not.toBeVisible`) straight after a click, `goto`, `goBack` or `navigate`: 10 matches.
  - Five close a dialog, menu or step in place and are fine: `catalog-admin:830`, `shop-promotion:60`, `shop-purchase:285`, `support:308` and `orders:228`. `orders:228` is followed by a positive summary check.
  - The ones I'd tighten:
    1. **`submissions.spec.ts:218`**: the same R-088 phone pattern as shop-purchase. A link click is followed by `toBeHidden` on "Seller-visible review reason". It should assert `/admin/submissions/{id}` first.
    2. **`account.spec.ts:96`**: `goto(…returnTo=evil)`, then `toHaveCount(0)` on "Return to your task" can pass before the security page renders. It should assert the page's heading or URL first.
    3. **`identity.spec.ts:264`**: `toHaveCount(0)` on the Role combobox inside a dialog matched by its heading passes vacuously if the dialog never opens. The very next line asserts the dialog's text, so swapping the two lines is enough.
  - Low value and left alone: `identity.spec.ts:356` (the navigation sheet closes on a link click; an Orders URL check would add little) and `news.spec.ts:72` (`goBack`, then positive value checks follow).
- **The three tightenings, made at the coordinator's request (test-only):**
  1. `submissions.spec.ts:218`: after the phone-width link click, `toHaveURL((url) => url.pathname === \`/admin/submissions/${id}\`)` comes before the `toBeHidden` on "Seller-visible review reason".
  2. `account.spec.ts:96`: after `goto(…returnTo=https://evil.test)`, the spec now waits for the "Account settings" navigation before `toHaveCount(0)` on "Return to your task". That link renders in `Account`, in the same render as that navigation, whereas the h1 "Account security" can appear before `Account` renders, so the heading wouldn't prove the absence.
  3. `identity.spec.ts:264`: the two lines are swapped, so the dialog's "customer account" text is asserted before the Role combobox's absence inside it.
  - Prettier, ESLint and typecheck (which covers `tests/**`) all pass, and `--list` shows all four changed specs (with shop-purchase) as 16 tests over desktop and mobile. They are persisted specs, so they run on the server.

## CI run 46187631458 (pushed 0ee02be8): heap OOM in `home/page.test.tsx`, a test-only render loop
**Cause.** The file's `useResource` mock returned a new `{ data }` object on every call. `HomeFeatured` passes `data` to `useFeaturedClock(ends, snapshot)`, and `snapshot` is an effect dependency, so every render re-ran the effect.
- The effect calls `setNow(Date.now())`. Whenever the clock had moved since the last render, that was a new state and another render, without end.
- The mock also pushed onto `data.paths` on every call, so the heap grew until the fork died: 3.8 GB after about 13 minutes, at test 12, "shows up to four active featured offers…" (11 of 16 had passed).
- On a fast machine the renders fall within one millisecond, so `setNow` got an equal value and React bailed out. That's why the hook, local runs and the server never saw it. The slower CI runner's clock moved between renders.
- The product is not affected: the real `useResource` keeps `data` in state, so it keeps its identity between renders.

**Reproduction.** With `Date.now` advancing 1 ms per read, the featured-offers test hung locally until `timeout` killed it at 60 s, with no output. Under `CI=true`, `TZ=UTC` and CI's own clock time (21:15 UTC), the file passed in 1 s: time and time zone are not the trigger.

**Fix (test only, `app/home/page.test.tsx`):**
- The mock keeps each result per path until its source (`data.promotions` or `data.reviews`) changes, as the real hook does. `beforeEach` clears the cache.
- Guard: the mock throws "useResource called 500 times: a render loop", so any future loop fails in milliseconds instead of exhausting the heap.
- Regression test "renders featured offers without a loop when the clock moves between renders": the clock advances on every read, and fewer than 50 `useResource` calls are allowed. With the old mock it fails in 131 ms on the guard; with the fix the file passes 17 of 17 in about 1 s.

**Also in that log:** `TypeError: Cannot read properties of undefined (reading 'version')` from `reviews/reject-confirm.test.tsx`. The test still passed. Its `post` mock resolved a bare review summary, while the real call parses `reviewSchema` (`{ review, body, … }`). When a slow run rendered the result before teardown, `value.review.version` crashed.
- Fixed in `app/reviews/reject-confirm.test.tsx`: the mock now resolves the whole review with `state: "rejected"`, and the test waits for the record to show "· Rejected", so that render now happens on every machine.
- With the old mock the strengthened test fails with that exact TypeError.
