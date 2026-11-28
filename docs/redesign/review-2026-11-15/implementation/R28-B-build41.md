# Build 41 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator cleared it: round 37 closed, with threejs's only objection being the `/reviews` purchase-review link, which this build fixes. The coordinator was told before the write, and my servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-31ebce26.js` |
| Admin | `manifest-2f04fb97.js` (changes because `reviews/pages.tsx` is shared; the staff link is unchanged) |
| Booster | `manifest-ede9a1ca.js` (unchanged since build 40) |

Identical to the proven private build.

## Changes since build 40

- **`reviews/pages.tsx`:** the customer's "Edit or withdraw from your purchase" links to `/orders/{id}/progress#purchase-review`. Staff keep `/admin/orders/{id}?section=fulfillment#purchase-review`.
- **`reviews/form.tsx`:** when the address's hash is `#purchase-review`, "Your purchase review" scrolls itself into view once it has layout (the record can still be behind its skeleton), so the link and old bookmarks both land on it.
- **Tests:** `reviews/pages.test.tsx` (the link address, customer and staff) and `reviews/form.test.tsx` (scroll into view); each fails on the old code.

Nothing else changed in `app/`. The scanner files and Dockerfiles (SCANNER238) weren't touched.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint, format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 419 files, 3,176 tests |
| Private build, 1440 and 390 | the review link and the old `?section=progress#purchase-review` bookmark both end at `/orders/f188c5f3…/progress#purchase-review` with the panel at the top of the view |

## Limits

- **WebKit:** not checked.
- **Persisted specs:** the build-40 targeted server rerun was blocked by upstream ClamAV definitions, so the persisted specs haven't run on builds 40 or 41 yet.
