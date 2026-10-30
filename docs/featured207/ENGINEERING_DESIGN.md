# FEATURED207 — engineering design (independent senior engineer, 30 Oct 2026)

Scope: featured-offer purchase limit, relative end time, shinier card. Display-only change:
checkout, pricing, discounts, coupons, reservations, capacity and stock are untouched; the
limit is never consulted by any purchase transaction. Companion: `UX_DESIGN.md`.

## 1. Definition field (no migration)

`catalog.Promotion` gains `CountLimit *int \`json:"count_limit,omitempty"\``.
- Bounds 1–10,000; `nil` = no purchase limit. Validated in `validatePromotions` (draft + publish).
- Allowed targets: `package`, `shop` only. Reject for `news` (no purchases) and `account`
  (a listing is one item; it already disappears when sold; a limit of 1 adds nothing and >1 is
  false). Message: "Purchase limits apply to packages and shop products."
- `show_quantity` stays with its current meaning (inventory display). Package
  `ShowQuantity` still requires finite capacity; a `count_limit` does **not** require capacity.
- Storage: lives in the release configuration JSON (`catalog_releases.configuration`, game draft).
  Stored config is decoded leniently (`configuration()` → `json.Unmarshal`), so existing
  releases decode with `nil` and need no backfill. API request bodies use
  `DisallowUnknownFields` and the OpenAPI `CatalogPromotion` has `additionalProperties:false`,
  so the field must be added to both OpenAPI copies + regenerated `schema.d.ts` in the same change.
- Old-binary compatibility (recovery note): an older application ignores `count_limit` and would
  keep showing the card past its limit (display-only, fail-open, no financial effect), and a draft
  re-saved by an older binary drops the field (`document()` re-marshals). Record this in the
  release recovery decision; no new migration (latest remains 000057).

## 2. What counts as a purchase

A purchase = a payment allocated (verified provider payment) to the item while the offer
window is open, whose agreement is still settled and whose order is still live:
- `payment_allocations.created_at` ∈ [`StartsAt`, `EndsAt`) — allocation time is the existing
  immutable "payment verified" instant (`settlement.go`). An order created before the start but
  paid after it counts; a later edit of `count_limit` or a republish never resets the counter
  (staff restart counting by moving `starts_at`).
- `order_contracts.payment_state = 'settled'` (excludes unpaid, invoice-pending, expired/retired,
  and reversed payments, which move to `funds_detected`).
- `orders.state IN ('queued','in_progress','on_hold','completed')` and
  `orders.current_contract = contract.id` (excludes cancelled/refunded/rejected/expired orders).
  Consequence, accepted as honest: a refund or reversal frees a slot and the card may reappear.
- Not counted: unpaid reservations/holds (they would let abandoned checkouts hide an offer).
- Unit = orders, not units: a shop order of 5 items is one purchase.
- Item identity: package → game + `package_key` + `variant_key`; shop → game + `shop_product_id`
  + `variant_key` across all product releases (the promotion already requires the current release).
  Purchases are not attributed to the card (no click attribution exists); every paid purchase of
  the item counts. Editor copy must say "of this item", not "from this offer" (UX §5 wording fix).

Queries (one `COUNT` per limited, active promotion; ≤12 per release). Ent has no edges between
these tables, so use `sql.Selector` subqueries in a new `promotion_limit.go`:
- Package: `order_contracts c` via existing index `package_capacity (game_id, package_key,
  variant_key, …)` with `payment_state='settled'` → `payment_allocations a` via unique
  `payment_contract_allocation (contract_id)` with the window → `orders o` by PK (`o.id = c.order_id`)
  with state + `current_contract`.
- Shop: `orders o` via existing `orders_discovery_game_state (game_id, state, id)` with the four
  live states, `kind='shop'`, `shop_product_id`, `variant_key`, `created_at < EndsAt` → contract by PK
  (`o.current_contract`, settled) → allocation by unique `contract_id` with the window.
- Cost: bounded by the item's lifetime contracts (package) or the game's live paid orders (shop),
  each probed by unique index; current volume is hundreds. No migration now. The isolated TiDB
  scenario records `EXPLAIN` for both (must show IndexRangeScan + index lookups, no TableFullScan
  on orders/contracts). If volume grows, a later additive index (`orders(shop_product_id, variant_key,
  state)`) is the follow-up — it needs its own migration/recovery decision.
- No cross-request cache (PERFORMANCE193); endpoint stays `no-store`, 4 s budget unchanged.

## 3. Public projection

In `promotionViews`, after `promotionTarget` succeeds and only when `CountLimit != nil`:
`left = *CountLimit − counted`; if `left ≤ 0` skip the promotion (card disappears).
Remaining shown (pure helper `featuredRemaining(limit, counted, inventory) (*int, basis, visible)`):
- Limit only → `remaining = left`, `remaining_basis = "limit"` (shown regardless of `show_quantity`;
  the owner asked for "N remaining").
- Limit + `show_quantity` with finite inventory → `min(left, inventoryPurchases)`, basis of the
  smaller. Inventory in purchases: package = capacity − held (already per contract); shop =
  `floor(available / min_quantity)` (an upper bound of possible purchases; never overstated).
- `show_quantity` only → unchanged existing semantics (shop stays in units), basis `"inventory"`.
- Never fabricate: count read failure returns the error (whole discovery 500 as today), it never
  defaults to "unlimited" or a guess.
`PromotionView` gains `RemainingBasis string \`json:"remaining_basis,omitempty"\`` (`limit|inventory`,
present iff `remaining` is). Publication staff responses do not expose sold counts in this task
(UX "Sold so far" stays absent).
Disclosure note: limit − remaining reveals recent paid sales of a featured item; owner-requested.

## 4. Publication validation

`validatePromotionTargets` (same staff transaction as release creation): for enabled promotions
with a limit and `now ≥ StartsAt`, count; if `counted ≥ limit` → issue on
`discovery.promotions.N.count_limit`: "This offer already reached its purchase limit. Raise the
limit or set a new start time." Future starts count zero by definition and are allowed.

## 5. Relative end time (client)

- Discovery is fetched client-side (`useResource` in `useEffect`; `useEvidenceClock` starts at 0
  and filters offers out until mounted), so there is no SSR/hydration mismatch; keep it that way —
  do not move relative text into a loader.
- Pure `relativeEnd(endsAt, now) → {unit: "week"|"day"|"hour"|"minute"|"under_minute", count}`,
  floored, plus `nextLabelChange(endsAt, now)` (the next instant the floored label changes). The
  designer owns wording (UX §3).
- Extend `useEvidenceClock` (or a sibling hook) to schedule one `setTimeout` at
  `min(next expiry, earliest nextLabelChange across ≤12 offers) + 10 ms` (clamped to 2³¹−1); keep
  the existing `visibilitychange` refresh (covers sleep/clock jumps). No per-second interval;
  minutes are the finest unit, so < 1 minute renders once until the card expires.
- Apply the same for the earlier discount end line when it precedes `ends_at` (projection already
  shortens `ends_at` to discount/coupon ends where applicable).
- Accessibility: `<time dateTime={iso} title={publicTime(iso)}>` + visually hidden exact UTC text;
  no `aria-live` on ticking text. Client clock skew vs server is accepted (same as today).
- Client defensive filter: drop offers with `remaining === 0`.
- No refetch/polling; counts are indicative and the "not reserved" footnote remains.

## 6. Visual constraints for the designer's shine

CSS-only, `transform`/`opacity` animations on pseudo-elements (compositor), no JS animation, no
re-render per frame; ≤12 cards, staggered; `prefers-reduced-motion: reduce` disables sweep/translate
automatically (no on-page toggle, per UI136); `forced-colors` fallback; contrast checked at the
brightest frame; no layout shift from chips (min-height reserved).

## 7. Admin editor and contract

- `discovery-model.ts` promotion schema: `count_limit: z.number().int().min(1).max(10000).nullable().optional()`;
  serialize empty as omitted/null. NumberInput shown for package/shop only; switching target to
  account/news clears it (like `show_quantity`). Server issue path focuses the field.
- `public-discovery.ts`: `remaining_basis: z.enum(["limit","inventory"]).optional()`.
- OpenAPI (`backend/api/openapi.json` = `frontend/contracts/openapi.json`): `CatalogPromotion.count_limit`
  (integer, 1–10000, nullable, not required), `PromotionView.remaining_basis`; regenerate `schema.d.ts`.

## 8. Focused tests

- Go unit (`promotions_test.go`): bounds 0/1/10000/10001, nil, rejection for account/news, package
  limit without capacity accepted, JSON round-trip of legacy config without the field.
  `featuredRemaining` table: limit only, min with package capacity, shop floor(available/min),
  inventory-only unchanged, left ≤ 0 hidden.
- Isolated TiDB integration (`backend/internal/integration/featured_limit_test.go`): package and shop
  allocations before/at `StartsAt`/inside/at `EndsAt`; unpaid, retired, reversed (`funds_detected`),
  cancelled order, other variant/game/product not counted; remaining decrements and card hidden at
  limit; refund frees a slot; publication rejects exhausted, accepts future start; `EXPLAIN` without
  full scans; discovery still read-only (no rows written).
- Component: `relativeEnd`/`nextLabelChange` boundaries (7d, 6d23h59m, 24h, 23h59m, 59m, 61s, 30s, past);
  fake-timer clock schedules exactly one timer at the next boundary; chip/`<time>` attributes; editor
  field visibility/clearing/validation; remaining 0 filtered.
- One fixture browser case (Chromium, desktop + 390 px): "3 remaining", relative end advancing across
  an hour boundary via Playwright clock, reduced-motion emulation shows no animation, axe clean.

## 9. Preserve

Checkout/price/discount/coupon/reservation/capacity/stock code and accepted snapshots; publication
target checks; release-bound discovery; FAZER206 uncommitted shop/supplier work (touch only
`internal/catalog/*`, catalog frontend files and the two contracts — coordinate the shared
`openapi.json`/`schema.d.ts` with that work before staging); no full gate, no live order tests.
