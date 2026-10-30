# FEATURED207 — independent senior engineering review, round 1 (30 Oct 2026)

Read-only source review of the uncommitted FEATURED207 files against
`ENGINEERING_DESIGN.md` and `UX_DESIGN.md`. No tests, builds or containers were run;
statements about runtime behaviour are from reading the code.

## What was checked and is sound

- **Count SQL (`promotion_limit.go:36-67`).** One row per allocation; the allocation is
  unique per contract (`payment_contract_allocation`), joined to its contract by PK and
  order by PK, and `orders.current_contract = contract.id` keeps it to one contract per
  order, so nothing is counted twice. The window `[StartsAt, EndsAt)` uses the
  immutable allocation time. `payment_state='settled'` plus the four live order states
  exclude unpaid, invoice-pending, retired, reversed (`funds_detected`), cancelled,
  rejected and expired. Ent's `Count` with no path emits `COUNT(*)`, and every column
  is qualified (`s.C`, aliases), so the joined `created_at` is not ambiguous.
- **Item identity.** Package: contract `game_id + package_key + variant_key` plus
  `orders.kind='package'` (`orders/store.go:424` is the only package contract writer
  and copies both keys). Shop: `orders.kind='shop' + shop_product_id + variant_key`.
  All three shop reserve paths set `variant_key` on the order and `game_id` on the
  contract (`shop/reserve.go:167,175`, `routing_reserve.go`, `supplier_reserve.go`).
- **Projection (`promotion_projection.go:39-57`).** Counts only for active, resolved
  promotions; a read failure returns the error and never falls back to "unlimited".
  The shop min-quantity conversion floors (`available >= MinQuantity >= 1` is already
  guaranteed by `shopPromotionTarget`, so the result is ≥ 1). Inventory-only keeps its
  existing units semantics with basis `inventory`.
- **Validation.** Bounds 1–10,000 and package/shop-only run on draft and publish;
  publication counts only when `now >= StartsAt`, so future starts are accepted.
  The release configuration is decoded leniently, so existing releases read as
  `nil`; `omitempty` keeps old documents byte-compatible. The strict request decoder
  accepts `"count_limit": null` (pointer) and absent fields. No non-test code
  constructs `Promotion`/`PromotionView` positionally or compares them with `==`
  (grep: all literals are keyed; `clone` in tests is JSON-based).
- **Contract.** Both OpenAPI copies are identical; `schema.d.ts` matches the added
  properties. `promotionViewSchema` is a non-strict `z.object`, so the extra
  `remaining_basis` is stripped, not rejected.
- **Relative time (`featured-time.ts`).** Floors correctly; `nextLabelChange` returns
  `end - count*size + 1`, i.e. exactly the first millisecond the floored label (and the
  `< 24h` urgency, which shares the day→hour boundary) changes; under a minute it
  returns the expiry. One timer, re-armed after every fire; an early/late fire
  self-corrects because it recomputes from `Date.now()`; `visibilitychange` covers
  sleep and clock jumps. Client-only clock starting at 0 keeps SSR/hydration safe.
- **Editor storing 0 for invalid input.** Sound: an invalid entry is never silently
  turned into "no limit"; the server rejects 0 on `discovery.promotions.N.count_limit`
  for both draft save and publish (`validatePromotions` runs with `publish=false`
  too), so it can never persist; the field is registered by `name`, so the existing
  focus-first-invalid path reaches it; `Text` shows `localError || server error`, so
  only one message appears. Target change clears the value. Using `Text` with
  `inputMode="numeric"` instead of `NumberInput` is a justified deviation (keeps the
  raw text for the inline error).
- **CSS.** Children are `position:relative; z-index:1` above both `z-index:0`
  pseudo-elements inside `isolation:isolate`; the glow is an *inset* shadow (a
  necessary, correct deviation from the UX outer glow, which `overflow:hidden` would
  clip). The button's focus ring sits inside ≥20px card padding, so `overflow:hidden`
  does not clip it. Animations are transform/opacity only; reduced motion removes
  sweep, breathing and lift; forced colours resets `background` (shorthand clears the
  gradients) and hides both pseudo-elements.

## Findings

### Major

**M1 — Shop purchase counting has no isolated TiDB coverage.**
`backend/internal/integration/featured_limit_test.go` (whole file) exercises only the
package branch. The shop branch (`promotion_limit.go:58-63`: `kind='shop'`,
`shop_product_id`, order `variant_key`) and the shop min-quantity conversion
(`promotion_projection.go:45-49`) are untested anywhere, although design §8 requires
"package and shop allocations …; other variant/game/product not counted". A wrong
column in the shop predicates or an off-by-one in the conversion would ship silently.
Fix: add a shop scenario (reuse the product/stock fixture in
`shop_promotion_test.go`) with: counted settled live shop order; other product, other
variant and other game not counted; `retired` contract not counted; limit +
`show_quantity` with `MinQuantity=2` showing `floor(available/2)` with basis
`inventory`, and the limit basis when the limit is lower. Also extract the conversion
into a pure helper (e.g. `featuredRemaining(limit, counted, inventory, unitsPerPurchase)`)
and add table cases.

**M2 — Access-plan evidence is neither the real query nor asserted.**
`featured_limit_test.go:138-173` runs `EXPLAIN` on a hand-written SQL string (not the
Ent-generated statement), only for the package shape, and only logs it. Design §2/§8:
"must show IndexRangeScan + index lookups, no TableFullScan on orders/contracts". The
query is driven `FROM payment_allocations` with the window predicate, and that table
has no `created_at` index, so a hash-join plan would full-scan every allocation of
every game on each anonymous discovery request, up to 12 times (one per limited
promotion). This is the unauthenticated public endpoint with no cache.
Fix: capture the generated SQL (e.g. Ent `Debug()` driver or `sql.Selector.Query()`
built by the same function) for both package and shop, `EXPLAIN` it, and fail the test
on `TableFullScan` over `orders`, `order_contracts` (and preferably
`payment_allocations`). If TiDB picks a hash join, restructure (e.g. drive from
`order_contracts`/`orders` and join the allocation by its unique `contract_id`, or
use an `EXISTS` subquery on the allocation) rather than adding an index in this task.
Record the resulting plans in the evidence.

### Minor

**m1 — Defensive target switch.** `promotion_limit.go:58` treats every non-package
target as shop. Only validation keeps `account`/`news` out; if it is ever bypassed
(older binary, hand edit) an account promotion would count `shop_product_id = ''`
→ 0 and show "N remaining". Use `case "shop":` and make the default return an error
(or hide the promotion).

**m2 — Loose assertion.** `featured_limit_test.go:114` checks `*got.Remaining > 2`;
the fixture capacity is exactly 2 with no held contracts, so assert `== 2`.
Also cover `retired` and another game in the "not counted" list (design §8).

**m3 — Unreachable "Discount ends" line.** `game-discovery.tsx:136-140,203-205,282-294`.
The projection already shortens `ends_at` to an earlier automatic-discount end
(`promotion_projection.go:76-78`) and coupon offers carry no `discount`, so
`discount.ends_at < ends_at` never occurs in a server payload; the component test
(`featured-offers.test.tsx`, "earlier discount end") passes only with a synthetic
payload the API cannot produce. Either remove the branch/test or keep it with a
comment that it is defensive. (Pre-existing, not introduced here: when the automatic
discount wins over a coupon, `ends_at` stays capped at the dropped coupon's end.)

**m4 — Exhausted offers block every later publication of the game.**
`promotion_validation.go:43-45`. This follows design §4 and mirrors expired offers,
but once a limit is reached any unrelated catalog publish (price fix, copy) fails until
staff edit the offer. Add "or disable this offer" to the message so the quickest
unblock is obvious.

**m5 — Reduced motion brightens news.** `game-shell.css:431-434` (`.featured-offer::after
{opacity:.6}`) has the same specificity as `.featured-offer-news::after {opacity:.45}`
(`:355`) and comes later, so news glows more than intended under reduced motion (UX §2:
news static .45). Add `.featured-offer-news::after { opacity: .45 }` inside the media
query. Hover also lifts news to opacity 1; consider capping news hover.

**m6 — Chip can be clipped at 320px.** `game-shell.css:405` `white-space:nowrap` with
"Featured for under a minute more" (~245px at 0.78rem bold) is at the edge of a 320px
card's content box; with `overflow:hidden` on the card it would be clipped silently.
Add `max-width:100%` and allow wrapping (`white-space:normal`) below ~360px, and add
320px to the browser case (UX checklist item 1 lists it; the spec covers 390/1280).

**m7 — "N remaining" can overstate purchasable stock.** With a limit and
`show_quantity` off, a capacity-2 package with limit 10 shows "10 remaining"
(`promotion_projection.go:44` uses `view.Remaining`, which is nil unless
`show_quantity`). This is what both designs specify, so not blocking, but it is a
customer-facing number larger than what can be bought. Recommend a designer/owner
decision: either cap the displayed limit by known finite inventory internally, or
keep as is with the "Not reserved" footnote.

**m8 — Shop "remaining" mixes units and purchases.** Inventory-only shop chips are in
units (unchanged), limit-based shop chips are in purchases, and both show
"N remaining" next to "For 2 items" (e2e fixture: "12 remaining" for a 2-item offer
= 6 purchases). Accepted by design §3, but recommend converting inventory-only shop to
purchases as well (one rule) in a follow-up.

**m9 — Design-to-code deviations to record.** (a) `discovery-model.ts:35` omits the
`.min(1).max(10000).nullable()` from design §7 (intentional so 0 reaches the server;
fine). (b) OpenAPI `count_limit` is not `nullable` (design §7 said nullable); the
editor omits instead of sending null and Go accepts null, so harmless, but note it.
(c) `public-discovery.ts` does not parse `remaining_basis` (design §7); unused by the
UI, so fine. (d) UX §5 help text was reworded to "of this item" per the engineering
wording fix — correct.

**m10 — Accessibility nits.** (a) Chips precede the `<h3>` in DOM order
(`game-discovery.tsx:152-177`), so heading navigation lands after the end time and
count; acceptable per UX order, or place chips after the heading and position them
visually with flex `order` (non-interactive, so no focus-order issue). (b) `<time>` has
both `title` and the same visually hidden text; some screen readers announce both.
Consider dropping `title` or the duplicated suffix.

**m11 — Stagger overlap.** `game-shell.css:328`: 1.6s offsets on a 7s cycle with a
~1.26s pass guarantee overlaps from the fifth card (e.g. index 0 and 5). Overlapping
cards are not in adjacent rows, so visually acceptable; UX §6 item 6 says "never
simultaneous", which is unattainable for >5 cards — record the relaxation.

**m12 — Test gaps (non-blocking).** No component case for a news offer with
`remaining` (must show no count chip), for `visibilitychange` refresh, or a browser
`forcedColors: "active"` emulation; the e2e comment says the sheen runs "on priced
cards only" but never asserts the news card's `::before` is `display:none`. The e2e
`page.clock.install` keeps time flowing, which is fine here because the first label
assertion has a 60s margin and the boundary is crossed with `fastForward`.

## Not affected

Checkout, pricing, discounts, coupons, reservations, capacity and stock code are
untouched; discovery remains read-only (integration test asserts no allocation
writes). `catalog-admin.spec.ts` and `shop-promotion.spec.ts` change only the renamed
checkbox label, which matches `promotion-editor.tsx`.

Verdict: CHANGES REQUIRED

Required for PASS: M1 (shop TiDB scenario incl. min-quantity conversion) and M2
(asserted plans of the generated package and shop queries, restructured if a full scan
appears). m1, m2 and m5 are small and recommended in the same round; the rest may be
recorded or deferred.
