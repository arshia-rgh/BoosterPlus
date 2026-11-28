# design-pro · review round 36 · build 39

28 November 2026. Read-only review of build 39. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-432be9ab`, 5302 `manifest-bab9e71e`, 5303 `manifest-4a990c14`, with all three root stylesheets unchanged.

**Probes:**
- `p36b`/`p36c`: items 1–5 (`r36/items.log`).
- `p36d`: CLS.
- `p36a`: section sweep with weights and axe, 350 views (`r36/sweep.log`).
- `capture36` + `scan36`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 · Account delivery links | **PASS in source** (the fixture's account order `2beb26da` is in a state that shows neither link). `resale/delivery.tsx:289` and `:327` build the links with `sectionTo()`, which calls `sectionLocation(pathname, "", section)`. So a customer gets `/orders/{id}/messages?channel=support` and `/orders/{id}/help`, and staff keep `?section=…`. | source |
| 2 · Audience toggle | **PASS in source.** On every fixture admin order the section nav has a single `aria-current="page"` ("Messages & proof"). The audience toggle renders only when both audiences are allowed, and none of the fixture orders allows both. `support/order-messages.tsx:215–232` sets `aria-current` to boolean `true` on the shown audience (never `"page"`) and builds the link with `sectionLocation`. | `r36/items.log`, source |
| 3 · Payment focus | **PASS in source.** Accepting a quote (`orders/parts.tsx:334`) and the reserve/checkout steps (`orders/purchase-steps.tsx:8`) navigate with `state.focusPayment`, and `payments/checkout.tsx:217` reads it to focus the Payment heading. Those actions change data, so I didn't run them. | source |
| 4 · "Accepted agreement" | **PASS.** With the disclosure open on `54cdc1db` (overview, progress) and `f188c5f3` (overview, delivery): exactly **1** region named "Accepted agreement", the h2 present, and axe `landmark-unique` and `heading-order` clean. | `r36/items.log` |
| 5 · Shop delivery to Messages | **FAIL (P2), only half fixed.** The supplier delivery component is fixed (`shop/supplier-delivery.tsx:363–371`, `orderSectionPath(…, "messages")`). **But the manual shop delivery that customers see on `/orders/54cdc1db…/delivery` still sends them nowhere.** Its "View delivery proof in Messages" button (and its no-proof label "Open order Messages") is built at `shop/delivery.tsx:561–573` as `pathname: location.pathname, search: "?section=messages&channel=support"`. **Clicking it lands on `/orders/54cdc1db…/delivery?channel=support`:** still on Delivery, with no chat, so the buyer can't reach the proof. This is the same defect item 1 fixed for accounts. **Fix:** build the link with `sectionLocation(location.pathname, "?" + params, "messages")`, as `order-messages.tsx` does (or `orderSectionPath` for customers), keeping `?section=` for staff. | `p36c`: link href and click result |

## Part 2 · Smoke

| Check | Result |
|---|---|
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on 350 views. Weights: only `<strong>` at the default `bolder` (656 instances); nothing else is above 600. |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 38: 0 differences.** |
| CLS | 0 in 3 of 3 cold loads at 390 and 1440 on the account and shop delivery sections, customer messages, and the admin order's Messages. |
| Jade, AF2, moments, D7 | Jade 0; 8/8 plates; rank-up and payment the same with motion on and reduced; 48/48 table views. |

**OBJECT: item 5 (P2).** On a customer's manual shop order, "View delivery proof in Messages" (`shop/delivery.tsx:561–573`) keeps the buyer on Delivery (`/orders/{id}/delivery?channel=support`), not Messages. Only the supplier-delivery variant was fixed. Everything else in build 39 passes, and nothing moved against build 38. I'll agree once that link uses the section path for customers.
