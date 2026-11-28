# BT-03 · Implementer B · The Rank Ladder and the configurator Goal step

Date: 16 November 2026. Builds: this round's four builds (each reported to the parent as "built" with its exact delta). Evidence: `BT-03-B/` (`shots/`, `checks/`), A's in-situ motion and money checks in `BT-03-A.md` and `BT-03-A/`.

## 0. Summary

The Rank Ladder replaces both ten-card rank grids on the custom boost's Goal step. It is one horizontal 2D ladder of the ten rank families that is the picker itself, with a "Now / Goal" switch, real keyboard control, an amber marked invalid goal with a one-press fix, the same-family and stars-only drawings the owner chose (D14, D15), and From / To rows with 5 × 2 rank sheets on phones (D16). The live estimate waits for a valid climb, rests 400 ms, keeps its card height through "Updating…" and never animates money. From 1200 px the configurator is the 8/4 split with only the summary card sticky at `top: 88px`; below 1200 it is one column with the bottom bar. No scene code: the admin and booster bundles report "no scene code".

BT-03 is complete for this round's review, with the deferrals in §6 (the 1024–1199 inline summary card and the 64 px bar are BT-04's R-061 work; the stop pitch at 1200–1279 is below 84 px because the 8/4 column is narrower than ten stops need).

> **Round 2 (build 5):** §8 records the fixes for the round-3 review, the D2 layout change (one column below 1440) and the §4 run on build 5. Where §0–§7 say "from 1200", read "from 1440".

## 1. R items done

R-041 (one 2D ladder that is the picker, "Editing" radiogroup, no drag or camera, amber invalid stretch, fills of 600 and 320 ms through A's motion CSS, only the summary card sticky, phone sheets), R-042 (P0: invalid goal kept and marked, message and one-press fix, excluded from the summary and the estimate, D1 Continue), R-043, R-044, R-045, R-046, R-047, R-048, R-049, R-050, R-051, R-052, R-053, R-054, R-055, R-056, R-057, R-058, R-059. Owner decisions D1, D2, D3, D14 ("two rings plus one line"), D15 ("small filled bar"), D16 ("5 × 2 grid", names under the emblems). Handoffs H-BT03-1 and H-BT03-2 from A answered and applied (`handoffs.md`).

## 2. Files changed (B)

- **New:** `app/catalog/rank-ladder.tsx` (the ladder, `ladderCheck`, `goalChoice`, `starRange`, `DivisionStepper`), `rank-ladder.css`, `rank-sheet.tsx` (phone sheet), `rank-emblem.tsx` / `.css` (the 2D sprite emblem and the family model, moved out of `rank-goal-fields.tsx`, no scene import), `rank-stage.tsx` (the CSS rank stage and its helpers, moved out so pages that draw only the boosting list poster never load the ladder), tests `rank-ladder.test.tsx`, `climb-estimate.test.tsx`.
- **Changed:** `app/catalog/rank-goal-fields.tsx` / `.css` (grids and the Rank Ascent call out, ladder in; `climbState`, `climbIssues`, `climbSummaryValues`, `climbWords`, `climbsBelow`, `climbMessageId`; rank changes keep fitting stars, empty current stars that no longer fit and give the goal its range's first value), `dynamic-form.tsx` (one `changeAnswers` patch path; the Goal step's client checks; the estimate's `complete` gate; D1 `aria-disabled` Continue; no `AscentSlot` or `stageEnds` on Details; labelled steppers drop the hint), `live-estimate.ts` (400 ms, `previous` during the debounce), `price-estimate.tsx` (no count-up; same-height "Updating…" row; names what it waits for), `configurator.css` (8/4 split and sticky summary from 1200; bottom bar below 1200; D1 Continue look; fixed-height price row), `app/experience/selection-summary.tsx` / `.css` (bar label always shown, `barBlocked`, bar figure at the bar's own size), `app/ui/price.tsx` / `.css` (`SettlingAmount` and `settle` retired), `app/catalog/public.tsx`, `package-overview.tsx`, `app/home/story.tsx`, `climb-families.ts`, `app/orders/moment-signals.ts` (import from `rank-emblem` / `rank-stage`), `stylelint.config.mjs` and `app/ui/design-rules.test.ts` (1200 px allowed, reason recorded), `app/resale/ownership.css` (a now-needless legacy suppression removed).
- **A's files used, not edited:** `app/ui/first-view.ts`, `app/catalog/rank-ladder.motion.css`, `app/catalog/medallion-slot.tsx`.

## 3. Acceptance, criterion by criterion (production build)

| Criterion | Result | How checked |
|---|---|---|
| **Layout.** One horizontal ladder of ten stops at 1440, 1024 and 768; both ends as text; no ten-card grids, no `<canvas>`, no painting. | PASS | `shots/shots.json`: 10 stops, `cards: 0`, `canvas: 0` at every width; ends as text in each endpoint stop and in the "Your climb" list (`cases.json` `sr`). |
| **Sizes.** 56 / 72 / 80 px at 1440, ≥ 84 px apart; 40 / 56 / 64 px at 768; hit areas ≥ 44 × 44; full width at 1024–1199. | PASS at the acceptance widths | `shots.json`: emblems [56, 72, 80], pitch 85, stop 85 × 110 at 1440; [56, 72, 80], pitch 95 at 1024 (one column, full width); [40, 56, 64], pitch 67, stop 67 × 94 at 768. `shots/centres.txt`: every stop centre exactly one pitch apart and the rail from the first to the last centre. See §6 for 1200–1279. |
| **Editing switch.** Visible "Now / Goal" radiogroup above the track, starts on Now, moves to Goal after the current rank is set and says so; the track names the mode. | PASS | `cases.json` `afterEnter`: mode `goal`, live region "Editing your goal. Pick your goal rank.", listbox name "Goal rank" (before: "Current rank"). |
| **Keyboard.** Tab enters the stops; arrows move; Space or Enter selects; unique names; the current endpoint never sets the goal to the current rank. | PASS | `cases.json` `tab` (role `option`, "Warrior"), `arrow` ("Master" after two Right), Enter selects; unit tests (Home/End, Space, unique names, R-052). In Goal mode the current family's stop selects the next division above the current rank (Epic V → Epic IV), never the current rank itself. |
| **Invalid goal.** Current Mythical Glory, goal Mythic: goal kept, amber hatched stretch, amber ring, "Your goal must be above Mythical Glory", "Set goal to Mythical Immortal" fixes it in one press; summary and estimate exclude it; Continue `aria-disabled`, still focusable; pressing it does not advance and focuses the message. | PASS | `cases.json` `invalid`: state `invalid`, ring `rgb(242,185,90)`, fix button, Continue `aria-disabled="true"`; `invalidContinue`: focus on the message, zero validate or estimate requests, URL unchanged; `fixed`: goal Mythical Immortal in one press (`shots/03-invalid-*.png`). |
| **Equal goal.** Epic V → Epic V shows "Your goal must be above Epic V" once; stops below the current rank dimmed with no repeated text. | PASS | `cases.json` `equal`, `dimmed` (Warrior, Elite, Master, Grandmaster). |
| **Nothing chosen.** Continue stays on Goal and focuses "Choose your current rank"; zero `POST …/estimate`; URL unchanged. | PASS | `cases.json` `emptyContinue`: focus on the message line, message "Choose your current rank", no POST. |
| **Estimate.** One `POST …/estimate` about 400 ms after rest; same-height "Updating…" (CLS 0); the API's figure in champagne. | PASS | Probe: the request fired 416 ms after the last change. `shots/height.txt` (1.5 s delayed response): 1440 card 370.6 px and price row 63 px before, during and after; 1024 bar 47 px throughout. A: one request per change, "USD 10.00" → "Updating…" → "USD 16.00", no intermediate value (`BT-03-A/money-insitu-2.json`). |
| **Long climb.** Warrior III → Mythical Immortal shows both ends and all stops; same emblem sizes as a one-step climb. | PASS | Fixed ten-column track: every climb shows all ten stops at the same sizes (`shots.json` emblems unchanged across states). |
| **Same family.** Epic V → Epic I: one 80 px emblem (64 at 768) at the Epic stop, nothing offset; five 6 px ticks 12 px apart under it, V–I filled jade, not controls; names "Current: Epic V, 0 stars" / "Goal: Epic I, 3 stars"; boxes disjoint at 1440, 1024 and 768. | PASS | `cases.json` `same`; `shots/disjoint.txt`: no overlap between the emblem, both rings, the name, the ticks and the line, or with any neighbouring stop's emblem or name, at 1440, 1024 and 768 (`shots/04-same-family-*.png`). D14: neutral inner ring, 2 px jade outer ring, one line "Epic V ★0 → Epic I ★3". |
| **Stars-only (D15).** | PASS | Mythic ★10 → ★22 draws the small bar filled 12 / 24 (unit test). |
| **Stars (PR-3).** Range in the label; current stars start empty and required, no estimate until valid, waiting text "Add your current stars" on Goal and on the phone From row; goal stars a visible 0; a typed 9 shows the error, hides the hint, never reaches the summary or the estimate. | PASS | Labels "Current stars (0–5)", "Goal stars (0–24)"; `phone.json` From row "Epic V · Add your current stars"; unit tests for the empty current stars, the goal's 0 and "9 stars" never in the summary. |
| **Empty state.** Ten idle stops with "Pick your current rank". | PASS | `shots/01-empty-*.png`. |
| **Motion.** A restored climb fills once over 600 ms, not on scroll-back; later changes 320 ms; instant under reduced motion; no motion on a price. | PASS (A) | `BT-03-A.md`: first fill completes at about 633 ms, 320 ms changes, instant under reduce, a hand-off with empty current stars still gets its one fill; money check PASS. |
| **Sticky.** From 1200 only the summary card is sticky (`top: 88px`); 1024–1199 one column with the bottom bar, nothing sticky at the top. | PASS, with §6 | `shots.json` sticky list: the site header and game bar (site chrome) and the summary. |
| **Phone (390).** From and To rows 56 px open the rank sheets; focus trapped, Escape closes, focus returns; 48 px emblems, cells ≥ 44 × 44, jade ring on the selected cell; a 12 px mini track; names visible (D16). | PASS | `phone.json`: rows 354 × 56; sheet modal, 5 columns, cells 68 × 90 with 48 px emblems; Escape and a pick both return focus to the row; goal sheet dims the four families below Epic; mini fill clipped to Epic → Mythic; no sideways scroll (`shots/05-sheet-390.png`). |
| **Admin.** The same ladder renders in the admin catalog preview without scene code. | PASS | On 5402 as the owner: Catalog editor → Edit Mobile Legends → Preview saved draft shows the ladder with ten stops and their emblems, no `<canvas>` and no scene script requested (`shots/admin-preview-1440.png`); the admin bundle reports "no scene code". In that narrower preview headless Chromium, which has no hyphenation dictionary, breaks "Grandmaster" as "Grandmast-er" by the break-word fallback. |

## 4. §4 check results

Final run on **build 4** (the round's last build), logs in `BT-03-B/checks/final/`. Earlier runs: `checks/` (build 1, plus `01-build-2.log`, `-3.log`, `-4.log` and the build 2 lifecycle, money and liveness logs).

| # | Check | Exit | Summary |
|---|---|---|---|
| 1 | Build | 0 | Three apps; "admin bundle: no scene code", "booster bundle: no scene code" |
| 2 | Typecheck | 0 | Three apps |
| 3 | Lint | 0 | ESLint `--max-warnings 0` and Stylelint (1200 px now allowed, reason in `stylelint.config.mjs`) |
| 4 | Format | 0 | |
| 5 | Vitest | 0 | 369 files, 2,791 tests |
| 6 | Server tests | 0 | 26 / 26 |
| 7 | Budget: home | 0 | Home JS 9,508 / 12,288; home CSS 4,230 / 8,192; shared CSS 8,534 / 9,216 (unchanged against BT-02) |
| 8 | Budget: experience | 0 | 2,606 / 6,144; workspace layout 745 / 2,048 |
| 9 | Budget: scenes `--boundary` | 0 | Shared runtime 140,368 / 150,000; scene-ascent 2,303 / 20,000; admin and booster: no scene code |
| 10 | Lifecycle | 0 | PASS |
| 11 | Money | 0 | PASS: 0 changed frames after the payment text at 1024 and 1440, and after a target change |
| 12 | Measurement | 0 | All 40 runs on build 4, liveness before and after: ANGLE Metal (Apple M4 Pro), 122 rAF in 2 s, observer fired, canvas at 1440@2, 1440 and 1024 (Full tier), none at 390 (Light tier, by design). Label: **headless GPU (checks passed)**. Against BT-02 (`final/measure-vs-bt02.md`): CLS 0 on every run as before; cold initial transfer −3.6 KB on home (the ladder chunk no longer loads there), +4.1 KB on the hub and the boosting list (`public.tsx` still bundles the configurator, §6), +2.5 KB on the configurator, −0.3 KB on terms; configurator main-thread busy time −0.5 to −0.7 s on every profile (no Rank Ascent scene). |

**Failures during the batch, kept as evidence.**
- The build 1 measurement (`checks/12-measure.json`) showed home +11.4 KB against BT-02: home imported emblem helpers from the module that now carries the ladder. Fixed by the split in build 3 and measured again on build 4.
- Its liveness probe failed before and after with `ERR_MODULE_NOT_FOUND` (`@playwright/test` resolved from the docs folder); the measurement itself completed. From build 2 the probe runs from a temporary copy in `frontend/scripts` (removed afterwards) and passes.
- My first attempt to apply A's 1024-profile patch failed one hunk: A had folded the profile into `measure-scenes.mjs`. That run was stopped before it measured anything, and the script was then used as is.
- The build 1 screenshots showed the same-family emblem offset by about 40 px at 768 and overlapping Legend (a stop's inner grid widened to its longest child); fixed in build 2 (`shots/centres.txt`, `shots/disjoint.txt`).
- A background check run was stopped part-way when I edited the order workspace during it (`checks/final/` was then rerun in full on build 4).

## 5. Screenshots

`BT-03-B/shots/`: `01-empty`, `02-valid`, `03-invalid`, `04-same-family` at 1440 (DPR 2), 1024 and 768; `01-empty`, `02-valid`, `02b-valid-stars` and `05-sheet` at 390. Probe output: `shots.json`, `cases.json`, `phone.json`, `centres.txt`, `disjoint.txt`, `height.txt`.

## 6. Deferred, partial, and points for the reviewers

- **1024–1199 summary.** The configurator is one column there with the bottom bar (the existing phone bar pattern, now up to 1199). The plan also asks for the full summary card inline after the Goal fields and the bar at exactly 64 px; both belong to R-061 (BT-04, "phone bar"), so the details stay in the bar's "Price & selections" sheet for now.
- **Stop pitch at 1200–1279.** The 8/4 column holds about 740 px there, so the ten stops sit 73–74 px apart (85 at 1440, 95 at 1024). D2's 84 px is stated for a track of 760 px or more; nothing spills into the summary column. The same-family outer ring meets the neighbouring emblem with 1 px of overlap at 1200, which is not an acceptance width.
- **R-052 reading.** In Goal mode, pressing the current rank's own stop selects the next division above it (Epic V → Epic IV), or a stars-only climb on a rank without divisions. It never sets the goal to the current rank, which was the bug (B11).
- **One medallion slot on a same-family climb.** The two endpoints share one emblem box, so only the goal `MedallionSlot` is rendered there (I-1 assumes two boxes).
- **CSS variables through the CSSOM.** `--ladder-from`, `--ladder-to`, `--ladder-stops` and `--ladder-bar` are set with `style.setProperty`, not a `style` attribute: production sends `style-src 'self'`, which blocks a server-rendered style attribute. Without JavaScript the fill does not show; the form needs JavaScript anyway.
- **Hub and boosting list bundle.** They still load the `rank-goal-fields` chunk (7.2 KB), because `catalog/public.tsx` bundles those pages with the configurator, as before BT-03. Home no longer loads it (build 3). BT-06 splits those routes.
- **Rank Ascent.** The configurator no longer renders `AscentSlot` on Goal or Details; Details gets its recap in BT-04. `rank-stage.css` is still used by the boosting list poster and the home story until BT-05 and BT-06.
- **Fixture.** The review fixture dates every estimate from its own start time, so on the review servers an estimate reads "expired" unless the page clock is set back (A used 13:11Z); not an application change.

## 7. Servers and processes (mine only)

- Production previews, `implb.localhost`: 5401 (storefront), 5402 (admin), 5403 (booster), against my fixture copy on 8175; restarted after each build (PIDs in my scratchpad `preview-pids.txt`).
- Dev servers for source checks between builds: 5404 (storefront) and 5405 (booster). No review server (5301–5304) or shared fixture (8100, 8101) was touched.

## 8. Round 2 (16 November 2026, build 5)

Round 3 verdicts on BT-03:
- threejs: FAIL §3.3 (pitch) and §3.4 (names).
- impeccable: FAIL §3.1–§3.3.
- taste: FAIL F-2 to F-5.
- uxpro: FAIL F-1 to F-4.
- unslop: FAIL fixes 2 and 3.

A's motion parts passed. Build 5 carries these fixes, BT-02 round 3 (`BT-02-B.md` §8) and BT-04 (`BT-04-B.md`). Evidence: `BT-03-B/round2/` and `checks/build5/`.

### 8.1 Fixes

| # | Finding (reviewers) | Fix | Check (build 5) |
|---|---|---|---|
| 1 | **D2 / R-048 / R-050: pitch below 84 px from 1200 to about 1429; one-step ends overlap at 1200 and 1280.** (threejs §3.3, impeccable §3.2, taste F-3, uxpro F-1) | The parent chose the uxpro / threejs option 2: the one-column layout with the 64 px bottom bar runs **below 1440**, and the 8/4 split with the sticky card starts at 1440 (`configurator.css`). 1440 is in the Stylelint media allow-list and `design-rules.test.ts`, with the reason "D2: ladder ≥ 84 px pitch". D2's sizes are unchanged. | `round2/ladder.txt`, far / adjacent / same-family climbs. Pitch 95.2 (1024), 112.8 (1200), 116.8 (1240), 114.4 (1280), 123 (1366), 130.3 (1439), 85.1 (1440 to 1920); 67.2 at 768, the tablet sizes. No overlap of any ring, emblem, name, tick, end label or bar at 768, 1024, 1100, 1199, 1200, 1240, 1280, 1366, 1439, 1440, 1536, 1600 or 1920. No sideways scroll. Screenshots: `r3-ladder-768/1200/1280/1366/1440.png`. |
| 2 | **R-049 / D16: names break inside a word ("Grandmaste / r"), and in the phone sheet "Grandmaster" runs into "Epic".** (unslop fix 2, taste F-2, uxpro F-2, threejs §3.4, impeccable §3.1) | Names use `overflow-wrap: normal; word-break: normal; hyphens: manual` on the ladder and in the sheet, and reserve two lines. `rankNameForDisplay()` (`rank-emblem.tsx`) adds a soft hyphen before "master", so the only break inside a word is "Grand- / master". Accessible names stay plain: the stop and sheet radios carry `aria-label` with the catalog name. | No word in any ladder, row or sheet name spans two lines except at that soft hyphen, and nothing overflows its box, at every width above. The smallest gap between neighbouring names' text is 8.5 px at 768 and 14.7–28.2 px elsewhere (unslop acceptance ≥ 4). At 320 and 390 the sheet's 10 cells and their names do not touch (`round2/phone.txt`, `r3-sheet-*.png`). |
| 3 | **R-050 / PR-2: same-family ticks never jade.** (taste F-5) | The ticks fill from the current to the goal division once the ranks make a climb, even while the current stars are still empty. Before, they waited for a complete answer. | `ladder.txt` "same": the filled tick is `rgb(91, 227, 160)` (`--action`) at every width. |
| 4 | **R-059: the empty phone rows showed the Mythical Immortal emblem.** (unslop fix 3, taste F-4) | An unchosen side shows a 40 px neutral circle with a 1 px `--line` stroke, never a rank. | `phone.txt`: both rows `empty: true`, no `img`, at 320 and 390 (`r3-empty-*.png`). |
| 5 | **R-041 / PR-6: the phone sheet was full height with about 580 px empty.** (impeccable §3.3, uxpro F-3) | `.rank-sheet:modal` is a bottom sheet: `inset: auto 0 0`, `block-size: auto`, `max-block-size: 85dvh`, top radius, safe-area padding. The page shows under the scrim above it. (The first try, with only `margin: auto 0 0`, still stretched, because the dialog's `inset: 0` sets both edges; found on the dev server before the build.) Focus behaviour is unchanged. | `phone.txt`: sheet from y = 546 to 844 (298 px) at 320 and 390. |
| 6 | **R-046: the sticky summary slid 33 px under the game bar.** (uxpro F-4) | The card's top is `calc(var(--header-h) + var(--gamebar-h) + var(--space-4))`, 136 px. | `round2/sticky.txt`, `sticky-1440.png`: after 500 px of scroll at 1440 and 1920 the card's top is 15 px below the game bar's bottom (121 px). |
| 7 | **Smaller notes** (impeccable §3.4, uxpro N-2, N-3) | Each note: <ul><li>The error summary and the field registry name the climb "Current rank" / "Goal rank", not "Starting rank / division".</li><li>Continue's `aria-describedby` points at the message text only, without the fix button.</li><li>An empty message keeps no reserved height, which removes most of the gap under the ladder.</li><li>One Continue, and no "Price & selections" button (BT-04).</li></ul> | Unit tests in `rank-ladder.test.tsx`, `configurator-steps.test.tsx` and `boost-journey.test.tsx`. |

### 8.2 §4 on build 5

Logs are in `checks/build5/`; every step exited 0 (`exits.txt`).

| # | Check | Result |
|---|---|---|
| 1 | Build | Three apps. "admin bundle: no scene code", "booster bundle: no scene code" |
| 2–4 | Typecheck, lint (ESLint and Stylelint), format | Clean |
| 5 | Vitest with coverage | 372 files, 2,801 tests |
| 6 | Server tests | 26 / 26 |
| 7 | Budget: home | Home JS 9,619 / 12,288 (+111 against build 4: the sprite preload in `ClimbPoster`); home CSS 4,249 / 8,192; shared CSS 8,534 / 9,216 (unchanged) |
| 8 | Budget: experience | 2,606 / 6,144; workspace layout 745 / 2,048 |
| 9 | Budget: scenes `--boundary` | Shared runtime 140,368 / 150,000; scene-ascent 2,303 / 20,000; admin and booster have no scene code |
| 10 | Lifecycle | PASS |
| 11 | Money | PASS: 0 changed frames after the payment text at 1024 and 1440, and after a target change |
| 12 | Measurement | All 40 runs. Liveness before and after: ANGLE Metal (Apple M4 Pro), 121–122 rAF in 2 s at all four viewports. Label: **headless GPU (checks passed)**. Against build 4: initial transfer +182 B on home, +1.4 KB on the hub and the boosting list, **−23.5 KB cold / −24.8 KB warm on the configurator**, −3 B on terms. |

**Correction to §4 above.** Step 12 there says "CLS 0 on every run". That is wrong for the configurator: build 4 measured 0.015–0.019 there. On build 5 the configurator is at 0.019 (1440), 0.024 (1024) and 0.025 (390); every other route is 0, and all are under the plan's 0.05. The source is pre-existing (commit fb31bb08): the server HTML has a "Preparing your form…" status line above the form, which hydration removes, so the form moves up 51 px at about 100 ms (`round2/configurator-cls.txt`: the shift entries, then the elements above the form with JavaScript off and on). The parent allowed one build, so it is not fixed in build 5. Proposed fix for the next build: keep the status for assistive technology and take it out of the flow (`sr-only`, or overlay it on the disabled fieldset), so hydration moves nothing.

### 8.3 Reviewer points answered

- **threejs §3.3 (pitch) and §3.4 (names):** answered by fixes 1 and 2. The acceptance widths 1024, 1199, 1200, 1280, 1366, 1440 and 1920 are all in `ladder.txt`, at ≥ 84 px.
- **impeccable:**
  - §3.1 names: fix 2.
  - §3.2 pitch and overlap: fix 1, using option (a) "split from 1440" (the parent's choice), not the full-width band.
  - §3.3 bottom sheet: fix 5.
  - §3.4 notes: fix 7. "Two Continue buttons" is closed by BT-04. "Hub and boosting list load the configurator chunk" remains with BT-06.
- **taste:**
  - F-2: fix 2.
  - F-3: fix 1.
  - F-4: fix 4.
  - F-5: fix 3.
  - F-1 (R-030) is in `BT-02-B.md` §8.
- **uxpro:**
  - F-1: fix 1.
  - F-2: fix 2.
  - F-3: fix 5.
  - F-4: fix 6.
  - N-1: `BT-02-B.md` §8.
  - N-2, N-3: fix 7.
- **unslop:**
  - Fix 1 (390 story picture): `BT-02-B.md` §8.
  - Fix 2: fix 2.
  - Fix 3: fix 4.
- **Deferrals now closed:**
  - The 1024–1199 inline card and the 64 px bar are BT-04: below 1440 the card is in the flow and the bar is 64 px (`ladder.txt` "bar flex/64").
  - The 1200–1279 pitch is fix 1.

## 9. Round 3 (19 November 2026, build 6)

Round 4 verdicts on BT-03: everything passes except the phone sheet names at 320 (impeccable, uxpro F-1) and the step URL (unslop, taste F-2, impeccable). Build 6 carries both fixes, BT-04 round 2 (`BT-04-B.md` §7) and BT-05 (`BT-05-B.md`). The §4 run on build 6 is in `BT-05-B.md`. Evidence: `BT-04-B/round2/`.

| # | Finding | Fix | Check (build 6) |
|---|---|---|---|
| 1 | **R-049 / D16 at 320:** the sheet's cells were 54 px, narrower than "Mythical" at 14 px, so the three Mythical names sat 1.8 px apart (impeccable, uxpro F-1). | `rank-ladder.css`: the sheet is an inline-size container. Where its content is narrower than 320 px (a 320 px screen), the grid uses the sheet's side padding (`margin-inline: -8px`, no column gap) and the names drop to `--fs-micro` (13 px) with no letter-spacing. 5 × 2 stays (D16). Container query, so no new breakpoint. | `round2/sheet.txt`, `sheet-320/360/390.png`. At 320: cells 61 px, every name inside its cell, smallest gap between neighbouring names 6.3 px. At 360 and 390 nothing changed: 8.9 and 13.7 px, 14 px names. |
| 2 | **R-044 `?step=`:** Details showed `?step=review`, so a reload, a shared link or Back couldn't tell Details from Review (unslop, taste F-2, impeccable). | `catalog/public.tsx` (`ServiceDetails`) and `dynamic-form.tsx`. Goal has no param, Details is `?step=details`, and only the open review dialog is `?step=review`: opening it pushes the entry, so Back closes it, and closing it in the page goes back to Details. An address for a step the page can't show yet (a reload, an old `?step=review` link, or Forward after the goal changed) shows Goal with "Check your restored choices…" and drops the param. The packages' sign-in return on `step=review` is unchanged. | `round2/step-url.txt`, at 1440 and 390, signed in: Goal → no param; Continue → `details` (Step 2 · Details); Review order → `review` with the dialog open; Back → `details`, dialog closed; Review again, Escape → `details`; Back → Goal, no param; Forward → `details`; reload → Goal, no param, restored note; an old `?step=review` link → the same. |

**Tests.** `boost-journey.test.tsx` now expects `?step=details` on Details and the param dropped for an old review link.

## 10. Round 4 (19 November 2026, build 7)

Round 5 (threejs §1.2) failed one step-address case: Forward into the review entry. Back closes the dialog on the Details entry, and Forward then showed `?step=review` on Details with no dialog. This is the second failed round on this point, so the next FAIL goes to the owner. Build 7 carries the fix, BT-04 round 3 (`BT-04-B.md` §8), the BT-05 R-035 fix (`BT-05-B.md` §7), BT-06 (`BT-06-B.md`) and assets 1, 2, 7, 8 and 9. The §4 run on build 7 is in `BT-06-B.md`.

**Fix (`catalog/dynamic-form.tsx`, `catalog/public.tsx`).**
- **Forward check.** When the address moves to `?step=review` while the dialog is closed (Forward, or any address change), the form runs the same check as Review order:
  - If it passes, the dialog opens on that entry, with focus on its title, as a fresh Review order would.
  - If it fails, the issues show as Review order shows them, and the entry is *replaced* with `?step=details`. No review entry is left ahead, and the one behind is the Details entry the dialog was opened from.
- **No second entry.** Review order pressed while the address already reads `review` keeps the one entry instead of pushing another.
- **Settling the check.** The check's outcome is read only once its own request settles; it counts its own runs, so a second Back/Forward round can't act on the first round's result.

**Tests: `catalog/review-address.test.tsx` (new, 6).** Each case checks both the address and the dialog:
- Back closes the review on the Details entry. Forward re-checks (one validation request) and reopens it with focus on its title. A second Back/Forward round does the same.
- Forward with answers that no longer pass names the issue on its field. The entry becomes `details`, Forward then stays on `details`, and Back lands on Details.
- Closing the dialog in the page returns to the same Details entry, and Forward reopens it.
- Back from Details shows Goal with no param, and Forward returns to Details with no dialog.
- A reload at `?step=details` or `?step=review` shows Goal and drops the param, with no request.

All of these run in jsdom with a memory router. Each navigation is allowed to commit before the next step, because React Router applies navigations in a transition.

**For review: build 8.1** (20 November 2026). Build 7 never went to review. Build 8.1 carries this fix unchanged, together with hero C, asset 3, `twitter:card`, the featured-price hooks and the hub layout-shift fix. Its checks are in `BT-06-B.md` §6–§7.
