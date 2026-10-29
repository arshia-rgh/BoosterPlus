# MEDIA202 — account and news videos, stepped sell modal, listing media and lightbox

Status: **delivered** — signed `55218188f81af56a5407bd82210c9af13ddd6386` deployed and verified at schema 56 on 29 October 2026.

## Owner request — 29 October 2026

- Allow video uploads for customer account sales and news.
- “Sell your account”: after choosing the game, a modal opens and collects details in steps.
  1. Describe the account.
  2. Photos and media, with four fixed placeholders: **Profile** (required), **All seasons match and win rate**, **Any other**, and one video **Video of Elite and higher skins**.
- When accepting an account, administrators can see and download every seller upload. They then set the listing's own media, which need not be the seller's files (staff download, edit and re-upload): a thumbnail, up to four pictures and one video.
- Public account details keep the current pictures. Clicking a picture opens a lightbox with zoom, previous/next and playback of the uploaded video.
- Administrators can upload videos into news articles; visitors can watch them.
- Independent senior UI/UX designer and senior software engineer decide first, then review in rounds until both pass. Implement and deploy through the normal signed procedure.
- After implementation, ask the owner exactly what is needed for CDN and cloud storage (media may move to cloud storage).

## Current system (inventory, 29 October)

- Seller intake is two pages: `/sell/new` (game list + title → `POST /submissions`) and `/sell/:id` (`SubmissionEditor`: answers, up to four screenshots posted as a message into the submission review conversation, ownership notes/declaration, submit).
- Seller listing images must be `MediaFile` rows bound to a message in that submission's conversation; PLAYORA-owned listings use staff `Artwork` with purpose `account`. Listing `Product` keeps `media_ids` (≤8) and `cover_media_id`.
- Public listing images are served by release-bound slot (`/api/v1/accounts/{id}/images/{0..7}?release=`). The public gallery has numbered thumbnails and a simple enlarge dialog without navigation, zoom or video.
- News blocks: paragraph, heading, quote, code, link, image, gallery (≤4), list, table; images use staff artwork purpose `inline`.
- Every upload layer is bounded to 4 MiB in memory: frontend checks, `server.mjs` proxy, API middleware, `ProtectUpload`, `media.MaxBytes`, clamd (`StreamMaxLength 4M`, `MaxFileSize 4M`, `MaxScanSize 16M`). Caddy and the object gateway allow 6 MB, SeaweedFS 8 MB per volume write. API/worker containers have 384 MiB memory and a 32 MiB noexec `/tmp`.
- Production host (29 October read-only check): 290 GB disk, about 165 GB free (56%), 16 vCPU, 31 GiB RAM.

## Decisions

- Engineering: [`docs/media202/ENGINEERING_DESIGN.md`](media202/ENGINEERING_DESIGN.md) (senior software engineer, decided 29 October).
- UX/UI: [`docs/media202/UX_DESIGN.md`](media202/UX_DESIGN.md) (senior UI/UX designer, decided 29 October).

### Implementer reconciliation (to be confirmed in review rounds)

Where the two records differ, the engineering constraint wins and the UX fallback applies:

1. Slot key for picture 2 is `seasons` (UX draft said `history`); labels are unchanged.
2. No server poster frames (no ffmpeg). Ready videos use `preload="metadata"` so browsers show the first frame; the UX fallback “dark frame with play glyph” applies where metadata is unavailable. The optional news poster image is deferred with posters/captions.
3. The seller modal may show a local preview of the chosen video only from a `blob:` object URL; `server.mjs` CSP gains `media-src 'self' blob:` for this.
4. Public listing JSON keeps `images = [thumbnail, pictures…]` so cards still use `images[0]`; it adds `thumbnail: true` meaning `images[0]` is card-only. The detail gallery/viewer then shows pictures (then the video) and shows the thumbnail only when there are no pictures.
5. `{PIC_MB}` = 4, `{VID_MB}` = 256, `{VID_MIN}` = 10, `{RESUME_H}` = 24 h for sellers (7 days for staff); staff news/listing video limits are the same.
6. Staff listing/news editors warn when a public video's codec is not H.264 (`avc1`/`avc3`).

## Implementation progress — 29 October 2026

- Implemented per both decision records: migration 000056 (forward-only), `media_videos`, seller slot columns, chunked video upload/validation/neutralization/window scanning/bounded worker/range serving, submission slots and profile rule, listing thumbnail/pictures/video, news video block, stepped sell dialog, admin seller media and listing media editor, public viewer and card chip.
- Engineering review round 1 (`docs/media202/ENGINEERING_REVIEW_ROUND1.md`): **FAIL**, F1–F8. Corrections made: persisted scenarios and submit fixtures (F1); abandoned pending staff uploads now expire even when a draft references them (F2); proxy disconnect cancellation limited to video reads, with a regression proving other operations finish (F3); recovery capture includes ready video clean chunks (unfinished uploads are transient) and the qualified capacity rises to 64 GiB (F4); privacy export (`videos` section, slot fields), erasure and finalize cover seller videos (F5); listing blocker/progress reads use a read-only video check (F6); top-level `free`/`skip`/`wide` payloads are zero-filled (F7); one shared 256-byte ftyp limit (F8). Accepted: proxy `requestTimeout` 95 s (F9) and `media-src 'self' blob:` (F10).
- Pre-existing, not caused by MEDIA202: `TestAccountOwnershipMigrationStartupReadiness` and `TestWantedAccountMigrationStartupReadiness` expect a successful `Down` across migrations 52–55, which have refused rollback since schema 52.

## Qualification history — 29 October 2026

Server-only focused runs on isolated checkouts under `/srv/playora-qualification/media202/` (local receipts `.cache/media202/`). No full gate, no local application tests, no production change.

- `backend1`: golangci-lint reported 21 findings (contextcheck, exhaustive, gocritic, gosec G124/G115/G202, govet shadow, noctx, sqlclosecheck, wastedassign); all fixed without suppressions. `backend2`: one remaining canonicalheader finding, fixed.
- `backend3`: generate-check, gofmt, vet, golangci-lint, gosec, govulncheck, race tests on every changed package, `FuzzVideoBoxes` 60 s and migration validation passed. Persisted scenarios with isolated TiDB, SeaweedFS and clamd: 66 of 69 passed. Failures retained: `TestMediaVideoSellerUploadStepsBindAndRangeStreams` (HEAD on the private stream returned 400 because native-read portal selection allowed only GET — fixed in `identity/portal.go`), `TestSubmissionUnicodeAndInvalidDraftBounds` and `TestAccountOwnershipMigrationStartupReadiness`.
- `backend-baseline1` ran the last two on the unchanged parent `b4cc30b` with an empty delta and reproduced both with identical messages: they are pre-existing (the first expects `ErrInvalid` where `catalog.Invalid` has been returned since 923179e; the second steps `Down` across forward-only migrations, which TiDB rejects with error 1064 on `SIGNAL` since migration 52).
- `backend4` (HEAD fix plus authorization and private-media scenarios) and `backend5` (new `TestMediaVideoCleanupReapsAbandonedReferencedStaffUpload` and the slot cleanup scenario) passed with static/security/race checks.
- Frontend runs `frontend1`–`frontend6`: initial failures retained (OpenAPI copy formatting, six component tests, server tests run before the build in the first runner, an outdated portal fixture missing the wanted-accounts read, selling-flow/wanted-admin fixtures predating earlier releases, sell-dialog field focus after a server error, a viewer click that closed instead of zooming under pointer capture, sell footer stacking from the storefront narrow `.form-actions` column rule). `frontend6` passed contract, format, types, lint, 127 files / 700 component cases, build, server tests (including the disconnect regression), the account-market portal test and every MEDIA202 browser case. Ten browser failures remain and also fail on the unchanged parent (`baseline1`): immersive-cards shop/news full-image cards at 820/1440 and wanted-accounts public 320 px. They are not MEDIA202 regressions; shared card CSS was deliberately left unchanged.
- WebKit is not installed on the qualification server; Chromium desktop and Pixel 7 touch projects only.

## Reviews

- Engineering: round 1 FAIL (F1–F8), round 2 FAIL (evidence only: R2-1 persisted cleanup case, R2-2 runs), round 3 **PASS** (`docs/media202/ENGINEERING_REVIEW_ROUND3.md`), conditional on no further backend, upload-protocol or proxy change without the specified reruns.
- Design: round 1 FAIL (R1-01…R1-16, viewer captures blocked), round 2 FAIL (R2-01…R2-09), round 3 **PASS** (`docs/media202/DESIGN_REVIEW_ROUND3.md`; gate record `docs/redesign/reviews/MEDIA202_DESIGN.md`). Limits: no WebKit/Safari evidence (owner device testing recommended), text-resize-only 200% check, synthetic fixtures only.
- Frontend `frontend7`–`frontend9`: round-2 fixes; initial failures retained (prompt focus stolen by the initial-focus frame, top-bar line measurement counting element boxes, the site-wide `footer` flex rule shrinking the dialog footer, a legacy `.button + .button` margin). `frontend9` passed contract, format, types, lint, 127 files / 705 component cases, build, server tests, the portal test and every MEDIA202 browser case; only the ten pre-existing browser failures remain.

## Known operational limitation (pre-existing)

Forward-only migration `Down` files (52–56) fail in TiDB with a 1064 parse error before any DDL; the schema is untouched, but the migration runner leaves the journal row `running`, so `database.Ready` then refuses startup until the row is reset manually. This already applies to production at schema 55. **Never run `db migrate down` on production.** A separate scoped fix should refuse forward-only versions before writing the journal and stop the ownership test from stepping down across them.

## Delivery — 29 October 2026

- The normal focused hook first ran as `release1` and failed only on `TestPackagedMigrations` (packaged migration count still 55); the test-only correction to 56 was qualified by `release2`, which passed (258 frontend files / 1,389 component cases plus backend security/race/build and repository checks). Commit `5521818` was adopted unchanged and pushed.
- Exact CI `40919197582`, signed image workflow `40921571426` (five images, scans), local signature verification and preflight passed. The first passed preflight expired before approval; it is archived as `preflight-attempt1` and the inspection was refreshed and passed again.
- The owner explicitly approved deploying this exact release with its recovery risk; the verbatim reply is kept in the private authorization receipt. Activation applied migration 56 once under the release lock, verified schema 56, dependencies and readiness, and reported eight healthy services with public listings preserved. Twenty-one live GET/HEAD-only browser cases passed.
- Manifest `/srv/playora/releases/5521818/deployment.env`; receipts `.cache/media202/` and `/srv/playora-qualification/media202/`. Previous signed `29691cb` is retained but must not be restarted against schema 56; recovery is a forward fix.
- Owner follow-up: try uploading and playing a video on Safari/iPhone (no WebKit evidence exists).

## MEDIA203 hotfix — sell dialog field errors (29 October 2026)

Owner report: in the sell-account dialog, a missing required answer or invalid input showed no small red note beside the field and focus did not move to it. Root cause: step-1 Continue validated only the title on the device (drafts save without required answers), so required game questions passed silently.

- Continue now checks every visible required (including `required_when`) intake answer; each missing one shows “This field is required.” under the field (after its help line) in the danger color, text inputs/selects/textareas get a red outline (radios, checkboxes and file inputs excepted — their group note carries the error), and focus moves to the first wrong field below the sticky header. Issues for fields that become hidden or no longer required are dropped as answers change.
- Senior design: round 1 FAIL (M203-01 red ring on every radio/checkbox option; M203-02 stale summary items), round 2 **PASS** (`docs/media202/DESIGN_REVIEW_MEDIA203.md`). No backend, upload-protocol or proxy change, so the engineering PASS conditions are untouched.
- Focused server runs: `hotfix1` and `hotfix2` failed on existing tests and fixtures that pressed Continue without answering required questions (the intended behavior change), a strict-mode locator in the new spec, and component mocks that were not reset between tests (`vi.clearAllMocks` kept queued once-values). All were corrected without weakening assertions; `hotfix3` passed contract, format, types, lint, 8 files / 86 component cases, build, server tests and 185 Chromium browser cases (selling-flow, account-skins, media202-review including 15 MEDIA203 captures).
- Delivered 30 October 2026: commit `50cd50c` (normal focused hook 258 files / 1,391 cases), exact CI `40948636107`, signed images `40950282694`, preflight (schema 56 unchanged, candidate dependencies passed), owner reply “Deploy it” to the explicit decision, activation `deployed_verified` with eight healthy services and public listings preserved, and 15 live read-only cases including the served sell bundle containing the new note. The first activation attempt was refused by local permissions before any authorization file or production change and is retained. Manifest `/srv/playora/releases/50cd50c/deployment.env`.
