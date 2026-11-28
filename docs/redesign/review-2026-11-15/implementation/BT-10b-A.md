# BT-10b · A part: plan for a Three.js build within 130 KB

Implementer A, 20 November 2026. Plan only, in source. There is no app build and no limit change. The parent asked for this before the owner's side-by-side (OA-2), because Three.js as built today is **135,951 B gz**: `three.module` 83,177 plus `three.core` 52,256. R-018's cap, which is D10's first-view limit, is **130 KB gz** (`130 * 1000` in `check-scene-budget.mjs` flag mode).

## Measurements

These are scratch bundles of candidate medallion entries, made with the project's own `rolldown` (Vite 8's bundler, `minify: true`) against the installed three 0.187.0. They are gzipped with Node zlib at its default level, as the budget check does. Scripts are in `BT-10b-A/three-size/`. The app's real chunking (a separate `three.*` chunk) can differ by a few hundred bytes, so the margins below are estimates until BT-10b's review build is measured by the budget check itself.

The base entry is one medallion: `WebGLRenderer` (antialias, alpha), `Scene`, `PerspectiveCamera`, `Group`, one `CylinderGeometry` coin, `MeshStandardMaterial` (metal rim plus the asset-1 face as `map` on both caps), ambient and directional lights, `TextureLoader`, `SRGBColorSpace` and `setAnimationLoop`.

| Entry | gz bytes | vs 130,000 |
|---|---|---|
| All of three (`export *`) | 185,494 | over |
| Base | 131,136 | **over by 1,136** |
| Base + room environment (`PMREMGenerator` + `RoomEnvironment`, for metal reflections) | 132,874 | over |
| Base + `GLTFLoader` | 152,342 | over |
| Base, GLSL comments trimmed (prebuilt module) | 130,411 | over by 411 (prebuilt shaders are already mostly trimmed) |
| Base, from `three/src` with GLSL trim and an XR-manager stub | 122,049 | under, but the source build costs 4.5 KB more to start with, and a stub inside `WebGLRenderer` is fragile |
| **Base, unused shader chunks pruned** | **125,513** | **4,487 under** |
| Base + room environment, pruned (keeps `cube_uv_reflection_fragment`) | 127,223 | 2,777 under |
| Base + shadow programs, pruned | 126,986 | 3,014 under |
| Base + `GLTFLoader`, pruned | 146,643 | over |
| Unlit `MeshBasicMaterial` only, pruned | 111,121 | 18,879 under |

**Why import trimming isn't enough.** `WebGLRenderer` itself pulls in most of three: every material's GLSL, `WebGLBackground`, `WebGLShadowMap`, the XR manager and `PMREMGenerator`. None of that is tree-shakeable, because the shaders sit in two lookup objects (`ShaderChunk` and `ShaderLib`) that the renderer reads by name at run time. The medallion's own imports add little on top.

## Proposed build

1. **Procedural medallions, no glTF.** Use `CylinderGeometry` or `LatheGeometry` with the asset-1 face as a texture, which is BT-10b step 1's prototype. `GLTFLoader` costs about 21 KB gz and can't fit even after pruning (146,643). So asset 5's "glTF files into `public/artwork/medallions/`" doesn't fit R-018 through three's loader. If the owner wants authored models, they need either a tiny single-mesh loader of our own (a few KB, not measured) or a higher cap, which is an owner decision. Recorded as an open point for OA-2, not decided here.
2. **Shader-chunk prune, medallion builds only.** A build-time transform on `three/build/three.module.js`:
   - **What it does.** It empties every `ShaderChunk` string that the medallion's compiled programs can't reach. The kept set is computed, not hand-listed: start from the programs the medallion uses (`meshphysical_vert` and `meshphysical_frag`, since `MeshStandardMaterial` compiles the physical program; plus `cube_uv_reflection_fragment` if the room environment is used) and follow every `#include <…>`, including those inside `#ifdef` branches, so every define combination of those programs keeps its chunks.
   - **Effect.** 89 of 141 chunk strings are kept and 52 emptied (44,349 characters), for 125,513 B gz.
   - **Where.** A new file under A's ownership, `scripts/three-shader-prune.mjs` (proposed). It is wired in `vite.config.ts` (B) only when `VITE_REVIEW_MEDALLIONS=1`, or in normal builds only if the medallions are approved. It is a handoff to B in BT-10b.
3. **Renderer settings that keep the pruned set valid:** no `scene.background` texture (the background programs are pruned), `shadowMap.enabled = false` (the shadow programs are pruned; the medallion is a small, self-lit object), no XR, and materials limited to `MeshStandardMaterial`. A new material or a shadow means adding its program to the kept roots, which the build computes, and re-measuring.
4. **Lighting choice:** either direct lights only (125,513, the largest margin) or the room environment for metal reflections (127,223). That's a look decision for the side-by-side; both fit.

## Risks and checks (for BT-10b)

- **A pruned chunk the medallion needs** would fail shader compilation at run time. Mitigations:
  - The kept set is derived from the `#include` graph, not written by hand.
  - A BT-10b test compiles every medallion material under each tier with `renderer.debug.checkShaderErrors = true` and asserts program link status. It runs in the headless GPU browser with the §10 checks recorded.
  - The prune runs only in medallion builds; normal builds carry no three at all (BT-10a).
- **Margin:** 2.8–4.5 KB. A later three upgrade or an extra class can use it up. The budget check's flag mode (`Three.js (gzip, R-018)`) is the gate; if it fails, a feature is removed before any limit is reconsidered.
- **Not used:** the XR stub (saves about 3.5 KB, but patches renderer internals); a source build of three (starts 4.5 KB larger); a lower gzip or brotli figure (the cap is measured as gzip, as the check does).

## Alternative for the owner, if neither margin is acceptable

**A hand-written WebGL 2 medallion with no three.** A coin with one lit material and one texture is a few hundred lines; it is estimated at 10–20 KB gz, but not measured. That frees almost all of the cap, at the cost of maintaining our own shader and lighting. R-018 permits three only if the medallions are approved, so this stays within the rules too.

## Not done here

No app build, no change to any limit, no Vite configuration change and no medallion code. The prune transform exists only as a measurement plugin (`three-size/measure3.mjs`). Each number above is a scratch-bundle measurement and must be confirmed by `check-scene-budget.mjs` flag mode on BT-10b's review build.

## Implementation in source (20 November 2026, after the parent's agreement)

The parent agreed: procedural medallions with the shader-chunk prune, only under `VITE_REVIEW_MEDALLIONS=1`; asset-1 faces; both lighting looks in the side-by-side; no glTF, no new asset and no limit change. Source only; no build. Handoff H-BT10b-1 covers B's `root.tsx` loader and `vite.config.ts` wiring.

| File (A) | What it is |
|---|---|
| `scripts/three-shader-prune.mjs` (+ `.d.mts`) | The Vite and Rolldown plugin; details below. |
| `app/catalog/medallion-slot.tsx` | The I-1 slot, now implemented. It renders nothing without the root's loader (every normal build, and every admin or booster build), under reduced motion (device or setting, via `useMotionReduced`), or when `localStorage["playora.review.medallions"]` is `"off"`. It imports no scene code. |
| `app/catalog/medallion.tsx` | The lazily loaded module, whose chunk is named `medallion-*`, which is what the budget check's flag mode expects. Full tier only (`scenes/gate.ts` `selectTier`). One decorative `<canvas aria-hidden>` laid over the endpoint box. It exposes `window.__playoraMedallions.shaderReport` for the shader-link check. |
| `app/catalog/medallion-scene.ts` | The three code, described below. |
| `app/catalog/medallion.css` | The canvas over the box (`inset: 0`, round). It hides the 2D emblem only when `data-medallion="ready"`. No motion. |
| `scripts/check-medallion-shaders.mjs` | The headless-GPU shader-link check, described below. |
| `app/catalog/medallion-prune.test.ts`, `medallion.test.tsx` | 15 tests, listed below. |
| `app/ui/reduced-motion.ts` | Adds `useMotionReduced()` (device or setting). It tolerates a missing `matchMedia`, as in jsdom. |

**The prune, as built.**
- **Inputs:** material types, not hand-listed chunks: `MeshStandardMaterial`, `MeshBasicMaterial` and `MeshLambertMaterial` (RoomEnvironment's area lights). They are resolved through three's own `shaderIDs` and `ShaderLib` tables.
- **Kept:** every chunk those programs reach through `#include`, including inside `#ifdef`. Also every chunk or program that renderer code names directly (PMREM's `ShaderChunk.cube_vert`), and the chunks included by inline shader strings. `background` and `backgroundCube` are excluded as unused programs, because the medallion never sets `scene.background`.
- **Also emptied:** a kept chunk whose whole body is one `#ifdef X … #endif`, with no top-level `#else` or `#elif`, where X is a feature the medallion never enables (23 features listed in the script: fog, skinning, morphs, transmission, iridescence, the unused maps and so on). `USE_MAP`, `USE_ENVMAP`, alpha test, tone mapping and dithering stay.
- **Failure mode:** it throws, failing the build, if three's layout or a material's program can't be found.
- **On three 0.187.0:** 67 chunks kept, 74 emptied (38 of them by the feature rule).

**Measured** with the real plugin on a medallion entry like the module: unlit face, metal rim and plates, RoomEnvironment, all three materials (`three-size/medallion-entry.js`, `measure4.mjs`). Without the prune it's 133,099 B gz; with it, **125,391 B gz, 4.6 KB under** R-018's 130 KB cap. Two earlier drafts of the prune were wrong in opposite ways, and the build-time test now guards both:
- one kept too much: a template-literal scan spanned the chunk definitions (130,201 bytes);
- one kept too little: it missed the materials RoomEnvironment uses.

The app's real figure is whatever `check-scene-budget.mjs` flag mode reports on the review build.

**The scene** (`medallion-scene.ts`, plan step 1 and threejs §4):
- **Coin:** a procedural coin, diameter 1.0 and thickness 0.16: an open cylinder rim, metal plates, and an unlit emblem decal on each face.
- **Face:** from the asset-1 256 px sheet (`ranks-256-v2.webp`). Each family is its sprite cell, in `rankFamilies` order.
- **Colour match:** no tone mapping and sRGB output, so the face at rest equals the flat emblem's colour. At rest the front face spans the endpoint box exactly, as the sprite cell does.
- **Camera:** an 18° perspective camera, which is ≤ 20°.
- **Renderer:** one shared `WebGLRenderer` on its own canvas draws each endpoint and copies the frame into that endpoint's 2D canvas, so there are never two contexts. DPR is capped at 2.
- **Rendering on demand:** a first frame, a resize, a context restore, and the turn when an endpoint's family changes (half a revolution in 360 ms, eased out). No loop at rest.
- **Context loss:** the 2D emblems return (`data-medallion` is removed) until the context is restored.
- **Detach:** the last endpoint disposes every geometry, material and texture and forces a context loss.
- **Lighting looks:** `localStorage["playora.review.medallion-light"]` is `"room"` (RoomEnvironment through PMREM, the default) or `"direct"` (ambient plus directional).
- **Rim colour:** neutral steel (`#c9d3cd`): never champagne (money only) or jade (actions only). That's a design call for the reviewers.

**The shader-link check** (`check-medallion-shaders.mjs <origin>`). It runs against the parent's review build only, in headless Chromium on the GPU at 1440 × 900, DPR 2.
- It records the four §10 liveness checks and the renderer string; a software renderer fails.
- It waits until both hero-ladder endpoints have drawn (`data-medallion="ready"`).
- It then has the module compile its scene under **both** lighting looks and reads every program's `LINK_STATUS` and info log.
- It fails on an unlinked program, a `Shader Error`/WebGL console message, or a page error.

**Tests (jsdom, no WebGL; A's own run):**
- **Prune, 8 tests, against the installed three:**
  - every chunk reachable from the medallion programs is kept unchanged, or is a whole-guard chunk for an unused feature;
  - every `#include` in a kept chunk resolves;
  - the unused programs, including the background ones, are emptied;
  - nothing but shader strings changes;
  - the map, environment-map and lambert paths are kept;
  - an unknown layout or material throws;
  - the plugin touches only `three/build/three.module.js`;
  - the `wholeGuard` cases (branches, trailing code and nesting).
- **Medallion, 7 tests:**
  - no loader, reduced motion (device and setting) or the toggle off each render nothing and load nothing;
  - on the Full tier it loads, attaches once, turns on a family change without re-attaching, and detaches on unmount;
  - below Full it keeps the 2D emblem;
  - face cells left to right;
  - the turn is ≤ 360 ms, eased out.

**Checks run:** typecheck (three apps); ESLint on every changed file; Stylelint on both CSS files; Prettier. Vitest: 21 files / 197 tests pass (A's tests plus `rank-ladder.test.tsx`). An earlier run failed 4 cases in `rank-ladder.test.tsx` and `scenes/ascent-model.test.tsx` on `window.matchMedia is not a function`: the slot now asks for reduced motion, and jsdom has no `matchMedia`. `reduced-motion.ts` now tolerates that, and B is asked to confirm on the full suite.

**Flagged build results (20 November).** The parent built `VITE_REVIEW_MEDALLIONS=1` into `frontend/build-review-medallions/` and serves it on 5305 against fixture 8100; `frontend/build` is untouched.
- **Budget, flag mode (B's run, `--build=build-review-medallions/build --boundary`):**
  - Three.js 128,124 / 130,000 B gz;
  - three + medallion 129,101 / 150,000;
  - staff bundles clean.
- **Shader-link check (A, `check-medallion-shaders.mjs http://impla.localhost:5305`): PASS.** Log: `BT-10b-A/flagged/shaders.log`.
  - Liveness: visible, 97 frames in 2 s, timeline 1,000 ms, IntersectionObserver 5 ms. Renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`.
  - Both hero endpoints drew a frame.
  - Room look: 5 programs, all linked. Direct look: 2 programs, all linked. No shader or WebGL console messages, no page errors.
  - The program names in the log are blank: three 0.187 names a program after `material.name`, which is empty here. The source now reports the material type instead (`program.type`), a diagnostics-only change in `medallion-scene.ts`. It takes effect on the next flagged build; the link results don't depend on it. Typecheck, ESLint, Prettier and the medallion tests pass.
- **Side-by-side for the owner:** `BT-10b-A/side-by-side/` (README, captures, script).
  - The pairs show flat (5301) against medallion (5305) on the custom boost Goal step, Epic V → Legend V, at 1440 × 900, DPR 2: one flat capture, one per look.
  - **A's look:** the face matches the flat emblem. The steel plate shows through the sprite's transparent corners, so each endpoint reads as a pale disc: near white in the room look, mid grey in the direct look. That makes the endpoints much heavier than the other stops. A darker plate is a possible design change, not made here (README).

**Gap between the estimate and the build: 2,733 B** (125,391 estimated, 128,124 built). The parent's message rounds it to 2.8 KB.
- **What the estimate measured:** three plus a minimal stand-in entry (`three-size/medallion-entry.js`), bundled with rolldown and the prune plugin.
- **What R-018's figure counts:** the whole chunk that carries three. The build doesn't split three into its own chunk, so the built figure is `medallion-*.js`, which holds three plus A's medallion scene and component code.
- **Re-measured the same way, with the real modules as entries** (React, CSS, `rank-emblem` and the slot left external):
  - `medallion-scene.ts`: 127,036 B gz (+1,645 B over the stand-in);
  - `medallion.tsx` (scene plus component): 128,043 B gz (+1,007 B more).
  - The last 81 B is the difference between this standalone bundle and the app build.
- **Conclusion:** the gap is A's own medallion code counted inside the three chunk. Three.js itself is still about 125.4 KB gz. The cap still passes with 1,876 B to spare, which leaves little room for medallion code. Any addition to the medallion module counts against R-018 until three is split into its own chunk.

**Open: one unexplained test failure (20 November).** After B's H-BT10a-1 source changes, one combined A run (20 files) failed `medallion.test.tsx` › "loads the medallion and attaches the endpoint on the Full tier" after 48 ms: an assertion after the medallion loaded, not a `waitFor` timeout. The assertion message wasn't captured. It didn't reproduce: 3 runs alone, then 8 combined runs of up to 191 tests, all passed. The cause isn't established, so no blind change was made. The file is rerun on every check from now on, and B is asked to report it if their full suite shows it. Typecheck passed with B's changes.

**Fix (20 November): no `.d.mts`.** B's `npm run lint` crashed on `scripts/three-shader-prune.d.mts`: it sits in no tsconfig project, so the type-aware rule `@typescript-eslint/await-thenable` couldn't load. The file is removed. `medallion-prune.test.ts` now loads the plugin at run time, through a `file:` URL built from the working directory, and declares the module's shape locally. Results: `npx eslint scripts` exit 0; typecheck passes; the 15 medallion tests pass.

**Darker plate (20 November).** After the first side-by-side, the owner said "Try a darker plate" (relayed by the parent).
- **The change, in `medallion-scene.ts` only:** the coin's two flat plates get their own metal material (metalness 1, roughness 0.38, like the rim), in dark green.
  - The rim stays neutral steel `#c9d3cd`.
  - The face stays unlit, so the emblem colour still equals the flat one.
  - No champagne, no jade.
- **Calibration (one short headless GPU run, Apple M4 Pro ANGLE Metal):** the plate alone rendered face-on, with each look's exact lights. Script: `BT-10b-A/flagged/plate-calibration-*`. The target is the emblem box's `--surface-2`, `#12241d`.

  | Look | Base | Renders | Notes |
  | --- | --- | --- | --- |
  | room | `#07110d` | `#162720` | the old steel plate rendered `#ffffff` |
  | direct | `#26493c` | `#11251e` | the old steel plate rendered `#727874` |

  One base can't serve both looks. RoomEnvironment lifts a metal plate about 2.3×, while the direct look's key light misses the camera, so a metal plate there is almost black (base `#12241d` renders `#06100c`). A non-metal plate turns grey under the room look (`#5a625f`), so the plate stays metal and keeps the green hue.
- **Size:** standalone measure of `medallion.tsx` with three and the prune: 128,043 → 128,067 B gz (+24 B). Built (B, rebuild 2): **Three.js 128,167 / 130,000 B gz, +43 B** over the first build (A's estimate was +24), leaving 1,833 B; three + medallion 129,144 / 150,000; boundary passes. The prune again kept 67 chunks and emptied 74. Logs: `BT-10b-B-medallion-build/rebuild-2/`.
- **Checks:** typecheck (three apps), ESLint clean, Prettier, and the medallion tests (17 pass).
- **On rebuild 2 (5305 restarted by the parent):**
  - **Shader-link check: PASS** (`BT-10b-A/flagged/shaders-plate-dark.log`).
    - Liveness: visible, 119 frames in 2 s, timeline 1,000 ms, IntersectionObserver 4 ms; renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`.
    - Both endpoints drew.
    - Room look: 5 programs, all linked (MeshStandardMaterial ×3, MeshLambertMaterial, MeshBasicMaterial). Direct look: 2, all linked (MeshStandardMaterial, MeshBasicMaterial).
    - Program names now print.
  - **Side-by-side:** `BT-10b-A/side-by-side/plate-dark/`, with the same climb, size and DPR as the first set. The first set is kept.
  - **A's look:** both looks render the plate as a dark green disc close to the box, so the endpoints keep the ladder's weight. The rim edge and a soft falloff give the 3D read.


## Step 2: ship the coins (20 November, source only)

**Owner OA-2:** "Ship 3D coins." These are the procedural darker-plate coins with room lighting, in the normal build (no flag), on the Full tier only, on the home hero, the configurator and the package page. No glTF and no assets 5 or 6. The R-018 and D10 caps are unchanged. Round 9 G8 (shared) and threejs note N-1 go into the same build as B's G1–G8.

**A's source changes:**
- **`catalog/medallion-loader.ts` (new, storefront only).**
  - Waits for `load` plus an idle moment, so the coins never compete with the first render or the LCP.
  - Then a no-download check: width ≥ 1024 and a fine pointer, so phones and tablets fetch nothing.
  - Then `scenes/gate.ts` `selectTier`, from its own chunk, under the existing 2 KiB gate limit.
  - Only on the Full tier does it import the medallion chunk. Otherwise it rejects and the 2D emblem stays. One decision per document.
- **`catalog/medallion-slot.tsx`:** the review toggle is removed. Null context (admin, booster) or reduced motion (device or setting) renders nothing and never calls the loader.
- **`catalog/medallion.tsx`:**
  - the tier check moved to the loader;
  - a canvas exists only while its endpoint box is displayed (a read-only ladder renders both its track and its From/To rows, and CSS shows one);
  - `window.__playoraMedallions.memory()` for the lifecycle check.
- **`catalog/medallion-scene.ts`:**
  - room lighting only, with the direct look removed;
  - plate `#07110d`;
  - one `release()` for detach and the shader report (it now also disposes the face maps);
  - **the face is the endpoint emblem's own `<img>` `currentSrc`**, the AVIF or WebP sheet at 1× or 2× that the `<picture>` already downloaded. So the coins fetch no image of their own, and with no loaded emblem the 2D fallback stays.
  - Why: the review prototype loaded `ranks-256-v2.webp` (130,958 B) a second time, which on its own exceeded D10's 130 KB first-view cap.
- **G8:**
  - `ui/reduced-motion.ts` is the only reader of the device request (`deviceMotionReduced`, `onMotionReduced`).
  - `ui/motion.ts`, `ui/foundation.tsx` (MotionRoot) and `scenes/gate.ts` use those helpers. The gate's `reducedMotion` is now `motionReduced()`, so the tier counts the setting too.
  - **Guard:** `ui/motion-guard.test.ts`, specified in handoff H-R9-G8. It checks 14 reduce blocks and 1 no-preference block in 14 files and passes on the current tree. Its reader tests show it catches a missing twin, a missing declaration and an ungated allow.
- **N-1 (A's call: taken):** a started fill that drops below the in-view rule while still partly on screen keeps running and only loses the flag. Leaving the view entirely or hiding the tab still holds and replays it. 1 new hook test.
- **The medallion test flake, cause found:** the test asserted the attachment as soon as the canvas appeared, but the attach effect runs after that commit.
  - Reproduced: 1 failure in 4 concurrent runs, `expected [] to deeply equal ['epic']`.
  - Fix: wait for the attachment itself.
  - Result: 0 failures in 24 runs under the same load.

**Checks retargeted (OA-1 rules, every number unchanged; diffs in `BT-10b-A/step2/`):**
- **`check-scene-budget.mjs`.** Normal mode is now the medallion mode:
  - Three.js only in the medallion graph and never in the initial graph;
  - 150 KB shared runtime and R-018's 130 KB;
  - a missing medallion or Three.js chunk fails;
  - D10: the scene's chunks may name no image or model file. On the old review build this correctly flags `ranks-256-v2.webp`.
  - The gate is no longer listed as retired, and its existing 2 KiB limit applies.
- **`check-scene-lifecycle.mjs`.** Hops, rounds, keep-alive wait and memory-growth rule are kept. Changes:
  - `STAGE_ROUTES` is the medallion routes;
  - the configurator is added as a hop, a real click from the package page's custom link, and the hero's climb (Epic → Legend) is chosen there;
  - medallion routes may hold only `canvas.rank-medallion` in displayed endpoint boxes (≤ 2), and both must draw;
  - every other route has no canvas and no scene chunk; the medallion chunk is allowed only via medallion routes;
  - at most one live WebGL context per hop, and every context is released after the keep-alive;
  - memory comes from `__playoraMedallions`;
  - with `--admin`/`--booster` origins, the staff apps must show 0 canvases and no scene code.
  - The default viewport is kept.
- **`check-medallion-shaders.mjs`:** the room look only, run on a normal build.

**A's checks:**
- typecheck (three apps);
- ESLint and Prettier on all 15 changed files; Stylelint on `medallion.css`;
- Vitest: catalog, scenes, ui, orders, identity and home, plus the thread and game-shell route tests: 159 files, 1,330 tests pass.

**Pending:**
- B's wiring (H-BT10b-3): the prune in every storefront build, `root.tsx` provides `loadMedallion`, and RankLadder's `medallions` opt-in, including the From/To rows.
- Then B's build and budget/lifecycle runs.
- Then A's GPU acceptance on B's origin: shader check; tier matrix (1440, 768, 390, reduced motion device and setting, Save-Data, Light, Static); load after LCP; context loss; turn timing; layout overlay.

### Build 12 results (20 November, B's 5401/5402/5403 on fixture 8175)

Headless Chromium on the GPU (Apple M4 Pro, ANGLE Metal). Run one at a time, after B's lifecycle had exited and before B's measure step. Evidence: `BT-10b-A/step2/build12/`.

| Check | Result |
| --- | --- |
| Lifecycle (B's run of the retargeted script, `R9-B/checks/build12/10-lifecycle.log`) | **PASS**. The three medallion routes each had 2 endpoint canvases, both drawn, cold and in all 3 rounds; every other route had no canvas and no scene chunk. Memory was identical across rounds (4 geometries, 3 textures, 5 programs, faces epic and legend). After the keep-alive: 0 canvases, contexts 11 created and 11 released, renderer disposed. Admin (4 pages) and booster (2 pages): no canvas, no scene code. |
| Shader-link check | **PASS**. Liveness passed (visible, 119 frames in 2 s, timeline 1,000 ms, IntersectionObserver 5 ms). Both endpoints drew. 5 programs, all linked: MeshStandardMaterial ×3, MeshLambertMaterial, MeshBasicMaterial. |
| Full tier, home, 1440 × 900 DPR 2 | **PASS**. Exactly 2 canvases, both medallions. The medallion chunk starts at 98 ms, after `loadEventEnd` (47 ms) and the last LCP entry (52 ms). 0 draws in 2 s at rest. |
| Context loss | **PASS**. `loseContext()`: both endpoints dropped `data-medallion` and both 2D emblems became visible. `restoreContext()`: both drew again. |
| Overlay (Full against the Light tier, outside the two endpoint boxes) | **PASS**. 3,717 of 5,132,672 pixels differ (0.072%, under 0.1%); none differs by more than ΔE 2 (maximum 1.49). |
| Package page, 1440 × 900 | **PASS**. Both From/To row boxes (`span.rank-ladder-row-emblem`) drew; 2 canvases. |
| Tier matrix (home and package page) | **PASS**. No canvas and no medallion chunk at 768 × 1024, at 390 × 844 (touch, DPR 3), under device reduced motion, under the "Reduce motion" setting, with Save-Data, on the Light tier (4 cores, 4 GB) and on the Static tier (forced colours). At 768 and 390 and under either reduced motion, not even the gate chunk loads. Save-Data, Light and Static load only the gate chunk (1440, fine pointer), which then refuses. |
| Money (`check-scene-money.mjs`, 3 viewports) | **PASS**. The configurator's first fill and goal change: 0 changed frames on the estimate. Home, hub, boosting, shop and accounts featured prices, and order amounts: 0. The home hero has no price slot on this fixture, and 5401's fixture has no payment or completed moment; build 11 covered those on 5407. |
| Turn timing | **Not exercised, so not a pass.** After Epic → Legend, choosing goal → Mythic gave only 2 goal draws, 10 ms apart; the current endpoint drew twice as well. The track gives each rank family its own stop, so a goal change moves the endpoint box to another stop. The medallion there re-attaches and draws its family at once, and the 360 ms turn never runs. The read-only From/To rows never change, and the interactive rows are below 1024, where there are no coins. The first acceptance script counted the 10 ms span as a pass. It now reports "no turn ran" as a note and fails only a real turn over 360 ms plus a frame. |

**Open: the turn.** On the shipped surfaces a value change moves the coin with the ring; it doesn't turn. That's motion-free, but it doesn't match the plan's "a value change turns the medallion in ≤ 360 ms". Two options for the parent or owner:
- (a) accept "the coin moves with the ring, no turn";
- (b) add a ≤ 360 ms turn when a coin arrives at its new stop.

Nothing is changed until that is decided.

### The arrival turn (20 November, source only; for the build after round 10)

**Parent's ruling on the build 12 finding: option (b).** The owner approved the coins as "each endpoint turns once (≤ 360 ms) when you change a rank".
- **Conditions:** one turn per arrival; the existing easing; render on demand only; no turn on first load; never under reduced motion; nothing near a price moves.
- **Reviewers:** told not to fail its absence on build 12.

**A's changes (`medallion-scene.ts`, `medallion.tsx`; no B change):**
- **Memory:** each ladder (the endpoint box's `.rank-ladder`, in a WeakMap) remembers the family each endpoint last showed. An endpoint arriving at a new stop with a different family starts showing the old family and turns once to its own, with the existing `turnAngle` (≤ 360 ms, eased out).
- **No turn on first load:** a ladder seen for the first time (page load or navigation) has no memory, so nothing turns. Re-attaching the same family (a resize, a remount) doesn't turn either.
- **On demand only:** frames are drawn only while the turn runs, then nothing.
- **Reduced motion:** the module never loads there.
- **Prices:** the turn is drawn only inside the endpoint canvas.
- **No 2D flash at the new stop:** `Medallion` measures and attaches in layout effects, and the scene draws the first frame as the endpoint attaches, before the browser paints.
- **No rebuild on a stop change:** the last endpoint's detach releases the renderer at the end of the task, so a stop change (detach and attach in one commit) keeps one renderer instead of releasing and rebuilding the context. Leaving the page still releases it; the lifecycle keep-alive check covers that.
- **Unit test:** the arrival memory. No turn on a ladder's first attach; Legend → Mythic turns from Legend; once arrived, the same family doesn't turn again; endpoints and ladders are separate. The component test also asserts that the endpoint reaches the scene.
- **Checks:** typecheck (three apps), ESLint, Prettier, and Vitest on catalog, scenes, ui, orders and home (138 files, 1,144 tests).

**GPU frame-timing check (`BT-10b-A/step2/acceptance.mjs`), for the next build:** on the configurator, Epic → Legend then goal → Mythic, the turn case fails if:
- no turn runs (fewer than 5 goal draws);
- its draws span more than 360 ms plus a frame;
- any frame gap exceeds 50 ms (it records the frame-time trace: first draw after the click, mean and maximum gap);
- any painted frame at the new stop shows the 2D emblem.

The full case fails a first load that draws more than 3 frames per endpoint, which would mean it turned. The money check's configurator goal-change case, run on the same build, covers "nothing near a price moves".

### Round 10: H2 and threejs notes N-1 to N-3 (20 November, source only)

**H2 (threejs F-2, minor): context loss left the last coin frame over the flat emblem.** Both suggested fixes are applied:
- **CSS:** `medallion.css` adds `:not([data-medallion="ready"]) > .rank-medallion { visibility: hidden; }`, so a copy canvas shows only while its endpoint is ready. That covers context loss, the moment before the first frame and the re-attach gap.
- **Scene:** `medallion-scene.ts` clears each 2D copy on `webglcontextlost`, so no stale frame remains even if the context never returns.

**Notes taken:**
- **N-1, the re-attach gap: fixed, and it exposed a real bug.**
  - The arrival-turn source had moved the measurement into a layout effect, which reads the `box` ref. On a stop change, the new box's ref is attached only after the child's layout effects, so the box was null and the arriving coin would never have shown.
  - Now the canvas renders until the box is known to be hidden, and the box is found as the canvas's DOM parent. A hidden box loses its canvas in the same pre-paint pass. The CSS above keeps a canvas that isn't ready invisible.
  - New test: a ladder whose goal ref moves to another stop in one commit attaches at the new box. Mutation check: reading `box.current` again fails 3 tests (this one, N-2 and the hidden box); the fix passes all of them.
- **N-2, never below 1024:** `Medallion` follows `(min-width: 1024px)`. Narrowing the window detaches the coins and widening re-attaches them. The tier decision stays once per document. 1 test.
- **N-3, no download where the answer is known without WebGL:** the loader's cheap check now also refuses Save-Data, forced colours and known memory under 4 GB before importing the gate. 1 test with 3 cases.

**Acceptance script additions:**
- **Context loss:** each copy canvas must be `visibility: hidden` with 0 opaque pixels. A screenshot taken while the context is lost must match the flat (Light-tier) page inside the two endpoint boxes: ≤ 0.1% of pixels changed and none over ΔE 2. That is the "no coin pixels remain" check.
- **Tier matrix:** Save-Data and forced colours must now request nothing at all, not even the gate.

**Checks:** typecheck (three apps), ESLint, Prettier, Stylelint, Vitest on catalog, scenes, ui, orders and home (138 files, 1,147 tests).

**Next:** the build with B's H1. Then, on GPU after B's §4 and before B's measure step: shader check, acceptance (now with the turn timing and the loss pixel check) and money.

### Build 13 results (20 November, B's 5401 on fixture 8175; round 10 with the arrival turn)

Headless Chromium on the GPU (Apple M4 Pro, ANGLE Metal), after B's §4 and before B's measure step. B's own runs: budget `--boundary` PASS (Three.js 127,635 / 130,000; three + medallion 128,482 / 150,000; D10 holds) and lifecycle with `--admin`/`--booster` PASS. Evidence: `BT-10b-A/step2/build13/`.

| Check | Result |
| --- | --- |
| Shader-link check | **PASS**. Liveness passed (visible, 118 frames in 2 s, timeline 1,000 ms, IntersectionObserver 3 ms); both endpoints drew; 5 programs, all linked. |
| Full tier, home | **PASS**. 2 canvases. The medallion chunk starts at 97 ms, after load (45) and the last LCP (52). First load: 1 draw per endpoint, so no turn. 0 draws at rest. |
| Context loss (H2) | **PASS**. Both 2D emblems visible; both copies `visibility: hidden` with **0 opaque pixels**; the endpoint boxes against the flat page: **0 of 51,328 pixels changed**. Restore redraws both. |
| Overlay | **PASS**. 0.072% of pixels differ outside the endpoints, maximum ΔE 1.49. |
| Arrival turn | **PASS**. Goal Legend → Mythic on the configurator: 24 goal draws over 357 ms, first draw 65 ms after the click, mean frame gap 15.5 ms, maximum 18 ms. 0 of 41 painted frames at the new stop showed the 2D emblem; 0 draws at rest afterwards. |
| Package page | **PASS**. Both From/To row boxes drew. |
| Tier matrix | **PASS**. No canvas and no medallion chunk in any case. Save-Data and forced colours now request nothing (N-3); only the Light tier loads the gate. |
| Money | **PASS** at 3 viewports, including the goal change USD 10.00 → 16.00 while the arrival turn runs: 0 changed frames. |

**Found and fixed in source after the run (for the next build): the current endpoint redrew all 23 frames of the goal's turn.** It was an unchanged frame, so nothing was visible, but it isn't on-demand rendering. Fix:
- each view now carries a `dirty` flag, set on attach, on a resize of its own box, on context restore and on a family change;
- a frame draws only views that are dirty or turning.

The acceptance script now fails if the current endpoint draws more than once during the goal's turn. Typecheck, ESLint, Prettier and 32 medallion and ladder tests pass. Not yet run on a build.

### Round 11 note N-7 (uxpro): the turn ends within 360 ms (20 November, source only)

The turn measured 366–367 ms in uxpro's run, inside "360 ms plus a frame" only at 120 Hz. **Taken.**
- **Before:** the turn ended on the first frame after 360 ms, so up to one frame late.
- **Now:** `turnEnds(elapsed, frameGap)` ends it on the last frame within 360 ms, when the next frame, one measured frame gap later (clamped to 4–50 ms), would pass `turnMs`. By then the cubic ease-out angle is within 0.01% of the half turn at 60 Hz, so there's no visible jump.
- **Test:** at 30, 60 and 120 Hz the end frame is ≤ 360 ms. At 60 Hz it is the 350 ms frame, not 366.7, and the remaining angle is under 1e-4 of the half turn.
- **Acceptance:** the turn now fails over 360 ms flat (it was 360 plus a frame).

This goes into the next build together with the dirty-flag redraw fix. Checks: typecheck (three apps), ESLint and Prettier pass; Vitest on catalog, scenes, ui, orders and home: 138 files, 1,151 tests pass.

### Resumed, phase 1 (21 November, source only; for build 14)

**Confirmed in source (`catalog/medallion-scene.ts`):**
- **The redraw fix.** Each view carries `dirty` (set on attach, on its own box's resize, on context restore and on a family change; cleared after a draw). A frame draws only views that are dirty or turning. That rule is now the exported `needsFrame(view)`, with a unit test; a mutation that draws every view fails it. The acceptance check still fails if the current endpoint draws more than once during the goal's turn.
- **N-7.** `turnEnds` ends the turn on the last frame within 360 ms, unit-tested at 30, 60 and 120 Hz, and the acceptance check fails over 360 ms with no slack.

**Finished (gaps found while confirming):**
- **Frame jitter.** The N-7 rule took the next frame as exactly one measured gap away, so a frame that came late could still land past 360 ms: with the review GPU's alternating 15.5/19 ms gaps, or the 28 ms gap threejs saw once at 1024, a turn could end at up to 370 ms on its own clock. It now takes the next gap as one and a half measured gaps (clamped 4–50 ms).
  - Swept over every start offset (0.5–20 ms) and five gap patterns, the latest end is 358.5 ms, and the earliest 299 ms (at 30 Hz, where the remaining angle is under 1°). At 60 Hz the turn still ends on the 350 ms frame.
  - New unit test "ends within 360 ms when frames jitter". The old one-gap rule fails it (360.5 ms).
- **Threejs N-1: the turn on its own clock.** The scene now logs each finished turn: its start (the attach or family change) and its final animation frame's time, the last 20 only, read through `window.__playoraMedallions.turns()` (diagnostics, like `memory()`).
  - `BT-10b-A/step2/acceptance.mjs` fails the turn if exactly one goal turn isn't logged, or if it lasts more than 360 ms on that clock.
  - The copy span (first copy to last copy) is still recorded, and is a note, not a failure, when it exceeds 360 ms.
  - The previous script is kept in the session scratchpad, not in the repo.

**Round 11 and handoffs.**
- None of J1–J7 or K1–K8 touches §2.1 files. No §2.1 file has changed since 20 November 20:16, when I made the N-7 change.
- `handoffs.md` has no open entry for A.
- J5 (the customer record's "Latest update" slot and title) and K6 (the record tabs) are on B's status card and record shell. The moment's ref and `data-moment` attributes (I-5) stay where B put them; nothing for A.

**A's checks:**
- typecheck (three apps, `tsc --noEmit` exit 0);
- ESLint and Prettier on the four changed files (`medallion-scene.ts`, `medallion.tsx`, `medallion.test.tsx`, `acceptance.mjs`);
- Stylelint on `medallion.css` and the three motion stylesheets;
- Vitest on catalog, scenes, ui, orders and home: 138 files, 1,153 tests pass (2 new).
- No build, as agreed: B makes build 14.

**Phase 2, on build 14:** shader-link, lifecycle with `--admin`/`--booster`, tier matrix, LCP order, context loss, frame timing (strict 360 ms on the turn's clock, single redraw) and money, with the `environment.md` §10 checks and the renderer string.

### Build 14 results (21 November, A's own preview; coin acceptance and H-R11-1)

The build is B's build 14 in `frontend/build`, unchanged; it includes the phase-1 edits (`__playoraMedallions.turns` is in `medallion-ixy9_rhl.js`). It was served by `frontend/server.mjs` with `NODE_ENV=production` on A's ports: fixture 8150 → storefront 5450, admin 5451 and booster 5452, plus a moments copy (8151 with `MOCK_MOMENTS=1`) → storefront 5453. All six were stopped afterwards. 5301–5305, 8100 and 8101 weren't touched.

The browser was headless Chromium on the GPU. **Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.** The §10 checks passed in the shader run:
- visible;
- 119 rAF frames in 2 s;
- `document.timeline` advanced 1,000 ms;
- a test IntersectionObserver fired in 4 ms;
- both coin canvases were mounted and ready.

The acceptance run recorded visible, 59 frames in 1 s and the same renderer. Evidence is in `BT-10b-A/step2/build14/`.

| Check | Result |
| --- | --- |
| Shader-link | **PASS**. 5 programs, all linked. |
| Lifecycle, `--admin` and `--booster` | **PASS** (exit 0). Medallion routes: `/`, the package page and the configurator, each with 2 endpoint canvases, both drawn. Every other storefront route requests no scene chunk. Memory stays flat over 3 rounds (4 geometries, 3 textures, 5 programs). After keep-alive: 0 canvases, 11 contexts created and 11 lost, and the host is disposed. The only chunk is `medallion-ixy9_rhl.js`. Admin: no canvas or scene code on 4 pages. Booster: none on 2 pages. |
| Full tier and LCP order (home) | **PASS**. 2 canvases, both medallions. The medallion chunk starts at 94 ms, after load (44 ms) and the last LCP (48 ms). First load: 1 draw per endpoint, so no turn. 0 draws at rest. |
| Context loss | **PASS**. Both 2D emblems are visible. Both copies are `visibility: hidden` with 0 opaque pixels. The endpoint boxes against the flat page: **0 of 51,328 pixels changed**. Restore redraws both. |
| Overlay | **PASS**. 0.077% of pixels differ outside the endpoints, maximum ΔE 1.49. |
| Arrival turn (strict 360 ms, turn clock) | **PASS**. Goal Legend → Mythic: **one goal turn of 346 ms** on its own clock, start to final frame, over 23 frames. The copy span is 333 ms; the first draw comes 67 ms after the click. Frame gaps: maximum 19 ms, mean 15.1 ms. 0 of 41 painted frames at the new stop showed the 2D emblem. 0 draws at rest afterwards. |
| Single redraw | **PASS**. The current endpoint drew **0 times** during the goal's turn (build 13: 23). |
| Package page | **PASS**. Both From/To row boxes drew. |
| Tier matrix | **PASS**. No canvas and no medallion chunk at 390, 768, device reduced motion, the "Reduce motion" setting, Save-Data, Light and Static (forced colours). Only Light loads the gate chunk. |
| Money | **PASS** (exit 0) at 3 viewports on fixture 8150: configurator fills, home and featured prices, and the payment moment. On the moments copy (8151 → 5453), both the payment and the completed moment play at 3 viewports: 0 changed frames, PASS. |

**H-R11-1, B's money flake: fixed in A's check.** The cause is GPU tile-raster noise, not the hover. Details and evidence are in `handoffs.md` under H-R11-1.
- **The flake:** 2 pixels one colour level apart, the anti-aliased end of the shop price's line-through at a half-pixel `y`. It reproduced in 7 of 12 runs.
- **The fix:** `check-scene-money.mjs` now launches with `--disable-gpu-rasterization`, so page tiles are drawn on the CPU while WebGL stays on Metal (both coins still mount). 0 of 12 reproductions; three full runs and the moments run on build 14 all pass. The comparison stays pixel-identical, and the tolerance, viewports and cadence are unchanged.
- **Sensitivity:** a 0.1 px shift, a 0.25 px shift and a 3% fade of the price are still caught.
- **Checks:** ESLint and Prettier on the script pass. The first money run above (`money.log`, before the fix, on GPU raster) also passed.
- **B's §4:** B's money step will use the new launch flag on its next run. No product file changed.

### Final statement (21 November, round 12, build 14)

Under implementation-plan §5.6, for A's area: the coins, scenes, moments and money checks.

- **Coins:** my own build-14 acceptance passed every check. That covers the shader link, lifecycle with `--admin` and `--booster`, the tier matrix, LCP order and context loss. The turn was one 346 ms turn on its own clock, and the unchanged endpoint drew 0 times during it. Threejs measured 336–350 ms independently, so both measurements meet the 360 ms single-draw contract.
- **Money:** passes at 3 viewports, including both order moments. H-R11-1 was GPU tile-raster noise. It is fixed with the CPU tile-raster launch flag, and the comparison is still pixel-identical.
- **F2 (P3, A's area: `useOrderMoment`):** I accept the finding. On phones, the moment's visibility check ignores the fixed tab bar, so the payment fill can finish and use up its once-only flag while the Paid step is behind the bar. Desktop and tablet are unaffected, and it doesn't block agreement. Source is unchanged in this turn, as instructed.
- **N-5:** natural trackpad scrolling has no valid evidence. The coins don't scroll-drive, so this stays for the owner's device check.

View on F2: list it as a follow-up in the owner's report. The fix is small and local to A's moment hook: an IntersectionObserver bottom `rootMargin` equal to the tab bar's height while the tab bar shows, plus one hook test at 390 px.

AGREE

### Round 12 (L5): the payment moment measures visibility above the phone tab bar (21 November, source; for build 15)

**Finding (threejs F2, P3):** at 390 on 5304 (`…0005/payment`), the "Paid" step's top sat at y = 790, under the fixed tab bar, which starts at y = 779. The fill still ran and the once-only `playora.moment.*` flag was written unseen, which breaks R-078.

**Change, in `app/orders/moment-slot.tsx` (A's; `useOrderMoment`):**
- **Reading the bar.** `bottomBarInset()` reads, from layout, the height of the band that fixed bottom bars cover. Those bars are the customer workspace's tab bar (`.workspace-nav`, fixed below 768) and the mobile action bar (`.mobile-action-bar`, fixed below 1024, not on order pages). The value is `innerHeight − bar.top`, so the safe area is included. A bar counts only when it is fixed, shown and resting on the bottom edge; otherwise the inset is 0. Nothing is hard-coded.
- **The observer.** Its bottom `rootMargin` is minus that inset. The half-seen rule for the Paid step and the whole-rail rule for the completed ladder are now measured against the area above the bar. Its `onScreen` view, used by the round-9 "keep running but lose the flag" rule, uses the same area.
- **Re-reading.** The inset is re-read on window `resize` and when a bar resizes (ResizeObserver). A new value replaces the observer, and its first entries re-report every target. An unchanged value keeps the observer.
- **Unchanged.** Desktop and tablet have no fixed bar there, so their margin is `0px` and behaviour is as before. The timer, the interruption and replay rules, the duration tokens, the CSS and the data attributes (I-5) are all unchanged.

**Tests, in `order-moment.test.tsx`.** The fake IntersectionObserver now keeps its options. A geometry helper measures a target the way a browser would, against the viewport shrunk by the observer's bottom `rootMargin`. 3 new tests:
- **At 390** (844 px viewport, bar 65 px at y = 779):
  - the margin is `-65px`, read from the bar's box;
  - the step at y = 790: not seen and no flag after 2.5 s;
  - at y = 769, with 10 px above the bar: still not half seen;
  - mid-screen (y = 400): plays, and writes the flag once after 320 ms;
  - after scrolling away and back: still once.
- **No fixed bar** (≥ 768): the margin is `0px`, and the step at y = 790 plays as before.
- **Resize:** when the bar stops being fixed, the old observer is disconnected and a new one observes the same target with no margin. A resize with an unchanged inset keeps the observer.

**Mutation check:** with the inset forced to 0, both bar tests fail.

**Checks:**
- typecheck (three apps) exit 0;
- ESLint and Prettier on both files;
- Vitest on orders, catalog, scenes, ui and home: 138 files, 1,160 tests pass.

No build. `check-scene-money.mjs` and a real-browser repro of F2 at 390 will run on B's build 15.

#### L5 on build 15 (21 November, A's own moments preview)

**Setup.** Build 15 from `frontend/build`, which contains L5 (`moment-slot-D0A9dnwT.js`), served by `server.mjs` with `NODE_ENV=production`:
- A's moments fixture on 8151 (`MOCK_MOMENTS=1`), served at storefront 5453;
- signed in as Maya, order `…0005/payment`.

Both servers were stopped afterwards. 5301–5304, 8100 and 8101 weren't touched.

**Browser and §10 checks.** Headless Chromium on the GPU; renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`. §10: visible, 121 rAF frames in 2 s, `document.timeline` advanced 2,017 ms, a test IntersectionObserver fired in 2 ms. (The moment is CSS, so no canvas is expected.)

**Method.** From the first frame, an init script held the Paid step's top at a fixed y every frame. It logged each time the card gained `data-moment-seen` and recorded the `rootMargin` of every observer that watches the Paid step.

The script kept the hold for 2.5 s after the moment decided to play. Then it moved the step to mid-screen, and finally reloaded.

Evidence: `BT-10b-A/step2/build15/` (`l5.json`, `l5.log`, screenshots).

| Viewport | Held position | Result |
| --- | --- | --- |
| **390 × 844, DPR 3, touch (threejs F2 repro)** | Step top at **y = 790**, under the fixed tab bar (top 779, height 65) | **PASS**. Observer margin `0px 0px -65px 0px`, matching the bar's measured height. The fill never started (`data-moment-seen` never set) and no `playora.moment.*` flag was written in 2.5 s. `390-held.png` matches threejs's screenshot: the Requested / Price accepted row is at the bar's edge and Paid is hidden. **Mid-screen (y = 379):** the fill ran and wrote one flag. **Reload:** the moment didn't play again. |
| **768 × 1024 (tablet)** | Step at y = 847, as low as the page scrolls; no fixed bar (the nav is static) | **PASS, unchanged**. Margin `0px 0px 0px 0px`. Seen and played at once, as before, with one flag. Not played again after reload. |
| **1440 × 900 (desktop)** | Step at y = 765, as low as the page scrolls; no fixed bar | **PASS, unchanged**. Margin `0px 0px 0px 0px`. Played as before, with one flag. Not played again after reload. |

**Money.** B's §4 on build 15 passed `check-scene-money.mjs` on its first run (`R12-B/checks/build15/11-money.log`), with the H-R11-1 launch flag.

**L5: PASS.**
