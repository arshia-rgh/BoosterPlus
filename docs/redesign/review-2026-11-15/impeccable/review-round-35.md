# Round 35 · impeccable · build 38

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-1940ce74` | `root-Bf1fyo_a` |
| 5302 | `manifest-687a6a30` | `root-D3nbonhS` |
| 5303 | `manifest-4a990c14` | `root-C7oQplLL` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- Evidence is in `impeccable/r35-evidence/`:
  - **Weights:** `weights35.mjs`.
  - **Order cards:** `orders.mjs`, results in `r35/orders.jsonl`.
  - **Section crawl:** `sections.mjs`.
  - **Smoke:** `smoke35.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls35.mjs`, `jade-state.mjs`.
  - **Logs:** `logs/`.

## Part 1 · Re-checks

| Item | Verdict | Evidence |
|---|---|---|
| 1. Weights | **PASS** | **Browser:** every route in the three apps (public pages plus every customer, admin and booster route), at 1440 and 390: **346 views, 0 author-styled text computing above 600.**<br>**Only exception:** the browser default `strong` (`bolder`) at 700: 178 plain `strong`s, 2 `.submission-status` and 2 `.account-money`, all `strong` elements. The face is declared `400 600`, so they draw at 600. No `th` computes above 600 any more; the earlier 650 was inherited.<br>**The elements I flagged:** `.wallet-disclosure-title`, `.discount-percent`, `.order-card-game`, `.order-state-label`, dt, dd and legend are no longer in the list.<br>**Source:** `font-weight` 601–999, `bold` or `bolder` in `app/**/*.css` gives **0** hits.<br>**Look:** the storefront pixel diff against build 37 is unchanged (below), and the shop "Your order is finished." is still 20 px at 600. |
| 2. Completed boost without a climb | **PASS** | I checked the status card on all 16 customer order records at 1440 and 390, and every one has its h2 and reason.<br>**No climb:** the completed custom boost `60860a64` now shows "Your order is finished." (20 px at 600) and "See the proof and your review.", with no rank-up block (`r35/status-60860a6.png`).<br>**Climb:** on `f188c5f3` the rank-up block ("Mythic ★0" with the card's heading and reason) is present. The 5304 moments, including this one, are identical to round 34 (below). |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | Every record section tab in the three apps at 1440 and 390, 356 views: **0** heading-order or landmark-unique failures and **0** look differences. |
| Storefront | Full-page pixel diff against build 37, 12 pages at 390 and 1440: **0 changed pixels**. No money is off-colour, 0 page errors. |
| Jade on state elements | 350 views: **0**. |
| AF2 | Home and hub at four widths: the same three plates; every plate on `--surface-2`, with no champagne and one title each. |
| Moments on 5304 | 21 of 21 views identical to round 34, with 0 errors. |
| D7 tables | 21 views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 mid-word breaks. |
| Layout shift on changed routes | **0** on all 12 changed routes on 5 of 5 cold loads: `60860a64`, `f188c5f3/progress`, `54cdc1db`, `/orders` and `/account/wallet` at 390 and 1440, and `/admin/discounts` and `/admin/coupons` at 1440. |

## Findings

None new. The recorded follow-ups from rounds 28–34, including the `/admin/support/{id}` shift at 1440, still stand.

## Verdict

The weight cap now holds in source and in every computed style, apart from the allowed `strong` default. A completed boost without a climb keeps its status card, and the climb's rank-up moment is unchanged. Everything else matches build 37.

AGREE: build 38 is done.
