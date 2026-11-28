# Scanner definition age limit — 28 November 2026

## Why

ClamAV stopped publishing daily signature updates after daily 28194, built 25 November 2026 at 06:26 UTC.
- freshclam on the production host reports the databases up to date.
- Public DNS `current.cvd.clamav.net` still advertised 28194 on 28 November.

The application refused every scan once the loaded definitions were older than 72 hours, at about 06:27 UTC on 28 November. From then on, live uploads that need scanning failed closed. A read-only check of the production scanner at 09:17 UTC showed `ClamAV 1.5.3/28194/Wed Nov 25 06:26:59 2026`. The api and worker logs from the previous 24 hours had no "scanner definitions stale" line, so actual customer impact is not established.

## Decision

The owner said "raise the 72 hour limit" and then "Yes, prepare hotfix". `media.MaxDefinitionAge` is now 7 days. Scans still fail closed when definitions are older than that, when the scanner is unavailable, or on any malformed response. Nothing else changes.

## Change

- `backend/internal/media/scanner.go`: the named limit, used by `Clamd.Scan`.
- `backend/internal/media/scanner_test.go`: the stale case now uses the limit plus one hour. A new case shows that four-day-old definitions are accepted (refused under the old limit).
- `backend/internal/integration/scanner_readiness_test.go`: a comment now names the limit.
- `production/config/data-services.md`: the documented limit.

The hotfix is built from `origin/main` (`e0574a2a`, live `ca30a47` plus records) in a clean clone. It excludes the unreleased redesign.

## Not covered

No live upload was tried. The release still needs the normal hook, exact CI, signed images, preflight and an exact deployment decision from the owner.

## Required release remediation

The first image build (run 46134999206) stopped, correctly, at the storefront image scan. It found five fixable HIGH findings in the pinned Node Bookworm base. These are inherited, not from this change: PAM CVE-2025-6020 in `libpam-modules`, `libpam-modules-bin`, `libpam-runtime` and `libpam0g` (fixed in 1.5.2-6+deb12u3), and zstd CVE-2026-124851 in `libzstd1` (fixed in 1.5.4+dfsg2-5+deb12u1). They were fixed, not accepted. `frontend/Dockerfile` installs those exact versions from Debian's signed security repository, next to the existing PCRE2, Perl and APT pins. A simulated install in the pinned base image confirmed availability. The failed build is kept as evidence. Application code is unchanged by this remediation.

The second image build (run 46138341132) passed the storefront and admin scans after that fix. It then stopped at the scanner image build, because Alpine had replaced `libcrypto3`/`libssl3 3.5.9-r0` with `3.5.9-r1`: the same OpenSSL version, rebuilt. The gateway pinned the same withdrawn version. Both images now pin `3.5.9-r1`. `apk policy` inside each pinned base (Alpine 3.24.1 for the scanner, 3.23.5 for the gateway) confirmed that this and every other pinned package is available. The failed build is kept as evidence.

The third image build (run 46140367236) then built the scanner image. Its scan found seven fixable HIGH `libxml2` findings (CVE-2026-11979 and CVE-2026-86138 to CVE-2026-86144) inherited from upstream ClamAV's base, fixed in 2.13.9-r5. The scanner image now pins `libxml2=2.13.9-r5`; a simulated install of the full pinned line resolved cleanly in the pinned base. A remote scan of the live gateway image with the current vulnerability data found no fixable HIGH or CRITICAL findings. The new gateway build differs from it only in the OpenSSL package revision. The failed build is kept as evidence.
