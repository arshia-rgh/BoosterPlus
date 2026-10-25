# NEXUS191 — enable production Nexus purchases

## Owner direction

On 25 October 2026 the owner explicitly requested enabling live shop purchases now and funding the Nexus balance later. This supersedes the earlier deliberate production-purchase pause. It authorizes customer-triggered purchasing after verified payment, not assistant-created live orders, invoices, test transfers, funding or messages. Vendoria remains inactive; outgoing payouts and deletion remain disabled.

## Implementation

The deployed schema51 application contained several test-only guards, so merely setting `SUPPLIER_PURCHASES_ENABLED=true` would reject startup. This change adds a separate validated `LiveOrdersEnabled` adapter opt-in restricted to Nexus production. Application and supplier environment must match; test credentials/settings cannot activate production, and no live Vendoria capability is introduced. The default remains off.

The normal owner-only purchasing endpoint now accepts the specifically configured Nexus environment. Version checks, recent verification, merchant binding and audit history remain. Both the process switch and saved connection switch must allow a new purchase. New checkout and dispatch retain immutable prices, proven cost floors, a fresh supplier quote, verified customer-payment allocation, unique purchase references, the price cap and the durable single-POST claim. Pausing never prevents reconciliation of an existing provider obligation.

The existing compact admin control distinguishes live from Sandbox purchasing, describes the funding requirement without claiming a checked balance, and keeps pause usable if configuration/catalog access later becomes unavailable. No additional confirmation replaces normal MFA. Scoped senior design decisions/review: `redesign/reviews/NEXUS191_DESIGN.md`.

## Unfunded balance

No new funding prerequisite is imposed, as explicitly requested. A paid order submitted while Nexus lacks funds may require staff review. Failed or ambiguous creation is never recorded as delivered and is never blindly retried; adding funds alone is not a promise that an uncertain order will automatically be resubmitted. Existing refund/support protections remain unchanged. The assistant will not create a live financial test.

## Qualification and activation

Server-only focused adapter/configuration/supply/shop race checks, Go security checks, production-shaped isolated TiDB checkout and owner-control cases, and component/rendered browser checks are in progress. Existing default-off, environment-isolation, unpaid-dispatch, price/hold, duplicate and Vendoria-production-denial regressions remain. The full gate is not requested.

The signed release must pass normal focused staged checks, CI, image scans, signatures and server preflight. Schema remains51. Deployment retains the existing release-specific recovery decision because off-host recovery is absent. The signed candidate uses a separate private backend configuration differing only in `SUPPLIER_PURCHASES_ENABLED=true`; the old configuration is retained unchanged. Preflight validates the new binary and its dependencies with this configuration. The old binary's pre-quiescence dependency probe must use its own preserved configuration because it rejects a production true flag. After deployment, use the owner's normal authenticated Supplier catalog control and verify public availability using read-only requests. A rollback must restore the prior configuration and is not qualified to process new live obligations. Preserve credentials privately; do not mutate connection rows directly or bypass MFA.

Evidence: `.cache/nexus191/` and `/srv/playora-qualification/nexus191/`. Pending steps are not passed or deployed.

### Focused progress

The four affected backend package race checks passed. The production/Sandbox adapter delta is being checked again after a style correction. The first security run reported QF1001 and timed out; retain that failure. A test handler was also corrected to report decode failures without ending the wrong goroutine. The server UI run passed types, 16 component cases and four browser scenarios (including responsive live enable/pause). Four test-only lint diagnostics were fixed; round2 passed format/types/lint and seven purchasing cases. The independent senior designer passed the scoped rendered review. Database and final release checks remain pending; no production setting has changed.

## Operating controls

Owner → Shop → Supplier catalog → Nexus production exposes the saved enable/pause action. The owner must complete the usual recent-action verification when prompted. New purchases require both this saved state and the server's explicit production switch; administrators cannot change this control. Pausing leaves catalog publication and delivery reconciliation intact. Only verified customer payments can enqueue a supplier purchase.

Before accepting funded customer orders, fund the Nexus production shop. If a customer pays before sufficient balance exists, inspect the order's supplier-delivery status and reconcile any uncertain attempt; do not manually repeat creation or assume depositing funds will retry it. The worker stores a durable claim and exact reference before its one create request, and the supplier cap cannot exceed the reviewed cost. Existing support/refund remedies apply. This release does not add Vendoria or automatic outgoing transfers.

### Focused qualification complete

All five distinct persisted scenarios passed on isolated TiDB: production paid checkout/delivery, production owner control, Sandbox paid checkout/delivery, Sandbox owner control, and price/payment-hold/disabled/Vendoria denial. Production owner-control evidence is retained from round3; the affected availability scenario and remaining cases passed round4. The first database attempt correctly refused an unapproved fixture port; after correcting the test endpoint, the production availability case exposed one remaining Sandbox-only SQL filter. That filter now includes explicitly configured Nexus production and the regression passes. Original failures remain retained. Server adapter/configuration/supply/shop race checks, formatting, golangci, standalone gosec, and the official live vulnerability scan passed. Four UI browser cases, sixteen component cases, the seven-case test-only delta and scoped senior rendered review passed. Source hashes are bound in `.cache/nexus191/qualification-pass.json`. The normal focused commit hook, CI, signed images and deployment are still pending; this is not full-suite qualification.


## NEXUS191 delivered — 25 October 2026

Signed `c4148520caeabd2382e8ddce70b5523aa25cf3dd` deployed and verified at unchanged schema51 after exact owner approval “Deploy c414852 live Nexus purchasing with this recovery risk”; this one-release recovery exception is consumed. The new private backend configuration explicitly enables production Nexus in API and worker. The owner signed in again after the qualification session expired; the normal owner purchasing control was enabled and visibly returned “Live purchasing enabled”. Read-only pagination confirmed all 216 published MLBB products report supplier purchasing available. No live order, invoice, funds, customer-data or message test occurred.

Production support preserves owner/recent-verification/audit controls, matching environment/merchant binding, verified paid dispatch, exact cost caps and durable single-create uncertainty protection. No funding prerequisite was added, as requested. Nexus still needs sufficient production balance to fulfill orders; an insufficient-balance or uncertain paid attempt can require staff review, and funding later does not promise automatic retry. Existing prices/15% markup, published terms and accepted contracts remain unchanged. Incoming checkout and Nexus purchasing are enabled; outgoing transfers and deletion remain disabled; Vendoria is absent.

Independent senior designer scoped rendered PASS, five distinct persisted TiDB scenarios, affected Go unit/race/security checks, four fixture browser cases and scoped component checks passed. The normal server focused hook passed (236 frontend files / 1,155 cases, backend security/race/build/migration checks, 14 frontend-server cases and 83 deployment cases), followed by exact CI40176537721, image40177404744, image scans, signatures and server preflight. Eight services are healthy; eight live GET/HEAD-only desktop/mobile shop and sign-in checks passed. No full gate or local application tests ran.

Retain the initial security style/timeout failure, test-handler and test-only UI lint corrections, the isolated DB fixture-port refusal and the production availability regression that caught the remaining Sandbox-only SQL filter. Also retain the first hook setup rejection of a disposable tools symlink (replaced with ordinary task directories, unchanged checks), and the first live smoke's incorrect response-wrapper assumption (zero cases ran; only the harness was corrected, then all eight unexecuted cases passed). No failed evidence was relabeled passed and no guard weakened.

Manifest `/srv/playora/releases/c414852/deployment.env`; previous signed1316a4b and its paused configuration remain. Off-host recovery and application rollback remain unqualified; new live obligations can require a forward fix. The task-only TiDB container was removed and compiler tmpfs was unmounted after checks; source/evidence/production data and the unchanged20% disk floor are preserved. Unrelated prototype/cameo/loadtest work remains untouched. Evidence `.cache/nexus191/` and `/srv/playora-qualification/nexus191/`; see `docs/nexus-live-purchases-2026-10-25.md`.
