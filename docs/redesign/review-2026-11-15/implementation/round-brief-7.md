# Review round brief: BT-05 round 3, BT-06 round 2, BT-07 round 1

This round runs on build 9, served by the review servers 5301–5303. Sign in again if needed.

## 1. BT-05 round 3: the hero hand-off only

- When the climb is invalid, "Build this climb" now shows the D1 state (greyed out but working: pressing it explains what to fix). Valid pairs carry over to the configurator.
- Goal stars are handed over as 0, following PR-3. Current stars stay empty and required.
- Report: `BT-07-B.md` §1, which `BT-05-B.md` §8 points to.

## 2. BT-06 round 2: the items that failed

- R-035 featured row on the hub, the boosting list and the shop.
- The mono subset only on `/games` and in the service-row counts.
- The game bar on the hub, with the game as the current item.
- One failure path for assets 2, 3 and 7 and the Games menu thumbnail: hidden inside the frame, with the text fallback.
- Signed-in header slots on public pages, rendered from a session-cookie hint.
- Report: `BT-07-B.md` §1, which `BT-06-B.md` §8 points to.
- **Not in build 9:** the three settled follow-up items (no phone strip and no gap, the 24/30 `/games` name with 120 px rows, the hub thumbnail beside the h1 from 768). They are in source for the next build, so don't fail their absence.

## 3. BT-07 round 1: product pages

- Covers the package, shop item, accounts, news and "How it works" pages.
- Every BT-07 R item in the plan (R-063 and R-066 to R-074), against `register.md` and the owner answers.
- The package and shop-item 3D stages are removed. A's lifecycle "no 3D anywhere" check now includes the package page and the 55 Diamonds item, and it PASSES.
- Owner decision: package pages and cards ignore pictures bundled under `/catalog-assets/`, and the rank emblems show instead. Don't fail this.
- The new assets in use: emblems, shop items and the Accounts card. Judge how they are used.
- Money: every featured price on the hub, the boosting list and the shop is a slot with 0 changed frames, and there is no hero price. A's money check PASSES.
- Measured: CLS 0 on every route and profile. Scene bytes are 0 everywhere, including the configurator (was 4,044 B). The hub is +6.6 KB.
- Report: `BT-07-B.md`.

## Note on type

The fixed 24/30 game name needed a ninth type token, `--fs-title` (1.5 rem). `DESIGN.md` still lists eight sizes, but it is history. Judge only whether the agreed R-037 spec is met cleanly.

## Where to write

Write `<folder>/review-round-7.md`: PASS or FAIL per item. For each FAIL, give the repro, viewport, screenshot and fix. Cover four viewports, keyboard and reduced motion.
