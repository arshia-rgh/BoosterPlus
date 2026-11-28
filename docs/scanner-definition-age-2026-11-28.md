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
