# ParsPack European media storage — verified migration

30 October 2026. Owner purchased **500 GB in Europe, private, versioning disabled** and authorized checking the connection and preparing migration. This supersedes the earlier 200 GB starting allocation. Independent backup storage has **not** been purchased, as confirmed by the owner during preparation.

**Status: STORAGE208 is live. All 89 media objects (15,286,496 bytes) were copied to private ParsPack storage and verified. API and worker use the same external storage configuration; the original local media is retained. Backup remains deferred. The owner subsequently chose Cloudflare Free instead of ParsPack CDN/custom nameservers; see [the CDN handoff](cdn/README.md). Public delegation remains on Cloudflare and no CDN proxy is active. ParsPack CDN was cancelled by the owner. MEDIA211 re-verified coverage on 30 October (93 referenced objects / 30,290,702 bytes, all present and checksum-matched; see [media delivery](media-delivery-2026-10-30.md)).**

## STORAGE208 delivery — 30 October 2026

The owner explicitly requested migration and activation now, with backup paused. This operation retained the already signed and deployed `48283655ba9b2edf91726de64b9f7f45c4af6a9a` application images and schema57. No database migration, image replacement, business-setting change, source deletion or backup activation occurred. The exact request, candidate/preflight hashes and one-operation backup deferral are recorded privately; previous release exceptions were not reused, and this is not an ongoing recovery waiver.

**Migration manifest at cutover: `/srv/playora/releases/4828365-storage208-2/deployment.env`.** FEATURED207 subsequently preserved these external-media settings in `/srv/playora/releases/445ecff/deployment.env`; consult the current operations media pointer before any future activation, because concurrent releases may supersede it. Its new private backend file preserves every non-media setting. The earlier `/srv/playora/releases/4828365/deployment.env` and all schema56 candidates are historical configuration, not the current storage authority. Never point writers back to those files without reconciling destination changes and deletions. The standard operation directory also contains `boosterplus-production-media.json` identifying the active manifest.

Migration tool commit `359033229918a69ef2289d99ab136e15fd63f5eb` passed the normal server focused hook and was pushed and verified on `origin/main`: backend static/security/race/build checks, 259 frontend component files / 1,401 cases, builds, 97 deployment cases, configuration checks, and the new independent transfer module's dependency/security/race/build checks. No full gate, load test or local application suite ran. Current signed application provenance and scanner/gateway qualification were reused by exact image/hash; no new application image was needed for this configuration-only cutover.

The signed preflight verified unchanged schema57 with an empty migration plan, isolated networkless configuration validation, current and candidate scanning/storage dependencies, candidate readiness, exact image identities and existing public image bytes. Under the normal deployment lock, all API/worker writers stopped before a fresh database/reference snapshot and copy. Every object matched its database/source SHA-256, size and content type; exact source and destination listings and all destination bytes were verified again before writers restarted. There were no partial uploads to resolve. All 89 objects / 15,286,496 bytes matched, including 84 artwork variants and five private media files. Deleted historical rows were preserved without restoring deleted files.

All eight application/mail services are healthy. Actual API and worker settings match the new candidate, with non-media settings preserved. Normal HTTPS/portal smoke passed, followed by 18 read-only cases covering exact public image bytes, HEAD/304 behavior, private-media authentication, missing public-video denial and anonymous direct-storage refusal. Installed deployment tooling also validates the active external-storage model. There was no existing published video for a real playback check; three synthetic 4 MiB chunks and ranged reads passed provider qualification, while existing MEDIA202 application/scanner coverage remains retained. This does not claim a new complete provider-specific video workflow test or a speed improvement from CDN.

Receipts are private under `/srv/playora-qualification/storage207/` and the active release directory, with a non-secret evidence archive in `.cache/storage207/`. `preflight.json` binds the before-cutover tools; `runtime-hashes-after.json` records the exact installed `baba155` storage-mode support for subsequent deployments. Use the final state and verification receipts alongside the retained signed application bundle. Independent recovery remains unqualified; new remote writes make a simple return to the old store unsafe.

## Initial connection evidence and observed scope

The exact running API image was observed from Docker rather than inferred from the workstation checkout. Its Compose working directory is retained under `99f60bd`; that directory alone does not identify the active release. A subsequent exact image and runtime-settings comparison identified `/srv/playora/releases/7203335/deployment.env` as the matching live manifest. Other development/release work is concurrent. The private plan binds the observed image, container, runtime-environment hash, source manifests and destination identity. These observations must be refreshed before any activation.

The supplied bare endpoint was normalized to HTTPS in a separate private candidate file. The blank signing region was qualified using `us-east-1`; this is an S3 signing identifier, **not a statement that the purchased storage is physically in the United States**. The bucket-location API returned an empty location value. Europe and 500 GB are owner purchase details, not independently established by that API.

Using the repository-pinned AWS Go SDK (`service/s3` 1.113.0), first from the server and then in a bounded, temporary container using the exact running application image, public outbound network and existing CA-file arrangement:

- Verified HTTPS and authenticated bucket access succeeded without TLS bypasses or redirects.
- Destination listing was empty before the synthetic checks; versioning was confirmed disabled.
- SHA-256 uploads and exact-byte readback succeeded at 512 bytes and 4 MiB, matching the application's maximum stored chunk size.
- Authenticated partial reads returned the expected bytes and Content-Range.
- Anonymous reads of known existing probe objects returned HTTP 403. A separate anonymous bucket-listing check also returned HTTP 403.
- An intentionally incorrect SHA-256 was rejected with HTTP 400 `XAmzContentChecksumMismatch`.
- Exact temporary-key deletion succeeded; subsequent authenticated HEAD requests returned 404. No bucket settings or policies were changed.

The final 4 MiB runtime sample took 216 ms to upload and 62 ms to read back. These are individual server-to-storage observations, **not user playback measurements, load-test results or a latency SLO**. The probes transferred only synthetic content; they did not exercise customer uploads, scanning, application writes, payments, mail or suppliers.

## Initial media inventory (also matched at cutover)

Read-only S3 listing used the existing source backup identity, whose permissions were verified as `Read:playora` and `List:playora`. Fixed SELECT queries read media metadata in a repeatable-read transaction that was rolled back. Every referenced object's bytes were read and checked against the database SHA-256 and size; bytes were not saved to the workstation or uploaded to the destination.

| Source namespace | Objects | Bytes |
| --- | ---: | ---: |
| `media/artwork/` | 84 | 9,112,677 |
| `media/clean/` | 5 | 6,173,819 |
| **Total** | **89** | **15,286,496** |

The largest object was 1,931,138 bytes. SQL contained 21 ready artwork records and five ready media-file records; five deleted media-file records remained as database history. There were no video records at this observation. The 89 listed object keys exactly matched the database reference set, and all 89 checksums matched. Preserve deleted-record history; it is not permission to restore deleted content.

The listing manifest SHA-256 is `a737ea15aa0ccb750aa4ff18e0db2867cbc26dbba356bae0092c89834c11517a`. The database-reference/checksum manifest SHA-256 is `1595d6c904870004048b9c17129de72097ec3ed3abb122babb223061d0d0eb82`, at TiDB snapshot `470109228053299203`. The manifests contain private object identifiers and remain in the private server evidence directory.

This is a preparation inventory, not a frozen cutover snapshot. New uploads, publication changes and cleanup can change the source. Refresh and reconcile it under a controlled write pause at migration time. The 500 GB allocation is ample for this observed inventory; video growth, quarantine, variants and future traffic still require monitoring.

## Prepared private material

- Original local owner input: `production/secrets/parspack-media.env`.
- Normalized, qualified local overlay: `production/secrets/parspack-media.qualified.env` (mode 0600, Git-ignored).
- Server evidence: `/srv/playora-qualification/storage207/` (private directory).
- Server destination credentials: `private/destination.json` and `private/media-qualified.env`, beneath that evidence directory, mode 0600.
- Server source manifests: `private/source-inventory-manifest.json` and `private/source-references.json`.
- Server copy-plan manifest: `private/migration-plan.json`. It lists each source key, expected SHA-256, size and content type and binds source/destination identities. It explicitly records `prepared_not_executed`, no automatic activation/deletion, and the need for a fresh frozen inventory.

The overlay contains only the five media connection settings. **It is not a complete backend environment file and must never replace the whole active configuration.** Merge these five settings into a fresh protected candidate at implementation time, preserving every unrelated setting. The temporary duplicate of source database/backup credentials was removed after preparation; existing production credentials were left untouched.

## First migration: private storage, unchanged access model

Move the existing S3 `media/` namespace to the new private bucket with the same keys and exact bytes. Preserve artwork variants, private files, checksums, content types, scan state, database references and existing URLs. Keep customer/staff downloads and public publication checks in the application. Keep upload quarantine private and retain fail-closed scanning.

The first move does not require publishing the bucket, direct browser uploads, media URL rewrites, recompression or a database schema change. Bundled artwork/fonts in release images remain reproducible release assets; they are a separate CDN candidate. CDN delivery, fast-start video renditions and adaptive streaming are not supplied merely by switching storage.

## External storage support and owner backup deferral

On 30 October the owner requested: “Ok implement the external storage support now for media leave the backup paused for now, we will do it later”. Backup implementation is deferred; it is not a prerequisite for writing and checking this configuration support. This instruction does not activate a production migration.

The deployment tooling now supports explicit `MEDIA_STORAGE_MODE=external-s3` with the existing self-hosted SQL/mail topology. It pins the endpoint, signing region and bucket to the deployment manifest, validates private connection inputs and checks identical resolved API/worker settings. The default still requires the local provisioned store. Local storage/data remain preserved; there is no automatic fallback or mixed-writer mode. Existing application S3 handling covers artwork, private attachments and video chunks, so no backend, database schema or browser URL change is necessary for this support.

`make -C production media-config` prepares an exclusive mode-0700 directory with mode-0600 candidate files, preserving every non-media setting. It checks concurrent source changes and publishes READY last. It never starts services or copies media. The existing local-filesystem backup and its verification command refuse external-media mode because they do not cover remote objects. No new backup workflow or schedule is enabled. See [operator instructions](../production/MEDIA_STORAGE.md).

Focused server qualification passed 97 deployment cases, including 14 external-media cases, the existing webmail template checks, Python compilation and actual Compose render/mutation checks. Coverage includes default compatibility, explicit mode/identity, TLS/input validation, settings isolation, split writers, missing egress, private/exclusive candidate creation, source drift and early refusal of incomplete backup coverage. The first preparation run stopped on a missing test-only `jsdom` dependency in the isolated snapshot; the second used the existing lockfile-matched server dependencies. Both logs are retained.

A private inactive candidate was prepared at `/srv/playora-qualification/storage207/implementation1/candidate/`. The live API and worker image/settings matched the source `7203335` manifest before and after preparation. The candidate passed resolved media identity, deployment isolation and capacity checks; non-media settings and both live containers were unchanged. Receipt: `implementation1/candidate-check.json`. These checks neither start services nor qualify end-to-end migration. Normal commit-hook evidence is retained separately under `storage207/release1/`; no signed activation is included in this stage.

## Migration preparation and remaining recovery work

### Owner-authorized cutover preparation

The owner subsequently requested: “Ok lets migrate the existing media to ParsPack and enable the storage now, keep backup paused for later. Then lets do the CDN for faster images and video playback.” The concurrent FAZER206 release completed at signed `4828365`, schema57, before this migration acquired any write authority. Storage activation must retain those current signed images, schema and all non-media settings; the earlier schema56 candidate is superseded and must not be used.

A standalone [bounded transfer tool](../production/media-transfer/README.md) now implements exact source/reference matching, SHA-256 and length verification, conflict detection, readback, per-object receipts and restart behavior without source deletion. Its SDK/dependency versions are pinned independently of the application builds. Server fixture tests cover content conflicts, failed authentication, missing/changing source objects, ambiguous writes, restart, private files, receipts, identity/bounds checks and multiple video chunks. The security scanner's first run used the wrong ambient Go toolchain and also flagged unconfined paths; the corrected version uses directory-confined file access and the pinned toolchain. That failed evidence is preserved.

Provider probes found that ParsPack accepts and overwrites a synthetic object despite `If-None-Match: *`. Both initial failed qualification receipts are retained; this is not claimed as conditional-write support. The tool therefore has a separate fenced migration mode: an initially empty destination, the inherited normal deployment lock, all API/worker writers stopped (including one-off containers), and a fence recheck before every upload. A restart requires the original empty-destination receipt and exact plan. Every existing object must match; no silent conflict overwrite or source deletion is permitted. Synthetic probe data is separate from customer objects.

The refreshed source inventory after FAZER206 still contains 89 objects / 15,286,496 bytes: 21 ready artwork records, five ready media-file records, five deleted historical file rows and no videos. All source checksums passed. The final inventory must be taken again while writers are stopped. Backup remains deferred; the existing local source is retained as migration evidence, not claimed as independent backup.

1. **Configuration refresh — completed.** The activated candidate was refreshed against signed `4828365`/schema57, verified under the deployment lock and checked against actual running settings. The old storage service/data remain retained.
2. **Recovery that includes remote media — deferred by owner.** The current cold backup copies local installation/storage files. After migration it would miss newly uploaded remote objects. Future work must qualify capture/restore with a matching SQL recovery point, remote media and privacy-erasure replay. The existing SQL-covered media capture is useful groundwork but is not qualified end-to-end recovery. The new working-media bucket is not independent backup. Normal recovery requirements remain; any earlier cutover requires a fresh exact owner decision acknowledging the specific release and recovery risk.
3. **Migration executor — completed.** The bounded copier, collision/restart/fence checks and private receipts are implemented and qualified. The live frozen inventory was copied and fully verified without source deletion. ETags were not used as content hashes.
4. **Remaining qualification limits.** Independent restore, capacity/load, CDN and a new complete provider-specific browser upload/scanner/video scenario remain unqualified. Existing application coverage, actual-runtime scanner/storage probes, multi-chunk provider checks and the delivered read-only cases have distinct scopes; none is presented as a full end-to-end or launch pass.

## Controlled cutover procedure

1. Resolve the fresh active release/configuration and acquire the existing deployment lock. Verify provider access, free space, private bucket policy, disabled versioning, quota and the exact approved recovery point. Confirm no other release or cleanup operation is running.
2. Use a reviewed maintenance/write-pause procedure to fence **all** media writers, including API uploads, worker scan/promotion, cleanup and administrative uploads. Drain or preserve in-progress upload state; do not discard partial videos. Existing recovery capture intentionally omits unfinished video uploads, so it cannot by itself serve as a complete migration inventory.
3. Refresh the entire source namespace and database reference inventory while writes are paused. Include all retained valid quarantine/upload state, artwork and video chunks; classify unexplained objects instead of copying or deleting them blindly. Bind this new snapshot to the plan; do not reuse today's manifest as authority for later writes.
4. Copy only the approved set, then verify every destination object against source/database hashes and lengths. Check that source and reference sets stayed unchanged. Any mismatch stops the cutover while the old service remains authoritative.
5. Start API and worker with the **same** reviewed destination configuration using the signed release process. Verify their actual effective settings, readiness, object access, scanning and public/private behavior before reopening writes. Do not allow mixed old/new writers or automatic fallback between stores.
6. Observe uploads, scan backlog, storage errors, deletion, image reads and video startup/seeking. Preserve the old storage and migration evidence. Schedule no automatic deletion of old data.

At this small observed inventory, a controlled short write pause is preferable to introducing a live dual-write mechanism. Measure the actual copy/check duration before promising an outage window.

## Recovery and rollback boundary

Before any new destination writes are admitted, the unchanged source can support a configuration rollback using a compatible signed application release. Once new uploads, changes or deletions occur on ParsPack, simply pointing back to the old store can lose files or resurrect deleted media. Re-pause writers and reconcile new objects **and deletions** against the current database and retained evidence before any reverse move. Missing/uncertain evidence requires a forward fix or qualified restore, not guessed fallback. Never run production database down migrations.

Independent backups remain pending. The owner's current explicit migration-and-backup-deferral request was bound to this exact configuration-only operation after preparation; earlier release-specific exceptions were not reused. Future releases or recovery operations require their own applicable decision and evidence.

## Subsequent CDN phase

The latest owner decision is Cloudflare Free for the website, keeping ParsPack private storage and deferring paid features. Introduce `media.playoragames.com` only after its DNS/TLS, restricted routing and private-storage integration are qualified. A separate direct video path is required before proxy activation under the free website plan; cache bypass does not remove video from the proxy. Validate ranges, public/private boundaries, current publication and client-IP trust. Preserve image bytes/quality unless separately authorized. Keep authenticated pages, checkout, private attachments and unscanned uploads outside shared caches. Measure image loading and video startup from the owner's primary visitor countries.

Earlier ParsPack Professional preparation copied the 11 source records and added inactive custom-nameserver/media A records. Custom-nameserver activation returned HTTP 400 and was never verified. This direction is superseded: no Server.ir glue or delegation change is needed, and no ParsPack cancellation was requested/performed. Cloudflare Free preparation now has Full (strict), HTTPS redirects, minimum TLS 1.2, origin-respecting browser cache lifetimes and a defensive application/media cache bypass. No CDN proxy, public bucket policy, backup schedule or paid subscription was enabled. See [the CDN setup receipt](cdn/README.md) for saved settings and activation prerequisites.

Public artwork uses `private, no-cache`; public video requires revalidation, and private routes remain authenticated. Qualify publication/removal behavior before making public images cacheable, and conditional revalidation/ranges on the separate video path. Do not override private headers with cache-everything, serve stale withdrawn media or expose the entire bucket. The prepared Cloudflare rule retains normal eligibility only for fingerprinted build assets. Provider features alone do not prove application safety or faster video.

## Preserved qualification failures and limits

- The first server probe correctly received a checksum rejection, but its expected-code list omitted ParsPack's `XAmzContentChecksumMismatch`. The original failed assertion remains in `probe-result.json`; the corrected probe passed in the actual application image in `probe-runtime-result.json`.
- Initial metadata inventory attempts could list source objects but could not start the requested read-only SQL transaction. Diagnostic error 1235 identified TiDB's rejection of `READ ONLY`. The final helper uses fixed SELECT statements within repeatable read and rolls back. No server setting, permission or data was changed. Earlier failure receipts remain alongside `reference-verification-final.json`.
- The first repository secret scan falsely classified prose about failed authentication and corrupted objects as a generic key. The wording was clarified without changing scanner rules; the original redacted finding is preserved in local task evidence.
- Local Python bytecode compilation first encountered the workstation's unwritable cache directory. AST parsing was used for the transfer helpers; no local application suite was run.
- The first cutover preflight stopped before any service change because an unchanged capacity validator resolved configuration paths relative to the isolated tool snapshot. The corrected helper loads the unchanged installed dependencies with the qualified new manager. Both attempts and the inactive first candidate are retained; the second signed preflight and activation passed.
- Automatic approval review initially rejected the main-branch push for missing authorization. The tracked owner instruction explicitly authorizing verified stages on `origin/main` was checked and supplied; the same reviewed operation was then allowed. No push workaround or hook bypass was used.
- Initial preparation did not copy customer content. STORAGE208 subsequently copied and verified the exact authorized 89-object inventory and activated external storage. A complete new provider-specific video/scanner workflow, restore drill, load test and CDN test remain unclaimed.

Provider references: [ParsPack S3 connection guidance](https://docs.parspack.com/cloud-storage/how-to-connect-to-the-cloud/), [ParsPack SDK examples](https://parspack.com/blog/hosting/p-c-s). Their examples are compatibility guidance only; TLS verification remained enabled throughout qualification.
