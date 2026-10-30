# Bounded private media transfer

Standalone operator tool, separate from backend/frontend builds. Go and AWS SDK versions match the repository pins. Run `make -C production media-transfer-check` on the qualification server. Tests use in-memory fixtures only; they do not contact any storage service.

The CLI supports `probe`, `plan`, `copy` and `verify`. It never changes application settings or deletes source objects. All inputs and receipts must remain private. Limits are 100,000 objects, 4 MiB per object and 256 MiB total for the currently small migration; exceeding a limit requires review, not silently dropping objects.

The configuration JSON has `Source` and `Destination` objects containing the five `MEDIA_S3_*` settings. Source uses a read/list-only identity, the exact private gateway, `ca_file` and `object_ip`. Destination uses the qualified private external bucket. Do not store credentials in tracked files or command arguments.

```sh
# Paths below are examples, not production defaults.
media-transfer probe /private/copier.json /private/new-probe-receipt.json
media-transfer plan /private/copier.json /private/verified-references.json /private/new-plan.json
media-transfer copy /private/copier.json /private/new-plan.json /private/new-copy-receipts
media-transfer verify /private/copier.json /private/new-plan.json /private/new-verification-receipts
```

`probe` creates exactly three random temporary 4 MiB objects, determines whether conditional creation is enforced, checks readback, ranged reads, anonymous denial and disabled versioning, then deletes those exact synthetic objects and confirms absence. No customer object is selected for deletion. Conditional behavior is reported explicitly: ParsPack was observed to ignore `If-None-Match`, so its migration must use the fenced mode below. Other failed checks stop qualification.

`plan` requires a fresh database-reference manifest from the fixed SELECT/checksum inventory helper. The source listing must exactly match the references, including every byte length, SHA-256 and content type. Unexplained, missing or partial objects block this first migration; resolve their lifecycle deliberately, never drop them to make the inventory pass. The plan binds both storage identities and the reference-file hash.

`copy` checks source and existing destination objects before writing. It permits only conditional creation (`If-None-Match: *`); existing matches are verified and reused, and collisions fail. An uncertain write stops the run. A retry with the same plan and a new receipt directory re-reads the object before deciding whether any write is necessary. Each verified object gets an exclusive receipt; completion requires fresh exact source and destination listings and full readback checksums. `verify` performs the same checks without creating objects. ETags are never treated as content hashes.

Use `copy` only with a provider proven to enforce conditional creation. For this ParsPack bucket, `copy-fenced` requires an empty destination, the actual inherited production deployment-lock descriptor in `MEDIA_TRANSFER_LOCK_FD`, both named API/worker containers stopped, and no running one-off API/worker container. It checks that fence again before every PUT. It writes an exclusive `begin.json` binding the initially empty destination to the plan. If interrupted, `resume-fenced` additionally requires that original begin receipt as its last argument, and the exact same plan; all existing objects must match. This is an exclusive operator migration, not a claim that ParsPack supplies atomic conditional writes. No application may be admitted to the destination until final verification completes.

The operator must hold the normal deployment lock and stop all API/worker media writers before generating the final reference snapshot and switching configuration. A copy performed before that fence is preparation only. Recheck source/configuration/image identities immediately before activation. Keep the original storage intact. Resume only the same signed application/schema; no down migration is allowed. After new destination writes are admitted, returning to the source requires reconciling both files and deletions.

Backup implementation is deferred by the owner. Copy receipts and retained source files are migration safeguards, not an independent backup or a qualified restore. See [the migration record](../../docs/storage-migration-2026-10-30.md) and [external configuration](../MEDIA_STORAGE.md).
