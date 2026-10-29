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
