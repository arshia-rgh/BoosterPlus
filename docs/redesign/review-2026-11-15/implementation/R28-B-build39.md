# Build 39 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator cleared it, once every build-38 server failure was resolved (rerun38b to 38j). The coordinator was told before the write, and my servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-432be9ab.js` |
| Admin | `manifest-bab9e71e.js` |
| Booster | `manifest-4a990c14.js` (unchanged since build 38) |

Identical to the proven private build.

## Visible product changes since build 38 (round-36 re-checks)

1. **Account delivery links** (`resale/delivery.tsx`): every section link goes through `sectionLocation`. The buyer's "View account access in chat" and "Ask about account access" open `/orders/{id}/messages?channel=support` (they used to stay on Delivery); help and payment links use the path too. Staff hrefs are unchanged.
2. **Messages audience toggle** (`support/order-messages.tsx`): the shown channel ("Private support" or "Shared chat") is `aria-current="true"`, not a second `"page"` beside the section tab. It looks the same.
3. **Payment focus:** accepting a quote (`orders/parts.tsx`) and reserving a shop or supplier item (`shop/public.tsx`, `shop/supplier-purchase.tsx`) go straight to `/orders/{id}/payment` with the Payment heading focused. Before, a `?section=payment` redirect dropped the focus.
4. **"Accepted agreement"** (`orders/customer-workspace.tsx`): when open it is one region; the inner section no longer repeats the name, so `landmark-unique` passes. The h2 is unchanged.
5. **Shop delivery "Open messages"** (`shop/supplier-delivery.tsx`): customers go to `/orders/{id}/messages`, not `?section=messages`.

Nothing else in `app/` changed since build 38. Everything after the last private build was a test-only edit.

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint (including the font-weight guard), format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 419 files, 3,166 tests |
| Server reruns on this product code (snapshot38d) | payments, media-playback, support, fulfillment, the shop specs, supplier-shop and orders all pass, desktop and mobile (rerun38b to 38j) |
| Private build | one current page in the record nav; Payment focused after accepting a quote; one "Accepted agreement" region with no `landmark-unique` violations on 12 mock orders; the customer delivery links use paths |

## Limits

- **WebKit:** not checked.
- **Other persisted specs:** only the specs above were rerun on build 38's product code. The rest of the persisted suite runs with build 39's full server run.
