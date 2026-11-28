# threejs · review round 36 · build 39

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-432be9ab` / `root-Bf1fyo_a`;
- admin: `manifest-bab9e71e` / `root-D3nbonhS`;
- booster: `manifest-4a990c14` / `root-C7oQplLL`.

Evidence is in `threejs/screenshots/r36/`:
- `p36.mjs` and `proof.mjs`;
- the full sweep, class scan, `p28`, `p29` (CLS), `p30` (D7), `p32` (TABS) and `p34` (WEIGHT).

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | Account delivery links | **PASS (source; the fixture can't reach it)** | The fixture's account purchase (`2beb26da…`, completed) shows neither "View account access in chat" nor "Ask about account access": they render only while access is in chat or needs help. In source (`resale/delivery.tsx:419`) both use `sectionTo("messages", "support")`. On the rendered Delivery page, the Help and Payment links are section paths (`/orders/{id}/help`, `/payment`). Staff record links on `/admin/orders/{id}` are unchanged, all `?section=…`. |
| 2 | Messages audience toggle | **PASS** | On `/admin/orders/3cd72184…?section=messages` at 768 and 1440, the record's section nav has only "Messages & proof" as `aria-current="page"`. The other `page` items are the admin rail's "Orders" and the breadcrumb, which are separate navs. The shown audience is `aria-current="true"`: "Private support", then "Shared chat" after switching (URL `channel=coordination`). The look is unchanged: the active item has a `--text` underline, the other jade. |
| 3 | Payment focus | **PASS** | Accepting the quote on `869e825c…` (Review price, consent, Accept) lands on `/orders/869e825c…/payment` with focus on **h2 "Payment"** (`tabindex=-1`, name "Payment"), at 390 and 1440. Reserving the shop item (`/games/mobile-legends/shop/…100`, Continue to payment) lands on `/orders/6634246f…/payment` with the same focus. |
| 4 | "Accepted agreement" | **PASS** | On `/orders/a6626d9d…` with the disclosure open, at 390 and 1440: exactly **1** region named "Accepted agreement", the h2 is present, and axe landmark-unique and heading-order are clean. |
| 5 | Shop delivery to Messages | **FAIL (P3)** | See F1. |

## F1 · Shop delivery "View delivery proof in Messages" leaves the buyer on Delivery (P3)

- **Repro:** sign in as the customer and open `/orders/cdebd876-…0009/delivery` (in progress) or `/orders/54cdc1db-…0008/delivery` (completed), at 390 or 1440.
- **Result:** the link "View delivery proof in Messages" has `href="/orders/{id}/delivery?section=messages&channel=support"`. Clicking it lands on `/orders/{id}/delivery?channel=support`: Delivery stays `aria-current="page"` and the h2s are still "Item delivery" and so on. This is the defect item 1 fixes for account delivery, on the manual shop delivery card (`shop/delivery.tsx`).
- **Already in progress:** the working source differs from the served build. `shop/delivery.tsx` (08:59) now uses `sectionLocation(…, "messages")` with a "Round 36 (AK1)" comment, and `ui/record-section.ts` (09:22) converts customer order paths. Both were edited after build 39's 08:54 manifest. `shop/supplier-delivery.tsx`'s "Open messages" already uses `orderSectionPath(id, "messages")`.
- **Fix:** ship that source (rebuild).
- **Acceptance:** the link goes to `/orders/{id}/messages?channel=support` and the support chat shows.

## Part 2 · Smoke

- **Full sweep:** 3,012 of 3,012 planned visits at four viewports and three motion modes, with 0 flags.
- **Money and jade:** class totals are identical to build 38 on all 17 lanes. Money is champagne and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views at 1280–1440 pass.
- **Section sweep:** 252 `?section=` tabs, axe-clean. That's 6 fewer than before: customer links now use paths.
- **Layout shift** on the changed routes: 0 at 390. Only the known header/wallet-chip shift appears at 1440.
- **Weights:** 0 author-computed weights above 600 on any route in any app.

## Verdict

**OBJECT: F1 (P3).** The served build 39 still sends the shop delivery proof link to `?section=messages`, so the buyer stays on Delivery. The source fix appears to be under way. Every other item and the smoke pass.
