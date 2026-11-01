# Backup tool security review — 1 November 2026

Status: **owner accepted exactly these 61 additional findings; runtime qualification remains pending**. The owner replied “Accept only these exact 61 findings” on 1 November 2026. Only the listed fingerprints were added to the existing acceptance for the three exact images. Findings remain present, not fixed. The original failed scan attempt (scanner absent), successful scans with then-unaccepted findings, comparison scans and original review manifest are retained privately.

The reviewed proposed operation uses official pinned restic and BR tools for encrypted off-host backup and an isolated restore. It would also give the existing TiKV service an outbound backup network and a read-only recovery-key mount. TiKV is already running; this review has not restarted it or changed its image or network.

The fresh fixable-HIGH/CRITICAL scans report **61 additional affected-package findings (2 CRITICAL, 59 HIGH), representing 19 distinct advisories**, outside the existing owner acceptance. These are package findings, not proof that every vulnerable function is used. The exact images, package versions, fixes, severity, target/path and raw report hashes are in [the review manifest](BACKUP_REVIEW_2026-11-01.json). The review manifest is evidence, not an allowlist consumed by the scanner. This filter does not assess all lower-severity or currently unfixed findings.

| Tool | Reported fixable HIGH/CRITICAL package findings | Additional findings requiring review |
| --- | ---: | ---: |
| restic 0.19.1 | 35 | 3 |
| BR 8.5.8 | 97 | 31 |
| TiKV 8.5.8 | 78 | 27 |

## Material exposure

The new certificate-trust findings are relevant to outbound backup traffic. An attacker able to intercept a connection can exploit distrusted certificate authorities to impersonate an HTTPS endpoint. Encryption of backup contents does not by itself fix TLS identity validation or protect storage access credentials during an intercepted connection. These findings must not be dismissed as merely unused command-line utilities. [Red Hat certificate-trust advisory](https://access.redhat.com/security/cve/cve-2026-114406), [Go certificate-verification advisory](https://pkg.go.dev/vuln/GO-2026-6809).

Other reported findings include compression/text/JWK parsing and base-image libraries. Some require specific inputs or code paths; reachability has not been proven for every finding, so the scanner severities and complete fingerprints are retained. The proposed read-only filesystems, dropped capabilities, private database networks, bounded jobs and restore isolation reduce exposure but do not fix vulnerable code or remove all outbound access. Backup jobs necessarily read credentials and decryption keys.

## Supported alternatives checked

The official release listings still identify restic 0.19.1 and TiDB/BR 8.5.8 as current stable releases in the chosen lines. The current official linux/amd64 tag builds were also resolved and scanned: restic `sha256:08916bcda4a4435f9d9828ebb4e91bb7ada3d2c8a53699788930e0ae1bd4fa67` reports 35 findings; BR `sha256:cddec1ce88dfe1f81afdd23f0024233fecde87ee2a6997d705c8b77eb9aa76eb` reports 97. Neither provides a clean replacement, and neither was adopted. [restic releases](https://github.com/restic/restic/releases), [TiDB release listing](https://docs.pingcap.com/releases/tidb-self-managed/).

The owner previously selected official vendor images and explicitly scoped risk acceptance. Custom rebuilt vendor images, disabling the scanner, or automatically accepting new findings are not part of this change. A patched trust-bundle mitigation may reduce the certificate exposure, but it has not been implemented or qualified and is not claimed as a fix here.

## Decision boundary and remaining work

AGENTS.md requires: “New unaccepted findings, scan execution failures, application security failures and runtime/restore failures still block qualification.” The existing acceptance does not cover this new delta. Any decision to proceed must explicitly cover only the exact additional fingerprints and three image digests in this review, with findings reported as present. Alternatively, retain the activation hold pending qualified fixes. This review does not request or authorize changes to unrelated images or production business operations.

This scoped risk acceptance does not complete backup setup. Writer upload/read/delete and reader list/read with rejected write/delete were verified using a disposable object; the bucket remains private. Recovery keys were independently copied to protected local storage. The reviewed TiKV rollout, a real encrypted SQL/media backup, isolated restoration and retention qualification remain required. No automatic cleanup is active. The owner chose server-log warnings only and no credential-expiry reminder.

Private evidence: `.cache/backup-setup-2026-11-01/image-review/` and `/srv/playora-qualification/backup-setup-2026-11-01/image-check2/`, `image-current-builds/`, and `image-tikv/`.
