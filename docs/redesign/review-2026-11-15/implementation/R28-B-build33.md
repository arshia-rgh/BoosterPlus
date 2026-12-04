# Build 33 · Implementer B

27 November 2026, written to `frontend/build` with the coordinator's clearance; no reviewer was on 5301–5304. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-ae713c72.js` |
| Admin | `manifest-163cf182.js` |
| Booster | `manifest-c9c9a7dd.js` |

Identical to the proven private build.

## Contents

Round 29, consolidated:
- **D2:** the news editor's "Article body" is `h2.section-heading`. A new axe case covers the Write section.
- **Headers and reference buttons:** from 1280, `.data-table :is(thead th, .data-table-sort, .identity-ref-button) { overflow-wrap: normal }`, so they wrap only between words.
- **Accounts:** from 1280, the "Buyer pays" prefix is visual-only.
- **D7 regression:** `tests/e2e/table-fit.ts` runs on accounts, orders and discounts at 1280, 1366 and 1440.

Details are in `R28-B/e2e/defects.md` ("D2, round 29 miss", "Round 29, consolidated").

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`), home and experience budgets | 0, 0, 0 |
| Typecheck, lint, format, `contract:check`, `test:server` | 0 |
| Full Vitest | 417 files, 3,148 tests |
| 44 e2e specs on the private build | 1,315 passed, 170 declared skips, 1 load flake (seller-offer-validation mobile 768; passed 24/24 when rerun ×3) |
| Admin table sweep, 24 pages at 768–1440, against build 32 | 0 problems; nothing changed below 1280 |

## Limits

- WebKit wasn't checked.
- Persisted specs: home.spec and the remaining sign-in specs are still to do.
