# Three.js measurements — 13 November 2026

**Current figures are in "Revision measurements" at the end** (valley revision, same evening). The sections before it record the first, portal implementation and stay as evidence.

threejs-experience-spec §15. Production builds served by `server.mjs` with production headers (real CSP, precompressed assets): the implementation as a `VITE_3D_PREVIEW=1` build with `?3d=preview`, and the **S0 baseline** as a `git archive HEAD` export (commit `d9a067d9`) built the same way. Fixture API on port 8091 for both.

**Labels.** "Desktop" = *desktop reference, localhost*: development Mac (Apple M4 Pro), headless Chromium (Playwright 1.63) with ANGLE Metal, 1440 × 900, DPR 1. "Phone" = *emulation*: 390 × 844, DPR 3, touch, 4× CPU throttle, DevTools "Slow 4G". **No physical device was available**; nothing here is a phone pass. CPU throttling does not emulate GPU driver shader-compile time.

**Noise.** The final comparison pass (below) ran while two reviewers drove GPU-heavy browsers on the same machine (load average 24–34). Byte counts are unaffected; timings are noisy and are cross-checked against the reviewers' own runs where they differ.

Scripts: `frontend/scripts/measure-scenes.mjs`, `check-scene-budget.mjs`, `check-home-budget.mjs`, `check-scene-lifecycle.mjs`. Raw JSON stayed in the session scratchpad.

## Bundle categories (§15.1) — `check-scene-budget.mjs --boundary`

| Category | Measured | Target | Result |
|---|---|---|---|
| Shared runtime: `three` (tree-shaken) + host | 136,664 B gz (three 131,963 + host ~4.7 K) | ≤ 150,000 | pass |
| World family (motion/geometry/materials, objects, climb, rig, assets) | 13,250 B gz | ≤ 25,000 | pass |
| Scene modules | portal 1,894 · story ~3,690 · ascent ~1,600 · item ~850 · moment ~1,920 B gz | ≤ 20,000 each | pass |
| Scene gate | 1,647 B gz | ≤ 2,048 | pass |
| Home route JS / CSS | 8,400 / 3,796 B gz | ≤ 12,288 / 8,192 | pass |
| Root CSS | 8,358 B gz | ≤ 9,216 | pass |
| Root JS | 7,227 B gz (baseline 6,529) | unchanged budget not defined | +0.7 KB |
| Hero plate 960 / 480 w AVIF | 51,502 / 17,335 B | ≤ 60,000 / 30,000 | pass |
| Token atlas `ranks-128-tokens.webp` | 44,414 B | ≤ 45,000 | pass (98.7%) |
| Hub poster AVIF 1680 / 768 w | ~8.6 K / ~3.1 K | ≤ 110,000 / 45,000 | pass |
| Story/chapter posters AVIF 768 / 1200 w | ≤ 9.3 K / ≤ 16 K | ≤ 35,000 / 60,000 | pass |
| Moment posters AVIF 768 / 1200 w | ≤ 8.4 K / ≤ 10.6 K | ≤ 35,000 / 60,000 | pass |
| Admin and booster bundles | no scene chunk, no `WebGLRenderer`, `playora.scenes`, `playora.moment.`, `/artwork/scenes/` or `stage-canvas` | none | pass |
| Not attributed to any route budget (reviewer finding) | ~2.6 KB gz on every storefront route (gate, slots, preference); ~3.6 KB more on game-shell routes (stage, poster, assets) | — | reported |

## Transfer per route (bytes, cold → this build vs S0 baseline)

| Route, profile | Initial | Automatic deferred | Full-scroll session |
|---|---|---|---|
| Home, desktop (Full) | 568,965 → 489,190 | 1,932 → 358,630 | 571,219 → 1,212,836 |
| Home, phone (hero poster, Climb live) | 341,089 → 445,446 | 1,932 → 111,132 | 343,343 → 739,947 |
| Hub, desktop (Full) | 1,739,966 → 1,631,007 | 1,610 → 209,403 | 1,741,898 → 1,840,712 |
| Hub, phone (poster only) | 1,634,294 → 1,658,221 | 0 → 0 | 1,634,616 → 1,658,523 |
| Boosting list, desktop (preview) | 697,339 → 717,111 | 644 → 186,528 | 697,983 → 903,639 |
| Configurator, desktop (Full) | 735,773 → 754,938 | 322 → 141,785 | 736,095 → 897,023 |
| Configurator, phone (Light) | 736,095 → 758,905 | 0 → 137,818 | 736,095 → 897,023 |
| /terms (no stage) | 281,955 → 290,384 | 322 → 20,079 | 282,277 → 310,463 |

Against the §15.1 deferred table (scene bytes over the S0 baseline): home Full automatic ≈ 205 K at load and 457 K including the full scroll and row-hover plates (≤ 635 K); hub Full 210 K (≤ 300 K); configurator 137 K (≤ 220 K); phone home full scroll ≈ 221 K (≤ 440 K); home Static ≥ 1024 / < 1024 ≈ 41 K (≤ 360 K / 180 K) — all within target. /terms requests no scene chunk (its +20 K deferred is non-scene API traffic). Warm-cache sessions add only revalidations for scene assets (≤ 3.6 K on hub/boosting/configurator). The hub's ~1.6 MB initial transfer is pre-existing (four ~270 KB service JPEGs), not scene assets.

## Frames, startup and vitals

| Measure | Result | Target |
|---|---|---|
| Desktop Full, 10 s scripted story scroll | CPU p95 0.4–0.5 ms, GPU p95 0.7–1.9 ms, rAF p95 16.7–16.8 ms (60 Hz vsync rounding) | CPU+GPU ≤ 12 ms, rAF ≤ 16.7 ms |
| Desktop Full, 20 Climb selections + 4 row hovers | CPU p95 0.5 ms, GPU p95 1.4–1.9 ms, rAF p95 16.7–16.8 ms | as above |
| Phone Light, Climb selections | CPU p95 3.5–3.9 ms, rAF p95 16.8 ms | rAF ≤ 33 ms |
| Long animation frames > 100 ms after first frame | desktop 0; phone configurator 7–9 under contention (reviewer's quieter runs: 0–3) | none |
| Startup (module → compiled → first frame), desktop | ≈ 90 ms cold, 70 ms warm (home hero) | — |
| Startup, phone emulation (main-thread) | reviewer: 227–264 ms (lighter load, round 1); 294–706 ms under heavy load (round 2) | ≤ 350 ms — **unverified** (load-sensitive; needs a quiet machine or a physical device) |
| LCP | desktop 48–172 ms; phone home 7.36 s vs baseline 6.49 s, hub 13.4 s vs 12.4 s (Slow 4G; the same order with scenes off) | ≤ 2.5 s on the phone reference — **missed, pre-existing** (baseline misses equally) |
| CLS | 0.002–0.003 (baseline 0); configurator 0.018–0.024 (baseline 0.016–0.021) | < 0.1 |
| INP, stage input | desktop ≤ 96 ms; phone Climb keyboard changes ≤ 120 ms; phone 20 rank-card taps: reviewer 88–136 ms with scenes on vs 104–400 ms with scenes off; this contended pass 328–648 ms (baseline pass 64–72 ms) | ≤ 200 ms — passes in the reviewer's runs; the contended pass is recorded as an outlier to re-measure on a quiet machine |
| Ambient | 30–31 renders/s, stops after ~19–20 s idle; 0 frames hidden, off-screen, paused, idle story, Light | 30 fps, 20 s |
| Lifecycle | ≤ 1 canvas over repeated navigation; 0 canvases and lost contexts after the 10 s keep-alive | no leaks |

## Estimated GPU memory (from texture and render-target sizes)

| Tier | Estimate | Target |
|---|---|---|
| Full (story stage 644 × 680 at DPR 1.5, MSAA): drawing buffer + depth/stencil ≈ 25 MB; plate 960 × 640 + mips 3.3 MB; depth 768 × 512 2.1 MB; four service views 3.1 MB; atlas 0.9 MB; noise 0.35 MB; PMREM ≈ 0.4 MB | ≈ 35 MB | ≤ 96 MB |
| Light (DPR 1.25, 480 plate, no depth) | ≈ 20 MB | ≤ 48 MB |

## Not measured

Physical phones, iPhone Safari/WebKit and Firefox; GPU timer data on non-Apple GPUs; real-network LCP; moments on a real order page (the fixture API has no orders).

## Revision measurements ("Your next rank, made tangible")

Same machine, labels and method as above: production `VITE_3D_PREVIEW=1` build on `server.mjs` (real CSP, precompressed), `?3d=preview`, fixture API 8091; baseline S0 is the same export as above (`measure-base2`). The machine was quieter than in the first pass (load average 6–9). **Desktop = desktop reference, localhost; phone = emulation** (390 × 844, DPR 3, 4× CPU, Slow 4G). No physical device. Note: the fixture API served a signed-in customer session to the preview port and not to the baseline port, so a few kilobytes of wallet/activity chunks on every route are fixture differences, not scene bytes.

### Budgets — `check-scene-budget.mjs --boundary`

| Category | Measured | Target |
|---|---|---|
| Shared runtime: `three.module` + `three.core` + host | 138,480 B gz | ≤ 150,000 |
| World family (motion, objects, climb, valley, assets) | 12,903 B gz | ≤ 25,000 |
| Scenes | portal 2,059 · story 3,923 · ascent 2,068 · moment 2,154 · item 844 B gz | ≤ 20,000 each |
| Scene gate | 1,647 B gz | ≤ 2,048 |
| Home route JS / CSS | 8,398 / 3,799 B gz | ≤ 12,288 / 8,192 |
| Posters (AVIF) | story 1200 w ≤ 39,234; story 768 w ≤ 21,437; chapter 768 w ≤ 11,193; moments ≤ 4,500 (any width) | ≤ 60,000 / 35,000 |
| Admin and booster bundles | no scene code | none |

The budget script previously charged `three.core` to the world family (three r187 is emitted as two chunks); it now counts both as the runtime. Three's total is unchanged from the first pass (134 KB gz).

### Bundle regression found and fixed

`orders/moment-slot.tsx`, which the storefront root imports, had come to import `receiptPaid` from `payments/checkout`, pulling the checkout, form, validation and refund code into **every** storefront route (/terms initial 382,812 B vs 281,955 B baseline). The helper moved to `payments/receipt-state.ts`; /terms is now 290,545 B (+8.6 KB: gate, slots, preference and the fixture session).

### Transfer per route (bytes, cold, this build; baseline in brackets)

| Route, profile | Initial | Automatic deferred | Full-scroll session | Scene bytes |
|---|---|---|---|---|
| Home, desktop (Full) | 501,522 (568,965) | 307,031 (1,932) | 987,327 (571,219) | 181,199 |
| Home, phone (posters, Climb live) | 467,386 (341,089) | 111,132 (1,932) | 775,734 (343,343) | 199,999 |
| Hub, desktop (Full) | 1,650,000 (1,739,966) | 295,221 (1,610) | 1,945,523 (1,741,898) | 131,326 |
| Hub, phone (poster) | 1,658,543 (1,634,294) | 0 (0) | 1,658,845 (1,634,616) | 1,364 |
| Boosting list, desktop | 717,431 (697,339) | 191,024 (644) | 908,455 (697,983) | 139,741 |
| Configurator, desktop (Full) | 755,259 (735,773) | 146,281 (322) | 901,840 (736,095) | 95,027 |
| Configurator, phone (Light) | 759,226 (736,095) | 142,314 (0) | 901,840 (736,095) | 95,027 |
| /terms (no stage) | 290,545 (281,955) | 20,079 (322) | 310,624 (282,277) | 0 |

Against §15.1 (scene bytes over baseline): home Full full-scroll ≈ 416 K (≤ 635 K); hub Full ≈ 204 K (≤ 300 K); configurator ≈ 166 K (≤ 220 K); phone home full scroll ≈ 432 K (≤ 440 K, close). The Full plate is now the hero's own 1536 w key-art URL (137 KB AVIF, from the HTTP cache when the hero has loaded it) instead of the 960 w plate. Phone home initial is +126 KB over baseline: the Climb demo's poster draws the two rank emblems from the 92 KB rank sprite (CSS background, loaded with the page) and reads the catalog (42 KB) for the rank families. The hidden ≥ 1024 story-stage posters were also loading on phones; they are now `loading="lazy"` (−20 KB).

### Frames, startup and vitals (cold)

| Measure | Result | Target |
|---|---|---|
| Desktop Full, scripted story scroll | CPU p95 1.2 ms, GPU p95 0.82 ms, rAF p95 16.8 ms | CPU+GPU ≤ 12 ms |
| Desktop Full, Climb selections + row hovers | CPU p95 1.5 ms, GPU p95 0.97 ms | as above |
| Hub interactions (desktop) | CPU p95 0.6 ms, GPU p95 2.0 ms | as above |
| Phone home Climb interactions | CPU p95 3.7 ms | rAF ≤ 33 ms |
| Long animation frames | desktop 0; phone 1 per route, on every route including /terms (no stage) | none caused by scenes |
| Startup, desktop (module / assets / compile / first frame, ms) | home 4 / 31 / 56 / 22; hub 2 / 18 / 32 / 16; boosting 3 / 40 / 58 / 6 | — |
| Startup, phone configurator (Light, Slow 4G) | 664 / 1,337 / 1,375 / 14 — dominated by network fetches under Slow 4G | ≤ 350 ms main-thread: **unverified** (needs a physical device) |
| LCP | desktop 48–156 ms (baseline 88–776); phone home 7.4–7.6 s (baseline 6.5 s), hub 13.4 s (12.4 s) | ≤ 2.5 s phone — **missed, pre-existing** |
| CLS | 0.002–0.003; configurator 0.018–0.024 (baseline 0.016–0.021) | < 0.1 |
| Max event duration | desktop ≤ 80 ms; phone ≤ 96 ms | INP ≤ 200 ms |
| Main thread, home desktop | load 99 ms busy / 117 ms wall; automatic window 454 / 8,019; scroll 645 / 12,531 | — |
| Lifecycle (`check-scene-lifecycle.mjs`) | PASS: held scene resources identical every round; no renderer growth after round 1; 0 canvases and lost contexts after keep-alive | no leaks |

The lifecycle check's earlier "hub textures 2 → 3" was traced with GL texture instrumentation to three's 16 × 16 DFG lookup table (`getDFGLUT`), created once by the first physically based material a renderer draws and kept for the renderer's life (the hub's plate is shader-only, so it appears only after another scene ran). The check now allows exactly that one renderer-lifetime allocation in the first round and fails on any other difference.

### Not measured

Physical phones, Safari/WebKit and Firefox; real-network LCP; moments on a real order page (the fixture API has no orders; moment timelines were inspected on the dev server through the poster harness).

## Measurements with the owner-selected pictures

Same method (production `VITE_3D_PREVIEW=1` build on 5211, S0 baseline `measure-base2`). Desktop = desktop reference, localhost; phone = emulation. Chapter pictures re-encoded to 735–1024 px (22–52 KB each; main 1280 px, 54 KB).

| Route, profile | Initial (baseline) | Full-scroll session (baseline) | Scene bytes | LCP (baseline) |
|---|---|---|---|---|
| Home, desktop | 392,096 (568,965) | 1,138,122 (571,219) | 468,302 | 52 ms (576 ms) |
| Hub, desktop | 1,647,106 (1,739,966) | 1,843,195 (1,741,898) | 164,955 | 64 ms (704 ms) |
| Home, phone | 382,693 (341,089) | 803,962 (343,343) | 257,117 | 7.10 s (6.49 s) |
| Hub, phone | 1,659,075 (1,634,294) | 1,659,377 (1,634,616) | 0 | 13.4 s (12.4 s) |

Over baseline: home desktop full scroll +567 KB (target ≤ 635 KB, pass); hub +101 KB (≤ 300 KB, pass); **phone home full scroll +461 KB (target ≤ 440 KB, 5% over)**. Phone home LCP is +0.6 s over baseline (was +1.1 s before the chapter posters, catalog read and emblems were deferred); the baseline already misses the 2.5 s target. Budgets: runtime 138,279 B gz; world family 8,638; story 4,463; portal 3,244; admin/booster contain no scene code. Lifecycle check: PASS. Desktop story scroll frames: CPU p95 1.3 ms, GPU p95 0.96 ms, no long animation frames.

## Measurements with the generated pictures, upscaled (14 November 2026)

Same method and machine: production `VITE_3D_PREVIEW=1` build on `server.mjs` (5211, real CSP, precompressed), `?3d=preview`, baseline S0 `measure-base2`. **Desktop = desktop reference, localhost; phone = emulation** (390 × 844, DPR 3, 4× CPU, Slow 4G). No physical device. Pictures: the owner's generated set, upscaled ×2; layers AVIF quality 26 (396 KB for all 24 files); main 2048 px, chapters 1600 px, Climb 1280². Three independent reviews were running on the same machine during this run; frame timings agree with the run before them (measure3: home CPU p95 1.4 ms, GPU p95 0.54 ms).

| Route, profile | Initial (baseline) | Full-scroll session (baseline) | Scene bytes (§15.1 target) | Decoded scene bytes | LCP (baseline) |
|---|---|---|---|---|---|
| Home, desktop | 413,196 (568,965) | 1,263,251 (571,219) | **584,314** (≤ 635 K, pass) | 1,140,684 | 52 ms (576 ms) |
| Hub, desktop | 1,649,699 (1,739,966) | 1,848,384 (1,741,898) | **164,372** (≤ 300 K, pass) | 456,852 | 92 ms (704 ms) |
| Boosting list, desktop | 718,975 (697,339) | 724,504 (697,983) | 2,138 (static pair) | 8,931 | 52 ms (776 ms) |
| Configurator, desktop | 756,804 (735,773) | 973,195 (736,095) | **160,543** (≤ 220 K, pass) | 460,746 | 60 ms (88 ms) |
| Home, phone | 403,169 (341,089) | 722,583 (343,343) | 222,040 (full scroll +379 K ≤ 440 K, pass) | 226,781 | 7.52 s (6.49 s) |
| Hub, phone | 1,660,167 (1,634,294) | 1,660,469 (1,634,616) | 2,138 (poster) | 8,931 | 13.8 s (12.4 s) |
| Configurator, phone (Light) | 757,595 (736,095) | 973,195 (736,095) | 160,543 | 460,746 | 5.71 s (5.14 s) |

How the home page got under its target: with AVIF layers at quality 40 the home's scene bytes were 892,996 (measure2), at 28 639,978 (measure3), at 26 584,314. Side-by-side crops at 40/32/28/26 showed no visible difference at display size. The home page's whole-session difference from baseline is +692 KB: besides the 584 KB of scene bytes it includes about 108 KB of non-scene page content loaded during the full scroll (the "Sell your account" artwork and catalog reads), which the earlier rows in this record also counted. Phone home is now within its target (+379 KB; it was +461 KB with the Pinterest pictures).

| Measure | Result | Target |
|---|---|---|
| Desktop Full, scripted story scroll | CPU p95 1.4 ms, GPU p95 0.56 ms, rAF p95 16.8 ms, 419 frames | CPU+GPU ≤ 12 ms |
| Configurator selections | CPU p95 0.9 ms (phone emulation 1.0 ms), GPU p95 0.23 ms | as above |
| Long animation frames | desktop 0; phone 1 per route, on every route including those without a stage | none caused by scenes |
| CLS | 0.002–0.003; configurator 0.018–0.024 | < 0.1 |
| Max event duration | desktop ≤ 48 ms; phone ≤ 64 ms | INP ≤ 200 ms |
| Decoded GPU memory (estimate, RGBA + mipmaps) | home Full ≤ ≈ 87 MB (hero main 2048 ≈ 38 MB + two resident chapters), read from the held-texture list during a full scroll; hero with two service views ≈ 84 MB; configurator ≈ 26 MB; Light hero + one view ≈ 38 MB | Full ≤ 96 MB, Light ≤ 48 MB |
| Lifecycle (`check-scene-lifecycle.mjs`) | PASS | no leaks |
| Phone LCP | +1.0 s over baseline; the baseline already misses 2.5 s | ≤ 2.5 s — **missed, pre-existing** |

Not measured: physical phones, Safari/WebKit and Firefox; real-network LCP; moments on a real order page.

### After review round 1 fixes (14 November 2026)

Round 1's performance reviewer found the measurement script's scene-file pattern missed `three.core` and the world chunks (diorama, effects, painted-route, stage…), so the "scene bytes" above under-count by about 50–60 KB; the pattern now counts them. Measured again with the corrected count, layers at quality 26 (main) / 24 (chapters) with feathered edges, the story's keyframe poster no longer downloaded under a live scene, and the hidden Climb poster not rendered on desktop Full (measure7/measure8; same machine and method, nothing else running).

| Route, profile | Full-scroll session (baseline) | Over baseline | Scene bytes (§15.1 target) | LCP (baseline) |
|---|---|---|---|---|
| Home, desktop | 1,134,880 (571,219) | +563,661 | **607,087** (≤ 635 K, pass) | 52 ms (576 ms) |
| Hub, desktop | 1,852,013 (1,741,898) | +110,115 | **226,050** (≤ 300 K, pass) | 72 ms (704 ms) |
| Configurator, desktop | 972,758 (736,095) | +236,663 | **214,209** (≤ 220 K, pass) | 68 ms (88 ms) |
| Home, phone (emulation) | 722,924 (343,343) | +379,581 (≤ 440 K, pass) | 224,126 | 7.52 s (6.49 s) |
| Hub, phone (emulation) | 1,660,535 (1,634,616) | +25,919 | 4,137 | 13.8 s (12.4 s) |
| Configurator, phone (Light, emulation) | 972,758 (736,095) | +236,663 | 214,209 | 5.73 s (5.14 s) |

Frames: home story scroll CPU p95 1.4 ms, GPU p95 0.45 ms; configurator CPU p95 0.8 ms, GPU 0.43 ms; no long animation frames on desktop (one per route in phone emulation, also on routes without a stage). Decoded GPU memory, from the held-texture list with every hero row hovered and a full story scroll: Full peak 87.0 MB (≤ 96), Light peak 37.8 MB (≤ 48). `check-scene-money.mjs`: zero changed stage frames after the payment text appears, at 1024 and 1440 (dev server and production build). Lifecycle: PASS. The configurator is close to its target (≈ 6 KB headroom); the phone LCP gap (+1.0 s) is unchanged and the baseline already misses 2.5 s.
