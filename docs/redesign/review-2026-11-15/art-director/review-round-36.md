# Art director · round 36 · build 39

28 November 2026. Build 39 is checked against `implementation/round-brief-36.md`: the four fixes from the build-38 server run, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-432be9ab` / `root-Bf1fyo_a`;
- 5302: `manifest-bab9e71e` / `root-D3nbonhS`;
- 5303: `manifest-4a990c14` / `root-C7oQplLL`.

All runs were read-only (GET and HEAD only). In the test browser, axe ran with `bypassCSP`. No GPU was used. Evidence is in `r36/`: `r36.json`, `shop-delivery-link-*.png`, `shop-delivery-after-click-*.png`, `admin-msgs-*.png`, `r36-tables.json`, `r36-sections.json`, `r36-weights.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. Account delivery links | **PASS** | On `/orders/2beb26da…0010/delivery` (an account purchase) at 1280 and 390, the links are Messages `/orders/…/messages`, Payment `/orders/…/payment`, Help `/orders/…/help`, and "Open this order's Messages" → `/orders/…/messages?channel=support`. The fixture's state shows that link rather than "View account access in chat" or "Ask about account access". In source, those also go to `orderSectionPath(id, "messages")` with `channel=support`. |
| 2. Messages audience toggle | **PASS by source**; not rendered | No admin fixture order meets the toggle's condition (shared chat needs an assigned booster and a settled payment). On `?section=messages`, only the "Messages & proof" section tab is `aria-current="page"` in Order sections; the rail and breadcrumb carry their own. In `support/order-messages.tsx:226`, the shown audience link gets `aria-current="true"`, with the same `.record-sections` styling. |
| 3. Payment focus | **PASS by source**; not reachable | It needs a quote acceptance or a reservation, which are writes. `orders/parts.tsx:327–334` passes `focusPayment: true` with the navigation to `/orders/{id}/payment`. |
| 4. "Accepted agreement" | **PASS** | On `…0010`, `…0007` and `…0008` at 1280 and 390: one region named "Accepted agreement", one h2, and axe landmark-unique, heading-order and region are clean. |
| 5. Shop delivery messages link | **FAIL (P2): AK1** | See below. The supplier-delivery component is fixed; the manual shop delivery component isn't. |

### AK1 (P2, blocking): the manual shop delivery's Messages link leaves the buyer on Delivery

- **Repro:** as maya, `/orders/54cdc1db-0de7-4000-8000-000000000008/delivery` (a completed shop order), at 1280 and 390. Click "View delivery proof in Messages".
- **Result:** the URL becomes `/orders/…0008/delivery?channel=support`. The tab stays "Delivery", the page doesn't change, and no chat appears (`shop-delivery-after-click-1280.png`). The link's own href is `/orders/…0008/delivery?section=messages&channel=support`. This is exactly the dead-end that item 1 fixed for accounts, on a completed customer purchase whose proof lives in Messages.
- **Cause:** `shop/delivery.tsx:561–572` still builds `{ pathname: location.pathname, search: "?" + params }` with `section=messages`. That is the staff pattern; customer order sections are paths, so on `/delivery` it does nothing. `shop/supplier-delivery.tsx:362–366` got the fix (`orderSectionPath(id, "messages")` for customers); this manual-delivery component did not. Without a proof message the same link reads "Open order Messages" and is equally dead.
- **Fix:** match supplier-delivery: for customers, `orderSectionPath(data.order_id, "messages")` plus `?channel=support`; keep `?section=messages` for admin.
- **Acceptance:** from `/orders/{id}/delivery` on a manually delivered shop order, the link lands on `/orders/{id}/messages?channel=support` with the chat shown, at 1280 and 390, with and without a proof message.

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none.
- **D7 tables:** 60 views, 0 failures.
- **Section sweep:** 52 record tabs, all axe clean.
- **CLS:** 0 on `/admin/jobs?task=` (12 cold loads).
- **Storefront:** the home, hub and `/games` heights are identical to builds 32–38. CLS is 0, apart from the known hub shift.
- **Font weights:** nothing computes above 600 except default `bolder` on `strong`.

**OBJECT:** AK1 (P2). The manual shop delivery's "View delivery proof in Messages" / "Open order Messages" link leaves the buyer on Delivery (`shop/delivery.tsx:561–572`). Everything else passes or is confirmed in source.
