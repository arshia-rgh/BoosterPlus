# ui-ux-pro-max · Review round 40 · build 43

28 November 2026. Build 43 on `uxpro.localhost`.

**Served manifests** (`review-round-40/candidate.mjs`, checked at the start and again after the reconnect), matching the brief:
- storefront and moments `f48641f4`;
- admin `133662d7`;
- booster `c7d54f86`.

**Ground rules kept:** read-only, no server touched, no GPU, every non-GET aborted. Client navigations to a new path with a hash used the app's own router (`__reactRouterDataRouter.navigate`), as a Link would, because no storefront link reaches them.

**Evidence:** everything is in `review-round-40/`:
- `focus/r40.mjs` (`wanted`, `review`, `route`, `triage`), `focus/navcls.mjs`, `focus/selects.mjs` and `focus/jade-retry.mjs`;
- `smoke.sh` and `rerun.sh`;
- logs in `runs-log/`;
- screenshots in `evidence/`.

**A note on load:** the machine was heavily loaded mid-round (load average about 11, with other reviewers' browsers running). It caused one regression-probe page-load timeout, one click timeout in my #purchase-review run and three jade page-load timeouts. I kept those runs as `*-attempt1*` and re-ran each part alone once the load fell. The verdicts below come from the clean runs.

## Part 1 · Re-checks

| # | Verdict | What I saw |
|---|---|---|
| 1 · AL1, #wanted-accounts arrival | **PASS** | **Cold** `/games/mobile-legends/accounts#wanted-accounts`, 2 runs each at 1440, 1024 and 390:<br>• the section lands at top 144 (136 at 390) under the sticky header ending at 65 (57); the game bar isn't sticky, and the gap is the section's scroll margin;<br>• the h2 "Wanted accounts" is in view;<br>• focus is on `SECTION#wanted-accounts`, and the next Tab goes to "Sell your account" inside it;<br>• exactly 1 scroll (0 → 1491, 1507 and 3238);<br>• CLS 0 on all 6 loads.<br>**Real clicks:** hub → the Accounts service, which focuses the h1 "Mobile Legends accounts", then "Wanted accounts ↓". The same landing and focus on the section at all three widths. CLS 0 (it's a smooth scroll unless motion is reduced).<br>**Client navigation** from the hub to `/games/mobile-legends/accounts#wanted-accounts`: lands and focuses the same way, with 1 scroll. Its 0.25–0.32 CLS comes from the page swap at about 25 ms, sourced from `game-post-statistics`. It's identical with and without the hash, and a real click to `/accounts` marks the same shift as input (`hadRecentInput`), so it counts as 0. The arrival adds nothing. |
| 2 · #purchase-review unchanged | **PASS, 32 of 32** | **Click** from each review at 1440 and 390, and **cold** loads of the bookmark and path forms at 1440, 1024 and 390.<br>**Landing:** boost orders (f188c5f3, 60860a64) land on `/progress`, and shop (54cdc1db) and account (2beb26da) orders on `/delivery`, with the right tab current.<br>**Position:** the panel is at 88 under 65 (80 under 57 at 390).<br>**Focus:** `H2` "Your purchase review".<br>**Scrolling:** exactly 1 scroll every time. CLS 0.<br>**Observation, not a finding:** during the heavily loaded attempt, one click trace (60860a64 at 1440) briefly showed "Overview" current on the `/progress` path before "Progress & sessions". It didn't recur in the 32 clean loads, or in round 39's. |
| 3 · route focus elsewhere | **PASS** | **Normal navigations focus the h1:**<br>• `/account` → Orders, `/orders` → a record and game → Shop, at 1440 and 390;<br>• admin `/admin` → Orders and the list → a record.<br>**A missing fragment** (`/orders#no-such-target`, `/games/mobile-legends/news#nope`, by client navigation): focus is on `body` at 0.6 s and on the page h1 at 3 s, after the 2 s wait. A cold load of a missing fragment keeps the browser default (`body`). |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | 220 page-views (14 admin and 6 customer records, every tab, 1440 and 768): 0 axe violations, 0 look differences. |
| Weights | No author weight above 600 in any of 131 served stylesheets. Everything computing above 600 is default-bolder `strong`. |
| Regression probe vs build 42 | Re-run alone; all 158 records completed. 5 tiny differences: the known intermittent 0.0002–0.0003 hub and home shifts are absent this time, and with them the hub's first row sits 1 px higher. No money or layout change. |
| Money | Unchanged, champagne and tabular. |
| Jade sweep | 378 route-views, 0 hits. 375 came from the sweep, and the 3 load-timed-out pages were re-run at both widths. |
| AF2 and moments | Plates unchanged at four widths. Only the hub's intermittent 0.0014 header shift at 1024 is absent this run. |
| D7 tables | Pass, identical to build 42. |
| CLS on the changed routes | 0 on all 6 cold #wanted loads, 3 clicks and all 32 #purchase-review loads. |

## Triage items

- **The custom boost's "Your goal" region on phones:** nothing seen.
  - **Where:** `/games/mobile-legends/boosting/custom` and `?paused=1`, at iPhone 390 emulation, 390×900 and 360×780, 3 runs each (18 loads).
  - **Result:** exactly one visible `section` named "Your goal", visible in 92–119 ms at top 463 and 322 px tall, CLS 0, and no horizontal overflow.
  - **Not reproduced:** the spec's own mocked catalog and draft restore (`isolate()`), so a fixture or timing cause in that harness isn't ruled out.
- **The admin shop order's "Action" select at 768:** not reachable here.
  - **Where:** none of the five shop orders on the review fixture (`/admin/orders/{id}?section=fulfillment`) has an "Action" select at 768, and `/admin/manual-delivery` is "We can't find that page" on this fixture.
  - **Why:** the spec reaches it through its own synthetic supplier mocks.
  - **What I did check:** those pages at 768 have no horizontal overflow (scrollWidth 768).

**AGREE:** AL1 passes cold and by click with focus on the section, #purchase-review is unchanged, route focus and the missing-fragment fallback are correct, and the smoke is clean. Nothing is open from me.
