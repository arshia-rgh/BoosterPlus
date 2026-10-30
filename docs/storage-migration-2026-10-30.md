# ParsPack European media storage — connection qualification and migration preparation

30 October 2026. Owner purchased **500 GB in Europe, private, versioning disabled** and authorized checking the connection and preparing migration. This supersedes the earlier 200 GB starting allocation. Independent backup storage has **not** been purchased, as confirmed by the owner during preparation.

**Status: connection qualified; source inventory and private candidate configuration prepared. No production media has been copied to ParsPack, and no storage cutover, DNS/CDN activation, application deployment or production data deletion has been performed.** The temporary synthetic probe objects were deleted and their absence verified.

## Evidence and observed scope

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

## Current media inventory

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

## Remaining migration and recovery work

### Owner-authorized cutover preparation

The owner subsequently requested: “Ok lets migrate the existing media to ParsPack and enable the storage now, keep backup paused for later. Then lets do the CDN for faster images and video playback.” The concurrent FAZER206 release completed at signed `4828365`, schema57, before this migration acquired any write authority. Storage activation must retain those current signed images, schema and all non-media settings; the earlier schema56 candidate is superseded and must not be used.

A standalone [bounded transfer tool](../production/media-transfer/README.md) now implements exact source/reference matching, SHA-256 and length verification, conflict detection, readback, per-object receipts and restart behavior without source deletion. Its SDK/dependency versions are pinned independently of the application builds. Server fixture tests cover content conflicts, failed authentication, missing/changing source objects, ambiguous writes, restart, private files, receipts, identity/bounds checks and multiple video chunks. The security scanner's first run used the wrong ambient Go toolchain and also flagged unconfined paths; the corrected version uses directory-confined file access and the pinned toolchain. That failed evidence is preserved.

Provider probes found that ParsPack accepts and overwrites a synthetic object despite `If-None-Match: *`. Both initial failed qualification receipts are retained; this is not claimed as conditional-write support. The tool therefore has a separate fenced migration mode: an initially empty destination, the inherited normal deployment lock, all API/worker writers stopped (including one-off containers), and a fence recheck before every upload. A restart requires the original empty-destination receipt and exact plan. Every existing object must match; no silent conflict overwrite or source deletion is permitted. Synthetic probe data is separate from customer objects.

The refreshed source inventory after FAZER206 still contains 89 objects / 15,286,496 bytes: 21 ready artwork records, five ready media-file records, five deleted historical file rows and no videos. All source checksums passed. The final inventory must be taken again while writers are stopped. Backup remains deferred; the existing local source is retained as migration evidence, not claimed as independent backup.

1. **Configuration refresh before cutover.** The explicit deployment support is implemented. Refresh the inactive candidate against the then-current signed release, settings and destination; preparation is not deployment qualification. Keep the old storage service/data available during the recovery period.
2. **Recovery that includes remote media — deferred by owner.** The current cold backup copies local installation/storage files. After migration it would miss newly uploaded remote objects. Future work must qualify capture/restore with a matching SQL recovery point, remote media and privacy-erasure replay. The existing SQL-covered media capture is useful groundwork but is not qualified end-to-end recovery. The new working-media bucket is not independent backup. Normal recovery requirements remain; any earlier cutover requires a fresh exact owner decision acknowledging the specific release and recovery risk.
3. **Migration executor and qualification.** Implement a bounded, restartable copier driven by the private manifest: read source, verify SHA-256/size, write the same key and content type with checksum, read destination back and verify again. Refuse mismatched existing destination objects; never silently overwrite them or delete source objects. Check destination collision/conditional-write behavior before relying on it. Reject missing, extra, duplicate or changing references. Persist a private progress receipt; never treat an ETag as a universal SHA-256.
4. **Focused server checks and review.** Exercise deployment-mode validation, interrupted/restarted copy, failed authentication, missing or corrupted objects, destination collisions, deletion/versioning behavior and recovery. Qualify application upload/scan/download and a real synthetic multi-chunk video in an isolated environment. Review security/reliability and use the normal signed release/preflight procedure. The present storage probes do not replace these checks or qualify production capacity.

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

Independent backups are currently pending. Earlier release-specific recovery exceptions are consumed and do not authorize this migration. This document requests no activation approval; the implementation, recovery evidence and exact cutover candidate must be ready for review first.

## Subsequent CDN phase

Introduce `media.playoragames.com` only after its DNS/TLS and ParsPack private-origin integration are qualified. Start with explicitly eligible published assets. Validate cache keys, ranges, invalidation on unpublish/delete, origin access, private/draft denial and client-IP trust. Preserve image bytes/quality unless separately authorized. Keep authenticated pages, checkout, private attachments and unscanned uploads outside shared caches. Measure image loading and video startup from the owner's primary visitor countries.

## Preserved qualification failures and limits

- The first server probe correctly received a checksum rejection, but its expected-code list omitted ParsPack's `XAmzContentChecksumMismatch`. The original failed assertion remains in `probe-result.json`; the corrected probe passed in the actual application image in `probe-runtime-result.json`.
- Initial metadata inventory attempts could list source objects but could not start the requested read-only SQL transaction. Diagnostic error 1235 identified TiDB's rejection of `READ ONLY`. The final helper uses fixed SELECT statements within repeatable read and rolls back. No server setting, permission or data was changed. Earlier failure receipts remain alongside `reference-verification-final.json`.
- The first repository secret scan falsely classified prose about failed authentication and corrupted objects as a generic key. The wording was clarified without changing scanner rules; the original redacted finding is preserved in local task evidence.
- Local Python bytecode compilation first encountered the workstation's unwritable cache directory. AST parsing was used for the transfer helpers; no local application suite was run.
- No end-to-end video/scanner migration scenario, migration copy, restore drill, load test, CDN test or live activation has passed in this stage. No existing customer object was written to the destination.

Provider references: [ParsPack S3 connection guidance](https://docs.parspack.com/cloud-storage/how-to-connect-to-the-cloud/), [ParsPack SDK examples](https://parspack.com/blog/hosting/p-c-s). Their examples are compatibility guidance only; TLS verification remained enabled throughout qualification.
