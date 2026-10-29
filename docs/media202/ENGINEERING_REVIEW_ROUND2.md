# MEDIA202 engineering review — round 2

Reviewer: independent senior software engineer. Date: 29 October 2026.
Baseline: `ENGINEERING_DESIGN.md` §17 and `ENGINEERING_REVIEW_ROUND1.md`.
Inputs: the working tree, plus server evidence under `.cache/media202/`. The `backend3` logs and `result.json` are complete. The `backend4` and `baseline1` dispatches are started, but no results were available when I reviewed.

## Verdict: **FAIL** — evidence only; no code defect remains

Every round-1 code finding is fixed correctly. One small required regression test is missing (R2-1), and two pending server results must exist before I can pass (R2-2). The implementation needs no further changes. Round 3 can be a check of evidence alone.

---

## Round-1 findings

| R1 | Status | Verification |
|---|---|---|
| F1 scenarios and fixtures | **Fixed** | 16 new persisted tests in `internal/integration` cover all ten design-§15 groups. The `submit` fixture binds a profile picture. The schema-55 reaper replica and the 2100 sentinel are asserted (`submission_media_slots_test.go:364`, `:91`). Migrated-schema readiness is covered (`media_video_migration_test.go`). Legacy listing bytes/URLs are covered (`listing_media_test.go:287`). In backend3, 66 of 69 scenarios passed; the 3 failures are treated below. |
| F2 abandoned staff uploads | **Fixed in code; test missing** | `worker.go` `cleanupVideos` now revokes `(bound_at IS NULL OR state='pending') AND expires_at<=now`. Ready slot-bound and referenced videos are untouched. There is no persisted case for a pending, referenced, expired staff video (see R2-1). |
| F3 proxy disconnect | **Fixed** | `server.mjs` registers the close→destroy handler only when `videoStream` is true. `tests/server.test.mjs` adds the `disconnect-probe` case, showing a non-video request finishes upstream. |
| F4 recovery capture | **Fixed** | `capture.go` adds per-chunk entries for ready videos: a `WITH RECURSIVE` generator capped at 63; namespace `video/clean`; id `{uuid}/{nnn}`; checksum from `clean_checksums[i]`; size `LEAST(MaxBytes, size−i·MaxBytes)`. These match `videoKey` and the worker's geometry. `valid()` pins three-digit indexes ≤ 63 and `application/octet-stream`. Restore reuses `Namespace/ID` as the key. Capacity was raised to 64 GiB in capture and restore together. `TestCaptureVideoChunks` covers the accept and reject cases. Unfinished uploads are documented as transient; I accept this, because their rows reject on integrity after a restore and are re-uploaded. |
| F5 privacy | **Fixed** | Export gains a `videos` section (seller purpose only, no keys or checksums) and slot fields on pictures. Erasure marks seller videos `deleted`. The finalize check waits until they are purged. The frontend section list is updated. |
| F6 read-path writes | **Fixed** | `CheckStaffVideo` is read-only. `reviewedMedia(..., bind)` writes only on publish; `progress.go:123` and `ownership.go:221` pass `false`. |
| F7 padding boxes | **Fixed** | Top-level `free`/`skip`/`wide` are now neutralized: payload zero-filled, type written as `free`. `TestVideoPaddingBoxesZeroFilled` includes an idempotence check. |
| F8 `ftyp` limit | **Fixed** | One `videoMaxFtyp = 256` now sizes both `videoHead` and the walker's scratch buffer. `TestVideoFtypLimitShared` covers it. |

## Changes since round 1

- **`identity/portal.go`: HEAD allowed for `?portal=` native reads — accepted.** HEAD carries no body and no CSRF material. The allowance is limited to the existing `/api/v1/media/*/content` and conversation `/stream` reads, and mutations still require the header. Without it, the seller's private video stream (and Safari's probing) answered HEAD with 400 (backend3 failure (a)). Unit cases were added.
- **golangci fixes (`contextcheck` closures now take `ctx`; one `canonicalheader` fix) — accepted.** No `nolint` was added. backend3 shows lint, gosec and govulncheck all exiting 0.
- **Real encoder fixture (`testdata/sample-h264.mp4`, `TestVideoWalkerAcceptsRealEncoderOutput`) — accepted.** It is a useful guard against synthetic-only parser tests.

---

## Findings

### R2-1 — Low — Persisted regression for F2 is missing (required)

- **Where:** `internal/integration/submission_media_slots_test.go:329` (`TestMediaVideoCleanupPurgesAndKeepsSlotBoundMedia`). The test expires only seller videos.
- **Failure scenario:** the round-1 storage leak can come back unnoticed. That leak is a referenced (`bound_at` set), still-`pending` staff video past `expires_at`.
- **Required:** add a case to this test or `listing_media_test.go`:
  1. An admin creates a listing video intent.
  2. Save a listing draft referencing it (`bound_at` set, state `pending`).
  3. Force `expires_at` into the past and run `Cleanup` twice, with `updated_at` aged more than 5 minutes for the purge.
  4. Assert the row is `deleted` with `purged_at` set and its received quarantine chunks are gone.
  5. Assert a ready referenced listing video in the same run stays `ready` and keeps its objects.

### R2-2 — Required evidence before PASS

1. **backend4:** passing reruns of `TestMediaVideoSellerUploadStepsBindAndRangeStreams` (the HEAD fix) and the R2-1 case, plus the identity unit tests for the portal change.
2. **baseline1 (unchanged parent `b4cc30b`):** reproduce the two non-MEDIA202 failures with the same messages:
   - `TestSubmissionUnicodeAndInvalidDraftBounds`: “oversize title accepted catalog validation failed”. It expects `ErrInvalid` but has received `catalog.Invalid` since `editIssues`.
   - `TestAccountOwnershipMigrationStartupReadiness`: a 1064 on a Down that crosses the forward-only migrations.

   If either test passes on the parent, it is a MEDIA202 regression and becomes blocking.
3. **frontend:** a complete component run with the sell-dialog focus fix, after the earlier 684/685. Its rendered acceptance belongs to the designer's gate.

Preserve backend3's original three failures as recorded evidence. Do not relabel them as passed.

---

## TiDB `SIGNAL` forward-only Down: pre-existing defect, not a MEDIA202 blocker

**Findings:**

- TiDB does not support `SIGNAL`. Every forward-only `Down` (52, 53, 54, 55 and now 56) fails with a parse error (1064) **before executing any DDL**. The intended refusal therefore happens, and schema and data are unchanged.
- `TestAccountOwnershipMigrationStartupReadiness` (`account_ownership_test.go:86`) steps down from `SchemaVersion` to 49. It has been unable to pass since migration 52 was added (NEXUS192). This is pre-existing, not caused by MEDIA202, pending confirmation from baseline1.
- **Operational hazard I found:** `migrate/runner.go` `applyOne` writes the journal row as `'running'` (`ON DUPLICATE KEY UPDATE state='running'`) before `ApplyVersion`. When the Down fails, the row stays `running`. `database.Ready` then refuses: the applied count is 55 ≠ 56, and there is an incomplete journal row. So an operator running `db migrate down` against production would leave the schema intact but make the API and worker fail readiness until someone manually restores that journal row to `applied`. The hazard already applies to schema 55 in production today. MEDIA202 inherits it; it does not create it.

**Decision:**

- This does **not** block MEDIA202. Its `Down` matches the established forward-only convention and refuses without changing data.
- Record it as a pre-existing defect in the MEDIA202 release notes and in `AGENTS.md`, with the rule: never run `db migrate down` on production. If one is run by mistake, verify the schema and reset that journal row through a reviewed recovery step.
- Recommend a separate, scoped follow-up:
  - The runner refuses forward-only versions **before** writing the journal, using an explicit forward-only marker or list instead of relying on `SIGNAL`.
  - Correct the ownership test so it no longer steps down across forward-only migrations.

  Do not fold this into MEDIA202.

---

## §17 checklist

| # | Item | Status |
|---|---|---|
| 1 | Bounded memory, no `/tmp` | Pass |
| 2 | Checksum on every read | Pass. Capture also verifies size and SHA-256 per chunk. |
| 3 | Images and legacy listings unchanged | Pass. Byte/URL scenario present; backend3 green on it. |
| 4 | Neutralization zero-fills; idempotent; staff metadata tracks rejected | Pass |
| 5 | Scan windows | Pass |
| 6 | Bounded resumable steps; no IDs in logs | Pass |
| 7 | Authorization and grants | Pass |
| 8 | Public visibility and headers | Pass |
| 9 | Migration ↔ Ent; forward-only Down; sentinel | Pass, with the pre-existing `SIGNAL` defect recorded above |
| 10 | Scenarios exist and pass | **Pending:** R2-1 and R2-2 |

## Round 3 entry criteria

- The R2-1 test has been added.
- backend4, baseline1 and the frontend results above are attached.
- No other code changes. Any further change to `internal/media` restarts the affected scenario groups.
