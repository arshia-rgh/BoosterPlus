# CARDS244: pictures back on account and shop cards (29 November 2026)

Signed `14474a3c039b1c7fbfeb6cc23825f48cb3b13b64` is live since 14:37 UTC at unchanged schema 60, with no migration, on top of REDESIGN43 `64f61975`.

## Owner decision

The owner asked whether shop, account and package pictures should return on the list cards. The coordinator recommended account thumbnails, keeping the emblem pair on packages, and a middle option for the shop. The owner replied "ok bring back accounts and for shops do the middle option then deploy". This narrows the art director's P-2 ("one typographic tile language") and the earlier "Yes, text plates" for those two kinds only.

- **Account cards:** the listing's own thumbnail (its first own screenshot, never the shared game art) fills the 4:3 plate. With none, or when it fails, the rank emblem plate stands in.
- **Shop cards:** the asset-2 cut-out (diamond tier by amount, weekly pass, bundle) sits on the right of the plate; the amount or name stays bottom-left over its edge and is the largest text. Items without a picture keep the type-only plate; featured shop tiles use the same plate.
- **Unchanged:** packages (emblem pair), news without a cover, featured accounts (no thumbnail in their data).

DESIGN.md §5.5, §6.7 ("Pictures in plates") and §13.1 record the rules; `owner-decisions.md` records the answer.

## Review and checks

- Independent senior designer review: PASS with five P3 findings. Fixed: featured passes and bundles use the shop plate, pictures hide in forced colours, card `sizes` match the drawn width, the spec says "largest text". Kept: the account alt "{title} — title image".
- Affected component tests: 151 files / 1,030 tests, plus new tests for the thumbnail, the shared-art and failure fallbacks and the shop picture.
- The commit hook ran in a qualification container on the server (`/srv/playora-qualification/cards244/`) because vuln.go.dev answered 403 from the Mac. Attempts 1–3 failed on the container setup (root-owned caches, no `make`, no Docker CLI) before the hook could finish; attempt 4 passed unchanged, including govulncheck ("No vulnerabilities found") and all 419 frontend test files. The commit was fetched back and its tree verified against the staged tree before the push.
- Exact CI 46271790744, image build and scans 46272978020, signatures, preflight (schema 60, live dependency probe), activation on the first attempt and runtime verification passed. The activation helper again passed the redesign's page text to the smoke, because the server's stable `smoke.py` still has the old text.
- Live: all 50 MLBB shop cards show their picture (four diamond tiers), both account cards show their thumbnail, no broken images, no horizontal overflow.

## Recovery

No pre-release backup was taken, under the standing pause. `64f61975` is retained. Application rollback is unqualified; never migrate down.

## Not covered

Safari, real phones, screen readers; a live listing with a video.
