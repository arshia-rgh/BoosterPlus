# Build 42 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator cleared it: round 38 closed, with design-pro's two P2s and impeccable's P3 on the purchase-review link, all fixed here; the build-41 desktop server run passed 780 of 780. The coordinator was told before the write, and my servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-ae415a39.js` |
| Admin | `manifest-c2e69890.js` |
| Booster | `manifest-3e2255e5.js` |

Identical to the proven private build. Admin and booster change because `ui/record-shell.tsx` and `ui/route-focus.tsx` are shared.

## Changes since build 41

1. **Section by order kind** (`ui/record-shell.tsx` `aliases`, `orders/customer-workspace.tsx`): a customer order has either Progress (boosts) or Delivery (shop and account). A link to the other one renders this order's section, and the address is corrected with its hash kept.
2. **No layout shift on arrival** (`reviews/form.tsx`, `reviews/form.css`):
   - the panel scrolls two frames after it has layout, so the record's reveal paints first;
   - while a `#purchase-review` arrival is pending the panel has no `id`, so the browser and React Router's hash scroll can't jump early;
   - the R-026 `scroll-margin` is kept by class.
3. **Focus** (`reviews/form.tsx`, `ui/route-focus.tsx`, `account/route-focus.tsx`): "Your purchase review" takes focus after the arrival. The two route-focus helpers leave a destination with a `#fragment` to its target instead of focusing the page h1.

Regressions, each failing on the old code:
- `orders/workspace.test.tsx`: shop, account and boost;
- `reviews/form.test.tsx`: no early id, the scroll, the focus and the id returning;
- `ui/route-focus.test.tsx` and `account/route-focus.test.tsx`: the fragment rule.

Nothing else in `app/` changed. The scanner and Dockerfile files (SCANNER238) weren't touched.

## Link targets and the legacy mapping

| Order kind | "Edit or withdraw" link (unchanged) | Lands on |
| --- | --- | --- |
| Boost (custom, package) | `/orders/{id}/progress#purchase-review` | `/orders/{id}/progress#purchase-review` |
| Shop | `/orders/{id}/progress#purchase-review` | `/orders/{id}/delivery#purchase-review` (alias) |
| Account | `/orders/{id}/progress#purchase-review` | `/orders/{id}/delivery#purchase-review` (alias) |

Legacy `/orders/{id}?section=progress#purchase-review`: the route's 302 goes to `/orders/{id}/progress`, the browser keeps the fragment, and the alias then gives `/progress#…` for boosts or `/delivery#…` for shop and account. Old `?section=delivery#…` links to a boost go to `/progress#…` the same way.

## CLS (private build = this build, cold loads, 5 each)

| Order | 1440, with hash | 1024, with hash | 390, with hash | without hash (all widths) |
| --- | --- | --- | --- | --- |
| Boost f188c5f3 (`/progress#…`) | 0 0 0 0 0 | 0 0 0 0 0 | 0 0 0 0 0 | 0 ×15 |
| Shop 54cdc1db (`/progress#…`, aliased) | 0 0 0 0 0 | 0 0 0 0 0 | 0 0 0 0 0 | 0 ×15 |
| Account 2beb26da (`/progress#…`, aliased) | 0 0 0 0 0 | 0 0 0 0 0 | 0 0 0 0 0 | 0 ×15 |

Before the fix: 0.4764 at 1024 and 0.23 at 390 on the boost, and 0.42 to 0.57 on the aliased path. At every width, for boost legacy, shop path, shop legacy and account path: the right tab is current, the panel is at the top of the view (88 px at 1440 and 1024, 80 px at 390, below the 65 px and 57 px sticky header), and "Your purchase review" is focused.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint, Stylelint, format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 419 files, 3,181 tests |

## Limits

- **WebKit:** not checked.
- **Persisted specs:** they run with this build's server run. No e2e spec navigates to a new path with a `#fragment` (checked), so the route-focus change shouldn't alter their expectations.
