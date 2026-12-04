# design-pro · review round 38 · build 41

28 November 2026. Read-only review of build 41. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-31ebce26`, 5302 `manifest-2f04fb97`, 5303 `manifest-ede9a1ca`, with all three root stylesheets unchanged.

**Probes:**
- `p38b`: all four fixture reviews, clicked and as old bookmarks, at 1440 and 390 (`r38/link.log`).
- `p38c`: where each order kind keeps its review panel.
- `p38d`/`p38e`: CLS and its sources.
- `p38a`: section sweep.
- `capture38` + `scan38`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-check: the purchase-review link

| Case | 1440 | 390 |
|---|---|---|
| Boost reviews `730280b5` → `f188c5f3`, and `c436d51b` → `60860a64` (click) | **PASS.** `href=/orders/{id}/progress#purchase-review`, no `?section=`. Lands on Progress (`aria-current="page"`), with "Your purchase review" at y 108–134, clear of the 65 px header and above the bottom edge. | **PASS.** Heading at y 97–123, clear of the 57 px header and the bottom bar at 779. |
| The same orders as old bookmarks (`/orders/{id}?section=progress#purchase-review`) | **PASS.** Redirects to `/progress#purchase-review` with the panel in the same place. | **PASS.** |
| **Shop review `07336cbf` → `54cdc1db`, and account review `7d031e1c` → `2beb26da`** | **FAIL.** The link is `/orders/{id}/progress#purchase-review`, but shop and account orders have **no Progress section**. Their sections are Messages, Delivery, Payment and Help, and the review panel `#purchase-review` lives on **Delivery** (`p38c`). So the route falls back to `/orders/{id}` (Overview) and drops the anchor: the page shows no review panel at all (`top: null`, scroll 0). The old bookmark does the same. | **FAIL**, same. |
| Staff link on `/admin/reviews/{id}` | **PASS**, unchanged: "Review original purchase" → `/admin/orders/{id}?section=fulfillment#purchase-review`. | — |

**Cause:** `reviews/pages.tsx:795–802` hardcodes `orderSectionPath(order_id, "progress")` for every customer review.

**Fix:** pick the order's own review section, Progress for boosts and Delivery for shop and account orders, as the order record does. The legacy `?section=progress` redirect should map shop and account orders to `/delivery` too.

## Part 2 · Smoke

| Check | Result |
|---|---|
| **CLS on the changed route** | **FAIL at desktop widths.** A cold load of `/orders/f188c5f3/progress#purchase-review` scores **0.3598 at 1440** (3 of 3 loads) and **0.4764 at 1024** (2 of 3). It's 0 at 390, and 0 for the same page without the anchor (3 of 3), and 0 on `/reviews/{id}`. The single shift lands in the same frame as the anchor scroll, about 125–175 ms in: `FOOTER.site-footer` moves from y 0 to y 641 (640 at 1024), and the footer's icons move with it. So on a desktop cold load the footer is briefly in view at the top before the record renders and the page jumps to the panel. DESIGN.md §11.3 sets the CLS limit at < 0.1, and the target is 0. This comes with the new anchor-scroll behaviour: before build 41 the anchor was dropped and the page didn't scroll. |
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on every view swept (customer, admin and booster sections at 390 and 1440). Weights: only `<strong>` at the default `bolder`. |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 40: 0 differences.** |
| Jade, AF2, moments, D7 | Jade 0; 8/8 plates; rank-up and payment the same with motion on and reduced; 48/48 table views. |

**OBJECT, two findings on the round's single fix:**
1. **(P2) Shop and account reviews.** For shop and account reviews, "Edit or withdraw from your purchase" lands on the order's Overview with no review panel, because the link always targets Progress, which those orders don't have. Their panel is on Delivery.
2. **(P2) Desktop jump on anchor load.** Cold-loading an order with `#purchase-review` shifts the page by 0.36 (1440) and 0.48 (1024), above the 0.1 limit: the footer shows at the top, then the page jumps to the panel.

Boost reviews, the bookmarks for them and the staff link pass. Nothing else moved against build 40.
