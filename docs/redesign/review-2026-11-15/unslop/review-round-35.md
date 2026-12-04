# Unslop · round 35 · build 38

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-1940ce74` / `root-Bf1fyo_a`.
- Admin: `manifest-687a6a30` / `root-D3nbonhS`.
- Booster: `manifest-4a990c14` / `root-C7oQplLL`.

**Setup:** scripts `w35.mjs`, `r35.mjs`, then `sweep35`, `ab35`, `jade35`, `done35`, `af2r35`, `d7r35` and `sec35`, all in my scratchpad. Read-only, no GPU.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | Weights | **PASS** | **Source:** `app/**/*.css` has 0 `font-weight` declarations above 600 (the 28× 650 and 5× 750 from round 34 are gone).<br>**Rendered:** I probed computed weights on all 132 sweep routes at 1440 and 390 (264 loads, all four apps). Only browser defaults compute above 600: `strong` at 700 (118 route views, including the classed `.submission-status` and `.account-money` strongs, which have no author weight) and `th` at 700 (news article table).<br>`.wallet-disclosure-title`, `.discount-percent`, `.order-card-game`, `.order-state-label`, dt, dd and legend no longer appear. The sweep and money probes show no look or text changes. |
| 2 | Completed boost without a climb | **PASS where reachable** | All four completed orders show the status card with "Your order is finished." and its reason, on 5301 and 5304 at 1440 and 390, with CLS 0:<br>• shop `54cdc1db`, account `2beb26da` and custom boost `60860a64`: 20 px / 600;<br>• climb `f188c5f3`: the rank-up block, unchanged (18 px / 400 in-block, as in earlier rounds).<br>The fixture has no completed fixed package without a climb, so that exact case is covered only by B's server run. |

## Part 2: smoke

Compared with build 37 (round 34):
- **Sweep:** 528 of 528 loads. 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01. Only the known "Continue" × 2. No text or h1 changes.
- **Section sweep:** 164 of 164 views clean.
- **Money:** 1,689 amounts over 232 loads, all champagne. The flags are identical to round 34.
- **Jade:** 0 in 104 loads.
- **AF2, moments and D7 (39 of 39):** unchanged.

## Notes

The recorded follow-ups from rounds 28–34 still stand.

**AGREE:** the weights are closed and the status card is fixed on build 38. Nothing regressed.
