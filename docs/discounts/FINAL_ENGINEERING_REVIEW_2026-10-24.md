# DISCOUNT190 final independent engineering review

Date: 24 October 2026. Reviewer: independent senior software engineer, separate from the implementation and the initial refresh reviewer who subsequently implemented corrections.

**Final verdict: PASS — refreshed implementation and focused qualification.** All review findings are resolved. Earlier Not PASS entries below are retained review history. This does not claim the normal staged hook, signed release, deployment preflight or activation has completed, and does not substitute for the independent designer's verdict.

Review base: `b546991273813ef8f033acb29e64a1259129479a` plus the refreshed, concurrently edited discount source. No local tests, live mutation, commit, invoice, funds, publication or message test was performed by this reviewer. Server qualification is supplied by the coordinating agent and must be tied to the final source before PASS.

## Round 1 — changes required; server evidence pending

Reviewed the agreed 13 answers, the initial refresh findings, discount arithmetic/resolution, manager authority and preview/version boundaries, fixed/custom order and coupon capture, manual and supplier shop capture, account and seller pricing, seller consent/lifecycle, settlement and payout eligibility, public projections, and schema/recovery guards.

The eight findings in `ENGINEERING_REFRESH_REVIEW_2026-10-24.md` remain tracked there and are not duplicated here. In-progress corrections for coupon floor, quote read errors, request lock horizon, seller clock/queue/version/idempotency, featured ties/quantity, account reprojection and rollback evidence were visible. Their presence is not a qualification result.

### Additional findings

| ID | Priority | Finding and required correction |
| --- | --- | --- |
| F190-01 | P2 | **The new coupon floor invalidates an already-issued legacy custom quote.** `orders.accept` recalculates coupons through the changed `catalog.couponAmount`. An otherwise unchanged pre-release coupon quote below USD 1.00 now recalculates to USD 1.00 and fails the exact quote comparison. Preserve the original issued quote's pricing semantics while retaining the current coupon eligibility, policy version and usage checks. New estimates, quotes and contracts use the new floor. Prove a pre-schema-51 issued quote can still be accepted at its exact original amount without weakening a newer quote's floor or coupon limits. |
| F190-02 | P2 | **An unused coupon can block a fixed-package automatic price.** Fixed-package `orders.Create` returns an unavailable coupon error before evaluating the automatic discount. A weak code that expires or reaches its limit after the buyer saw `discount_better` therefore blocks an otherwise unchanged expected automatic amount/token. Use the same explicitly classified unavailable-coupon fallback as quote preview, provided the automatic price matches the buyer's expected amount/token; retain hard failures for read/decode errors and never create an unused claim. |
| F190-03 | P2 | **Public tokens disclose seller attribution.** `Rule.Token` emits `d:` while `SellerToken` emits `s:`; both are returned in public price views. Buyers can distinguish seller consignment discounts from PLAYORA staff discounts despite the customer serializers stripping `source`. Use one source-agnostic opaque token format and retain exact equality checks for reservations. Verify public views and captured customer history do not disclose seller ownership/discount source. |
| F190-04 | P2 | **A positive saving is discarded when its whole percentage rounds to zero.** `Outcome.Saves` requires `PercentOff >= 1`, so a USD 1.01 item discounted to the USD 1.00 floor is charged at USD 1.01, and a USD 10.00 supplier item floored at USD 9.99 is charged at USD 10.00. Retain every positive saving after floors. Use an honest less-than-one-percent label (or omit only the badge), rather than discarding the lower price. Verify exact capture and coupon ties for these floor edges. |

### Required completion checks

- The revised seller clock must stop when a reservation begins at or after the accumulated review deadline, before adding that interval. The first in-progress helper still extended expired requests; this is the existing E190-03, not a new finding.
- Runtime readiness must reject non-nullable seller pending/live occupancy keys. They are nullable unique keys whose clearing is essential to request creation and lifecycle transitions; the first reviewed readiness change omitted them. The implementing engineer was notified to include drift probes with the migration evidence.
- Review the final server evidence for the required isolated supplier cost/quantity/capture scenario, buy-first cost floor, migration/readiness/down branches, seller concurrency and payout states, authority/version limits, coupon best-of and lock/clock boundaries. Do not substitute the historical local DISCOUNT179 results.
- Strengthen the existing inconsistent-seller-figures scenario: an internally valid `SellerPrice` at a different base/rate currently passes `EffectiveTerms` because it is not compared with the consented buyer base and captured contract. Recompute the intended figures from the original agreed rate/percent and bind the contract amount/adjustment/discounted buyer snapshot before payout amendment. A discrepancy must preserve buyer settlement and hold the payout. This is part of the initial refresh review's required inconsistent-consent proof.

### Confirmed boundaries in this source round

- Staff writes recheck live authority and recent verification inside the shared authentication transaction; percent limits are enforced again for create, save and activation/resume/start-now.
- Seller consignment is skipped by staff rule resolution and rejected as an explicit staff target. Account coupon categories remain in legacy configuration, but no resale charging path calls them: `ContractDiscount` is boosting-only, and account promotion projection rejects coupons.
- Manual reservations capture the payable amount separately from the unchanged list-price purchase snapshot. Supplier reservations use the saved quote adjustment and amount; later rule expiry does not reprice that quote.
- Seller requests consent to deterministic figures from the original agreement rate. Payout amendment changes only an uncommitted obligation and an identified inconsistency holds the payout without rejecting buyer settlement. Removal retains the reserved buyer's captured price.
- Schema 51 is additive, and the expanded down guard now includes request locks and issued quote adjustments. Activation and recovery approval remain outside this review.

## Round 2

The fresh source bound by `.cache/discount190/focus2-source.json` was reread independently. F190-01 and F190-02 are corrected in source: legacy quote acceptance has its own stored-quote-only floor path, while new pricing uses the new floor; unavailable-coupon fallback is specifically classified and exact expected amount/token checks remain. F190-03 is corrected with one `p:<SHA-256>` format for both origins. F190-04 is corrected by retaining positive cent savings and using an honest `<1%` public label and generic `Discount` arithmetic label. The payout helper now independently recomputes accepted-rate figures and binds them to the commercial snapshot, and nullable lifecycle readiness checks are present.

The source reread found one new regression in the payout hardening: **an approved seller discount still applies publicly after a harmless same-price listing republication, but `EffectiveTerms` now requires the reservation's release to equal the discount request's original release.** A later sale therefore charges the valid discounted price but unnecessarily holds the seller payout. Make reservation/public applicability and settlement provenance agree: preserve unchanged exact monetary consent across republication, or explicitly retire the approved discount before new reservations. Add a persisted republication → reserve → settle scenario. The accepted design closes changed-release requests while pending; it does not silently invalidate an already approved exact monetary agreement.

The first clock fixture also called the unsupported queue filter `on_hold`; the stored-state queue currently accepts `pending` and derives `view=on_hold`. Correct the fixture or implement the intended derived-state API consistently. This is qualification alignment, not evidence that the clock passed.

Focused server qualification is running. **Not PASS** until the corrected republication behavior and matching source-bound receipts are independently checked.

## Round 3 — source corrections accepted; qualification pending

The post-round-2 source was reread independently. The republication regression is corrected: `EffectiveTerms` binds the paid reservation to the immutable purchase's listing/release snapshot and exact original buyer figures, while recomputing the discounted buyer/seller amounts from the accepted agreement and consented percent. It no longer requires a cosmetic republication to retain the original request's release ID. A persisted cosmetic-republication → reservation → settlement case asserts the discounted payout and immutable accepted-list old/new amounts.

The clock fixture now queries the supported `pending` state and checks its derived `on_hold` view. Additional persisted cases cover repeated holds, a hold after expiry, closure committed despite a stale decision, retry after the selected end, and equivalent end instants written with another timezone. Request hashing canonicalizes the end to UTC seconds before looking up a retry; relative end-date validation still applies only to a new request.

One further recovery gap found during review is corrected: a newly issued coupon-only quote at the USD 1.00 floor previously did not block schema-51 rollback, although old code would recalculate it with the old cent floor. The down guard now conservatively treats issued coupon quotes as forward-only evidence. The new isolated case asserts rollback refusal and retained readiness, followed by reversibility after removing the synthetic evidence.

The requested competing-action cases now exist in source: approval versus reservation, removal versus reservation, and approval versus rejection. Other added cases seed approved/creating/uncertain payout states without dispatching funds and assert unchanged payout figures plus successful buyer settlement; a delayed obligation job uses the paid contract once. Existing malformed/altered-consent cases cover inconsistent figures without blocking the buyer. These tests remain unqualified until the server runs them successfully.

Accepted-list projection now includes the captured `original_minor` and an optional percentage pointer, retaining an explicitly serialized zero whole-percent when a real cent saving is below 1%. It validates the captured original/final/saving relationship and refuses an ambiguous stacked capture.

No additional actionable source defect was found in this round. **Not PASS**: the earlier focus-2 source binding predates these additions, and its frontend component/lint failures must remain recorded. Final source-bound server receipts are still required. Complete account reprojection remains a linear all-inventory transaction under the shared fence; keyset reads bound memory and eliminate the previous cutoff/stale-write defect, but do not bound total transaction duration as inventory grows.

## Prepared release-helper review

Reviewed the private, unexecuted `start-hook.py`, `adopt-qualified.py`, `release-candidate.py`, `prepare-server.py`, `pull-images.py`, `pull-image-server.py`, `run-preflight.py` and `preflight-server.py` in `.cache/discount190/`. The source parent is `b546991`; the current deployment baseline is `404fd6b` at schema 50; the candidate targets schema 51. This review is preparation, not evidence that a hook, signature, image pull or preflight succeeded.

Three preparation findings were corrected and reread: the missing image-pull orchestrator is now present; the server image helper now binds the current `404fd6b` manifest/current-release receipt rather than the older `0327200` path; and the hook requires exact equality of the qualified non-document path set and hashes, with an explicit allowance for documentation and `AGENTS.md`. Prototype/cameo paths are excluded, and adoption checks preserve the other index/worktree contents. The image helper transfers only scoped registry pull tokens, retaining the GitHub credential locally and writing neither credential to receipts.

The preflight verifies the signed candidate, unchanged runtime/private configuration, schema-50 current release and additive migration plan. Its migration commands are version/verify/status/plan only. It uses the current schema-50 binary for live dependency checks and defers candidate dependency readiness until schema 51; it neither migrates nor starts the candidate. Its receipt explicitly declines qualified application rollback, retains the prior signed release, records absent/unqualified off-host recovery honestly and marks activation false. Fresh exact recovery approval is still required after successful preflight.

The reviewer also requested an unchanged free-space-floor/headroom check before large image pulls, given the recorded storage-floor history. No cleanup or threshold change was requested. Qualification remains pending; a reported partial run, interrupted isolated database setup or corrected fixture is not relabeled as a pass.

The subsequent accepted-list lint correction adds three explicit parse-error checks after the bounded amount pattern and safely retains the plain price on failure. The readiness fixture uses each subtest's own context. Both narrow changes were reviewed; the coordinator is rerunning their affected server checks and retaining the other unchanged successful cases.

## Cost-boundary follow-up

The supplier fixture's malformed-decimal write initially failed at the typed JSON encoder, before reaching the intended persisted read check. Its correction is appropriate: assert that rejection, use valid zero cost to prove that an unknown positive floor cannot produce a guessed discount, use fixture-only raw JSON corruption to exercise the failed-read boundary, and restore the original binding before completing the captured-quote scenario. This is a corrected test setup, not a passed result until rerun.

**F190-05 (P2), changes required:** when an existing supplier override is already below fresh cost, `Apply` returns no saving and the quote currently retains that below-cost amount. The accepted answer 4 says “Never sell supplier products below supplier cost? … Yes: prices are clamped at cost”; accepted answer 3 likewise says never sell a bought-first account below what PLAYORA paid. The design's no-saving branch cannot silently narrow those explicit business answers to only the additional reduction. Enforce the known floor at a new charging boundary (a fresh supplier quote and the analogous bought-first reservation), preserving existing captured contracts/quotes and the saved override/publication behavior. A new below-cost quote can fail closed pending staff price review; this does not require automatically repricing catalog entries. Add persisted proof for an override below fresh cost and check the bought-first equivalent. Changing guide wording alone does not resolve this finding. The USD 1.00 answer is explicitly about totals after a discount and does not imply a general minimum-price migration.

The prepared image helper now checks the unchanged 20% free-space floor before and after each pull, adding twice the current component's size plus 256 MiB before a missing image. This is a conservative code-only release allowance, not a guarantee about future image sizes; the coordinator will also inspect fresh disk/headroom evidence before the batch and confirm the checked filesystem covers Docker storage. No helper was executed by this reviewer.

### F190-05 implementation reread

The charging correction is sound in source. A fresh supplier quote validates its positive exact cost and rejects a final payable below the upward-rounded cent floor before saving any quote. A new buy-first reservation requires a proven USD paid-cost basis and a payable at least that basis; this happens after the existing idempotent-return path. Consignment and staff-created listings retain their separate pricing rules. Existing supplier quote acceptance and captured agreements are not repriced.

Two new persisted scenarios cover below-cost overrides with no campaign and with a campaign, a fractional cost just above the override, invalid/zero fresh cost, absence of newly created quote/order/contract records on refusal, retained issued-quote acceptance, buy-first reservation retries despite a temporary fixture-only missing proof, refusal after a lower republication and unchanged historical contract data. These scenarios still await successful final-bound server receipts.

One narrow presentation correction remains: the staff preview returns `limited`, a floor above the regular amount, and the unchanged below-cost `with_minor`; the UI labels that number **Customer price**, although new checkout is refused. It correctly says “No reduction,” but should show “Price review required” instead of a chargeable customer amount for this known below-floor case, retaining the regular amount only in the regular-price column. Existing preview fields suffice; the at-floor case and ordinary limited saving should remain unchanged.

## Database evidence audit

Independently checked `.cache/discount190/database-progress.json` against the current integration source and original logs: its 37 required names exactly match all 37 discount/seller-discount scenarios, every recorded log SHA-256 matches the file, and every mapped scenario has an explicit top-level PASS line. Retained passes span `go2` through `go5`; the map does not disguise unsuccessful batches as complete passes. Original failures remain: the initial isolated TiDB instance exhausted its small disposable tmpfs; later synthetic clock fixtures reached session expiry; the first malformed-cost fixture was rejected by the typed decimal encoder. Corrected cases have subsequent passes.

Compared the server-formatted `go2` backend source archive with the current production Go source. The only semantic changes are the three accepted-list parse-error checks and the two reviewed fresh-cost charging guards. Their affected package race tests and persisted commerce cases were rerun in `go4`/`go5`. The current production backend matches the `go5` source binding; `go6` differs only by the added persisted preview assertion and matches the current full backend file hashes. This supports retaining the unaffected earlier scenario passes without repeating the complete suite.

The preview now uses “Price review required” for the below-floor result in source. Its final component/browser evidence and restriction to supplier/purchase cost (rather than the discount-only USD 1.00 minimum) remain to be checked. The initial review also explicitly required live role downgrade and edit/resume/start-now percentage-limit scenarios; the existing persisted authority case did not exercise those branches, so a focused additional case was requested. No new production source defect was identified. Final review remains **Not PASS** while these remaining evidence items are completed.

### Completed backend qualification

The final `.cache/discount190/database-final-evidence.json` now maps **38 unique persisted scenarios** and binds **115 backend paths**. Independently recalculated every listed source/log hash and checked each top-level PASS line; all match. The added live-authority scenario passed in `go7`: valid owner previews cannot authorize an administrator's over-50% edit, resume or scheduled start, including when the caller retains a stale owner principal after a persisted downgrade. Denials preserve versions/revisions/success audits; fresh 50% edits and actions succeed. `go6` passed the added below-cost preview metadata assertions in both campaign states.

The original `go1` receipt/log proves race-test passes for discounts, discountmanager, catalog, orders, resale, shop, payments, migrate and database. Comparing its focus-2 source binding with the next round identified only orders/resale/migrate production changes, covered by `go2`; the later accepted-list and two cost-guard changes have their affected `go4`/`go5` reruns. The initial superseded integration run remains recorded as superseded, not passed. All identified backend findings are resolved and qualified.

The final preview source restricts the review-required state to known supplier/purchase costs above the regular amount. The discount-only minimum remains “No reduction,” with explicit component coverage. UI8 passed nine of ten focused browser cases; WebKit's 820px account-card bounds case failed and is retained. The overall review remains **Not PASS** pending the final presentation correction and matching frontend qualification; no backend work remains from this review.

## Final independent verdict — PASS

All original E190-01–08 and additional F190-01–05 findings, payout-consent/republication corrections, required authority coverage and staff-preview issues are resolved. The latest frontend correction gives private preview account cards intrinsic height; the bounds test was strengthened with a top-edge check rather than weakened. The historical purchase component selector was updated to the actual split currency/amount markup while retaining the visible exact amount assertion.

Independently verified the completed final evidence:

- `database-final-evidence.json`: all 38 required persisted scenarios have matching SHA-256 logs and explicit PASS lines; all 115 bound backend paths match the workspace. The nine-package race run and focused reruns cover every later production correction, as documented above.
- `ui9/state.json`: format, type check, lint, affected purchase components and browser checks all exit zero. `ui9/report.json` contains 14 expected Chromium/WebKit cases, each passed on retry 0, with zero skipped, unexpected or flaky results. This includes both browsers at 320/390/820/1440, real old/new prices, below-cost review, missing artwork and 200% text bounds.
- `ui9/source-before.json` equals `source-after.json`; all **938** frontend file hashes match the merged local source. UI8's unchanged price/preview/presentation components passed; its only component failure was the historical selector corrected and passed in UI9. The earlier 105 affected-component pass and unaffected browser-flow evidence remain retained; these overlapping rounds are not added together as a fictitious unique test count.
- `final-source-map.json` contains exactly the **207 current changed code paths**, excluding documentation and the preserved cameo/prototype work. Every file hash agrees with both the workspace and its final backend/frontend evidence. No unqualified extra code path is present.

Evidence identity:

| Receipt | SHA-256 |
| --- | --- |
| `final-source-map.json` | `b29047611cb8f936026b328180246ba55280cd4bcb97e99ba094a0c38a867490` |
| `database-final-evidence.json` | `ab43d2d0d77337246eabf9c6425ea21934e989be43153e82ddd863c33fe6aa84` |
| `ui9/source-after.json` | `0b91aa250577c5433185d620f65cb7c1ddc28c317a16cc40c424544c453c7d1a` |
| `ui9/report.json` | `f2e34b530a1280b77987baa43c248685818666b7ca1053cbc17c1f7ecb1487d2` |

This PASS covers the reviewed refreshed discount implementation and its server-only focused evidence. Original unsuccessful/interrupted attempts remain recorded. No full gate, local test, live financial/publication/message test or production migration was performed by this reviewer. The all-inventory projection transaction's linear scaling remains the documented nonblocking limitation. Proceed through the normal staged hook and signed release/preflight only after the separate design review passes; activation still requires the owner's fresh exact recovery decision for this candidate. Schema-50 images are not qualified rollback after schema 51.

## Normal-hook test-only follow-up

The first actual normal staged hook stopped at seven test-only lint findings in `discount_engineering_refresh_test.go`: six shadowed count-error variables and one unchecked amount parse. Its original receipts and the previously qualified source maps are preserved in `.cache/discount190/hook-attempt1/`. No production source changed.

Independently proved the exact narrow delta by reversing only those seven corrections in memory and matching the resulting SHA-256 to the prior bound test file (`1b089cdd55b8fde141bcfd0f462ce1a5b36e8b568f3f8a006f77b5f23fad0554`). All other 206 code paths still match. The current test hash is `c7485bc75a296f1edb621621e9688ae2515fb78992a695fe35252650f426f7f3`. Error-variable renames preserve assertions, and the parse check strengthens the historical-price assertion. The selected `go8` rerun covers exactly the three affected persisted scenarios plus lint. The prior engineering PASS remains valid for the unchanged implementation; final qualification of this updated test-source binding is conditional on the pending `go8` receipt. No local test was run.

### Updated test-source bridge — PASS

Independently verified `go8`: integration-tagged backend lint reports **0 issues**, and all three affected persisted scenarios pass, including both campaign subcases for the buy-first boundary. Verified every source hash and mapped PASS-log hash/line in the new immutable v2 receipts. All 38 required persisted scenarios remain qualified. Exactly one of 207 changed code paths differs from the original map—the reviewed test-only lint correction—and the other 206 remain unchanged, so the final frontend/design evidence is unaffected.

- `final-source-map-v2.json` SHA-256: `d925a80675db7ce991daf76cc831bfbf5417be7cd5603318db0590a1895bf796`.
- `database-final-evidence-v2.json` SHA-256: `bd8aa411ea7aeabd8a73fc6103c06f1d7f6b89bbc4318fb31a96896031b6fd26`.

**Final independent engineering PASS is confirmed for the v2 source binding.** The original maps and failed normal-hook receipts remain untouched. The normal hook retry, signed candidate and preflight are still separate subsequent checks; this bridge does not claim those have passed or authorize activation.

## Upload-focus follow-up — PASS

The second actual hook exposed a real, pre-existing upload-focus timing race. An old passive effect could read a newer removal focus request while the chooser was still disabled, consume that request, and leave focus on the page body after removal completed. The retained temporary diagnostic reproduces that failure with the passive effect and passes with synchronous layout timing.

Independently reviewed the narrow correction in `frontend/app/media/attachment.tsx`: only focus restoration moves to `useLayoutEffect`, settling the committed focus request before a later action can replace it. The busy guard, body/root/Safari-ancestor checks, protection against stealing another field's focus, upload/removal behavior and authorization remain unchanged. The original rejected-upload regression is intact; a new deterministic parent-layout harness exercises removal before the old passive effects could run. Its initial unnecessary outer-scope mock dependency warning was corrected without weakening the test. Original hook, diagnostic and lint-failure evidence is retained; the unused copied stop branch was removed without invocation.

Verified `.cache/discount190/intake-focus-final2/state.json` and logs: format, types, lint and all **8 affected component cases** pass. Its before/after source snapshots agree and all **938 frontend hashes** match the local source. Exactly two frontend files differ from UI9; every one of the previous **207 v2 code paths remains unchanged**, including all discount and backend financial source.

The additional qualified files are:

| File | SHA-256 |
| --- | --- |
| `frontend/app/media/attachment.tsx` | `08e19e062b954ad19d41f7e05320308c0ecf7b2d37a3010a2bdd0da9cdc74c7d` |
| `frontend/app/media/intake-image.test.tsx` | `602163d9cc0baea75852bfaa102d87dfb8e5b1f836db3dd5cd039757c21ec3f0` |

Final frontend snapshot SHA-256: `b9e87b5fb91093b62528c9c83ca22b819d4e25b5f926388fdf3de06fec62b8b4`. **Independent engineering PASS extends to the v2 source plus these two files.** No additional source change or test rerun is requested by this review. The normal hook retry remains a subsequent required check; the review document is frozen for that retry.
