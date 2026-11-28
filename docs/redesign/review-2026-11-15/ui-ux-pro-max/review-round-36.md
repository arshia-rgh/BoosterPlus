# ui-ux-pro-max · Review round 36 · build 39

28 November 2026. Build 39 on `uxpro.localhost`.

**Served manifests** (`review-round-36/candidate.mjs`), matching the brief:
- storefront and moments `432be9ab`;
- admin `bab9e71e`;
- booster `4a990c14`.

**Ground rules kept:** read-only, no server touched, no GPU, every non-GET aborted. Accepting a quote and reserving are writes, so item 3 is checked in source.

**Evidence:** everything is in `review-round-36/`:
- `focus/r36.mjs`, `proof.mjs`, `payfocus.mjs` and `cls36.mjs`;
- `r32.mjs sections` and `w35.mjs`;
- the regression probes;
- logs in `runs-log/`.

## Part 1 · Re-checks

| # | Verdict | What I saw |
|---|---|---|
| 1 · account delivery links | **PASS in source; not reachable on the fixture** | The fixture's account orders (2beb26da, fa29eecc) don't render "View account access in chat" or "Ask about account access".<br>**Source:** `resale/delivery.tsx` (last changed 07:43, before build 39's manifest at 08:54) builds them with `sectionTo("messages", "support")`. That's `sectionLocation`, which turns `/orders/{id}/delivery` into `/orders/{id}/messages?channel=support`.<br>**On the fixture:** each delivery page's Help and Payment links use section paths (`…/help`, `…/payment`), and Messages is `…/messages`.<br>**Staff links:** unchanged. `/admin/orders/{id}?section=history|overview|request|quote|fulfillment|messages|payment`. |
| 2 · Messages audience toggle | **PASS** | Admin orders 208636ff and 3cd72184, `?section=messages`, at 1440 and 768.<br>**Section nav:** in "Order sections" only "Messages & proof" has `aria-current="page"`.<br>**Audience nav:** "Order conversation audience" marks the shown audience with `aria-current="true"` (underline, 600). After switching, the mark moves from "Private support" to "Shared chat", and the section tab keeps `page`.<br>Outside the record, the staff nav's "Orders" and the breadcrumb's current crumb also carry `page`, as before. |
| 3 · Payment focus | **PASS in source; runtime not reproducible without a write** | **Navigation:** every purchase path (shop, supplier checkout, account market, order submit) goes through `paymentPage(id)`, which is `/orders/{id}/payment` with `{ focusPayment: true }`. Quote acceptance (`orders/parts.tsx`) navigates with `sectionLocation(…, "payment")` and the same state.<br>**Focus:** the Payment card (`payments/checkout.tsx`) focuses its `h2 tabIndex=-1` "Payment", which labels its section, when that state is present.<br>**My runtime attempt:** I replayed the router state through `history.state.usr` and popstate. That's treated as Back, so the route focus took over. It's inconclusive, not a failure. |
| 4 · "Accepted agreement" | **PASS** | All 12 customer orders at 1440 and 390, with the disclosure opened: exactly 1 region named "Accepted agreement" and its h2 is present. axe `landmark-unique`, `heading-order` and `region` are clean. |
| 5 · shop "Open messages" | **FAIL on build 39 (F-1); the source fix is not yet built** | `shop/supplier-delivery.tsx`'s "Open messages" uses `orderSectionPath(id, "messages")` and is correct in source. The fixture's shop orders render the `shop/delivery.tsx` variant instead, whose link is broken on build 39 (F-1). |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 220 page-views (14 admin and 6 customer records, every tab, 1440 and 768): 0 axe violations, 0 look differences. |
| Weights | All 131 served stylesheets have no author weight above 600. Everything computing above 600 is default-bolder `strong`. |
| Regression probe vs build 38 | Only the known intermittent package shifts. |
| Money | Champagne and tabular. |
| Jade sweep | 378 route-views, 0 hits. |
| AF2 | Unchanged. |
| D7 tables | Pass. |
| CLS on changed routes | 0 on all 24 cold loads: account and shop delivery, an awaiting-payment Payment section and the admin Messages section, each at 1440 and 390. |

## Findings

| ID | Repro | Fix | Severity |
|---|---|---|---|
| **F-1** · shop "View delivery proof in Messages" goes nowhere | **Repro:** on `/orders/cdebd876…/delivery` and `/orders/54cdc1db…/delivery` at 1440 and 390, the link's `href` is `/orders/{id}/delivery?section=messages&channel=support`. Clicking it lands on `…/delivery?channel=support`: the Delivery tab stays current, the h2s are still "Item delivery" and others, and no chat shows.<br>This is the same customer-path defect build 39 fixed for the account links.<br>**Status:** `shop/delivery.tsx` already uses `sectionLocation(location.pathname, …, "messages")`, commented "Round 36 (AK1)". But the file changed at 09:00, after build 39's manifest at 08:54, so the served build doesn't include it. | Build the existing source fix, then verify that the link lands on `/orders/{id}/messages?channel=support` with the chat shown. | **P2, blocking** |

**OBJECT:** F-1 blocks agreement. The shop delivery proof link is broken on the build under review. Its fix is already in source and needs a build. Everything else in build 39 passes or is verified in source.
