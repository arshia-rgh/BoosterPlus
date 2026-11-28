# Round 10 fixes

All five reviews are in: `*/review-round-10.md`. G2–G8 pass for every reviewer who checked them. The 3D coins pass the tier matrix, LCP order, overlay, money and accessibility checks.

## Required (FAIL)

| # | Item | Fix | Failed by |
|---|---|---|---|
| H1 | **G1 phone lock, third round.** At 390 and 767:<ul><li>`/admin/shop` still shows the jade "New product draft" link (`/admin/shop?new=1`), which opens a create form with live inputs;</li><li>`/admin/discounts` still shows a jade "New discount" link in the header;</li><li>the discount cards still carry a "…" row menu.</li></ul>The CSS rule misses `a.ui-button` header links and the `?new=1` panel. | Mark both header links, and the shop's `?new=1` create panel, as `data-edit-entry`. Below 768 a direct `?new=1` must not render inputs either. Remove the row menu from the discount cards (G6). **Acceptance:** at 390, a sweep of every `/admin/*` page finds no visible control whose label starts with Add, Create, New, Save, Edit, Delete, Remove, Hide, Move, Publish or Upload (taste's acceptance). Add that sweep as a test. | taste, unslop, uxpro, impeccable, threejs |
| H2 | **Coin context loss leaves the last coin frame** over the flat emblem (minor). | Hide the copy canvas whenever its endpoint isn't ready (`:not([data-medallion="ready"]) > .rank-medallion { visibility: hidden; }`), or `clearRect` each 2D copy on `webglcontextlost`. The same rule covers the re-attach gap (threejs N-1). | threejs |

## Also in the next build (found by the parent)

| # | Item | Fix |
|---|---|---|
| H3 | **The frontend doesn't read the backend fields made for the redesign** (`backend-fields.md`, owner-authorized 15 November, additive and optional). Only `fulfillment/work-presentation.ts` reads one. So shop and account orders still read "Shop purchase" and "Account purchase", the admin orders table shows references instead of names, and booster cards don't use the snapshot service name or rank route. | Read them when present, keeping today's fallbacks when absent: `OrderSummary.title` for R-075/R-076/R-077 titles, before any client-derived name; `staff.customer_name` and `staff.assigned_name` in the R-090 identity columns (name first, mono ref with the tooltip and copy); `service_name` and `rank_route` on fulfillment and earnings views for R-093 cards and earnings titles. Staff-only fields stay in the admin build. Add the fields to your fixture copies with realistic values, send the parent the exact diff for `env/mock-api/`, and the parent applies it to 8100/8101. |

## Next build

- H1 and H3 (B), H2 (A), and the coin arrival turn already in source (A). One build, then §4 and A's GPU acceptance, including the turn timing check.
- Then the final full pass by all five reviewers.
