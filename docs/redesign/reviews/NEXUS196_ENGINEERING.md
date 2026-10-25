# NEXUS196 — independent engineering review

26 October 2026. Reviewer: `/root/nexus_metadata_review`.

## Scope and decisions

Remove `isReleased` from operational decisions across Nexus import, quotes, publication, checkout and automatic price/availability work. Preserve historical decoding, immutable records, actual availability/requirement checks and exact owner-approval snapshots.

- Old metadata-only holds become pending availability, clearing on one fresh valid unchanged quote. Real unavailability keeps two successful spaced recovery checks. Read errors cannot establish availability.
- Publication requires the exact existing approved draft/version/binding and no hold. New, edited, unapproved, fixed-price or otherwise invalid drafts stay private. Supplier evidence cannot create approval.
- Keep inert deprecated response aliases for already-open admin clients; never derive them from metadata. Map pending list summaries to the previously supported confirming-availability value.
- Before activation, compare all eight live drafts/bindings against both historical expected snapshots and stored owner approvals, and inventory all active draft approvals. The SELECT-only transaction rolls back; hashes bind the inspector, binary and expected input. Repeat under the normal release lock.

## Rounds

1. Core logic aligned. Correct the regression-test variable redeclaration; regenerate client types; normalize stale Supplier catalog metadata-only availability. All corrected. The original compile failure remains recorded.
2. Identified rollout compatibility for already-open admin tabs. Added constant aliases, compatible list summary and serialization/persisted-list regression coverage.
3. Final source and release-helper review: **PASS**, no required correction outstanding. Confirmed eight distinct historical expected IDs/bindings, exact approval checks, schema 53 unchanged, preserved configuration, signed images, fresh owner recovery approval requirement, normal lock and unchanged 20% storage floor. An optional duplicate-ID assertion inside the inspector was suggested; the reviewed input already has distinct IDs and is hash-bound.

## Evidence boundary

Final scoped source/test-evidence review: **PASS**. Backend3 race tests, integration compilation and golangci passed; suppliers race tests passed in backend1 before its unrelated new-test compile error. All 16 database1 top-level scenarios and the two affected legacy/HTTP compatibility reruns in database2 passed. Current 18 formatted Go files match backend3 evidence; all 13 final frontend files match front3 evidence, with only generated contracts changed after the passing component/browser checks. The SELECT-only live inspector confirmed all eight historical approval snapshots and no extra approved drafts. This does not lift the publication hold or qualify deployment. Server-only checks; no full gate or live financial/message tests.

## Final publication-copy finding

Round 4: all eight historical drafts retain the superseded pre-fulfillment cancellation promise. No current validation, projection or delivery snapshot replaces it. **Hold the eight publications** until normal owner editing applies the already-approved SHOP180 cancellation paragraph. Preserve original snapshots, allow edits to invalidate old approvals, and publish corrected revisions through normal staff verification. Source/metadata logic PASS remains; deployment safeguards must be updated and reviewed against the corrected draft state before activation.

## Publication hold resolved and final delivery

Subsequent scoped review passed the corrected-draft inspector and activation helpers. All eight normal owner edits applied the previously approved SHOP180 cancellation wording and revoked their old automatic approvals. The inspector verified exact corrected draft hashes/versions and no remaining automatic approvals both at preflight and under the activation lock. Original approval evidence was preserved.

Signed3523988 deployed after the exact owner recovery decision. All eight corrected Global revisions were manually published through normal owner preview and confirmation. The additional owner request for 4830 Diamonds Indonesia used the same normal review/refresh/preview/publication flow, retaining artwork, 15% markup and approved terms. Its old hold's original field-level trigger cannot be reconstructed from retained state; current requirements match and the scheduled fresh check cleared the hold.

Final evidence: exact CI40238641407, image40239479456, signatures/preflight, eight healthy services and 26 live read-only browser cases passed. All nine public products report available; the staff status reports no items needing attention. No full gate, local application tests or live financial/message tests. This closes the publication hold without suppressing real requirements or changing review authority.
