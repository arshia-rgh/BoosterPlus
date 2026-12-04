# design-taste-frontend · Review round 4 (16 November 2026): BT-02 round 3 (final), BT-03 round 2, BT-04 round 1

**What I checked:**
- build 5 on `taste.localhost` 5301, 5302 and 5303, against the register's final specs, the owner answers (D1, D2, D13, D16) and the acceptance criteria in `implementation-plan.md`, as amended by the parent's choice of the one-column layout below 1440;
- the four viewports, plus 320, 1100, 1199, 1200, 1240, 1280, 1366, 1400, 1439, 1536, 1600 and 1920, and 1440×800 and 1920×1080 for the sticky card;
- keyboard paths and reduced motion.

**How:** headless Chromium (Playwright 1.63). DOM, style and network measurements; no physical devices.

**Evidence:** scripts in `measurements/r4-*.mjs`; output and screenshots in `r4/`.

## Verdicts

### BT-02 round 3 (final)

| Item | Verdict | Evidence |
|---|---|---|
| R-030 | **PASS** | All image requests blocked, at 390 (Light and Static), 768 (Static) and 1440. Seven routes each, 28 loads in all: home, hub, shop, boosting list, accounts list, configurator and the `epic_to_legend` package. No visible `img` with a failed load and no SVG `image` left on any of them. The 390 home "Climb" picture now shows its dotted path and frame with no icon (`r4/r030-home-climb-390-light.png`). |
| R-007 | **PASS** | Under `slow&ms=3000`, one run each on `/booster/calendar`, `/account`, three order records, `/booster`, `/support`, `/orders`, `/account/wallet` and `/booster/wallet`, at 1440, 1024, 768 and 390: CLS **0** on all 40 loads (`r4/r007.log`).<br>Through the load (150 ms samples for 10 s): the wallet slot (122 / 134 px), the account slot (96 / 116 px) and the header action group (222 / 345 px) never change width.<br>The order record's "Order details" h1 stays at one position at 390, 768 and 1440 (`r4/bt02.json`). |

### BT-03 round 2

| Item | Verdict | Evidence |
|---|---|---|
| R-048 / D2 | **PASS** | Minimum pitch: 95.2 (1024), 102.8 (1100), 112.7–130.3 (1199–1439), then 85.1 px from 1440 to 1920. 67.2 px at 768 with the tablet sizes, which D2 doesn't hold to 84. Sizes unchanged.<br>No overlap between any stop's emblem, name, ticks, end label or bar, across the far, same-family and empty states at all 14 widths. Endpoint rings measured from their `::before` / `::after` (inset −3 px): 3.1 px apart at 1440 and 1.2 px at 768 on an adjacent climb (`r4/adjacent-rings-768.png`). No sideways scroll. |
| R-049 / D16 | **PASS** | No name breaks inside a word at any of the 14 widths. "Grand- / master" breaks only at its soft hyphen, and from 1240 it fits on one line. In the 320 and 390 sheets the ten names don't intersect (`r4/phone-sheet-390.png`). |
| R-050 / PR-2 | **PASS** | Epic V → Epic I fills all five ticks jade; Epic V → Epic III fills V, IV and III and leaves II and I grey (`r4/ladder-same-1280.png`). |
| R-059 | **PASS** | At 320 and 390 both empty rows show a neutral circle and no `img`. The 320 "From" row wraps to 81 px, with no overflow (`r4/phone-empty-390.png`). |
| R-041 phone sheet | **PASS** | A bottom sheet from y = 546 to 844 (298 px), with a 16 px top radius and the page under the scrim. |
| R-046 sticky | **PASS** | From 1440 the card is sticky at `top: 136px`, clear of the game bar. Below 1440 there is a 64 px bottom bar and the card sits in the flow. |
| Configurator CLS (B's correction) | **Acceptable for now, not a FAIL** | See the judgement below. |

### BT-04 round 1

| Item | Verdict | Evidence |
|---|---|---|
| R-060 Details recap | **PASS** | "Epic V ★0 → Mythic ★2 · Edit goal", with the spoken "Your goal: Epic V, 0 stars to Mythic, 2 stars." "Edit goal" returns to Goal with the climb and "Singapore" kept. At 1440×900 the timezone field is in the first screen (top 536 px). |
| R-061 bar and card | **FAIL** | Below 1440 it passes. From 1440 the card's only Continue is out of reach without scrolling inside the card. See F-1. |
| R-062 / PR-5 placement | **PASS** | <ul><li>**Goal:** the ladder, stars, play mode, "Where you play" and both completion-hour fields, which are `required` in the fixture catalog.</li><li>**Details:** timezone, dates, instructions, "Lane & heroes" and win rate.</li><li>**Estimate on Details:** choosing "Exactly 100%" sends one `/estimate` after about 420 ms. The estimate row keeps 63 px at 1440 and 61 px at 1024 through "Updating…", and nothing animates.</li><li>**Controls:** exactly one Continue (or "Review order"), no "Price & selections" button, and "How pricing works" is a link under the estimate in the card.</li></ul> |
| R-064 / D13 | **FAIL** (package page only) | On the configurator and the package form:<ul><li>**"Where you play":** one `<select>`, seven regional optgroups (31 servers), "Choose your server…" first and "Other / not listed" last.</li><li>**Stored values:** Singapore sends `region: option_1, server: option_1`, the same pair the two fields sent in BT-01. "Other / not listed" sends `other` / `other`.</li><li>**Timezone:** a labelled text input with a 418-zone `datalist`, pre-filled "Asia/Tehran", which is searchable and keyboard-operable.</li></ul>These all PASS. But the package page (`/games/mobile-legends/packages/package_1`) still shows a second visual, a 747 × 420 character scene, below the description. R-064 says "one package visual at the top only". See F-3. The two-question fallback was not checked (no fixture catalog without a `single_parent` link). |
| R-065 review recap | **PASS** | The dialog reads "Goal Epic V ★0 → Mythic ★2", "24 hours" and "72 hours", at 1440, 1920 and 390 (`r4/bt04-review-dialog-*.png`). |
| D1 Continue | **PASS** | An early Continue on Goal (climb set, the rest empty) sends no request. It names "Choose where you play." and the two hour fields, and focuses "Where you play". At 390 that field sits at 616–664 px, above the bar's top at 780 px. |
| Money | **PASS** | The figure is champagne (`rgb(232,201,138)`) in tabular figures, in the bar and the card. Zero animations on it in any sample. Values come from the API (USD 16.00, 16.30). |

## Configurator CLS: my judgement

My measurement on build 5, three loads per width, is identical each time:

| Width | CLS |
|---|---|
| 1440 | 0.0189 |
| 1024 | 0.0241 |
| **768** | **0.0301** (not in B's list) |
| 390 | 0.0253 |

It is one shift entry at about 100 ms: `configuration-layout` moves up 51 px (425 → 374 at 1440), with the server-rendered "Preparing your form…" line as the cause (`r4/cfg-cls.json`).

**Acceptable for this round, and not a FAIL:**
- All four values are under the plan's 0.05 threshold.
- The cause predates the redesign.
- The fix is understood and scheduled.

**Two conditions:**
1. **It goes into the next build.** The whole form jumps 51 px at the moment the visitor starts reading, on every load of the main purchase page. The proposed fix is right: keep the status for assistive technology without taking space (`sr-only`, or an overlay on the disabled fieldset).
2. **The next build is measured at 768 as well,** since that width is the worst. The target is CLS 0 on all four widths, matching the rest of the workspace and the R-045 "CLS 0" intent.

## FAIL details

### F-1 · R-061: from 1440, the card's only Continue is hidden inside a scrolling card

**Repro:**
1. Open `http://taste.localhost:5301/games/mobile-legends/boosting/custom` at 1440×900 with no draft.
2. Fill the Goal step: Epic → Mythic, ★0 → ★2, Singapore, "Play on my account", 24 and 72 hours.
3. Scroll the page 400 px. Don't scroll inside the card.

**Viewports:** 1440×900, 1440×800 and 1920×1080. Screenshots: `r4/bt04-card-goal-1440x900.png`, `-1440x800.png`, `-1920x1080.png`; on Details, `r4/bt04-card-details-1440x900.png`.

**Measured** (`r4/bt04b.json`):

| Viewport | Visible card height | Card content | Continue position (page not scrolled) | Continue position (page scrolled) | Card's visible bottom |
|---|---|---|---|---|---|
| 1440×900 | 746 px | 1,132 px | 1,363–1,415 px | 1,193–1,245 px | 884 px |
| 1920×1080 | 926 px | 1,132 px | 1,363 px | 1,193 px | 1,064 px |

**Observed:**
- The card is sticky at 136 px, but its content is longer than the visible area, so it scrolls internally (`overflow-y: auto`).
- The content runs: estimate, "Price breakdown", "How pricing works", "10 of 12 answered", the full list of twelve selections, and only then Continue.
- So with the page scrolled, Continue is below the card's visible bottom on every desktop viewport tested. The step's only primary action is reachable only by scrolling a nested container, which many mouse users never discover, and the bottom bar that would carry it below 1440 doesn't exist here.

**A second symptom:** if the visitor scrolls the card to reach Continue (or tabs to it), the card keeps that inner scroll position when Details opens. In my keyboard run the Details card opened at `scrollTop` 386, with the estimate scrolled out of view and "Review order" still below the fold. So on Details the estimate can be invisible on arrival.

**Fix:**
- Order the card as: estimate (with "Price breakdown" and "How pricing works" under it), then **Continue**, then the selections list.
- Put the twelve-row list behind a closed "Your selections (12)" disclosure, or drop it: Details already shows the recap, and the review dialog lists everything.
- Then the card fits in the visible height at 1440×800, and needs no inner scroll.
- If an inner scroll remains for long answers, reset the card's `scrollTop` to 0 on step change, and keep the estimate and Continue outside the scrolling part.

**Acceptance:** at 1440×800, 1440×900 and 1920×1080, with the page scrolled to any position on Goal and on Details, the estimate figure and Continue / "Review order" are both inside the viewport without scrolling the card. On arrival on Details the card's inner scroll is 0.

### F-2 · R-044 (my round-1 miss): Details and Review share `?step=review`

My BT-03 round-1 review passed R-044 without noticing this.

**Repro:** fill Goal and press Continue. The URL becomes `…/custom?step=review`, while the stepper shows "2 Details" and the page heading is "Your boost details". Pressing "Review order" opens the review dialog, and the URL is still `?step=review`.

**Viewports:** all.

**Why it fails:** R-044's agreed text is "`?step=` matches the visible step". With the Details step called `review`:
- a shared or reloaded link and the Back button can't tell Details from Review;
- the name contradicts the visible step.

**Fix:**
- Use `?step=details` for Details and `?step=review` only while the review dialog is open (or no param for it).
- Accept the old `?step=review` on load as Details, so drafts and links still work.

**Acceptance:** Goal has no param, Details shows `?step=details`, the review dialog shows `?step=review`, and Back from the dialog returns to `?step=details`.

### F-3 · R-064: the package page shows a second, large scene picture

**Repro:** open `http://taste.localhost:5301/games/mobile-legends/packages/package_1` (the first package on the boosting list), at 1440 or 390.

**Screenshots:** `r4/package-picture-1440.png`, `r4/package-1440.png`, `r4/package-390.png`.

**Observed:**
- The page has the rank visual at the top (`.package-stage`, y = 222 at 1440).
- Below the package description, it also has a full-width `.aperture.package-detail-artwork` with `mlbb-legend-climb.webp`: an armoured character in front of a stair, 747 × 420 px at 1440 (y = 1928 at 390).
- B's report states "The package page has one visual at the top"; this second picture contradicts that.

R-064's agreed text is "one package visual at the top only". The identity rules agreed in rounds 1–3 also keep scene art off purchase pages: product pages show the product, not scenery.

**Fix:** remove `.package-detail-artwork` from the package page (`routes/package.tsx` / `package-overview.tsx`), so the rank visual at the top is the only picture. The "How it works" disclosure moves up into its place.

**Acceptance:** at 1440 and 390 the package page has exactly one visual above 60 × 60 px in `main`, and it is at the top.

## Notes (not failures)

1. **Old field labels in the summary card and the review dialog.**
   - *The card* lists "Starting rank / division", "Target rank / division", "Current stars" and "Target stars", while the ladder says "Now / Goal". B renamed the error summary and field registry to "Current rank" / "Goal rank" (BT-03 §8.1 fix 7), but the card still prints the catalog labels. If F-1 keeps the list, it should use the ladder's words.
   - *The review dialog* shows "Region Southeast Asia" and "Server / usual play location Singapore" on two lines, where the form asked one "Where you play" question. One line, "Where you play: Singapore (Southeast Asia)", would read better.
2. **Adjacent endpoint rings at 768** are 1.2 px apart. They don't overlap, but they read as touching. Two more pixels of pitch or a 2 px smaller ring inset would help. Cosmetic.
3. **"Where you play" has no `required` attribute.** The label says "(required)" and the custom check covers it, so it is functionally fine. Adding `aria-required="true"` would let screen readers announce it.

## One line per item

- BT-02 R-030: PASS (no broken image anywhere with images blocked, including the 390 home climb)
- BT-02 R-007: PASS (CLS 0 on all 40 slow loads; header slots and the order h1 hold still)
- BT-03 R-048 / D2: PASS (pitch ≥ 84 px from 1024 to 1920, no overlaps)
- BT-03 R-049 / D16: PASS (breaks only between words or at "Grand-/master"; sheet names don't collide)
- BT-03 R-050: PASS (ticks fill jade from current to goal)
- BT-03 R-059: PASS (neutral circles in the empty phone rows)
- BT-03 R-041 sheet: PASS (298 px bottom sheet)
- BT-03 configurator CLS: acceptable for now (0.019–0.030, under 0.05; the fix must ship next build, measured at 768 too)
- BT-03 R-044: FAIL, new (Details uses `?step=review`, so it can't be told apart from Review)
- BT-04 R-060: PASS
- BT-04 R-061: FAIL (below 1440 PASS; from 1440 the card's only Continue sits below a 12-row list inside a scrolling card, out of view even at 1920×1080)
- BT-04 R-062 / PR-5: PASS
- BT-04 R-064 / D13: FAIL (the select, stored values and timezone pass; the package page still shows a second 747 × 420 character scene below the description)
- BT-04 R-065: PASS
- BT-04 D1 and money: PASS
