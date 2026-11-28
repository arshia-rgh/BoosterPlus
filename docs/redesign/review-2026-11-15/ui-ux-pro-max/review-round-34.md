# ui-ux-pro-max · Review round 34 · build 37

28 November 2026. Build 37 on `uxpro.localhost`.

**Served manifests** (`review-round-34/candidate.mjs`), matching the brief:
- storefront and moments `194063a1`;
- admin `c7b707fe`;
- booster `b57d7edb`.

**Ground rules kept:** read-only, no server touched, no GPU. Every non-GET was aborted except:
- the configurator's signed-out `validate` and `estimate` computations;
- the fixture's email sign-in (code `000000`).

The item 4 image check never reached the network.

**Evidence:** everything is in `review-round-34/`:
- `focus/d15r.mjs`: D15, repeated;
- `focus/r34.mjs`: weights, activity, support and form;
- `focus/r32.mjs`: returns and the section sweep;
- `focus/p24.mjs`, `jade25.mjs`, `af2.mjs` and `r30.mjs`: regression;
- logs in `runs-log/`.

## Part 1 · Re-checks

| # | Verdict | What I saw |
|---|---|---|
| 1 · D15 race | **PASS, 12 of 12** | **The flow:** the real flow 6 times at 1280 and 6 times under iPhone emulation (the phone ladder uses its rank sheet). Build Epic V ★2 → Mythic ★0, Continue and Review order, "Sign in to continue", then the real login page with the email code.<br>**Every run:** lands on `/login?returnTo=%2Fgames%2Fmobile-legends%2Fboosting%2Fcustom%3Fstep%3Dreview`, returns to `…/boosting/custom?step=review`, restores the same climb and shows exactly one restore notice.<br>**Disallowed returns** (signed in): `/admin`, external, `//`, traversal, `javascript:` and `/orders/{id}/secret` go to `/account`.<br>**Allowed returns:** order-section returns (help, messages, progress, payment, delivery for shop and account orders) still work. |
| 2 · weights | **The visible fix passes; the sweep is incomplete (F-1)** | "Your order is finished." on shop order 54cdc1db (overview and `/delivery`) is `h2`, 20 px, 600.<br>**Sweep:** visible text across 128 storefront and customer routes, 31 booster routes and 33 admin rail routes, at 1440. Besides default-`bolder` `strong`/`th` at 700, which draw at 600, explicit legacy rules still compute **650 or 750**; see F-1. |
| 3 · wallet activity | **PASS** | No entry shows a "Wallet activity" eyebrow: the text appears only as the h1 and the nav link. axe is clean.<br>The fixture's rows use generated kinds ("standard", "active", "open"), so the new "Refund" and "Account sale proceeds" labels for `legacy_refund` and `legacy_seller_payout` can't be seen here. Unknown kinds now show no eyebrow, as intended. |
| 4 · upload-pending Continue | **PASS** | On the custom boost's Details step at 1280 and 390, I chose an image for "Current-rank screenshot".<br>**While it's being checked:**<br>• "Finish checking or remove the selected image before continuing." shows;<br>• the summary card's "Review order" (`.selection-card-continue`) is `disabled`;<br>• the bar's "Review order" (`.selection-bar-continue`) is `disabled`.<br>Before the image, both were enabled. |
| 5 · conditional fields on Details | **Not exercisable** | MLBB's "Lane & heroes" picker has no "Single hero" option, which matches the brief's note that MLBB's published form is unaffected. The review fixture has no form that reveals a required field from an optional preference. This rests on B's tests. |
| 6 · "Manage conversation" | **PASS** | Three admin conversations at 1440 and 768: `h2.section-heading`, 16 px, 600, with 0 differences against a bare h3 in place. axe `heading-order` and `landmark-unique` are clean. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 14 admin and 6 customer records, every `?section=` tab, 1440 and 768: 220 page-views, 0 axe violations, 0 look differences. |
| Regression probe vs build 36 | No layout or money differences. The four differences are the news list's version string "1.9.42", which my money probe flags as a figure, with different trailing context. |
| Money | Champagne and tabular. |
| Jade sweep | 378 route-views, 0 hits. |
| AF2 | Unchanged at four widths. |
| D7 tables | Pass. Only the known non-data catalog list isn't sticky. |
| CLS on changed routes | 0 on the order records (round 33). The custom boost flow and the support and activity pages are unchanged in layout. |

## Findings

| ID | Repro | Fix | Severity |
|---|---|---|---|
| **F-1** · weights above 600 still compute | Build 37's sweep replaced `700/800/900/bold/bolder`, but numeric 650 and 750 in the legacy layer remain. About 25 rules across the served `identity-*`, `form-validation-*`, `list-rows-*`, `balance-*`, `controls-*`, `discounts-*` and `price-*` stylesheets.<br>**Examples (all computed above 600):**<br>• `.overview-row strong` 650 (customer overview "Review your quote");<br>• `.wallet-disclosure-title` 650;<br>• `.order-state-label` 650;<br>• fieldset legends 650;<br>• `.discount-percent` 750 ("Up to 40%");<br>• `.ui-price-off` and `.ui-offer-tag` 750;<br>• `.discount-tiles dd` 750.<br>**They draw exactly as 600:** I compared text width and pixels against the same element forced to 600 and found no difference, because the face stops at 600 and `font-synthesis` is off. So nothing visible changes. The working tree already shows `.discount-percent` at 600 in `discounts.css`, so a follow-up looks to be in progress. | Extend the sweep to any numeric weight above 600 (650, 750), or cap them through the token. | P3 |

**AGREE:** every re-check that the fixture can exercise passes, and the smoke is clean. F-1 has no visible effect and doesn't block. Item 5 can't be exercised on this fixture.
