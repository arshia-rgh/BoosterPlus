# MEDIA202 engineering review — round 1

Reviewer: independent senior software engineer. Date: 29 October 2026.
Baseline: `docs/media202/ENGINEERING_DESIGN.md`, including its §17 checklist.
Scope: uncommitted backend working tree, plus `frontend/server.mjs`, which is part of the serving path. I reviewed the source only and ran no tests, as instructed.

## Verdict: **FAIL**

The core pipeline is close to the design:

- The box walker offsets are correct for mvhd, tkhd, mdhd, hdlr and stsd, in both version 0 and version 1.
- The overlapping scan windows cover every byte.
- Job steps are bounded and resume correctly.
- The chunk reader verifies every chunk's checksum on every path.
- Legacy listing images are unchanged.

The release still fails for four reasons:

- There are no persisted scenarios for this feature, and existing persisted fixtures will break on the new profile rule (F1).
- Referenced staff videos can leak storage forever (F2).
- A proxy change alters disconnect behavior for every API route (F3).
- Recovery capture and privacy export/erasure silently omit the new video data (F4, F5).

---

## Findings

### F1 — High — Required persisted scenarios are missing, and existing fixtures will fail

- **Where:** `backend/internal/integration/`. No MEDIA202 scenario was added, and no file there changed.
- **Fixtures that break:** `submissions_test.go:58-64` (the `submit` helper) and `selling_progress_test.go:180` call `Transition("submit")` without a bound profile picture. Every persisted flow built on these helpers (submissions, offers, listings, selling progress, ownership) now fails with `media.profile`.
- **Failure scenario:** the first server run is red for reasons unrelated to any real defect. Meanwhile none of the new authorization, slot, cleanup, worker, Range or visibility behavior is proven against TiDB.
- **Required fix:**
  - Update the shared submission fixtures so they bind a ready profile image before submitting. Use the real image intent → upload → scan path with the fake scanner, or a fixture-only ready `media_files` row in the submission thread followed by `BindMedia`.
  - Add the ten persisted scenarios in design §15. This includes the migrated-schema `database.Ready`/API-startup regression at schema 56 and the byte-identical legacy listing image check.
  - Run them under the fixture with chunk size reduced through `WithChunkSize`.

### F2 — Medium — Referenced staff videos that never finish leak quarantine chunks forever

- **Where:**
  - `internal/resale/listings.go:250` and `internal/news/artwork_check.go` call `ReferenceStaffVideo(..., ready=false)` on save.
  - `internal/media/slots.go:245-250` then sets `bound_at` for any non-deleted state.
  - `internal/media/worker.go:130` revokes only rows with `bound_at IS NULL`.
- **Failure scenario:**
  1. An admin starts a 256 MiB listing or news upload and saves the draft while it is still `pending`.
  2. The upload is abandoned.
  3. After 7 days, `PutChunk` and `FinalizeVideo` refuse the row (it is expired), but the reaper skips it because `bound_at` is set.
  4. Up to 256 MiB of quarantine chunks and the row stay forever, counting against the 40 GiB global cap and the per-admin limits.
- **Required fix:** in `cleanupVideos`, also mark `state='pending' AND expires_at<=now` rows `deleted`, regardless of `bound_at`. A pending row can never be finalized after expiry. Leave queued rows alone (they keep processing), and ready rows (they are retained once referenced). `draftVideo` already reports `deleted`, so staff see that they must replace it, and publication already refuses it. Add this to persisted scenario 5.

### F3 — Medium — The proxy now cancels every API request when the client disconnects

- **Where:** `frontend/server.mjs:313-316`, `res.on("close", () => { if (!res.writableFinished) upstream.destroy(); })`, applied to all `/api` traffic.
- **Failure scenario:** previously, once a request body was fully sent, a client disconnect did not cancel the backend request. Now a customer closing the tab during checkout creation, a payout or offer action, or a supplier-adjacent staff action destroys the upstream socket. Go then cancels `r.Context()` mid-transaction or mid-provider call. This adds new uncertain outcomes on financial and provider paths that this release must not touch.
- **Required fix:** register the close→destroy handler only when `videoStream` is true (GET/HEAD video and private content streams). All other routes keep their current behavior. Add a `server.test.mjs` case showing that a non-video POST continues upstream after the client disconnects.

### F4 — Medium — Recovery capture omits every video object

- **Where:** `internal/recovery/capture.go:69-83`. Snapshot entries come only from `media_files` and `artworks`.
- **Failure scenario:** a capture reports success while missing every listing, news and seller video. After a restore, `media_videos` rows exist with no clean chunks. Playback then fails integrity mid-stream, and published listings show a broken video. This violates the capture's own rule: “never accept a missing historical object”.
- **Required fix:** add `media_videos` entries to `page()`:
  - For `ready` rows, one entry per clean chunk: id `{id}/{nnn}`, namespace `video/clean`, checksum and size from `clean_checksums` and the chunk geometry.
  - For `pending`/`queued` rows, received quarantine chunks.
  - Generating per-chunk rows may be easier in Go after a paged read of `media_videos` than in SQL.
  - Extend restore/verify to these namespaces, and update or add the recovery tests.
  - If the owner prefers to defer this, it needs an explicit owner-accepted limitation in the release record. I do not accept a silent omission.

### F5 — Medium (latent; deletion is disabled) — Privacy export and erasure ignore seller videos

- **Where:** `internal/privacy/export_queries.go:88,490`, `internal/privacy/erasure.go:47,79`, `internal/privacy/change.go:108`.
- **Failure scenario:**
  - A customer's data export omits their seller video uploads.
  - If erasure is ever enabled, it marks pictures deleted but leaves seller videos live. The completion/pending check (`change.go:108`) would then report cleanup finished while personal video data remains.
- **Required fix:**
  - **Export:** include the customer's `media_videos` rows with `purpose='seller'` (metadata only: id, slot, state, size, container, duration, created/bound times; never chunk keys or checksums).
  - **Erasure:** apply the same evidence rule as for pictures. Retained submission evidence follows whatever the accepted policy says for slot pictures; otherwise set `state=deleted`.
  - **Pending check:** include videos that are not purged.
  - Do this in this release so the latent gap does not ship.

### F6 — Low — Read paths write `bound_at` (rejects deviation 19)

- **Where:** `internal/resale/listings.go:159`, through `reviewedMedia`, called from `progress.go:123` and `ownership.go:221`.
- **Failure scenario:**
  - A GET of selling progress, which the seller can call, or of a PLAYORA listing's blockers can issue an `UPDATE media_videos` inside a read transaction.
  - This side effect can hit write conflicts with the worker's `advance` update, turning a read into a transient error.
  - It also lets a customer request write to staff media rows.
- **Required fix:** split the logic into `checkStaffVideo(ctx, client, id, purpose)`, which only reads and is used by the progress and blocker paths, and the existing reference function, which is used only by save and publish.

### F7 — Low — `free`/`skip`/`wide` payloads are not zeroed

- **Where:** `internal/media/video_box.go:238`. Top-level `free`, `skip` and `wide` are kept as-is, and `moov`-level `free` is neutralized only because of the default branch.
- **Failure scenario:** some editors and taggers drop metadata by retyping a box to `free` without clearing it. The GPS or device strings then remain readable in a public staff video, the same weakness the design rejected in option 3.
- **Required fix:** at the top level, call `neutralize` for `free`/`skip`/`wide`, which zero-fills the payload; offsets are unchanged and the result is still valid. Add a walker test with GPS-like bytes inside a top-level `free` box. My design text listed these boxes as kept; this finding amends §5.

### F8 — Low — The chunk-0 check and the walker disagree on `ftyp` size

- **Where:** `video_box.go:88` accepts `ftyp` up to 4,096 bytes; `video_box.go:260` rejects payloads over 256 bytes.
- **Failure scenario:** a file whose `ftyp` lists 61 or more compatible brands passes the chunk-0 check, uploads in full (up to 256 MiB), then is rejected with `format`.
- **Required fix:** use one limit in both places, for example `ftyp` box ≤ 264 bytes. Add a test where both checks agree on the boundary.

### F9 — Informational — Proxy `requestTimeout` raised from 20 s to 95 s for every request

- **Where:** `frontend/server.mjs:398`.
- **Assessment:** Node has no per-route `requestTimeout`, and 4 MiB chunks on slow uplinks need it. Body-size caps are unchanged, and Caddy's `read_header 10s` still applies. **Accepted** as a necessary global trade-off. Record it in the release notes.

### F10 — Informational — CSP `media-src 'self' blob:`

**Accepted**, under the reconciliation note's local-preview requirement, which my design permitted conditionally. No other CSP directive changed.

---

## Deviations

| # | Deviation | Decision |
|---|---|---|
| 1 | Raw `SELECT … FOR UPDATE` (Ent sql/lock disabled) | **Accept.** Used in both `CreateVideo` (seller) and `BindMedia`; ownership is re-read right after. |
| 2 | Admin video remove/retry require recent verification | **Accept.** Consistent with admin image `Remove`/`Retry`. |
| 3 | `BindSlot` requires the video's `bound_at` to be NULL | **Accept.** Superseded videos are evidence, never re-bound. |
| 4 | Draft image replacement sets `expires_at=now` and clears `purged_at` | **Accept.** It reaches the existing purge path. |
| 5 | Ready-quarantine sweep sets `purged_at` one hour after a slot bind | **Accept.** Without it, sentinel-dated rows would stay in the rolling sweep forever. Draft deletion clears `purged_at` again. |
| 6 | Pending-image counts exclude slot-bound images | **Accept.** |
| 7 | Video quotas count only pending/queued/ready | **Accept.** Rejected/deleted objects are purged. |
| 8 | Unsupported A/V codecs treated as non-A/V tracks | **Accept.** Sellers' unsupported tracks are neutralized; staff get `tracks`. Make sure the staff message names codecs (H.264/AAC). |
| 9 | Chunk-0 check accepts an allowlisted major or compatible brand | **Accept.** It mirrors the walker; see F8 for the size limit. |
| 10 | Width/height > 8192 → `format` | **Accept.** |
| 11 | Status of a deleted video → 404 | **Accept.** |
| 12 | Admin seller stream also requires slot binding | **Accept.** |
| 13 | MOV attachments use `video/quicktime` | **Accept.** Inline stays `video/mp4`. |
| 14 | Job payload carries stage and progress | **Accept.** It enables stale-step detection. |
| 15 | ETag = SHA-256 over the hex clean checksums | **Accept.** Equivalent to the design. |
| 16 | Metric uses `MIN(updated_at)` | **Accept.** It measures processing stalls, which is more useful; document it as such. |
| 17 | Second access check after headers; failure aborts the body | **Accept.** No bytes are sent before it, and HEAD/304 send none. |
| 18 | Chunk PUT tolerates `ErrNotSupported` on deadline extension | **Accept.** The production wrapper implements `Unwrap`. The stream path correctly fails closed. |
| 19 | `reviewedMedia` on read paths may set `bound_at` | **Reject.** See F6. |
| 20 | `VideoInfo` failure omits the video unless it is a database error | **Accept.** |
| 21 | Privacy export/erasure, recovery capture, operations overview counts and media directory do not cover `media_videos` | **Partially reject.** Recovery capture (F4) and privacy export/erasure (F5) are required this release. Operations overview counts and the media directory may be deferred; record the deferral. |

---

## Checklist (§17) status

1. **Bounded memory, no `/tmp` — pass.** There is one chunk per stream, two chunks plus the window buffer in the worker, and the chunk/stream semaphores are in place.
2. **Checksum on every read — pass.** This covers upload, worker validate/scan via `chunkFile`, clean via a direct verified `Get`, and serving.
3. **Images and legacy listings unchanged — pass by inspection.** `Sanitize`, the scanner, image grants and the `media-bytes` bucket are untouched, and the legacy branch of `listing_images` is unchanged. Byte-identical proof is still pending in F1.
4. **Neutralization — partial.** Payloads are zero-filled and staff metadata tracks are rejected, but see F7. An idempotence test of re-walking the clean output must be present; confirm it in `video_box_test.go` or add it.
5. **Scan windows — pass.** The window is 4,128,768 bytes with a 64 KiB overlap, and errors fail closed.
6. **Bounded, resumable steps; no IDs in logs — pass.** The only new log line, “video integrity failure”, is identifier-free.
7. **Authorization — pass.** Grants last 15 minutes and are bound to session and disposition; seller videos are never public; drafts are hidden from admins. F6 concerns read side effects, not access.
8. **Public visibility and headers — pass.** It follows current publication only and sends `public, no-cache` with an ETag, `nosniff` and a sandbox CSP.
9. **Migration matches Ent; Down is forward-only; sentinel on bind — pass.**
10. **Required scenarios exist and pass — FAIL.** See F1.

## Round 2 entry criteria

- F1–F8 are fixed, with the tests named above. F4 may instead carry an explicit owner-accepted deferral.
- The server-only focused run has executed: Go unit/race, `FuzzVideoBoxes` for at least 60 s, golangci-lint, gosec, govulncheck, the persisted scenarios, `server.test.mjs` and the built-server Range cases. Original failures are kept.
