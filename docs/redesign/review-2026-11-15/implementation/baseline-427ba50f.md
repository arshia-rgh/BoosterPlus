# Performance baseline at `427ba50f`

Implementer A, 15 November 2026. This is the measurement baseline from `implementation-plan.md` §3 (pre-step) and §4 step 12, plus note 2's 1024 × 768 profile, along with the current lifecycle and money checks (steps 10 and 11). It is reporting only: step 12 has no threshold. Later batches report their change against these figures.

## What was measured

- **Build:** the review servers' build, made on 15 Nov at 01:13 from `main` `427ba50f` (`env/build.log`). This build was served unchanged, and B ran no build during the measurement. The served assets were checked against `frontend/build/storefront/client/assets`. B's uncommitted BT-01 source edits were in the checkout but not in the served build.
- **Origin:** `http://parent.localhost:5301` (`frontend/server.mjs`, `NODE_ENV=production`), with the fixture API on 127.0.0.1:8100 after the parent's restart. The state was fresh, and every browser context was new and signed out, so the scenario was `rich`.
- **Browser:** the repository's Playwright Chromium, new headless mode, launched with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, the same arguments every scene script uses. Label: **headless GPU (checks passed)**, per `environment.md` §10.
- **Window:** measurement ran from 12:41:57Z to 13:01:01Z, exit 0, all 40 runs done. The lifecycle and money checks followed right after, both exit 0. The last run (the post-check liveness probe) ended at 13:04:38Z. B's first build after "baseline done" began writing `frontend/build` at about 13:06:20Z, so every figure here comes from the 427ba50f assets (scratchpad file times).
- **Profiles** (unchanged from the script, plus one):
  - `desktop`: 1440 × 900, DPR 1;
  - `retina`: 1440 × 900, DPR 2;
  - `tablet1024`: 1024 × 768, DPR 1 (**added**, note 2);
  - `phone`: 390 × 844, DPR 3, mobile and touch, 4× CPU, Slow 4G (**emulation**, not a physical device).
- **Routes:** home `/`, hub `/games/mobile-legends`, boosting list `/games/mobile-legends/boosting`, configurator `…/boosting/custom` and `/terms`. Each was run cold and warm.

### The 1024 profile and the unchanged scripts

`frontend/scripts/measure-scenes.mjs` has no 1024 × 768 profile. I was not to edit repo files before the baseline, so the run used a scratchpad copy of the script (SHA-256 of the original: `e047934d…7181c`) with only that profile added. The full diff is `baseline-427ba50f/measure-scenes.1024-profile.diff`: one profile object and the profile list, with no other line changed. The repo script is still unchanged.

When B needs it in the repo for later batches, A adds the same profile to `measure-scenes.mjs`; that is A's file and reporting only. `check-scene-lifecycle.mjs` (`29654c5d…`) and `check-scene-money.mjs` (`912d6ac7…`) ran unmodified from `frontend/`.

## Liveness checks (`environment.md` §6 and §10)

The probe is `baseline-427ba50f/liveness.mjs`: same launch arguments, on `/`, at four viewports, 4 s after `load`. It ran four times: before the measurement, before the lifecycle check, before the money check and after the money check. Every run gave identical results.

| Viewport | Renderer | Visibility | rAF in 2 s | `document.timeline` over 1 s | Test IntersectionObserver | Canvas | Tier / live | Pass |
|---|---|---|--:|--:|---|---|---|---|
| 1440 × 900 DPR 2 | ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version) | visible | 122 | 1,000 ms | fired in 4 ms | 1, 1065 × 1576, not lost | full / hero | yes |
| 1440 × 900 DPR 1 | same | visible | 122 | 1,000 ms | fired in 4 ms | 1, 532 × 788, not lost | full / hero | yes |
| 1024 × 768 DPR 1 | same | visible | 122 | 1,000 ms | fired in 1 ms | 1, 452 × 656, not lost | full / hero | yes |
| 390 × 844 DPR 3 | same | visible | 122 | 1,000 ms | fired in 4 ms | none (by design: Light tier, the phone home has no live WebGL) | light / – | yes |

Raw output: `baseline-427ba50f/liveness-pre-measure.json`, `liveness-pre-lifecycle.json`, `liveness-pre-money.json` and `liveness-post.json`.

## Steps 10 and 11: current checks, unchanged

| Check | Result | Output |
|---|---|---|
| Lifecycle (`check-scene-lifecycle.mjs`) | **PASS**, exit 0 | `/terms` requested no scene chunk. The hub and `/` held the same 3 textures, 2 geometries and 2 programs in every round, and the held set was identical across all 3 rounds. After the keep-alive there were 0 canvases and 5 WebGL contexts, all 5 released; the host was disposed. |
| Money (`check-scene-money.mjs`) | **PASS**, exit 0 | 1024 px: 0 changed frames after the payment text appeared. 1440 px: 0. 1440 × 1200: 0 changed frames after a target change. |

The lifecycle log also records that on `/games/mobile-legends/boosting` the stage never reported `data-ready` in any of the 3 rounds, and the host there was disposed with zero resources. `measure-scenes` likewise reports no `__playoraScenes` on that route at any profile. So at `427ba50f` the boosting list mounts no live stage in headless GPU. The check passes because it only records `ready`. I'm noting it because the boosting list is one of the BT-05 interim stage routes.

Full logs: `baseline-427ba50f/lifecycle.log` and `money.log`.

## Step 12: transfer, LCP, CLS, INP and main-thread time

The kilobyte columns are transfer sizes in units of 1,000 bytes, read from resource timing.
- **Initial** is the transfer up to `load`, plus the navigation request.
- **Deferred** is from `load` to 8 s later, with no input.
- **Interaction** covers the hovers on home's service rows and 20 keyboard changes in the story Climb (home), or 20 target-card clicks (configurator).
- **Scroll** is a scripted 10 s scroll from top to bottom.
- **Scene** counts the scene chunks plus their pictures, layers and posters (the script's `sceneFile` pattern); decoded bytes are in brackets.

"Max event" is the longest Event Timing entry, which is the script's INP proxy. Main-thread busy time is from the CDP `TaskDuration` per phase. **Canvases** is the count after the full scroll, when stages have scrolled out.

| Profile | Route | Cache | Initial KB | Deferred KB | Interaction KB | Scroll KB | Full-scroll KB | Scene KB (decoded) | LCP ms | CLS | Max event ms | Main-thread busy ms load/auto/interaction/scroll | LoAF >100 ms | Tier / live | Canvases |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|--:|---|--:|
| desktop | / | cold | 384 | 300 | 488 | 8 | 1181 | 609 (1638) | 84 | 0 | 288 | 31/169/463/678 | 2 | full / hero | 0 |
| desktop | / | warm | 57 | 49 | 488 | 8 | 602 | 377 (1605) | 56 | 0 | 48 | 41/116/506/850 | 0 | full / hero | 0 |
| desktop | /games/mobile-legends | cold | 1649 | 200 | 0 | 0 | 1849 | 225 (678) | 68 | 0 | 0 | 43/139/5/190 | 0 | full / hub | 0 |
| desktop | /games/mobile-legends | warm | 84 | 5 | 0 | 0 | 89 | 1 (653) | 72 | 0 | 0 | 58/88/5/190 | 0 | full / hub | 0 |
| desktop | /games/mobile-legends/boosting | cold | 719 | 3 | 0 | 0 | 723 | 4 (13) | 52 | 0 | 0 | 47/34/5/215 | 0 | n/a | 0 |
| desktop | /games/mobile-legends/boosting | warm | 89 | 3 | 0 | 0 | 92 | 0 (13) | 60 | 0 | 0 | 48/32/5/198 | 0 | n/a | 0 |
| desktop | /games/mobile-legends/boosting/custom | cold | 757 | 211 | 0 | 0 | 969 | 214 (669) | 68 | 0.015 | 48 | 54/144/604/720 | 0 | full / ascent | 0 |
| desktop | /games/mobile-legends/boosting/custom | warm | 127 | 2 | 0 | 0 | 129 | 1 (669) | 72 | 0.015 | 64 | 59/140/658/809 | 0 | full / ascent | 0 |
| desktop | /terms | cold | 410 | 1 | 0 | 0 | 410 | 0 (0) | 40 | 0 | 0 | 26/28/3/222 | 0 | n/a | 0 |
| desktop | /terms | warm | 146 | 1 | 0 | 0 | 147 | 0 (0) | 56 | 0 | 0 | 37/20/3/288 | 0 | n/a | 0 |
| retina | / | cold | 405 | 300 | 597 | 141 | 1442 | 870 (2105) | 52 | 0 | 88 | 33/168/830/1356 | 1 | full / hero | 0 |
| retina | / | warm | 57 | 49 | 598 | 139 | 844 | 618 (2052) | 72 | 0 | 80 | 55/119/774/1397 | 1 | full / hero | 0 |
| retina | /games/mobile-legends | cold | 1661 | 200 | 0 | 0 | 1861 | 237 (690) | 68 | 0 | 0 | 46/123/3/248 | 0 | full / hub | 0 |
| retina | /games/mobile-legends | warm | 84 | 5 | 0 | 0 | 89 | 1 (653) | 100 | 0 | 0 | 93/103/3/247 | 0 | full / hub | 0 |
| retina | /games/mobile-legends/boosting | cold | 719 | 3 | 0 | 0 | 723 | 4 (13) | 52 | 0 | 0 | 46/35/6/238 | 0 | n/a | 0 |
| retina | /games/mobile-legends/boosting | warm | 89 | 3 | 0 | 0 | 92 | 0 (13) | 68 | 0 | 0 | 41/35/3/243 | 0 | n/a | 0 |
| retina | /games/mobile-legends/boosting/custom | cold | 757 | 211 | 0 | 0 | 969 | 214 (669) | 52 | 0.015 | 48 | 47/135/292/438 | 0 | full / ascent | 0 |
| retina | /games/mobile-legends/boosting/custom | warm | 127 | 2 | 0 | 0 | 129 | 1 (669) | 56 | 0.015 | 48 | 49/127/589/822 | 0 | full / ascent | 0 |
| retina | /terms | cold | 410 | 1 | 0 | 0 | 410 | 0 (0) | 40 | 0 | 0 | 25/28/2/270 | 0 | n/a | 0 |
| retina | /terms | warm | 146 | 1 | 0 | 0 | 147 | 0 (0) | 52 | 0 | 0 | 40/21/3/285 | 0 | n/a | 0 |
| tablet1024 | / | cold | 373 | 300 | 490 | 6 | 1169 | 597 (1626) | 48 | 0 | 48 | 33/169/765/1173 | 0 | full / hero | 0 |
| tablet1024 | / | warm | 57 | 49 | 490 | 6 | 602 | 377 (1605) | 48 | 0 | 48 | 43/106/693/1048 | 0 | full / hero | 0 |
| tablet1024 | /games/mobile-legends | cold | 882 | 200 | 0 | 0 | 1082 | 216 (668) | 64 | 0 | 0 | 41/138/6/258 | 0 | full / hub | 0 |
| tablet1024 | /games/mobile-legends | warm | 84 | 5 | 0 | 0 | 89 | 1 (653) | 68 | 0 | 0 | 57/93/5/234 | 0 | full / hub | 0 |
| tablet1024 | /games/mobile-legends/boosting | cold | 719 | 3 | 0 | 0 | 723 | 4 (13) | 48 | 0 | 0 | 47/34/6/244 | 0 | n/a | 0 |
| tablet1024 | /games/mobile-legends/boosting | warm | 89 | 3 | 0 | 0 | 92 | 0 (13) | 60 | 0 | 0 | 46/33/5/223 | 0 | n/a | 0 |
| tablet1024 | /games/mobile-legends/boosting/custom | cold | 757 | 211 | 0 | 0 | 969 | 214 (669) | 56 | 0.017 | 48 | 47/130/565/795 | 0 | full / ascent | 0 |
| tablet1024 | /games/mobile-legends/boosting/custom | warm | 127 | 2 | 0 | 0 | 129 | 1 (669) | 72 | 0.017 | 48 | 57/129/609/884 | 0 | full / ascent | 0 |
| tablet1024 | /terms | cold | 410 | 1 | 0 | 0 | 410 | 0 (0) | 40 | 0 | 0 | 26/28/3/274 | 0 | n/a | 0 |
| tablet1024 | /terms | warm | 146 | 1 | 0 | 0 | 147 | 0 (0) | 52 | 0 | 0 | 38/20/4/234 | 0 | n/a | 0 |
| phone | / | cold | 411 | 189 | 124 | 42 | 766 | 224 (231) | 7464 | 0 | 40 | 226/114/271/268 | 1 | n/a | 0 |
| phone | / | warm | 63 | 42 | 124 | 42 | 271 | 166 (179) | 1264 | 0 | 48 | 254/78/284/203 | 0 | n/a | 0 |
| phone | /games/mobile-legends | cold | 1658 | 0 | 0 | 0 | 1658 | 4 (13) | 13820 | 0 | 0 | 435/6/5/87 | 1 | n/a | 0 |
| phone | /games/mobile-legends | warm | 88 | 0 | 0 | 0 | 88 | 0 (13) | 1276 | 0 | 0 | 277/54/5/64 | 0 | n/a | 0 |
| phone | /games/mobile-legends/boosting | cold | 723 | 0 | 0 | 0 | 723 | 4 (13) | 5316 | 0 | 0 | 332/2/5/90 | 1 | n/a | 0 |
| phone | /games/mobile-legends/boosting | warm | 92 | 0 | 0 | 0 | 92 | 0 (13) | 728 | 0 | 0 | 299/21/5/83 | 0 | n/a | 0 |
| phone | /games/mobile-legends/boosting/custom | cold | 758 | 210 | 0 | 0 | 969 | 214 (669) | 5716 | 0.019 | 64 | 412/225/723/257 | 1 | light / ascent | 0 |
| phone | /games/mobile-legends/boosting/custom | warm | 127 | 2 | 0 | 0 | 129 | 1 (669) | 740 | 0.019 | 64 | 327/339/728/227 | 0 | light / ascent | 0 |
| phone | /terms | cold | 410 | 0 | 0 | 0 | 410 | 0 (0) | 2884 | 0 | 0 | 221/8/3/121 | 1 | n/a | 0 |
| phone | /terms | warm | 146 | 1 | 0 | 0 | 147 | 0 (0) | 676 | 0 | 0 | 224/55/4/255 | 0 | n/a | 0 |

### Scene frames (`window.__playoraScenes.frames`)

Frame figures are CPU and GPU time per drawn frame and the rAF interval, all 95th percentiles in ms.

| Profile | Route | Cache | Frames | CPU p95 | GPU p95 | rAF p95 | Interaction frames: n (CPU / GPU / rAF p95) | Interactions | Scene startup ms (module, assets, compile, firstFrame) |
|---|---|---|--:|--:|--:|--:|---|--:|---|
| desktop | / | cold | 254 | 1 | 0.7 | 16.8 | 295 (0.6 / 0.7 / 16.8) | 24 | 2.5, 22.6, 36.3, 34.2 |
| desktop | / | warm | 254 | 1 | 0.6 | 16.7 | 241 (1 / 1.1 / 16.8) | 24 | 0.9, 12.7, 24.4, 27.7 |
| desktop | /games/mobile-legends | cold | 0 | – | – | – | 53 (0.6 / 0.3 / 16.7) | 0 | 2.1, 15, 29.1, 29 |
| desktop | /games/mobile-legends | warm | 0 | – | – | – | – | 0 | 1.1, 20.1, 32.4, 30 |
| desktop | /games/mobile-legends/boosting | cold | 0 | – | – | – | – | 0 | – |
| desktop | /games/mobile-legends/boosting | warm | 0 | – | – | – | – | 0 | – |
| desktop | /games/mobile-legends/boosting/custom | cold | 41 | 0.8 | 0.5 | 16.8 | 2 (0.3 / – / 0.1) | 20 | 2.5, 49.5, 64.1, 27.4 |
| desktop | /games/mobile-legends/boosting/custom | warm | 41 | 0.9 | 0.5 | 16.7 | 2 (0.3 / – / 0) | 20 | 1.5, 41, 54.6, 28.3 |
| desktop | /terms | cold | 0 | – | – | – | – | 0 | – |
| desktop | /terms | warm | 0 | – | – | – | – | 0 | – |
| retina | / | cold | 254 | 1.2 | 1.1 | 16.7 | 289 (1.6 / 1.1 / 16.7) | 24 | 2.2, 17.2, 31.4, 32 |
| retina | / | warm | 253 | 1.3 | 1.1 | 16.7 | 235 (1.7 / 1.1 / 16.7) | 24 | 1.3, 20.6, 34.1, 30.6 |
| retina | /games/mobile-legends | cold | 0 | – | – | – | 54 (0.7 / 0.6 / 16.8) | 0 | 2.1, 14.8, 28.1, 29 |
| retina | /games/mobile-legends | warm | 0 | – | – | – | – | 0 | 1.1, 20.6, 32.7, 33.5 |
| retina | /games/mobile-legends/boosting | cold | 0 | – | – | – | – | 0 | – |
| retina | /games/mobile-legends/boosting | warm | 0 | – | – | – | – | 0 | – |
| retina | /games/mobile-legends/boosting/custom | cold | 41 | 0.3 | 0.4 | 16.8 | 2 (0.3 / – / 0) | 20 | 2.5, 44.6, 58.4, 25.1 |
| retina | /games/mobile-legends/boosting/custom | warm | 41 | 0.8 | 0.5 | 16.8 | 2 (0.3 / – / 0.1) | 20 | 1.6, 37.4, 51, 24.7 |
| retina | /terms | cold | 0 | – | – | – | – | 0 | – |
| retina | /terms | warm | 0 | – | – | – | – | 0 | – |
| tablet1024 | / | cold | 250 | 1.4 | 0.5 | 16.8 | 298 (1.8 / 0.5 / 16.8) | 24 | 2.1, 15.4, 29.7, 31.6 |
| tablet1024 | / | warm | 250 | 1.3 | 0.5 | 16.8 | 196 (1.6 / 0.5 / 16.8) | 24 | 1.2, 18.1, 31.5, 30.4 |
| tablet1024 | /games/mobile-legends | cold | 0 | – | – | – | 53 (0.7 / 0.2 / 16.7) | 0 | 2.3, 14.9, 29, 28.3 |
| tablet1024 | /games/mobile-legends | warm | 0 | – | – | – | – | 0 | 1, 19.3, 31.2, 31.6 |
| tablet1024 | /games/mobile-legends/boosting | cold | 0 | – | – | – | – | 0 | – |
| tablet1024 | /games/mobile-legends/boosting | warm | 0 | – | – | – | – | 0 | – |
| tablet1024 | /games/mobile-legends/boosting/custom | cold | 41 | 0.9 | 0.2 | 16.8 | 2 (0.3 / – / 0) | 20 | 2.5, 44.1, 59, 24.8 |
| tablet1024 | /games/mobile-legends/boosting/custom | warm | 41 | 0.7 | 0.2 | 16.8 | 2 (0.4 / – / 0) | 20 | 1.4, 35.9, 49.3, 24.5 |
| tablet1024 | /terms | cold | 0 | – | – | – | – | 0 | – |
| tablet1024 | /terms | warm | 0 | – | – | – | – | 0 | – |
| phone | / | cold | 0 | – | – | – | – | 24 | – |
| phone | / | warm | 0 | – | – | – | – | 24 | – |
| phone | /games/mobile-legends | cold | 0 | – | – | – | – | 0 | – |
| phone | /games/mobile-legends | warm | 0 | – | – | – | – | 0 | – |
| phone | /games/mobile-legends/boosting | cold | 0 | – | – | – | – | 0 | – |
| phone | /games/mobile-legends/boosting | warm | 0 | – | – | – | – | 0 | – |
| phone | /games/mobile-legends/boosting/custom | cold | 41 | 1 | 0.1 | 16.7 | 2 (0.9 / – / 33.3) | 20 | 690.9, 2298, 2320.7, 36.5 |
| phone | /games/mobile-legends/boosting/custom | warm | 41 | 1 | 0.1 | 16.8 | 2 (0.9 / – / 33.2) | 20 | 5.3, 1245.8, 1265.9, 42.6 |
| phone | /terms | cold | 0 | – | – | – | – | 0 | – |
| phone | /terms | warm | 0 | – | – | – | – | 0 | – |

## Reading the baseline (facts only, no thresholds)

- **Home** carries the most 3D:
  - scene transfer 609 KB at desktop, 870 KB at Retina and 597 KB at 1024, against 224 KB on the phone (the phone story has no live WebGL);
  - full-scroll transfer is 1,181, 1,442, 1,169 and 766 KB respectively.

  BT-05 removes most of this.
- **Hub** cold initial transfer is 1,649 KB at desktop, 1,661 at Retina, 882 at 1024 and 1,658 on the phone. It is the largest initial load of the five routes, mostly painting and key-art bytes outside the `sceneFile` pattern. BT-06 owns it.
- **Configurator** scene transfer is 214 KB (decoded 669) at every profile, and CLS is 0.015 at desktop and Retina, 0.017 at 1024 and 0.019 on the phone. The 20 target clicks drew only 2 scene frames, because the stage renders on demand.
- **`/terms`** is the no-stage control. It requests no scene code at any profile, with a cold initial transfer of 410 KB.
- **Phone LCP** (Slow 4G, 4× CPU emulation, cold) is 7,464 ms on home, 13,820 on the hub, 5,316 on the boosting list, 5,716 on the configurator and 2,884 on `/terms`. Desktop LCPs are 40–100 ms on localhost and say little.
- **Home frame cost** is a CPU p95 of 1.0–1.4 ms and a GPU p95 of 0.5–1.1 ms, at a 16.7–16.8 ms rAF p95 (60 Hz pacing in headless) on the Full tier.

## Limits

- Headless GPU only. There is no physical phone and no natural trackpad scrolling (`environment.md` §11 gap). The phone profile is emulation.
- localhost serving makes the desktop LCP and transfer timing unrepresentative of real networks. The transfer sizes themselves are real (compressed responses from `server.mjs`).
- One run per cell, with no repeats or variance. Main-thread figures can vary between runs by several tens of ms.
- The configurator interactions hit `.rank-card` elements, which BT-03 removes. After BT-03 the script's interaction step on that route finds nothing and reports 0 interactions. A will retarget that step to the ladder stops, as a structural change only, and record it.

## Files

`baseline-427ba50f/`:
- `measure.json` (raw, 40 results; SHA-256 `a6489cf8…ba35`), `measure.log`, `measure.started`, `measure.ended`;
- `lifecycle.log`, `money.log`;
- `liveness-*.json`, `liveness.mjs`;
- `measure-scenes.1024-profile.diff`.
