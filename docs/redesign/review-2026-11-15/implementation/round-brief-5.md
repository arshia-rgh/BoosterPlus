# Review round brief: BT-03 round 3 (final), BT-04 round 2, BT-05 round 1

This round runs on build 6, served by the review servers 5301–5303. Sign in again: the fixture state may be fresh.

## 1. BT-03 round 3: the items that failed only, final round

This is BT-03's final round. Any FAIL goes to the owner, so record the exact case.
- Phone rank sheet names at 320 and 360: the names must fit their cells with no collision.
- The `?step=` address must match the visible step:
  - Goal has no parameter;
  - Details is `?step=details`;
  - the review dialog alone is `?step=review`;
  - Back closes the dialog;
  - reload, old links and Back/Forward always agree.
- Report: `BT-03-B.md` §9.

## 2. BT-04 round 2: the items that failed

- **R-061 from 1440:**
  - the card order is estimate → "How pricing works" → action → status slot → closed "Your selections";
  - the card is 450 px, with the estimate and the action in view on Goal and Details;
  - the card returns to scroll 0 on each step change.
- **"Updating…" holds the same height (R-045).**
- **The package page has one visual.**
- **The timezone accepts only real IANA zones,** with an inline error and focus otherwise.
- **The configurator CLS is 0** (the earlier condition from unslop, impeccable and threejs).
- Report: `BT-04-B.md` §7. Evidence: `BT-04-B/round2/`.

## 3. BT-05 round 1: the home page

- Every BT-05 R item in the plan, against `register.md`.
- The owner's D4 (yes, a quiet row of service links), D5 (no "from" line), D6 (the headline "Rank boosts, diamonds and accounts for Mobile Legends.") and C-1 (the example climb), with the scroll story and its scenes removed.
- **Explicit question for you (`BT-05-B.md` §1).** The estimate endpoint requires region, server and the two hour fields, so for MLBB the hero can never show a price. B built option A: the hero ladder with steppers, no price, no "from" line, and "Build this climb" carrying the pair. Option B would put Where you play and the hours in the hero; option C would drop the steppers and the price element. Answer A, B or C with a reason. A split goes to the owner.
- **Measured against build 5:**
  - the home page as a whole fell from 1.1 MB to 469 KB, with main-thread time from about 2 s to 0.3–0.44 s;
  - the initial transfer rose 41–73 KB, because the hero ladder now loads up front;
  - CLS is 0 and the LCP is the h1.

  Judge whether that trade is acceptable.
- A's OA-1 retargeted checks (money: no motion on any price or amount; lifecycle: no 3D on `/`, `/games` or `/terms`) PASS on build 6. Check them in `BT-05-A.md` and `BT-05-A/final-build6/`, including the script diffs and the numeric audit.
- Report: `BT-05-B.md` and `BT-05-A.md`.

## Owner decisions since round 4 (don't fail these)

- **The header Games menu keeps its 64 × 64 game art.** This owner decision overrides R-001 and R-039 for that menu only.
- **Retired pictures stay in the public folders.**
- **Package pages and cards ignore pictures bundled under `/catalog-assets/`.** This lands in a later batch.

## Not in build 6

The new assets (emblems, shop pictures, Accounts card, app icons, share image) go into the next build.

## Where to write

Write `<folder>/review-round-5.md`: PASS or FAIL per item. For each FAIL, give the repro, viewport, screenshot and fix. Cover four viewports, keyboard and reduced motion.
