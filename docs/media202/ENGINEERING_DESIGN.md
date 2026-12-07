# MEDIA202 — engineering design decision record

Status: **decided** by the independent senior software engineer, 29 October 2026. It is binding for implementation and the basis of the engineering review rounds. Visual and interaction design are decided separately in `UX_DESIGN.md`; where this document names UI behavior, it states only the engineering constraint.

Scope: video uploads for seller account submissions and news; fixed seller media slots; admin access to every seller upload; independent listing media (thumbnail, up to four pictures, one video) for seller and PLAYORA listings; public lightbox with video; news video blocks; storage that can move to an external S3-compatible provider and public media that can sit behind a CDN later.

Out of scope: CDN and cloud storage activation, transcoding, poster extraction on the server, captions/WebVTT, any change to image sanitization, quotas or grants, payment/purchase/message behavior.

---

## 1. Summary of decisions

| # | Proposal | Decision |
|---|---|---|
| 1 | Chunked video upload | **Accepted, modified.** Fixed server chunk size = `media.MaxBytes` (4 MiB). Chunk PUTs go to `/api/v1/media/videos/{id}/chunks/{n}/bytes`, so the existing 4 MiB `/bytes` rules in `server.mjs` and `httpapi` already apply. **No gateway, Caddy, object-gateway, SeaweedFS or clamd runtime change.** |
| 2 | ISO-BMFF only (MP4/MOV) | **Accepted, tightened.** `ftyp` first, brand allowlist, full top-level tiling, allowlisted boxes, `moov` required, at least one supported video track, no encryption, no compressed `moov`. Bounded pure-Go walker with a fuzz target. |
| 3 | Rename `udta`/`meta` to `free` | **Modified.** Changing the type alone leaves GPS/device bytes readable. Neutralization changes the type to `free` **and zero-fills the payload** (same size, no offset changes), uses an allowlist at `moov`/`trak`/`mdia` level, zeroes creation/modification times, and handles non-audio/video tracks (seller: neutralize; staff: reject). |
| 4 | Scanning | **Per-window overlapping scans within the existing clamd limits.** Every byte is scanned, fail-closed; no scanner runtime change. Residual detection gap is documented (§6). |
| 5 | Serving with Range | **Accepted, modified.** `http.ServeContent` over a checksum-verifying chunk reader; single range only; Range is mandatory on public **and** private routes (Safari requires it). One public route `/api/v1/videos/{id}` for listing and news videos, authorized by current-publication reference. Private grants last 15 minutes, session-bound, disposition-bound. |
| 6 | Data model | **Modified.** Seller pictures stay in `media_files` (image pipeline unchanged) with new submission-slot columns. **All videos** (seller and staff) live in a new `media_videos` table, never in `media_files`, so no existing image path can ever resolve a video. New uploads are not posted as conversation messages. Listing `Product` gains `thumbnail_id`, `picture_ids`, `video_id`; legacy `media_ids`/`cover_media_id` are untouched and mutually exclusive with the new fields. News gains a `video` block. |
| 7 | Quotas/limits | Concrete numbers in §9. Separate throttle buckets so video chunks never consume the image `media-bytes` budget. |

Migration `000056` is **forward-only** (its Down raises `SIGNAL`), consistent with migrations 50–55.

---

## 2. Threat model and invariants

Invariants that implementation and tests must preserve:

1. **Images unchanged.** `media.Sanitize`, `Clamd.Scan`, `MaxBytes`, image quotas, the 1-minute session-bound image grant, `ProtectUpload`'s `media-bytes` 40/h bucket, artwork rendering and every existing public image route keep their current behavior and bytes.
2. **Quarantine → scan → clean.** Uploaded video bytes are written only under `video/quarantine/`. Nothing is ever served from quarantine. Clean chunks are produced only after structure validation and a complete fail-closed scan of every quarantine byte.
3. **Checksums everywhere.** Every chunk is SHA-256 verified on upload, on every worker read, and before any byte of a chunk is served. Storage contents are never trusted.
4. **Bounded memory.** No code path holds more than one 4 MiB chunk per request (two in the worker's scan window assembly). Nothing writes video bytes to local disk or `/tmp`.
5. **No private identifiers in logs.** Video, submission, chunk and object keys never appear in logs or job error text; job errors use generic messages, as `RunCleanup` does today.
6. **Privacy.** Public video bytes come only from staff-uploaded, metadata-neutralized files that are referenced by a current publication. Seller videos are visible only to the seller and (after first submission) administrators, never publicly.
7. **Existing listings untouched.** Published releases with `media_ids`/`cover_media_id` (seller conversation media or PLAYORA `account` artwork) keep the same public URLs and return the same bytes.

Primary video threats addressed: polyglot/active content served from PLAYORA origins (fixed `video/mp4`, `nosniff`, sandbox CSP, strict tiling with no trailing data, attachment downloads); location/device metadata leakage (neutralization); storage/memory exhaustion (fixed chunks, quotas, semaphores, global cap); known malware embedded in uploads (window scanning); unauthorized access (submission/staff/publication authorization rechecked on every request); job-queue starvation (bounded resumable steps).

---

## 3. Data model and migration 000056

### 3.1 `media_files` (seller slot pictures)

New nullable columns; existing rows are unaffected:

| Column | Type | Meaning |
|---|---|---|
| `submission_id` | `VARCHAR(36) NULL` | Set once when the image is bound to a submission slot. Never cleared. |
| `slot` | `VARCHAR(16) NULL` | `profile`, `seasons` or `other` (history label). |
| `current_slot` | `VARCHAR(16) NULL` | Equals `slot` while current; `NULL` once superseded. |
| `bound_at` | `DATETIME(6) NULL` | Bind time. |

`UNIQUE KEY media_submission_slot (submission_id, current_slot)` — at most one current file per slot (NULLs do not conflict in TiDB). Application code validates slot values; TiDB check constraints are not relied upon.

**Rollback safety:** binding also sets `expires_at = '2100-01-01 00:00:00'`. The schema-55 reaper deletes rows with `message_id IS NULL AND intake_order_id IS NULL AND expires_at <= now`; the sentinel keeps an old application from reaping slot-bound pictures. The Ent schema therefore drops `.Immutable()` from `media_files.expires_at`; no other code may change it.

### 3.2 `media_videos` (all videos)

```sql
CREATE TABLE media_videos (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 user_id VARCHAR(36) NOT NULL,                      -- uploader
 purpose ENUM('seller','listing','news') NOT NULL,   -- immutable
 submission_id VARCHAR(36) NULL,                     -- seller only, fixed at intent
 current_slot VARCHAR(16) NULL,                      -- 'video' while current seller slot
 request_key VARCHAR(36) NOT NULL,
 request_hash VARCHAR(64) NOT NULL,
 declared_type VARCHAR(32) NOT NULL,                 -- video/mp4 | video/quicktime (informational)
 size BIGINT NOT NULL,
 chunk_count INT NOT NULL,
 chunk_checksums JSON NOT NULL,                      -- declared SHA-256 per chunk, immutable
 received VARCHAR(64) NOT NULL,                      -- '0'/'1' per chunk
 state ENUM('pending','queued','ready','rejected','deleted') NOT NULL DEFAULT 'pending',
 stage ENUM('validate','scan','clean','finish') NOT NULL DEFAULT 'validate',
 scan_offset BIGINT NOT NULL DEFAULT 0,
 cleaned_chunks INT NOT NULL DEFAULT 0,
 clean_checksums JSON NOT NULL,                      -- filled during clean stage
 clean_manifest VARCHAR(64) NOT NULL DEFAULT '',     -- SHA-256 over ordered clean chunk checksums (ETag)
 edits JSON NULL,                                    -- neutralization plan [[offset,length,kind],...]
 job_key VARCHAR(160) NOT NULL DEFAULT '',           -- current media.video job idempotency key
 reject_code VARCHAR(32) NOT NULL DEFAULT '',
 container VARCHAR(8) NOT NULL DEFAULT '',           -- mp4 | mov
 duration_ms BIGINT NOT NULL DEFAULT 0,              -- 0 = not determinable
 width INT NOT NULL DEFAULT 0,
 height INT NOT NULL DEFAULT 0,
 video_codec VARCHAR(8) NOT NULL DEFAULT '',
 audio_codec VARCHAR(8) NOT NULL DEFAULT '',
 expires_at DATETIME(6) NOT NULL,
 bound_at DATETIME(6) NULL,                          -- seller slot bind, or first staff reference
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 purged_at DATETIME(6) NULL,
 UNIQUE KEY media_video_request (user_id, request_key),
 UNIQUE KEY media_video_slot (submission_id, current_slot),
 KEY media_video_owner (user_id, state),
 KEY media_video_unbound (bound_at, expires_at),
 KEY media_video_purge (state, purged_at, updated_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
```

Chunk metadata is held in JSON on the row (≤ 64 entries) rather than a child table: Ent needs a single-column ID, one row keeps per-chunk updates atomic, and a received-chunk update is a single conditional statement:

```sql
UPDATE media_videos SET received=INSERT(received,?+1,1,'1'), updated_at=?
 WHERE id=? AND state='pending' AND expires_at>?
```

### 3.3 Migration file outline (`backend/migration/000056_media_video.sql`)

```sql
-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE media_files ADD COLUMN submission_id VARCHAR(36) NULL;
ALTER TABLE media_files ADD COLUMN slot VARCHAR(16) NULL;
ALTER TABLE media_files ADD COLUMN current_slot VARCHAR(16) NULL;
ALTER TABLE media_files ADD COLUMN bound_at DATETIME(6) NULL;
CREATE UNIQUE INDEX media_submission_slot ON media_files(submission_id, current_slot);
CREATE TABLE media_videos ( ...as above... );
-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'submission media slots and video files are forward-only';
```

There is no data backfill. Ent: update `ent/schema/media_file.go`, add `ent/schema/media_video.go` mirroring the SQL (`field.Strings` for checksum lists, `field.JSON("edits", [][]int64{})`), and regenerate Ent code; the generated-code check must pass. Never run Ent/Atlas migrations.

---

## 4. Upload protocol (seller and staff videos)

### 4.1 Routes

All video routes live under `/api/v1/media/videos/…` (customer) and `/api/v1/admin/media/videos/…` (admin). The status read is `/status`, not a bare `GET /media/videos/{id}`, because Go's mux would reject a conflict with the existing `GET /api/v1/media/{id}/content` pattern.

| Method/path | Wrapper | Purpose |
|---|---|---|
| `POST …/media/videos` | `ProtectRate(cap, "media-video-intent", 20, 1h)` | Idempotent intent |
| `PUT …/media/videos/{id}/chunks/{n}/bytes` | new `ProtectChunk(cap)` (§9) | One chunk, `application/octet-stream`, ≤ 4 MiB |
| `POST …/media/videos/{id}/{action}` | `ProtectRate(cap, "media-video-action", 120, 1h)` | `finalize`, `preview`, `download`, `retry`, `remove` |
| `GET …/media/videos/{id}/status` | `Protect(cap)` | Lifecycle/resume view |
| `GET …/media/videos/{id}/content` | `ProtectRate(cap, "media-video-read", 3600, 1h)` | Signed private stream (Range) |
| `POST /api/v1/submissions/{id}/media` | existing submissions `ProtectRate` | Bind/replace/clear a slot |
| `GET /api/v1/videos/{id}` | `ProtectRate("", "video-read", 3600, 1h)` | Public stream (Range) |

The customer capability for seller videos is `account` (customer portal only, submission owner), matching submissions. The admin capability is `admin`. Admins may create only `listing`/`news` intents; customers only `seller`. Booster portals receive 404/403 as for other private media.

### 4.2 Intent

```json
{"request_key":"uuid","purpose":"seller","submission_id":"uuid","size":123456789,
 "content_type":"video/mp4","chunks":["<64 hex>", "..."]}
```

Validation (all fail as `media_invalid` 422 except quota as 429/`media_limited`):

- `request_key`, `submission_id` canonical UUIDs; `submission_id` required for `seller`, forbidden otherwise.
- `content_type` ∈ {`video/mp4`, `video/quicktime`} (browsers report `.mov` as `video/quicktime`). It is informational; the server derives the real container and always serves `video/mp4`.
- `1 ≤ size ≤ 256 MiB`; `len(chunks) == ceil(size / 4 MiB)` (≤ 64); every checksum is 64 lowercase hex.
- Seller: inside the authorized transaction, the submission is owned by the caller and in `draft` or `needs_information`, locked `FOR UPDATE`.
- Idempotency: `(user_id, request_key)` with `RequestDigest("media-video-intent", json)`. The same key and payload return the existing row; a different payload returns `media_conflict`.
- Quotas (§9) are checked in the same transaction.
- Expiry: seller `created + 24h`; staff `created + 7d` (only for staff rows never referenced; see §8).
- Audit: `media_video_intent`.

`VideoView` (never object keys, checksums or scan details):

```json
{"id":"…","purpose":"seller","state":"pending|processing|ready|rejected|scan_failed",
 "progress":0,"missing":[0,1,5],"reject_code":"","size":0,"content_type":"video/mp4",
 "container":"mp4","duration_ms":0,"width":0,"height":0,"video_codec":"avc1",
 "expires_at":"…"}
```

`missing` is present only while `pending`. `progress` (0–100) is derived from stage/progress while `queued`.

### 4.3 Chunk PUT

1. Recheck capability/ownership (outside the transaction, as `Upload` does today). The row must be `pending` and unexpired, and `0 ≤ n < chunk_count`.
2. Acquire the process-wide chunk semaphore (6 slots); if none is free within 2 s, return 503 with `Retry-After: 2` and code `media_busy`.
3. Extend the read deadline with `http.NewResponseController(w).SetReadDeadline(now+60s)` and the write deadline to `now+70s`. Read at most `MaxBytes+1` bytes.
4. Require `len == expected` (4 MiB, or the remainder for the last chunk) and SHA-256 == declared, otherwise 422.
5. Fast format check on chunk 0: bytes 4–8 must be `ftyp` with an allowlisted major brand, otherwise 422 `reject_code=format`. This avoids a 256 MiB upload of a non-video.
6. `objects.Put("video/quarantine/{id}/{nnn}", data, "application/octet-stream")`.
7. Mark the chunk received with the conditional SQL in §3.2. Re-PUT of a received chunk is accepted (identical checksummed bytes). A PUT after finalize returns 409. Even an overlapping write after finalize cannot change content, because every worker read re-verifies the declared checksum.

### 4.4 Finalize, status, remove, retry

- `finalize`: in a transaction, the row is `pending`, unexpired and all `received` are `1` (otherwise 409). Set `state=queued, stage=validate`, enqueue `media.video` with key `video:{id}:validate:0`, store `job_key`, and audit `media_video_finalized`. Repeating finalize on `queued`/`ready` returns the view.
- `remove`: owner (or admin for staff rows) on an **unbound** row → `state=deleted`, audit `media_video_discarded`. Bound rows return 409.
- `retry`: only when the current `job_key` job is `failed` → reset it exactly as `lifecycle.go` does for images (generation bump) and audit `media_video_retry`.
- `status`: returns `scan_failed` when the current job is `failed`.

### 4.5 Frontend upload client (`frontend/app/media/video-upload.tsx`)

- **Pre-checks:** size ≤ 256 MiB; read only `file.slice(0, 64)` and verify `ftyp` plus brand before any hashing.
- **Hashing without loading the file:** sequentially, for each chunk, `await crypto.subtle.digest("SHA-256", await file.slice(a, b).arrayBuffer())`, keep the hex, and drop the buffer. Peak memory is one 4 MiB chunk. Show “Preparing video…” progress over the chunk count. A whole-file hash is never needed.
- **Upload:** one chunk in flight (sequential; never parallel, so the 60 s server read deadline protects slow uplinks). Use `XMLHttpRequest` with the `Blob` slice as the body (streamed from disk) and `upload.onprogress` for byte-level progress, with the same CSRF/portal headers as the existing API helper. Client timeout is 90 s per chunk.
- **Retries:** network/5xx/503 → up to 5 attempts with backoff (1, 2, 4, 8, 16 s, honoring `Retry-After`); 429 → honor `Retry-After` and surface throttling; 409 → refresh `status`; 422 → stop (file changed or invalid) and ask for a new choice.
- **Resume:** persist `{request_key, size, lastModified}` (never the filename) in `localStorage` under `video-upload:{submissionId|purpose}:{slot}`, wrapped in try/catch. If the user reselects a file with the same size/lastModified, reuse the key: the intent returns the same row (same checksums), `status.missing` drives the upload, and only missing chunks are sent. Without the key, a new intent is created and the abandoned one expires after 24 h.
- **After finalize:** poll `status` every 3 s (backing off to 10 s) until `ready`/`rejected`/`scan_failed`; map `reject_code` to plain messages; never show scanner names.
- **Seller only:** when `ready`, call `POST /submissions/{id}/media {slot:"video", media_id}`.
- **Local preview:** none by default. If UX requires a pre-upload local preview, the only permitted CSP change is adding `media-src 'self' blob:` in `server.mjs`.

---

## 5. Container validation and metadata neutralization (`internal/media/video_box.go`)

A bounded, allocation-light pure-Go walker over an `io.ReaderAt` (the chunk reader in §7) produces `VideoFacts{container, durationMS, width, height, videoCodec, audioCodec}` and an edit plan, or a reject code. **No new Go dependency.**

### Structure rules

- Box header: 32-bit size, type; `size==1` → 64-bit largesize; `size==0` → extends to EOF and is allowed only for the last top-level box. Every size must be ≥ its header, and children must exactly tile their parent.
- Top-level boxes must exactly tile the file: no gaps, overlaps or trailing bytes.
- The first box is `ftyp`. Major or compatible brand ∈ {`isom`, `iso2`–`iso6`, `mp41`, `mp42`, `avc1`, `qt  `, `M4V `, `M4VH`, `M4VP`, `MSNV`, `dash`}; container = `mov` if the major brand is `qt  `, else `mp4`. HEIF/AVIF image brands fail because `moov` is required.
- Top-level allowlist: `ftyp`, `moov` (exactly one), `mdat`, `free`, `skip`, `wide`, `moof`, `mfra`, `sidx`, `styp`, plus `uuid`/`meta`, which are neutralized. Anything else → `format`.
- `moov` children: keep `mvhd` (parse duration/timescale; zero timestamps), `trak`, `mvex` (read `mehd` duration if `mvhd` duration is 0), `iods`. Reject `cmov`/`pssh` (`encrypted`). Neutralize every other child (`udta`, `meta`, `uuid`, unknown).
- `trak` children: keep `tkhd` (zero timestamps; read width/height for the first video track), `edts`, `tref`, `mdia`. Neutralize every other child.
- `mdia`: keep `mdhd` (zero timestamps), `hdlr` (handler type), `minf`. Neutralize every other child. Descend `minf/stbl/stsd` only to read the first sample-entry fourcc. Do not descend into `moof`, `mdat` or sample tables.
- Track handlers: `vide` with codec ∈ {`avc1`, `avc3`, `hvc1`, `hev1`, `av01`, `vp09`}; `soun` with codec ∈ {`mp4a`, `Opus`}. `encv`/`enca` → `encrypted`. At least one supported `vide` track is required (`tracks`).
- Any other handler (`meta`/`mebx`, `tmcd`, `text`, …): **seller** → neutralize the whole `trak`; **listing/news** → reject `tracks` (“export without metadata tracks”).
- Bounds: depth ≤ 8, ≤ 20,000 boxes visited, `moov` ≤ 32 MiB, ≤ 256 edits, duration ≤ 600 s when determinable (`duration`; 0 = unknown is accepted), and width/height ≤ 8192 when present.

### Neutralization edit plan

- For each neutralized box: write `free` over its type field, then zero-fill its payload (size field untouched, so no offset changes).
- Version-0 `mvhd`/`tkhd`/`mdhd` creation/modification times are 4-byte fields at payload offsets 4 and 8; version 1 uses 8-byte fields at 4 and 12. All are zero-filled.
- The plan is stored as `[[offset, length, kind]]` (kind 0 = zero, 1 = write `free`). Edits are applied per chunk to their intersection, so boxes spanning chunk boundaries are handled.
- **Invariant tests:** the walker on the clean output succeeds with identical facts and produces an edit plan that is idempotent: it changes no bytes again.
- **Residual (seller only):** neutralizing a non-A/V track leaves its unreferenced sample bytes inside `mdat`. These files are private to the seller and staff. Public (staff) videos reject such tracks instead.

### Reject codes

`format`, `tracks`, `encrypted`, `duration`, `integrity` (chunk checksum mismatch), `rejected` (scanner positive; generic), `expired`.

---

## 6. Scanning decision

**Decision: scan the quarantine file as overlapping windows, each within the unchanged clamd limits.**

- Window = 4,128,768 bytes (4 MiB − 64 KiB), overlap = 65,536 bytes, stride = 4,063,232. Window *k* covers `[k·stride, min(size, k·stride + window))`. Every byte is scanned, and every contiguous pattern ≤ 64 KiB lies wholly inside some window.
- Each window goes through the existing `Clamd.Scan(ctx, []byte)`, which keeps the definition-freshness (≤ 72 h) check, `ErrInfected`, and fail-closed errors unchanged. No scanner code change is needed.
- `ErrInfected` / `ErrInvalid` on any window → `rejected`. Any other scanner error → job error, retry with backoff, eventually `scan_failed` (manual retry). An unscanned window is never treated as clean.

Why not one whole-file `INSTREAM`:

1. The scanner container inherits the shared runtime anchor `tmpfs /tmp:size=32m`. clamd spools `INSTREAM` data to its temporary directory, so a 256 MiB stream needs a larger tmpfs (counted against its 2 GiB memory limit, which already holds signatures), a raised `mem_limit`, and raised `StreamMaxLength`/`MaxFileSize`/`MaxScanSize`/`MaxScanTime`.
2. Each of those is a change to the stable mounted 99f60bd runtime source with recorded patch receipts and a scanner restart, during which every upload fails closed. Spooling to the signature volume would persist customer bytes on disk and contradict `data-services.md`.
3. Gap analysis of windows versus a whole file:
   - Whole-file hash signatures cannot match. They are irrelevant to legitimate video, and malware is not distributed as an MP4 hash.
   - Offset-0-anchored signatures match only at window starts. In whole-file mode they would match only at file start, so for content embedded in `mdat` neither mode is materially better.
   - An embedded executable or archive larger than the overlap that straddles a window boundary is scanned in two truncated parts.
4. The video-specific vectors that matter most — appended payloads, polyglots and wrapper confusion — are removed independently by strict full tiling and allowlisted boxes. Serving controls (fixed `video/mp4`, `nosniff`, sandbox CSP, attachment downloads) prevent active-content execution from PLAYORA origins.

The residual gap (straddling embedded objects > 64 KiB inside `mdat`) is accepted for this release and must appear in the owner summary. **Upgrade path:** if the owner later approves a scanner runtime change (larger tmpfs and limits), add `Scanner.ScanStream(ctx, io.Reader, size)` and switch the scan stage to one stream. The stage design does not otherwise change.

Server qualification against real clamd: (a) a clean synthetic MP4 passes; (b) EICAR placed at offset 0 of window 0 and at the start offset of a later window is rejected; (c) record the wall time for a 256 MiB synthetic file.

---

## 7. Worker job `media.video` (`internal/media/video_worker.go`)

Register `handlers["media.video"]` in `cmd/worker/main.go`; add `media.video` to `operations.supportedKind`; add metric `media_video_oldest_seconds` (queued rows) beside `media_scan_oldest_seconds`.

The job runner originally processed all job kinds sequentially, so a long video job would delay sign-in emails and payment reconciliation. Since card #320 the worker runs several lanes, sign-in mail has its own, and video steps run one at a time (`jobs.Serial`); short steps still keep a general lane free. The handler therefore runs **one bounded step per job** and enqueues its continuation in the same transaction as its progress. The continuation's `available_at=now` places it behind other ready jobs.

Each invocation:

1. Load the row. If it is not `queued` or the stage/progress differs from the payload, return nil (stale). If it is unbound and expired, reject `expired`.
2. Run the stage under a 45 s hard context (the runner allows 5 minutes), stopping after the step budget:
   - **validate:** run the walker over quarantine chunks through a verifying `chunkFile` (≤ 2 chunks cached). Invalid → reject with code. Valid → store facts and edits, then `stage=scan`.
   - **scan:** from `scan_offset`, assemble each window (≤ 2 chunk reads) and call `Scan`. Stop after 12 windows or 15 s, then persist `scan_offset`. After the last window, `stage=clean`.
   - **clean:** from `cleaned_chunks`, read each quarantine chunk (verify the declared checksum or reject `integrity`), apply intersecting edits, SHA-256 it, `Put("video/clean/{id}/{nnn}")` and append the checksum. Stop after 8 chunks or 15 s. After the last chunk, `stage=finish`.
   - **finish:** compute `clean_manifest = SHA-256(concat(clean_checksums))`, delete all quarantine chunk keys (idempotent), then set `state=ready`.
3. Persist with a conditional update (`WHERE id=? AND state='queued' AND stage=? AND <progress>=?`) and `jobs.EnqueueEntTx("media.video", "video:{id}:{stage}:{progress}", {"video_id":…})` plus `job_key` in the same transaction. Zero affected rows → return nil.
4. Return transient storage/scanner errors to the runner (retry/backoff). Deterministic rejection sets `state=rejected, reject_code`.

Expected time for 256 MiB: validate < 3 s; about 6 scan steps of ≤ 15 s; 8 clean steps of a few seconds. Each step blocks other jobs for ≤ 15–20 s, and the video is usually ready within 2–4 minutes.

Worker memory: window buffer plus at most two chunk buffers plus one clean output, about 16 MiB.

---

## 8. Seller slots, submission rules and staff references

### Slot binding — `POST /api/v1/submissions/{id}/media {slot, media_id}`

`media_id: ""` clears the slot.

- Slots: `profile`, `seasons`, `other` → ready `media_files` images; `video` → ready `media_videos` with `purpose=seller` and the same `submission_id`.
- Runs in `AuthorizedTransaction(account)`. The submission is owned, `draft` or `needs_information`, and locked with `ForUpdate()` so binding serializes with admin transitions.
- Image validation: owned by the seller; `conversation_id` = this submission's thread; `state=ready`; no `message_id`, `intake_key` or `intake_order_id`; `submission_id IS NULL`; unexpired.
- Video validation: owned; `state=ready`; `current_slot IS NULL`; not deleted; unexpired.
- Bind sets `submission_id`, `slot`, `current_slot=slot`, `bound_at`, and for images `expires_at` sentinel (§3.1). For videos it sets `current_slot='video'` and `bound_at`.
- **Replacing or clearing the current file of the slot:**
  - `draft` (never submitted, so staff never saw it): the old file gets `state=deleted`, `current_slot=NULL` and is purged by the reaper.
  - `needs_information`: the old file gets `current_slot=NULL` and is retained as superseded evidence that staff still see. Clearing `profile` is refused in this state.
- Caps per submission: ≤ 16 bound images and ≤ 3 bound videos, including superseded files (429 `media_limited`).
- Idempotent: binding the already-current file returns 200 with no change.
- Audit `submission_media_bound` / `submission_media_cleared`. No version bump, because media binding must not conflict with the details form's optimistic version.

### Submit

`Transition("submit")` additionally requires a current `profile` image: `media_files` with `submission_id=id`, `current_slot='profile'`, `state=ready`. Otherwise it returns `catalog.Invalid{Path:"media.profile", Message:"Add a profile picture before submitting."}`. The video and other slots are optional. Uploads still in progress are not bound and do not count; the frontend blocks submit while an upload is unfinished.

### Submission view

`View.Media []SlotMedia{slot, kind: image|video, id, current, state, size, content_type, bound_at, duration_ms, width, height}`. Sellers receive only current files. Administrators receive all bound files, including superseded ones, **only after the submission has been submitted at least once** (`state != draft`). This mirrors the rule that unsubmitted intake stays private.

### Image-path guards

- `media.Bind` and `BindIntake` refuse rows with `submission_id` set.
- `lifecycle.Remove` refuses submission-bound rows.
- `Cleanup` adds `submission_id IS NULL` to its unbound predicate.
- `allowed()` lets administrators access a submission-bound image when the submission is not `draft`.

### Staff video references

Listing save/publish and article save/publish set `bound_at` (if NULL) on referenced staff videos in the same transaction. Unreferenced staff videos are reaped after their 7-day expiry. Referenced ones are retained indefinitely, like artwork, because releases and revisions are immutable history. `remove` refuses bound staff videos.

### Cleanup extension (`worker.go`)

- Mark unbound expired non-deleted videos `deleted`.
- For `rejected`/`deleted` rows with `purged_at IS NULL`, delete every `video/quarantine/{id}/{nnn}` and `video/clean/{id}/{nnn}` key, up to 4 videos per minute run.
- Set `purged_at` only when `updated_at < now − 5 min`, covering an in-flight ≤ 45 s step that might write after deletion. Deletes are idempotent.
- Ready videos have no quarantine sweep, because the finish stage deletes quarantine before setting `ready`.

---

## 9. Limits, quotas and throttles

| Limit | Value |
|---|---|
| Chunk size | `media.MaxBytes` = 4 MiB (server constant; tests may override an unexported field) |
| Max video size / chunks | 256 MiB / 64 (all purposes) |
| Max duration (when determinable) | 600 s |
| Seller: unbound pending videos per user | 2 |
| Seller: non-deleted video bytes per user | 1 GiB |
| Per submission | ≤ 3 bound videos, ≤ 16 bound images |
| Staff: unbound videos per admin | 4 |
| Global non-deleted video bytes | 40 GiB code constant → 429 `media_capacity` (protects the 20% storage floor; revisit with cloud storage) |
| Intent throttle | `media-video-intent` 20/h per user |
| Chunk throttle (`ProtectChunk`) | `media-video-chunks` 200/h per user and 300/h per IP (≈ three full videos per hour per user, with retries); **does not consume `media-bytes`** |
| Action throttle | `media-video-action` 120/h |
| Private read | `media-video-read` 3600/h; public `video-read` 3600/h per IP |
| Chunk PUT concurrency | 6 per API process (≈ 48 MiB peak) → 503 `media_busy` + `Retry-After` |
| Video stream concurrency | 24 chunk buffers per API process (≈ 96 MiB peak); wait ≤ 3 s, then 503 |
| Go soft memory limit | `debug.SetMemoryLimit(320 MiB)` in API and worker `main` when `GOMEMLIMIT` is unset (code-only; no runtime config change) |

`identity/resources.go` gains `ProtectChunk(capability, next)`. It is identical to `ProtectUpload` (4 MiB body, session/proxy/Origin/CSRF checks) except for the bucket and limits above. `ProtectUpload` is unchanged.

---

## 10. Serving

### Shared reader (`internal/media/video_serve.go`)

`chunkFile` implements `io.ReadSeeker`/`io.ReaderAt` over `video/clean/{id}/{nnn}` with the row's `clean_checksums`:

- Seeks perform no I/O.
- A read fetches the containing chunk with `objects.Get` (already bounded to `MaxBytes`), verifies size and SHA-256, and only then returns bytes.
- At most one chunk is cached, and the stream semaphore is held while a chunk is cached.
- Each `Read` renews the write deadline to `now+30s` through `http.ResponseController`. The httpapi wrapper implements `Unwrap`; an `ErrNotSupported` error must fail the request, not be ignored, so the 15 s server `WriteTimeout` cannot silently truncate playback.
- A checksum mismatch mid-stream returns an error. The connection aborts and a generic “video integrity failure” is logged without IDs.

### Handler

- Strip a multi-range `Range` (contains `,`), which yields a 200 full response.
- Set `Content-Type: video/mp4`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `ETag: "<clean_manifest>"` and `Content-Disposition`.
- Call `http.ServeContent(w, r, "", time.Time{}, reader)`, which provides 200/206/304/416, HEAD, `Accept-Ranges` and `If-Range`.

### Public route — `GET /api/v1/videos/{id}`

- The row must be `ready`, with purpose `listing` or `news`.
- `listing`: referenced by `$.video_id` of the **current** release of an account listing in `published`, `reserved` or `sold` (mirrors the image route).
- `news`: referenced by `$.blocks[*].url` (= `/api/v1/videos/{id}`) of the current revision of a `published`/`scheduled` article whose game is published, unarchived, unpaused and has news active (mirrors `artwork/visibility.go`).
- The check runs before streaming and again before the first chunk read, as artwork content does.
- Headers: `Cache-Control: public, no-cache` (revalidate every use, so unpublishing takes effect immediately; strong ETag gives 304), `Content-Disposition: inline; filename="video.mp4"`.
- Seller videos are never publicly reachable.

### Private route — `GET …/media/videos/{id}/content?expires&signature&disposition[&portal]`

- `preview`/`download` actions sign `RequestDigest("media-video-download", session:id:expires:disposition)` with a **15-minute** lifetime (`end ≤ now+900`). The disposition is `inline` or `attachment`.
- Each request rechecks the session-bound signature and live access:
  - Seller: owner in the customer portal.
  - Admin: seller row whose submission is not `draft`, or any staff row.
- Range is supported because seeking needs it and Safari requires it for any playback.
- Headers: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`. Attachment filename `seller-video.mp4|.mov` or `video.mp4|.mov` from the container; inline type is always `video/mp4`.
- Expired grants mid-playback: the frontend requests a new grant and resumes at `currentTime`.

### Images

The existing image grant (1 minute, attachment) and the `<img>` preview stay unchanged. Downloaded seller pictures are the sanitized re-encoded copies; original image bytes are never retained after scanning, and this is intended.

### Frontend proxy (`frontend/server.mjs`)

Forward request headers `range` and `if-range`, and response headers `content-range`, `accept-ranges` and `content-length` (the body is piped unchanged). No body-limit change is needed: chunk paths end in `/bytes` under `/v1/media/` or `/v1/admin/media/`, so they already receive 4 MiB, and intents stay under 16 KiB. `httpapi/http.go` needs no change for the same reason. Caddy's `encode` must not compress `video/mp4` (it is not in the default type list). Verify this with a gateway Range case (no `Content-Encoding`, correct `Content-Range`).

---

## 11. Listings

### `resale.Product` additions (draft and release JSON)

```go
ThumbnailID string   `json:"thumbnail_id,omitempty"` // artwork, purpose account
PictureIDs  []string `json:"picture_ids,omitempty"`  // ≤4 artwork, purpose account
VideoID     string   `json:"video_id,omitempty"`     // media_videos, purpose listing
```

- **`productIssues`:** new fields are mutually exclusive with `media_ids`/`cover_media_id`; valid UUIDs; `picture_ids` ≤ 4; thumbnail and pictures all distinct; a thumbnail is required whenever pictures or a video are present. Zero-media listings remain allowed, as today.
- **Same rules for both origins.** Staff build seller listings from their own edited uploads; seller originals are never listing media in the new model.
- **Save:** shape validation plus the referenced video must exist with `purpose=listing` (any state), and `bound_at` is set.
- **Publish:** `reviewedMedia` replaces `reviewedImages`.
  - Legacy branch: unchanged existing logic.
  - New branch: thumbnail and pictures are `ready` artwork with purpose `account`; the video is `ready`, purpose `listing`, not deleted.
  - `progress.go` blockers and `playoraBlockers` use the same function, so `listing_images` covers the new media.

### `media/listing_images.go`

Parse `thumbnail_id`/`picture_ids` from the current release.

- If `thumbnail_id` is set: slot list = `[thumbnail] + pictures` (≤ 5), resolved through the existing `accountArtwork` (`wide` variant) for **any** origin.
- Otherwise: the legacy `media_ids` path, byte-for-byte unchanged.

The slot route and its `[0-7]` regex stay the same.

### `PublicListing`

- `images` for the new model = `[thumbnail, pictures…]` slot paths (thumbnail first), so cards keep using `images[0]`. Legacy is unchanged.
- Add `video *PublicVideo{url, duration_ms, width, height}` (omitempty). `url` = `/api/v1/videos/{video_id}` is derived from release data without a query in lists. Detail (`Published`) adds metadata with one query.
- Blank `thumbnail_id`, `picture_ids`, `video_id`, `media_ids` and `cover_media_id` in the public product.

### Admin

- `ListingView` gains `video *VideoView` for the draft's video.
- `listing-preview.tsx` must preview artwork with `/api/v1/admin/artwork/{id}/wide`; today it misuses media grants for artwork IDs, and this is fixed in scope.
- The seller listing editor shows seller uploads through `GET /admin/submissions/{submission_id}` (`View.Media`) with preview/download grants.

---

## 12. News

**`video` block:** `{kind:"video", url:"/api/v1/videos/{uuid}", text:<caption/accessible name 1–300>, source:<attribution/rights 1–1000>}`. All other fields are empty.

- **Validation in `validateBlock`:**
  - `url` matches `^/api/v1/videos/[0-9a-f-]{36}$`.
  - Allow `url` and `source` on `video` blocks in the “fields that do not belong” rule.
  - At most 4 video blocks per article.
- **`checkArtwork` → `checkMedia`:** on save (`store.go`) and publish (`publication.go` `checkedRevision`), the referenced video must be `ready` with `purpose=news`, and `bound_at` is set.
- **Public rendering:** `<video controls preload="metadata" playsInline>` with `aria-label` = text, figcaption and attribution. The URL itself never changes.
- **Visibility:** handled by the article clause in §10.
- **Poster:** none in this release. Optional posters or captions are a later scope.

---

## 13. CDN and cloud-storage readiness

- **Storage interface unchanged.** `Objects` (Put/Get/Delete of ≤ 4 MiB objects with SHA-256) works against any S3-compatible provider through the existing `NewS3` (endpoint/region/bucket/prefix). No multipart upload, listing or presigned URLs are used.
- **Key layout:** `video/quarantine/{id}/{nnn}`, `video/clean/{id}/{nnn}`, alongside existing `quarantine/{id}`, `clean/{id}` and `artwork/{id}/{variant}`. Recommended backstop lifecycle rules at the cloud stage: expire `quarantine/` and `video/quarantine/` after 3 days.
- **Public delivery stays origin-authorized.** A CDN fronts `/api/v1/videos/*`, `/api/v1/accounts/*/images/*` and `/api/v1/artwork/*`, never a public bucket. Immutable per-ID content plus a strong ETag and `public, no-cache` lets a CDN revalidate cheaply while unpublishing still takes effect.
  - The CDN stage must add a cookie-less public-media handler: no `Set-Cookie` and no `Vary: Cookie` (today `handleLimit` adds both), plus a TTL/purge policy.
  - This deliberately stays out of MEDIA202, so images and video move together.
- **Private media never uses presigned bucket URLs.** They are not session-bound and would bypass per-chunk verification and live access rechecks.
- **Questions for the owner after implementation:**
  - CDN provider and whether a separate cookie-less media host (for example `media.playoragames.com`) is acceptable.
  - Purge API credentials and the TTL wanted after unpublishing.
  - Cloud provider, region, bucket and credentials; egress pricing; and whether all media or only videos move.
  - Retention for seller uploads on rejected/withdrawn submissions (retained until a policy exists, consistent with the deletion hold).
  - Whether the 40 GiB video cap and 256 MiB per-file limit should change.
  - Whether to approve the scanner runtime change for whole-file scanning (§6).

---

## 14. Exact files to change

**Backend**

- `migration/000056_media_video.sql` (new)
- `ent/schema/media_file.go` (4 fields; `expires_at` no longer immutable); `ent/schema/media_video.go` (new); regenerated `ent/`
- `internal/media/`:
  - `video.go` (new: intent, chunk, finalize, status, remove, retry, grant, quotas)
  - `video_box.go` and `video_box_test.go` (new, with `FuzzVideoBoxes`)
  - `video_worker.go` and tests (new)
  - `video_serve.go` and tests (new: `chunkFile`, handlers, visibility SQL)
  - `http.go` (register video routes and public route)
  - `store.go` (`allowed`, `Bind` guards)
  - `intake.go` (`BindIntake` guard)
  - `lifecycle.go` (`Remove` guard, video retry)
  - `worker.go` (`Cleanup`)
  - `listing_images.go` (new-model slots)
  - `slots.go` (new: `BindSlot` used by submissions inside its transaction)
- `internal/identity/resources.go` (`ProtectChunk`)
- `internal/submissions/model.go`, `store.go`, `read.go`, `http.go` (`Media` view, submit rule, media route)
- `internal/resale/model.go`, `listings.go`, `ownership.go`, `progress.go`
- `internal/news/model.go`, `artwork_check.go`, `publication.go`, `store.go` (if needed for references)
- `internal/operations/model.go`, `internal/opsmetrics/metrics.go`
- `cmd/worker/main.go`, `cmd/api` main (memory limit; route registration is already shared)

**Frontend**

- `server.mjs` (Range headers; optional `media-src blob:` only if UX requires it)
- `app/media/video-upload.tsx`, `app/media/video-player.tsx` (grant renewal), `app/media/video-model.ts` (new)
- `app/submissions/`: sell modal (new component per UX), `form.tsx`, slot component replacing `images.tsx` in the modal (legacy kept for existing threads), `workspace.tsx` (admin uploads panel with preview/download), `model.ts`
- `app/resale/`: `model.ts` (product fields; `publicListingSchema.video` with url regex `^/api/v1/videos/[a-f0-9-]{36}$`; images regex unchanged), `gallery.tsx` (lightbox: zoom, previous/next, video), `market.tsx`, `inventory.tsx` (new media editor; legacy picker retained only for drafts that already use `media_ids`), `cover-editor.tsx`, `listing-preview.tsx`
- `app/news/`: `model.ts` (`video` kind), `blocks.tsx`, `content.tsx`
- Tests beside each changed file; fixture browser tests

No changes to: `production/gateway/Caddyfile`, `production/config/objects.Caddyfile`, SeaweedFS flags, clamd environment, compose memory/tmpfs, `httpapi/http.go` body limits, `media/image.go`, `media/scanner.go`, `artwork/*` rendering.

---

## 15. Required tests (server-only focused checks; no full gate)

### Go unit tests (race-enabled)

- **Box walker:**
  - Valid: minimal MP4, MOV `qt`, `moov` at end, last box size 0, largesize, fragmented.
  - Rejected: truncated, overlap, gap, trailing bytes, unknown top-level, missing `ftyp`/`moov`, HEIF brand, no video track, `encv`, `cmov`, depth/box/moov bounds, duration > 600 s.
  - Edit plan: zero-fill and `free` at every level, a box spanning a chunk boundary, timestamp v0/v1, seller metadata track neutralized versus staff rejected.
  - Clean-output re-walk is idempotent.
- `FuzzVideoBoxes` (no panic, bounded allocations); run for 60 s on the server.
- Window planner: coverage of every byte, every ≤ 64 KiB substring inside one window, window ≤ 4,128,768.
- Intent validation table: sizes, chunk counts, checksum format, types, purposes by portal.
- `chunkFile`: reads/seeks across boundaries; checksum mismatch errors; ServeContent 200/206/304/416/HEAD/If-Range; multi-range → 200; write-deadline renewal is called; semaphore release on error.
- Grant: 15-minute bound, disposition and session binding, tampering rejected.
- Product issues: mutual exclusion, thumbnail rule, distinctness, caps.
- News video block validation.

### Isolated persisted TiDB scenarios

The fake scanner records windows; real storage is under a unique test prefix; chunk size is overridden to 64 KiB.

1. Seller happy path: intent → chunks → finalize → steps (assert each job is one bounded step and continuations interleave with another queued job) → ready → bind `video` → seller preview → admin 206 across a chunk boundary after submit.
2. Idempotency/conflict: same key/payload returns the same row; a changed payload conflicts; re-PUT is OK; a wrong checksum/size returns 422 and is not marked received; PUT after finalize returns 409; finalize with a missing chunk returns 409; resume lists `missing`.
3. Authorization:
   - Another customer cannot intend into the submission, PUT, read status or obtain grants.
   - Booster portal is refused; admin cannot create seller intents; a customer cannot create staff purposes.
   - Admin cannot see slot media of a `draft` submission.
   - A grant with another session or after expiry fails; a disposition tamper fails.
4. Slots:
   - Submit fails without `profile` and passes with it.
   - Draft replacement deletes the old file; `needs_information` replacement supersedes and retains it (admin sees both, seller sees current).
   - Binding is refused in other states.
   - Refused files: another submission's thread, message-bound, intake, not-ready, wrong kind for the slot.
   - Concurrent binds leave one current (unique index); bind versus admin transition is serialized; per-submission caps hold.
5. Cleanup:
   - Unbound expired videos are purged across all chunk keys; bound videos are kept; draft replacements and rejected videos are purged.
   - Slot-bound images are untouched by the new reaper **and** by a replica of the schema-55 reaper predicate (sentinel).
   - Legacy message/intake behavior is unchanged.
6. Worker:
   - Invalid container → `format`; infected window *k* → `rejected`.
   - Scanner unavailable → retries, then `scan_failed`, then manual retry resumes from the persisted stage/offset.
   - Tampered quarantine chunk → `integrity`.
   - Neutralization verified byte-wise in clean chunks, including a box spanning a chunk boundary.
   - Staff metadata track → `tracks`.
   - Remove during processing → the stale step stops, and objects are purged later.
7. Listings:
   - Save/publish validation for the new model, with `bound_at` set.
   - Publish refused for not-ready artwork/video or wrong purpose; mutual exclusion with legacy fields.
   - Public JSON images start with the thumbnail; the video URL is present and private IDs are blanked.
   - The slot route serves new-model artwork for seller and PLAYORA listings.
   - **Legacy seller and PLAYORA listings return identical bytes and URLs.**
   - The public video route serves 200/206/304; a withdrawn listing or a newer release without the video → 404; reserved/sold → served; seller-purpose video → always 404.
8. News: save/publish require a ready `news` video (a `listing` purpose is refused); a draft-only reference → 404; published → 200/206; unpublish or news inactive → 404; ≤ 4 video blocks.
9. Limits: 256 MiB+1, 65 chunks, pending/bytes/global caps → 429; the `media-video-chunks` bucket is independent of `media-bytes` (an image upload still succeeds after 40 chunks).
10. Migrated-schema `database.Ready` / API startup regression at schema 56 (required after schema changes); pre-existing `media_files` rows and listing releases decode unchanged.

### Built-server HTTP cases (through `server.mjs`, and through the gateway where available)

- Chunk PUT at exactly 4 MiB → 204; at 4 MiB + 1 → 413.
- `Range: bytes=0-1` → 206 with `Content-Range: bytes 0-1/<size>` and `Content-Length: 2`.
- Open range; HEAD; If-Range mismatch → 200; unsatisfiable → 416.
- No `Content-Encoding` on `video/mp4`.

### Frontend

**Component tests:**

- Chunk hashing reads only per-chunk slices (never the whole file).
- Resume uploads only missing chunks; backoff on 503/429; stop on 422; progress.
- Sell-modal step gating (profile required; submit blocked while uploading).
- Slot replace/clear UI.
- Admin uploads panel preview/download.
- Lightbox: keyboard, zoom, previous/next, video.
- Schema: video URL regex; legacy image regex unchanged.
- News video block editor/render.

**Fixture browser tests:** Chromium and WebKit with a tiny committed H.264 MP4 fixture (generated once on a workstation; never shipped in an image). Cover the sell modal, lightbox playback (metadata loads through Range) and news playback.

**Server qualification:** real clamd window cases (§6) and a 256 MiB synthetic end-to-end processing time.

---

## 16. Risks, rollback and recovery

- **Forward-only.** Down raises `SIGNAL`. Never restart the schema-55 application against schema 56 once any slot binding, video, new-model listing or video block exists:
  - The old listing code drops `thumbnail_id`/`picture_ids`/`video_id` from drafts it saves and serves no new-model images.
  - The old news backend rejects saving articles with video blocks.
  - The old frontend's block enum fails to parse articles containing video blocks.
  - The old reaper would delete slot-bound pictures were it not for the sentinel expiry.
  - The old application ignores `media_videos` entirely; it neither reaps nor serves videos.

  Recovery is a forward fix; off-host recovery remains unqualified, as recorded for earlier releases.
- **Storage growth.** At up to 256 MiB per video, disk can approach the unchanged 20% floor. The 40 GiB global cap guards this; seller-media retention is an owner decision. SeaweedFS refusing writes fails uploads closed.
- **Scanner residual gap** (§6) — must be stated to the owner.
- **Worker latency.** Bounded steps keep any job delay ≤ about 20 s, but heavy video processing stretches total queue time. Monitor `media_video_oldest_seconds`.
- **Public bandwidth and concurrency.** All playback passes through one API process (24 concurrent chunk buffers) until the CDN stage. Excess viewers receive 503s and retry.
- **Codec support.** HEVC/AV1/VP9 do not play in every browser. Store codecs; the admin listing/news editors warn when a public video is not `avc1`/`avc3`. Staff should export H.264/AAC.
- **Safari.** Range on every video route is mandatory and covered by built-server and WebKit cases.
- **Seller residual privacy** (neutralized-track samples remain in `mdat`) is limited to staff and seller viewing.
- **Existing submissions in `needs_information`** must add a profile picture before resubmitting. This is intended.

---

## 17. Engineering review checklist (for later rounds)

1. No video bytes are buffered beyond one chunk per request or two in the worker; nothing is written to `/tmp`.
2. Every chunk read on every path verifies its SHA-256 before use or serving.
3. Image code paths, quotas, grants and buckets are unchanged; legacy listing image bytes and URLs are identical.
4. Neutralization zero-fills payloads; re-walking clean output is idempotent; staff metadata tracks are rejected.
5. Scan windows cover every byte with 64 KiB overlap; no window exceeds 4,128,768; all errors fail closed.
6. Job steps are bounded and resumable with conditional progress; no IDs appear in logs.
7. Authorization is rechecked per request; the private grant is 15 minutes and session- and disposition-bound; seller media is never public; drafts are hidden from administrators.
8. Public visibility follows current publication only; the headers are exactly those specified.
9. Migration matches Ent; Down is forward-only; the sentinel expiry is set on bind.
10. All §15 scenarios exist and pass on the server; the original failures are retained.
