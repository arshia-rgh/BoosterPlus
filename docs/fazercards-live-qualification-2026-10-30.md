# FazerCards native qualification — 30 October 2026

## Current status and authority

The owner authorized continued implementation while testing the already purchased voucher on another account. No new purchase, replay of a live purchase, wallet funding, subscription renewal, email or supplier activation is authorized. The two previously authorized purchases are consumed. Private response bodies, recipient details and redemption codes stay in protected evidence, never this document or Git.

The controlled Brazil top-up delivered 86 diamonds and the owner confirmed receipt. The controlled 56-diamond voucher was issued but could not be redeemed on the Brazil account. The owner is testing an eligible account; its registration country and successful redemption are still pending. FazerCards purchasing remains disabled. Existing Nexus purchasing remains enabled.

## Corrected upstream contract

The latest supplier reply supersedes its earlier claim that orders echo `idempotency_key`. Actual authenticated creation and detail responses use `id`, `kind`, `total_usd`, nested top-up `fields`, `status_history`, nullable `completed_at`, and (for vouchers) `cards`. The list does not echo the caller's key. Never identify a purchase by matching its SKU, recipient, amount or approximate time.

Only the authenticated response to the exact persisted POST can bind a new provider order ID. After that binding, observation uses authenticated GET with exact merchant, ID, SKU, recipient, quantity and USD checks. A creation receipt never by itself authorizes delivery.

The supplier documents account-scoped idempotency for seven days. Lost-response recovery may send the exact sealed body, endpoint and key again, at most three durable recovery claims and only within six days of the immutable first-attempt time. A crash consumes a claim. Every claim rechecks current payment, cases, staff resolution, connection permissions, selected route and a fresh cost below the original ceiling/customer total. Account verification happens before the final durable claim. No alternate supplier, new key, second customer charge, automatic cancellation or reset after expiry.

An explicit rejection, schema/identity conflict, expired attempt or exhausted budget goes to staff review. Transient transport failures, rate limiting and server failures may retain bounded same-key recovery. Old attempts gain no replay permission through migration. Known-ID GET observation remains possible when purchases are paused or the replay window expires.

## Voucher restrictions

FazerCards specifically confirms that its MLBB voucher category excludes accounts registered in Brazil, Indonesia, Malaysia, Philippines, Russia and Singapore. Official redemption location: https://www.mobilelegends.com/redeem. These exclusions must be part of equivalence/eligibility; the label Global is not proof of unrestricted redemption. Do not apply this restriction to direct country-specific top-ups or to unrelated Nexus codes. Existing immutable agreements remain unchanged. Code delivery stays unqualified until the owner's eligible-account test succeeds.

## Implementation and verification

Implemented native decoder/binding and the durable recovery fences. Schema57 adds replay permission (false for existing attempts), a nonnegative recovery count and the last recovery timestamp. The original attempt time, selected supplier and sealed input remain immutable. Known-ID reads and staff-requested status checks cannot spend. Background recovery respects persisted order/merchant backoff, current payment/case/owner controls and an immediately preceding cost check. A late response is retained privately without replacing a manual decision.

Stopped recovery now opens under “Delivery needs support review,” with diagnostics and explicit no-replacement guidance. The customer sees a pending delivery delay, never the supplier's private error or an automatic failure.

Independent senior engineering source review passed after the request-correlation, final-authorization, shared-backoff and late-receipt corrections. Senior design source/flow review passed in round2 and rendered review in round4 (390px and1440px). The rendered round3 contradiction between “Checking delivery status” and “Automatic recovery stopped” was corrected and covered by API projection/browser assertions. Review records are in `docs/redesign/reviews/FAZER205_ENGINEERING.md` and `FAZER205_DESIGN.md`.

Server frontend2 passed formatting/types/lint,41 component cases and32 Chromium browser cases. Backend1/2 passed affected race/compile checks but stopped on recorded lint findings; backend5 now passes compilation, golangci-lint and standalone gosec. Preserved backend2 race passes cover the affected packages, backend3 covers shop race checks, and backend4 reruns the two packages changed by lint corrections. Backend3/4 exposed a test-only store-reference error, now corrected. All28 distinct isolated persisted scenarios passed against the final source, including four Nexus/pricing compatibility cases. The test container was removed after completion; SQL remains bound to the unchanged dispatched snapshot. Frontend1's passing cases are preserved, not represented as the corrected render pass. The initial database launcher was prevented from starting by failed static prerequisites. No production database was touched.

No full gate or local application tests. Migration57 is forward-only; production activation requires a new exact recovery decision. Never run migrations down on production.

Preserve every initial failure and blocked database-start record. The normal focused commit hook is required before committing this checkpoint; no signed release, production deployment, live replay qualification or FazerCards activation is claimed.


## Global voucher notice follow-up (FAZER206)

The owner clarified that the six-country restriction applies only to FazerCards Global MLBB vouchers; currently that is their only MLBB voucher region. The exact category, provider connection and gift-card type identify the notice. Do not infer it from a title or apply it to future regional vouchers, other games, direct top-ups or Nexus-only products.

Current product details and pre-payment review show: “Redemption is blocked by the game on accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia.” Staff see the same notice in the imported catalog, offer editor, draft terms and current preview. Historical release previews and accepted orders remain unchanged. This is an additive response projection, with no availability change or source-evidence mutation.

The owner also tried the existing voucher on an account described as India-region and received “Please check the information you entered and try again”. Original registration country and use of the official redemption route are unconfirmed. This does not prove a new India restriction or successful voucher qualification. No further live purchase or replay is authorized. FazerCards buying remains off; Nexus remains unchanged.

The requested combined deployment includes FAZER205's forward-only migration57 and this notice. Normal signed qualification and a fresh exact recovery decision remain required before activation.

FAZER206 focused server checks passed: formatting, contracts, types, lint, standalone gosec, affected race checks, 47 scoped component cases and five Chromium browser cases. Three distinct persisted scenarios passed: public/private notice scope and immutable history, bounded public reads, and private catalog permissions/source preservation. The private-import scenario initially failed in its test setup; only that failed case was rerun, preserving the other two passes. The final static rerun covered the corrected test fixture; unchanged application race results were retained.

Preserve frontend1's lint failure, frontend2's duplicate-landmark failures, the pre-test database1 cancellation, database2's fixture failure and the initial collection guard stop. No full gate, local application tests or live financial/message tests ran. Independent senior engineering and rendered design reviews passed after the draft-authority, heading-size and release-helper corrections. Review records are `docs/redesign/reviews/FAZER206_ENGINEERING.md` and `FAZER206_DESIGN.md`. The normal server focused commit hook and signed release/preflight remain the next steps; deployment is not yet claimed.

## Deployed combined release — 30 October 2026

The owner approved exactly: **“Deploy 4828365 FazerCards integration and Global voucher notice update with this recovery risk.”** Signed `48283655ba9b2edf91726de64b9f7f45c4af6a9a` is deployed and verified at schema57. This one-release exception is consumed. Migration57 ran once; candidate dependency/readiness and all eight service/image checks passed. Existing public listings and runtime settings were preserved. Previous signed7203335 is retained for evidence, but never restart schema56 application code against57 and never migrate production down. Off-host recovery remains unavailable and recovery may require a forward fix.

The notice is limited to exact FazerCards Global MLBB voucher bindings and reads: “Redemption is blocked by the game on accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia.” Current product/review and staff catalog/preview views show it without changing historical releases or accepted orders. Other vouchers, games and direct top-ups do not inherit it. FazerCards purchasing, including code delivery, remains disabled. The earlier Brazil direct top-up succeeded, but voucher redemption remains unqualified; an India-region attempt failed without confirmation of original account registration or the exact redemption route. No new purchase or live replay was attempted.

Verification retained FAZER205's28 persisted scenarios and its scoped component/browser evidence. FAZER206 added three persisted scenarios,47 scoped component cases and five Chromium cases; format/contracts/types/lint/gosec and affected race checks passed. The unchanged normal focused hook passed259 component files/1,401 cases plus backend static/security/race/build and repository/deployment checks. [CI40988158663](https://github.com/arshia-rgh/BoosterPlus/actions/runs/40988158663) and [image release40989603786](https://github.com/arshia-rgh/BoosterPlus/actions/runs/40989603786) passed, including scans and signature verification. Independent engineering/design and deployment-helper reviews passed.

The live read-only verification passed eight cases across desktop/mobile home and shop, both staff login pages, anonymous product listing and list/detail notice parity. It sent only GET/HEAD requests with page JavaScript disabled; exact restriction rendering remains qualified by fixtures, not a claim that a FazerCards voucher is publicly purchasable. The initial geometry assertion ran before a stylesheet completed; diagnostics showed the shop fitting after load and font readiness. The corrected check retains the strict no-overflow assertion. Preserve original logs/screenshots and all earlier static/browser/database fixture failures.

Also preserve the pre-adoption documentation drift stop and both preflight preparation stops. The first used the shared worktree after another task changed contracts; a clean detached copy of the tested commit resolved it. The second was a missing copy of the already-tested database runner; exact-hash restoration and full evidence validation resolved it. No application tests or image builds were repeated for packaging. Concurrent storage/FEATURED207 code was not deployed.

The active manifest is `/srv/playora/releases/4828365/deployment.env`. Private receipts are `.cache/fazer206/` and `/srv/playora-qualification/fazer206/`. The active sourcing197 private backend configuration remains production data, never cleanup. Checkout and Nexus buying stay enabled; FazerCards buying, outgoing payouts and deletion stay disabled; Vendoria is absent. No full gate, local application tests, new live financial, upload or message tests ran.
