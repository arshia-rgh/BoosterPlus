# MEDIA202 engineering review — round 3 (evidence check)

Reviewer: independent senior software engineer. Date: 29 October 2026.
Baseline: `ENGINEERING_REVIEW_ROUND2.md`, items R2-1 and R2-2.

## Verdict: **PASS** (engineering)

The pass covers the backend and the serving proxy (`frontend/server.mjs`). It is bound to the exact source set below. Rendered and UI acceptance belong to the designer's gate.

## Source binding

`.cache/media202/backend5/source.json` lists 172 files on parent `b4cc30b`.

- I recomputed SHA-256 for every listed file in the working tree: **all 172 match**.
- No changed backend file is missing from that set.
- From backend3 to backend4, the backend changed only in `identity/portal.go` (+ test) and `api/openapi.json`. The OpenAPI change is formatting only: the old and new documents are semantically identical when parsed as JSON.
- From backend4 to backend5, the only changes are the integration test and the round-2 document.

Earlier passing scenario evidence therefore still applies to the current code.

## R2-1 — closed

`TestMediaVideoCleanupReapsAbandonedReferencedStaffUpload` (end of `submission_media_slots_test.go`):

- Sets up a staff listing video still `pending` with a received chunk, referenced exactly as a listing save does (`ReferenceStaffVideo(..., ready=false)`), expired 8 days ago.
- Asserts the cleanup marks it `deleted` and removes its objects.
- Asserts a ready referenced listing video in the same run stays `ready` with its clean chunks.

backend5 passed it alongside `TestMediaVideoCleanupPurgesAndKeepsSlotBoundMedia`. It also passed gofmt, vet, golangci-lint, gosec, govulncheck and race (all stages exit 0; `database-1` ok).

Non-blocking note: the new test does not assert `purged_at` after the 5-minute aging step. Object removal, which is what the leak concerned, is asserted.

## R2-2 — closed

1. **backend4: passed.**
   - Scenarios: `TestMediaVideoSellerUploadStepsBindAndRangeStreams` (HEAD fix), `TestMediaVideoAuthorizationBoundaries` and `TestPrivateMediaHTTPBoundaries`.
   - Static, security and race checks on `./internal/identity/...` and `./internal/media/...` (`result.json` passed: true).
2. **backend-baseline1 (parent `b4cc30b`, empty delta): reproduces both failures with the same messages.**
   - `TestSubmissionUnicodeAndInvalidDraftBounds`: “oversize title accepted catalog validation failed”.
   - `TestAccountOwnershipMigrationStartupReadiness`: 1064 on `000055` `SIGNAL`.

   Both are **pre-existing, not MEDIA202 regressions**. backend3's original three failures stay recorded as failures. The third, the HEAD 400, is fixed and proven in backend4.
3. **frontend3:**
   - Components: 127 files / 686 tests passed (`components.log`), including the sell-dialog focus fix.
   - `server.test.mjs`: 8/8 passed, including the non-video disconnect regression.
   - Portal test passed.
   - Contract, format, types, lint and build passed, as reported.

## Recorded, not blocking engineering

- **Browser runs (as reported; the logs are not in the local `.cache`):** 280 passed / 11 failed.
  - Ten failures (immersive-cards at 820/1440 px and wanted-accounts public at 320 px) are reported to fail on the unchanged parent too.
  - The `media202-review` “listing-uploading at 320px” fixture-readiness timeout belongs to the design gate. It must be made deterministic and pass there; it is not an engineering pass item.
- **TiDB `SIGNAL` / migration journal:** the pre-existing defect from round 2. It goes in the release notes and `AGENTS.md` (“never run `db migrate down` on production”), with a separate scoped fix.

## Conditions on this PASS

- Any change under `backend/` voids it for the affected area. In particular, `internal/media`, `internal/identity`, `submissions`, `resale`, `news`, `privacy`, `recovery`, migrations or Ent each require rerunning their static, security and race checks and their persisted scenario groups.
- Frontend `app/media` changes in the design rounds may change visuals and the viewer freely. Any change to the upload protocol code (`video-upload.ts`, `video-model.ts`: chunk hashing, request keys, resume, retries, grant renewal) must rerun those component tests and be shown to me before release.
- A change to `server.mjs` reruns `server.test.mjs` and the built-server Range cases.
- The normal signed release and preflight, and a fresh exact recovery approval, remain required before activation.
