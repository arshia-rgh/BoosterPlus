# ui-ux-pro-max · Review round 35 · build 38

28 November 2026. Build 38 on `uxpro.localhost`.

**Served manifests** (`review-round-35/candidate.mjs`), matching the brief:
- storefront and moments `1940ce74`;
- admin `687a6a30`;
- booster `4a990c14`.

**Ground rules kept:** read-only, no server touched, no GPU, every non-GET aborted.

**Evidence:** everything is in `review-round-35/`:
- `focus/w35.mjs`: weights and completed orders;
- `focus/cls35.mjs`;
- `focus/r32.mjs sections`;
- `focus/p24.mjs`, `jade25.mjs`, `af2.mjs` and `r30.mjs`;
- logs in `runs-log/`.

## Part 1 · Re-checks

| # | Verdict | What I saw |
|---|---|---|
| 1 · weights (my F-1) | **PASS** | **Served CSS:** every stylesheet the three apps load on the routes I visited, 131 in all (storefront 62, booster 22, admin 47), contains **no** `font-weight` or `font` value above 600 outside `@font-face`.<br>**Computed:** across 128 storefront and customer routes, 31 booster routes and 33 admin routes, every element computing above 600 is a `strong` at 700 with **no author rule** setting its weight, so it's the browser's default `bolder`. That's 404 elements, including `strong.submission-status` and `strong.order-card-game`; the face draws them at 600.<br>**The elements I flagged in round 34:** `.wallet-disclosure-title`, `.discount-percent`, `.order-state-label`, `.overview-row strong`, `dt`, `dd` and legends no longer compute above 600 or appear in the sweep. They drew identically to 600 before, so nothing looks different. |
| 2 · completed boost without a climb | **Not exercisable; the adjacent cases pass** | The review fixture has no completed boost without a climb.<br>**Adjacent cases:**<br>• the completed shop order (54cdc1db), account order (2beb26da) and ineligible custom boost (60860a64) each show `h2` "Your order is finished." at 20 px/600 with its reason, "See the proof and your review.";<br>• the completed climb f188c5f3 keeps its rank-up block (ladder plus "Mythic ★0 Your order is finished.").<br>The no-climb case rests on B's server-run regression. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 14 admin and 6 customer records, every `?section=` tab, 1440 and 768: 220 page-views, 0 axe violations, 0 look differences. |
| Regression probe vs build 37 | Only the known intermittent package-page shifts (0 ↔ 0.0003/0.0006). |
| Money | Champagne and tabular. |
| Jade sweep | 378 route-views, 0 hits. |
| AF2 | Unchanged at four widths. |
| D7 tables | Pass. Only the known non-data catalog list isn't sticky. |
| CLS on changed routes | The four completed order records at 1440 and 390: 0 on all 24 cold loads. |

**AGREE:** F-1 is fully fixed, the completed-order status card behaves correctly where the fixture shows it, and the smoke is clean. Nothing new is open from me.
