# BACKUP215: encrypted independent backups

## Current verified boundary

On 1 November 2026, encrypted continuous SQL logging was activated and the first combined SQL/media archive completed at 11:31:52 UTC. It contains all **110 media references** captured from the live database checkpoint, runtime configuration, mail files and certificates. The restic archive processed 3,434 files / 92,611,139 bytes, adding 70,887,390 packed bytes. The full SQL base and subsequent encrypted logs are separate objects in the SQL prefix. The combined capture took about 993 seconds, including storage connection retries.

The independent read-only account subsequently passed a real restic `check --read-data` of the encrypted repository. The restore then began downloading that archive into a new quarantined target. **Actual SQL restoration, media import/readback, session invalidation, automatic timers and retention are not yet qualified or enabled.** Do not equate archive integrity with a completed application restore. The running restore must be inspected before any retry.

The application remains signed `344f34a099cfe74af826a61e543df648607291f1`, schema58. No application release, migration, financial transaction, supplier test or external message was performed. The backup rollout recreated only TiKV with its existing image, command, resource limits and configuration, adding the private log-encryption key mount and backup network. Its dependent worker restarted automatically and recovered; application health and dependency readiness passed.

## Owner decisions and access

- Independent Arvan bucket `playora-backup`, Western Europe, versioning enabled. SQL uses `playora/sql`; restic uses `playora/archive`. ParsPack media storage remains unchanged.
- Thirty-day rolling history, with cleanup only after the real restore succeeds. Retention preserves every required SQL base/log chain and does not permanently delete object versions.
- Invalid credentials skip capture and warn in **server logs only**, retaining the last successful point. No email/webhook receiver or renewal reminder; the requested Codex reminder was deleted.
- Separate writer and read-only restore identities were verified. Reader writes/deletes were refused; writer maintenance deletion passed. No shared other-server identity is used.
- The exact 61 findings in the backup review were accepted for their reviewed images. The separately accepted 72 findings in the restore review apply **only to the isolated restore**, not the general production acceptance policy. Neither set is fixed or broadened.
- Three separate recovery keys are held outside the installation and independently copied on the workstation in the private `.cache/backup-setup-2026-11-01/recovery-keys/` directory. Matching independent copies opened the repository; a wrong password was rejected. Preserve these keys and keep an additional owner-controlled secure copy; never put them in Git or chat.

## Configuration and evidence

Verified tool commits are `594f602`, `84ab1ef` and `153d317`. Each passed its unchanged normal tracked hook on the server and was pushed. Final deployment-tool fixtures passed **121 cases**. These fixtures are distinct from the actual backup and archive-integrity results. No full gate or local application tests ran.

The prepared scheduler uses `/srv/playora-recovery/backup-20261101/config/deployment.env` and the exact `153d317` toolbox at `/srv/playora-recovery/backup-20261101/tooling3/production`. The active release manifest remains `/srv/playora/releases/344f34a/deployment.env`. Its backup fields, the stable `deploy/pitr.py` and `compose.pitr.yaml`, the media pointer and next-release baseline now preserve the activated overlay. Full composed-model validation passed; every gateway file remained unchanged. The first attempt to launch an extra gateway validator collided with the live gateway's fixed address; only that unused probe was removed. No live gateway was stopped.

Private receipts are under `/srv/playora-qualification/backup-setup-2026-11-01/` and the matching local `.cache/` directory. Relevant stages: `delivery10`, `runtime-prepare3`, `repository-init1`, `activate3`, `capture3`, `persist-runtime2`, and the ongoing `restore1`. The exact archive ID is recorded in the private media-backup/job receipts. Preserve original failed preparation/probe attempts: capture1/2 stopped because the private progress recorder used exclusive creation for a repeated filename; the corrected helper completed capture3. A guarded cleanup attempt refused to stop that successful capture. A later guarded integrity-reader stop found the original reader had already completed and did not stop the following restore.

Arvan access intermittently timed out from `195.248.241.192` to `185.143.233.121` and `185.143.234.121` on TCP443, while the same endpoint worked from the workstation. Outbound firewall policy allowed it and connection capacity was normal. Access recovered, permitting the first capture and later the integrity check, but failed again between phases. A support message was prepared for the owner; no message was sent. An IP block/rate limit or routing issue is a hypothesis, not a confirmed cause.

## Remaining activation sequence

1. Inspect `restore1`, its actual processes and target before taking further action; do not run competing restores or bypass the operations lock. Keep provider-connectivity failures distinct from corruption or permission failures.
2. Complete the read-only isolated restore using independently copied keys and the exact signed release bundle. Require real SQL/schema verification, complete media import/readback and restored-session invalidation. Keep public ports, workers and mail absent, then stop the isolated containers and retain quarantine.
3. Install the reviewed systemd units with their actual toolbox/configuration paths and a writable private diagnostic cache. Prove a real backup service run, yielding a second complete recovery point.
4. Bind retention qualification to the real successful restore report and repository hash. Review the plan and native log truncation dry run; qualify the provider's batch-delete API with only a newly created disposable marker. Run the first coordinated cleanup, then enable the fifteen-minute capture and daily retention timers. Versioning may retain logically deleted versions; no permanent-version lifecycle policy is authorized.
5. Record the actual results and schedule in this document, the active baseline and AGENTS.md. Never fabricate the existing cold-backup release gate's verified receipt. SQL/media recovery does not itself qualify application rollback, finance/job replay, mail replay, a complete server rebuild or an RPO/RTO promise.

Every later release must preserve the overlay and private backup fields and refresh `BACKUP_JOB_RELEASE_COMMIT` plus actual runtime file paths for the new signed release. The scheduler fails closed on drift. Never use the local-only cold archive to claim coverage of external ParsPack media. See [scheduler behavior](../production/SCHEDULED_BACKUP.md), [coordinated retention](../production/BACKUP_RETENTION.md), [backup image review](../production/security/BACKUP_REVIEW_2026-11-01.md), and [isolated restore image review](../production/security/RESTORE_REVIEW_2026-11-01.md).
