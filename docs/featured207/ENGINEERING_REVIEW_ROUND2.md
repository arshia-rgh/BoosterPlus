# FEATURED207 — independent senior engineering review, round 2 (30 Oct 2026)

Read-only source review of the round-1 corrections (`ROUND1_RESPONSE.md`). I ran no
tests, builds or containers. The server results below (backend2 static/security/race
checks, five persisted TiDB scenarios, the logged plans, frontend component/type/lint/
build) are the coordinator's reported evidence and were not re-executed here.

## Round-1 findings

| ID | Status | Notes |
|----|--------|-------|
| M1 shop TiDB coverage | **Resolved** | `TestFeaturedShopOfferPurchaseLimit` (`featured_limit_test.go:216-267`) counts the exact product and variant once per order. Another variant and another product are excluded. It covers the limit basis, and stock in purchases (3 units / min 2 = 1, which would read 3 without the conversion, so the test does catch a conversion regression). The card is hidden once the limit is reached. `purchasesFromStock` is now a pure helper with table cases. |
| M2 asserted plans | **Resolved** | `FeaturedPurchasesQuery` is the single source of the statement: production executes it unchanged (`promotion_limit.go:59-76`) and `assertIndexedCount` `EXPLAIN`s the same text and arguments, failing on `TableFullScan`/`IndexFullScan`. Package starts from `package_capacity`, shop from `orders_discovery_game_state`, and both reach `payment_allocations` through its unique `contract_id` index, which matches the reported plans. |
| m1 target switch | Resolved | Explicit `package`/`shop`. Any other target returns an error, and static validation (`ValidateConfiguration`) runs before `validatePromotionTargets` in both publish and preview, so staff get a field issue, not a 500. |
| m2 assertions | Resolved | `== 2`, plus retired/expired and other-game cases. |
| m3 dead discount line | Resolved | Branch and impossible-payload test removed. The test now asserts that no second end time appears. |
| m4 message | Resolved | "…or disable this offer." |
| m5 reduced-motion news | Resolved | `.featured-offer-news::after { opacity: .45 }` inside the media query. |
| m6 chip at 320px | Resolved | Chips may wrap (`line-height: 1.25`). 320px added to the browser case. |
| m7–m12 | Recorded | Deferral accepted. These follow the two design docs or the owner's request, or belong to the designer and browser rounds. |

## New-code check

- **SQL.** Both statements put the binding to the current agreement in the join
  (`o.current_contract = c.id AND c.order_id = o.id`). States, `settled`, the
  `game_id` on both tables and the half-open window are unchanged from round 1, so
  there is still no double counting.
  - All values are bound as `?` arguments. The state literals are constants, so there is no injection surface.
  - Time arguments go through the same driver location as Ent's predicates.
- **Execution.**
  - `client.QueryContext` is available (Ent `sql/execquery`).
  - In publication it runs on `tx.Client()`, so the count reads inside the staff transaction.
  - `rows.Close` is joined into the returned error and runs before the next statement on that connection.
  - A missing row is an error, never zero.
- **Projection.**
  - `purchasesFromStock` returns the original pointer for non-shop targets and for minimum ≤ 1.
  - The view's `Remaining` is only replaced through `featuredRemaining`, and inventory-only behaviour is unchanged.

## Remaining minor notes (non-blocking)

**n1 — Plan stability under real statistics.** The asserted plans were obtained with
pseudo statistics on a small fixture. With production statistics, TiDB could still
prefer a hash join that scans `payment_allocations`; the current volume (hundreds of
rows) makes that harmless today. Recommend one of:
- an `EXPLAIN` (it does not execute the statement) of both statements against the production database during release preflight, recorded with the evidence;
- or index-join hints (`/*+ INL_JOIN(o, a) */` / `INL_JOIN(c, a)`) if the plan differs.

**n2 — Shop exclusions are partly inferred.** The shop scenario covers variant and
product. The shop statement repeats the state, settled and window predicates as
separate text, but its unpaid/retired/cancelled/outside-window and other-game cases
are covered only by the package scenario. Two or three extra `buy` rows (cancelled
order, allocation at `EndsAt`, another game) would make the shop statement
independently proven. Optional.

**n3 — Clock input.** `game-discovery.tsx:60-65` still feeds `discount.ends_at` into
`useFeaturedClock`. That end is never earlier than `ends_at`, so it only adds harmless
re-renders. It can be dropped now that the discount line is gone.

**n4 — Browser clock determinism.** The e2e case lets the page clock run, then jumps
61 s. "Ends in 59 minutes" holds only while less than ~59 s of real time pass before
the jump: axe plus three screenshots is far below that, but the test now depends on a
timing assumption. `page.clock.pauseAt(NOW)` after `install` (then `fastForward`)
would make it exact. The coordinator reports this browser case is being rerun; record
its result before the release, since this round has no browser evidence.

**n5 — News hover glow.** `.featured-offer:is(:hover, :focus-within)::after`
(opacity 1) also applies to news cards. Cap it at a lower value if the designer
wants news to stay quieter. This is a designer-review item.

## Unchanged / preserved

Checkout, pricing, discount, coupon, reservation, capacity and stock code remain
untouched. Discovery stays read-only (asserted), with no new migration and no cache.
Old releases decode with no limit. The two label-only e2e edits match the editor.

Verdict: PASS

Conditions outside this code review:
- record the pending browser rerun result;
- complete the designer's rendered review;
- normal release qualification.
n1 (a production `EXPLAIN` at preflight) is recommended evidence, not a code change.
