# Nexus metadata correction — 26 October 2026

The owner relayed GameCore’s confirmation that `isReleased` is informational metadata and authorized ignoring it and publishing the eight previously approved MLBB Global offers. This supersedes the release-flag condition in AUTOSUPPLY194.

## Scope

- Ignore the provider field in imports, fresh quotes, checkout, publication and scheduled cost/availability checks. Retain legacy serialized fields only to decode immutable history and exact approval snapshots.
- Normalize an old metadata-only hold to availability-check pending. Clear it on a fresh, complete, unchanged quote. Real unavailability still requires two successful spaced recovery reads. Network errors never prove availability.
- Only existing exact approved draft revisions can publish automatically; new, edited, overridden or unapproved drafts stay private. Preserve price floors, 15% markup, real requirement checks, staff pauses and transaction protections.
- Remove release-status labels from staff UI. Show current availability, real blockers and approval status without implying new publication authority.
- Expected Global offers: 86, 172, 257, 706, 1412, 2975, 3688 and 6000 Diamonds. The existing exact approval snapshots are historical evidence; normal draft corrections invalidate them. Publish corrected revisions through normal staff verification.

## Verification and release

Server-only first-round qualification passed 16 persisted TiDB scenarios (including metadata false/missing/true publication subcases, exact approvals, edited/invalid drafts, real availability recovery, staff pauses, migration readiness, repricing, checkout concurrency and private API boundaries). The designer passed final rendered review. Frontend evidence: 31 scoped component cases and 25 distinct browser scenarios; final response-alias contract generation, types, formatting and lint also passed. The source engineering review and final focused-test evidence review passed. The corrected-draft activation inspector still needs a subsequent scoped review.

Final backend formatting, race-enabled supply/shop tests, integration compilation and golangci-lint passed. The two persisted API/read-projection scenarios affected by the compatibility changes passed again; unchanged passed scenarios were not repeated. The read-only live inspector confirmed all eight historical drafts/bindings still exactly match their original approvals, with no writes. Preserve the first test-compilation failure (corrected in backend2), collection-helper failure and transient connection failures. The normal focused hook, exact CI, scanned/signed images and corrected-draft server preflight remain pending. No full gate or live financial/message tests.

Deprecated API aliases remain constant (`unknown`/`false`) solely so already-open admin tabs can parse responses during rollout. They do not read or enforce provider metadata; the new UI ignores them. The list summary maps pending availability to the existing compatible confirming-availability badge. Remove these compatibility aliases only after a separately planned client transition.

No schema change planned. Off-host recovery remains unavailable. A fresh exact release recovery decision is required after preflight, before activation. No deployment/publication is claimed yet.

## Publication review finding

The final engineer review found that all eight historical approved drafts still contain the pre-SHOP180 cancellation paragraph. Publication would render and snapshot it unchanged. Before activation, use the normal owner editor to replace only that paragraph with the already-approved no-discretionary-cancellation-after-payment wording, retaining failure/refund and mandatory-right protections. Preserve the original snapshot files; do not silently rewrite or rebase approval hashes. Editing must invalidate the old automatic approval. Publish corrected revisions through normal owner authentication after deployment. A private release hold prevents candidate dispatch until this publication boundary is reconciled. This is a content/publication blocker, not a failure of the metadata correction.
