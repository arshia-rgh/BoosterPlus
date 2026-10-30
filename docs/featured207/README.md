# FEATURED207 — featured offer purchase limit, relative end time and shine

Owner request (30 October 2026): featured offers (any product) get a count limit beside the
time limit; show "Ends in 2 days / 1 week / 3 hours / 15 minutes" instead of an absolute date
and "3 remaining" for count-limited offers; make featured offers shine. Owner decision on the
count: real purchases of the featured item since the offer started; the card disappears at 0;
the item stays buyable at its normal/discounted price (no checkout, pricing, reservation or
discount change).

## Decisions

- Engineering: [ENGINEERING_DESIGN.md](ENGINEERING_DESIGN.md); design: [UX_DESIGN.md](UX_DESIGN.md).
- Optional `count_limit` (1–10,000) on package and shop promotions only, stored in the catalog
  release configuration JSON — no migration (schema stays 57). News has no purchases; an
  account listing is one item.
- A purchase = a verified payment allocation whose time falls in [starts_at, ends_at), on a
  settled agreement that is current on a queued/in-progress/on-hold/completed order of the
  exact package+variant or shop product+variant. Unpaid, reversed, retired, cancelled or
  refunded purchases do not count (a refund frees a slot). Orders, not units. Purchases are
  not attributed to the card; every paid purchase of the item counts.
- Public view: `remaining` = limit − purchases (card hidden at ≤ 0) with
  `remaining_basis` `limit`/`inventory`; with stock display on, the lower of limit headroom and
  real stock (shop stock converted to whole purchases at the minimum quantity).
- Publication refuses an already-reached limit whose start has passed.
- Relative time is computed in the browser (discovery is client-fetched), floored to
  week/day/hour/minute/"under a minute"; one timer fires exactly at the next label change or
  expiry; returning to the tab refreshes it. Exact UTC end in `<time datetime>`, `title` and
  visually hidden text. Under 24 hours and ≤ 3 remaining use the filled champagne chip.
- Shine: champagne-to-green gradient border, inset breathing glow (opacity only) and a slow
  staggered sheen (transform only), reduced to keep the muted footnote ≥ 4.5:1 at its
  brightest; OS reduced motion removes sheen/breathing/lift; forced colours fall back to a
  plain bordered card; news cards are quieter.
- Copy: absolute "Featured until/Ends <date>", "at last check" and two disclaimers replaced by
  the chips and one footnote "Not reserved. Price and availability are confirmed when you
  continue."; coupon line "Code X is added when you continue."; plain/coupon prices now
  new-first with a labelled struck original.
- Admin editor: "Purchase limit (optional)" beside the dates for package/shop; invalid entries
  stay as 0 so the server rejects them on the field; target changes clear it; stock checkbox
  renamed "Also show stock left from real inventory" with a hint.

## Reviews

- Engineering: round 1 CHANGES REQUIRED (shop scenario, real EXPLAIN) → round 2 PASS → round 3
  delta check after the design rounds (see `ENGINEERING_REVIEW_ROUND*.md`).
- Design: rounds 1–4 CHANGES REQUIRED (wrapped chip alignment, news hover glow, heading order,
  account label, coupon price order, editor hint spacing incl. wrapped labels) → round 5 PASS.

## Server-only focused evidence (`/srv/playora-qualification/featured207/`)

- backend1 FAILED golangci errcheck on the new test's `rows.Close` (preserved; fixed).
- backend2 PASSED gofmt/vet/golangci/gosec/govulncheck/race (`internal/catalog`) and five
  isolated TiDB scenarios: `TestFeaturedOfferPurchaseLimit`, `TestFeaturedShopOfferPurchaseLimit`,
  `TestDiscoveryPromotionsReviewedTargetsTimeCapacityAndPrivacy`,
  `TestShopPromotionReleaseStockAndPrice`, `TestDiscoveryPauseDirectPurchaseAndExistingReplay`.
  The exact production count statements are `EXPLAIN`ed and asserted free of full table/index
  scans (package: `package_capacity` → orders PK → `payment_contract_allocation`; shop:
  `orders_discovery_game_state` → contracts PK → `payment_contract_allocation`; pseudo stats).
- frontend1–9 failures preserved: formatting; test expectations that ignored the running page
  clock ("2 more days", "58 minutes" were correct floors); review-spec harness (paused clock
  1 s past start, a shared Vite dependency cache between two fixture servers reloading pages,
  axe timers under a paused clock, unscaled gap bounds at 200 % text). No product defect.
- frontend11 PASSED the same stages on the final committed source (205 component, 30 Chromium browser cases); frontend10 PASSED contract/format/types/lint/205 component cases (`app/catalog`)/build/
  server/22 Chromium browser cases (desktop + Pixel 7); frontend5 passed `featured-offers.spec`.
- Not run: the persisted-backend browser journeys `catalog-admin.spec.ts`/`shop-promotion.spec.ts`
  (only their checkbox label text changed), WebKit/Safari, full gate, local application tests,
  live purchases/invoices/funds/messages.

## Known limitations

- Old binaries ignore `count_limit` (display only; a draft re-saved by an old binary drops it).
- Query plans were verified on pseudo statistics; check `EXPLAIN` against production at release.
- A limit-only "N remaining" can exceed real stock unless stock display is also on; shop
  stock-only counts stay in units (both per the design docs).

## Delivery — 30 October 2026

- Commit `445ecff` (parent `1707e09`) created by the normal focused server hook release3 (260 frontend
  files / 1,408 cases plus backend and deployment checks). release1/release2 were made stale by
  concurrent pushes and are preserved. adopt.py stopped on a status-parsing bug in the script after
  update-ref/reset had succeeded; the state was verified and pushed non-force; the script was fixed.
- Exact CI 41001421590, image release 41002582342, five image scans, signatures (existing key) and
  signed scanner controls passed.
- Preflight passed; it expired before the owner's reply, so it was archived as `preflight-attempt1`
  and refreshed (passed again, unchanged risk; production `EXPLAIN` without full scans). The owner
  answered “Deploy it” to the explicit decision “Deploy 445ecff featured offers update with this
  recovery risk”.
- Activation reached `deployed_verified` at schema 57 (no migration); public listings and discovery
  preserved; eight services healthy on the pinned images. Manifest
  `/srv/playora/releases/445ecff/deployment.env` keeps the STORAGE208 external media settings; the
  operations media pointer names it and embeds its previous content.
- Live verification: 12 GET/HEAD-only browser cases passed (listing/discovery JSON, home/game/news at
  1440 and 390, three portal sign-ins, served game bundle contains the new footnote and chip code).
  No featured offer is currently published, so live card rendering was not observed.
- Previous signed `4828365` is retained. Off-host recovery and application rollback remain
  unqualified; a forward fix may be required.
