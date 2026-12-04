# Unslop · round 33 · build 36

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-4518ceb7` / `root-Bf1fyo_a`.
- Admin: `manifest-991eb904` / `root-F4j2xstW`.
- Booster: `manifest-57a257bc` / `root-C7oQplLL`.

**Setup:**
- Scripts are in my scratchpad: `r33.mjs`, then `sweep33`, `ab33`, `jade33`, `done33`, `af2r33` and `d7r33`.
- Screenshots are in `screenshots/r33/`.
- axe ran with CSP bypassed in my own browser only. No GPU, and nothing was written to the fixtures.

## Part 1: "PLAYORA response"

**PASS.** I checked all 16 fixture orders. Two show a review with a PLAYORA response: `54cdc1db` (`/delivery`) and `f188c5f3` (`/progress`).

At 1440 and 390 the heading is `h2.section-heading`, 16 px / 600, line height 20.8 px, margins 16 / 16. That's the same 16 px as the record's subheads ("Shop delivery", "Shared chat and proof"), and it no longer takes the order h2 size. axe heading-order and landmark-unique are clean on both records at both widths (`response-*.png`).

I have no build-33 capture of this heading, so "unchanged from build 33" rests on these values and B's look probe (305 headings, 0 differences).

## Round 32's open items

The restore notice and the order-section returns were already checked in my round 32, on build 35, and both passed. Build 36 changes only the one heading rule above, so I didn't repeat them.

## Part 2: smoke (round 32's missing pass included)

Compared with build 34 (round 31):
- **Sweep** (`sweep33`): all four apps at four widths.
  - 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01.
  - Only the known "Continue" × 2.
  - **Text change:** only `/admin/finance/wallet-activity`, which is 16 characters shorter at every width. That's the repeated "Wallet activity" title removed in build 35. The h1s are unchanged.
- **Money** (`ab33`): 1,689 amounts over 232 loads, all champagne. The flags are identical, line for line, to round 31, including the §6.6 badges.
- **Jade:** 0 in 104 loads.
- **AF2 plates:** unchanged at four widths on home and the hub, with 0 CLS from the grid.
- **Moments:** the completed order plays and flags once; the in-progress order shows no moment and writes no flag.
- **D7 tables:** 39 of 39 views pass (13 tables at 1280, 1366 and 1440).
- **Customer order records:** the 15 order routes in the sweep are unchanged apart from fixture dates.

## Notes

The recorded follow-ups from rounds 28–32 still stand.

**AGREE:** the order-record heading is fixed on build 36, and the full smoke, including the pass I couldn't run in round 32, is clean.
