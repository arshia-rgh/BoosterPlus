# Nexus delivery retries — NEXUS192

Owner request, 25 October 2026. Base main `06cda9d`; live application `c414852`, schema51. Implementation and qualification are in progress; no release is claimed.

## Scope and decisions

- Owner/administrator can deliberately retry a confirmed retryable Nexus delivery using the existing paid customer order. Insufficient balance uses **Retry after funding**; other documented recoverable failures use **Retry delivery**. No new checkout or customer charge.
- Persist each attempted purchase and its unique reference before dispatch. A retry creates a new reference only after authoritative evidence proves the preceding attempt safe. Never reset or reuse an uncertain attempt. Serialize against staff double clicks, workers, callbacks, refunds, cases and identity changes.
- Fresh product/quantity/price and paid-contract checks remain mandatory; original supplier price cap and customer amount cannot increase. No automatic retries. Unknown outcomes, partial delivery, delivery-unconfirmed and conflicting evidence remain quarantined.
- Preserve complete bounded error responses encrypted at rest, with credentials/recipient secrets removed; expose diagnostics only through authenticated staff access and audit. Preserve previous attempts and distinguish missing historical evidence from a confirmed failure.
- Recoverable issues remain a customer delivery delay, with no supplier/balance/internal error details. Confirmed terminal account/region/one-time-item failures appear in customer order history with plain support guidance and existing remedies. Never falsely report success or an automatic refund.
- Supplier adapter documentation verified from the official Nexus Markdown API on 25 October. Its `externalId` is reusable after a failed order: an ordinary POST retry is a new chargeable order. `DELIVERY_UNCONFIRMED` must never be treated as a safe retry, even if uncharged.

## Design and qualification

The independent senior UI/UX reviewer `/root/nexus192_design` specified a compact staff attention panel, inline retry confirmation, closed diagnostics/history, meaningful customer delay/terminal states and keyboard/focus/error handling. The independent final rendered review passed after two rounds; see [review](redesign/reviews/NEXUS192_DESIGN.md). Scope includes shop order fulfillment and staff queue discovery, not unrelated redesigns.

Server-only focused security/race/unit, isolated persisted TiDB retry/concurrency scenarios, migration/readiness, component and fixture browser/accessibility checks. No full gate, local application tests, real supplier purchase, invoice, funds or message test. Preserve failures and unaffected work. Normal main commit/push, CI, image scans/signatures and preflight; fresh exact owner recovery decision before activation because off-host recovery remains absent.

## Staff operation

Open **Admin → Shop delivery → the order → Fulfillment**. A confirmed funding rejection shows **Retry after funding**. Fund the same Nexus environment, then review the inline confirmation and confirm with normal recent staff verification if requested. The request records a new purchase attempt against the existing payment; it never opens another customer checkout. Other documented safe failures show **Retry delivery**. A fresh balance, product requirements, original cost limit, paid contract and case/hold checks still apply.

An uncertain request remains locked until its status is checked. **Check delivery status** schedules an authenticated supplier read, never another purchase. Unknown outcomes, partial delivery, unconfirmed delivery and contradictory historical callbacks cannot be retried from this control. Terminal region/account/one-time-item failures require customer support resolution, not blind resubmission. Staff cannot raise the charged price or silently alter the recipient through retry.

**Supplier diagnostics and history** lists attempts, references, timestamps and returned codes. Response bodies require recent verification, remain encrypted for 30 days, and disappear from the view after one minute or loss of focus. Authorization, submitted account details and delivered codes are redacted; exceptionally large responses are explicitly marked as truncated. Previously discarded response bodies cannot be recovered or invented. Historical attempts without authoritative safe-failure evidence stay unavailable for retry.

Customers see a delivery delay for internal recoverable problems and are told that no further payment/order is needed. Confirmed terminal issues explain the relevant account or region problem in plain language and direct the customer to their existing order messages. They never receive Nexus balance, raw codes, supplier diagnostics or retry controls.

## Qualification record (release pending)

- Twelve isolated persisted test functions passed, including six concurrent identical retry requests, late/contradicting old callbacks, new signal revocation, payment/case holds, terminal/partial/unknown failures, original cost fences and schema52 readiness. Original fixture-mail-drain failure is retained; only the test harness was corrected to use its already-authenticated administrator.
- Senior design round1 identified lost feedback/focus across real refresh and contradictory uncertain-request guidance. Round2 uses the real delivery panel, persists feedback above its loading boundary, stops access-denied refresh loops and focuses one uncertainty message. Twenty scoped browser/accessibility cases passed at 1440, 768, 390 and 320 pixels. A further authenticator-completion case and 30 component cases passed; separate-request concurrency passed (six different request IDs produce one new attempt), and encrypted diagnostic persistence was rechecked after the bounded-response adjustment. Thirteen distinct persisted test functions passed overall.
- Earlier lint/test/harness failures are preserved under `.cache/nexus192/` and `/srv/playora-qualification/nexus192/`. No passed full-suite claim, local application tests, real supplier order, checkout, invoice, funds or messages.
- Migration52 retains per-attempt history and encrypted diagnostic references; its down migration refuses destructive rollback. Recovery after activation is a forward fix. Live activation still requires the owner's fresh exact recovery decision after signed-image verification and preflight.

- Final focused backend formatting, lint, gosec, live vulnerability scan, five package unit/race checks and integration compilation passed. Normal focused staged commit checks, CI, signed-image qualification and activation remain pending.

- First normal focused hook stopped at the packaged-migration test’s stale literal count (51). Updated that explicit expectation to52; the runtime/schema parity assertion remains. Preserve the failed hook log. The passed persisted scenarios are not rerun for this test-only correction.
- The second hook passed all backend checks and stopped on formatting of the new browser fixture’s HTML entry point. Only whitespace and self-closing void-element formatting changed; the fixture contents and application behavior are unchanged. Both failed hook attempts remain preserved.
