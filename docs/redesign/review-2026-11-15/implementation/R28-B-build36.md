# Build 36 · Implementer B

28 November 2026, written to `frontend/build` with the coordinator's clearance (reviewers idle). My servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-4518ceb7.js` |
| Admin | `manifest-991eb904.js` |
| Booster | `manifest-57a257bc.js` |

Identical to the proven private build.

## Contents

- **Round 32 (impeccable P3):** on the customer order record, "PLAYORA response" keeps its build-33 look. In `orders/order-workspace.css` the h2 rule skips `.section-heading`, and the h3 rule covers it.
- **Build-35 server-run test fixes** (triage in `R28-B/e2e/changes.md`, "Round 32 and the build-35 server run"):
  - catalog-admin, fulfillment, news (retired.md row), orders;
  - payments: the new `addSkinsVideo` helper;
  - shop-promotion, shop, submissions, support, admin-policy, shop-purchase;
  - identity (the phone Menu sheet).

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint, format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 417 files, 3,156 tests |
| Look probe, now including the order records with a review response | 305 headings, 0 differences |
| Section sweep (axe heading-order and landmark-unique) | 0 of 309 views |

## Limits

- **Persisted specs:** updated from the build-35 desktop evidence, not run locally. The mobile changes came from the log text, because the mobile contexts didn't copy.
- **Environment candidates:** home:393 (the coordinator confirmed the 429 again) and media202-review ×2, to recheck on the next run.
- WebKit wasn't checked.
