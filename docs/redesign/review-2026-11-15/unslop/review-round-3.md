# Review round 3 (BT-01 r3, BT-02 r2, BT-03 r1): unslop

**How this was checked.**
- **Build.** B's build 4 on `unslop.localhost` 5301–5303, on a fresh fixture, signed in again as maya and booster through the shortcuts.
- **Tooling.** Playwright Chromium, viewer zone Asia/Tehran.
- **Viewports.** 1440×900 DPR 2, 1024×768, 768×1024 and 390×844, plus 1100, 1200, 1240, 1279 and 1280 for the pitch question, and a reduced-motion context.
- **Draft state.** Each configurator case starts from cleared local and session storage, so no draft carries over.
- **Evidence.** Everything cited is in `screenshots/bt03/`.

## 1. BT-01 round 3

| Item | Result | Evidence |
|---|---|---|
| R-042 interim | **PASS** | Mythic ★20 → Mythic ★10 with every preference filled (region, server, both completion hours): the ladder is `invalid`, the summary reads "Your goal must be above Mythic, 20 stars", there are zero `estimate` POSTs and no USD. Raising the goal to ★21 sends exactly one estimate, and "Estimate USD 5.35" appears (`r042-mythic-20-to-10-d.png`). |

## 2. BT-02 round 2

| Item | Result | Evidence |
|---|---|---|
| R-007 | **PASS** | Under `slow&ms=3000`: `/booster/calendar`, `/account`, `/orders/…0004/progress` and `/orders/…0005/payment` measure CLS 0.0017 / 0.0047 / 0.0053 / 0.0021 at 1440 / 1024 / 768 / 390, all from `header-actions`. "Sign in" never shows in 16 samples per route. |
| R-010 | **PASS** | On the admin "Send verification code" button, the label centre equals the button centre (720 / 720 at 1440, 195 / 195 at 390). |
| R-012 | **PASS** | "Enable authenticator", full width and 48 px, is a jade tint with `--text` at opacity 1 until six digits are entered, then jade with `rgb(4,20,12)` ink (`r012-six-d.png`). |
| R-013 | **PASS** | No button or link naming refresh on 11 customer and 6 booster pages at 1440 and 390, including the five I failed last round. |
| R-017 | **PASS** | The `/account` error reads "Your orders and messages didn’t load · Try again", with no repeated sentence (`r017-account-error-d.png`). `/support` empty shows no search and no Filters, the empty block "No conversations yet · Start one whenever you need help.", and one action, "New conversation" (`r017-support-empty-*.png`). |
| R-030 | **PASS** on build 4; one known case, fixed in source | With every image request aborted: no visible broken picture on `/`, hub, boosting list, accounts, configurator or shop at 1440 and 390, apart from one. At 390 on `/`, `climb-640.avif` (`.story-climb-picture`, `app/home/story.tsx`) still shows the glyph. That is the case named in the round-brief addendum as **known, fixed in source** for the next build, so it is recorded here, not as a FAIL. I will re-check it on the next build (fix 1 below stays as the acceptance check). No other broken image was found. |
| No regression on what I passed | **PASS** | R-008, R-009, R-011, R-015, R-016 and R-026 are unchanged where I re-touched them; nothing new surfaced in the R-007 and R-013 sweeps. |

## 3. BT-03 round 1

| Item | Result | Evidence and notes |
|---|---|---|
| R-041 the ladder | **PASS**, with fixes 2 and 3 tracked under R-049 / R-059 | One horizontal ladder of ten stops at 1440, 1024 and 768. It is the picker, with a "Now / Goal" radiogroup; there are no card grids, no canvas and no painting. Only the summary is sticky at ≥ 1200. Phone uses From/To rows. |
| R-042 (P0) final | **PASS** | Epic → Mythic, then current Mythical Glory ★60: the goal is kept, with an amber ring on Mythic and an amber 45° hatch spanning Mythic → Mythical Glory (x 621, 170 px wide). The message "Your goal must be above Mythical Glory" comes with a one-press "Set goal to Mythical Immortal" that works. The summary excludes the goal. Continue is `aria-disabled` and focusable; pressing it sends nothing, keeps the URL and focuses the message (`04-invalid-d.png`, `zoom-invalid-stretch-d.png`, `invalid-after-continue-d.png`). |
| R-043 | **PASS** | Epic V → Epic V shows "Your goal must be above Epic V" once, with the fix "Set goal to Epic IV". Warrior–Grandmaster are dimmed with no repeated text (`equal-goal-d.png`). |
| R-044 | **PASS** | With nothing chosen, Continue focuses "Choose your current rank"; there are no POSTs and the URL is unchanged. |
| R-045 | **PASS** | One estimate after the debounce for a valid climb; the figure comes from the API. |
| R-046 | **PASS** | At ≥ 1200 the summary is `position: sticky`; below 1200 the bottom bar is used (the R-061 details are BT-04). |
| R-047 (P0) | **PASS** | Warrior III → Mythical Immortal shows both ends and every stop at the same sizes as a one-step climb (`03-long-*.png`). |
| R-048 | **PASS** at 1440 / 1024 / 768 | Emblems are 56 / 72 / 80 at 1440 and 1024, and 40 / 56 / 64 at 768. Pitch is 85.1 at 1440, 95.2 at 1024 and 67.2 at 768. The 1200–1439 pitch is judged in §4. |
| R-049 names, divisions, stars | **FAIL** | Ends read "Epic V ★2", "Mythic ★0" and so on, but stop names break inside words. See fix 2. |
| R-050 same family | **PASS** | Epic V → Epic IV: one 80 px emblem with an inner neutral ring and an outer jade ring (D14), the line "Epic V → Epic IV ★0", and five division ticks with V and IV jade once the climb is valid. Mythic ★10 → ★22 shows the small filled bar (D15). Nothing overlaps (`zoom-same-family-valid-d.png`, `zoom-stars-only-d.png`). |
| R-051 keyboard | **PASS** | Tab from the mode radios lands on the first stop (2 px `rgb(184,245,211)` ring). Arrow keys move, and Enter selects and switches the mode to Goal with a polite announcement. Stops are 85 × 110 px hit areas at 1440 (`06-keyboard-focus-d.png`). |
| R-052 | **PASS** | In Goal mode the current family's stop selects the next division up (Epic V → Epic IV), never the current rank itself. |
| R-053 | **PASS** | No repeated help text on dimmed stops. |
| R-054 | **PASS** | The fields are labelled "Current division", "Goal division", "Current stars (0–5)" and "Goal stars (0–24)". |
| R-055 / PR-3 | **PASS** | The range shows in the label. Current stars start empty and required ("Add your current stars"); goal stars show 0. |
| R-056 / R-057 / R-058 | **PASS** | One 2D composition with no poster swap, no camera and no painted stair. |
| R-059 empty state | **FAIL** (phone) | At 1440/1024/768: ten idle stops plus "Pick your current rank". At 390, see fix 3. |
| D1 | **PASS** | Shown under R-042 and R-044. |
| D2 | **PASS** at 1440 and 768; **breaks** at 1200 to about 1420 px (§4) | |
| D3 | **PASS** | "Now / Goal". |
| D14, D15 | **PASS** | Shown under R-050. |
| D16 / PR-6 | **FAIL** (label collision) | The 5×2 sheet at 390 has 56 px rows, a modal sheet, and Escape returns focus to the row. But "Grandmaster" runs into "Epic" with no visible gap (`phone-sheet-current-m.png`, `phone-sheet-goal-m.png`). See fix 2. |
| PR-1, PR-2 | **PASS** for what is built | The bottom bar is used below 1200; the 1024–1199 inline card is deferred (§4). |
| A: motion | **PASS** | A goal change (Epic IV → Mythic) eases the clip from 55.6 % to 33.3 % with ease-out samples over about 300 ms. Under reduced motion it is at its end by the first sample. A's first-fill (about 633 ms), no-replay and money evidence (`BT-03-A.md`, headless GPU checks passed) is consistent with what I saw; I did not re-measure the first fill. |
| A: money still | **PASS** (A's evidence and B's §4 step 11) | My samples had no estimate in view, so I rely on A's `money-insitu-2.json`: no animations on the money element or its ancestors, one value change and no count-up. |

## 4. The deferrals

1. **1024–1199 inline summary card and the 64 px bar, moved to BT-04.** **Acceptable.** This is R-061's scope. The bottom bar already carries the estimate and Continue there, so nothing is unreachable.

2. **Stop pitch below 84 px. This breaks D2, over a wider band than reported.**

   Measured pitch:

   | Width | Pitch |
   |---|---|
   | 1100 | 102.8 |
   | 1200 | 73.3 |
   | 1240 | 76.0 |
   | 1279 | 78.6 |
   | 1280 | 74.4 |
   | 1440 | 85.1 |

   The 1280 dip is the page gutter growing to 64 px. Interpolating, the pitch reaches 84 only at about **1420 px**. So 1200–1420 is below D2, and that band holds the most common laptop widths (1280, 1366, 1400). D2 is the owner's rule ("emblems ≥ 84 px apart"), stated without a width exception. Below 84 px the label problem in fix 2 appears. **It needs no owner decision if the layout gives way.**
   - **Required fix.** Start the 8/4 split only where the goal column holds a ≥ 840 px track: from 1440 with the current gutters and padding. Below 1440, use the one-column layout with the bottom bar, as 1024–1199 does now. This needs a 1440 entry in the stylelint media allow-list, with the reason recorded. It is a reviewer-level amendment of PR-1's "split from 1200", not of the owner's D2.
   - **Alternative.** A fixed 280 px summary column from about 1330 px would also reach 84 px at 1366, but not at 1280. I do not recommend it.
   - **When the owner is needed.** Only if the team wants to keep the split from 1200 at a smaller pitch. That changes D2 and must go to the owner.

3. **Hub and boosting list still loading the configurator chunk (+4.1 KB), moved to BT-06.** **Acceptable.** There is no visible effect, budgets pass, and BT-06 splits those routes.

## 5. Required fixes

### 1. R-030: the 390 home story picture (known, fixed in source; re-check on the next build)

- **Repro.** 390×844, abort all image requests, open `/` and scroll the page.
- **Problem.** `img` `climb-640.avif` (`.story-climb-picture`, `app/home/story.tsx`) is visible with `naturalWidth` 0.
- **Screenshot.** `r030-home-aborted-m.png`.
- **Fix.** Give that `<img>` the same failure path as `LoadingImage`: an `onError` handler plus the mount-time `complete && naturalWidth === 0` check, setting `visibility: hidden` inside its reserved box. One component change. The story itself goes in BT-05, but until then the page must not show a broken glyph.

### 2. R-049 and D16: rank names break inside a word or collide

- **Repro on the ladder.** Any state at 1440 (pitch 85), 1200–1440 (73–79) and 768 (67): "Grandmaster" renders on two lines, as "Grandmaste / r" at 1440 and "Grandma / ster" at 768, because the label wraps at the stop's width (`02-valid-d.png`, `pitch-1240.png`, `03-long-t.png`).
- **Repro on the phone sheet.** 390, From or To sheet: "Grandmaster" overruns its cell and touches "Epic".
- **Fix.**
  - A rank name never breaks inside a word: `overflow-wrap: normal; word-break: normal; hyphens: manual` on `.rank-ladder-name` and the sheet names.
  - Single-word names do not wrap (`white-space: nowrap` for one-word names); two-word names ("Mythical Honor") may wrap at the space.
  - The label is centred on its stop and may extend past the stop box. Its neighbours, Master and Epic, are short, so at a pitch of 67 px or more an overflowing "Grandmaster" still clears them.
  - In the sheet, set names to 12 px and reduce the sheet's side padding to 12 px, so each of the five cells is at least 70 px wide.
  - **Acceptance.** No rank name has more client rects than words; no two name boxes in the same row are closer than 4 px; at 390, 768, 1024, 1240 and 1440.

### 3. R-059: the phone rows show a rank before one is chosen

- **Repro.** 390×844, a fresh configurator, nothing chosen. Both "From · Choose your current rank" and "To · Choose your goal rank" show the Mythical Immortal emblem at full opacity (`data-rank="immortal"`).
- **Screenshot.** `phone-rows-m.png`.
- **Problem.** The empty state shows a real rank, which reads as a pre-selection and contradicts the text beside it.
- **Fix.** Until a side has a value, show a neutral 40 px placeholder: an empty circle with a 1 px `--line` stroke, or a muted shield outline, never a rank emblem. Show the chosen rank's emblem once there is a value.
