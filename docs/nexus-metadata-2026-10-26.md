# Nexus metadata correction — 26 October 2026

The owner relayed GameCore’s confirmation that `isReleased` is informational metadata and authorized ignoring it and publishing the eight previously approved MLBB Global offers. This supersedes the release-flag condition in AUTOSUPPLY194.

## Scope

- Ignore the provider field in imports, fresh quotes, checkout, publication and scheduled cost/availability checks. Retain legacy serialized fields only to decode immutable history and exact approval snapshots.
- Normalize an old metadata-only hold to availability-check pending. Clear it on a fresh, complete, unchanged quote. Real unavailability still requires two successful spaced recovery reads. Network errors never prove availability.
- Only existing exact approved draft revisions can publish automatically; new, edited, overridden or unapproved drafts stay private. Preserve price floors, 15% markup, real requirement checks, staff pauses and transaction protections.
- Remove release-status labels from staff UI. Show current availability, real blockers and approval status without implying new publication authority.
- Expected Global offers: 86, 172, 257, 706, 1412, 2975, 3688 and 6000 Diamonds. The existing exact approval snapshots are historical evidence; normal draft corrections invalidate them. Publish corrected revisions through normal staff verification.

## Delivered state

Signed `3523988b667fbb58796103c87a10b234784771fb` is live at unchanged schema 53. The exact owner recovery approval is consumed. The eight Global offers were published through normal owner review after deployment. Their artwork and 15% markup remain unchanged. Automatic price updates continue to create immutable revisions from fresh costs; no captured order prices are rewritten.

The owner additionally requested review and publication of **4830 Diamonds · Indonesia** (`c6ab111f-b250-4366-98f5-7b5dc10014ab`). The initial SELECT-only comparison found no current product/offer/region/quantity/required-input difference against the saved binding. The historical `requirements_changed` record did not retain its original field-level difference, so the exact original trigger remains unproven. Through normal owner UI, the current offer was reviewed (Indonesia, Player ID and Server ID, one per order), refreshed into the draft, reviewed and published. Its artwork, current approved terms and 15% markup were preserved. Scheduled checks cleared the hold and repriced the publication from fresh cost (revision 16, USD 90.26 when verified). All nine public reads reported `supplier_available: true`; the staff summary reported no products needing attention. No live purchase was made.

## Verification and release

Server-only qualification passed 16 distinct persisted TiDB scenarios, including false/missing/true metadata, exact approvals, edited/invalid drafts, real availability recovery, staff pauses, migration readiness, repricing, checkout concurrency and private API boundaries. Two affected compatibility scenarios passed again after their narrow changes; unchanged passed cases were not rerun. Backend formatting, race-enabled supply/shop tests, integration compilation and golangci passed. Frontend scoped evidence includes 31 component cases and 25 distinct fixture browser scenarios, final generated contracts, types, formatting and lint. Independent senior engineering and rendered design reviews passed, including the revised activation inspector and release helper review.

The normal focused staged hook passed (239 frontend files / 1,187 cases, 15 frontend-server cases, repository and 83 deployment-configuration cases, backend security including standalone gosec and live vulnerability checks, race/build/migration checks). Exact CI40238641407 and signed-image build40239479456, scans, signatures and corrected-draft preflight passed. All eight deployed services are healthy. Final read-only browser verification passed 26 desktop/mobile/public/authentication-boundary cases, including all nine product detail pages and unauthenticated staff API denial. Captures and publication receipts are private under `.cache/nexus196/` and `/srv/playora-qualification/nexus196/`. No full gate, local application tests or live invoice/order/funds/message tests ran.

Deprecated API aliases remain constant (`unknown`/`false`) solely so already-open admin tabs can parse responses during rollout. They do not read or enforce provider metadata; the new UI ignores them. The list summary maps pending availability to the existing compatible confirming-availability badge. Remove these compatibility aliases only after a separately planned client transition.

## Publication review finding and resolution

The final engineer review found the superseded pre-SHOP180 cancellation paragraph in all eight historical approved drafts. That was a real publication hold, not a metadata-code failure. Normal owner edits replaced only that paragraph with the already-approved no-discretionary-cancellation-after-payment wording, preserving failed-delivery/full-refund and mandatory-right protections. These edits revoked all eight old automatic approvals. Historical snapshots were retained unchanged.

The revised SELECT-only inspector bound all eight corrected draft hashes/versions and the absence of active automatic approvals. It passed at preflight and again under the activation lock. Independent scoped review passed. After deployment, normal owner previews and publication confirmations published the corrected revisions (86 Diamonds at revision7, other seven at revision6 before later scheduled repricing). No SQL publication, authentication bypass or approval-hash rewrite occurred.

## Retained failures and operational limits

Preserve the first test-compilation failure (corrected in backend2), collection-helper failure, transient connection failures, early private inspection rejection resolved through normal queued read-only inspection, final signed-image storage stop and all original preflight receipts. Only the missing storefront image pull and preflight continued after targeted cache cleanup; passing application checks were not repeated or relabeled.

Cleanup was restricted to verified inactive task build outputs/compiler cache, downloaded Go modules, a stale unreferenced Go temporary build directory, lint cache and apt's downloaded package files. No production data, source, evidence, signed release images or installed packages were removed. The unchanged 20% free-storage floor was preserved. Capacity remains close enough to require planning before large future pulls.

Current manifest: `/srv/playora/releases/3523988/deployment.env`. Previous signed721772a is retained, but application rollback and off-host recovery remain unqualified; a forward fix may be required. Runtime controls are preserved: checkout and Nexus buying enabled, outgoing transfers and deletion disabled, Vendoria absent. Unrelated proposals, prototypes, cameo and load-test work remain untouched.
