# Scheduled SQL and external-media backups

Owner decisions, 1 November 2026: encrypted independent backups including ParsPack media; test an isolated restore; retain 30 days only after that test passes. The owner then removed the credential-renewal reminder and requested warnings and skipped runs when credentials stop working, selecting **server logs only; no notification messages**. No advance expiry notification or automatic renewal is configured.

## Implemented job and warning behavior

`make -C production backup-scheduled` wraps the existing online PITR and media capture tools. It never starts log shipping, initializes a repository, restarts a service, falls back to a cold outage, or deletes backups. It requires an already configured and healthy encrypted SQL log task. It refreshes the full SQL base daily or after a signed release changes, then captures media from the live configured store and waits for SQL logs to cover the exact media checkpoint.

Before any capture, the job makes bounded HTTPS signed read-only S3 requests to the archive and SQL prefixes. It checks actual access, not the stored expiry date. Invalid/expired keys, changed access permissions, a bad system clock and storage outages have separate sanitized warning codes. If this check fails, capture is skipped. A mid-run failure fails that run. Neither case replaces the last successful backup record. Raw provider errors, URLs, object names and credentials are never logged.

The job returns nonzero on failure and writes `operations/<project>-backup-job.json`. Systemd therefore shows a failed run; the timer retries on its next interval, without a tight retry loop. Warnings also feed the existing private operational monitor. The previous independent recovery qualification remains separate: an uploaded archive is not automatically a tested restore, and this job never forges the release gate's verified cold-backup receipt.

Optional `BACKUP_JOB_ALERT_ENV_FILE` points to a private HTTPS webhook configuration with the same schema as `alerts.env.example`. Firing/resolved events use a separate backup alert history, deduplicate unchanged failures for an hour, and retain failed delivery for retry. Without an explicitly configured receiver there is **no push notification**: inspect the systemd journal/status or the private operational report. An inactive monitoring timer cannot deliver alerts. The Codex expiry reminder has been deleted.

## Activation requirements

1. Use a private independent S3 bucket. The prepared PLAYORA layout is `playora-backup/playora/archive/` for restic and `playora-backup/playora/sql/` for BR. One bucket is sufficient; keep other servers under separate users and buckets.
2. The writer needs list/read/write and multipart permissions, including DeleteObject within these dedicated prefixes so restic can release locks and future retention can remove expired objects. It does not need permanent-version deletion or bucket administration. Keep versioning enabled. Versioning alone is not immutable protection.
3. Generate independently escrowed restic, SQL snapshot and SQL log encryption keys outside the installation. Configure `BACKUP_ENV_FILE` and the PITR fields described in `BACKUP.md` and `PITR.md`. Never keep the only decryption key on the server being protected.
4. Prepare and review the actual production overlay, pinned tool images and resource limits. Existing TiKV must receive the backup key mount and network through a reviewed rollout. Do not silently recreate the running database.
5. Initialize the new empty repository once, start encrypted SQL logging once, and verify access/checkpoints. Take a combined SQL/media archive. Do not call the old local-only cold archive against external ParsPack storage.
6. Supply a separate read-only recovery identity for both SQL and restic, and the exact signed release, to `restore-point-drill`. Download and restore the database at the media checkpoint, import/read back all media, and invalidate restored sessions. Keep all public ports, workers and mail disabled and retain quarantine. This is not a live business cutover or privacy/financial replay acceptance.
7. Only after qualification, install the service/timer templates with paths adapted to the actual host. `/etc/playora/backup-job.env` supplies `DEPLOY_ENV=/absolute/private/deployment.env`. The example `/opt/playora/production` is not assumed to exist. Set `BACKUP_JOB_RELEASE_COMMIT` to the exact active signed release after verifying its runtime file paths. Refresh this binding and configuration after each deployment; the job fails closed on drift instead of archiving obsolete credentials/configuration. Capture holds the deployment lock across SQL/base/media operations. The fifteen-minute timer is a cadence, not proof of a fifteen-minute recovery objective; long/failed runs extend the gap.

## Retention remains gated

The agreed target is a rolling 30-day recovery history. Cleanup is deliberately **disabled** until a real restore has passed and a retention plan is qualified against matching full bases, SQL logs, media snapshots and decryption keys. Never age-delete current restic objects through an S3 lifecycle rule: old repository packs can still be needed by recent backups. SQL log truncation must retain the base/log chain for every retained media checkpoint. Bucket version expiry must be reviewed separately; logical deletion does not immediately free versioned storage.

The coordinated cleanup implementation and separate daily timer are described in [BACKUP_RETENTION.md](BACKUP_RETENTION.md). They require an actual restore qualification and explicit apply configuration; the default is a plan. The backup job records `retention_days=30` and `cleanup_enabled` from the operator's `BACKUP_RETENTION_ENABLED` setting, which must be set only when the qualified timer is installed. These fields do not replace a successful cleanup receipt. No backup repository, PITR overlay, service/timer or cleanup has been activated by writing these files.

## Operations

`journalctl -u playora-backup.service` and `systemctl status playora-backup.service` show sanitized failures after activation. `backup_credentials_invalid` requires replacing the private key, not changing timestamps. `backup_access_denied` may mean the bucket policy changed rather than an expired key. `backup_clock_invalid` requires checking time synchronization. `backup_storage_unavailable` requires checking provider/network availability. Do not delete the repository, unlock an active writer or mark a skipped run successful to clear an alert. A renewed valid key is checked on the next run.

Primary references: [restic repository access and recovery passwords](https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html), [restic retention and pruning](https://restic.readthedocs.io/en/stable/060_forget.html), [TiDB log backup and PITR](https://docs.pingcap.com/tidb/stable/br-pitr-guide/).
