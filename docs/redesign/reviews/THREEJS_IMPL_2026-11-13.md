# Three.js implementation record — "Through the Portal"

13 November 2026 · Local implementation of `docs/redesign/threejs-experience-spec.md` under the owner's implementation instruction of 13 November 2026. Nothing was committed, pushed, published or deployed; no backend, schema or API file changed; no live order, payment or message was made. Measurements are in `THREEJS_MEASURE_2026-11-13.md`; reviews in `THREEJS_REVIEWS_2026-11-13.md`.

## How to preview

- Dev server: `.claude/launch.json` → `storefront-threejs` (port 5210, fixture API 8091). Open any page with `?3d=preview` (kept for the tab session; `?3d=off` ends it). The §17.2 preview gate keeps every normal production build on the Static tier (posters only) until the owner accepts the rendered design.
- Production build under the real CSP: `VITE_3D_PREVIEW=1 npm run build:storefront`, then `storefront-threejs-prod` (port 5211).
- Footer → PLAYORA → "Animated scenes" Auto / On / Off.

## What was built

| Spec | Implementation |
|---|---|
| §4 Stage system | `app/scenes/gate.ts` (pure `selectTier`, preference, pause, session downgrade cap; Static on the server), `stage.tsx` (poster, reserved size, control, registration after `load` + idle + near-viewport + the surface's CSS entrance), `host.ts` (one `WebGLRenderer`/canvas, election with 15%-of-viewport / 150 ms hysteresis, warm frame then re-parent, demand rendering, ambient at 30 fps with 20 s idle stop, stop when hidden/off-screen, ResizeObserver, DPR caps 1.5/1.25, CPU + `EXT_disjoint_timer_query_webgl2` downgrade over 30 frames, long-task and context-loss fallbacks, dispose 10 s after the last stage), `preference.tsx` (footer control through a storefront-only slot). |
| §5 Shared world | `world/geometry.ts` (logo O from the SVG path points, 2-segment bevel extrusion, plinths, tubes, frames, 57-facet brilliant), `materials.ts` (basalt with vertex token shades + noise normal map, jade unlit + additive halo, pewter, crystal Fresnel/fire, PMREM gradient room, lights, Neutral tone mapping), `rig.ts` (stencil-masked world plate: dissolve, depth plate, mist; terrace; entrance, lock, draw-on, flatten), `objects.ts`, `climb.ts` (Rank Ascent composition), `palette.ts` (+ test against `tokens.css`). |
| §6 Home | Hero portal stage (entrance once per session, service-row views with 120 ms intent / 600 ms return, camera look ±2.5°/±1.5°, ambient + Pause in Full). Story (`app/home/story.tsx`, `scene-story.ts`): Paths K1–K4, Climb K5 through the opening, Handoff K6 back out and flatten; sticky stage ≥ 1024 with native-scroll scrubbing, triggered dissolves/entrances, chapter posters below 1024, Static-tier poster swap without Three.js. Climb demo with native selects, `<output>`, plinth click = target, "Build this climb" handoff in navigation state. Featured offers moved after the story (D-3D-2). |
| §7 Hub | Hub portal stage; ServiceCards drive the view through `ServiceViewContext`; Portal passage name carried by the stage. |
| §8 Rank Ascent | `ascent-model.ts`, `scene-ascent.ts`, `catalog/ascent-stage.tsx` (Fork A), CSS RankStage as poster/static tier, shared `chooseFamily`, Details-step strip, removed during Review. |
| §9 Packages/products | Climb preview on the boosting list ≥ 1024, still package stage, shop item stage for shared-art diamond items only with Turn left/right/Reset and arrow keys (Fork A/B). |
| §10 Moments | `moment-state.ts` (§10.2 table), `moment-region.tsx`, `scene-moment.ts`, `orders/moment-signals.ts`, `moment-wiring.tsx` (Fork B). |
| §15.5 Checks | `scripts/check-scene-budget.mjs` (runtime, world family, each scene, gate, plates, atlas, posters; admin/booster contain no scene code), ESLint import boundary for `app/scenes/**`, `scripts/render-scene-posters.mjs`, `scripts/measure-scenes.mjs`. |

## Decisions and deviations (recorded per the implementation prompt)

1. **Runtime procedural geometry/textures** instead of precomputed typed arrays and committed PNGs (§14.1, §16.2): smaller than the data replaced; measured in the world-family budget.
2. **Lock (§10.3)**: the two gaps lie on one 45° line, so a pure rotation cannot close both; the halves turn (12° up and back) and slide 0.107 along the gap normal. The narrow gap closes fully; a hairline remains at the wider top-right outer edge.
3. **Minimal mode crossfades**: a true two-frame crossfade would need a full-screen pass (banned in §5.3). Camera keyframe changes cut once (exempt single swap, §12.4); plate changes use the 200 ms dissolve.
4. **Story dwell**: each keyframe holds through the first 40% of its chapter and the camera travels during the remainder, so K5 is at rest while the Climb controls are read.
5. **Hero poster**: the rendered K0 posters exist but the hero keeps the key-art aperture as its poster, because `app/home/page.test.tsx` pins that image and checks may not be changed to pass. Open owner decision.
6. **Shared components and the admin build**: `dynamic-form`, `rank-goal-fields` and `customer-workspace` are also in the admin build, so they reach scene code only through `catalog/ascent-slot.tsx` and `orders/moment-slot.tsx`, whose loaders are provided by the storefront root alone (admin/booster render the previous markup).
7. **Pause control** changes its label ("Pause scene"/"Play scene") without `aria-pressed`, following the APG rule that a toggle's label must not change when `aria-pressed` is used.
8. **Payment moment placement**: after the shared Checkout in the payment section, not inside `PaidCard` (shared with admin; §10.4 mount rule). Payment record time is the `payment_verified → queued` event.
9. **Boost completion (D-3D-4)**: plays only after this page view reads `/orders/:id/refunds` and `/orders/:id/cases` and both are empty; any refund, any case or any failed read means no moment. Accounts never. Shop moments show the empty plinth (the item title is not on the order record).
10. **Optional artwork**: none adopted (see the manifest).
11. **Story framing**: keyframe distances are fitted per stage aspect by projecting the portal + chapter objects' box corners to ~86% of the frame along the spec's viewing direction; K5 keeps the spec camera for the through-pass and, at rest, fits the selected span (12% margin); moves into and out of K5 pass a gate point at the opening's centre.
12. **Hub/hero art in the opening**: game art is zoomed 1.5× around its hero-layout focal point; the hub camera frames the opening at about 55% of the stage height. On phones the hub poster is the game's 640 px key art (the wide still would be upscaled).
13. **Posters**: story keyframe posters are rendered at the ≥ 1024 stage aspect; 16:9 `chapter-*` posters serve below 1024.
14. **Inspect buttons** stay mounted for the page view once the item scene has shown (WCAG 2.4.3), hidden only in the Static tier; they disable at ±30°.
15. **Preview gating**: the footer "Animated scenes" control renders only while the preview is enabled; posters, layout and the hub poster are visible in every build (owner review before any release).
16. **Shared components**: admin/booster builds contain no scene code; `check-scene-budget.mjs --boundary` (run by the top-level `build`) fails if they do or if their output is missing.

## Revision: "Your next rank, made tangible" (owner's revised creative brief)

The owner's second brief asked for Konk Electrical's quality through an original PLAYORA idea, replacing the dominant portal composition and fixing oversized dark rings, clipped characters, repetitive compositions, small dark rank objects in empty space and decorative endings, plus the earlier engineering findings. Process followed: references studied (`REFERENCES_2026-11-13.md`), storyboard first (`../threejs-storyboard-2026-11-13.md`), then hero → first transition → Climb polished in the real page at desktop and mobile before extending the language, then hub, moments and posters. Spec §R records the superseded rules.

| Area | Change |
|---|---|
| Valley plate | `world/valley.ts`: the key art as a far layer (near band flattened, filled with a defocused, misted sample) and a registered near layer (the marksman), built from the approved depth map; flat border so the outline never shows a displaced edge; `fitToBox` projected-corner camera fit. `world/depth.ts` holds the hash-verified depth loader. |
| Hero / hub | `scene-portal.ts` rewritten: no ring; the camera fits the subject rectangle (hero: crown to hip with bow and citadel; hub: the art's full width so the face is never cut); pointer look ±2.5°/±1.5°; service hover lights a jade marker at its place, camera stays. |
| Story | `scene-story.ts` rewritten: one valley; places along the path; contained keyframes; floor that continues the painted ground; route turned up-valley; quadratic transitions via the ridge; route hidden near the camera; near layer dissolves on T1. |
| Rank markers | `world/climb.ts`, `scene-ascent.ts` (Fork A): monoliths rising per family, tokens ×1.3, rim light, no end ring; camera 13° above the route; token floor 15% of stage height. |
| Moments | `scene-moment.ts` rewritten: still camera on the valley (neutral games: green-black ground); payment dusk → clear then the ordered object rises on a ledge; request dusk with the ledge edge drawn; completed lights the route in climb order. Timings and the §10.2 gate unchanged. |
| Engineering findings (Fork B) | `to_state` eligibility (`payment_verified`, `approve_completion`); receipt before the moment (payment needs ready, paid, not-uncertain receipts); revision-bound boost clearance; a hidden tab ends the moment on its final frame; cancellation checked before importing the host; failed artwork settles `ready` without a frame loop; real link-navigation lifecycle verification with context/memory tracking; separate traffic windows and main-thread busy vs wall time in `measure-scenes.mjs`. |
| Bundle boundary | `orders/moment-slot.tsx` (imported by the storefront root) imported `receiptPaid` from `payments/checkout`, pulling checkout, form and refund code into every storefront route (~92 KB transfer on /terms). The helper moved to `payments/receipt-state.ts`; /terms is back to baseline plus the gate and slots. |
| Tooling | `check-scene-budget.mjs`: three r187 is emitted as `three.module` + `three.core`; both count as the shared runtime (the world family had been charged for the core). `check-scene-lifecycle.mjs`: the scenes' held resources must match every round, renderer counts must not grow after round 1, and the first round may differ by exactly three's renderer-lifetime 16 × 16 DFG lookup table (allocated by the first physically based material; traced with GL texture instrumentation, freed with the renderer). `render-scene-posters.mjs`: story posters captured 60% into each chapter. The host's dev/preview stats list held cache keys. |
| Posters | All hero, hub, story, chapter and moment posters re-rendered from the revised scenes. The hero keeps the key-art poster (owner decision unchanged; the existing hero-art regression still pins it). |

## Owner art selection and reworked frames

After the valley review round 1 (design FAIL, performance FAIL, engineering FAIL — see the reviews record) the owner rejected the MLBB key art and the objects in the frames, chose seven Pinterest pictures and said the added objects were "very bad and not aligned with those pictures". Changes:

| Area | Change |
|---|---|
| `world/backdrop.ts` (new) | Two-picture plate, cover-fit to a rectangle around a focus, dissolve, mist; `map()` returns where a picture point lands; drifting mist planes for depth |
| `world/painted-route.ts` (new) | Rank tokens on a painted path (picture coordinates), sized by the painted width; jade trail between current and target; pick and hover |
| `scene-portal.ts` | Main picture backdrop with mist planes; hover/focus dissolves to the service's picture |
| `scene-story.ts` | Rewritten: one backdrop; keyframes frame plate regions; both pictures follow the camera's current frame (outgoing zooms past, incoming settles); painted routes in Boosting, Climb and Handoff; no stone stair, floor or placeholder objects; route-family race fixed (the build applies the newest model) |
| `scene-moment.ts` | Arrival at the Handoff citadel (H1) |
| `assets.ts`, `types.ts` | Preview pictures registered as unlicensed/preview-only; `Plates.backdrops`; `momentPlate()` |
| `home/page.tsx`, `scenes/poster.tsx` | Preview builds render the hero's rendered still from the server (no swap after hydration); normal builds keep the key-art aperture |
| `home/story.tsx` | Chapter posters, the Climb's catalog read and its rank emblems wait until after load (phone LCP finding) |
| `catalog/game-shell.*` | Phone hub poster keeps the game's published framing (regression fix) |
| `catalog/ascent-ends.ts`, `payments/receipt-state.ts` | Root bundle leaks removed |
| Scripts | Poster capture 60% into each chapter; budget counts `three.core` as runtime; lifecycle check compares held resources and allows exactly three's DFG table once |

## Open owner decisions and limits

- **Hero poster**: adopt the rendered K0 still (`posters/hero-mlbb-*`) instead of the key-art aperture — requires changing the existing hero-art regression in `app/home/page.test.tsx`, which this work was not allowed to change. Until then the canvas fades in over the key art (a composition change on desktop).
- **Release scope**: every 3D surface stays behind `?3d=preview` in a `VITE_3D_PREVIEW=1` build; normal builds stay Static, but the new layout, story, posters and hub poster are not gated. Decide before any release.
- **Rights**: the seven owner-selected Pinterest pictures are unlicensed — local preview only; each needs permission or a licensed/commissioned replacement before any release. The MLBB plates and depth map are no longer loaded.
- **Whole-stair climbs** (boosting-list default Warrior→Immortal, configurator Warrior→Immortal) render tokens below the 48 px floor; a shorter default preview climb would change the spec's default.
- **Violet light** in the existing published Accounts service art: no longer shown by any scene (service views are not fetched since the revision); it remains on the hub's Accounts card.
- **Lock hairline** (deviation 2) no longer applies: the moments no longer use the portal lock.
- **Moments** were verified in JSDOM and from rendered final frames only — the fixture API has no orders.
- **Copy** is working copy (D-3D-3), for on-screen owner review.
- **Devices**: no physical phone, WebKit or Firefox runs; the phone profile is emulation; the 350 ms phone startup target is unverified under load.
- **Uncounted initial JS**: ~2.6 KB gz (gate + slots + preference) on every storefront route and ~3.6 KB on game-shell routes.

## Skill decisions, dioramas and generated pictures (13–14 November 2026)

Implements `THREEJS_SKILL_DECISIONS_2026-11-13.md` (ui-ux-pro-max, design-taste-frontend and Three.js skills: accept with changes), then replaces the seven Pinterest pictures with the owner's generated set (`docs/brand/playora/scenes/generated-2026-11-13/`; MANIFEST "Generated scene pictures"). Local preview only; nothing committed, published or deployed.

| Area | Change |
|---|---|
| `world/diorama.ts` (new) | Each picture as three depth-cut layers at their own distances, scaled about a reference eye so the rest view is exactly the painting; rounded corners, jade rim, far layer writes depth |
| `scene-story.ts` | One continuous camera flight between dioramas spaced along −z; layers fade as the camera passes; current chapter ±1 resident; Handoff settle finishes before the payment text and its window is 35% of a screen (the Climb keeps its picture while its controls are on screen); bounded effects per chapter |
| `scene-portal.ts` | Hero/hub as a diorama, pointer slides the camera (parallax, no rotation); service hover/focus crossfades to that service's diorama; Shop view adds a glint over the painted gems |
| `world/effects.ts` (new) | Shop gems lifting from behind the painted chest plus glint; Boosting ember burst (≤ 3 s); Handoff snow driven by the settle (gone by 85%) and the gate's light; Climb lightning glow on a new target (≥ 8 s apart). Full tier only, stopped by Pause (`context.paused`) and reduced motion; never champagne |
| `world/painted-route.ts`, `home/climb-path.ts` (new) | Current and target emblems only, ticks between, per-step jade dashes on the painted path; emblems never wider than 85% of the gap to the next rank stop; one shared path data module for the scenes and the phone poster |
| `scene-ascent.ts` | Rewritten: the Climb stairway diorama for the configurator and the package page; the camera frames the selected stretch and moves only on a change; click a higher rank or drag the target up the stairs (fine pointers); no ambient loop, no lightning |
| `scene-moment.ts` | Rewritten: the Handoff picture as a diorama; the ordered emblem (or gems/frame) travels the painted bridge to the lit gate; a completed boost lights the trail; request stays at dusk with a low gate light; ledge and box objects removed |
| `home/story.tsx`, `story.css` | One-screen chapters with display headings; chapter progress (jade, `aria-current="step"`), "Skip the story"; phone Climb is a poster with the two emblems, ticks and trail in one SVG on the painted points (no inline styles, CSP); the live phone Climb stage is removed; the story stage never starts below 1024 px |
| `home/page.tsx`, `featured.tsx`, `home.css` | The story closes on featured offers, falling back to the four service links; hero rows show hover and focus; hero text 7 / aperture 5 columns at ≥ 1280 (heading ≤ 4 lines at 1440); the hero aperture fills the hero |
| `catalog/public.tsx` | The boosting list's preview is a static 2D emblem pair (no live scene) |
| `scenes/stage.css` | Hard-edged apertures for hero, hub, story, and for ascent, package and moment while live; the hub's leftover edge mask removed |
| `scenes/assets.ts`, posters, scripts | Generated pictures registered (preview only, provenance recorded); posters re-rendered from the new scenes; budgets: preview pictures and story/chapter posters meet their unchanged targets by compression |

### Upscaled pictures and GPU memory (14 November 2026)

| Area | Change |
|---|---|
| Pictures | Every generated image upscaled ×2 (Swin2SR, local); working sizes main 2048 (Full) / 1280 (Light), chapters 1600, Climb 1280², phone Climb 640 |
| Layers | AVIF with alpha (quality 26, chosen after measuring the home page at 40 and 28): 396,076 bytes for all 24 files, against 1.2 MB of WebP at the earlier, lower resolution |
| `scene-story.ts` | Stops outside the window are released (diorama, route, effect, textures): two stops resident — the leg being flown, or at rest the chapter reached and the next. Before this every visited chapter stayed loaded (≈ 103 MB after a full scroll even at 1280 px) |
| `scene-portal.ts` | At most two service dioramas (Light: one) besides the main one; the least recently shown, fully faded, is released |
| `home/story.tsx`, `story.css` | The live story runs on the Full tier only; Light shows the keyframe posters like Static (its pictures do not fit the 48 MB Light budget next to the hero) |
| Estimate | Full worst case ≈ 87 MB on the home page (hero main + two chapters), measured from the held-texture list during a full scroll; hero with two service views ≈ 84 MB; Light hero + one view ≈ 38 MB |

### Open owner decisions and limits (current)

- **Generated pictures**: the owner approved them for publication on 14 November 2026 ("terms are ok for publishing them, they made by my own agent so it is ok"). They ship with the 3D experience, which stays behind `?3d=preview` in `VITE_3D_PREVIEW=1` builds until its release is decided.
- **Resolution**: the generator delivered 1672 × 941 and 1254 × 1254; on the owner's instruction ("change resolution for those") each was upscaled ×2 with Swin2SR classical (Apache-2.0, `Xenova/swin2SR-classical-sr-x2-64`, run locally in 256 px tiles; download approved by the owner) to 3344 × 1882 and 2508 × 2508, and every derived file was regenerated from the upscaled masters.
- **Release scope**, **hero poster in normal builds**, **copy** and **devices** remain as listed above.

### Review round 1 fixes (14 November 2026)

Independent reviews (rendered design, engineering, performance/accessibility) all ended FAIL in round 1; their findings and verdicts are in `THREEJS_REVIEWS_2026-11-13.md`. Fixed:

| Finding | Change |
|---|---|
| Camera flies 88 units with the payment text on screen after a jump (eng B1); 0.9 s of motion after the payment text appears (perf M3) | Long target jumps cut instead of flying; the Handoff settle completes while the payment text is still 15% of a screen below the fold, and the camera stops dead there. New `scripts/check-scene-money.mjs` asserts zero changed stage frames once the payment text is visible, at 1024 and 1440 |
| Reduced-motion story glides 8 s and parks on a blank stage (eng B2) | Minimal: cut to the aimed chapter, never glide; only a loaded stop is aimed at (no fall-back to the arrival) |
| Muddy double exposures, nested panels, stair-stepped edges, mist wash (design M1); mist never visible (eng M4) | Mist removed from story, hero and hub (so the hero has no ambient loop and no Pause control); mid and near layers clipped by stencil to their own far layer's frame (`Diorama.setClip`); layer edges feathered about 4 px (rest view still exact) |
| Phone/Static Climb poster overlaps one-rank climbs (design M2); no automated overlap check (design M4) | One rule for every layout, `emblemDiameter()` in `home/climb-path.ts` (≤ 85% of the gap to the next stop), used by the scenes and the poster; `climb-path.test.ts` checks every rank pair on the Climb, the Boosting stairs and the Handoff bridge (picture space, so it holds at every stage size) |
| Configurator letterboxed / edges showing (design M3); stale selection while loading (eng M3) | Cover framing clamped to the picture in both axes (keeps the target end when a long climb does not fit); picture rim hidden; 440 px stage on desktop in 3D builds (shell and live stage match); newest model kept through the first build |
| GPU memory: hero + story 131–134 MB (perf M1); Light keeps two views (perf M2) | `SceneInstance.suspend()`: a stage that stops being live releases its pictures (hero keeps only its main picture, story none); the hero's view cap is enforced every frame once fades end; layer ImageBitmaps are closed after upload. Measured peak: Full 87.0 MB, Light 37.8 MB |
| Desktop home loads the rank sprite for a hidden poster (perf M4); scene bytes under-counted (perf m5) | Hidden Climb poster not rendered on desktop Full; `measure-scenes.mjs` counts three.core and every world chunk |
| Minor | Climb/Buying headings at `--fs-h1`; Boosting emblems ≈ 60 px and on the near layer (coin and face together); Shop gems lift out of the pile with a stronger glow and sit off the layer plane; chapters commit on their heading (not the section top); short progress labels; current chapter underlined and bold (not colour alone), 24 px link targets; "Skip the story" lands on a named region; boosting-list caption under its pair; route emblem materials freed on unload; streaming-window hysteresis; minimum width watched live; hero evicts again when a load lands |

### Review round 2 fixes (14 November 2026)

| Finding | Change |
|---|---|
| Pictures settle only when the heading is past ≈ 25% (design) | The probe returns `travel`: the flight runs over 10% of a viewport after a chapter heading crosses 55%, so each picture is at rest by ≈ 45% and the arrival effects fire while the chapter is read |
| Layer edges inside the frame on approach (design) | A picture still ahead of the camera is laid out flat for the camera's position and opens to its rest depth over the last ≈ 3 units of the approach (`stop.restEye`, `stop.flat`); layers fade earlier when the camera passes them |
| Guardian lost in the hero/hub crossfade (engineering) | Each service picture paints in its own order band (and clip id); its glint uses the same band |
| Climb target change animates the Handoff with the payment text visible (engineering) | The Handoff route updates in place; `check-scene-money.mjs` adds a 1440 × 1200 target-change case |
| "01Boosting" (design) | `gap: 0.35em` on the progress links |

### Round 3 minor fixes (14 November 2026)

All three reviewers passed round 3. Their remaining minor notes were then fixed: the progress links' column gap is `--space-2` below 1280 px (one line at 1024) and the current chapter's underline sits on its label only; a picture the camera is leaving fades as a whole once the camera passes its rest point (no torn cut-out outline); route emblems fade in only as the picture settles. Verified on screen at 1024 and 1440, then the full checks were rerun (all passed; see `THREEJS_REVIEWS_2026-11-13.md`).
