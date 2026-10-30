# External private media storage

The application already reads and writes artwork, private attachments and video chunks through S3. This deployment option selects external S3 while retaining self-hosted SQL, mail, scanner and the existing access checks. It does not make the bucket public, copy data, enable CDN delivery or start services.

| Manifest setting | Behavior |
| --- | --- |
| `MEDIA_STORAGE_MODE=self-hosted` (also the omitted default) | Require the provisioned private object gateway and `playora` bucket. |
| `MEDIA_STORAGE_MODE=external-s3` | Require a validated external HTTPS endpoint and an exact identity match with the backend file. |

This selector belongs to `DATA_TOPOLOGY=self-hosted-single`. Legacy fully external and disposable staging deployments retain their existing path without these new selector fields. Do not change the SQL topology to enable external media.

External mode requires `MEDIA_EXTERNAL_ENDPOINT`, `MEDIA_EXTERNAL_REGION` and `MEDIA_EXTERNAL_BUCKET` in the deployment manifest. The private backend file contains the corresponding `MEDIA_S3_ENDPOINT`, `MEDIA_S3_REGION`, `MEDIA_S3_BUCKET`, `MEDIA_S3_ACCESS_KEY` and `MEDIA_S3_SECRET_KEY`. Use the canonical HTTPS provider hostname without a port, trailing slash, path, query or embedded credentials. The signing region is explicit; it is not proof of physical storage location.

Validation checks the resolved Compose model: API and worker must receive identical reviewed connection settings and retain outbound connectivity. Media settings must not reach frontend or migration containers. Existing private SQL, scanner access, TLS verification, checksum handling, publication checks, authentication and video range serving remain unchanged. There is no automatic fallback between stores.

## Prepare a candidate

Put only the five media connection fields in an operator-owned, mode-0600 overlay. Never replace the entire backend runtime file with this overlay. Select a new directory beneath an existing private operator-owned directory, outside the live installation. Do not print either environment file or resolved Compose output.

```sh
DEPLOY_ENV=/absolute/path/to/current/deployment.env \
MEDIA_CONNECTION_FILE=/absolute/private/path/media-qualified.env \
MEDIA_CANDIDATE_DIRECTORY=/absolute/private/path/new-media-candidate \
make -C production media-config
```

The command merges only the five media settings, preserves every unrelated runtime value, validates the candidate and checks the source files for concurrent changes. It writes a private `backend.env`, `deployment.env`, hash-bound `preparation.json` and a `READY` marker last. It refuses existing output directories and insecure inputs. A failed partial candidate has no READY marker and must remain inactive. READY means configuration preparation only; it is not migration, release or recovery qualification.

The candidate still references the original frontend and migration files. Treat it as a reviewable snapshot, then refresh it against the current release before cutover. Use the normal signed release and preflight process; do not start mixed source/destination writers. The old local storage remains available and its data is preserved.

## Backup deferral and cutover

The owner deferred independent backup implementation on 30 October 2026. No backup destination, schedule or restore workflow is enabled by this change. The local-filesystem backup and its verification command fail closed in external-media mode because they cannot cover new remote objects. This prevents an incomplete archive being presented as full recovery coverage; existing local-storage backup behavior is unchanged.

Copying existing media and switching production remain separate operations. A fresh fenced inventory, verified copy, application upload/scanner/video checks, signed release/preflight and an exact owner recovery decision remain required. After writes resume in the destination, switching back to the old store alone is unsafe: reconcile new files and deletions first. Never run production down migrations.

See [the storage migration record](../docs/storage-migration-2026-10-30.md) for the connection evidence, owner decisions, migration sequence and remaining qualification.
