# Supplier automation — AUTOSUPPLY194

Owner authorization, 25 October 2026, following the live catalog investigation:
automate markup cost changes, confirmed supplier-unavailable/removed holds,
recovery, and review holds for changed delivery fields, regions or purchase
conditions. Automatically publish existing unreleased drafts when explicitly
released and available. New offers remain in the private supplier catalog;
do not automatically create drafts. Fixed-price offers retain their existing
manual behavior and checkout protections.

Base `99ddf08` includes PERFORMANCE193; preserve that work, prototypes, cameo
and loadtest. Normal signed release and preflight precede a fresh exact owner
recovery decision. No live purchase, invoice, funds or message tests. Use
server-only focused qualification and the normal focused hook, not the full gate.

## Implementation contract

- Existing immutable markup repricing remains the price authority, using the
  publication's saved markup and preserving accepted contracts and staff edits.
- Check prepared/published supplier products every 15 minutes. Persist bounded
  read-only recovery timing (2, 5, then 15 minutes), with no overlapping runs.
  New offers are not enrolled and no automatic full-catalog imports are added.
- Distinguish confirmed unavailability/404, unreleased, changed requirements,
  and inconclusive network/provider errors. General outages do not become
  product-removal evidence. Unknown release metadata is not affirmative release.
- Store purchase holds separately from staff lifecycle state. Public list,
  detail, fresh quote and acceptance enforce the hold. Two successful checks
  separated in time recover temporary holds; staff pauses/archives stay intact.
- Preserve release metadata privately. Exclude release status itself from the
  immutable delivery-requirements comparison, but keep all eligibility, input,
  instruction and quantity comparisons. Explicit unreleased blocks new sale.
- The owner's current instruction authorizes conditional publication of the
  eight existing Global drafts at their exact inspected saved revisions. Arm
  their immutable approval snapshots; do not publish or alter their authored
  content in the migration. A later staff edit invalidates that approval.
  Other prepared drafts require their ordinary reviewed publication approval.
  Automatic publication requires explicit released status, a fillable fresh
  quote, unchanged approved requirements, current merchant/game/artwork/terms
  checks and the current saved markup price. Missing checks remain actionable
  holds, never fabricated approval. Record the system action and approval basis.
- Admin UI follows the independent designer's D1–D15 decisions: Supplier checks,
  separate staff attention and automatic states, honest last-success/retry times,
  Released/Unreleased/Release status not provided, and precise publication holds.

## Qualification

Focused qualification passed:18 distinct persisted scenarios across13 isolated
TiDB runs,27 scoped component cases and23 distinct browser cases. Independent
designer final PASS follows three rendered rounds. Signed `7a738e1` is now
deployed and verified at schema53. The normal focused hook, exact CI, signed
image release, server preflight and live read-only checks passed. Earlier
pending checkpoints below are retained history; the delivered record at the
end supersedes them. Original failures remain preserved and source-bound.

### Work in progress evidence

- Isolated qualification root: `/srv/playora-qualification/autosupply194`;
  local receipts `.cache/autosupply194/`. No local application tests were run.
- `backend1` found the still-old API response schema. `backend2` found a
  synthetic release/requirements case editing the wrong metadata level;
  the test fixture was corrected to edit the documented product description.
  `backend3` passed scoped Go race tests for suppliers, supply, shop,
  configuration and startup readiness, plus integration compilation.
- `front1` found a missing JSX expression brace. `front2` identified typed
  fixtures missing the new status fields. `front3` passed generation,
  formatting and type checks, then found a test-only arrow-expression lint
  error. Preserve each original result; later results qualify only their
  recorded source snapshots.
- The first `backend4`/`front4` dispatch encountered SSH timeout/no-route errors
  before remote execution. The following automatic approval request timed out
  without a safety finding; the permitted retry was used. No application check
  is claimed for these dispatch interruptions.
- Schema 53 adds durable per-connection check leases, per-listing automatic
  holds/recovery timing and private exact-draft approval snapshots. It refuses
  rollback, because dropping purchase holds or approvals would be unsafe.
  Activation of this release requires fresh exact owner recovery approval after preflight.

- PERFORMANCE193 completed concurrently: production is now signed `99ddf08` at
  schema52, with delivery documentation committed as `4bc3c4a`. Preserve that
  commit and refresh final qualification/release ancestry before adoption.
- `front4`: formatting/lint passed; 20 scoped component cases passed and four
  Shop list cases failed because their mocked overview omitted the new fields.
  The mock was corrected. All 21 scoped browser cases passed, including
  responsive/a11y and automatic-publication status views. Rendered evidence was retrieved and reviewed; final status is recorded below. Static JSON formatting was applied
  locally; no local application tests ran.

- `backend5` passed the changed supplier/shop race checks and integration
  compilation; lint found two SQL-concatenation warnings in the synthetic
  migration test. The test now slices the original embedded SQL directly;
  no suppression or production query change was used. `backend6` passed lint,
  scoped shop race checks and integration compilation.
- `front5` passed the corrected Shop-list/price-alert component cases. `front6`
  passed contract generation, formatting, types, lint, 25 scoped component cases
  and 11 affected browser cases. Together with the unchanged `front4` cases,
  this covers 22 distinct supplier-check browser cases.
- The designer's first two rendered rounds found action hierarchy, review-link,
  row-status and truthful-state issues, including an archived future-retry
  contradiction. All are corrected. Final independent round3 PASS is in
  `docs/redesign/reviews/AUTOSUPPLY194_DESIGN.md`; `front7` passed the narrow
  archived-state rerun and `backend8` passed its read-view regression. The
  existing public unavailable presentation also passed its responsive/a11y
  browser case (three variants at four widths). No public layout changed.
- `database1` was refused before database access because the runner selected
  a port outside the test allowlist. Corrected runner uses the approved
  localhost14001 endpoint. `database2` caught TiDB refusing an index on a column
  added in the same ALTER. Migration53 now adds fields and index in separate
  statements. `backend7` passed migration checks/compilation; `database3`
  passed all13 top-level runs (18 distinct leaf scenarios). Preserve both original failures.
- Production has no explicit supplier-price interval override, so the new
  default takes effect on deployment without a runtime setting edit. Fixed
  prices retain manual actions; faster retries are GET-only supplier checks,
  never purchase retries. Schema53 is forward-only; do not restart the old
  schema52 application after migration.

### Focused completion

- The real migration insert captured all eight synthetic matching revisions,
  left their products private and unchanged, and excluded edited/fixed-price
  revisions and unapproved new drafts. A SELECT-only production comparison
  separately confirmed all eight current saved drafts still match the inspected
  approval snapshots; no live publication was performed.
- Persisted checks cover explicit/unknown release, two approval paths, five
  publication blockers, manual-sync authorization/coalescing, temporary holds,
  recovery/staff pause, network retries/archive stop, immutable repricing,
  fixed overrides, active checkout deferral, concurrency/outage and migrated
  startup/index readiness.37-product public browse remains bounded at10 Ent
  reads, including the added automatic-hold lookup, with detail parity.
- Final focused proof: `.cache/autosupply194/qualification-pass.json`; receipt
  names retain each actual stage rather than presenting reruns as new cases.
  Public unavailable rendering was checked at four widths with unchanged
  price/terms and disabled purchase action. No full gate/local application
  tests/live purchase/invoice/funds/publication/message tests occurred.

- The first normal focused hook stopped during module verification because the
  task-only2GiB compiler tmpfs filled. No application test failure or production
  disk exhaustion is inferred. Original hook evidence is retained; the isolated
  compiler mount is increased to4GiB after checking available host memory, then
  the required normal hook is retried. Passed focused scenarios are not rerun
  solely for this infrastructure correction.

- Normal hook attempt2 passed the complete backend static/security/race/build
  checks, then the frontend suite found one additional stale Shop status mock
  in the filter-history regression (238 files/1,178 cases passed; one case
  failed). Added the new automatic-state fields to that mock without changing
  the test's typing/history assertions or application behavior. The focused
  fixture check and normal hook retry qualify this correction; prior failures
  and backend results remain retained.

- `front8` passed formatting, lint and both corrected filter-history cases.
  Final focused scope is27 component cases; application source and the18
  persisted/23 browser cases are unchanged by this fixture-only correction.


## Delivered — 25 October 2026

Signed `7a738e1fb0e5722790dd11404c9800adfefa516a` is deployed and verified at schema 53 after the owner's exact approval “Deploy 7a738e1 supplier automation with this recovery risk”. This one-release recovery exception is consumed. Preflight and the final SELECT-only check under the normal release lock each matched all eight saved draft/binding/version approvals. The release procedure applied migration53, verified all 53 migration checksums, passed dependency readiness and verified eight healthy services on the expected signed images. Ten live GET/HEAD-only browser cases passed: desktop/mobile shop browse/detail, three sign-in portals, protected shop/supplier routes and private supplier-check API access. No live financial, publication or message test was performed.

**Admin → Shop products → Supplier checks** now separates automatic states from staff attention, with release/availability, last-success and retry times. Supplier catalog/editor views show the supplier's release status; missing metadata is explicitly unknown. The default cadence is 15 minutes without a runtime override; bounded 2/5/15-minute recovery checks remain catalog GETs, never automatic purchase retries. Immutable markup repricing preserves accepted prices and existing checkout snapshots. Temporary purchase holds are separate from staff lifecycle state; two successful checks separated in time recover them without clearing manual pauses. Delivery/region/purchase-condition changes retain a review hold.

The existing eight Global drafts are armed at their exact approved revisions. They publish only after an explicit released result, fresh fillable quote, unchanged approved requirements, valid markup and current merchant/game/artwork/terms checks. Staff edits invalidate the captured approval. Missing release metadata cannot authorize publication. New supplier offers remain in the filterable private catalog without automatic drafts or publication. Fixed-price offers retain their manual handling.

Qualification passed: 18 distinct persisted scenarios across 13 isolated TiDB runs, 27 scoped component cases and 23 distinct browser cases; independent senior designer PASS after three rendered rounds. The normal server focused hook passed backend static/security/race/build/migration checks and 239 frontend files / 1,179 cases. Exact CI 40213553558, image build/scans 40222604431, signature verification and server preflight passed. No full gate or local application tests ran. Existing PERFORMANCE193 product-read batching remains bounded at 10 Ent reads for 37 products, including the added batched hold lookup.

Original failed attempts remain evidence. Normal hook attempt3 passed and created the release commit; its finalizer then stopped on the retained generated-code archive. That archive was moved to evidence without changing source or repeating passed tests. A later GitHub status-read interruption was reconciled against the successful exact CI before the image workflow was dispatched once. The final signed-image pull stopped before download at the unchanged storage reserve. Only verified inactive generated builds, downloaded tools and regenerable caches were removed; four downloaded images were retained, then only the final storefront pull and preflight resumed. Source, modified historical files, database data, browser/test evidence and signed images were preserved. The 20% storage floor was never relaxed.

Manifest `/srv/playora/releases/7a738e1/deployment.env`; private evidence `.cache/autosupply194/` and `/srv/playora-qualification/autosupply194/`. Signed 99ddf08 remains retained but its schema 52 application must not restart against53. Migration53 refuses rollback because dropping automatic holds/approvals would be unsafe; recovery may require a forward fix and off-host recovery remains unavailable. Checkout and Nexus purchasing remain enabled; payouts/customer deletion are disabled and Vendoria is absent. Unrelated monitoring/security proposals, prototypes, cameo and load-test work are preserved.

The documentation-only completion commit initially rejected an extra trailing blank line. Its correction changed no deployed application source; that failed documentation-hook receipt is also retained.
