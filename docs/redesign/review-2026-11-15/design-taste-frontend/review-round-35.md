# Design Taste · round 35 · build 38

**AGREE.** The weights sweep is now complete in source and in every rendered app. Completed orders all show their status card or rank-up block, and the smoke is unchanged.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-1940ce74` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-687a6a30` / `root-D3nbonhS`;
  - booster 5303: `manifest-4a990c14` / `root-C7oQplLL`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. GET-only except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: [r35.mjs](measurements/r35.mjs), [r35-b.mjs](measurements/r35-b.mjs) and the `r35-*.mjs` smoke copies;
  - outputs: `r35/`.

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · weights | **PASS** | Details below. |
| 2 · completed boost without a climb | **PASS (as far as the fixture reaches)** | Details below. |

**Weights (item 1):**
- **Source:** `frontend/app/**/*.css` has 0 declarations of `font-weight` between 601 and 999, or `bold` or `bolder` (it had 35 on build 37).
- **Rendered:** on 23 public, customer, admin and booster pages at 390 and 1440, the only text computing above 600 is `strong` at 700, the browser's `bolder` default, including `.submission-status`. No authored element computes above 600.
- **The elements I flagged in round 34** now compute 600 or less:
  - `.wallet-disclosure-title` 600;
  - `.discount-percent` 600;
  - `.order-card-game` 600;
  - the `/account` dt and dd 600 or 400;
  - legends 400 or 600.
- **On screen:** round 34 showed these draw identically at 600, so nothing looks different.

**Completed boost without a climb (item 2):** every completed order of Maya's, at 390 and 1440:
- **Eligible climb f188c5f3:** its rank-up block is unchanged (`.rank-up-text` "Your order is finished." at 18 px / 400, "Mythic ★0").
- **Ineligible completed boost 60860a64** (a custom boost with a case): the order-status-banner shows h2 "Your order is finished." at 20 px / 600, with the reason "See the proof and your review."
- **Shop item 54cdc1db and account 2beb26da:** the same banner.
- **No card is missing.**
- **Limit:** the fixture has no completed fixed-package boost, which is the exact case the server run found. The nearest case, a completed boost that shows no rank-up block, now renders its card.

## Part 2 · Smoke

- **Section sweep:** 0 violations in 234 views (heading-order, landmark-unique, empty-heading and page-has-heading-one).
- **The 128-route money and jade sweep** is identical line for line to round 34: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Cold loads:** 400 loads; maximum CLS **0.0013**, down from 0.0088 on the support thread in every round since 26. 0 overflow, errors or 5xx.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.

**AGREE:** the redesign is done, apart from the recorded follow-ups.
