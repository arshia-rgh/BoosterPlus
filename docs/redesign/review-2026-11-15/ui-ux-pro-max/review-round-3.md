# ui-ux-pro-max: review round 3 (build 4, 16 November 2026)

Scope: `implementation/round-brief-3.md`. BT-01 round 3 (R-042 only), BT-02 round 2 (the items that failed), BT-03 round 1 (Rank Ladder and Goal step), and B's three deferrals.

Read-only review on `uxpro.localhost` (5301 storefront, 5302 admin, 5303 booster), with the fixture state fresh after §14. I signed in again for each run.

Evidence is in `review-round-3/`, with the scripts in `review-round-3/scripts/`. The raw numbers are in `recheck.json`, `ladder.json` and `ladder2.json` to `ladder4.json`.

**Evidence labels**
- **Static tier (headless):** plain headless Chromium (Playwright 1.63).
- **Headless GPU (checks passed):** the motion and money runs. Each recorded rAF 121–122 in 2 s, `document.timeline` +1,000 ms, a test IntersectionObserver firing, and the renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`. No `<canvas>` was on the configurator.
- The built-in pane was not used.

**Coverage**
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2. I added 1200, 1240, 1280, 1320, 1360 and 1400 for the D2 question, and 360 for the phone sheet.
- **Keyboard:** Tab, arrows, Home, End, Enter, Space and Escape.
- **Reduced motion:** `reducedMotion: "reduce"`.

## Verdicts

| Batch | Item | Verdict |
|---|---|---|
| BT-01 r3 | R-042 interim (no estimate for a goal at or below the current rank) | **PASS** |
| BT-02 r2 | R-007 loading shifts | **PASS** |
| BT-02 r2 | R-010 admin primary label centring | **PASS** |
| BT-02 r2 | R-012 "Enable authenticator" jade primary | **PASS** |
| BT-02 r2 | R-013 standing refresh buttons (booster and customer) | **PASS** (one staff residual, note N-1) |
| BT-02 r2 | R-017 overview error and `/support` empty | **PASS** |
| BT-02 r2 | R-030 failed pictures | **PASS** (the 390 home story picture is known and fixed in source) |
| BT-02 r2 | Items passed earlier still pass | **PASS** within the scope listed in §2.7 |
| BT-03 | R-041 one ladder, no card grids, no canvas | **PASS** |
| BT-03 | R-042 (final) invalid goal kept and marked | **PASS** |
| BT-03 | R-043 equal goal | **PASS** |
| BT-03 | R-044 Continue with nothing chosen | **PASS** |
| BT-03 | R-045 live estimate on the Goal step | **PASS** |
| BT-03 | R-046 only the summary sticky at ≥ 1200 | **FAIL** (F-4: the card slides under the game bar) |
| BT-03 | R-047 long climbs keep both ends | **PASS** |
| BT-03 | R-048 fixed emblem sizes | **FAIL** at 1200–1439 (F-1, the D2 breach) |
| BT-03 | R-049 names, divisions and stars | **FAIL** (F-2: "Grandmaster" splits mid-word) |
| BT-03 | R-050 same-family climb | **PASS** |
| BT-03 | R-051 keyboard and hit areas | **PASS** |
| BT-03 | R-052 current stop never sets goal = current | **PASS** |
| BT-03 | R-053 one message, below-current stops dimmed | **PASS** |
| BT-03 | R-054 unique control names | **PASS** |
| BT-03 | R-055 / PR-3 stars | **PASS** |
| BT-03 | R-056 one design while loading | **PASS** |
| BT-03 | R-057 no camera moves | **PASS** |
| BT-03 | R-058 route follows the stops | **PASS** |
| BT-03 | R-059 empty-state prompt | **PASS** |
| BT-03 | D1 Continue "greyed out but works" | **PASS** |
| BT-03 | D2 sizes 56/72/80, stops ≥ 84 px apart | **FAIL** (F-1) |
| BT-03 | D3 Now / Goal | **PASS** |
| BT-03 | D14 same family: two rings, one line | **PASS** |
| BT-03 | D15 stars-only bar | **PASS** |
| BT-03 | D16 5 × 2 sheet, names under emblems | **FAIL** (F-2: "Grandmaster" runs into "Epic") |
| BT-03 | PR-1 layout by width | **PASS** for 1024–1199 one column (bar deferred). The ≥ 1200 split fails D2 (F-1) |
| BT-03 | PR-2 same-family geometry | **PASS** |
| BT-03 | PR-3 stars | **PASS** |
| BT-03 | PR-6 phone rows and sheets | **FAIL** (F-3: the sheet is full height, not a bottom sheet) |
| BT-03 (A) | First fill about 600 ms, once | **PASS** (618 ms) |
| BT-03 (A) | Changes about 320 ms | **PASS** |
| BT-03 (A) | Instant under reduced motion | **PASS** |
| BT-03 (A) | No replay | **PASS** |
| BT-03 (A) | Money stays still | **PASS** |
| BT-03 | Admin preview: ladder renders, no scene code | **PASS** |
| Deferral | 1024–1199 inline card and 64 px bar → BT-04 | **Accept** |
| Deferral | Stops 73–74 px apart at 1200–1279 | **Reject**: it breaks D2, over a wider band than stated; layout fix in §4 |
| Deferral | Hub and boosting list load the configurator chunk → BT-06 | **Accept** (not measured by me) |

## 1. BT-01 round 3: R-042 interim (final)

**PASS** at 1440 and 390, signed in as `maya` (`ladder3.json` → `bt01_r042`; `bt01-r042-below-1440.png`, `bt01-r042-below-390.png`).

- **Setup.** Current Mythic, goal Mythic. At 390 I set both through the From/To sheets. I filled every preference: region and server first options, completion 24/72 h, "Play on my account".
- **Current ★20 → goal ★10.**
  - 0 estimate, validate or discount POSTs in 2 s.
  - No USD in the summary or the bar.
  - The message reads "Your goal must be above Mythic, 20 stars", with "Set goal to Mythical Honor".
- **Goal ★21.**
  - Exactly one `POST …/estimate`.
  - The estimate shows (USD 65.61).

## 2. BT-02 round 2

### R-007: PASS
Slow scenario of 3,000 ms, two runs per page and width (`recheck.json` → `bt02_r007`).

| Page | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/booster/calendar` | 0.0019 | 0.0045 | 0.0045 | 0.0054 |
| `/account` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |
| Order record `…0004` | 0.0026 | 0.0054 | 0.0075 | 0.0050 |

- The two runs gave identical values.
- Every remaining source is `header-actions` (the header wallet and sign-in area), plus 0.0014 from the workspace nav at 768.
- `.overview-help` no longer shifts. Round 1 measured 0.040 from it and 0.046 in total.

### R-010: PASS
On "Send verification code" and "Verify" at 1440 and 390, the label centre equals the button centre: 720/720 and 195/195 (`bt02-r010-admin-verify-*.png`).

### R-012: PASS
Set-up dialog for `new` at 1440 and 390 (`bt02-r012-*.png`).

| State | Fill | Label | Contrast | Size | Disabled |
|---|---|---|---|---|---|
| Empty | 40% jade tint | `--text` | 5.22:1 | 48 px tall | No: `aria-disabled` absent |
| Six digits | Jade `rgb(91,227,160)` | Dark | 11.65:1 | 48 px tall | No |

In both states it reads as the dialog's one primary. Round 1 had a transparent fill at opacity 0.45 and about 3:1.

### R-013: PASS for booster and customer pages
I scanned 21 URLs at 1440 (`recheck.json` → `bt02_r013`).

- **Booster:** no Refresh control on `/booster`, its orders, calendar, wallet, earnings or notifications.
- **Customer:** no Refresh control on `/orders`, `/support`, `/account`, its wallet and sessions, `/notifications`, `/favorites`, `/availability`, `/privacy`, `/reviews` or `/sell`.
- **Round 1 failures:** "Refresh sessions" on `/booster/calendar` is gone. The finance top-up text button is now a 36 px icon.
- **Still present:**
  - "Refresh order" on the customer order record. That is R-077 (BT-08), as B says.
  - The admin icons (36 px hit area, 16 px glyph).
  - N-1 below.

### R-017: PASS
Screenshots: `bt02-r017-*.png`, at 1440 and 390.

- **`/account` error:** one card, "Your orders and messages didn't load", with one "Try again". The wallet card still reads "Balance unavailable".
- **`/support` empty:** an `EmptyPanel` with an icon, "No conversations yet" and one primary "New conversation". Search and filters are hidden.
- **`/support` error:** "We couldn't load your conversations." with "Try again". Search and filters are hidden.

### R-030: PASS
Every image request was aborted on `/`, the hub, boosting, accounts, the configurator and shop, at 1440 and 390, with a full scroll at 390 (`recheck.json` → `bt02_r030`; `bt02-r030-home-*.png`).

- At 1440, no visible broken image.
- At 390, one: `climb-640.avif` in `.story-climb-picture` on `/`, 356 px wide. The brief's addendum records this as known and fixed in source after build 4, so it is not a new FAIL. Please re-check it on build 5.
- The hub hero glyph from round 1 (F-4) is gone. Rank emblems, region flags and A's ScenePoster show their fallbacks.

### Nothing that passed has broken
I checked:
- the 21-URL refresh scan;
- CLS on three pages at four widths;
- the failed-picture scan on six routes at two widths;
- both admin sign-in steps;
- no horizontal scroll on the configurator at 768, 1024, 1180, 1200, 1240, 1280, 1440 and 390.

I did not re-run the full BT-02 round-1 matrix.

### N-1 (new, P2, staff page)
`/admin/reviews` still has a text button "Refresh reviews" (159×44, class `btn`). B's §7 says "the admin review queue keeps one `StaffRefresh`", which is the 16 px icon with an "Updated …" line, so the build and the report disagree.

Fix: use `StaffRefresh` there, as on `/admin/orders`. Screenshot: `refresh_admin_reviews.png`.

## 3. BT-03 round 1: Rank Ladder and the Goal step

### Passing items, with what I saw

**R-041**
- One horizontal ladder at every width from 768 up. Phones get From/To rows plus a 12 px mini track (354×12).
- Zero rank cards and zero `<canvas>` at every width (`ladder.json` → `geometry`).

**R-042 (final)**
- Current Mythical Glory with goal Mythic is kept as the goal and marked:
  - an amber 45° hatched stretch (`repeating-linear-gradient(45deg, rgb(242,185,90) …)`);
  - an amber ring on the goal;
  - a neutral ring on the current rank.
- The message reads "Your goal must be above Mythical Glory", with "Set goal to Mythical Immortal". That button set the goal to Mythical Immortal, 100 stars.
- Screenshots: `invalid-1440.png`, `invalid-ladder-1440.png`.

**D1**
- The Continue buttons stay `aria-disabled="true"`, `tabIndex` 0 and opacity 1. Their muted label measures 8.18:1 and 7.09:1 against their fills.
- `aria-describedby` points at the message.
- Pressing Continue (Enter) stays on Goal, sends 0 POSTs and moves focus to `#rank-climb-forward_progress-message`.
- Screenshot: `ladder-d1-continue-1440.png`.

**R-043 / R-053**
- Epic V ★0 → Epic V ★0 shows one message under the ladder, "Your goal must be above Epic V, 0 stars", with "Set goal to Epic IV".
- The summary card repeats the sentence once, which is expected.
- Warrior to Grandmaster are dimmed and `aria-disabled`. No per-stop help text is shown.
- Screenshot: `equal-1440.png`.

**R-044**
- With nothing chosen, Continue stays on Goal (URL unchanged) and sends 0 POSTs.
- Focus moves to "Choose your current rank", with an amber icon.
- Screenshot: `nothing-continue-1440.png`.

**R-045**
- Epic V ★2 → Legend, then the goal changed to Mythic: one `POST …/estimate`, 425 ms after the change.
- The amount went USD 10.00 → 16.00. The summary height stayed 370.6 px through the update.

**R-047**
- Warrior III → Mythical Immortal shows Warrior at 72 px and Immortal at 80 px, with the eight stops between at 56 px. Both ends are visible.
- Screenshot: `long-1440.png`.

**R-048**
- Sizes are fixed by role:
  - 56 / 72 / 80 px at 1024 and up;
  - 40 / 56 / 64 px at 768.
- They never change with climb length.
- The spacing is the failure, in F-1.

**R-050 / D14 / PR-2**
- Epic V ★0 → Epic I ★3 shows:
  - one 80 px emblem, with a neutral inner ring and a jade outer ring;
  - five division dots, all jade from V to I;
  - one line, "Epic V ★0 → Epic I ★3".
- No overlap between the emblem, sub-track, label and name rects.
- Accessible names: "Current: Epic V, 0 stars" and "Goal: Epic I, 3 stars".
- Screenshots: `same-family-1440.png`, `zoom-same-family.png`.

**R-051 (keyboard)**
- One Tab from the Now/Goal radios lands in the listbox "Current rank" on Warrior.
- Arrows move a roving focus (`role=option`). Home and End work.
- Enter on Epic sets Epic V and switches the radios to Goal. The listbox becomes "Goal rank", and focus stays on Epic.
- The live paragraph says "Editing your goal. Pick your goal rank." (D3: "Now / Goal".)
- Space on a dimmed stop does nothing.
- The focus ring is a 2 px solid `rgb(184,245,211)`.
- Stop hit areas are 67–111 px wide and 116–161 px tall.
- Screenshot: `ladder-keyboard-1440.png`.

**R-052**
- With current Epic V in Goal mode, clicking the Epic stop sets the goal to Epic IV, never Epic V.

**R-054**
- Unique control names: "Lower/Raise current division", "Lower/Raise goal division", "Decrease/Increase current stars" and "Decrease/Increase goal stars".
- The only repeated name on the page is "Continue" (summary card plus form). Collapsing to one Continue is BT-04's R-061.

**R-055 / PR-3**
- Ranges are in the labels: "Current stars (0–5) (required)", "Goal stars (0–24)", "Current stars (50–99)" and "Goal stars (100–10000)".
- Current stars start empty. The summary and the phone From row read "Add your current stars", and no estimate fires until they are filled.
- Goal stars show 0.
- Typing 9 for Legend V gives "Legend V has 0 to 5 stars." with `aria-invalid="true"`. The summary still says "From Legend V to Mythic, 0 stars. Add your current stars", and "9" appears nowhere in the climb or the estimate.
- Screenshot: `stars9-1440.png`.

**D15**
- Mythic ★10 → Mythic ★22 shows a 60×4 bar at `--ladder-bar: 0.5` (12 of 24 stars) and one line, "Mythic ★10 → Mythic ★22".
- Screenshot: `stars-only-1440.png`.

**R-056 / R-057 / R-058**
- One 2D design from first paint, with no poster swap and no canvas.
- No camera. Changes are a 320 ms `clip-path` fill along the track.
- The route sits on the stops.

**R-059**
- The empty ladder shows "Pick your current rank" under the Now/Goal switch.

**Phone (390, PR-6 rows)**
- The From/To rows are 354×56. Their names are "From Choose your current rank" and "To Choose your goal rank". After a pick they read "From Epic V · Add your current stars" and "To Mythic ★0".
- The sheet is a modal `<dialog>`: 5 × 2 cells, 48 px emblems, names visible at 14 px, and cells 68×90 or 68×107.
- Tab cycles Close → the radio group → the browser chrome → back. Nothing behind the sheet takes focus, which is native `showModal()` behaviour.
- Escape closes the sheet and returns focus to the From row.
- In the goal sheet with current Epic, Warrior to Grandmaster are dimmed.
- Screenshots: `ladder-sheet-390.png`, `ladder-phone-after-390.png`.

**Motion (A), headless GPU with checks passed**
- **First fill:** I restored Epic V ★2 → Legend V from a session draft, in the `configuration-draft.ts` format A used. `data-fill` went pending (99 ms) → initial (109 ms), and the stretch reached its end at 727 ms, about 618 ms after it started. It then went to `change`.
- **Reduced motion:** the initial fill completed in 34 ms, which is the next frames.
- **Later change** (Legend → Mythical Honor): computed `transition: clip-path 0.32s cubic-bezier(0.16, 1, 0.3, 1)`. It was 91% done at 89 ms and settled by about 324 ms. Under reduce the duration is `1e-05s` and the value lands at the first sample.
- **No replay:** after scrolling 2,500 px down and back, `data-fill="change"` with 0 running animations, with and without reduced motion.
- **Money:** across 30 samples at 50 ms through an estimate change, the amount and every ancestor up to the card had 0 animations. The colour was constant `rgb(238,243,236)` and the card height was a constant 370.6 px. Only the value changed (10.00 → 16.00).

**Admin preview**
- On 5302 as `owner`: Catalog → Mobile Legends → "Preview saved draft" shows the ladder with all 10 stops.
- 0 `<canvas>` elements, and no requests matching scene, three, ascent or world.
- Screenshot: `admin-preview-1440.png`.

### F-1 (P1): D2 breach. Stops are 73–82 px apart from 1200 to 1439, and adjacent ends collide

- **Repro.** `/games/mobile-legends/boosting/custom`, signed out. Choose Now → Epic, then Goal → Legend (an adjacent climb).
- **Viewports.** 1200, 1240, 1280, 1320, 1360 and 1400 wide. 1440 is fine at 85 px.

| Width | Pitch | Track | Gap between Epic (72) and Legend (80) emblems |
|---|---|---|---|
| 1200 | 73 | 733 | −2.7 px (overlap) |
| 1240 | 76 | 760 | 0 |
| 1280 | 74 | 744 | −1.6 px (overlap) |
| 1320 | 77 | — | 1.1 |
| 1360 | 80 | — | 3.8 |
| 1400 | 82 | — | 6.4 |
| 1440 | 85 | 851 | 9.1 |

- **What you see.** The rings sit outside the emblem, so at 1200–1280 the neutral current ring and the jade goal ring touch or cross. The short jade fill between them disappears (`adjacent-1200.png`, `adjacent-1280.png`). The goal label "Legend V ★0" wraps to two lines at 1200.
- **Scope.** B's deferral states only "1200–1279". The band where D2 fails is 1200–1439.
- **Fix.** See §4. Below 1440, keep the full-width ladder.

### F-2 (P2): "Grandmaster" splits mid-word on the ladder, and overflows its cell in the phone sheet

- **Repro, ladder.** `/games/mobile-legends/boosting/custom` at any width from 768 up. The stop name breaks inside the word:
  - "Grandmaste / r" at 1440 (`nothing-continue-1440.png`, `same-family-1440.png`);
  - "Grandmas / ter" at 1200 (`ladder-climb-1200.png`);
  - "Grandma / ster" at 768 (`ladder-climb-768.png`).

  This is the `overflow-wrap: anywhere` / break-word fallback. B saw the same in the admin preview and put it down to headless hyphenation. It also happens on the storefront at DPR 2 at every width.
- **Repro, phone.** At 390 and 360, open From. "Grandmaster" is 88 px wide in a 68 px (390) or 62 px (360) cell. It touches "Epic" and reads as "GrandmasterEpic" (`ladder-sheet-390.png`; `sheet.mjs` output).
- **Fix.**
  - Render the name with a soft hyphen, `Grand&shy;master`, so it can only break as "Grand- / master".
  - Set `overflow-wrap: normal; hyphens: manual` on `.rank-ladder-name` and `.rank-sheet-name`, so no other name is split mid-word.
  - In the sheet, also allow two lines in every cell (the rows are already 90–107 px tall), so "Grand-/master" sits inside its own cell.
  - Do not shrink the type below 13 px.

### F-3 (P2): the phone rank sheet is full height, not a bottom sheet (PR-6)

- **Repro.** 390×844 (and 360). Tap the From row.
- **What you see.** The dialog covers 0–844 px. Its content (title, Close and the 5 × 2 grid) ends at 265 px, which leaves about 580 px of empty panel below. The ranks are at the top of the screen, the hardest place to reach with a thumb, and there is no visible backdrop showing the page.
- **Screenshot.** `ladder-sheet-390.png`.
- **Fix.**
  - Anchor the dialog to the bottom: `margin: auto 0 0`, `inline-size: 100%`, `block-size: auto` and `max-block-size: 85dvh`.
  - Use 16 px top corner radii and safe-area bottom padding.
  - Keep the dimmed `::backdrop` visible above the sheet.
  - Keep the focus behaviour as it is.

### F-4 (P2): the sticky summary card slides under the sticky game bar at ≥ 1200 (R-046)

- **Repro.** 1440 or 1200, scroll the configurator about 900 px.
- **What you see.** The summary card sticks at `top: 88px`, but the site header (65 px) and the game bar (sticky at 64 px, 57 px tall) end at 121 px. The top 33 px of the card, its border and its radius, sit under the game bar (z-index 20). "Your boost" starts only 3 px below the bar, so the card looks cut off.
- **Screenshot.** `sticky-scrolled-1440.png`.
- **Cause.** R-046's agreed `top: 88px` assumed one 64 px header. The game bar is also sticky.
- **Fix.** `top: calc(var(--site-header-block) + var(--game-bar-block) + 16px)`, which is 137 px today. This keeps R-046's intent ("only the summary is sticky, below the chrome") and needs no owner decision.

### Notes (not FAILs)

- **N-2 (copy, P2).** The nothing-chosen error summary reads "Starting rank / division: Choose your current rank". The ladder never calls it "Starting rank / division". Use "Current rank" to match the listbox name. I saw this as visible text in the DOM; it is outside the crop of my screenshot.
- **N-3.** With the configurator at ≥ 1200, the summary card still shows a "Price & selections" button under Continue. That is BT-04 (R-061: one Continue, no sheet button).

## 4. B's deferrals

**1. The 1024–1199 inline summary card and the 64 px bar move to BT-04: accept.**
- At 1024 and 1180 the configurator is already one column. The ladder spans the full width: track 952 and 1108 px, pitch 95 and 111 px, D2 sizes.
- Nothing is sticky at the top except the site header and game bar.
- The summary is a bottom bar 78 px tall (`aside.selection-summary`, `bottom: 0`). That still misses PR-1's 64 px and the in-flow card, which BT-04 must close.

**2. Stops 73–74 px apart at 1200–1279: reject. It breaks the owner's D2.**
- D2 says "stops ≥ 84 px apart, track ≥ 760 px" at ≥ 1024. Build 4 gives 73–82 px from 1200 to 1439 (not only to 1279), and the track is 733–760 px.
- At 1200 and 1280 the adjacent current and goal emblems overlap (F-1). So this is not only a number below the line: the climb's two ends visibly collide.
- **The layout that fixes it, with no owner decision.** Keep D2's sizes and change where the 8/4 split starts.
  - **Recommended: the one-column layout up to 1439, with the 8/4 split from 1440.** This is the same full-width ladder, in-flow summary card and 64 px bar that B is building for 1024–1199 in BT-04, so it adds no new pattern. It gives a pitch of about 113 px at 1200 and 125 px at 1366. At 1440 the split measures 85 px and passes.
  - **Alternative: keep the split at 1200 but lift the ladder above it**, so the Goal card's ladder row spans the full content width and only the fields below sit in the 8/4 with the sticky summary. This keeps PR-1's breakpoint, but the sticky card then starts below the ladder, so check that the estimate stays on screen while the ladder is in use (R-046's co-location).
  - Narrowing the side column does not reach 84 px: a 9/3 split at 1200 gives about 79 px.
- **Who decides.** Either fix only moves PR-1's "from 1200" breakpoint or the ladder's place, which is a reviewer-agreed plan point. It needs the five reviewers' AGREE, **not the owner**. **Only keeping the 8/4 split at 1200 with stops below 84 px (or shrinking the emblems to fit) needs an owner decision**, because that changes D2.

**3. The hub and boosting list still load the configurator chunk; moves to BT-06: accept.**
- It is a transfer and performance issue with no visible or behavioural effect on these pages.
- I did not measure it this round, so this verdict rests on B's report.
- It must be closed before BT-06 passes.

## 5. One line per item

- BT-01 R-042 (final): PASS. ★20→★10 sends no request and shows no USD; ★21 gives one estimate, at 1440 and 390.
- BT-02 R-007: PASS. CLS ≤ 0.0075 on all three pages at four widths.
- BT-02 R-010: PASS.
- BT-02 R-012: PASS. Jade tint at 5.2:1 when empty, jade fill at 11.7:1 at six digits.
- BT-02 R-013: PASS for booster and customer. N-1: `/admin/reviews` still has a text "Refresh reviews".
- BT-02 R-017: PASS.
- BT-02 R-030: PASS. Only `climb-640.avif` at 390, known and fixed in source.
- BT-03 ladder (R-041–R-045, R-047, R-050–R-059; D1, D3, D14, D15; PR-2, PR-3; A's motion; money still; admin preview): PASS.
- BT-03 F-1 / D2 / R-048: FAIL. Pitch 73–82 px from 1200 to 1439, ends overlap at 1200–1280. Fix: one column up to 1439.
- BT-03 F-2 / R-049 / D16: FAIL. "Grandmaster" splits mid-word on the ladder and runs into "Epic" in the phone sheet. Fix: soft hyphen, `overflow-wrap: normal`.
- BT-03 F-3 / PR-6: FAIL. The phone sheet is full height with 580 px empty; anchor it to the bottom.
- BT-03 F-4 / R-046: FAIL. The sticky summary at `top: 88px` hides 33 px under the game bar; use about 137 px.
- Deferral, 1024–1199 bar to BT-04: accept.
- Deferral, 73–74 px stops: reject. It breaks D2 (band 1200–1439). Fixing it needs a reviewer AGREE on PR-1's breakpoint, not the owner; only keeping sub-84 px stops needs the owner.
- Deferral, configurator chunk to BT-06: accept (not measured).
