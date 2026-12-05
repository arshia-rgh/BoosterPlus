# PERF254: the local load-test fixes, live (5 December 2026)

## Request

"Ok can you do the loadtest locally and find problems and fix it? dont change the front or any design and anything at looking, you may optimize things without touching the design at all … you are free to add caching and anything else needed..., also make sure the backend can be scaled so maybe later we have more instances with load balancer … do all of your works at new branch that create it from latest main". Then "yes comit and push it", and "ok merge, then deploy". That deployment authority is consumed.

The work, its measurements and its limits are in `docs/loadtest-local-2026-12-05.md`. This file records the merge and the release.

## What shipped

Backend only. No migration, no response body change, no frontend change.

- The accounts browse page reads its releases in one query and each game's availability once.
- The public figures and the shop filter facets are kept for 30 seconds per API process. Prices, stock, discounts and sessions are never cached.
- A session's last-seen time is written at most once a minute. An idle limit can end up to one minute early, never late.
- The API database pool is a setting, `DATABASE_MAX_OPEN_CONNS`, default 10 as before. It is not set in production.

## Release

| Item | Value |
|---|---|
| Live commit | `398dde19e3f099fbddce017d3d86ae07c44333fe`, signed, schema 60 unchanged, no migration |
| Contains | `a56d40c3` (branch `perf/loadtest-scaling`) and docs-only `f4b087a8` |
| Previous | `49cfe7d7` (HOME253), retained |
| Review | The merging session read the backend diff before merging: the pool default equals the old fixed value, the cache keys are published game slugs, and the session read still checks revocation and both expiries |
| Commit hook | The branch commit skipped it on the owner's word. The normal full hook passed on the merge: 470 files / 3,710 component tests, 26 server tests, Go and deployment checks |
| CI | `47437840660` passed |
| Image build and scans | `47444763147` passed |
| Steps that passed | Signatures, image pulls, preflight attempt 2, first-attempt activation, release-state `deployed_verified` |
| Smoke | The shipped-title override, with the proxied name pinned to the origin; dry-run against live before activation |

## Failures kept

- **Signing attempt 1** stopped before signing: the helper's base-bundle path pointed at the new bundle instead of the previous release's. The unsigned download is kept as `.cache/perf254-release/bundle-attempt1-unsigned`; attempt 2 downloaded the same manifest and signed it.
- **Preflight attempt 1** waited 15 minutes behind the scheduled 04:00 Tehran backup and stopped with "Scheduled operation still running; no release mutation started". It is archived in `/srv/playora-qualification/perf254/preflight-attempt1/`. The backup finished at 00:52 UTC and attempt 2 passed.

## Live check

- Eight application services are healthy. The API logged no error in the five minutes after activation; the worker logged the existing "outgoing discovery requires attention" line.
- `/api/v1/site/figures`, `/api/v1/catalog/games/mobile-legends/figures` and `/api/v1/games/mobile-legends/shop/filters` answer 200 with their usual bodies; an unknown game's figures answer 404.
- The accounts page lists both listings and the shop page its 50 cards and the filter control.

## Not covered

- The full integration suite and the browser journeys were not run on the merge. The branch ran focused resale, figures, shop and identity integration tests; `TestResalePublicationRequiresSanitizedReviewedSubmissionImages` could not run locally.
- Signed-in live journeys, purchases, payments, mail and suppliers.
- No load was sent to the live site, so the improvement is measured locally only.
- More than one API instance, and two workers, in production.
- No pre-release backup was taken, under the standing pause. The scheduled backup of `49cfe7d7` finished three minutes before activation; its restore is untested. Rollback is unqualified. Never migrate down.
