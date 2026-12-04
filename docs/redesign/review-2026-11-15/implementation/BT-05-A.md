# BT-05 · A part: OA-1 retargeting of the money and lifecycle checks

Implementer A, 16 November 2026. These are source changes to A's two check scripts only. Nothing was built: B builds after the build 5 verdicts (§2.7).

The money check's home-hero part and the BT-05 lifecycle mode need B's BT-05 home in source plus the H-BT05-1 hooks. So far they are validated on the configurator, on the current review build and in a negative test (below). The final runs follow B's BT-05 build.

## Items

- **OA-1 (a) and (b)**, approved by the owner (`owner-answers.md`), as specified in `implementation-plan.md` §4 note 3. Every numeric limit, viewport and tolerance is unchanged (audit below).
- **BT-05 acceptance, "Runtime checks (A)":**
  - the retargeted money check passes on home and the configurator;
  - the retargeted lifecycle check passes, with `/` loading no scene chunk and leaving no canvas;
  - the hub and the boosting list keep their memory and context checks until BT-06.

## Files changed

| File | Change |
|---|---|
| `frontend/scripts/check-scene-money.mjs` | Rewritten for "no motion on any price or amount". Diff: `BT-05-A/check-scene-money.diff`. |
| `frontend/scripts/check-scene-lifecycle.mjs` | Retargeted to one route list, `STAGE_ROUTES`, set for BT-05 to the hub and the boosting list. Diff: `BT-05-A/check-scene-lifecycle.diff`. |

Handoff **H-BT05-1** (A → B) asks for two test hooks:
- a permanent `data-money-slot` on each price element (the home hero estimate, `.configuration-price-amount`, `.selection-bar-figure`), kept through the figure, "Updating…" and empty states;
- `data-money-card` on its card or bar.

## The money check, before and after

**Before:** at 1024 × 900 and 1440 × 900, scroll the home story at reading pace (90 px every 50 ms, up to 400 steps) until `.home-story .home-payment` is on screen. Then take 14 stage captures 70 ms apart, where any changed frame fails. At 1440 × 1200, change the story Climb's target while the payment text is on screen, then take 12 captures 70 ms apart, where any changed frame fails. It required `__playoraScenes.live === "story"`.

**After:** it watches every on-screen `[data-money-slot]`.

1. **Configurator, at 1024 × 900 and 1440 × 900.**
   - **Set-up:** build a climb on the ladder and fill the other required estimate answers: every required select gets its first option, and the four number fields get fixed valid values. Capture the page's own estimate request and restore the same climb from a draft in `configuration-draft.ts`'s format.
   - **First fill:** through the restored climb's first-view fill (`data-fill="initial"`), take **14 captures 70 ms apart**.
   - **Goal change:** change the goal and take **12 captures 70 ms apart**.
2. **Home hero, at 1024 × 900, 1440 × 900 and 1440 × 1200.** The hero starts on the example climb Epic V → Legend V with no price (B, BT-05). The visitor's own change (goal → Mythic) asks for an estimate; the check waits for it, changes the goal to Mythical Honor and takes **12 captures 70 ms apart**. An empty slot, before any figure, counts as allowed.

In every window, for every slot:
- **Still:** pixel-identical captures for each value shown, so **0 changed frames** (the original tolerance). A frame whose text changed while it was being taken is still checked for its value but left out of the pixel comparison.
- **Values:** each shown text is the old value, `[data-updating]` ("Updating…"), or the new API value. Anything else is reported as an intermediate value (a count-up).
- **Height:** one height throughout.
- **Animations:** `getAnimations()` is empty on the slot and every ancestor up to `[data-money-card]`.
- **Present:** at least one money slot is on screen, and each has a card.

Order amounts join the check when BT-08 lands.

## The lifecycle check, before and after

**Before:** `/terms` requested no scene chunk, cold. The hard-coded stage routes were `/`, the hub and the boosting list. It made 3 rounds of real link clicks across `/games` → hub → boosting → `/terms` → `/`, with a memory sample per stage route per round, at most one canvas, and the 10 s keep-alive with every context released.

**After:**
- **One list:** `STAGE_ROUTES` holds the routes that keep a 3D slot, with its comment stating the per-batch values. BT-05 uses the hub and the boosting list, BT-06 onwards uses none ("no 3D anywhere"), and BT-10b uses the medallion routes if approved.
- **Cold check:** every hop route that is not a stage route is now checked cold, not only `/terms`. That adds `/` and `/games` in BT-05, and all five routes in "no 3D anywhere" mode. Each must request no scene code and show no canvas.
- **Scene code is detected two ways:**
  - by name, with the same module families as before, anchored to the 8-character content hash so 2D modules such as `climb-path` or `climb-families` don't match;
  - by content, meaning any same-origin script containing `WebGLRenderer`.
- **With no stage route:** no scene code may be requested during the three rounds of navigation, and no canvas may appear on any hop.
- **Unchanged:** the hops, the rounds, real link clicks, the per-round memory rules (identical held set; no growth after round 2; at most the DFG texture in round 1), the keep-alive wait and the released-contexts rule.

## Numeric audit (literals, `git show HEAD:` against the working file)

- **Lifecycle:** every original number is still there with the same role:
  - 5,000 ms cold wait;
  - 15,000 ms URL and h1 timeouts;
  - 20,000 ms ready wait;
  - 800 ms per hop;
  - 3 rounds;
  - 12,000 ms keep-alive;
  - the 1440 × 900 navigation viewport;
  - the cold context's default viewport (unchanged: still `browser.newContext()`);
  - the DFG allowance of +1 texture.

  New numbers: the `8` in the hash regex, plus dates and batch numbers in comments.
- **Money:** all three viewports (1024 × 900, 1440 × 900, 1440 × 1200), both cadences (14 × 70 ms and 12 × 70 ms), the 2,000 ms settle after loading home, and the 0-changed-frame tolerance are unchanged.
  - **Removed** with the story they drove: the 90 px / 50 ms / 400-step and 60 px wheel scroll to the payment text, and the 1,500 ms and 150 ms waits around the story Climb select.
  - **New:**
    - 10,000 ms presence timeouts;
    - a 600 ms settle after a value lands;
    - the draft's 600,000 ms expiry, inside the app's 15-minute rule;
    - stops 4, 5 and 6 on the configurator (Epic, Legend, Mythic), and 6 then 7 on the home hero (Mythic, then Mythical Honor);
    - the fixed form values 2 and 0 stars and 24 and 72 hours.

## Checks run (A's own)

| Check | Result |
|---|---|
| `npx eslint scripts/check-scene-money.mjs scripts/check-scene-lifecycle.mjs` | exit 0 (both formatted with Prettier) |
| `node --check` on both | OK |
| **Lifecycle, equivalence** (`BT-05-A/lifecycle-compat.mjs`): the new script with `STAGE_ROUTES` set to the original three routes, and the unmodified original, both against the review build on 5301 | Both **PASS**, exit 0, with the same memory rows, the same keep-alive state (0 canvases; 5 contexts created, 5 released; host disposed) and the same boosting-list row (`ready: false`). The new run also checks `/games` cold. Logs: `lifecycle-compat-5301.log`, `lifecycle-orig-5301.log`. |
| **Lifecycle, BT-05 mode on the pre-BT-05 build 5** (5301) | **FAIL as expected**, exit 1: `/` requested `host`, `three.core`, `three.module`, `motion` and `scene-portal`, and left 1 canvas cold. The home story still has its stage until B's BT-05 lands. The hub, boosting and keep-alive parts pass. Log: `lifecycle-bt05-on-build5.log`. |
| **Money, configurator** (`BT-05-A/money-dry.mjs`: the new script plus an init script that adds the two hooks to B's current classes; B's dev server 5404; page clock fixed at 13:11Z because B's fixture predates the parent's `fromNow` fix) | At 1024 and 1440, the first fill and the goal change both show **0 changed frames**. The value sequences are "Updating…" → USD 10.00 during the first fill, and USD 10.00 → USD 16.00 on the change. No animation, one height. Two runs, identical. The home-hero part reports "no Rank Ladder" or "no money slot", because B's BT-05 home isn't in source yet, so the run exits 1. Log: `money-dry-5404.log`. |
| **Money, negative test** (`money-neg.mjs`: a 0.5 s opacity pulse injected on `[data-money-slot]`) | It **catches it**: every capture reports `configuration-price-amount: neg-pulse`, with 11 changed frames in the first fill and 9 in the change. Log: `money-neg-5404.log`. |

The first dry run reported 1 changed frame within one value at 1440. That was a race in the script, not motion: the text was read before the screenshot, so a frame taken mid-swap was compared under the old value. The script now re-reads the text after each capture and leaves an in-transit frame out of the pixel comparison, while still checking its value. The original tolerance of 0 changed frames for a settled value is kept.

## Pre-validation on current source with B's real hooks (19 November)

This was run on A's own Vite dev server (`127.0.0.1:5450`, `API_ORIGIN` = A's fixture copy on 8150, both started for this run and stopped after it). It used the scripts exactly as in the diffs, with no hook injection and no pinned clock, because the fixture now sets the estimate's `expires_at` per request. A dev server serves unbundled modules, so this run is evidence of correctness on the source, not the final run on a build.

- **Money check: PASS**, exit 0 (`BT-05-A/money-dev-5450.log`).
  - **Configurator:** at 1024 and 1440, both the first fill and the goal change show 0 changed frames. The values were "Updating…" → USD 10.00 in the first fill, and USD 10.00 → USD 16.00 after the change, with no animation and one height. At 1440 the followed slot is B's `.configuration-price-status`.
  - **Home hero:** at 1024 × 900, 1440 × 900 and 1440 × 1200, the hero ladder's first fill started (`data-fill="initial"` seen) and the change fill ran, both with 0 money slots on screen. The hero shows no price, matching the parent's option A (the MLBB catalog cannot price the hero), so the strict goal-change step was skipped there as designed.
- **Lifecycle check, BT-05 mode: PASS**, exit 0 (`BT-05-A/lifecycle-dev-5450.log`).
  - **Cold:** `/games`, `/terms` and `/` requested no scene code and showed no canvas. That includes the content check, which in a dev server also covers the unbundled three.js module.
  - **Navigation:** all hops ran through real visible links: "See all games" on `/`, then the hub, the boosting list, the footer terms link and the logo.
  - **Stage routes:** the hub held its 3 textures, 2 geometries and 2 programs, identical across rounds. The boosting list was `ready` with an empty host.
  - **After the keep-alive:** 0 canvases, with 2 contexts created and 2 released.

## Final runs on build 6 (19 November)

- **Target:** B's build 6, served on B's production preview `http://impla.localhost:5401` (`frontend/server.mjs`, `NODE_ENV=production`, B's fixture copy on 8175). The build output is dated 20:02 local.
- **Browser:** headless Chromium with the GPU arguments. Label: **headless GPU (checks passed)**.
- **Liveness:** the probe ran before the money run, between the two runs and after them, at 1440 DPR 2, 1440 DPR 1, 1024 and 390:
  - renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
  - visible, rAF 121–122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired, all PASS;
  - `/` shows no canvas, which is correct now that the home page has no 3D.
- **Scheduling:** B held its own §4 measurement until these runs finished.
- **Files:** `BT-05-A/final-build6/`.

| Check | Result |
|---|---|
| **Money** (`money.log`) | **PASS**, exit 0. At 1024 and 1440, the configurator first fill and goal change show **0 changed frames**. The values were "Updating…" → USD 10.00, then USD 10.00 → USD 16.00, with no in-between value, no animation and one height. At 1024 × 900, 1440 × 900 and 1440 × 1200, the hero ladder's first fill and change fill show 0 changed frames with no money on screen, and the hero shows no price (option A). |
| **Lifecycle, BT-05 mode** (`lifecycle.log`) | **PASS**, exit 0. `/games`, `/terms` and `/` requested no scene code and showed no canvas, cold. All hops ran through real visible links. The hub held 3 textures, 2 geometries and 2 programs, identical in all 3 rounds. The boosting list's stage never became ready in any round, as at the `427ba50f` baseline. After the keep-alive: 0 canvases, 4 contexts created and 4 released, host disposed. |

This closes A's BT-05 runtime acceptance.

## Script diffs

`BT-05-A/check-scene-money.diff` and `BT-05-A/check-scene-lifecycle.diff` (`git diff` against `HEAD`).
