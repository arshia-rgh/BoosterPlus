# Build 32 · Implementer B

27 November 2026, written to `frontend/build` at 19:14. The coordinator cleared it with the review servers idle. Before writing it I stopped my private servers (5431–5433). Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-333072de.js` |
| Admin | `manifest-8a327bed.js` |
| Booster | `manifest-7721e37e.js` |

They're identical to the private build that was proven before writing.

## Contents

The approved fixes for D1, D1b, D2 and D4–D14. D3 needed no product change (fixture only). D10 is implementer A's rank-ladder fix.

Details, files and evidence are in `R28-B/e2e/defects.md` under "Fixes for build 32" and "D1b, D11–D14".

## Checks

| Check | Result |
| --- | --- |
| `npm run build`, including the scene budget `--boundary` (admin and booster have no scene code) | 0 |
| Home and experience budgets on `frontend/build` | 0, 0 |
| Typecheck, lint (ESLint and Stylelint), format, `contract:check`, `test:server` | all 0 |
| Full Vitest | 417 files, 3,148 tests |
| All 44 backend-free e2e specs on the private build | **1,301 passed, 0 failed, 161 declared skips**. Raw output: `R28-B/e2e/after-b32.json`, `after-b32.log` |
| Service and game rows at 100% (320, 390, 768, 1024, 1440) | identical to build 31 to 0.01 px |
| 320/200% | no sideways scroll on `/` or `/games` |

## Limits

- WebKit wasn't checked for the container-query em (D1b, D14).
- The persisted specs (batches 6–8) were retargeted from error text and page snapshots, and need the server run.
- home.spec and the remaining sign-in specs are still to do.
