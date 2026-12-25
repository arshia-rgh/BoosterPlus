# Focused deployment checks and next release

The owner stopped automatic full qualification on 14 October 2026. This direction continues until explicitly changed. Each deployment uses lightweight checks and focused regressions for its changed behavior. Tests remain maintained as features are added or changed. Complete qualification runs only on an explicit owner request, using `make full-gate` (the existing complete project targets remain available).

## Pre-release backups paused — 3 November 2026

The owner also paused the automatic backup before each release **until explicitly told to turn it on again**, on the same standing basis as automatic full qualification. Do not trigger an extra SQL/media capture, cold backup or full SQL base just for a deployment. Do not require a new/current-release backup receipt, wait for the next scheduled capture solely to satisfy that prerequisite, or ask for a new waiver of it on every release. The pause has no timer or automatic expiry.

For future release preparation and activation, bind the standing owner decision to the exact candidate in the private release evidence and record `pre_release_backup_required=false` with reason `owner_paused_2026-11-03`. Replace the historical per-release fresh-backup gate in the reviewed release helper with this explicit policy record. The generic `require_backup` validator and manual backup/restore commands retain their strict checks; do not call that validator as a prerequisite of the paused procedure, change its timestamps, or invent a verified receipt. Retain historical helpers and their original approval/failure evidence. This procedure does not claim that a fresh pre-release recovery point exists or that application rollback has been qualified.

The combined SQL/media schedule runs at 03:00 and 15:00 Asia/Tehran (owner, 23 December 2026, card #931; every four hours before that). A failed backup or cleanup does not block a release. Continuous encrypted SQL logs, scheduled full bases, 15-day retention at 08:38 Tehran, keys and logs-only warnings continue. Refresh the scheduler's exact signed-release/runtime binding after every deployment so later scheduled captures remain valid. Preserve operation locks: a running backup must finish normally before a conflicting release operation, and interrupted-operation recovery is still required. Focused checks, image security/signatures, schema compatibility, forward-only migrations and post-deployment health verification remain in effect. Other approval requirements are not broadened by this backup-only pause.

## Current commission/policy release

Preserve the frozen service148/full2 source and original logs. The owner cancelled the run during its separate production database stage: 243 scenarios passed before interruption, with no scenario assertion failures observed before cancellation. Its process reports interruption/failure; the complete suite did not pass. All 280 earlier backend database scenarios, static/security/race checks, 185 frontend test files, 170 browser cases, image/container, staging and runtime configuration checks had already passed. The infrastructure scan reported 519 exact owner-accepted findings, not a clean scan.

The cancellation log hashes are `10ebfc516d236aaf6fdb4833921c7d1739c73f03c8eca3c39ffa83a2bc8a3cc2` (gate) and `5683871786146256dc7c18e7198411ac9f68a253a8d981103957d498fd62ade7` (production database). Preserve the earlier full1 browser timeout too. Both local release watchers were stopped; the live services were unaffected. New focused evidence must bind the final source, including this gate-policy change. Do not restart the aggregate database/browser suite.

The approved legal/retention private drafts are revision 1; MLBB's review-policy-only private draft is revision 246. Retention remains disabled. Compare the current draft again before publication so newer owner edits are preserved. Normal owner authentication/fresh verification remains required. Current payment policy and historical agreements remain unchanged; no live financial/email test is authorized. Recovery requirements are assessed against the signed deployment candidate separately.

## Following deployment: requested fixes

1. Show the customer's original custom-boost estimate to staff in the order workspace and quote decision context, including currency, pending/manual-review cases and its estimated status. Use the immutable order snapshot; do not recalculate it from a later catalog or imply it is a final quote.
2. Review and fix boosting-page FAQ and section alignment at mobile/tablet/desktop sizes. Check affected shared game/service layouts and prevent overflow, inconsistent content widths, sticky overlap and focus jumps. Preserve the green theme.
3. Use “Go to payment” for the customer checkout action rather than a provider-branded button. Keep transparent provider/network instructions and safe hosted-checkout validation.
4. Display a live estimate beside “Build your next climb.” Update it when valid preferences change, with debouncing, stale-response protection and clear pending/incomplete/manual-review/expired/error states. Keep fields in place and avoid automatic scrolling or stale totals. Final price still requires staff review; order submission binds a valid matching estimate.

Maintain regression coverage for those flows and run focused UI/browser checks plus senior design review for the changed surfaces. Deliver these after the commission/policy release, not as unreviewed additions to its frozen application source.

## Lightweight default

The tracked commit hook uses `make deploy-check` for cross-project changes, frontend `stage-check` for UI scope, and repository checks for documentation-only changes. These include applicable format/type/lint/security, dependency/contract checks, unit/component tests, builds and static deployment configuration without real database/service startup. Run changed integration/browser cases separately when needed. CI retains its existing lightweight policy. Image security/signatures, valid configuration and post-deployment smoke checks remain required. Focused success is never described as a full-suite pass. Since 24 December 2026 (card #1036) the hook runs only a fast subset of these checks for the areas a commit touches, and CI runs them in full before every merge; `CLAUDE.md` 2.1 has the current lists.
