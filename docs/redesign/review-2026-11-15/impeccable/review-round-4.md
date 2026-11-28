# Impeccable: review round 4 (BT-02 round 3 final, BT-03 round 2, BT-04 round 1)

16 November 2026. Review servers on `impeccable.localhost` (5301–5303), build 5.
- **Browser.** Headless Chromium with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, with a fresh context per case. Liveness held in every timed run: timeline advancing, about 60 rAF frames a second.
- **Viewports:** 320, 390×844, 768, 1024, 1199, 1200, 1240, 1280, 1366, 1439, 1440, 1536 and 1920. Reduced motion uses `reducedMotion: "reduce"`.
- **Inputs and network:** real clicks and key presses; POST bodies recorded.
- **Evidence:** `screenshots/r4/` (`r4.json`, `r4b.json` and the PNGs).

| Item | Verdict |
|---|---|
| BT-02 R-030 Failed pictures (final) | **PASS** |
| BT-02 R-007 Loading shell (final) | **PASS** |
| BT-03 R-048 / D2 Pitch | **PASS** |
| BT-03 R-050 Same-family ticks | **PASS** |
| BT-03 R-049 / D16 Names | **PASS** at 390 and up; **FAIL** at 320 (phone sheet) |
| BT-03 R-059 Phone empty state | **PASS** |
| BT-03 R-041 Phone bottom sheet | **PASS** |
| BT-03 R-046 Sticky card under the game bar | **PASS** |
| BT-03 R-044 `?step=` matches the visible step | **FAIL** (new; found this round) |
| Configurator load CLS (B's correction) | **Acceptable for now**, with the condition below |
| BT-04 R-060 Details recap | **PASS** |
| BT-04 R-061 Bar, card, one Continue | **FAIL** (the estimate is hidden on Details at ≥ 1440; "Updating…" not same-height) |
| BT-04 R-062 / PR-5 Field placement | **PASS** (placement); the Details estimate part fails with R-061 |
| BT-04 R-064 / D13 Where you play, timezone | **PASS** |
| BT-04 R-065 Review dialog recap and plurals | **PASS** |
| Money and price behaviour | **PASS** |

## 1. BT-02 round 3 (final)

### R-030: PASS
- **Repro run:** every picture request aborted, at 390 and 768, on `/`, the hub, `/boosting`, the configurator, shop, accounts and news.
  - No visible `<img>` with `naturalWidth` 0, and no visible `svg image`.
  - The story Climb box: backdrop `data-failed="true"`, zero SVG emblems (`r030-story-390.png`, `r030-story-768.png`).
- **With pictures allowed (390):** the backdrop loads (640 px) and both emblems render with `ranks-176-v1.webp`.

### R-007: PASS
- **Measurement:** `slow&ms=3000`, sampled for 16 s until no "Loading" text was left, at 1440, 1024, 768 and 390.
- **Routes:** `/account`, the order record, `/support` and `/booster/calendar`.
- **CLS 0 everywhere**, with no layout-shift entry at all.
- **h1:** one position for the whole load on every route ("Order details" at 118 / 118 / 171 / 94 px, with the record's h2 under it).
- **Header action group:** one width from first paint to loaded: 345 / 302 / 345 / 222 px customer, 262 / 230 px booster.

## 2. BT-03 round 2

### R-048 / D2: PASS
- **Measured** on a one-step climb (Epic V ★2 → Legend V); `ladder-onestep-*.png`.

| Width | Layout | Pitch | Gap between emblems | Overflow |
|---|---|---|---|---|
| 768 | bar | 67.2 (tablet sizes 40/56/64) | 7.2 | 0 |
| 1024 | bar | 95.2 | 19.2 | 0 |
| 1199 / 1200 | bar | 112.7 / 112.8 | 36.7 / 36.8 | 0 |
| 1240 / 1280 | bar | 116.8 / 114.4 | 40.8 / 38.4 | 0 |
| 1366 / 1439 | bar | 123.0 / 130.3 | 47.0 / 54.3 | 0 |
| 1440 / 1536 / 1920 | 8/4, sticky card | 85.1 | 9.1 | 0 |

- Emblems are 56 / 72 / 80 px at every width from 1024, as D2 requires.
- The layout change agreed by all five (bar below 1440) is in place.

### R-050 / PR-2 ticks: PASS
Epic V → Epic I: all five ticks are `rgb(91,227,160)` at every width. The single emblem keeps 15–62 px clear of both neighbours (`ladder-same-768.png`, `-1200.png`, `-1440.png`).

### R-049 / D16 names: PASS at 390 and up; FAIL at 320
- **Ladder.**
  - No name breaks inside a word at any width except "Grand- / master" at its soft hyphen.
  - "Mythical Honor / Glory / Immortal" wrap between words.
  - The closest gap between neighbouring names is 8.5 px at 768 and 14.6–28.2 px elsewhere.
  - Accessible names stay plain ("Grandmaster").
- **390 sheet.** Cells 68×107, a smallest gap of 13.7 px between names, and no name outside its cell.
- **FAIL at 320 (phone sheet).**
  - Cells are 54 px wide.
  - "Mythical Honor", "Mythical Glory" and "Mythical Immortal" are wider than their cells. Their "Mythical" lines sit **1.8 px** apart, so the row reads "MythicalMythicalMythical", and "Immortal" ends 2 px from the screen edge (`phone-sheet-320.png`).
  - B quoted unslop's acceptance of at least 4 px; this misses it.
  - 320 is the plan's reflow width.
  - **Repro:** 320×844, `/games/mobile-legends/boosting/custom`, press **From**.
  - **Fix:** below 360 px, set the sheet's names to 12 px with `letter-spacing: 0`, or let a cell's name break onto a third line, so each name fits inside its cell. Then confirm at 320 that every name sits inside its cell with at least 4 px between neighbours.

### R-059 phone empty state: PASS
At 320 and 390, both rows show a 40 px circle with a 1 px `--line` stroke and no rank image. "Choose your current rank" / "Choose your goal rank" (`phone-empty-390.png`).
- **Note (not a FAIL):** at 320 the From row grows to 81 px because "Choose your current rank" wraps; the To row stays 56. Shorter copy ("Current rank" / "Goal rank" as placeholders) would keep both at 56.

### R-041 phone bottom sheet: PASS
- The sheet runs from y 546 to 844 (298 px) at 320 and 390, with a `16px 16px 0 0` radius; the page shows under the scrim above it (`phone-sheet-390.png`).
- Focus behaviour is unchanged from round 1: it starts in the group, Escape and a pick return focus to the row.

### R-046 sticky card: PASS
After 500 px of scroll at 1440 and 1920, the card's top is 136 px, 15 px under the game bar's bottom at 121.

### R-044 `?step=`: FAIL (new, found this round)
- **Repro:** at 390 or 1440, complete Goal and press **Continue**.
  - The page shows step "2 Details", but the URL becomes `?step=review`.
  - After **Review order** opens the dialog, the URL is still `?step=review`.
- R-044's final spec says "`?step=` matches the visible step". A reload or a shared link reads as review while the visitor is on Details.
- **Fix:**
  - Use `?step=details` for step 2 and `?step=review` only while the review dialog is open (or none for the dialog).
  - Accept `review` as an alias that opens Details for old links.

### Configurator load CLS (B's correction): acceptable for now
- **My measurement**, on two fresh loads per width (no scenario):

| Width | CLS |
|---|---|
| 1440 | 0.0189 |
| 1024 | 0.0274 |
| 768 | 0.0316 |
| 390 | 0.0253 |

- **The shift:** one entry at about 100 ms, `configuration-layout` moving −51 px, exactly as B describes. B didn't list 768, and it is the highest at 0.0316.
- **Verdict:** under the plan's 0.05, pre-existing since fb31bb08, and B named the cause, so it isn't a FAIL in this round.
- **Condition:** the proposed fix (keep "Preparing your form…" out of the flow, e.g. `sr-only` or overlaid on the disabled fieldset) lands in the next build, and the configurator then measures 0 at 390, 768, 1024 and 1440. If it doesn't, I'll fail it then.

## 3. BT-04 round 1

### R-060 Details recap: PASS
- At 390, 1024 and 1440 the Details step opens with "Epic V ★0 → Mythic ★2" and an "Edit goal" button.
- The spoken version reads "Your goal: Epic V, 0 stars to Mythic, 2 stars."
- "Your timezone" is in the first screen at every width (top 536–643 px).
- **Edit goal** returns to "1 Goal" with "Current: Epic V, 0 stars", "Goal: Mythic, 2 stars" and "Where you play: Singapore" kept (`details-*.png`).

### R-061 bar, card, one Continue: FAIL
- **What passes.**
  - **Bar:** 64 px from first paint at 390 and 1024 (and 1199–1439), with 8 px safe-area padding at the bottom, flush to the viewport.
  - **Estimate:** champagne `rgb(232,201,138)` with tabular figures.
  - **Continue:** exactly one at every width; no "Price & selections"; "How pricing works" is a link to `#how-pricing-works`.
  - **Early Continue** with nothing chosen focuses "Choose your current rank". With only the climb set:
    - it focuses "Where you play (required)" and lists "Choose where you play." plus the two hour fields;
    - it sends no request and stays on Goal;
    - the focused field's bottom (664 at 390, 496 at 1024) is above the bar's top (780, 704) (`early-390.png`).
  - **From 1440:** the card is sticky at 136 px.
- **What fails (1): on Details, the estimate is not visible at 1440 and up.**
  - The sticky card scrolls internally (`scrollHeight` 1132 against `clientHeight` 710–926).
  - It arrives on Details already scrolled down: `scrollTop` 386 at 1440, 422 at 1536, 206 at 1920.
  - So the price figure sits above the card's visible area from the moment Details opens. While the visitor changes a preference, they see the selection list and "Review order", but never the figure or its "Updating…" (`details-card-1440.png`, `details-updating-1440.png`).
  - PR-5, as amended and closed: "On Details the estimate stays visible (summary card or bottom bar) and recalculates … a changed figure is never shown without that state". Here the figure isn't shown at all.
  - **Repro:** at 1440×900, complete Goal (Epic V ★0 → Mythic ★2, Singapore, 24/72 h) and press **Continue**. Check the card: no USD figure is in view, and changing the win-rate preference updates nothing you can see.
- **What fails (2): "Updating…" is not the same height.**
  - On Details the price block (`.configuration-price`) shrinks from 194 to 150 px at 1024 and 1440, and from 157 to 113 px at 390, for the whole of "Updating…", then grows back.
  - At 390 the in-flow card goes 1069 → 1001 px, so everything below it moves.
  - At 1440 the guidance line under the list changes length ("Checking your current selections…" against the two-line "Your provisional estimate is shown here…"), and the visible rows jump 24 px.
  - R-045's "same-height Updating…" held on Goal in round 3 (370.6 px), but not here.
  - **Repro:** on Details, delay `/estimate` (or use `slow`) and change the win-rate preference; measure `.configuration-price`.
- **Required fix.**
  - Make the card's top part (estimate, its status line and the step's button) a fixed header of the sticky card, with the selection list as the only scrolling region. Or put the list behind a "Your selections" disclosure on Details.
  - Reset the list's scroll to the top when the step changes.
  - Keep the price block's height (figure, status and any breakdown) through "Updating…" by reserving the same rows or a skeleton of the same height, at every width.
  - Give the guidance a fixed one-line slot.

### R-062 / PR-5 field placement: PASS (the Details-estimate part fails with R-061)
- **Goal** holds: ranks and stars, "How would you like to play?", "Where you play (required)" and the earliest and latest completion hours (both `required` in the fixture, so on Goal by rule).
- **Details** holds: timezone, preferred dates, instructions and screenshot, then "Your preferences" with Lane & heroes and the win-rate preference.
- **Estimate on Details:** a preference change there sends exactly one estimate request after the debounce. Its visibility and height are covered under R-061.

### R-064 / D13 Where you play and timezone: PASS
- **Where you play.** One select, "Where you play (required)":
  - seven optgroups in catalog order (Southeast Asia … Oceania), with 31 servers, then "Other / not listed";
  - Singapore submits `region: option_1, server: option_1`;
  - "Other / not listed" submits `region: other, server: other`, the catalog's existing pair;
  - the payload keys are the same ten as before;
  - it is keyboard-operable as a native select.
- **Timezone.** A text input named "Your timezone", pre-filled with the device zone ("Asia/Tehran"), with a 418-entry zone list and typing to filter. The stored value is plain text as before, which matches the field's `short_text` type.
- **Note:**
  - The Details summary card and the review dialog still label the answers "Region" and "Server / usual play location", and the card uses "Starting rank / division" and "Target rank / division".
  - Use "Where you play" (showing "Singapore · Southeast Asia") and "Current rank" / "Goal rank" there too, so the words match the form.
  - Copy only; not a FAIL.

### R-065 review dialog: PASS
- The configurator review dialog shows "Goal · Epic II ★1 → Mythic ★1".
- Hours read "1 hour" and "24 hours", and the estimate reads "USD 12.40" (`review-1440.png`).

### Money and price behaviour: PASS
- `getAnimations()` on the price figure and its ancestors was 0 in every sample on Goal and Details. This round measured without reduced motion; round 3 covered reduced motion on Goal.
- Each change sent one estimate request, and figures came only from the API (USD 16.30, 12.40).
