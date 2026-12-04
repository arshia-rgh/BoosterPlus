# Build 40 · Implementer B

28 November 2026. Written to `frontend/build` after the coordinator cleared it: round 36 closed (all seven reviewers' only objection was AK1), and the build-39 full server run failed only home:393, the fixture's discovery 429, which is environmental. The coordinator was told before the write, and my servers on 5431–5433 were stopped first. Nothing is committed.

## Manifests

| App | Manifest |
| --- | --- |
| Storefront | `manifest-2e85f476.js` |
| Admin | `manifest-18c1fb1b.js` |
| Booster | `manifest-ede9a1ca.js` |

Identical to the proven private build.

## Changes since build 39

Product (each with a regression that fails on the old code):
1. **AK1:** `shop/delivery.tsx`'s "View delivery proof in Messages" / "Open order Messages" opens `/orders/{id}/messages?channel=support` for customers; staff keep `?section=messages&channel=support`.
2. **`fulfillment/coordination.tsx`:** the customer's "Open the shared chat" (Progress) opens `/orders/{id}/messages?channel=coordination`. The booster bundle changes because the file is shared; the staff hrefs are unchanged.
3. **`support/order-messages.tsx`:** the audience toggle has no `?section=` on a customer's Messages path.
4. **`identity/portal.ts`:** sign-in returns keep `channel` on `/orders/{id}/messages`. It passes only when it appears once and is written literally as `support` or `coordination`; duplicated or encoded values are dropped.

Test-only: the `boost-journey.test.tsx` `waitFor` after back navigation, and the portal allowlist test, which now also rejects `/booster/…` for the customer portal.

Nothing else changed since build 39. The full sweep (changed and left sites, with reasons) is in `R28-B/e2e/changes.md`, "Round 36 AK1 and a whole-app sweep".

## Checks

| Check | Result |
| --- | --- |
| `npm run build` (scene `--boundary`) and home budget | 0 (shared CSS 8,749 / 9,216, homepage CSS 1,864) |
| Typecheck, lint (with the font-weight guard), format, `contract:check`, `test:server` (26) | 0 |
| Full Vitest | 419 files, 3,173 tests |
| Private build, maya at 1280 and 390 | the AK1 link, "Open the shared chat" and the account "Ask about this delivery" each land on the Messages tab with the chat shown |
| D15 sign-in return on the final private build | 3/3 on desktop and 3/3 on mobile |

## Limits

- **WebKit:** not checked.
- **Persisted specs:** the specs touching these files (shop-purchase, shop, supplier-shop, fulfillment, orders, support, identity, payments) wait for the coordinator's targeted server rerun.
