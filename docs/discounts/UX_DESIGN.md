# Discounts — UX design (DISCOUNT179)

Historical design, retained for the accepted business decisions. The owner restarted implementation on 24 October. Use `DESIGN_REFRESH_2026-10-24.md` for current presentation and copy, `../redesign/reviews/DISCOUNT190_DESIGN.md` for rendered review, and `../discounts-2026-10-23.md` for qualification/release status. The earlier hold and display-expiry wording below are superseded by the refresh.

Date: 23 October 2026. Author: independent senior UI/UX designer. Status: **design settled with engineering; owner accepted all 13 default answers on 23 October 2026; implementation held** until the owner says start. HOSTED177 and CHECKOUT178 are now delivered, so re-check the checkout and receipt mockups against the current checkout UI first. The implemented UI still needs independent senior rendered review rounds to PASS (390/1280–1440, Chromium + WebKit fixtures).

Owner request: admins manage discounts per product, per category (accounts, shop, boost services) or for everything, with the old price struck through, a clear percentage and the new price. Addendum: sellers with published accounts can propose a discount from their panel, and an admin approves it.

Companion engineering design: data model, pricing rules and API (`PriceView`, `price_adjustment`, `seller_price_changes`).

## Decisions settled in review

| Topic | Decision |
|---|---|
| Precedence | One discount per line. The lowest price after floors wins, so the customer always gets the best price. Overlapping rules are allowed and the preview warns about them. Exclusions are optional. |
| Seller-owned (consignment) listings | Admin category and everything discounts never apply. Only the seller's approved discount does. PLAYORA-owned listings (staff-created and buy-first) are discounted only by admins. |
| Editing | Versioned edits are allowed on live rules. Saving re-runs the preview, shows "Orders already placed keep their price." and asks for recent verification. |
| Limits | Admin 1–50%, owner 1–90%. Seller 1–50% off the original agreed price. |
| Coupons | Never combined with a discount. Whichever gives the lower total is used, an unused code is not consumed, and the order shows one reduction line. |
| Rounding and floors | The badge always shows the server's `percent_off`. Floors are supplier cost, purchase cost and a USD 1.00 minimum total, and they clamp the discount per item rather than blocking the rule. |
| Seller requests | Take effect on approval. A live discount can be removed by the seller immediately (recent verification, no approval) because that restores the already-accepted price. Ends "Until it sells" or "On a date" (≤30 days). Requests expire after 72 h. Approve is refused while the listing is reserved, and the request closes if the account sells. |
| Custom boost | A discount live when the customer submits a request is kept for a staff quote issued within 30 days. The quote uses the better of the kept and the live discount. |
| Contracts | Checkout, receipts, history and quotes read only the saved contract (`price_adjustment`, `Lines`), never the live rules. |
| Copy | Badge "10% off", USD format, breakdown line "Discount (15%)" (or "{label} (15%)" when a customer label is set). |

## 1. Concepts and language

- **Discount**: an automatic, public price reduction with no code. This feature.
- **Coupon**: a code the customer types. Unchanged, except that it never combines with a discount.
- **Featured / limited offer**: placement on the game page only. It displays the effective (discounted) price.

Rule names are staff-only. Customers see the percentage, plus an optional customer label in breakdown lines. Funding, floors, costs, markups and seller identity are never shown publicly.

## 2. Customer price presentation

Mockups: [customer prices 1280](mockups/customer-prices-1280.png) · [390](mockups/customer-prices-390.png) · [checkout and history 1280](mockups/checkout-history-1280.png) · [390](mockups/checkout-history-390.png)

### 2.1 The price unit (shared `DiscountedPrice`)
Visual and reading order is **new price → struck original → badge**, then an optional "You save" line and end-date line.

```html
<p class="price" data-size="card">
  <span class="price-now"><span class="ui-visually-hidden">Discounted price </span>USD 40.50</span>
  <s class="price-was"><span class="ui-visually-hidden">Original price </span>USD 45.00</s>
  <span class="price-off">10% off</span>
</p>
```

- **New price.** Largest, using the surface's existing price colour (green family; accounts keep champagne `#ece0c8`). Tabular numerals. Each amount is `nowrap` so "USD" never separates from the number.
- **Original price.** About 60–65% size, muted `#b2c7ba` (≈9:1 on surface), real `<s>` with a 0.09em currentColor line. Hidden "Original price" text is included because `<s>`/`<del>` aren't reliably announced.
- **Badge "10% off".** Solid champagne fill `#e7c78a` with ink `#1d1608` (≈11:1). It is filled on purpose, so it looks unlike the outlined amber warning and red danger badges, and it carries words, so meaning never depends on colour. It is never animated. The text is always the server's `percent_off`, which can be lower than the rule when a floor clamps it.
- **"You save USD 4.50".** From `amount_off_minor`. Shown only at detail/hero size.
- **"Discount ends 31 Oct, 23:59 UTC".** Shown only when the rule's "Show the end date to customers" is on, and only on featured offers and detail pages. No countdowns, urgency copy or stock pressure.
- **No discount.** Exactly today's layout, with no empty badge slot.
- **Sizes:** `card`, `hero`, `summary`, `inline` (lists), plus `PriceLines` for breakdowns.
- **Motion.** Nothing animates. While an estimate or quantity price refreshes, the previous value dims beside "Updating…".

### 2.2 Surfaces
| Surface | Presentation |
|---|---|
| Fixed package cards (`catalog/public.tsx`) | Each variant row uses the `card` unit. |
| Custom service cards | No price exists there; an offer badge "15% off estimates". |
| Featured offers (`catalog/game-discovery.tsx`) | The price unit replaces today's bare `<del>`, with an optional end-date line. |
| Package detail | `hero` unit with "You save" and "Price is confirmed at checkout." |
| Variant `<select>` (package, shop) | Option text "Solo queue · USD 40.50 (10% off, was USD 45.00)". The selected variant's price unit is shown beside the select. |
| Custom estimate summary ("Build your next climb") | `summary` unit. Breakdown: pre-discount lines, Subtotal, "Discount (15%) −USD 11.25", Estimated price. The live region announces once per settled estimate. Note: "Provisional price. Our team confirms the final quote before you pay. Request your quote while this discount runs and we keep it on any quote we send within 30 days." |
| Shop card (`shop/public.tsx`) | Current full-image card with bold exact price or honest range, corresponding struck original and actual badge. No "From" label. Mixed endpoints each keep their own original/percentage; see the 24 October refresh specification. |
| Shop review and summary | Quantity changes call the public price endpoint, with states "Updating price…" and "Price unavailable. Try again.". Reserve is disabled until a price is loaded. The summary shows the unit plus lines "5 × USD 2.00" and "Discount (15%)". |
| Account card and detail (`resale/account-presentation.tsx`) | Champagne `card` unit under "Total price". "Includes 5% buyer commission" is unchanged. |
| Account breakdown and purchase review (`resale/commission-fields.tsx`, `resale/market.tsx`) | Account price · Buyer commission (5%) · Discount (10%) · Total to pay (struck regular total above the new total). |
| Checkout "Review payment" (`payments/checkout.tsx`, HOSTED177) | `PriceLines` built from the contract: Price, one reduction line, **Agreed price**, then "You saved USD 11.25." before the hosted handoff sentence. Fees, window, consent and **Go to payment** are unchanged. |
| Order agreement and receipts (`orders/parts.tsx`, `shop/delivery.tsx`) | Contract lines only, plus "This is the price you accepted on {date}. Later price or discount changes don't affect it." |
| Order lists (`orders/list.tsx`, customer workspace) | "Accepted total · USD 63.75" with an inline "15% off" tag when the contract has a `price_adjustment`. No struck price in lists. |
| Staff quote editor (`orders/quote-editor.tsx`) | Read-only "Order discount: 15% (kept from the request until {date})". The customer quote preview shows the discount line. |

### 2.3 Coupons with a discount
- **Empty code field while a discount runs.** Hint: "Codes don't combine with discounts. We use whichever gives the lower price."
- **Discount wins.** Polite status, not error-red: "Your 15% discount is a better price, so CLIMB5 wasn't used. You can keep the code for another order." The breakdown shows only "Discount (15%)".
- **Coupon wins.** "CLIMB20 gives a better price than the 15% discount, so we used the code." The breakdown shows only "Coupon CLIMB20", and the summary unit has no discount badge.

### 2.4 Accessibility
- Hidden "Discounted price"/"Original price" labels.
- The badge is text.
- Option text spells out the discount.
- No new live regions except the existing estimate summary.
- 44 px targets.
- No horizontal page scroll at 390 px; all mockups were checked by script.
- No new motion.

## 3. Admin discount manager

### 3.1 Navigation and list
Mockups: [list 1280](mockups/admin-list-1280.png) · [390](mockups/admin-list-390.png)

- **Navigation.** Manage → **Discounts** (`/admin/discounts`, icon `↓`), directly above Coupons. An amber count pill with hidden "seller requests" appears while requests wait.
- **Heading.** "Discounts" with the line "Lower prices for one item, a category or everything. Orders already placed keep their price." Primary action **New discount**.
- **Tabs** (URL-backed, filters kept on return):
  - **Active**: status active, live phase.
  - **Scheduled**
  - **Paused**
  - **Ended**: ended manually, or expired, which reads "Ended automatically".
  - **Drafts**
  - **Seller requests**
  - Archived rules sit behind "Show archived".
- **Table** (`TableRegion`): Discount (name, last editor/date), Applies to, Off (champagne %), Runs ("Ends in N days" when ≤14 days), Items ("N get a better discount elsewhere"), Status, and a named "Open {name}" link. At ≤720 px it becomes cards.
- **States.** Loading: `Skeleton` "Loading discounts…". Empty per tab: "No active discounts" + "Create one to lower prices for one item, a category or everything.". Error: "Discounts didn't load." + **Try again**, with filters kept.

### 3.2 Create and edit
Mockups: [editor 1280](mockups/admin-editor-1280.png) · [390](mockups/admin-editor-390.png)

The FORMS172 field system is used throughout, in two columns, collapsing to one at ≤639 px.

1. **Name** ("Staff only."), **Customer label (optional)** ("Shown in price breakdowns, up to 40 characters."), **Discount** with a `%` suffix.
   - Administrator hint: "1–50%. Above 50% needs the owner."
   - Owner hint: "1–90%."
   - Administrator error: "Discounts above 50% need the owner. Enter 50 or less."
2. **Applies to**: radio cards **Specific items** / **A category** / **Everything**.
   - **Specific items.** Searchable picker, one kind per rule, up to 50: boost packages, custom services, shop products, PLAYORA-owned accounts. Seller-owned listings appear disabled with "Seller account — the seller sets its discount".
   - **A category.** Segmented control: Boost services / Shop / Accounts. Hints:
     - "Boost services: fixed packages and custom estimates."
     - "Accounts: PLAYORA-owned accounts only. Seller accounts use their own discounts."
   - Optional **Game** (default "All games").
   - Optional **Exclude items** for category and everything rules (up to 100, removable chips).
3. **Schedule.**
   - Starts: **Now / Later**.
   - Ends: **No end date / On a date**, with the time zone in the hint.
   - **Show the end date to customers**: enabled only when an end date is set; off by default.
4. **Preview** (live, server-computed, paged).
   - Tiles: **Discounted by this · Limited by a floor · Better discount elsewhere · Not included**.
   - Callout: "Customers always get the lowest price. One discount per item; where another discount is better, that one applies instead. Exclude items above to keep them at full price."
   - Overlap warning: "Overlaps with N running discounts." with the rule names and **Show overlapping items**.
   - When the rule wins nowhere: "This discount doesn't lower any price right now."
   - Table columns **Item · Regular · Customers pay · Result**. Possible results:
     - "20% off" (this rule wins).
     - "Better: {rule} N%".
     - "N% off · Limited: supplier cost / purchase cost / USD 1.00 minimum" (from the staff-only `floor_reason`).
     - "Not included · Excluded / Seller account / Item unavailable".
5. **Actions bar**: **Cancel · Save draft · Start discount** ("Schedule discount" when it starts later; "Save changes" when editing). Every state change asks for recent verification.

**Editing a live rule.**
- Any field can change, and each save creates a revision.
- Saving changes to the percent, scope, items or exclusions re-runs the preview and shows "This changes live prices now. Orders already placed keep their price." above Save.
- A version conflict shows "This discount changed since you opened it. Review the latest version." with **Load latest**. The unsaved form is kept (`useRecordDraft`).

**Record actions** (on `/admin/discounts/:id`, all recent-verification):

| Status | Actions |
|---|---|
| Active | **Pause**, **End now** |
| Paused | **Resume**, **End now** |
| Scheduled | **Start now**, **Pause** |
| Drafts / Ended | **Archive** |
| Any | **Duplicate** |

**End now** confirmation: "End {name} now? Prices return to normal straight away. Orders already placed keep their price."

**Activity** lists each revision (field old → new, staff member, time). Automatic start and end are attributed to the system.

### 3.3 Discounts inside existing editors
Shown at the bottom of the [list mockup](mockups/admin-list-1280.png).

- **Where.** Catalog package editor, shop product editor ("Variants and prices") and the PLAYORA-owned account editor.
- **With a discount.** A champagne strip: offer badge, "{rule} · {scope} · until {date}. Customers pay USD 38.25 instead of USD 45.00." and **Manage discount**.
- **When clamped.** The strip reads "Shop week (15%) · limited to 6% by supplier cost.", followed by "Supplier items never sell below cost; the discount shrinks automatically when the cost rises."
- **Without a discount.** "No discount on this item." and **Add a discount**, which opens a new rule with this item preselected.
- **Base price edits** update the discounted price automatically. Discounts never create catalog drafts or publications.
- **Lists.** Shop product rows and PLAYORA-owned inventory rows get an offer badge "15% off". Consignment inventory rows get an info badge "Discount request" while a seller request waits.

### 3.4 Seller discount requests (admin)
Mockups: [review 1280](mockups/admin-seller-review-1280.png) · [390](mockups/admin-seller-review-390.png)

- **Queue.** The **Seller requests** tab, plus a banner in the account inventory record and the admin sale workspace: "Discount request waiting · 10% · Review".
  - Columns: Listing, Asked %, Buyer pays now → new, Seller payout now → new, Sent ("Expires in N h"; "Reserved — on hold").
  - Each row has a named **Review** link.
- **Review page.** Eyebrow "Seller discount request" and the listing title. Badges *Waiting for review · Seller consignment*, plus sent and expiry times. **Open listing record**.
  - **What changes.** Rows Buyer pays · Listing price · Seller payout · Payout amount (exact USDT and network at the agreement rate) · PLAYORA commission. Columns Now · If approved · Change; Change is hidden at ≤720 px. A footnote states the seller's consent time and that approval amends their agreement while the original stays on record.
  - **Customers will see.** The real account price block.
  - **Decision.** **Approve discount** (primary), or **Reject**, which reveals a required **Reason for the seller** (10–300 characters; "Add a reason for the seller.") and the destructive **Reject request**. Both ask for recent verification. "Approval updates the public price and the seller payout immediately."
  - **Reserved.** Approve is disabled with "A buyer reserved this account. Decide after the reservation ends."; Reject stays available.
  - **Sold or changed.** The request shows Closed with no actions.

## 4. Seller: Set a discount (consignment listings)

Mockups: [seller 1280](mockups/seller-discount-1280.png) · [390](mockups/seller-discount-390.png)

**Where.** `/sell/:id` Account sale → **Overview** gets a **Price** card ("Buyers pay", "Your payout after commission"). It appears only for the seller's own published consignment listing; it is mirrored in **Sale agreement**, and the "Your account sales" list shows a state badge.

**Set a discount** opens an inline panel below the card. It is not a modal, because the form is long, carries consent, and must not stack under the verification dialog. Focus moves to the panel heading, and Cancel returns focus to the button.

1. "PLAYORA reviews it first. Your price doesn't change until it's approved."
2. **Discount**: chips 5/10/15/20% (`aria-pressed`) plus "Or enter a percentage" ("1–50% off your original price of USD 200.00."; error "Enter a whole number from 1 to 50.").
3. **Ends**: **Until it sells** (default) / **On a date**, with the hint "A date can be up to 30 days away. You can remove the discount any time."
4. **If approved** (server preview): Buyers pay, Your listing price, Seller commission (10%), **Your payout** (now struck → new, with hidden "Now"/"If approved"). Below it: "You receive 162.000000 USDT on BNB Smart Chain, at your agreement's exchange rate. Buyers see '10% off' for up to 30 days; after that the lower price stays without the discount label."
5. **Consent** (required): "I agree to sell this account for USD 180.00 and receive USD 162.00 after commission if PLAYORA approves." Changing the percentage unticks it. Error: "Confirm the new price to continue."
6. **Send for approval** (recent verification) and **Cancel**.

**Discount card states** (one request at a time; the card replaces the button):

| State | Badge | Copy | Action |
|---|---|---|---|
| Waiting | warning "Waiting for review" | "10% off until it sells. Buyers would pay USD 189.00; your payout would be USD 162.00. Sent 23 Oct. Expires 26 Oct, 14:05 if not reviewed." | **Withdraw request** |
| Live | offer "10% off" + positive "Live" | "Buyers pay USD 189.00 (was USD 210.00). Your payout: USD 162.00. Approved 23 Oct. Shown as a discount until 22 Nov." | **Remove discount**, then the confirmation "Remove your discount now? Buyers will pay USD 210.00 again and your payout returns to USD 180.00. No approval needed." with **Remove discount** / **Keep discount** (recent verification) |
| Not approved | danger "Not approved" | "PLAYORA: "{reason}"" + "Your price stays USD 210.00." | **Set a new discount** |
| On hold | info "On hold" | "A buyer reserved this account at USD 210.00. If the reservation ends, we'll review your request. If it sells, your payout follows your agreement." | **Withdraw request** |
| Closed (sold) | neutral "Closed" | "Sold at USD 210.00 before review. Your payout stays USD 180.00." | — |
| Closed (changed) | neutral "Closed" | "The listing changed after you sent this request. Your price stays USD 210.00. Set a new discount if you still want one." | **Set a discount** |
| Ended | neutral "Ended" | "Your 10% discount ended on 30 Oct. Buyers pay USD 210.00; your payout is USD 180.00." | **Set a discount** |
| Expired | neutral "Expired" | "Your 10% request wasn't reviewed within 72 hours. Your price stays USD 210.00." | **Set a discount** |
| Withdrawn | neutral "Withdrawn" | "You withdrew your 10% request on 23 Oct. Your price stays USD 210.00." | **Set a discount** |

If a buyer reserves a listing whose discount is live, the card adds "A buyer reserved this account at USD 189.00." and Remove is disabled with that reason. Activity records each event. PLAYORA-owned listings have no seller flow.

## 5. Components and files (implementation plan)

**New**
- `frontend/app/ui/price.tsx` + `price.css`: `DiscountedPrice`, `PriceLines`, `discountOptionLabel()`. Consider moving `minorDisplay` to `ui/money.ts` without changing its behavior.
- `StatusBadge` tone `offer` in `ui/primitives.tsx`/`primitives.css`.
- `frontend/app/discounts/`: list, editor, scope picker, preview, record actions, activity, seller requests, request review, model, css, and a reusable `discount-row.tsx` for product editors.
- `frontend/app/submissions/seller-discount.tsx`.
- Routes `/admin/discounts`, `/admin/discounts/new`, `/admin/discounts/:id` and `/admin/discounts/requests/:id`, plus the nav item in `admin/shell.tsx`.

**Modify**
- Catalog: `catalog/public.tsx`, `catalog/game-discovery.tsx`, `catalog/price-estimate.tsx`, `catalog/dynamic-form.tsx` (summary and coupon status), and `catalog/admin.tsx` package editor (discount row).
- Shop: `shop/public.tsx`, `shop/list.tsx`, `shop/editor.tsx`/`shop/fields.tsx`, `shop/price-alerts.tsx` ("on sale −N%" info) and `shop/delivery.tsx`.
- Accounts: `resale/account-presentation.tsx`, `resale/commission-fields.tsx`, `resale/market.tsx` and `resale/inventory.tsx`.
- Seller panel: `submissions/workspace.tsx` and `submissions/pages.tsx`.
- Checkout: `payments/checkout.tsx`, after HOSTED177 is committed.
- Orders: `orders/parts.tsx`, `orders/list.tsx`, `orders/customer-workspace.tsx` and `orders/quote-editor.tsx`.

**Tests**
- Component tests for each consumer, covering the discounted and undiscounted states and the screen-reader text.
- Fixture browser cases at 390 and 1280/1440.

## 6. Server facts the UI relies on (all server-computed)

| Surface | Facts |
|---|---|
| Every public price (`PriceView`) | `currency`, `list_minor`, `amount_minor`, `discount {percent_off, amount_off_minor, label, ends_at (only with the show flag), token}`. `discount` is null when there's no saving. |
| Custom estimate | `list_amount_minor`, `sale`, sale line, the kept-discount expiry for the quote note |
| Shop quantity | public price endpoint per variant and quantity |
| Contracts, receipts, history | `SubtotalMinor`, `AmountMinor`, `price_adjustment {percent_off, amount_off_minor, label}`, `Lines` |
| Coupon check | which reduction was used, and whether the code was unused because the discount was better |
| Admin preview | per item `list_minor`, `final_minor`, `percent_off`, `winning`, staff-only `floor_reason` (`supplier_cost` / `purchase_cost` / `minimum_total`), overlap list, counts |
| Admin list and record | status and derived phase, scope summary, percent, window, item counts, editor and version, revisions |
| Seller and admin request views | buyer total, base, fee, net (USD) now/new, exact crypto amount, network, end choice, `expires_at`, reservation/sale state, decision note, consent time |

## 7. Copy deck

**Customer**
- Badges and price lines: `10% off` · `Up to 15% off` · `15% off estimates` · `You save USD 4.50` · `Discount ends 31 Oct, 23:59 UTC` · hidden `Discounted price ` / `Original price ` · `Discount (15%)` · `Agreed price` · `You saved USD 11.25.`
- Variant option: `Solo queue · USD 40.50 (10% off, was USD 45.00)`
- Custom estimate: `Request your quote while this discount runs and we keep it on any quote we send within 30 days.`
- Coupons: `Codes don't combine with discounts. We use whichever gives the lower price.` · `Your 15% discount is a better price, so CLIMB5 wasn't used. You can keep the code for another order.` · `CLIMB20 gives a better price than the 15% discount, so we used the code.`
- Shop quantity: `Updating price…` · `Price unavailable. Try again.`
- Receipts: `This is the price you accepted on {date}. Later price or discount changes don't affect it.`

**Admin**
- Page and fields: `Discounts` · `New discount` · `Staff only.` · `Customer label (optional)` · `1–50%. Above 50% needs the owner.` · `Discounts above 50% need the owner. Enter 50 or less.`
- Scope: `Specific items` · `A category` · `Everything` · `PLAYORA-owned accounts only. Seller accounts use their own discounts.` · `Seller account — the seller sets its discount` · `Exclude items (optional)`
- Schedule: `Show the end date to customers`
- Preview: `Customers always get the lowest price.` · `Overlaps with N running discounts.` · `This discount doesn't lower any price right now.` · `Better: {rule} N%` · `Limited: supplier cost` · `Limited: purchase cost` · `Limited: USD 1.00 minimum` · `Not included`
- Editing: `This changes live prices now. Orders already placed keep their price.` · `Save draft` · `Start discount` · `Schedule discount` · `Save changes` · `Pause` · `Resume` · `End now` · `Archive` · `Duplicate`
- Product editors: `No discount on this item.` · `Add a discount` · `Manage discount`
- Errors: `Discounts didn't load.` · `Try again`
- Validation: `Enter a name.` · `Choose what this discount applies to.` · `Choose at least one item.` · `Choose a category.` · `Choose an end after the start.` · `Choose an end in the future.`

**Requests (admin)**
- Page: `Seller discount request` · `Waiting for review` · `What changes` · `Customers will see`
- Decision: `Approve discount` · `Reject` · `Reason for the seller` · `Add a reason for the seller.` · `Reject request`
- Reserved: `A buyer reserved this account. Decide after the reservation ends.`

**Seller**
- Form: `Set a discount` · `PLAYORA reviews it first. Your price doesn't change until it's approved.` · `Until it sells` · `On a date` · `If approved` · `Your payout`
- Actions: `Send for approval` · `Withdraw request` · `Remove discount` · `Keep discount`
- Card states: as in the §4 table.

## 8. Owner decisions (UI-affecting, decided 23 October 2026)
The owner accepted all 13 default answers (full list in `IMPLEMENTATION_PLAN.md` §5). The UI-affecting ones:
1. PLAYORA does not fund discounts on seller accounts; they stay excluded from admin discounts.
2. Staff choose end dates; struck "was" prices are recommended for at most 30 days (legal review still suggested).
3. Seller notifications: no new email; in-app activity plus the existing seller notification.
4. The optional per-game restriction on category and everything rules is kept.

## Mockup sources
Static HTML mockups are in [`mockups/src/`](mockups/src/). Design tokens are copied from the app CSS into `mock.css`, and the pages are rendered with Playwright at 1280 and 390 px. They are illustrations, not application code.
