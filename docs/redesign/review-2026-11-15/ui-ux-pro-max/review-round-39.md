# ui-ux-pro-max · Review round 39 · build 42

28 November 2026. Build 42 on `uxpro.localhost`.

**Served manifests** (`review-round-39/candidate.mjs`), matching the brief:
- storefront and moments `ae415a39`;
- admin `c2e69890`;
- booster `3e2255e5`.

**Ground rules kept:** read-only, no server touched, no GPU, every non-GET aborted.

**Evidence:** everything is in `review-round-39/`:
- `focus/r39.mjs` (`link`, `cls`, `route`), `focus/r39b.mjs` and `focus/revnav.mjs`;
- the smoke chain `smoke.sh`;
- logs in `runs-log/`;
- screenshots in `evidence/`.

## Part 1 · Re-checks

| # | Verdict | What I saw |
|---|---|---|
| 1 · section by order kind | **PASS** | I clicked "Edit or withdraw from your purchase" on each order's review (`730280b5`, `c436d51b`, `07336cbf`, `7d031e1c`) at 1440 and 390.<br>**Boost** (f188c5f3, 60860a64): lands on `/orders/{id}/progress#purchase-review`, with "Progress & sessions" current.<br>**Shop** (54cdc1db) and **account** (2beb26da): lands on `/orders/{id}/delivery#purchase-review`, with "Delivery" current.<br>**Position:** "Your purchase review" sits at top 88 under a header ending at 65 at 1440, and at 80 under 57 at 390. It's in view and clear of the header.<br>**The old `?section=progress#purchase-review` bookmark:** redirects to the same URLs with the hash kept.<br>**No Overview flash:** a per-frame sample of the current order tab shows only "none yet", then the final tab. The one "Overview" in the trace is the review record's own "Review sections" tab, before the click. Shop orders briefly keep the `/progress` path with "Delivery" already current, then replace it with `/delivery`. |
| 2 · no jump on landing | **PASS** | 24 cold loads with the hash: 4 orders × 1440, 1024 and 390 × the bookmark and the path. CLS is **0 on all 24**, and the panel lands in view and clear of the header in every one. |
| 3 · focus | **PASS** | After every click (8 of 8) and every cold load (24 of 24), focus is on `H2` "Your purchase review", not the order h1. The next Tab goes to the panel's first link, "Review revision history", which stays inside the panel and in view. My round-38 N-1 is resolved. |
| 4 · route focus elsewhere | **PASS for the build-42 change. A pre-existing hash limit is noted below (N-1).** | **Normal navigations focus the page h1:**<br>• customer `/account` → Orders and `/orders` → an order record, at 1440 and 390;<br>• storefront game → Accounts at 1440 and 390;<br>• admin `/admin` → Orders and the orders list → a record.<br>**Record section switches** (Messages, Help, Payment) focus the section content container (`tabindex=-1`), unchanged.<br>**The in-page "#wanted-accounts" link** on the Accounts page focuses the Wanted accounts `section`.<br>**The admin "View on site ↗" link** (`/admin/wanted-accounts`) is `/games/mobile-legends/accounts#wanted-accounts` with `target=_blank`. On the review servers the admin app has no portal host mapping, so the new tab opens on the admin host and shows "Page not found". That's a review-environment limit: production maps it to the storefront. I loaded the storefront destination directly instead; see N-1. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 220 page-views (14 admin and 6 customer records, every tab, 1440 and 768): 0 axe violations, 0 look differences. |
| Weights | No author weight above 600 in any of 131 served stylesheets. Everything computing above 600 is default-bolder `strong`. |
| Regression probe vs build 41 | 1 difference in 158 records: the package page's known intermittent 0.0003 shift, now 0. |
| Money | Unchanged, champagne and tabular. |
| Jade sweep | 378 route-views, 0 hits. |
| AF2 and moments | Unchanged at four widths. Only the fixture's offer start and end times differ, because the server restarted. |
| D7 tables | Pass, identical to build 41. Only the known non-data catalog list isn't sticky. |
| CLS on the changed routes | 0 on all 24 cold loads and all 8 clicks above. |

## Note (not a fix for this round)

- **N-1 · a cold load of `/games/{slug}/accounts#wanted-accounts` stays at the top.** At 1440 and 390, two runs each: the page loads at scrollY 0, focus is on `body`, and the first Tab goes to "Skip to content". The Wanted accounts section is 1,635 px down at 1440 and 3,374 px down at 390, and CLS is 0.
  - **Cause:** the list comes from a client-side fetch (`useWantedAccounts`). It isn't in the server HTML, so the browser finds no target when it scrolls to the fragment.
  - **Pre-existing:** `resale/wanted.tsx` hasn't changed since 13 November, and build 42's route-focus change doesn't run on a first load. Client navigation with this hash isn't reachable from the storefront.
  - **Who it affects:** staff following "View on site ↗" in a new tab land at the top of the Accounts page.
  - **Fix:** when the list settles and the location hash is `#wanted-accounts`, scroll the section into view, and optionally focus its heading. That is what `#purchase-review` now does.

**AGREE:** all four re-checks pass, my round-38 focus note is resolved and the smoke is clean. N-1 is pre-existing, staff-facing and P3, so it doesn't block.
