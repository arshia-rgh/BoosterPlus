# DISCOUNT179 — Implementation plan

Companion to `ENGINEERING_DESIGN.md` in this folder. The designer's customer and admin presentation is the UI source of truth; this plan covers engineering stages, tests, gates and release.

## 0. Preconditions (do not start before both hold)

1. **HOSTED177 is committed** (and preferably released). It modifies files this work also touches:
   - `backend/internal/payments/*`
   - `backend/api/openapi.json`, `frontend/contracts/openapi.json`, `frontend/app/api/schema.d.ts`
   - `frontend/app/payments/checkout.tsx`
   - `frontend/app/resale/seller-route.tsx` and `frontend/app/resale/validation.ts`
   - Rebase on its committed versions; never touch its uncommitted work.
   - **Status (23 October 2026):** HOSTED177 (`d768cbd`) and CHECKOUT178 (`460a136`, checkout review UI) are both delivered; live is `460a136` at schema 50. Before Stage 1, re-check this design and the UX checkout/receipt mockups against the current committed checkout code, and record any adjustments.
2. **The owner explicitly says to start.**
3. Then record the owner instruction in `AGENTS.md` and track progress and evidence in `docs/discounts-2026-10-23.md`, following repository rules. Preserve other people's uncommitted work: prototype and cameo files.

Policy (AGENTS.md):
- Run focused checks per stage; no full gate unless the owner asks.
- Commit and push each verified stage directly to `main` through the normal tracked hook.
- Independent senior engineer and designer reviews must reach PASS.
- No live invoice, funds, publication or message tests.

## 1. Stages

### Stage 1 — Schema 51 and readiness

**Files**
- `backend/migration/000051_discounts.sql` (design §9)
- Ent schemas, then regenerate:
  - `backend/ent/schema/discount.go`, `discount_revision.go`, `seller_discount.go`
  - `backend/ent/schema/account_listing.go` gains optional `browse_amount_minor`
- `backend/internal/database/schema.go`:
  - `SchemaVersion = 51`
  - `checkColumns`: `discounts.status/percent/starts_at/ends_at/definition`, `discount_revisions.definition`, `seller_discounts.state/pending_listing_id/live_listing_id/data/ends_at`, `account_listings.browse_amount_minor`
  - `checkIndexes`: `discounts.discount_live`, `discount_revisions.discount_revision`, `seller_discounts.seller_discount_pending`, `.seller_discount_live`, `.seller_discount_request`, `account_listings.account_browse_price`
  - nullable check for `browse_amount_minor`
- Migration runner: refuse the down step once any `seller_discounts` row has reached `approved` (same guard pattern as migration 50).

**Tests**
- Migration up/down plus the guard (`integration/migrations_test.go`).
- **Migrated-schema readiness:** a schema-50 database migrated to 51 passes `database.Ready` and API/worker startup; a schema-50 binary refuses 51 (mandatory regression since chat154).
- Generated-code check.

### Stage 2 — Discount core and admin API

**Files**
- New package `backend/internal/discounts/`:
  - `model.go`, `validate.go`
  - `apply.go` (`Apply`, `AccountApply`)
  - `resolve.go` (live rules, applicability, best-of, floors)
  - `store.go` (CRUD, states, revisions, audit, preview-hash requirement)
  - `preview.go` (outcomes, overlaps, counts, paging)
  - `effective.go`, `targets.go`, `http.go`
- Route wiring in `backend/cmd/api`.

**Tests**
- **Go unit/race:**
  - `Apply`: ceil proof over a wide `original` range, floors, the 100-cent minimum, no-saving.
  - `AccountApply`: B' search and badge never overstated.
  - Validation: scopes, the owner gate above 50%, timezone offsets, bounds of 50/100/200, consignment target rejected.
  - Resolution: best-of ordering and ties, games/exclusions, phase at exact boundaries, unresolved targets.
- **Isolated TiDB** (`integration/discounts_test.go`): CRUD, versioning and revisions, recent verification, owner gate, idempotent create, concurrent saves (409), preview hash required for live edits, audit rows.

### Stage 3 — Boost services

**Files**
- `catalog/pricing.go` (Estimate fields)
- `catalog/store.go` and `catalog/http.go` (`prices`, `service_sales`)
- `catalog/coupon_contract.go` and `catalog/coupon_store.go` (best-of, `coupon_outcome`, no claim when the discount wins)
- `catalog/promotion_projection.go`, `catalog/promotion_shop.go`
- `orders/model.go` (`PriceAdjustment`, `ExpectedDiscount`, `ListPrice.discount_percent_off`, customer projection stripping)
- `orders/store.go` (package contract; custom `discount_lock`)
- `orders/quote_preview.go`, `orders/quotes.go`

**Tests**
- **Unit:** projection mapping, lock selection (better of recorded and live, 30-day window).
- **TiDB:**
  - Package order with a live discount; `expected_discount` mismatch gives 409.
  - Rule ends after the contract: contract honoured, and the hosted invoice amount equals the final total (extend `payment_hosted_test.go`).
  - Retired contract re-prices.
  - Coupon best-of in both directions with claim accounting (extend `coupons_test.go`, `coupon_finance_test.go`).
  - Custom request lock honoured on a quote issued after the rule ended; expired lock.
  - Promotions projection.

### Stage 4 — Shop

**Files**
- `shop/public.go` (`from`, `max_percent_off`, variant `unit`)
- `shop/purchase_http.go` (new quantity price endpoint, rate-limited)
- `shop/reserve.go` (final total plus adjustment; list snapshot preserved)
- `shop/supplier_quote.go` and `shop/supplier_reserve.go` (discount after markup, floor at cost)

**Tests**
- **TiDB:** manual reserve with quantity; purchase snapshot still validates; delivery and reviews read correctly (extend `shop_purchase_test.go`, `shop_payments_test.go`).
- Supplier quote clamped at cost, with supplier purchase amount binding (test connection only; production purchases stay disabled).
- Promotion card values (`shop_promotion_test.go`).

### Stage 5 — PLAYORA-owned accounts and browse

**Files**
- `resale/listings.go` (`price`, `price_breakdown`)
- `resale/browse.go` (COALESCE ordering/filter and cursor)
- `resale/reservations.go` (capture)
- `discounts` reprojection job; `backend/cmd/worker/main.go`; `operations/model.go` allowlist

**Tests**
- **TiDB:** playora and buy-first discounted reservations, including the purchase-cost floor (extend `account_commissions_test.go`, `account_ownership_test.go`).
- Consignment listings are never discounted by rules.
- Browse sort/filter with the key, reprojection job idempotency and boundary crossing (extend `resale_browse_test.go`).

### Stage 6 — Seller discounts

**Files**
- New `resale/seller_discounts.go`, wired in `resale/http.go`
- `resale/effective_terms.go`
- Updates:
  - `resale/reservations.go` (seller capture)
  - `resale/progress.go`
  - `resaleevents/inventory.go` (`Allocate` amendment)
  - `payments/seller_payouts.go` (obligation job and eligibility via `EffectiveTerms`)
  - `payments/transfers.go` (agreement view)
- Notifications through the existing `submission_seller` kind.

**Tests**
- **Unit:** seller figures (original rate, crypto rounding up, B' ≥ 100), derived states, reviewable-time expiry.
- **TiDB** (`integration/seller_discounts_test.go`, extend `resale_payout_test.go`):
  - Access: non-owner and PLAYORA-owned listings are forbidden.
  - Request handling: preview-hash drift, recent verification, one pending plus one live, withdraw, reject with reason, expiry excluding hold time.
  - Approval: refused while reserved; closed on sale or release change.
  - Live discount: approve then reserve captures; seller removal keeps the reserved buyer's price.
  - Payout:
    - paid settlement amends a pre-commitment obligation;
    - obligation job created after the sale uses the discounted terms;
    - eligibility passes with the amended amount;
    - a committed obligation fails closed without blocking settlement;
    - an unpaid expiry changes nothing.
  - Notifications, events and audit.
  - The handover, secret and chat-form access keyed to the offer are unchanged.

### Stage 7 — Contracts

**Files**
- `backend/api/openapi.json`, `frontend/contracts/openapi.json`, `frontend/app/api/schema.d.ts`

**Tests:** contract checks (frontend contract test plus backend OpenAPI consistency).

### Stage 8 — Customer UI (designer's specification)

**Files**
- New shared price unit and breakdown components (designer's `ui/price.tsx`), plus the `offer` badge tone.
- Consumers:
  - `catalog/public.tsx`, `catalog/game-discovery.tsx`, `catalog/price-estimate.tsx`, `catalog/dynamic-form.tsx`
  - `shop/public.tsx`, `shop/delivery.tsx`
  - `resale/account-presentation.tsx`, `resale/commission-fields.tsx`, `resale/market.tsx`
  - `orders/parts.tsx`, `orders/list.tsx`, `orders/customer-workspace.tsx`, `orders/submit.tsx`
  - `payments/checkout.tsx`

**Tests**
- **Component:** discounted and undiscounted states, screen-reader text, no client price math.
- **Fixture browser:** Chromium/WebKit at 390 and 1280 for cards, details, estimate, shop quantity, account breakdown, checkout summary and receipts.

### Stage 9 — Admin UI

**Files**
- New `frontend/app/discounts/*`: list, editor, picker, preview, record actions, activity, seller-discount queue and review.
- `admin/shell.tsx` nav and count; `routes.ts`.
- Editor discount rows in the catalog, shop and account inventory editors.
- `shop/price-alerts.tsx`, `orders/quote-editor.tsx`.

**Tests**
- Component tests for forms, validation, preview outcomes, overlaps and live-edit confirmation.
- Fixture browser journey: create → preview → start → edit live → end; approve and reject a seller request.

### Stage 10 — Seller UI

**Files:** `submissions/workspace.tsx`, `submissions/selling-progress.tsx` (or a new `submissions/seller-discount.tsx`), `submissions/pages.tsx` (list badge).

**Tests**
- Component tests for every state: pending, on hold, live, not approved, closed, withdrawn, removed, ended, expired.
- Fixture browser at 390 and 1280: request → admin approve → public price → remove.

## 2. Review gates

- **Independent senior software engineer:** architecture review before Stage 1, then implementation rounds after Stages 2, 3–5 and 6, until PASS. Financial focus: contract binding, settlement amendment, floors, recovery.
- **Independent senior UI/UX designer:** rendered rounds of the real implementation (Chromium/WebKit, 390/1280) after Stages 8–10, until PASS under `docs/redesign/DESIGN_CHANGE_GATE.md`.
- Record each round and verdict in the tracking document. A missing review is not a pass.

## 3. Migration 000051: readiness and recovery

- **Additive.** Three new tables plus one nullable column and index on `account_listings`. No backfill (NULL browse key means the public amount). Run with API and worker writers stopped, as usual.
- **Version mismatch.** The schema-51 runtime refuses schema 50 and vice versa. **Never restart the schema-50 application against 51.**
- **CLI step back.** Stepping back over 51 is allowed only while no captured discount promise or approved seller discount exists, and drops only discount objects. Older pricing and payout checks cannot be assumed to honor the new captured figures.
- **After any seller discount is approved, any contract or supplier quote captures an automatic/seller discount, any request captures a discount lock/estimate, or any custom quote captures a price adjustment,** the down step is refused. An issued coupon-only quote also blocks rollback conservatively: the older application rechecks its legacy one-cent floor and cannot accept a saved quote created at the new USD 1.00 floor. Production rollback is unqualified: an amended payout obligation would not match the original offer terms in old code, which holds that payout (fail closed). A forward fix is required.
- **Preflight:** a SELECT-only inspector confirms schema 50, migration 51 as the only pending one and zero discount rows. It runs before activation and again seconds before migrating.
- Off-host recovery remains absent; a **fresh exact owner recovery approval** is required after the signed candidate and passed preflight.

## 4. Release

1. Run focused stage checks, then commit and push each verified stage to `main` through the normal tracked hook.
2. Exact-commit lightweight CI, image release, scans and signatures.
3. Server preflight: signed pulls, signatures, unchanged runtime configuration, payment and supplier settings, and gateway; schema 50 with only 51 pending; the inspector; the storage floor (owner attention: about 21% free at last release).
4. Ask the owner for an exact approval such as "Deploy <commit> discounts with this recovery risk".
5. Activate through the normal signed procedure; run eight-service verification and live read-only checks with no sign-in. Create no discount, seller request, invoice, funds or message test.
6. Record evidence, retain every failed attempt and update `AGENTS.md`.

## 5. Owner decisions (decided 23 October 2026)

The owner accepted every default below: "I accept all 13 default answers for the discount design." Each answer is now the decided rule. This does not authorize implementation; the owner's explicit go-ahead is still required (§0).

1. Can a coupon apply on top of a discount? **Decided:** No: the better of the two applies and the coupon is not used.
2. Should PLAYORA be able to fund discounts on seller accounts from its own commission? **Decided:** No. (If this changes later, such discounts are floored at the seller's net payout.)
3. Never sell a bought-first account below what PLAYORA paid the seller? **Decided:** Yes.
4. Never sell supplier products below supplier cost? **Decided:** Yes: prices are clamped at cost.
5. Minimum customer total after any discount? **Decided:** USD 1.00.
6. Discount limits: administrators up to 50%, owner up to 90%? **Decided:** Yes.
7. Seller discounts: up to 50% off the original agreed price, optional end date within 30 days? **Decided:** Yes.
8. Seller requests expire after 72 hours of review time (time reserved does not count)? **Decided:** Yes.
9. How long may a struck "was" price be shown? EU-style rules expect the reference price to be the lowest of the previous 30 days. **Decided:** Staff choose end dates; recommend ≤ 30 days; legal review suggested.
10. Should sellers get an email when a request is approved or rejected? **Decided:** No new email: in-app activity plus the existing seller notification.
11. Custom boosts: keep the discount for quotes issued within 30 days of the request? **Decided:** Yes.
12. Who manages discounts? **Decided:** Owner and administrators.
13. Keep the optional game restriction on category and everything discounts? **Decided:** Yes.
