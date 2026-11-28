# ui-ux-pro-max: review round 4 (build 5, 16 November 2026)

Scope: `implementation/round-brief-4.md`, covering three batches:
- BT-02 round 3, the final round (R-030, R-007);
- BT-03 round 2 (R-048/D2, R-049/D16, R-050, R-059, R-041 sheet);
- BT-04 round 1 (R-060, R-061, R-062/PR-5, R-064/D13, R-065).

It also judges B's configurator CLS correction.

This is a read-only review on `uxpro.localhost` (5301 storefront, 5302 admin, 5303 booster). I signed in fresh for each run.

Evidence is in `review-round-4/`, with the raw numbers in `r4.json` and `r4b.json` and the scripts in `review-round-4/scripts/`.

**Evidence labels**
- **Static tier (headless):** plain headless Chromium (Playwright 1.63).
- **Headless GPU (checks passed):** the money and motion runs. They recorded rAF 122 in 2 s on ANGLE Metal (Apple M4 Pro).

**Coverage**
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2.
- **Ladder widths:** also 1100, 1199, 1200, 1240, 1280, 1366, 1439, 1536, 1600 and 1920.
- **Phone sheet widths:** also 320 and 360.
- **Keyboard:** Tab through the Goal step, Enter on Continue, Escape on the sheet.
- **Reduced motion:** `reducedMotion: "reduce"`.

**Re-check after the server restart (19 November).** All three FAILs reproduce on the restarted servers with fresh fixture state (`scripts/recheck4.mjs`):
- F-1: at 320 the sheet cells are 54 px, and the bottom-row name gaps are 10.8, 1.8 and 1.9 px.
- F-2: "Mars/Olympus" still reaches the review dialog.
- F-3: `mlbb-legend-climb.webp` still renders inside the package-info disclosure panel.

## Verdicts

| Batch | Item | Verdict |
|---|---|---|
| BT-02 r3 | R-030 failed pictures, 390 home Climb | **PASS** |
| BT-02 r3 | R-007 header slots, nav counts, order-record h1 | **PASS** |
| BT-02 r3 | Items passed earlier still pass (R-010, R-012, R-013 + N-1, refresh scan) | **PASS** |
| BT-03 r2 | R-048 / D2: pitch ≥ 84 px with no overlap, 1200–1920 | **PASS** |
| BT-03 r2 | R-049 / D16: names break only between words or at "Grand-/master"; sheet cells don't collide | **PASS** at 360 and 390. **FAIL** at 320 (F-1) |
| BT-03 r2 | R-050 same-family ticks jade | **PASS** |
| BT-03 r2 | R-059 390 empty state | **PASS** |
| BT-03 r2 | R-041 / PR-6 phone bottom sheet, 298 px | **PASS** |
| BT-03 r2 | R-046 sticky card under the chrome (my round-3 F-4) | **PASS** |
| BT-03 | B's configurator CLS correction | **Acceptable for now**, not a FAIL, with conditions (§3) |
| BT-04 | R-060 Details recap | **PASS** |
| BT-04 | R-061 64 px bar, one Continue, card in flow / sticky, no "Price & selections", early Continue | **PASS** |
| BT-04 | R-062 / PR-5 field placement and the Details estimate | **PASS** (note N-1) |
| BT-04 | R-064 / D13 "Where you play" | **PASS** |
| BT-04 | R-064 timezone, pre-filled searchable | **FAIL** (F-2: any text is accepted) |
| BT-04 | R-064 one package visual at the top only | **FAIL** (F-3: a second art picture inside "Included in this package") |
| BT-04 | R-065 review recap and plurals | **PASS** (note N-2) |
| All | Money and price unchanged; the estimate never animates | **PASS** |

## 1. BT-02 round 3 (final)

### R-030: PASS
Every image request was aborted, with a full scroll on each route (`r4.json` → `r030`).

**With images blocked**
- Routes: `/`, the hub, boosting, the configurator, accounts and shop, at 390 and 1440.
- No visible broken `<img>` (`naturalWidth` 0) on any route.
- No `svg image` element on any route.
- The failed frames carry `data-failed`, so the frame stays and the glyph is hidden.
- 390 home: no rank emblems, and the Climb backdrop is hidden inside its frame (`r030-home-climb-390-blocked.png`).

**With images loading**
- At 390 both story emblems render from `ranks-176-v1.webp` (`r030-home-climb-390-ok.png`).

### R-007: PASS
I used the slow scenario (3,000 ms), ran until loaded plus 15 s, and recorded every layout-shift entry (`r4.json` → `r007`).

| Page | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/account` | 0 | 0 | 0 | 0 |
| `/orders` | 0 | 0 | 0 | 0 |
| `/support` | 0 | 0 | 0 | 0 |
| Order record `…0004` | 0 | 0 | 0 | 0 |
| `/booster` | 0 | 0 | 0 | 0 |
| `/booster/calendar` | 0 | 0 | 0 | 0 |

- None of these runs recorded a layout-shift entry. Round 3's remaining 0.002–0.0075 from `header-actions` is gone.
- **Order record h1:** sampled every 250 ms once styles applied, the visible "Order details" h1 stays at y = 171 (768) and y = 94 (390) for the whole 14 s, through the skeleton and the loaded record (`r4b.json` → `orderH1`).

### Nothing that passed has broken
- **Refresh scan:** no Refresh control on 8 customer pages and 5 booster pages.
- **`/admin/reviews`:** my round-3 N-1 is fixed. It has one 36×36 "Refresh" icon button with a 16 px glyph and "Updated just now" (`admin-reviews-1440.png`).
- **R-010:** label centre 195 = button centre 195 at 390.
- **R-012:** the empty-state tinted jade primary, 48 px.

I did not re-run R-017 this round.

## 2. BT-03 round 2

### R-048 / D2: PASS
I measured an adjacent climb (Epic V → Legend), a far climb (Warrior → Mythical Immortal), the top adjacent climb (Glory → Immortal) and a same-family climb, at every width (`r4.json` → `ladderGeom`). Screenshots: `ladder-adjacent-{768,1200,1280,1439,1440,1920}.png`.

| Width | Layout | Pitch (px) | Track (px) | Ring-to-ring gap, adjacent ends |
|---|---|---|---|---|
| 1024 | One column | 95.2 | 952 | 13.2 |
| 1100 | One column | 102.8 | 1,028 | 20.8 |
| 1199 | One column | 112.7 | 1,127 | 30.7 |
| 1200 | One column | 112.8 | 1,128 | 30.8 |
| 1240 | One column | 116.8 | 1,168 | 34.8 |
| 1280 | One column | 114.4 | 1,144 | 32.4 |
| 1366 | One column | 123.0 | 1,230 | 41.0 |
| 1439 | One column | 130.3 | 1,303 | 48.3 |
| 1440 | 8/4 split, sticky card | 85.1 | 851 | 3.1 |
| 1536 | 8/4 split, sticky card | 85.1 | 851 | 3.1 |
| 1600 | 8/4 split, sticky card | 85.1 | 851 | 3.1 |
| 1920 | 8/4 split, sticky card | 85.1 | 851 | 3.1 |

- Ring-to-ring gap is the gap between emblems minus each ring's 3 px (`inset: -3px`).
- At 768 the tablet sizes (40/56/64) give a pitch of 67.2 and a 1.2 px ring gap. D2's ≥ 84 px applies from 1024.
- No overlap between any emblem, name, end label, tick or bar of neighbouring stops.
- No sideways scroll at any width.
- Sizes are 56/72/80 at 1024 and up.
- At 1440 and up the two rings sit 3 px apart. That is tight but clear, and it matches what I passed at 1440 in round 3.

### R-049 / D16: PASS at 360 and 390, FAIL at 320
- **Ladder.** Every name breaks only between words. The one break inside a word is "Grand-/master" at its soft hyphen. Word-level range checks find no other split at any width from 768 to 1920 (`r4.json` → `splits`).
- **Sheet at 360 and 390.** All ten names stay inside their cells and none touch (`sheet-390.png`).
- **Accessible names stay plain.** The radios carry `aria-label` with the catalog name, for example "Grandmaster".

### R-050: PASS
On Epic V → Epic I with current stars still empty, all five ticks are `data-on` and `rgb(91,227,160)`, at 1440 and 768 (`same-family-1440.png`, `same-family-768.png`).

### R-059: PASS
At 320, 360 and 390 both empty phone rows show a 40 px neutral circle with a 1 px `rgb(42,66,55)` stroke and no `<img>` (`phone-empty-390.png`).

### R-041 / PR-6 sheet: PASS
- **Shape:** a bottom sheet from y = 546 to 844 (298 px) at 320, 360 and 390, with a 16 px top radius.
- **Backdrop:** `rgba(3,10,7,0.72)`, with the page visible above the sheet.
- **Cells:** 54–68 × 107 px.
- **Focus:** focus moves into the sheet. Escape closes it and returns focus to the From row.
- **After picking:** the rows read "From Epic V · Add your current stars" and "To Mythic ★0", and the mini track is 12 px.
- Screenshots: `sheet-320.png`, `sheet-360.png`, `sheet-390.png`, `phone-picked-390.png`.

### R-046 (my round-3 F-4): PASS
- From 1440 the card is sticky at `top: 136px`. The game bar ends at 121 px, so the card sits 15 px below it.
- The card's height is capped at the viewport with `overflow-y: auto` (748 px at 900).
- Screenshot: `bt04-card-sticky-1440.png`.

### F-1 (P2): at 320 px the three "Mythical" names in the phone sheet run into each other

- **Repro:** 320×844, `/games/mobile-legends/boosting/custom`, tap the From row.
- **What you see:** the cells are 54 px wide, and "Mythical" is wider than its cell. "Mythical Honor", "Mythical Glory" and "Mythical Immortal" overflow their cells, and their first words sit about 1–2 px apart. The bottom row reads as one run, "Mythical Mythical Mythical", which is below the ≥ 4 px name gap B's acceptance uses.
- **Why it matters:** 320 CSS px is the WCAG 1.4.10 reflow width. 360 and 390 are clean.
- **Screenshot:** `sheet-320.png`, bottom row.
- **Fix:** below 360, either:
  - set the sheet names to 13 px and reduce the grid's column gap so each cell gets at least 60 px; or
  - let the sheet use a 4 × 3 grid at that width (fixed 5 × 2 at ≥ 360, as D16 asks).

  The first keeps D16's 5 × 2 everywhere and needs no owner decision.
- B's `phone.txt` reports "hits: 0" at 320. That checks overlapping boxes, not the visual gap.

## 3. B's configurator CLS correction: acceptable for now, not a FAIL

My numbers, two runs each with identical results (`r4.json` → `configCls`):

| Width | CLS |
|---|---|
| 1440 | 0.0189 |
| 1024 | 0.0241 |
| 768 | 0.0301 |
| 390 | 0 |

B didn't report 768. At 390 I measured 0 where B measured 0.025, probably because of the mobile emulation.

- **Cause.** There is one shift at about 92–106 ms, and it is the one B describes. The server HTML puts `<p role="status">Preparing your form…</p>` (27 px, plus its margin) above the form. Hydration removes it, so `.configuration-layout` moves up 51 px (y 425 → 374) (`config-nojs-1440.png`).
- **Why it is acceptable for now:**
  - It predates the redesign (fb31bb08).
  - It is a single shift in the first ~100 ms, before anyone can interact.
  - It is below the plan's 0.05 and Web Vitals' "good" 0.1.
  - No money or price moves with it.
- **Conditions.**
  - B's proposed fix (keep the status for assistive technology but take it out of the flow: `sr-only`, or overlay it on the disabled fieldset) lands in the next build, and the configurator then measures 0 at all four widths.
  - If it does not, I would mark it FAIL at the next round, because every other route is already at 0.
  - With JavaScript off, the "Preparing your form…" text must still be visible to sighted users.

## 4. BT-04 round 1

### R-062 / PR-5 field placement: PASS
Per `r4.json` → `bt04` at all four widths:

- **Goal** holds the ladder, play mode ("How would you like to play?"), "Where you play" and the earliest and latest completion hours, all required.
- **Details** holds timezone, preferred dates and times, additional instructions, the optional current-rank screenshot, "Lane & heroes" and the win-rate preference.

That matches the closed rule: required estimate fields on Goal, optional preferences on Details.

**Details estimate**
- Choosing "Above a percentage" and typing 60 sends one `POST …/estimate`, 403 ms (1440) and 414 ms (390) after the last keystroke.
- The price row keeps its height: 39 px in the bar at 390 and 193.8 px in the card at 1440. It runs 0 animations.
- The figure stayed USD 16.30 in this fixture, so I did not catch "Updating…" at my 70 ms sampling. B's `behave.json` shows it at the same height.

### R-061 bar, card and Continue: PASS
- **Below 1440** (390, 768, 1024; B's evidence adds 1200 and 1439):
  - one `.selection-bar`, 64 px tall and stuck to the bottom;
  - safe-area padding (`calc(var(--space-2) + env(safe-area-inset-bottom))`);
  - "Estimate" plus the figure, with one 44 px Continue (`selection-bar-continue`);
  - the full card sits in the flow after the step's fields (`position: static`).
- **From 1440:** no bar. The card is sticky at 136 px, with one 52 px Continue (`selection-card-continue`).
- **Details:** the same button reads "Review order".
- **No duplicates:** exactly one Continue on every step and width, no "Price & selections" button, and "How pricing works" is a link to `#how-pricing-works`.
- **Estimate figure:** champagne `rgb(232,201,138)`, `tabular-nums`, weight 600. It is 16 px in the bar (10.15:1) and 24–32 px in the card (8.79:1). Screenshot: `bar-390.png`.
- **Early Continue, nothing chosen:** focus goes to "Choose your current rank", with 0 requests.
- **Early Continue, climb set:**
  - focus goes to the "Where you play" select;
  - the summary reads "Check the highlighted details before continuing: Where you play: Choose where you play. Earliest preferred completion (hours): Enter a value. Latest preferred completion (hours): Enter a value.";
  - 0 requests.

  The focused field ends above the bar at every width (390: 664 vs bar top 780; 768: 798 vs 960; 1024: 496 vs 704). Screenshot: `bt04-early-390.png`.
- **Keyboard:** I tabbed through the whole Goal step at 390, 768 and 1024. No focused control was covered by the bar, except "How pricing works" at 390, whose bottom edge sits 1 px under the bar top.
- **Reduced motion:** the bar keeps 64 px and runs no animation through a goal change, with or without `reduce`.

### R-060 Details recap: PASS
- Details opens with "Epic V ★0 → Mythic ★2 · Edit goal", spoken as "Your goal: Epic V, 0 stars to Mythic, 2 stars."
- "Edit goal" returns to Goal with every answer kept: the climb, stars 0 and 2, and Where you play `option_1`. Focus goes to the step heading "Your goal and estimate", at all four widths.
- Screenshot: `bt04-details-390.png`.

### R-064 / D13 "Where you play": PASS
- One required select with the placeholder "Choose your server…".
- 30 servers in 7 regional `optgroup`s: Southeast Asia 11, Eastern Europe / Central Asia 2, Europe, Middle East & Africa 3, East Asia 4, Americas 4, South Asia 4, Oceania 2.
- "Other / not listed" (`other`) is last.
- Singapore sends `"region":"option_1","server":"option_1"`, and Other sends `"region":"other","server":"other"`. The stored values are unchanged (`r4.json` → `bt04b`).
- The package page uses the same select (7 groups).

### R-065 review dialog: PASS
- The Goal row reads "Epic V ★0 → Mythic ★2".
- Plurals are right:
  - "24 hours" and "72 hours" for 24/72;
  - "1 hour" and "1 hour" for 1/1, with "Epic V ★1 → Mythic ★1";
  - Review dialog screenshot: `bt04-review-1440.png`.
- Opening it sends only `POST …/validate`.

### F-2 (P2): the timezone box accepts any text (R-064 "searchable select")

- **Repro:** 390 or 1440. Fill Goal and Continue to Details. In "Your timezone", replace "Asia/Tehran" with "Mars/Olympus" and press "Review order".
- **What you see:** no error. The review dialog lists "Your timezone: Mars/Olympus" and the request goes to staff.
- **What is right:** the box is pre-filled with the device zone and suggests 418 IANA zones (`<input type=text list>`), which covers "pre-filled" and "searchable".
- **Why it fails:** R-064's agreed spec is a *select*. A select cannot take a zone that does not exist, and an invalid zone breaks the scheduling this field exists for.
- **Screenshot:** `details-tz-invalid-390.png`, `details-tz-invalid-1440.png`.
- **Fix:** keep the input and datalist, which keeps the stored plain text, and add one check: on blur and on Review order, the value must be in `Intl.supportedValuesOf("timeZone")`. If it isn't, show "Choose a time zone from the list" with `aria-invalid`, and focus the field. An empty value stays as the catalog's `required` flag decides.

### F-3 (P2): the package page shows a second art picture (R-064 "one package visual at the top only")

- **Repro:** 1440 or 390, `/games/mobile-legends/packages/epic_to_legend`.
- **What you see:** under the top stage visual (747×467 at y = 222), the open "Included in this package" disclosure holds a full-width `figure.aperture` of `mlbb-legend-climb.webp` (the armoured knight). It is 747×420 at y = 1229 on 1440, and 358×201 at y = 1998 on 390.
- **Why it fails:** that makes two large art pictures on a purchase page, while R-064 agreed one, at the top.
- **Screenshots:** `pkg-second-visual-1440.png`, `pkg-1440.png`, `pkg-390.png`.
- **Fix:** remove the aperture figure from the package-info disclosure, and keep the text of "Included in this package". If the art is wanted, it is the top visual already.

### Notes (not FAILs)

- **N-1 (report vs build).** B's report says "Arriving on Details sends no request". On build 5, Continue sends `validate`, then about 30–50 ms later a second `estimate` with the same answers, at 390 and 1440. The figure doesn't change, so nothing visible moves, but it is a redundant request. Either drop it, or correct the report.
- **N-2 (copy, P2).** The in-flow card's answer list still says "Starting rank / division" and "Target rank / division". The card and the review dialog list "Region" and "Server / usual play location" as two rows, while the form asks one "Where you play" question. Suggested labels: "Current rank" and "Goal rank", and "Where you play: Singapore (Southeast Asia)". Round-3 N-2 was fixed only in the error summary.
- **N-3.** Below 1440 the in-flow card is 1,065 px tall at 1024 and 1,094 px at 390, with the full answers list. That is per spec, but on a phone it pushes "How pricing works" about two screens below the fields. Consider collapsing the answers list behind its "10 of 12 answered" line.
- **N-4.** At 320 the From row grows to 81 px because its text wraps. Rows are 56 px at 360 and 390.
- **N-5.** The early-Continue inline messages for the hour fields say only "Enter a value." The summary names the fields, so it passes. "Enter the earliest completion, in hours" would read better.

## 5. One line per item

- BT-02 R-030: PASS. No broken image or `svg image` on six routes at 390 and 1440 with images blocked; both 390 story emblems render when they load.
- BT-02 R-007: PASS. CLS 0 with no shift entry on six pages at four widths; the order-record h1 stays fixed.
- BT-02 regressions: PASS. Refresh scan clean; `/admin/reviews` now the 16 px icon; R-010 and R-012 hold.
- BT-03 R-048 / D2: PASS. Pitch 95–130 px below 1440 and 85.1 px from 1440 to 1920; no overlap; no sideways scroll.
- BT-03 R-049 / D16: PASS at 360 and 390 ("Grand-/master" only). FAIL at 320: the "Mythical" names run together (F-1).
- BT-03 R-050: PASS. Ticks are jade with stars empty.
- BT-03 R-059: PASS. Neutral 40 px circles.
- BT-03 R-041 / PR-6 sheet: PASS. 298 px bottom sheet; focus and Escape correct.
- BT-03 R-046: PASS. Card sticky at 136 px, 15 px under the game bar.
- B's configurator CLS (0.019–0.030): acceptable for now; it must reach 0 next build or it becomes a FAIL.
- BT-04 R-060: PASS.
- BT-04 R-061: PASS. 64 px bar and one Continue; card in flow below 1440 and sticky from 1440; early Continue names the missing answers and focuses the first.
- BT-04 R-062 / PR-5: PASS. One extra estimate request on arriving at Details (N-1).
- BT-04 R-064 / D13 Where you play: PASS. Stored values unchanged.
- BT-04 R-064 timezone: FAIL (F-2). "Mars/Olympus" accepted; validate against the IANA list.
- BT-04 R-064 package visual: FAIL (F-3). Second knight picture inside "Included in this package".
- BT-04 R-065: PASS. Recap and plurals right.
- Money: PASS. Champagne tabular figures, no animation, same height through updates.
