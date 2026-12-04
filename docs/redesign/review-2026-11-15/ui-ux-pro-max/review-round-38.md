# ui-ux-pro-max · Review round 38 · build 41

28 November 2026. Build 41 on `uxpro.localhost`.

**Served manifests** (`review-round-38/candidate.mjs`), matching the brief:
- storefront and moments `31ebce26`;
- admin `2f04fb97`;
- booster `ede9a1ca`.

**Ground rules kept:** read-only, no server touched, no GPU, every non-GET aborted.

**Evidence:** everything is in `review-round-38/`:
- `focus/anchor.mjs`: the re-check;
- the section, weight and regression probes;
- logs in `runs-log/`;
- `evidence/anchor-*.png`.

## Part 1 · Re-check: the purchase-review link (my round-37 F-1)

**PASS.** Two runs each at 1440 and 390.
- **The link:** "Edit or withdraw from your purchase" on `/reviews/730280b5…` is `/orders/{id}/progress#purchase-review`, with no `?section=`.
- **Click:** lands on `/orders/{id}/progress#purchase-review`. "Your purchase review" sits at top 88 under a sticky header ending at 65 at 1440 (scrollY 1504), and at top 80 under 57 at 390 (scrollY 1870). It's in view and 23 px clear of the header. CLS is 0.
- **Old bookmark** `/orders/{id}?section=progress#purchase-review`, loaded directly: redirected to the same URL with the hash kept, and the panel at the same position. CLS 0.
- **The new path loaded directly:** the same result.
- **Staff link:** unchanged on `/admin/reviews/730280b5…`, "Review original purchase", `/admin/orders/{id}?section=fulfillment#purchase-review`.

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 220 page-views (14 admin and 6 customer records, every tab, 1440 and 768): 0 axe violations, 0 look differences. |
| Weights | No author weight above 600 in any of 131 served stylesheets. Everything computing above 600 is default-bolder `strong`. |
| Regression probe vs build 40 | Only the known 0.0001–0.0003 intermittent shifts. |
| Money | Champagne and tabular. |
| Jade sweep | 378 route-views, 0 hits. |
| AF2 | Unchanged at four widths. |
| D7 tables | Pass. |
| CLS on the changed route | 0 on all 12 Progress loads above. |

## Note (not a fix)

- **N-1 · focus after the in-app link.** After clicking the link, the route focus lands on the page h1 while the view is scrolled to the panel. The next Tab moves from the h1, so a keyboard user's view jumps back to the top. A direct load leaves focus on `body`, which is fine. Consider focusing the panel's heading (`tabIndex=-1`) when arriving with `#purchase-review`, as the Payment section does with `focusPayment`.

**AGREE:** the re-check passes and the smoke is clean. N-1 is a refinement, not a blocker.
