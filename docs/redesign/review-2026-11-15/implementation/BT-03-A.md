# BT-03 · A part: ladder fill motion, `useFirstView` and the medallion slot stub

Implementer A, 15–16 November 2026. These are source changes only. B owns the build and the §4 list (§2.7). The motion was verified first in a stand-in fixture page. On 16 November it was checked in situ on B's `RankLadder` (B's Vite dev server on 5404, against B's fixture 8175, unbuilt source), which led to two corrections to `useFirstView` (see the in-situ checks below).

## R items (A's share)

- **R-041 (motion lines):** fills of 600 ms on the first view and 320 ms on later changes, with no drag and no camera. A owns the fill; B owns the ladder, the picker and the "Editing" switch.
- **R-042 (motion line):** an invalid goal shows no fill. B draws the static amber hatched stretch.
- **R-047 and R-050:** the fill is drawn on one track spanning every stop. Long climbs and same-family climbs use the same element: a same-family climb has `from = to`, so the fill has zero length and B's D14/D15 sub-track carries the division or star range.
- **I-1:** the `MedallionSlot` stub, rendering nothing. **I-2:** `useFirstView` plus `rank-ladder.motion.css`.
- **§4.7 motion identity:** one curve and the tokens only. Nothing is scroll-linked, nothing loops, there is no text motion, and reduced motion is instant.

## Files changed

| File | Change |
|---|---|
| `frontend/app/ui/first-view.ts` | **New.** `useFirstView(ref, enabled)` returns three states, and never goes back:<ul><li>`"pending"` until what animates has been seen. If the element contains first-view targets (`.rank-ladder-rail`, or `[data-first-view]`), that means one target entirely in view; otherwise at least 50% of the element, or half the viewport for a tall element.</li><li>`"now"` while the first animation plays.</li><li>`"done"` on the end of its own animation (`rank-ladder-first-fill`, or `order-moment-fill` for BT-08), with a 1,200 ms fallback.</li></ul>It observes once and disconnects. Without `IntersectionObserver` it goes straight to `"done"`. |
| `frontend/app/ui/motion.ts` | Re-exports `useFirstView` / `FirstView` (the plan's I-2 location), with a comment to import from `./first-view`. |
| `frontend/app/catalog/rank-ladder.motion.css` | **New.** It holds the clip-path stretch from `--ladder-from` to `--ladder-to` over `--ladder-stops`, with these states:<ul><li>pending: collapsed at the current rank, only with `@media (scripting: enabled)`;</li><li>initial: the `rank-ladder-first-fill` keyframes over `--dur-fill`;</li><li>change: a `clip-path` transition over `--dur-value`;</li><li>none or invalid: hidden.</li></ul>`--ease-out` only, `@layer features`, with no reduced-motion rule of its own (the tokens cover it). |
| `frontend/app/catalog/medallion-slot.tsx` | **New.** `MedallionSlot` (renders `null`), `MedallionContext` (null by default) and the I-1 prop types. There is no import of scene code and no `import.meta.env` flag yet (BT-10b). |
| `frontend/app/ui/first-view.test.tsx` | **New**, 7 tests (two added on 16 Nov for the rail targets). |
| `frontend/app/catalog/medallion-slot.test.tsx` | **New**, 2 tests. |
| `frontend/app/scenes/ascent-model.test.tsx` | Two tests updated for BT-03, as B suggested in H-BT03-1:<ul><li>the hand-off test reads the ladder's "Your climb" list ("Current: Epic V") instead of the retired "Starting rank" radio group;</li><li>"Details step keeps the Rank Ascent" is inverted to "Details step renders no Rank Ascent (BT-03)": no `.ascent-stage`, `.stage` or `<canvas>`, even with the root's stage loader provided.</li></ul> |

There are no edits in B's files. The requested markup is handoff **H-BT03-1**, and the money note is **H-BT03-2** (`handoffs.md`).

### Why clip-path, and the `pending` state

- **Clip-path, not scale:** the stretch is clipped (`clip-path: inset(…)`), never scaled. A `scaleX` would distort the stretch's end caps and any pattern on it.
  - The interpolation runs inside one element, with no layout per frame.
  - The transition is on `clip-path` itself, so B updating the two custom properties is enough to trigger it.
- **`pending` (an I-2 change, for B to accept in H-BT03-1):** server HTML carries `data-motion="reduce"` and the ladder state, but the browser can't know whether the ladder has been seen.
  - With scripting, the stretch therefore waits, collapsed at the current rank, so the first fill grows from there instead of jumping from full to empty at hydration.
  - Without JavaScript, `scripting: enabled` doesn't match and the full stretch shows from the first paint.
- **One code path for reduced motion:** the hook does no reduced-motion check, because the 0.01 ms tokens still end the animation and fire `animationend`.

## Checks run (A's own, §4)

| Check | Command (from `frontend/`) | Result |
|---|---|---|
| Typecheck (whole program) | `npm run typecheck` | exit 0, 0 errors (with B's in-progress edits in the tree) |
| ESLint | `npx eslint app/ui/first-view.ts app/ui/motion.ts app/catalog/medallion-slot.tsx app/ui/first-view.test.tsx app/catalog/medallion-slot.test.tsx` | exit 0. Two errors on the first run were fixed: a meaningless `void`, and a synchronous `setState` in an effect (`react-hooks/set-state-in-effect`), which is now a timer callback. |
| Stylelint | `npx stylelint app/catalog/rank-ladder.motion.css` | exit 0 |
| Prettier | `npx prettier --check` on all six files | all formatted |
| Vitest | `npx vitest run app/ui/first-view.test.tsx app/catalog/medallion-slot.test.tsx app/ui/motion.test.tsx` | 3 files, 9 tests passed |

## Evidence

Fixture: `BT-03-A/fill-check.mjs`, output in `BT-03-A/fill-check.json`. Label: **headless GPU (checks passed)**.
- **Liveness:** renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 121 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired. It is a fixture page, so no scene canvas is expected.
- **Stand-in ladder:** a 760 px track, from stop 2 to stop 6 of 10. The page loads the repository's real `tokens.css` and `rank-ladder.motion.css`; it is not B's component.

| State | Measured (`clip-path` right inset; the left inset stays 22.2%, stop 2) |
|---|---|
| pending | 77.8%: collapsed at stop 2 |
| initial, motion allowed | 54.1% at 93 ms, 39.7% at 186, 35.7% at 278, 34.0% at 370, 33.5% at 462, 33.34% at 554, then **33.33% (stop 6) at 646 ms**, still at 737. The ease-out shape, done by about 600 ms. |
| change 6 → 9, motion allowed | 11.3% at 72 ms, 1.8% at 144, 0.3% at 216, 0.02% at 288, then **0% at 360 ms**, inside 320 ms plus sampling. |
| initial, device reduce | at stop 6 by the first sample (90 ms), with no intermediate value |
| change, device reduce | at its end by the first sample (72 ms) |
| no JavaScript (`javaScriptEnabled: false`), `pending` | 33.33%: the full stretch, so nothing is hidden without scripting |
| `data-ladder-state="invalid"` | `visibility: hidden` |

## In-situ checks on B's ladder (16 November)

`/games/mobile-legends/boosting/custom` on B's dev server (5404, fixture 8175). Label: **headless GPU (checks passed)**. Every run recorded:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible, rAF 121–122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired;
- no `<canvas>` on the page.

The scripts and raw output are in `BT-03-A/` (`insitu.mjs` / `insitu.json` for a climb built on the page, `insitu-restore.mjs` / `insitu-restore.json` for a restored climb, `geom.mjs` for geometry). Times are from the ladder's first frame in the page.

### A climb restored from a draft

The draft is written in `configuration-draft.ts`'s format, with keys taken from the page's own estimate request. It is Epic → Legend, one stop.

| Viewport | Timeline (`data-fill`) | Result |
|---|---|---|
| 1440 × 900 DPR 2 | pending 183 ms, initial 267, stretch complete 717, change 933 | PASS: fills once over the 600 ms token |
| 1024 × 768 | pending 183, initial 267, complete 700, change 917 | PASS (after fix 1) |
| 768 × 1024 | pending 183, initial 267, complete 700, change 917 | PASS |
| 390 × 844, phone mini track | pending while the ladder is below the fold; reading down with wheel steps of 60 px every 60 ms gives initial once the mini track is in view, then change | PASS: plays only when seen |
| 1440, `reducedMotion: "reduce"` | pending 183, initial 267, complete 283 (the next frame), change 300 | PASS: instant |

At every viewport, scrolling to the bottom and back leaves `data-fill="change"`, with no animation running except the site header's own `header-edge`. Nothing replays.

### A climb built on the page

The user picks Epic (current), Goal, then Legend, and types 2 in current stars; the estimate state becomes valid.
- **Built on the page:** the fill starts at `change` (B's rule) and appears without a first fill.
- **Later change** (goal Legend → Mythic): the stretch grows from 0.111 to 0.222 of the track, reaching 0.168 at 43 ms, 0.204 at 86 ms, 0.216 at 129 ms and 0.222 by 217 ms. That is the ease-out shape inside 320 ms, the same at 1440, 1024 and 768.
- **Reduced motion:** the change is complete in the first sample (43 ms).
- **Empty Goal step:** `data-fill="none"`, with the fill hidden.

### Two corrections found in situ (both in `first-view.ts`, A's file)

1. **1024 × 768 never filled.** The rule was "half of the whole ladder visible". At 1024 × 768 the ladder root is 462 px tall at top 619, so only 32% is in view, while its 4 px track at top 727 is fully on screen. The valid stretch stayed collapsed until the user scrolled. The fix: when the element contains first-view targets, the rule is one target entirely in view.
2. **Observing the fill itself never fires.** Chrome's IntersectionObserver applies the target's own `clip-path`, and a pending fill is clipped to nothing. The target is therefore the fill's unclipped `.rank-ladder-rail` (B's markup), never `.rank-ladder-fill`. The unit test asserts that only rails are observed.

A run made between the two corrections recorded failed liveness checks: the IntersectionObserver did not fire, and `document.timeline` advanced 2,000 ms for a 1,000 ms wait. Vite's HMR was reloading the page mid-run, so that run is **invalid** and its output was replaced. A direct check afterwards measured timers 1–3 ms late, with no stall.

### Money (16 November, after B's R-045 fix)

`BT-03-A/money-insitu.mjs` / `money-insitu.json`. Headless GPU (checks passed): rAF 125–126 in 2 s, timeline +1,000 ms, IntersectionObserver fired.
- **Clock:** the fixture's live estimate sets `expires_at` 30 minutes after the fixture started (`world.mjs`, `iso(-0.5)`). B's fixture started at 16:36 local on 15 November, so the page clock is fixed at 13:11Z with `page.clock.setFixedTime`; timers run normally. Without that, the figure reads "This estimate has expired". That is a fixture limit, not product behaviour. The parent has since fixed the fixture (`fromNow` in `gen.mjs`: 30 minutes after each request, live on 8100 and 8101 after their restart). Later runs against a restarted fixture need no pinned clock.
- **Set-up:** the climb is Epic → Legend, with current stars 2, region, server, and completion hours 24 and 72. The goal then changes to Mythic.
- **Sampling:** the estimate element (`.configuration-price-amount`) and its ancestors up to the summary card, sampled every 50 ms for 24 samples, at 1024 × 900 and 1440 × 900.

| Check | 1024 | 1440 |
|---|---|---|
| Rendered values seen | "USD 10.00", then "Updating…" (at 429 ms), then "USD 16.00" (at 566 ms) | the same (430 ms, 578 ms) |
| Intermediate amounts (count-up) | none | none |
| `getAnimations()` on the money element and its ancestors up to the card, in every sample (including while the ladder fill moved) | empty | empty |
| Distinct element screenshots | 2 | 2 |
| Estimate requests for the change | 1, after the debounce | 1 |

**Result:** no motion on money: PASS. The ladder fill's 320 ms change runs while the figure is static.

**Observation for B (R-045 "same-height Updating…", not an A item):** with the response delayed by 1.5 s (`height.json`), the summary card is shorter during "Updating…":
- at 1440, 376 → 370.6 px (the figure row 69.4 → 46 px);
- at 1024, the 64 px-bar summary goes 91.5 → 78 px.

Reported to B. **B fixed it the same day.** The rerun (`height-2.json`) shows constant heights before, during and after "Updating…": the 1440 card holds 370.6 px, with a 63 px figure row; the 1024 bar's card holds 78 px. The 1024 element of 583.8 px is the screen-reader copy inside the visually hidden `.configuration-price` block, as B explained, not a layout fault. After the fix, the money and hand-off checks were rerun (`money-insitu-2.json`) and are unchanged:
- money: old → new value only, with no animation and one request. At 1440 the response came back before the next 50 ms sample, so "Updating…" was not seen there;
- hand-off fill: initial at 250 ms, change at 883; reduced motion is instant.

### The home hand-off (16 November, after B's PR-3 change)

B now counts ranks-valid with empty current stars as restored. A `climbPreview` router state, the link the home story uses, loaded with empty stars:
- **1440:** the notice is "We filled in Epic V to Legend V…". The timeline is pending at 100 ms, then initial at 217, with the stretch growing 0.018 → 0.111 of the track through 633 ms, then change at 833. `data-ladder-state` stays `incomplete` throughout. **The first fill plays once: PASS.**
- **1440, reduced motion:** initial at 200, complete at 233, change at 250. **Instant.**

`handoff-dbg.json` cross-checks this through the running animation: its resolved keyframes are `inset(0 55.6% 0 44.4%)` → `inset(0 44.4%)`, and the computed right inset goes 55.56% → 48.70% → 46.04% → 45.04% → 44.64% → 44.50% → 44.45%, reaching 44.44% at 613 ms. An earlier printout of mine had suggested the stretch stayed collapsed, but my display filter showed only state changes and hid the intermediate samples. The data itself was fine and showed no defect.

## Checks run on 16 November (A's own)

| Check | Command (from `frontend/`) | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | exit 0, 0 errors |
| ESLint | `npx eslint` on `first-view.ts`, `first-view.test.tsx`, `ascent-model.test.tsx` | exit 0 |
| Stylelint | `npx stylelint app/catalog/rank-ladder.motion.css` | exit 0 |
| Prettier | `--check` on A's six files | all formatted |
| Vitest | `npx vitest run app/ui app/catalog/medallion-slot.test.tsx app/scenes` | 41 files, 327 tests passed (includes B's `rank-ladder.test.tsx`) |

## Still open

1. **Done (16 November, B's third BT-03 build, 03:55 local):** the admin and booster boundary.
   - `node scripts/check-scene-budget.mjs --boundary`, read-only on B's build output: exit 0, "admin bundle: no scene code", "booster bundle: no scene code".
   - No chunk named `motion-*`, `first-view-*` or `medallion-*` exists in `build/admin/client/assets` or `build/booster/client/assets`.
   - The ladder, with `MedallionSlot` and `useFirstView`, is inside the admin `dynamic-form-*.js` chunk, and its fill CSS (`rank-ladder-first-fill`) is in `dynamic-form-*.css` (admin) and `panel-*.css` (booster).
   - After that build, at B's suggestion, `app/scenes/ascent-model.ts` imports from `../catalog/rank-emblem` and `../catalog/rank-stage` directly instead of `rank-goal-fields`, so the scene chunk no longer pulls in the Rank Ladder. `moment-signals.ts` already imported `rank-emblem`. Typecheck exit 0; `vitest run app/scenes app/orders/moment*`: 12 files, 124 tests passed. This takes effect in B's next build.
2. **Done:** `measure-scenes.mjs` (A's file). The configurator interaction step now sets the ladder's "Goal" mode and clicks `.rank-ladder-track .rank-ladder-stop:not([aria-disabled])`. It keeps the same 20 selections at 150 ms; previously it clicked `[data-side="target"] .rank-card:not([data-disabled])`, which BT-03 removed. The `tablet1024` profile from the baseline is added. Smoke test against B's dev server (configurator, desktop): 20 interactions cold and 20 warm. This only confirms the step reaches the ladder; dev-server figures are not measurements.

## Script diffs

- **`scripts/measure-scenes.mjs`** (reporting only, no thresholds): `BT-03-A/measure-scenes.diff`. It changes the usage comment, adds the `tablet1024` profile (the same object as the baseline diff), retargets the configurator step to the ladder stops and adds `tablet1024` to the profile list. No viewport, wait, count or other route step changed.
- The OA-1 money and lifecycle retargets land in BT-05.
