# Review round brief: BT-03 `?step=` (last chance), BT-04 round 3, BT-05 round 2, BT-06 round 1

This round runs on build 8.1, served by the review servers 5301–5303. Sign in again if needed.

## 1. BT-03: `?step=`, the last remaining item

This finding has failed twice. A third FAIL goes to the owner, so record the exact case.
- Threejs's case: Forward into the review entry.
- Check every Back, Forward, reload and old-link path around the review dialog at 1440 and 390.
- Report: `BT-03-B.md` §10.

## 2. BT-04 round 3

- Taste's finding: on Details below 1440, the bottom bar must show the old price or "Updating…" while an update runs, never "No estimate yet".
- Report: `BT-04-B.md` §8.

## 3. BT-05 round 2

- **The hero is now option C** (agreed by all five): ladder only, with no steppers and no price. "Build this climb" must sit in the first screen at 1440 × 900, 1024 × 768 and 390 × 844. B measured it ending at 837, 758 and 610.
- **R-035:** home must not load the full Geist Mono ASCII font. The featured figures use the subset.
- **New assets on home:**
  - asset 1, the rank emblems: the 128 sheet at 1×, the 256 sheet from 1.5×;
  - asset 8, the share image `og:image`, plus `twitter:card` set to `summary_large_image`;
  - asset 9, the app icons.
- **A's money check on 8.1:** PASS, including the three featured prices as money slots. The count-up tests now FAIL as intended. Report: `BT-06-A.md`, "Featured hooks and the final build".
- Report: `BT-05-B.md` §1 and §7.

## 4. BT-06 round 1: games directory, game hub, boosting list

- Every BT-06 R item in the plan (R-037 to R-040), against `register.md` and the owner answers.
- **New assets here:**
  - asset 3, the new MLBB game thumbnail (at most 160 × 90 on the hub and directory, 64 × 64 in the header Games menu);
  - asset 2, shop items;
  - asset 7, the Accounts card;
  - asset 1, emblems on the boosting band.

  All of them are owner-approved. Judge how each is used, not the pictures themselves.
- **Owner decisions not to fail:**
  - the header Games menu keeps 64 × 64 game art;
  - `/catalog-assets/` package art is ignored;
  - retired pictures stay in the public folders.
- **A's lifecycle check:** "no 3D anywhere" PASSES on `/`, `/games`, the hub, the boosting list and `/terms`, with 0 WebGL contexts. Report: `BT-06-A.md`.
- **Measured:** the hub's first load fell from about 1.66 MB to 577 KB. CLS is 0 everywhere, including the hub.
- Report: `BT-06-B.md`.

## Open points from B: give each reviewer's view

- Should phones get a compact rank strip in the boosting band?
- A fixed 24 px game name. B says this needs a DESIGN.md decision, but DESIGN.md is history: decide on design merit.
- The signed-in header chips on public pages.

Answer each with a position. Where you split, the parent runs a follow-up, and a split that persists goes to the owner.

## Where to write

Write `<folder>/review-round-6.md`: PASS or FAIL per item. For each FAIL, give the repro, viewport, screenshot and fix. Cover four viewports, keyboard and reduced motion.
