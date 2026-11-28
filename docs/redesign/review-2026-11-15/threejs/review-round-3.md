# threejs: review round 3 (BT-01 r3, BT-02 r2, BT-03 r1), 16 November 2026

Reviewer: threejs. Build: B's build 4 on `threejs.localhost:5301–5303`, fresh fixture (signed in again). Judged against `register.md` §5 final specs, `owner-answers.md` (D1, D2, D3, D14–D16), plan PR-1/PR-2/PR-3/PR-6 and `environment.md` §1.

**Method.**
- Motion, CLS and image-failure checks: my own Playwright scripts. The motion probe ran in headless Chromium with the GPU arguments (label **headless GPU, checks passed**: renderer ANGLE Metal, Apple M4 Pro; visible; 120–121 rAF in 2 s; test IntersectionObserver fired). The CLS and image probes don't need a GPU.
- DOM state: the built-in browser at 1440. My pane was throttled again, so pane screenshots lagged the DOM; I cite DOM values, not those captures, for state.
- Scripts, outputs and screenshots are in `screenshots/r3/` and `screenshots/bt02/`.

## Summary

| Batch | Result |
|---|---|
| BT-01 r3 (R-042, final) | **PASS** |
| BT-02 r2 | R-010 PASS, R-012 PASS, R-013 PASS, R-017 PASS; **R-007 FAIL (narrow, header only)**; **R-030 FAIL (the two SVG rank emblems in the 390 home story Climb picture; the backdrop itself is "known, fixed in source")** |
| BT-03 r1 | Motion parts PASS (first fill 609 ms, change 318 ms, reduce instant, no replay, money still, medallion slot empty). R-042 final and R-047 (P0s) PASS. **R-041 FAIL on two layout points:** D2 pitch below 84 px from 1200 to about 1429 px, and stop names breaking mid-word at 1440. The other BT-03 items PASS. |

## 1. BT-01 round 3: R-042 interim (final)

**PASS.** Live at 1440: current Mythic ★20, goal Mythic ★10, with the required selects filled.
- Ladder state `invalid`.
- The summary reads "Your goal must be above Mythic, 20 stars", with no USD.
- Zero `estimate` / `validate` / `discount` requests in 2 s (fetch wrapped).

My filler did not satisfy every required preference, so the positive case (★21 gives exactly one estimate) rests on B's `round3.json` and `climb-estimate.test.tsx`. The decisive below-current case holds.

## 2. BT-02 round 2

| R | Result | Evidence |
|---|---|---|
| **R-007** | **FAIL (narrow)** | See §4. The help-line shift on `/account` is gone, and CLS is low everywhere. But the header's action group still grows about 250 px leftward when the wallet chip arrives, on every workspace page at every width. My round-2 FAIL named it with its fix; it is unchanged. |
| R-010 | PASS | B's `round3.json`: "Send verification code" and "Verify" label centres equal the button centres at 1440 and 390. Not re-measured by me. |
| R-012 | **PASS** | My probe, `/account/security` (Maya) at 1440 and 390 (`screenshots/r3/r012-maya-*-six.png`):<ul><li>empty code: jade tint `color(srgb .185 .441 .319)` with `rgb(238,243,236)` text, opacity 1, not `disabled`;</li><li>six digits: `rgb(91,227,160)` fill with `rgb(4,20,12)` text;</li><li>48 px tall (510 / 358 px wide);</li><li>"Cancel setup" muted `rgb(169,189,177)`.</li></ul>The fixture booster and admin are already enrolled, so the dialog could not be opened on those portals. |
| R-013 | PASS | B's `round3.json` (9 customer and 6 booster pages with no refresh control; finance uses `StaffRefresh`). Spot check: none on `/orders`. |
| R-017 | PASS | B's captures (overview error once; `/support` empty with no search or filters). Not re-run. |
| **R-030** | **FAIL (narrowed by the brief's addendum)** | See §5. With image requests aborted at 390, the home story's Climb picture shows three broken-image glyphs. The backdrop (`climb-640.avif`) is **known, fixed in source** per the addendum (B added an `onError` to that `<img>` after build 4); the **two SVG `<image>` rank emblems** in the same picture are not covered by that fix and remain a FAIL. Everything else I probed is clean: `/`, the hub and the configurator at 1440; the hub and configurator at 390. A's `ScenePoster` failure path works (no broken hero or hub poster). |

## 3. BT-03 round 1

### 3.1 A's motion parts: PASS

Probe `screenshots/r3/motion.mjs`, output `motion.json`. Route: home story "Build this climb" → configurator (the `climbPreview` hand-off, Epic V → Legend V), 1440×900 DPR 2, with and without `reducedMotion: "reduce"`. Each frame sampled `data-fill`, the computed `clip-path` of `.rank-ladder-fill`, and `getAnimations()` on the summary element and its ancestors.

| Check | Measured | Verdict |
|---|---|---|
| **First fill** | `initial` from the first frame. The right inset eases from 55.56% (collapsed at Epic) to 44.44% (Legend), reaching it at **609 ms**, then `data-fill="change"` at 625 ms. The curve is front-loaded (ease-out): half of the travel inside about 75 ms. | PASS (600 ms token) |
| **No replay** | Scroll to the bottom and back: `data-fill` stays `change`, the clip is unchanged, no animation runs on the fill. | PASS |
| **Change** | Goal mode, click Mythic: the right inset goes 44.44% → 33.33%, done at **318 ms** with the ease-out shape. | PASS (320 ms) |
| **Reduced motion** | First fill complete at the second frame (34 ms), `change` at 51 ms; the change completes in one frame (17 ms). | PASS (instant) |
| **Money still** | 0 animations on the summary element or its ancestors in every sample of both runs (the summary showed the climb text; with current stars empty there is no price under PR-3). A's `money-insitu-2.json` covers the price itself: old value → "Updating…" → new value, no count-up, one request, no animation. The `check-scene-money` log on build 4 also passes. | PASS |
| **Medallion slot** | No `<canvas>` and no `[data-medallion]` on the configurator. `MedallionSlot` renders null and imports no scene code; the boundary check reports no scene code in admin and booster. | PASS |
| **First-view rule** | A's change to "one rail target fully in view" fixes the 1024×768 case where half the ladder was below the fold. Reasonable: the thing that animates must be seen, not the whole module. | PASS |

Note for BT-10a, not a BT-03 failure: the configurator still downloads the retired scene chunks (`ascent-slot`, `stage`, `ascent-stage`, `rank-stage`, and `stage.css`, `rank-stage.css`), although nothing renders them. They go with BT-10a's retirement.

### 3.2 R items

| R | Result | Evidence |
|---|---|---|
| **R-041** (the ladder) | **FAIL on two layout points** (§3.3, §3.4) | Otherwise as specified: ten stops; "Now / Goal" radiogroup starting on Now and moving to Goal; no grids, canvas or painting; no drag or camera; only the summary sticky from 1200. |
| **R-042** (P0, final) | **PASS** | Live 1440: current Epic, goal Mythic, then current Mythical Glory → state `invalid`, message "Your goal must be above Mythical Glory", one button "Set goal to Mythical Immortal"; summary excludes the climb; Continue `aria-disabled="true"`, not `disabled` (D1). Amber ring and hatch per B's `cases.json` and `03-invalid-*.png`. |
| R-043 | PASS | B's `cases.json` `equal`, `dimmed`. |
| R-044 | PASS | B's `emptyContinue`: focus to "Choose your current rank", no POST. |
| R-045 | PASS | B's probe (one POST about 416 ms after rest); constant card height through "Updating…" (B, A). |
| R-046 | PASS | Summary card only sticky from 1200; one column below. |
| **R-047** (P0) | **PASS** | Fixed ten-column track: both ends and every stop are always visible, at identical sizes. |
| R-048 | PASS at 1440, 1024 and 768 | Emblems 56 / 72 / 80 at ≥ 1024 and 40 at 768 (my geometry probe). Pitch: §3.3. |
| R-049 | PASS | Ends as text (B's `sr`). Stop names: §3.4. |
| R-050 | PASS | Same-family drawing per D14/PR-2; B's `disjoint.txt` at the acceptance widths. B notes 1 px of ring overlap at 1200, which the §3.3 fix removes. |
| R-051 | PASS | Real stops (`role=option`), arrows, Home/End, Enter/Space (B's `cases.json` and unit tests); radiogroup switch. |
| R-052 | PASS | In Goal mode the current family's stop gives the next division above, never the current rank. Accepted. |
| R-053 | PASS | No repeated help text on dimmed stops. |
| R-054 | PASS | Unique names ("Current division", "Current stars (0–5)", …). |
| R-055 | PASS | Range in the label; current stars empty and required, goal stars 0 (PR-3); an invalid value never reaches the summary. |
| R-056 | PASS | One composition; no poster swap (no stage). |
| R-057 | PASS | No camera; the only motion is the clip-path fill. |
| R-058 | PASS | No painted stair. |
| R-059 | PASS | Empty: ten idle stops, "Pick your current rank". |

PR-1, PR-2, PR-3: applied as agreed (PR-1's inline card and bar are deferred, see §3.5). PR-6 and D16 (phone sheets, 5×2, 48 px emblems, ≥ 44 px cells): PASS on B's `phone.json`, not re-run by me. D3 "Now / Goal": PASS.

### 3.3 R-041 / D2: stop pitch below 84 px from 1200 to about 1429 (FAIL)

**This is wider than B reports.** B describes 73–74 px "at 1200–1279". Measured with my geometry probe (`screenshots/r3/pitch.mjs`; any Chromium, configurator Goal step, empty state):

| Width | 1200 | 1240 | 1279 | 1280 | 1300 | 1366 | 1400 | 1420 | 1430 | 1440 |
|---|---|---|---|---|---|---|---|---|---|---|
| Stop pitch (px) | 73.3 | 76.0 | 78.6 | **74.4** | 75.7 | **80.1** | 82.4 | 83.7 | 84.4 | 85.1 |

- The pitch drops at 1280 because the gutter steps from 32 to 64 px there.
- **1280 and 1366 are among the most common laptop widths**, so D2's ≥ 84 px is broken on a large share of desktop visitors, not on a narrow edge band.

**Does it break the owner's D2?** Yes. D2 says emblems are at least 84 px apart on desktop (56 / 72 / 80 at ≥ 1024, track ≥ 760). At 1200–1429 the track is 733–837 px and the pitch 73–84 px. Nothing overlaps (my probe and B's disjoint check), but the owner set the spacing explicitly.

**It needs no owner decision: a layout fix within the agreed specs restores D2.** In the 8/4 split the gap between the ladder column and the summary is 72 px (at 1280: content 1152 = ladder column 704 + gap 72 + summary 376), and the track overhangs its column by 40 px. Either of these keeps PR-1's 1200 breakpoint and D2's sizes:
1. **Recommended:** from 1200 to 1439, give the summary card a fixed 300 px column and set the column gap to 32 px. Then the track is at least 844 px at 1200 (content 1136 − 300 − 32 = 804 + 40) and 860 px at 1280. Pitch ≥ 84.4 px everywhere from 1200; from 1440 the current 8/4 proportions return. The 300 px card holds the estimate, the climb line and the two actions (it is 376–429 px today with spare space).
2. Alternatively, keep the one-column layout (ladder full width, bottom bar) up to 1439 and start the 8/4 split at 1440. That extends PR-1's agreed breakpoint, so it needs the five reviewers' agreement, not the owner.

**Acceptance:** ladder stop pitch ≥ 84 px at every width from 1024 to 1920 (probe at 1024, 1199, 1200, 1280, 1366, 1440, 1920); no overlap of any emblem, ring or name.

**D2 at 768 (for the parent).** At 768 the pitch is 67 px. Ten stops at 84 px need about 840 px, and the 768 content width is 720 px, so ≥ 84 px cannot hold there without horizontal scrolling. The plan reads D2's spacing as a desktop rule (≥ 1024), and its tablet sizes 40 / 56 / 64 as the 768 rule; nothing overlaps at 67 px (the tightest gap, a one-step climb between the 56 and 64 px endpoints, is 7 px). This needs the owner only if they meant ≥ 84 px at tablet too, which would require a different tablet layout (two rows, or a scrolling track).

### 3.4 R-041 / R-049: stop names break mid-word at 1440 (FAIL)

- **Repro.** Built-in browser, 1440×900, configurator Goal step. "Grandmaster" renders as two lines, "Grandmaste" / "r". DOM: `.rank-ladder-name` 85 px wide at 14 px; `overflow-wrap: break-word` splits the word, which is wider than its 85 px box.
- B saw the same in the admin preview and attributed it to headless Chromium's missing hyphenation. It happens in the real browser at the widest acceptance width, and at 1200–1429 the box is narrower still. Capture: `screenshots/r3/r041-grandmaster-wraps-1440.jpg`.
- **Fix.**
  - Set the stop names to `overflow-wrap: normal; hyphens: manual`. Let a single-word name extend past the stop box (`min-inline-size: max-content`, centred on the stop, `--fs-small` 13 px); "Grandmaster" at 13 px is about 80 px.
  - Multi-word names ("Mythical Honor") keep wrapping between words.
  - With §3.3's pitch ≥ 84 px, no name meets a neighbour.
- **Acceptance:** no `.rank-ladder-name` line break inside a word at 1024–1920; names' boxes disjoint.

### 3.5 Deferrals B lists

| Deferral | Judgement |
|---|---|
| 1024–1199: inline summary card and the exact 64 px bar → BT-04 (R-061) | **Acceptable.** The bar and its card are R-061 work in BT-04, and the 1024–1199 one-column layout is in place now. |
| Stop pitch 73–74 px at 1200–1279 | **Not acceptable** as a deferral. The band is 1200–1429 and includes 1280 and 1366; fix it in BT-03 (§3.3). No owner decision needed. |
| Hub and boosting list still load the configurator chunk (7.2 KB) → BT-06 | **Acceptable.** Home no longer loads it, and BT-06 rebuilds those routes. |

## 4. R-007 FAIL (narrow): the header still jumps

**Repro.** My CLS probe (`screenshots/bt02/cls-probe.mjs` and the booster copy; headless Chromium, `slow&ms=3000`, Maya on 5301, `booster` on 5303), two runs per case:

| Route | 390 | 768 | 1024 | 1440 |
|---|---|---|---|---|
| `/account` | — | 0.0075 | 0.0054 | 0.0026 |
| `/orders`, `/orders/…0004` | — | 0.0075 | 0.0054 | 0.0026 |
| `/booster/calendar`, `/booster` | 0.0054 | 0.0045 | 0.0045 | 0.0019 |

All under 0.01, which clears the plan's 0.05. The `.overview-help` shift is gone, and the calendar and order record are fixed. **But on every page the only remaining source is `DIV.header-actions`: it widens from 44–135 px to 294–385 px when the chips load**, moving "Help" left by about 250 px; at 768 the nav link with the "Messages 3" count also moves 28 px. On every workspace load the header visibly rearranges.

**Fix (as in my round-2 review §3):**
- in `data-session="pending"`, reserve the chip area at its final width: a chip skeleton with the wallet chip's `min-inline-size` beside the avatar circle, so the arriving chips replace it in place;
- reserve the nav count slot (two-digit `min-inline-size`, hidden when empty).

**Acceptance:** no `layout-shift` entry with a source inside `.header-actions` or `.workspace-nav-link` under `slow&ms=3000` at the four widths.

## 5. R-030 FAIL: the 390 home story Climb picture

**Status after the addendum (16 November):** the backdrop glyph is recorded as **known, fixed in source** (`app/home/story.tsx` now hides the `<img>` on error; checked in the working tree, not in build 4). The two emblem glyphs remain a **FAIL**: the source still renders each emblem as `<image href={rankSprite} …>` inside `.story-climb-mark` (`story.tsx` line 216) with no failure handling.

- **Repro.** Headless Chromium at 390×844 (mobile, DPR 2), every request of resource type `image` aborted, `/`, scrolled to "See a climb before you build it".
- **What shows** (`screenshots/r3/r030-home-390-climb-picture-broken.png`): a broken-image glyph in the top-left of the 356 px picture frame (`<img src="/artwork/scenes/preview/climb-640.avif">` in `app/home/story.tsx`, a plain `<img>`, not `LoadingImage`), and **two more broken glyphs** where the current and target emblems sit. Those are the SVG `<image>` elements of `ClimbPoster`, which the `<img>`-only probes (mine and B's) do not count.
- **Fix.**
  - Render the Climb poster's picture through `LoadingImage` (hidden in its reserved frame on failure).
  - In `ClimbPoster`, hide each emblem `<svg>` when its `<image>` fails (an `error` listener plus a mount-time check, as A did for `ScenePoster`), leaving the rank names in the selects as the information.
  - Alternatively, if the parent prefers, formally defer this picture to BT-05, which removes the story; but the brief listed it for this round.
- **Acceptance:** with images aborted, no visible `img` or SVG `image` with a source and no pixels on `/` at 390 and 768.

## One line per item

- BT-01 R-042 (final): PASS
- BT-02 R-007: FAIL (header actions widen about 250 px on load; nav count shifts 28 px at 768)
- BT-02 R-010: PASS
- BT-02 R-012: PASS
- BT-02 R-013: PASS
- BT-02 R-017: PASS
- BT-02 R-030: FAIL (two SVG rank emblems in the 390 home story Climb picture; the backdrop glyph is known, fixed in source)
- BT-03 motion (first fill, change, reduce, no replay, money, medallion slot): PASS
- BT-03 R-041: FAIL (D2 pitch < 84 px at 1200–1429 incl. 1280 and 1366; "Grandmaster" breaks mid-word at 1440)
- BT-03 R-042 (P0): PASS
- BT-03 R-043 to R-046: PASS
- BT-03 R-047 (P0): PASS
- BT-03 R-048 to R-059: PASS
- Deferrals: 1024–1199 card/bar to BT-04 acceptable; hub/list chunk to BT-06 acceptable; pitch deferral not acceptable (needs no owner decision, see §3.3)
