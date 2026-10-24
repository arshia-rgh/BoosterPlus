# DISCOUNT179 — Discount manager: engineering design

Historical design, retained for the accepted business decisions. The owner restarted implementation on 24 October. Current corrections and qualification are recorded in `ENGINEERING_REFRESH_REVIEW_2026-10-24.md`, `FINAL_ENGINEERING_REVIEW_2026-10-24.md` and `../discounts-2026-10-23.md`; these supersede conflicting implementation details and the earlier hold below.

Date: 23 October 2026. Independent senior software engineer design, cross-reviewed with the senior UI/UX designer and settled by the moderator.
Status: **final design; implementation not started.** The owner accepted all 13 default answers on 23 October 2026 (see `IMPLEMENTATION_PLAN.md` §5, "Owner decisions"). Implementation begins only after the owner explicitly says to start; HOSTED177 and CHECKOUT178 are now delivered, so re-check this design against the current checkout code first. See `IMPLEMENTATION_PLAN.md` in this folder for stages, tests and release.

Owner requests (23 October 2026):
- "Admin can manage discount, per product, or apply to all or apply to specific category (accounts, shop, boost services) with good ui that line on old price and with nice ui the discount percentage and write new discounted price, so we need a very good discount manager for this."
- "for seller who have account/s published for sell, they should also be able to go to panel and click on their published account and can set discount, for these admin should accept that discount and will be done".

---

## 1. Summary

- **Discounts** are a new, automatic, code-less, public, scheduled, percentage price reduction. Admins create them for one or more items, for a category (boost services, shop, accounts) or for everything, optionally limited to games. They sit beside the unchanged **coupons** (customer-entered codes) and **featured offers** (placements only).
- One pure pricing function computes every discounted price on the server. Customers see the struck original price, a "10% off" badge and the new price. The browser never computes a price.
- Each line gets **exactly one** reduction, never stacked. The customer gets the **lowest resulting price**, after floors. If a coupon applies, it competes with the discount on the same terms.
- The discount is captured in the immutable contract when the customer commits (package order, account or shop reservation, admin quote). It never changes releases, contracts, quotes, receipts or history. The NOWPayments hosted invoice (HOSTED177) charges the contract total unchanged.
- **Seller discounts:** sellers with published consignment listings request a discount (1–50% off their original agreed price) from their panel. An admin approves it with recent verification before it applies. The seller can remove a live discount on their own. Admin category and everything discounts do not touch seller-owned listings.
- Schema: one forward-only migration **000051** (`discounts`, `discount_revisions`, `seller_discounts`, plus an `account_listings` ordering key). No change to payments code paths beyond reading the contract total that already exists.

## 2. Current system (evidence)

| Area | Behaviour today | Evidence |
|---|---|---|
| Coupons | Code-gated, versioned, claim-limited (`coupon_claims` held → redeemed/released), percentage or fixed. Categories `boosting`/`account_resale`, but only boosting contracts call them. | `backend/migration/000007_coupons.sql`; `backend/internal/catalog/coupon_model.go:14-136`; `coupon_contract.go:21-83`; `orders/store.go:335-353`; `orders/quote_preview.go:62-78`; `orders/quotes.go:154-158`; `payments/settlement.go:92,146` |
| Promotions | Featured placements inside a catalog release (≤12; package/account/shop/news). They are never a price source. A strike-through appears only when a package promotion is bound to a coupon. Shop/account promotions reject coupons. | `catalog/promotions.go:15-37,138-148`; `promotion_projection.go:17-159`; `frontend/app/catalog/game-discovery.tsx:111-120` |
| Package prices | Immutable in the published catalog release. | `catalog/model.go:122-135` |
| Custom boost | Indicative estimate → admin quote → customer accept → contract. | `catalog/pricing.go:62-75`; `orders/quotes.go` |
| Accounts | Buyer total = base + half-up 5% (`BuyerPrice`). Seller net = base − 10%, in exact crypto at the accepted rate, rounded up (`SellerPrice`). Reservation binds release + expected amount. | `accountpricing/price.go:56-103`; `resale/reservations.go:70,107,154` |
| Seller payout | One obligation per accepted offer, created at acceptance for every model. Its amount is re-checked against offer terms. Consignment eligibility needs a sold listing, a settled contract and an acknowledged delivery. | `resale/offers.go:52-58`; `payments/seller_payouts.go:24-66,129-200`; unique `money_transfers.seller_offer_payout` |
| Shop | Manual: exact `Total(variant, qty)`; purchase snapshot re-validates it. Supplier: fresh quote → markup → 2-minute quote → purchase binds that amount. | `shop/model.go:191-205`; `shop/reserve.go:92-147`; `shop/purchase_model.go:45-47`; `shop/supplier_quote.go:102-136`; `supply/purchases.go:135-148,211-222` |
| Checkout (HOSTED177) | Invoice amount = contract `amount_minor`, USD only. | `payments/checkout.go:83,98`; `payments/invoice.go:70` |
| Public caching | Public JSON is `no-store`, so read-time projection is safe. | `catalog/http.go:166`; `httpapi/http.go:78` |
| Schema | Production schema 50. HOSTED177 adds no migration. | `database/schema.go:11`; `docs/hosted-checkout-2026-10-23.md` |

## 3. Architecture

- A new package, `backend/internal/discounts`, owns:
  - the rule model and validation;
  - the pure arithmetic (`Apply`, `AccountApply`);
  - bounded rule resolution;
  - the admin store, revisions and audit;
  - preview, the effective-discount read and HTTP handlers.
- `discounts` imports only `ent`, `identity` and `accountpricing`. Callers pass a `Target` descriptor plus authoritative price facts, so there is no cycle with `catalog`, `orders`, `shop` or `resale`.
- Callers invoke it exactly where they already compute authoritative prices:
  - catalog public read and estimate;
  - package order creation;
  - custom order creation and admin quotes;
  - account listing read and reservation;
  - shop read, quantity price, manual reservation and supplier quote.
- Coupons are not extended. They are code-gated, claim-counted and boosting-only, and changing them into codeless public rules would alter every existing claim path. Discounts reuse the coupon conventions: `big.Rat` minor-unit math, versioned row plus append-only revisions, `StaffTransaction(…, true, …)`, `record()` audit and the `Commercial` snapshot.
- Promotions keep their meaning. Their projection reads the same pricing, so featured cards show the effective price and badge.

## 4. Discount rules

### 4.1 Definition

```
Definition {
  name           string            // staff only, 1–100 characters
  percent        int               // whole percent 1–90 (admin ≤ 50, owner ≤ 90; server-enforced)
  scope          "all" | "category" | "items"
  category       "boost" | "shop" | "accounts"      // scope = category
  games          []game_id                          // optional, ≤ 40, for all/category
  items          []Target                           // scope = items: 1–50
  exclusions     []Target                           // optional, all/category only, ≤ 100
  starts_at      time (explicit offset)
  ends_at        *time (exclusive) | null
  show_end_date  bool                               // customer end date only if true and ends_at set
}
Target = {kind:"package",         game_id, package}      // all variants of a fixed package
       | {kind:"boost_service",   game_id, service}      // custom estimates and quotes for that service
       | {kind:"shop_product",    product_id}            // all variants
       | {kind:"account_listing", listing_id}            // PLAYORA-owned listings only
```

- **Categories:**
  - `boost`: fixed packages and custom-boost estimates and quotes.
  - `shop`: manual and supplier-bound shop products.
  - `accounts`: PLAYORA-owned listings only (`origin` `playora` or `buy_first`).
  - `all`: the three, with the same account restriction.
- **Seller-owned listings are never targets** (`origin = consignment`). The server rejects them as items, and category/all rules skip them. Their only discount is an approved seller discount (§8).
- Targets bind stable identities, never release IDs. Re-publication and PRICESYNC174 repricing keep the discount. A target that no longer resolves is reported as `unresolved` in admin and ignored publicly.
- **Bounds:** ≤ 200 non-archived rules. Public resolution loads only live rules (`status='active' AND starts_at<=now AND (ends_at IS NULL OR ends_at>now)`) with one indexed query per request, memoised for the request.

### 4.2 Status, phase, versioning, editing

- **Stored status:** `draft` → `active` ⇄ `paused`. `active` or `paused` → `ended` (end now). `draft`, `paused` or `ended` → `archived` (terminal; hidden by default).
- **Phase, derived at read and never stored:** `scheduled`, `live` or `expired`. Only `active` + `live` rules change prices.
- **Editing:** every field is editable in every non-archived status, including live rules, with versioned edits. Every save or state change increments `discounts.version` and appends `discount_revisions` (action, actor, full definition).
  - **Preview hash:** saving or activating a rule that is or would be live requires the `preview_hash` from the latest server preview of exactly that definition. The UI shows "This changes live prices now. Orders already placed keep their price."
  - **Duplicate:** a UI action that pre-fills a new draft.
- **Activity:** automatic start and end are derived from the dates (system actor), not stored events.
- **Conflicts:** optimistic `version`; a mismatch returns 409 and the form keeps its draft.

### 4.3 Precedence and stacking

1. For each line, the server evaluates every applicable live rule (items, category, all), respecting `games` and `exclusions`. It applies floors (§5.3) to each candidate and **picks the lowest final price**. Ties go to the larger configured percent, then the more specific rule (items > category+games > category > all+games > all), then the oldest rule ID.
2. **Never stacked.** One discount per line, or one coupon (rule 3), or one seller discount (§8).
3. **Coupons (boosting only).** The server computes the best automatic discount and the coupon on the list subtotal, and applies the lower total. If the discount wins, no coupon claim is created and coupon limits are not consumed. The response reports `coupon_outcome: "applied" | "discount_better"`, which the UI renders with the designer's copy. The coupon minimum subtotal is checked against the list subtotal.
4. **Overlaps are allowed.** The save preview lists every other live or scheduled rule touching the same items, and each item shows which rule wins and why.
5. **Seller-owned listings.** PLAYORA rules do not apply. The owner decided on 23 October 2026 that PLAYORA does not fund discounts on seller accounts from its own commission. If that changes later, the extension floors those discounts at the seller's effective net payout in USD.

## 5. Arithmetic

### 5.1 General lines (packages, custom, shop)

`Apply(original, percent, floor) → (final, amount_off, percent_off, floor_reason)` on integer minor units:

- `amount_off = ceil(original × percent / 100)`, rounding **in the customer's favour**, deliberately unlike catalog half-up. The advertised percent is therefore always true. For `original > 100` cents, `floor(100 × amount_off / original) = percent` exactly.
- `final = max(original − amount_off, floor)`. If `final ≥ original`, there is no discount and nothing is shown.
- `percent_off` (public) = `floor(100 × (original − final) / original)`, computed by the server and never overstated. It equals the configured percent unless a floor applied.
- **What the original is, per surface:**
  - packages: the variant amount;
  - custom estimates: the rounded estimate in cents;
  - custom quotes: the admin's quoted amount;
  - manual shop: `unit × quantity`, discounted once on the line total;
  - supplier shop: the fresh `CustomerPrice` total.

### 5.2 Accounts (PLAYORA-owned listings and seller discounts)

The discount comes off the account base, and the 5% buyer commission is charged on the discounted base, so the published commission rule stays literally true:

- `T = BuyerPrice(B).Total`, target `T* = T − ceil(T × p / 100)`.
- `B'` = the largest base with `BuyerPrice(B').Total ≤ T*`. The search starts at `floor(T* × 100 / 105)` and adjusts by single cents.
- `final = BuyerPrice(B').Total`. The breakdown is `base B`, `discount B − B'`, `buyer commission fee(B')`, `total final` (struck `T`).
- The badge is `floor(100 × (T − final) / T) ≥ p`, so it is never overstated.
- If a floor binds, the smallest `B'` whose total is at or above the floor is used.

### 5.3 Floors and minimum (`floor_reason`, staff-only)

| Item | Floor | `floor_reason` |
|---|---|---|
| Supplier shop product | Fresh supplier total cost, rounded **up** to cents, at quote. Projection uses the last known cost from `supplier_prices` / `supplier_price_reviews`. | `supplier_cost` |
| Buy-first account | Accepted seller `NetMinor` of its buy-first offer (what PLAYORA paid) | `purchase_cost` |
| Every discounted line | USD 1.00 (100 cents). Items priced ≤ 100 cents are never discounted. | `minimum_total` |

Floors clamp; they never block a save and never sell below cost. The preview reports "Limited by …". If a fresh supplier cost raises the floor after display, the customer sees the higher (still correct) price in the 2-minute quote before accepting.

## 6. Capture and lifecycle

| Surface | Captured | Binding | After a rule changes or ends |
|---|---|---|---|
| Fixed package | `orders.Store.Create` contract | Client sends `expected_amount` and `expected_discount` (opaque token `"<id>:<version>"` or `""`). A mismatch gives the existing 409 "price changed". | Contract honoured until its 48h expiry. A retired contract re-prices. |
| Custom request | At `Create` (custom), the best live rule for (game, service) is recorded in the order's estimate snapshot as `discount_lock {discount_id, version, percent, recorded_at}` (no migration). | — | Lock valid 30 days from the request |
| Admin custom quote | `quoteCommercial`: original = admin amount. It applies the better of the recorded lock (if ≤ 30 days old) and the best live rule, then the coupon best-of. The quote preview shows it; staff cannot drop it. | Quote snapshot | Issued quote honoured until quote expiry (no re-check; no usage limits) |
| PLAYORA-owned account | `resale.Reserve` | `expected_amount` (final) and `expected_discount` | Honoured for the reservation/contract window |
| Seller-owned account | `resale.Reserve` with a live seller discount (§8) | Same | Same; the seller payout follows the captured discount (§8.4) |
| Manual shop | `shop.Reserve`. The purchase snapshot keeps the **list** amount, so `purchase_model.go:45-47` stays valid; the contract carries the final amount plus the adjustment. | `expected_amount` and `expected_discount` | Reservation window |
| Supplier shop | `QuoteSupplier` applies the discount after `CustomerPrice`. `supplier_quotes.amount_minor` = final. `ReserveSupplier` and `supply.Purchaser` bind it unchanged. | Quote ID | 2-minute quote |
| Checkout / hosted invoice | No change: invoice `price_amount` = contract `amount_minor` | Contract | — |
| Refunds | Receipt-backed caps already use paid amounts | Receipts | — |

Invariant: a discount is never added to or removed from an existing contract or issued quote. Releases are never mutated by discounts.

**Contract snapshot.** `orders.Commercial` gains:

```
PriceAdjustment {
  source            "staff" | "seller"     // staff-only: customer projection omits it
  discount_id       string                 // discounts.id or seller_discounts.id (staff-only)
  discount_version  int                    // staff-only
  percent_off       int
  original_minor    string
  amount_off_minor  string
  floor_reason      string                 // staff-only
}
AccountDiscounted *accountpricing.Buyer    // accounts: discounted base, fee and total
```

- `SubtotalMinor` = original and `AmountMinor` = final.
- `Lines` gain `{key:"discount", label:"Discount (15%)", amount_minor:"-X"}`.
- `AccountPrice` (the original buyer snapshot) and the coupon `Discount` are unchanged.
- The customer `ContractView` serializer strips the staff-only fields, so seller attribution never reaches buyers.
- `orders.ListPrice` gains `discount_percent_off?` for list tags.

## 7. Authorization and audit

| Action | Capability | Recent verification | Audit (`auth_audit`) |
|---|---|---|---|
| List, read, preview, effective, history | `admin` | no | — |
| Create, save, activate, pause, resume, end, archive | `admin`; `owner` when percent > 50 | **yes** | `discount.created/updated/activated/paused/resumed/ended/archived` with `{revision}` |
| Seller: preview | `account`, owner of a consignment listing | no | — |
| Seller: submit request, remove live discount | same | **yes** (`identity.RecentTTL`, as in offer acceptance `resale/offers.go:207-209`) | `seller_discount.requested`, `.removed` |
| Seller: withdraw pending request | same | no | `seller_discount.withdrawn` |
| Staff: approve / reject | `admin` | **yes** (as in `ProposeOffer`, `resale/offers.go:93`) | `seller_discount.approved`, `.rejected`; `seller_offer_events` action `discount_approved` |
| Settlement amendment | system (payment settlement transaction) | — | money-transfer event `amount_amended`; audit `seller_discount.settled` |

Every POST carries a UUID `request_key` plus a server `RequestDigest` (idempotent) and an optimistic `version`.

## 8. Seller discounts (consignment listings)

### 8.1 Eligibility

- The signed-in customer must be the `seller_id` of an `origin = consignment` listing.
- Requests are allowed while the listing is `published`.
- One pending request and one live discount per listing at a time.
- Percent is 1–50 off the **original agreed base** `B0` (the accepted consignment offer's `Commission.BaseMinor`), never compounded.
- End: "Until it sells" (default, `ends_at = null`) or "On a date", which must be at least one hour and at most 30 days ahead.

### 8.2 Exact figures (server preview; the seller consents to them)

- `T0 = BuyerPrice(B0).Total`. `B'` and the final buyer total follow §5.2.
- `B' ≥ 100` cents.
- Seller fee, net and crypto: `SellerPrice(B', rate, rate_source, quoted_at)` **using the original agreement's conversion basis**. This is deterministic and needs no new FX quote; it is validated with `Seller.Valid` (`accountpricing/price.go:99-103`).
- Payout asset and network come from the accepted terms.
- Stored data: original base and total, new base, fee and total, `percent_off`, seller fee, net USD, exact crypto amount, currency, network, rate basis, a consent text version and a `preview_hash` (digest over listing, release, offer version and figures). The hash must be echoed on submit; any drift returns 409.

### 8.3 Lifecycle

**Stored states:** `pending`, `approved`, `rejected`, `withdrawn`, `removed`, `closed`, `expired`.

**Derived views:**
- `on_hold`: pending while the listing is reserved.
- `live`: approved, not removed, `ends_at` unset or in the future, listing published or reserved.
- `ended`: approved and the end date has passed.

**Expiry** is 72 hours of reviewable time. Start with `created_at + 72h`, then add the merged reservation intervals that began before that deadline, clipped to the request lifetime. Time already spent waiting for review is never reset; a reservation begun after expiry cannot revive a request. Active holds pause the remaining time. Staff queue/count reads reconcile expired or closed requests transactionally, clearing their pending-listing occupancy. This corrects the earlier restart formula during the 24 October refresh.

**Closed:** if the listing sells, or its release or offer version changes while the request is pending.

**Approve** (admin, recent verification) re-checks, in one transaction:
- the request is pending and not expired;
- the listing is `published` (approval while reserved is refused with "On hold");
- the listing's `current_release` and offer version equal the request's;
- the offer is still accepted;
- the end date, if any, is still in the future.

Then it marks the request approved and live, replacing any previous live seller discount (that one becomes `removed`, reason `replaced`). It writes seller-offer and submission events, sends the existing `submission_seller` notification and records audit. It also refreshes the listing's browse key and calls `availabilityevents.Changed`. **No listing release is published and no payout record changes at approval.**

**Reject** needs a reason of 10–300 characters, shown to the seller, and notifies them. **Withdraw** is allowed while pending.

**Remove** (seller, recent verification, no admin approval): live → `removed`. The price returns to the already-accepted agreement immediately and nothing financial is written. A buyer who already reserved keeps the captured price. The UI disables Remove while reserved for clarity; the server permits it because it is safe.

### 8.4 Capture and payout

- **Reservation.** `resale.Reserve` applies a live seller discount: final total per §5.2, with `PriceAdjustment{source:"seller", discount_id}` and the discounted buyer snapshot. Seller figures stay in the immutable approved `seller_discounts` row; they are never copied into the buyer-visible contract.
- **Settlement.** `resaleevents.Allocate` (`resaleevents/inventory.go:20-43`, already inside the payment settlement transaction) finds a seller adjustment in the paid contract. If the offer's payout obligation is pre-commitment (`recipient_pending` or `verified`, the states `payments/transfers.go:213` permits recipient changes in), it updates its `amount` to the approved crypto amount, adds a version and a `transfer_events` row `amount_amended` referencing the seller discount, and records audit. Any other state never blocks the buyer's settlement: the payout stays held (eligibility mismatch, fail closed) and is listed for finance review.
- **`resale.EffectiveTerms(ctx, tx, offer)`** returns the approved discount's terms when the offer's listing is sold under a contract carrying a seller adjustment; otherwise it returns the accepted offer data. These readers switch to it:
  - `payments/seller_payouts.go:51` (obligation job; covers the case where the job runs after the sale);
  - `payments/seller_payouts.go:141-150` (eligibility);
  - `payments/transfers.go:109` (agreement view: original plus the applied discount);
  - `resale/progress.go:57`.
- The accepted offer row, handover receipts, secret bundles and chat-form access (all keyed to `offer.ID`) are untouched.
- An unpaid or expired reservation changes nothing for the seller.

## 9. Schema — migration `000051_discounts.sql`

- `discounts`
  - Columns: `id`, `version`, `status`, `scope`, `percent`, `starts_at`, `ends_at NULL`, `definition JSON`, `request_key`, `request_hash`, `created_by`, `updated_by`, `created_at`, `updated_at`.
  - Keys: `UNIQUE discount_request(created_by, request_key)`, `KEY discount_live(status, starts_at, ends_at, id)`, `KEY discount_admin(status, updated_at, id)`.
- `discount_revisions`
  - Columns: `id`, `discount_id`, `version`, `status`, `action`, `definition JSON`, `actor_id`, `created_at`.
  - Keys: `UNIQUE discount_revision(discount_id, version)`.
- `seller_discounts`
  - Columns: `id`, `listing_id`, `offer_id`, `offer_version`, `release_id`, `seller_id`, `percent`, `ends_at NULL`, `state`, `pending_listing_id NULL`, `live_listing_id NULL`, `data JSON`, `request_key`, `request_hash`, `consented_at`, `decided_by`, `decided_at NULL`, `decision_note`, `removed_at NULL`, `version`, `created_at`, `updated_at`.
  - Keys: `UNIQUE seller_discount_request(seller_id, request_key)`, `UNIQUE seller_discount_pending(pending_listing_id)`, `UNIQUE seller_discount_live(live_listing_id)`, `KEY seller_discount_queue(state, created_at, id)`, `KEY seller_discount_listing(listing_id, state, id)`.
- `ALTER TABLE account_listings ADD COLUMN browse_amount_minor BIGINT NULL` and `CREATE INDEX account_browse_price ON account_listings(state, game_id, browse_amount_minor, id)`.
  - This is an ordering/filter key only. NULL means "use `public_amount_minor`".

Everything else is described in `IMPLEMENTATION_PLAN.md` §3: readiness, Ent schemas, the runner's down guard and recovery.

## 10. Projection, browse and jobs

- **Read-time authority.** Starts and ends need no scheduler: a rule is live exactly when a read crosses its boundary. Responses are already `no-store`.
- **Account browse.** Price sort and maximum-price filter (`resale/browse.go:106-125`) use `COALESCE(browse_amount_minor, public_amount_minor)`, and the cursor encodes that value. The key is refreshed:
  - in the same transaction as any rule or seller-discount change affecting accounts (bounded batch);
  - by a new job `discounts.reproject`, enqueued at most once a minute (key `discount-reproject:<minute>`), which recomputes when any rule or seller-discount boundary fell in the last window.
  - The job kind is added to the operations allowlist (`operations/model.go:102`) and the worker (`cmd/worker/main.go`).
  - A stale key can only mis-order an item for up to a minute; it never changes a displayed or charged price.
- **Shop browse (SHOP181 reconciliation).** `price_asc` / `price_desc` (`shop/browse_order.go`) sort by the effective card price customers see, computed at read time with no stored key:
  - Each request loads the live rule set once (`discounts.Load`); the same set orders the page and prices its cards, so the sort key equals the shown `from` price exactly.
  - The key amount is each enabled variant's minimum-quantity total after the best live discount (`variantPrice` → `Set.Best`, never below the supplier cost or USD 1.00), choosing USD first and then the lowest amount within a currency; nominal amounts are never compared across currencies. `withPrices` picks `from` with the same rule (`shop.LowerPrice`).
  - Supplier floors are read once per 200-row scan batch and once per page (`discounts.SupplierFloors`, one query), and not at all when no live rule reaches the shop category (`Set.Reaches`). An unreadable supplier cost keeps the full price (`Floor.Unreadable`).
  - The opaque cursor encodes the effective key and keeps the existing tie-break (kind, region, diamonds, product ID), so pages are deterministic. A rule starting or ending between two page requests can move a product across the cursor position (as with account browse keys); it never changes a displayed or charged price.
- Catalog boost services, fixed packages and custom work have no price sort.

## 11. API (exact fields; all values server-computed)

### 11.1 Public price unit

```json
{ "currency": "USD", "amount_minor": "4050",
  "original_minor": "4500",
  "discount": { "percent_off": 10, "amount_off_minor": "450",
                "ends_at": "2026-10-31T23:59:00Z", "token": "d:<id>:<version>" } }
```

- `original_minor` and `discount` are present only when a discount applies.
- `ends_at` appears only when `show_end_date` is on and an end date exists; never for seller discounts.
- No names, sources, floors, costs or seller data are public.

### 11.2 Where it appears

| Endpoint | Addition |
|---|---|
| `GET /api/v1/catalog/games/{slug}` | `prices: {"<package>/<variant>": PriceView}`, `service_sales: {"<service>": {percent_off, ends_at?}}` (release configuration untouched) |
| `POST /api/v1/catalog/games/{slug}/estimate`, `/discount` | `Estimate` adds `original_minor`, `sale {percent_off, amount_off_minor, ends_at?, token}` (`discount` remains the coupon), the discount line, `coupon_outcome` and `discount_lock`; `amount_minor` is the discounted indicative total |
| `GET /api/v1/catalog/games/{slug}/discovery` | `PromotionView.price: PriceView` (`original_minor`/`amount_minor` kept and filled from it) |
| `GET /api/v1/accounts`, `/accounts/{id}` | `price: PriceView` and `price_breakdown {base_minor, discount_minor?, discounted_base_minor?, fee_minor, total_minor, original_total_minor?}`; `product.amount_minor` stays the release fact |
| Shop public list/detail | `from: PriceView` (cheapest variant at its minimum quantity), `max_percent_off`, `variants[key].unit: PriceView` |
| **New** `GET /api/v1/shop/games/{slug}/products/{id}/price?variant=&quantity=` | Exact `PriceView` for that quantity plus the line breakdown (rate-limited, public) |
| Supplier quote view | `original_minor`, `discount` |
| Capture inputs | `expected_discount` on `orders.CreateInput`, `resale.ReserveInput`, `shop.ReserveInput` |
| Order, quote and contract views | `price_adjustment` (customer projection: `percent_off`, `original_minor`, `amount_off_minor`), lines, `discount_lock {percent_off}` on custom orders, `ListPrice.discount_percent_off` |

### 11.3 Admin

- `GET /api/v1/admin/discounts?status=&phase=&category=&after=` (≤ 50, cursor)
- `GET /api/v1/admin/discounts/{id}` and `GET …/{id}/history?before=`
- `POST /api/v1/admin/discounts` `{request_key, definition, preview_hash?, activate}`
- `POST …/{id}/save` `{version, definition, preview_hash?}`
- `POST …/{id}/{activate|pause|resume|end|archive}` `{version, preview_hash?}`
- `POST /api/v1/admin/discounts/preview` `{definition, discount_id?, after?}` returns `{preview_hash, counts{boost, shop, accounts, by_outcome}, overlaps[{discount_id, name, percent, items}], items[{kind, ref, title, game, now_minor, with_minor, percent_off, outcome}], next}`. Each item's outcome is one of:
  - `discounted`
  - `better {discount_id, name, percent_off}`
  - `limited {floor_reason, floor_minor}`
  - `excluded {reason: seller_owned | excluded_by_rule | unavailable | unpublished}`
  - `unresolved`
- `GET /api/v1/admin/discounts/effective?kind=&ref=` returns the winning rule and customer price for editor discount rows.
- `GET /api/v1/admin/discounts/targets?kind=&game=&search=&after=` is the item picker. Seller-owned listings are returned as disabled.

### 11.4 Seller discounts

- **Seller:**
  - `POST /api/v1/submissions/{id}/discount/preview` `{percent, ends_at?}`
  - `POST /api/v1/submissions/{id}/discount` `{request_key, percent, ends_at?, preview_hash, consent:true}`
  - `GET /api/v1/submissions/{id}/discount` (current, pending and history)
  - `POST /api/v1/seller-discounts/{id}/{withdraw|remove}` `{version}`
- **Staff:**
  - `GET /api/v1/admin/seller-discounts?state=&after=` (with `pending_count`)
  - `GET /api/v1/admin/seller-discounts/{id}`
  - `POST /api/v1/admin/seller-discounts/{id}/{approve|reject}` `{version, note}`
- **Seller and admin views include:**
  - state and derived view, `expires_at` and `consented_at`;
  - the figures now and if approved: buyer total, base, buyer fee, seller fee, net USD, exact crypto amount, currency and network;
  - PLAYORA commission now and if approved (admin only);
  - `reservation_state` (`none | reserved | sold`), the agreement amendment number and the rejection reason.

`backend/api/openapi.json`, `frontend/contracts/openapi.json` and `frontend/app/api/schema.d.ts` are updated together.

## 12. UI contract

| Surface | May show (server values only) | Must not |
|---|---|---|
| Cards (package variant, shop "From", account, featured offer) | New price, struck `original_minor`, "10% off" (`percent_off`) | Compute amounts or percent in the browser; show a strike-through without `discount`; show `ends_at` on grid cards |
| Details / hero | Same, plus "You save" (`amount_off_minor`) and "Discount ends …" only if `ends_at` is present | Countdowns or urgency |
| Custom service card / estimate | "15% off estimates" from `service_sales`; estimate struck `original_minor` → `amount_minor`, discount line; the "kept for 30 days" note only when a lock exists | Promise a discount beyond `discount_lock` |
| Shop review / summary | Server line breakdown from the quantity price endpoint | Multiply unit × quantity |
| Account breakdown | `price_breakdown` fields | Rebuild fees |
| Order, checkout, receipts, history | Contract `Lines`, `price_adjustment` and the agreed total. The hosted invoice equals the contract total. | Re-read live rules |
| Admin manager / preview | Status and phase, each item's outcome with `floor_reason`, overlaps, revisions | — |
| Seller panel / admin review | Exact preview figures in USD and crypto, expiry, reservation state | Other sellers' data |

Copy is owned by the designer. Fixed strings agreed here: badge "10% off"; contract line "Discount (15%)"; USD format via the existing `minorDisplay`; coupon outcome copy as designed.

## 13. Risks and recovery

- **A wrong live rule changes real prices at once.** Mitigations: preview hash plus recent verification, owner gate above 50%, overlap and outcome preview, revisions, and contracts that snapshot the version. A mid-checkout change produces 409 and re-review, never a silent re-price.
- **Seller discount payout amendment.** It happens only at settlement, only on pre-commitment obligations, against immutable seller-consented figures, with an event and audit. Anything else fails closed on the payout and never blocks the buyer.
- **Schema 51 is forward-only in practice.** Recovery limits are listed in `IMPLEMENTATION_PLAN.md` §3.

## 14. Decisions settled in review

| Topic | Final decision |
|---|---|
| Relation to coupons/promotions | New discount system beside coupons; promotions display its prices |
| Precedence | Best price for the customer after floors; one reduction per line; overlaps allowed and previewed; optional exclusions |
| Seller-owned listings | No admin/category/all discounts; only the approved seller discount (PLAYORA funding declined by the owner, 23 October 2026) |
| Editing | Versioned edits allowed on live rules with preview and recent verification; Duplicate available |
| Limits | Admin 1–50%, owner up to 90%, seller 1–50% of the original agreed price |
| Coupons | Best of two, never stacked; coupon not consumed when the discount wins |
| Rounding | Discount amount rounded up (customer's favour); public percent never overstated; USD 1.00 minimum |
| Below supplier cost | Clamped at cost (`limited`), never blocked or sold below |
| Account math | Discount on base, 5% fee on discounted base, total targeted from the original total |
| Seller mechanics | Read-time; captured at reservation; payout amended at paid settlement; 72h reviewable expiry; approve refused while reserved; seller removes without approval; optional end ≤ 30 days; original agreement rate |
| Custom boost | Discount recorded at request, honoured for 30 days on quotes (better of recorded and live) |
| End date | Shown only when opted in; never on grid cards |

## 15. Implementation notes (23 October 2026)

Accepted by the senior engineer in implementation review rounds 1–2 (PASS):

| Topic | As implemented |
|---|---|
| Browse key | Refreshed in the same transaction as account-reaching rule changes and seller decisions (only that listing), and by a one-minute worker loop (`discounts.RunReprojection`) instead of a durable job; no operations allowlist change. |
| Payout amendment | One version-fenced SQL `UPDATE` in `payments.amendSellerPayout`, because `MoneyTransfer.amount` stays immutable in Ent everywhere else. Inconsistent figures audit `payments.seller_discount_payout_held` and never block settlement. |
| Seller events | Submission events, the existing `submission_seller` notification and audit; the accepted offer row and its version are never touched. Pending requests close on sale, withdrawal, a release change or the offer leaving `accepted`. |
| Supplier quotes | `supplier_quotes.discount` (nullable JSON, migration 51) captures the staff discount with the 2-minute quote. Manual shop purchases keep the list `amount_minor` and add `payable_minor`; delivery checks the allocation against the payable total. |
| Estimate | Uses `sale` (the coupon keeps `discount`), `original_minor`, `coupon_outcome` and `discount_lock`. Every custom service is a discount target; the lock is recorded from the best live percent whether or not the estimate is priced. |
| Public game read | Returns `prices` (by `package/variant`) and `service_sales` beside the immutable release; featured offers gain `discount`. |
| Customer label | Dropped; breakdown lines always read "Discount (N%)". |
| Account breakdown | `discount_minor` = B − B′ and `saving_minor` = T − T′; contract lines keep base, original fee and −saving. |
| Seller endpoints | `GET/POST /api/v1/submissions/{id}/discount[/preview]`, `POST /api/v1/seller-discounts/{id}/{withdraw|remove}`, `GET/POST /api/v1/admin/seller-discounts[/{id}[/{approve|reject}]]`. |
| Down guard | Refuses rollback over 51 when any seller discount was approved, any contract/custom quote carries `$.price_adjustment`, any supplier quote captured a discount, or any request captures a discount lock/estimate. Issued coupon-only quotes also block rollback conservatively because old acceptance recalculates their price with the legacy one-cent floor. |
| Privacy export | Contract and quote exports drop `source`, `discount_id`, `discount_version` and `floor_reason`. |
