# Isolated restore image review — 1 November 2026

Status: **owner accepted exactly these 72 findings for the isolated restore only; runtime qualification remains pending**. The owner replied “Accept only these exact 72 findings for the isolated restore” on 1 November 2026. This review is separate from the owner's acceptance of exactly 61 findings for restic, BR and TiKV. The 72 fingerprints are deliberately not added to the general production-image acceptance policy. A restore-only assessment may combine this explicit inventory with the existing policy solely for the isolated drill described here. Findings remain present, not fixed.

The complete isolated restore also needs the pinned official PD, TiDB and SeaweedFS images. Fresh successful Trivy 0.74.0 scans found **72 additional package findings (69 HIGH, 3 CRITICAL), representing 21 distinct advisories**, outside their earlier accepted fingerprints. Exact image digests, package locations/versions/fixes and raw report hashes are in [the review manifest](RESTORE_REVIEW_2026-11-01.json). The filter is fixable HIGH/CRITICAL; it does not assess all lower-severity or unfixed findings. Reports are preserved in `/srv/playora-qualification/backup-setup-2026-11-01/restore-image-check/`.

| Restore component | Reported findings | Additional findings |
| --- | ---: | ---: |
| PD 8.5.8 | 130 | 36 |
| TiDB 8.5.8 | 97 | 31 |
| SeaweedFS 4.48 | 9 | 5 |

The proposed scope is a temporary isolated recovery cluster: no public ports, customer API server, gateway, worker or mail daemon, and no primary installation data mounts. PD, TiDB and SeaweedFS have only internal networks; only BR and TiKV can reach the backup store. Media is imported into this temporary local store and read back for verification. All restored data stays private and quarantined. These measures reduce exposure but do not fix the image vulnerabilities. Live database images and media hosting are not upgraded by this proposal.

Material findings include certificate-trust vulnerabilities in PD/TiDB, which are not dismissed merely because the drill uses a private cluster CA, and a native Brotli decompression memory-corruption finding in SeaweedFS's base packages. Exploitation depends on the actual vulnerable code receiving crafted inputs; package presence does not establish that every path is reachable. No complete reachability proof is claimed. Other fingerprints include Go/text/JWK parsing, compression and operating-system packages. See the [Red Hat certificate advisory](https://access.redhat.com/security/cve/cve-2026-114406) and [AWS Brotli security bulletin](https://aws.amazon.com/security/security-bulletins/2026-155-aws/).

AGENTS.md requires: “New unaccepted findings, scan execution failures, application security failures and runtime/restore failures still block qualification.” A decision to proceed must explicitly cover only the 72 additional fingerprints and three immutable images in this review. Keeping the drill on hold is also supported. No broader acceptance, custom vendor rebuild, scanner bypass, production migration, live purchase or external message is requested. A scoped acceptance still requires a successful actual restore before retention can be enabled.

This was discovered while extending the initial backup-tool review to the full isolated-restore dependency set. It should have been included in that initial decision packet; the later finding is preserved rather than silently folded into the owner's first acceptance.
