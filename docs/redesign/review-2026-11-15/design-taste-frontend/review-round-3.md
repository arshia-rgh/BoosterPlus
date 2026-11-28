# design-taste-frontend · Review round 3 (16 November 2026): BT-01 round 3, BT-02 round 2, BT-03 round 1

**What I checked:**
- B's build 4 on `taste.localhost` 5301, 5302 and 5303, with a fresh fixture after environment §14;
- against the register's final specs, the owner answers (D1–D3, D14–D16), the plan's acceptance criteria and PR-1, PR-2, PR-3 and PR-6;
- at 1440×900 (DPR 2), 1024×768, 768×1024 and 390×844 (DPR 2), plus 1199, 1200, 1240, 1279, 1280, 1366, 1400, 1420, 1536 and 1920 for the stop pitch;
- keyboard paths and reduced motion.

**How:**
- Headless Chromium (Playwright 1.63).
- The fill-timing checks ran with the GPU flags. Liveness (environment §10) was recorded with each run: rAF 62 per second, `document.timeline` +1,017 ms per second of wall time, the test IntersectionObserver fired. No `<canvas>` is expected on the Goal step any more.
- This was a headless run, not physical-device testing.

**Evidence:**
- scripts: `measurements/r3-*.mjs`, plus the reused `bt02-*` scripts;
- output and screenshots: `r3/` (`ladder.json`, `phone.json`, `estimate.json`, `motion.json`, `pitch.json`, `misc.json`, `bt02-items.json`, `r007.json`).

## Verdicts

### BT-01 round 3 (final)

| Item | Verdict | Evidence |
|---|---|---|
| R-042 interim | **PASS** | With every required preference filled (region, server, play mode, 24 and 72 h), Mythic ★20 → ★10 sends no request and shows no USD at 1440 or 390. The summary reads "Your goal must be above Mythic, 20 stars". ★20 → ★20 does the same. ★21 sends exactly one `/estimate` and shows USD 5.35. (`r3/estimate.json` `r042_1440`, `r042_390`; `r3/r042-final-below-1440.png`, `-390.png`.) |

### BT-02 round 2

| Item | Verdict | Evidence |
|---|---|---|
| R-007 | **PASS** | Under `slow&ms=3000`, three runs each for `/booster/calendar`, `/account` and three order records (overview, a paid boost, and `?section=progress`), plus one run each for `/booster`, `/support`, `/orders`, `/account/wallet` and `/booster/wallet`. CLS is at most 0.0075 at 1440, 1024, 768 and 390, and every remaining shift comes from the header's wallet and sign-in area (`r3/r007.log`). The calendar went from 0.09–0.53 to 0.0019–0.0054, and `/account` from 0.046 to 0.0026–0.0075. |
| R-010 | **PASS** | Admin "Send verification code" and "Verify": the label centre equals the button centre (720 / 720 at 1440, 195 / 195 at 390); `display: grid` (`r3/r010-admin-verify-*.png`). |
| R-012 | **PASS** | Empty code: a jade tint with the `--text` label, opacity 1. Six digits: the jade fill with the dark label. Full width, 510 / 358 × 48 px. Enter sends one verify and opens "Save your recovery codes" (`r3/bt02-r012-new-*-6fresh.png`). |
| R-013 | **PASS** | No control naming "refresh" on `/orders`, `/account/wallet`, `/notifications`, `/support`, `/sell`, `/account`, `/booster`, `/booster/orders`, `/booster/wallet`, `/booster/calendar` or `/booster/earnings`. A focus event after 31 s refetches `/orders` once. Staff `/admin/orders`, `/admin/support` and `/admin/finance` show the 16 px icon with "Updated just now" (tooltip "Updated 16 Nov, 04:54"), and no text Refresh button. |
| R-017 | **PASS** | `/account` under `error`: "Your orders and messages didn't load", one "Try again", no request-ID line (the fixture sends none). `/support` under `empty` at 1440 and 390: no search, no Filters, a 40 px icon, "No conversations yet", one action. `/support` under `error`: no search or Filters. |
| R-030 | **FAIL (narrow)** | Everything B and A fixed holds: with images blocked, no broken image on the hub, shop, boosting list, accounts list or configurator, on Light or Static tier, at 1440 or 390. The home 390 "Climb" backdrop (`climb-640.avif`) still shows the glyph on build 4: recorded as **known, fixed in source** (round-brief addendum; I read the `story.tsx` diff). But the same chapter's two rank emblems, SVG `<image>` elements drawing `ranks-176-v1.webp`, also show the broken-image icon, and B's source fix does not cover them. See F-1. |
| Earlier passes (R-008, R-009, R-011, R-015, R-016, R-026) | **PASS, no regression** | Re-run on build 4 (`r3/bt02-items.json`):<ul><li>wallet chip "USD 65.61" with the 6 px champagne dot and the split accessible name;</li><li>script-focused h1 without a ring;</li><li>notification rows unchanged: 56 px, one link, 8 px jade unread dot, one "Mark all read";</li><li>no duplicate titles;</li><li>hash changes make no wallet request.</li></ul> |

### BT-03 round 1

| Item | Verdict | Evidence or reason |
|---|---|---|
| R-041 ladder (layout, switch, phone) | **FAIL** | The core works: ten stops, no grids, no canvas, the "Now / Goal" radiogroup switches to Goal and announces "Editing your goal. Pick your goal rank.", and the track names its mode. Three defects:<ul><li>rank names break mid-word (F-2);</li><li>the phone sheet runs "Grandmaster" into "Epic" (F-2);</li><li>the empty phone rows show the Mythical Immortal emblem before anything is chosen (F-4).</li></ul> |
| R-042 final (P0) | **PASS** | Current Mythical Glory, goal Mythic: <ul><li>the goal stays, with an amber ring and an amber hatched stretch (`rank-ladder-invalid`, 170 × 8 px at 1440);</li><li>"Your goal must be above Mythical Glory" plus a "Set goal to Mythical Immortal" button that fixes it in one press;</li><li>the summary drops the climb;</li><li>Continue is `aria-disabled="true"` and focusable; pressing it does not advance, sends zero requests and puts focus on the message.</li></ul>Same at 1440, 1280, 1200, 1024 and 768. |
| R-043 equal goal | **PASS** | Epic V → Epic V: one message under the goal (the summary repeats it, which is the summary's job), with Warrior to Grandmaster dimmed and no repeated text. |
| R-044 nothing chosen | **PASS** | Continue stays on Goal, focus goes to "Choose your current rank", zero `/estimate`. |
| R-045 live estimate | **PASS** | One `/estimate` 398 ms after the last change. With the response delayed 1.5 s, the summary card holds 371 px through "Updating…" (CLS 0). The figure is the API's; no animation on it. |
| R-046 sticky | **PASS** | From 1200, only `.selection-summary` is sticky (`top: 88px`), apart from the site chrome. At 1199 the page is one column. |
| R-047 long climb | **PASS** | Warrior III → Mythical Immortal shows both ends and all ten stops at the same sizes as a one-step climb. |
| R-048 sizes (D2) | **FAIL** | 56 / 72 / 80 and 40 / 56 / 64 are correct. But the stop pitch is below D2's 84 px at every width from 1200 to about 1420, not only 1200–1279, and the current and goal emblems of a one-step climb overlap at 1200 and 1280. See F-3; this also answers the brief's question. |
| R-049 names, divisions, stars | **FAIL** | Both ends show family, division and stars as text, and the sr-only "Your climb" list is right. But "Grandmaster" breaks mid-word ("Grandmaste / r", "Grandmas / ter") at every width from 1200 to 1920 and at 768. F-2. |
| R-050 same family (PR-2, D14, D15) | **FAIL** | One 80 px emblem (64 at 768), a neutral inner ring, a 2 px jade outer ring and the one line "Epic V → Epic I ★3" all match. But none of the five division ticks is filled jade: all are `--line` grey (`rgb(42,66,55)`). PR-2's closed wording requires V to I filled. At 1200 the jade ring also intersects the next stop's emblem. The D15 stars bar is right: 60 × 4 px with 30 px jade for ★10 → ★22 of 24. F-5. |
| R-051 pointer and hit areas | **PASS** | Each stop is an `option` of at least 67 × 116 px (73 × 132 at 1200); no drag. |
| R-052 current endpoint | **PASS** | In Goal mode, activating the current family (Master IV) sets the goal to Master III, never to the current rank. |
| R-053 disabled help text | **PASS** | Dimmed stops carry no extra visible or accessible text. |
| R-054 unique names | **PASS** | "Current division" and "Goal division" labels; "Lower current division", "Raise goal division", "Current stars (0–5)" and "Goal stars (0–5)". The stop names are unique. |
| R-055 / PR-3 stars | **PASS** | <ul><li>Ranges come from the catalog, in the labels ("Current stars (50–99)" for Mythical Glory).</li><li>Current stars start empty, with no `/estimate` until valid, and "Add your current stars" shows on Goal and on the phone From row.</li><li>Goal stars show 0.</li><li>Typing 9 shows "Epic V has 0 to 5 stars.", the summary never says "9 stars", and nothing is posted.</li></ul> |
| R-056, R-057, R-058 | **PASS** | No stage, poster swap, camera or painted stair on the Goal step: a flat 2D ladder of sprite emblems. |
| R-059 empty | **PASS at ≥ 768** | Ten idle stops with "Pick your current rank". On the phone, see F-4. |
| D1 Continue | **PASS** | Dimmed, `aria-disabled`, focusable, explains itself. |
| D3 "Now / Goal" | **PASS** | |
| D16 phone sheet 5 × 2 | **FAIL** | The grid is right: 5 × 2, 48 px emblems, 68 × 90 cells, jade selected ring. Escape closes and returns focus to the row; picking returns focus too. But the names collide (F-2). |
| Motion (A) | **PASS** | <ul><li>Changes run on `clip-path 0.32s cubic-bezier(0.16,1,0.3,1)` and settle by about 320 ms after the switch.</li><li>Under reduce, 1e-05 s: one step.</li><li>The money element and its parents up to the card have 0 animations throughout, and the figure goes "USD 10.00" → "Updating…" → "USD 16.00" with no count-up.</li><li>The 600 ms first fill on a restored climb, and no replay after scrolling, rest on A's in-situ evidence (`BT-03-A.md`); I didn't build a restored draft myself.</li></ul> |
| Admin preview | **PASS (B's evidence)** | I didn't re-drive the catalog editor. B's screenshot shows the ladder, and the boundary check reports no scene code in admin or booster. |

### B's deferrals

| Deferral | Acceptable? | Reason |
|---|---|---|
| 1024–1199 inline summary card and the exact 64 px bar → BT-04 (R-061) | **Yes** | One column with the bottom bar already holds the estimate and Continue. The full card and the exact bar height are R-061's. |
| Stops 73–74 px apart at 1200–1279 | **No** | See F-3: it is 73–84 px from 1200 to about 1420, with overlap at 1200 and 1280. This breaks D2 as the owner chose it. A layout change fixes it, so no owner decision is needed. |
| Hub and boosting list loading the configurator chunk → BT-06 | **Yes** | It costs +4.1 KB on two routes, with no visible or behavioural effect. BT-06 already owns those routes. |

## FAIL details

### F-1 · R-030: the home "Climb" chapter's SVG rank emblems show broken-image icons (backdrop: known, fixed in source)

**Repro:**
1. Block image requests (Playwright `context.route(/\.(avif|webp|png|jpe?g)/, abort)`, sparing `/brand/`).
2. Open `http://taste.localhost:5301/` at 390 × 844.
3. Scroll to the "Climb" chapter ("Pick where you are and where you want to be.").

**Viewport:** 390, on Light and Static tier. Screenshot: `r3/r030-home-climb-390.png`.

**Observed:**
- The 356 × 356 backdrop `climb-640.avif` (`.story-climb-picture`) shows the glyph. This is the case in the round-brief addendum: **known, fixed in source**. B's `story.tsx` diff adds `onError`, a mount check and `data-failed` to that `<img>`. It is not counted as a FAIL here.
- **Still failing:** inside the same `.story-climb-picture`, two SVG `<image>` elements draw the rank sprite `ranks-176-v1.webp` (about 254 × 25 px boxes, the current and goal emblems on the dotted track). Each shows the broken-image icon at the track's centre. They are not `<img>` elements, so neither B's `RankEmblem` fix nor the new backdrop fix reaches them.

**Fix:** either works.
- Give those SVG `<image>` elements the same failure path: `onError` on `<image>` sets a failed flag that hides it; the dotted track and the text stay.
- Or let the backdrop's `data-failed` hide the whole `.story-climb-picture` when any of its pictures fails.

If the parent confirms the chapter is deleted in BT-05 before any release, recording the deferral in BT-02's report is acceptable instead; under the addendum it can't pass silently.

**Acceptance:** with images blocked, no visible `img` or SVG `image` with a failed load on `/` at 390 after scrolling the whole page, and no broken-image icon in the screenshot.

### F-2 · R-049 / R-041 / D16: rank names break mid-word, and collide in the phone sheet

**Repro:** open the configurator at any width from 1200 up, or at 768, and look at the fourth stop.

**Viewports:** every width from 1200 to 1920, plus 768; not at 1024 or 1199 (95–113 px pitch). Screenshots: `r3/ladder-empty-1440.png`, `r3/crop-same-1200.png`, `r3/pitch-overlap-1280.png`, `r3/phone-sheet-current-390.png`, `r3/phone-sheet-goal-390.png`.

**Observed:**
- "Grandmaster" wraps as "Grandmaste / r" (1440), "Grandmas / ter" (1200, 1280) and "Grandmast / er" (768). `r3/pitch.json` lists it as broken mid-word at every width from 1200 up.
- In the phone sheet, "Grandmaster" overflows its 68 px cell and runs into the next name: "GrandmasterEpic". Its emblem is also pushed right of the column.

D16 requires the names visible under the emblems; a split or merged name is not legible.

**Fix:**
- Stop names at `--fs-micro` (13 px) with `overflow-wrap: normal` (no `anywhere` or `break-word`).
- Insert a soft hyphen in the label ("Grand&shy;master"), so the only break is "Grand- / master".
- In the sheet, give each cell `min-inline-size: 0` and centre the name, so a long name wraps inside its own cell instead of widening the column.

Multi-word names ("Mythical Honor") keep wrapping at the space.

**Acceptance:** at 1200, 1280, 1440, 768 and 390 (sheet), no rank name has more lines than words, except "Grand- / master" at the soft hyphen, and no name's box intersects a neighbouring cell's name.

### F-3 · R-048 / D2: stops closer than 84 px from 1200 to about 1420, with overlapping emblems

**Repro:** open the configurator, choose Epic (Now), then Legend (Goal). Measure the stop centres.

**Measured** (`r3/pitch.json`):

| Width | Pitch | Gap between the current (72) and goal (80) emblems |
|---|---|---|
| 1199 | 112.7 px (one column) | 37 px |
| 1200 | 73.3 px | **−3 px (overlap)** |
| 1240 | 76.0 px | 0 px |
| 1279 | 78.6 px | 3 px |
| 1280 | 74.4 px | **−2 px (overlap)** |
| 1366 | 80.1 px | 4 px |
| 1400 | 82.4 px | 6 px |
| 1420 | 83.7 px | 8 px |
| 1440 and wider | 85.1 px | 9 px |

The 1280 drop is the gutter step from 32 to 64 px. Screenshots: `r3/pitch-overlap-1280.png`, `-1366.png`.

**Does it break D2?** Yes.
- The owner chose "56 / 72 / 80 px desktop, … emblems ≥ 84 px apart" with no width qualifier.
- B's "for a track of 760 px or more" comes from impeccable's round-3 wording, not from the owner's answer.
- The defect covers the most common laptop widths (1280, 1366, 1400), not a narrow band.
- At 1200 and 1280 the two endpoint emblems, the most important pair on the ladder, touch or overlap.

**Fix (layout only, no owner decision needed):**
- From 1200, take the ladder out of the 8-column and give it its own full-content-width band at the top of the Goal step.
- Keep PR-1's 8/4 split, with the sticky summary card at `top: 88px`, for everything below the ladder: stars, divisions, preferences.
- The track is then about 1,100 px wide at 1200 (pitch about 110), and 1,312 px at 1440 (about 130), so D2 holds at every desktop width and the names get room. That also removes most of F-2 on desktop.

If B prefers to keep the ladder inside the 8-column, the only other way to hold D2 is to start the 8/4 split at 1440 and keep one column (with the R-061 bar) up to 1439. That changes PR-1's closed 1200 breakpoint, so it would need the parent's or the owner's agreement. I recommend the band.

**Acceptance:** at 1200, 1280, 1366, 1400 and 1440, every stop centre is ≥ 84 px from the next, and the current and goal emblems (with rings) never intersect. Repeat for the same-family drawing (F-5).

### F-4 · R-059 / PR-6: the empty phone rows show a real rank emblem

**Repro:** open the configurator at 390 with no draft.

**Viewport:** 390. Screenshot: `r3/phone-empty-390.png`.

**Observed:** both "From · Choose your current rank" and "To · Choose your goal rank" show the Mythical Immortal emblem (`data-rank="immortal"`). A real rank emblem in an empty slot reads as a choice already made, and as the top rank at that.

**Fix:** while a side is empty, show a neutral 48 px placeholder in the emblem's place:
- either a dashed `--line` circle;
- or the service icon B already uses as the failed-emblem fallback.

Show the real emblem only once that side has a value.

**Acceptance:** with no draft, neither row contains a rank sprite image; after choosing Epic, the From row shows Epic.

### F-5 · R-050 / PR-2: same-family division ticks are never filled jade

**Repro:**
1. Choose Epic (Now), then Goal mode, then the Epic stop (the goal becomes Epic IV).
2. Press "Raise goal division" three times (Epic I), and set Goal stars 3.

**Viewports:** 1440, 1200 and 768. Screenshots: `r3/crop-same-1440.png`, `r3/crop-same-1200.png`.

**Observed:**
- The five ticks under the emblem are all `rgb(42, 66, 55)` (`--line`), with no `::before` fill and no state attribute.
- The plan's closed PR-2 acceptance reads "the ticks from V to I filled jade". Without the fill, the ticks show five divisions but not the climb across them.
- At 1200 the 2 px jade outer ring also overlaps the Legend stop's emblem (`ring×nbEmblem` in `r3/ladder.json`). F-3's fix removes that.

**Fix:** mark the ticks from the current division to the goal division inclusive (`data-on`), and fill them with `--action`. Keep the others `--line`. The ticks stay `aria-hidden`.

**Acceptance:** Epic V → Epic I fills all five ticks jade; Epic V → Epic III fills three; Epic III → Epic I fills three, from the third tick.

## Notes (not failures)

1. **One-step climbs show almost no fill.** With adjacent stops (Epic → Legend) the jade stretch between the two rings is 5–9 px at 1440, so the "climb" reads only through the rings. F-3's wider band gives it room; nothing else needed.
2. **Phone sheet height.** The sheet fills the whole screen, with the 2 × 5 grid at the top and empty ground below. A bottom sheet sized to its content (about 300 px) would keep the page visible behind it. Cosmetic.
3. **Tab out of the sheet.** In my run, Tab from the last cell left the modal for the browser chrome. That is native `<dialog>` modal behaviour and keeps focus off the page behind, so it is not a trap failure. Escape and choosing both return focus to the row.
4. **The 390 home story** is the old Rank Ascent chapter. It goes in BT-05, so recording F-1 as a deferral is a real choice.

## One line per item

- BT-01 R-042 interim (final): PASS
- BT-02 R-007: PASS (CLS ≤ 0.0075 everywhere; calendar, `/account` and order records fixed)
- BT-02 R-010: PASS
- BT-02 R-012: PASS
- BT-02 R-013: PASS
- BT-02 R-017: PASS
- BT-02 R-030: FAIL, narrow (backdrop is known and fixed in source; the two SVG rank-sprite `<image>` emblems in the 390 home "Climb" chapter still show broken-image icons)
- BT-02 earlier passes: PASS, no regression
- BT-03 R-041 ladder: FAIL (mid-word names, phone-sheet name collision, a real emblem in the empty phone rows)
- BT-03 R-042 final: PASS
- BT-03 R-043, R-044, R-045, R-046, R-047: PASS
- BT-03 R-048 / D2: FAIL (pitch 73–84 px at every width from 1200 to about 1420, endpoint emblems overlap at 1200 and 1280; fix with a full-width ladder band, no owner decision needed)
- BT-03 R-049: FAIL ("Grandmaster" breaks mid-word at 768 and at every width from 1200 up)
- BT-03 R-050 / PR-2: FAIL (division ticks never filled jade; ring overlaps the neighbour at 1200)
- BT-03 R-051 to R-058, R-055 / PR-3: PASS
- BT-03 R-059: PASS at ≥ 768; phone empty rows FAIL (F-4)
- BT-03 D1, D3: PASS
- BT-03 D14: PASS; D15: PASS; D16: FAIL (names collide)
- BT-03 motion and money: PASS
- Deferrals: the 1024–1199 card → BT-04 is acceptable; the 1200–1279 pitch is not acceptable (breaks D2; layout fix); the hub and list chunk → BT-06 is acceptable
