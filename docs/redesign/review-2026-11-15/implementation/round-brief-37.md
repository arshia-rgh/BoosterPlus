# Round 37 brief · build 40

28 November 2026. A very short round. Build 40 is build 39 plus three things:
- the round-36 fix (AK1);
- a sweep of every customer-reachable link that built `?section=` on the current path;
- a stricter sign-in return channel rule.

Record: `R28-B-build40.md`, and `R28-B/e2e/changes.md` under "Round 36 AK1 and a whole-app sweep" and "identity/portal.ts: the return allowlist".

Build 39's full server run passed every product journey on both projects. Its only failure was the environmental homepage measurement.

## Build

The review servers were restarted on build 40 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-2e85f476` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-18c1fb1b` | `root-D3nbonhS` (unchanged) |
| 5303 booster | `manifest-ede9a1ca` | `root-C7oQplLL` (unchanged) |

## Part 1 · Re-checks

1. **AK1, shop delivery.**
   - On `/orders/54cdc1db-…-0008/delivery` and `cdebd876-…/delivery`, "View delivery proof in Messages" (or "Open order Messages") opens `/orders/{id}/messages?channel=support`.
   - The Messages tab is current and the chat shows. Check at 390 and 1440.
2. **Shared chat from Progress.**
   - On a customer order with a shared chat (for example `208636ff`), "Open the shared chat" opens `/orders/{id}/messages?channel=coordination`, with the chat shown.
3. **Customer audience toggle.**
   - On a customer order's Messages section, switching audience keeps the path `/orders/{id}/messages?channel=…`, with no `?section=`.
   - The audience is `aria-current="true"` and the tab is `"page"`.
4. **Sign-in return with a channel.**
   - `/login?returnTo=/orders/{id}/messages?channel=coordination` returns to that chat after sign-in.
   - These are dropped or rejected:
     - an unknown or duplicated channel;
     - an encoded value, such as `%73upport`;
     - other sections with a channel;
     - `//evil`, absolute, traversal and staff returns.
5. **Staff links are unchanged.** Admin and booster records still use `?section=…`.

## Part 2 · Smoke

Short:
- money unchanged and champagne;
- jade-on-state 0;
- AF2 and the moments unchanged;
- D7 tables pass;
- section sweep clean;
- CLS 0 on the changed routes;
- no weights above 600.

## Known, don't fail

Everything recorded in rounds 28–36.

## Where to write

Write `<your folder>/review-round-37.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
