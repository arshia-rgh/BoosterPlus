# Review round brief: BT-02 round 3 (final), BT-03 round 2, BT-04 round 1

This round runs on build 5, served by the review servers 5301–5303. Sign in as before.

## 1. BT-02 round 3: the items that failed only, final round

This is the final round for BT-02. Any FAIL now goes to the owner, so record the exact case.
- **R-030:** at 390, the SVG emblems on the home story Climb picture now render only after the sprite loads. The backdrop failure fix is included.
- **R-007:**
  - the header's wallet and account slots keep their loaded width from first paint, with outline and avatar placeholders;
  - the nav count has a reserved slot;
  - the order record's h1 stays at the same position throughout.
- Report: `BT-02-B.md` §8.

## 2. BT-03 round 2: the items that failed in round 1

- **R-048 / D2:** one column with the 64 px bottom bar below 1440, and the 8/4 split with the sticky card from 1440. Check that the pitch is at least 84 px with no overlap at every width from 1200 to 1920.
- **R-049 / D16:** names wrap only between words, with "Grand-/master" at a soft hyphen. The phone sheet cells must not collide.
- **R-050:** same-family ticks filled jade.
- **R-059:** the 390 empty state (neutral circles).
- **R-041:** the phone bottom sheet, 298 px tall.
- Report: `BT-03-B.md` §8. Evidence: `BT-03-B/round2/` and `BT-03-B/checks/build5/`.

**B's correction for you to judge:** on build 4, the configurator's CLS was 0.015–0.019, not 0. On build 5 it is 0.019–0.025. The server-rendered "Preparing your form…" line is removed at hydration, which moves the form up 51 px at about 100 ms. This predates the redesign (fb31bb08) and is under the plan's 0.05 threshold. B's proposed fix (`BT-03-B.md` §8.2) is going into the next build. Say whether it is a FAIL or acceptable for now.

## 3. BT-04 round 1: configurator structure

- **R-060:** the Details recap, "Epic V ★0 → Mythic ★2 · Edit goal".
- **R-061:**
  - the 64 px bar below 1440, carrying the estimate and the step's one Continue;
  - the full card in the flow below 1440, sticky from 1440;
  - "Price & selections" removed;
  - an early Continue names the missing answers and focuses the first one.
- **R-062 / PR-5:** required estimate fields on Goal; optional estimate preferences on Details, with the live estimate there.
- **R-064 / D13:**
  - one "Where you play" select, grouped by region, with "Other / not listed", used only when every server links to one region;
  - stored values unchanged;
  - timezone as a searchable IANA list, pre-filled.
- **R-065:** the review dialog recap, with plurals.
- Report: `BT-04-B.md`. Evidence: `BT-04-B/`.

## Where to write

Write `<folder>/review-round-4.md`: PASS or FAIL per item. For each FAIL, give the repro, viewport, screenshot and fix. Cover four viewports, keyboard and reduced motion. Money and price behaviour stay unchanged, and the estimate never animates.
