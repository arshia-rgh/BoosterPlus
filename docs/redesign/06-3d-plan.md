# 06 — 3D plan for Direction C "Portal"

> **Historical, 13 November 2026.** This plan and its results stand for their own scope. The owner's later instruction (`DESIGN.md` §15.4) replaced its governing rules with [threejs-experience-spec.md](threejs-experience-spec.md); that specification's §17 records which decisions here it reverses and which work and measurements it reuses.

13 November 2026. Scope: evaluate every 3D opportunity on the redesigned site, rank them, implement the ones the approved design allows, and record the results. **Nothing here is deployed or authorizes deployment.** `DESIGN.md` §11 (3D principles), §10 (motion) and the audit §5 invariants govern this plan; where this plan and `DESIGN.md` disagree, `DESIGN.md` wins.

## 1. Constraints that decide the ranking

`DESIGN.md` is strict about 3D. The rules that matter here:

| Rule                                                                                                                                                       | Source              | Effect on 3D                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------- |
| 3D must explain something (rank distance, entering a world). Never spectacle, never on Ledger pages, never near payment.                                   | §11.1               | Rules out decorative scenes, product spinners on purchase pages, wallet/order/admin effects.  |
| One dealt effect per page: World depth (home), Rank stage (custom boost), none elsewhere.                                                                  | §10.2 rule 6, §11.1 | At most one 3D effect per page; only two pages may have one.                                  |
| No idle loops, ambient drift, scroll-reveal, parallax on text or tilt. No pointer tilt anywhere.                                                           | §10.2 rule 2, §11.1 | Rules out background scenes, particle fields, scroll storytelling and pointer-driven objects. |
| Still is the default state; effects settle and stop.                                                                                                       | §11.1               | Every effect must end on a still frame and release its resources.                             |
| Art lives only in apertures.                                                                                                                               | §1.3, §5.5          | 3D art must render inside the existing aperture, under its rim.                               |
| WebGL only for World depth (D4), 60–90 KB gz budget, lazily loaded, skipped under reduced motion, Save-Data or low device memory, static image is the LCP. | §11.2, §11.3, D4    | Fixes the technique, budget and fallbacks for the only WebGL use.                             |
| CSP: no inline styles in SSR; dynamic values through CSSOM after hydration.                                                                                | §11.3               | Canvas and its styles must be created after hydration.                                        |
| Effect is added only when a reviewed depth map exists.                                                                                                     | §15.2 item 5 (open) | World depth must stay off in production until the owner reviews the depth-map source.         |

## 2. Opportunities, evaluated and ranked

Scores are 1–5 (5 = best for impact and UX value; 5 = cheapest for complexity and performance cost). "Allowed" is the deciding column: an opportunity the design forbids is not built, whatever its score.

| #   | Opportunity (brief category)                                                                                       | Where                                  | Visual impact | UX value                                                                                   | Complexity (5 = simple) | Perf. cost (5 = cheap)                                                             | Allowed by DESIGN.md                                                                                               | Decision                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------- | ------------------------------------------------------------------------------------------ | ----------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| 1   | **World depth** — 2.5D depth on the hero key art (interactive 3D hero, custom shader, one radial light)            | Home hero, live game                   | 5             | 3 — "entering a world" at the one World entrance; the page works fully without it          | 3                       | 4 — one quad, ~1.3 s, then the context is released                                 | **Yes** (D4, §11.2), gated by §15.2 item 5                                                                         | **Build** (this plan, §3)                                                                       |
| 2   | **Rank stage** — emblem plates on two depth planes, path whose length is the climb (product/service visualization) | Custom boost configurator              | 4             | 5 — shows the size of the climb                                                            | 4                       | 5 — CSS transforms only                                                            | **Yes**, CSS 3D only                                                                                               | **Already built** (M7, `catalog/rank-stage.css`); audited in §4                                 |
| 3   | **Portal passage** — game card aperture morphs into the hub aperture (section transition)                          | `/games` → hub, listing card → listing | 4             | 4 — keeps place across navigation                                                          | 4                       | 5 — View Transitions, compositor only                                              | **Yes**                                                                                                            | **Already built** (M12) for GameCard → hub; listing passage depends on ListingCard rebuild (M7) |
| 4   | WebGL rank emblems as extruded tokens that spin                                                                    | Configurator                           | 4             | 2                                                                                          | 2                       | 2 — needs a 3D runtime outside the D4 release                                      | No — §11.2 says Rank stage is CSS 3D only; D4 releases WebGL for World depth only                                  | Reject                                                                                          |
| 5   | Interactive 3D product viewer for diamonds, passes or account skins                                                | Shop and account detail                | 3             | 2 — the item is a number of diamonds or a set of screenshots; rotating it explains nothing | 2                       | 2 — needs glTF assets and a runtime (Three.js core alone measured 133.6 KB gz, §5) | No — product detail is World + Ledger price; no rights-cleared 3D models exist; would be a second effect on a page | Reject                                                                                          |
| 6   | Scroll-driven 3D storytelling ("How buying works" as a 3D path)                                                    | Home                                   | 4             | 2                                                                                          | 2                       | 2                                                                                  | No — scroll-reveal and parallax are banned (§10.2 rule 2); would be a second effect on home                        | Reject                                                                                          |
| 7   | Ambient background scene, particles, fog or depth field behind content                                             | Any page                               | 3             | 1                                                                                          | 3                       | 1 — continuous GPU use                                                             | No — "no ambient full-page backgrounds", "no idle loops" (§13.1)                                                   | Reject                                                                                          |
| 8   | Pointer-reactive tilt on cards or hero                                                                             | Cards, hero                            | 3             | 1                                                                                          | 4                       | 3                                                                                  | No — "No pointer tilt anywhere" (§11.1)                                                                            | Reject                                                                                          |
| 9   | 3D section transitions between World pages beyond the aperture morph (cube/flip transitions)                       | Navigation                             | 3             | 1                                                                                          | 3                       | 3                                                                                  | No — "Page navigation: none in the same register" (§10.3)                                                          | Reject                                                                                          |
| 10  | Dimensional illustrations for empty states, sign-in or Ledger pages                                                | Workspace, sign-in, purchase           | 2             | 1                                                                                          | 3                       | 3                                                                                  | No — Ledger pages carry no art; sign-in art is a still aperture                                                    | Reject                                                                                          |
| 11  | Depth on the game hub header aperture                                                                              | Game hub                               | 4             | 2                                                                                          | 4 (reuses #1)           | 4                                                                                  | No — World depth is "home hero only, for the live game"; the hub already receives the Portal passage               | Reject for now; a candidate for a future design decision                                        |
| 12  | "Money settles" figure animation                                                                                   | Wallet, live estimate                  | —             | —                                                                                          | —                       | —                                                                                  | Not 3D (a 300 ms count)                                                                                            | Out of scope                                                                                    |

**Order of value among the allowed items:** World depth (largest visual gain, not yet built) → Rank stage (built; highest UX value) → Portal passage (built). The plan therefore implements World depth and audits the two that exist.

## 3. World depth — design

### 3.1 What the visitor sees

On the first visit in a session, after the hero has painted and its CSS entrance (aperture opens, text rises) has finished, the key art briefly shows its depth: the archer holds still while the world behind her moves — the far valley and castle drift a few pixels and grow by up to 2 %, the near branch, leaves and rocks barely move — a soft light lifts around the subject, and the picture settles back to exactly the composed still frame and stays still. The motion takes 3 × `--dur-world` (1,260 ms) after a 140 ms fade-in, peaks at about a third of the way and keeps settling to the end. No loop, so no pause control is needed (D3, WCAG 2.2.2 applies only above 5 s). No pointer input changes it (no tilt).

Why it starts and ends on the still frame: the static `<img>` is the LCP image and is already on screen when the effect loads. Starting the WebGL frame at a depth offset would make the picture jump when the canvas appears. Instead the canvas appears on a frame identical to the still image, the depth offset rises and settles back (the spec's "settles from a slight depth offset"), and the canvas leaves on the same still frame. The swap in and out is invisible, and the final state is the real image, not a re-rendered copy.

### 3.2 Technique

| Choice            | Decision                                                                                                                                                                                                                                                                                                                                                                                                                 | Why                                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Runtime           | **Raw WebGL 2**, one fragment shader on a full-screen triangle                                                                                                                                                                                                                                                                                                                                                           | DESIGN §11.2 names "OGL or raw WebGL". Measured (esbuild, minified + gzip -9, 13 Nov 2026): a minimal Three.js r187 shader quad is **133.6 KB gz**, over the 60–90 KB budget on its own; OGL 1.0 is 14.2 KB gz; raw WebGL needs no dependency. React Three Fiber would add React-reconciler weight on top of Three.js and is unnecessary for one quad. |
| Depth             | Per-pixel offset sampling with three fixed-point refinements (`uv' = uv − o·(d(uv') − focus)`), plus a small depth-weighted dolly. The focus plane sits on the subject (0.93), so the character never moves and only the world behind her parallaxes (design review W3D-01)                                                                                                                                              | Cheap, stable for small offsets, no mesh needed; edges of hair, face and string never tear because they do not move                                                                                                                                                                                                                                    |
| Light             | One radial light (allowed by §3.5), neutral white, lifts luminance by at most 7 % around the subject and fades to zero with the offset                                                                                                                                                                                                                                                                                   | Never jade or champagne: those are action and money colours                                                                                                                                                                                                                                                                                            |
| Texture           | The hero `<img>` element already decoded by the browser (the responsive AVIF/WebP it chose), mipmapped                                                                                                                                                                                                                                                                                                                   | No second download of the key art                                                                                                                                                                                                                                                                                                                      |
| Depth map         | `mlbb-depth-768.jpg`, 768 × 512 greyscale JPEG, 16.7 KB, white = near. Made in-house from the existing key art: macOS Vision foreground-instance mask for the archer (closed so the gaps between bow, string and body move with her), two near-depth patches where the bowstring crosses background, and hand-placed layers for sky, valley, cliff, branch, leaves and rocks. Scripts: `docs/brand/playora/world-depth/` | Loaded only when the effect is allowed; no new third-party material                                                                                                                                                                                                                                                                                    |
| Resource lifetime | Canvas created after hydration inside the aperture (under the rim); after the settle it fades out, the program, buffer and textures are deleted and `WEBGL_lose_context.loseContext()` releases the context; the canvas is removed                                                                                                                                                                                       | No GPU memory held after ~1.5 s; nothing left to leak on navigation                                                                                                                                                                                                                                                                                    |

### 3.3 When it runs (all must hold)

1. The page is the home hero with bundled art for a live game that has a depth map, and that depth map is marked reviewed (`depthMaps` in `gate.ts`) — **or** the preview opt-in `?world-depth=preview` is in the URL **and** the build honours it (the dev server, or a build made with `VITE_WORLD_DEPTH_PREVIEW=1`; a normal production build ignores the parameter, review W3D-03). Previews replay on every load.
2. Motion is allowed: no `prefers-reduced-motion: reduce`, no `html[data-motion="reduce"]`, no forced colours.
3. Data and device allow it: no `Save-Data`, `navigator.deviceMemory` absent or ≥ 4, WebGL 2 available without a major performance caveat (`failIfMajorPerformanceCaveat`, so software rendering is skipped).
4. The hero entrance (aperture opens, text rises) has finished (bounded wait of 1.5 s, review W3D-02); it can start within 4 s of navigation start; the tab is visible and at least half of the hero is in view; it has not already played in this session.

If any condition fails, nothing loads beyond the gate code in the home chunk (0.86 KB gz), and the hero is the still image.

During the effect, the tab becoming hidden, the hero leaving the view, a resize or a lost context ends it at once on the still image.

### 3.4 Rules kept

- Hero LCP is unchanged: the still image stays `fetchpriority="high"`; the island module and depth map load after `load` and an idle callback.
- No SSR markup change; no inline styles (canvas sizing and opacity are set through CSSOM after hydration; classes come from the stylesheet).
- The canvas is `aria-hidden`, `pointer-events: none`, and sits inside the aperture under the rim; the hero's links and focus order are untouched.
- Budgets: home JS stays within 12 KiB gz (the island is a separate chunk); the island chunk has its own 90 KB gz ceiling enforced in `check-home-budget.mjs`; the depth map has its own 40 KB ceiling.

## 4. Audit of the existing 3D moments

Checked on the production build in Chromium (built-in browser pane) on 13 November 2026.

| Moment                                                   | Result                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rank stage** (`/games/mobile-legends/boosting/custom`) | Conforms to §11.2 and §15.1 item 2. Stage `aria-hidden="true"`, `perspective: 900px`; the target plate sits at `translateZ(60px)` and slides along X with the step count. Choosing Epic → Mythical Glory set `data-steps="4"` and lit 4 of 10 solid jade dashes (no gradient); names "Epic V" and "Mythical Glory" under the plates. CSS only, no loop, no tilt. No change made. |
| **Portal passage** (`/games` → `/games/mobile-legends`)  | Conforms. Clicking the game card made a client navigation (no document reload), started exactly one view transition, and both apertures carried `view-transition-name: game-mobile-legends`, set through CSSOM. Listing card → listing detail still waits for the ListingCard rebuild (05 plan, M7). No change made.                                                             |

## 5. Measurements

Production build (`npm run build:storefront`), served by `server.mjs` against the local mock API, Chromium in the built-in pane on an Apple M4 Pro, 120 Hz.

| Item                                                              | Result                                                                                                                                                                  | Budget                  |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| World depth island chunk                                          | 2,816 B gz                                                                                                                                                              | 92,160 B (D4: 60–90 KB) |
| Depth map                                                         | 16,752 B                                                                                                                                                                | 40,960 B                |
| Home JS with the gate                                             | 6,358 B gz (the gate is 864 B of it)                                                                                                                                    | 12,288 B                |
| Home CSS                                                          | 3,366 B gz                                                                                                                                                              | 8,192 B                 |
| Shared CSS                                                        | 8,242 B gz (unchanged)                                                                                                                                                  | 9,216 B                 |
| Three.js r187 minimal shader quad (for comparison, not used)      | 133,612 B gz                                                                                                                                                            | — over budget alone     |
| OGL 1.0.11 minimal (for comparison, not used)                     | 14,212 B gz                                                                                                                                                             | —                       |
| LCP                                                               | the hero AVIF, ~100 ms on localhost; the island is requested only after `load`                                                                                          | unchanged               |
| Long animation frames > 50 ms during load and effect              | none                                                                                                                                                                    | —                       |
| Effect setup (texture upload, mipmaps, shaders)                   | 22 ms                                                                                                                                                                   | —                       |
| Frame time during the effect                                      | median 8.3 ms, p95 9.7 ms, max 16.7 ms, none > 20 ms (227 frames)                                                                                                       | 16.7 ms at 60 Hz        |
| Sequence on a fresh load (preview build)                          | entrance done (text opacity 1.00) at 1,398 ms → canvas in at 1,579 ms → leaving at 2,997 ms → removed at 3,236 ms                                                       | —                       |
| Canvas size                                                       | 1288 × 1512 at 1440 wide (DPR capped at 2); 686 × 747 at 375 wide                                                                                                       | —                       |
| Leak check                                                        | 20 back-to-back runs disposed mid-effect: no canvases left, no "too many WebGL contexts" warning (Chrome warns past 16 live contexts), context reported lost after each | —                       |
| Seam (reviewer readback, mean abs. difference vs the still, /255) | t ≈ 0: 0.59 at 1440, 0.65 at 375; end frame identical to the first                                                                                                      | filtering noise only    |
| Peak difference vs the still (reviewer)                           | t = 0.35: mean 14.4 at 1440, 11.6 at 375                                                                                                                                | —                       |

These are localhost figures on a fast machine. They are not field data and not a mid-range-phone measurement.

## 6. Results

### 6.1 Built

- `frontend/app/home/world-depth/gate.ts` — the gate in the home chunk: depth-map manifest with a `reviewed` flag, environment checks, once-per-session flag, preview opt-in limited to dev or preview builds, waits for `load`, an idle callback and the end of the hero entrance, then imports the island.
- `frontend/app/home/world-depth/world-depth.ts` — the raw WebGL 2 island: `object-fit: cover` mapping that matches the still pixel for pixel, the depth shader with one radial light, the settle curve, and the lifecycle (fade in, settle, fade out, delete GL objects, lose the context, remove the canvas; abort on hidden tab, leaving the view, resize or context loss).
- `frontend/app/home/world-depth/mlbb-depth-768.jpg` — the candidate depth map, and its generator scripts in `docs/brand/playora/world-depth/`.
- `frontend/app/home/page.tsx` — the hook on the hero section; `frontend/app/home/home.css` — the `.world-depth` canvas rules, including the hover zoom that follows the art.
- `frontend/scripts/check-home-budget.mjs` — fails the build if the island exceeds 90 KB gz or the depth map 40 KB.
- `frontend/app/home/world-depth/world-depth.test.ts` — gate, cover mapping and timing tests.

**Activation.** The effect is off in normal production builds until the owner decides DESIGN §15.2 item 5 (depth-map source and rights) and `depthMaps.mlbb.reviewed` is set to `true`. To see it before then: the dev server at `/?world-depth=preview`, or a build made with `VITE_WORLD_DEPTH_PREVIEW=1`.

### 6.2 Design gate

The independent senior UI/UX reviewer ran three rounds (record: [reviews/WORLDDEPTH_3D_2026-11-13.md](reviews/WORLDDEPTH_3D_2026-11-13.md)):

- **Round 1 — FAIL.** W3D-01 subject edges tore at peak; W3D-02 the effect could overlap the hero entrance; W3D-03 the preview opt-in worked in production builds.
- **Round 2 — FAIL.** Those three resolved; W3D-04 the lower bowstring bent at peak.
- **Round 3.** W3D-04 resolved with no regressions. **PASS frame by frame and in the code. BLOCKED for viewing at real speed**, because the browser pane was hidden whenever the reviewer worked. One viewing of a fresh load in a visible browser is still needed before activation.

### 6.3 Checks run

- Unit: full frontend suite (2,355 tests) passed before the review fixes; the home tests (47) pass after them.
- Typecheck, ESLint (zero warnings) and stylelint pass; storefront production build and all budget checks pass.
- Browser (Chromium, built-in pane): desktop and 375 × 812 mobile on the dev server and the production build; on-load path, entrance-then-depth order, peak and end frames, the "Choose a service" action and focus move during the effect, out-of-view abort, default URL loads nothing, normal production build ignores the preview parameter, rank stage and portal passage.

### 6.4 Limitations

- **Owner decision open:** DESIGN §15.2 item 5. The depth map is an in-house candidate derived from the existing key art, whose own publication rights remain a final-launch checkpoint (`catalog/artwork.ts`).
- **One browser engine:** Chromium only. No Safari/WebKit or Firefox run, and no physical phone. On iOS Safari `navigator.deviceMemory` is absent, so the effect would run on any WebGL 2 device that passes the performance caveat; this is untested.
- **Reduced motion, forced colours, Save-Data and low device memory** are covered by unit tests and code review, not by an emulated browser run (the browser tool cannot emulate these preferences).
- **Real-time viewing** was limited: the browser pane was often hidden, which stalls painting. Most frame inspection was done with a stretched `--dur-world` or the reviewer's stepped readback.
- **Not covered:** e2e specs that need the full backend, axe in a full e2e run, and field performance.
- **Pre-existing, not changed here:** on the production build the hero aperture holds at `inset(8%)` until hydration (about 0.9 s on localhost) before its entrance runs. Worth a separate look, because the clipped state is visible on slower devices.
- Only MLBB has a depth map. Another live game's art shows the still image until a reviewed map is added for it.
- Nothing was committed, pushed or deployed.

## 7. Owner preview without the DESIGN.md limits (13 November 2026)

The owner asked to see what richer 3D would look like if the `DESIGN.md` limits (§10–§11: one effect per page, no loops, no tilt, no pointer input, WebGL budget) were set aside — **as a preview only**. Nothing in this section changes the approved design, and none of it is approved for release.

### 7.1 Ranking without the design limits

| #   | Opportunity                                                                                               | Visual impact | UX value | Complexity (5 = simple) | Perf. cost (5 = cheap) | Decision                                                                 |
| --- | --------------------------------------------------------------------------------------------------------- | ------------- | -------- | ----------------------- | ---------------------- | ------------------------------------------------------------------------ |
| 1   | Interactive 3D hero: key art as a depth-displaced mesh, real camera parallax, fireflies, pointer light    | 5             | 3        | 3                       | 3                      | **Built** (§7.2)                                                         |
| 2   | WebGL rank stage: metal coins with the rank emblems, spin on change, glowing arc path with flowing energy | 4             | 4        | 3                       | 4                      | **Built** (§7.3)                                                         |
| 3   | 3D card tilt with a light sheen on discovery cards                                                        | 3             | 2        | 5                       | 5                      | **Built** (§7.4)                                                         |
| 4   | Same 3D hero on the game hub header                                                                       | 4             | 2        | 5 (reuses #1)           | 3                      | **Built** (shares #1)                                                    |
| 5   | Scroll-driven 3D "How buying works" path                                                                  | 3             | 2        | 2                       | 3                      | Not built: low UX value for its cost                                     |
| 6   | Shader portal-warp page transition                                                                        | 4             | 2        | 1                       | 3                      | Not built: high complexity; the view-transition passage already exists   |
| 7   | 3D product viewers (diamonds, passes)                                                                     | 2             | 1        | 2                       | 2                      | Not built: no 3D models exist; rotating a diamond count explains nothing |
| 8   | Full-page ambient particle background                                                                     | 2             | 1        | 4                       | 2                      | Not built: competes with content and costs GPU on every page             |

### 7.2 3D hero (home and game hub)

`app/preview3d/hero-scene.ts` (Three.js r187):

- **Scene:** the key art on a 240 × 160-segment plane (120 × 80 on touch devices), displaced in the vertex shader by the World depth map. A perspective camera is framed to match the still's `object-fit: cover` and `object-position`, with 8% overscan so parallax never shows the plane edge.
- **Motion:** a 1.8 s intro dolly, a slow idle drift and smoothed pointer parallax. Touch devices get a slow automatic orbit instead.
- **Effects:** 220 fireflies (90 on touch) with additive blending in jade and sky; a soft light that follows the pointer; a cool haze on far layers.
- **Controls:** a visible "Pause 3D scene" button. Under reduced motion the scene does not start.
- **Lifecycle:** it stops off-screen and in hidden tabs. On unmount it disposes the geometry, materials and textures, disposes the renderer, forces context loss and removes the canvas.

### 7.3 WebGL rank stage (custom boost)

`app/preview3d/rank-scene.ts`:

- **Coins:** two coins with a metal rim and dark enamel faces, lit by a room environment map. The emblems come from the existing 10-cell rank sprite through per-coin texture offsets.
- **Placement:** every frame the coins are positioned and sized from the real DOM rects of the existing CSS plates. They therefore follow the CSS stage's own movement and stay aligned with the rank names at every width.
- **Motion:** a coin spins when its rank changes, and both bob gently.
- **Path:** an arched path of up to ten jade capsules lights one capsule per rank level crossed, with a pulsing glow and 48 particles flowing from current to target.
- **Empty state:** with no target chosen, the target coin is ghosted.

### 7.4 Card tilt (`app/preview3d/tilt.ts`)

- **What tilts:** discovery, service, offer, shop, account, news and review cards lean up to 7° toward the pointer, with a radial sheen under it.
- **How:** one delegated pointer listener, throttled to one update per frame. Values reach CSS as custom properties set through CSSOM.
- **Where it applies:** fine pointers only.

### 7.5 How to see it

- **Turning it on:** open any page with `?3d=preview` on the dev server (`npm run dev:storefront`), or in a build made with `VITE_3D_PREVIEW=1`. It stays on for the tab session; `?3d=off` (or the badge's "Turn off") ends it. A "3D preview" badge under the header shows while it is on.
- **Production:** a normal production build never enables it. The Three.js chunk is built but never requested.
- **World depth:** while the preview is on, the §3 World depth effect is skipped; the full 3D hero replaces it.

### 7.6 Measurements (Chromium, Apple M4 Pro, 120 Hz, dev server unless noted)

| Item                                            | Result                                                                                               |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `three.module` chunk                            | 547.6 KB min, **135.5 KB gz**; loaded only in preview mode                                           |
| Scene chunks                                    | hero 2.8 KB gz, rank 3.6 KB gz, tilt 0.7 KB gz                                                       |
| Always-loaded wrapper (`components`)            | 1.25 KB gz (flag check and the three wrappers)                                                       |
| Budgets (normal build)                          | home JS 6,479 / 12,288 B; home CSS 3,366 / 8,192 B; shared CSS 8,242 / 9,216 B (unchanged): all pass |
| Hero frame time at 1024 px wide, pointer moving | median 8.3 ms, p95 9.3 ms, max 9.4 ms (359 frames), none over 20 ms                                  |
| Canvas sizes                                    | hero 890 × 1520 at desktop; 686 × 748 at 375 px (DPR capped at 2)                                    |
| Mount/unmount                                   | 19 home ↔ games client navigations: 0 canvases left, no WebGL context warnings in the console        |
| Unit tests                                      | 2,356 passed                                                                                         |

### 7.7 Limits of the preview

- **Design rules broken by this preview (deliberately):** it ignores `DESIGN.md` §10–§11 and §13: continuous motion, pointer-driven parallax and tilt, more than one effect per page, jade used decoratively, a gradient sheen, and a 135 KB gz runtime against the 60–90 KB D4 budget. Adopting any of it needs an owner decision and an update to `DESIGN.md`.
- **Not reviewed:** no senior design gate review of the preview; it is an exploration for the owner, not a candidate for release.
- **One engine only:** Chromium. No Safari/WebKit, Firefox or physical-phone run. Touch devices were checked only by emulating a 375 × 812 viewport.
- **Hero edges:** the displaced mesh can stretch slightly at the archer's silhouette when the camera moves far. The depth map was tuned for the 2D effect.
- **Depth maps:** only Mobile Legends has one; other games keep the still image.
- **Disk space:** the workstation had under 500 MB free during this work, so only the normal storefront build was rerun.
- **Not committed or deployed.**
