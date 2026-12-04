# threejs reviewer: findings (15 November 2026)

Reviewer: threejs (skills loaded: `threejs-web`, plus the routing guide; judged through scene, animation, html, interaction, accessibility, performance and testing concerns).
Host: `threejs.localhost`. Build: `main` at `427ba50f`, production build served by `frontend/server.mjs`, fixture API.
Three.js 0.187.0, `WebGLRenderer` (WebGL 2), one shared renderer and canvas moved between stages (`app/scenes/host.ts`), `NeutralToneMapping`, sRGB output, antialias off at DPR ≥ 2.

## 0. Read this first: what I could and could not observe

- **My Browser pane was hidden for the whole session so far.** `tabs_context` reported "The Browser pane is currently hidden" on every check; `show_pane` answered that this session is not open in any window. The parent was told twice and confirmed that all five reviewers are in the same state.
- Consequences, stated honestly:
  - The **home hero and the home story canvas never mounted** in my pane (`data-tier="full"`, zero `<canvas>` after 4–14 s). I have **not** seen the live story flight, the hero portal or the hub portal run. Everything I say about their motion comes from the code (`app/scenes/scene-story.ts`, `scene-portal.ts`, `world/*`) and from the Static posters, and is labelled **(code)**. Frame rate, jank and timing claims about those scenes are **not made**.
  - The **configurator ("Climb") and phone/tablet Light stages did mount** (they render on demand, not every frame). Every Climb bug below was reproduced on a live WebGL 2 canvas (`data-live="true" data-ready="true"`), at the exact viewport stated, in the built-in browser (Chromium, Apple M4 Pro, hardware). Motion timing on those stages is still not judged.
  - Screenshots taken while hidden sometimes came back blank or half-painted (capture timing). Those were discarded, not cited.
- When the pane is visible I will add: story flight at slow and fast scroll, hero/hub portal, moments, item inspection, frame-time numbers. Section 9 lists exactly what is pending.

Screenshots are in `screenshots/` (names cited per finding). Coordinates in repro steps are CSS pixels unless stated.

---

## 1. Owner finding 1: the storyline and the 3D

### What the story is today (code + Static tier)

- Home, ≥ 1024: a sticky 680 px stage on the right, six chapters on the left (Boosting, Shop, Accounts, News, Climb, Buying). The scene is a **camera flight through seven AI-generated fantasy paintings** (an angel hero, a throne stairway with running fighters, a treasure chest, three characters in a hall, a fantasy world map, a stormy stairway, a snowy castle bridge). Each painting is cut into three depth layers (far, mid, near) from a monocular depth estimate.
- Between chapters the camera "flies" 4.5 units forward while the old painting dissolves and the next one fades in. **Layers are re-aligned to the camera eye every frame during flight** (`scene-story.ts` "A picture on screen is shown from the camera's own position … so no cut-out edge of the depth layers ever shows"), which removes parallax. The visible result is a zoom and crossfade of flat pictures.
- Below 1024 the story is a stack of the same pictures as poster cards (`home-390-01-story-posters-boost-shop.jpg`).

### Live observation (added after the pane was briefly visible)

For a short window `requestAnimationFrame` ran at 120 fps (242 frames in 2 s) and both the hero and story canvases mounted (`data-live="true"`; the story canvas drew at 1288 × 1360 for a 644 × 680 stage). The rate then fell back to about 3.5 fps (7 frames in 2 s, with 1 s gaps), so **no frame-time numbers are reported**; my scroll probe's results were discarded as throttled. What I could still capture are settled stills of the live canvas at fixed scroll positions (1440 × 900, DPR 2, Full):
- `live-story-1440-y1500-midflight-boost-zoomed-no-emblems.png`: mid-flight out of Boosting, the throne-stair picture is simply magnified; the rank emblems have faded out with the route (`setVisible` ramps them to 0 away from rest).
- `live-story-1440-y1570-crossfade-into-shop.png`: the chest picture fading in over the magnified hall. No depth separation between layers is visible, confirming the code reading: a zoom and crossfade.
- `live-story-1440-y1800-shop-gem-effect.jpg`: at rest on Shop, the arrival effect: a few gem sprites floating above the painted chest.
- Hero: hovering a service link in the hero list swaps the hero picture to that service's painting (`live-hero-1440-hover-accounts-swaps-picture.jpg`, `live-hero-1440-after-hover-shop-picture.png`); the hero draws nothing at idle (0 draw calls in 2 s) and redraws on pointer movement (20 draw calls over 30 pointer moves: a small pointer-driven shift of the angel). Several single captures came back black or half-composited while throttled; I do not cite them as a product defect.

### Motion pass (window in front, 15 November 2026)

Pre-checks (environment.md §6), all passed before measuring: rAF 241 frames in 2 s, `document.timeline.currentTime` advanced 2,010 ms in 2 s, a test IntersectionObserver fired, canvas mounted (`data-live="true"`). The page still dropped intermittently to ~3–7 fps after idle and sometimes to 60/40 Hz, so every run warmed up until rAF was at full rate and excluded gaps ≥ 250 ms as environment stalls (one per run at most).

Harness: scripted `scrollTo` once per rAF over the story (y 1000 → 4300), measuring frame intervals and the total time spent inside rAF callbacks per frame (the scene's CPU work; GPU time is not measured). **Control** = the same page and path with "Animated scenes: Off" (Static posters, no WebGL), which separates the harness from the scene.

| Run (1440×900, DPR 2) | Frames | p50 | p95 | p99 | Worst | > 20 ms | rAF callback p95 / p99 / max |
|---|---|---|---|---|---|---|---|
| Control, slow (6 px/frame) | 549 | 8.3 | 9.1 | 9.5 | 17.6 | 0 | 0.2 / 0.3 / 0.3 ms |
| Control, slow, repeat | 549 | 8.3 | 9.2 | 9.4 | 16.5 | 0 | 0.2 / 0.2 / 0.3 ms |
| Control, fast (40 px/frame) | 82 | 8.3 | 8.7 | 9.1 | 9.1 | 0 | 0.1 / 0.2 / 0.2 ms |
| Full story, slow | 548 | 8.3 | 9.4 | 22.9 | 66.9 | 6 | 0.7 / 1.1 / 11.6 ms |
| Full story, slow, repeat | 548 | 8.3 | 10.3 | 22.9 | 33.5 | 8 | 0.8 / 4.2 / 24.2 ms |
| Full story, fast | 81 | 8.3 | 19.1 | 26.1 | 26.1 | 4 (18 > 12 ms) | 2.7 / 24.9 / 24.9 ms |

Result: on this machine (Apple M4 Pro, 120 Hz) the story holds 120 fps most of the time, but **it drops frames at chapter crossings** (the control never does): 6–8 frames over 20 ms per slow pass, and on fast scroll 22% of frames miss the 8.3 ms budget. The scene's own per-frame CPU is under 1 ms at p95, with spikes of 7–25 ms when pictures load and upload during a flight (the first spike, 7 ms, at the story start). GPU cost was not measured. A mid-range phone never runs this scene (Light gets posters), but a mid-range laptop at Full would feel these spikes more.

**THREEJS-032: The story drops frames at every chapter crossing (measured against a control)**
- App: storefront. Route: `/`. State: Full tier. Viewport: 1440×900 DPR 2.
- Evidence: the table above; harness described above (inline JS, no repo change).
- Problem: picture streaming and texture uploads land inside the flight, so the frames that should be smoothest (the move) are the ones that stutter.
- Decision: **remove** with the story (THREEJS-001). If the story were kept for any reason: load and upload both neighbouring chapters before the reader reaches the flight, never during it.
- Priority: P2 (removed anyway). Backend: no.

### What is wrong with it

**THREEJS-001: The story is a slideshow dressed as 3D, and the slides say nothing about the product**
- App: storefront. Route: `/`. State: default, Full tier (code), Static tier (seen), Light (seen). Viewports: all four.
- Evidence: `static-home-1440-01-story-boosting.jpg`, `static-home-1440-02-story-shop.jpg`, `static-home-1440-03-story-accounts.jpg`, `static-home-1440-04-story-news-worldmap.jpg`, `static-home-1440-06-story-buying.jpg`; source paintings in `docs/brand/playora/scenes/generated-2026-11-13/*.png`; flight logic `app/scenes/scene-story.ts` lines ~560–640.
- Problem:
  1. **No product truth.** "News" is illustrated by a fantasy world map, "Accounts" by three costumed characters in a hall, "Buying" by a snowy castle bridge. None of it shows what a customer gets: a rank change, a delivered diamond pack, an account with screenshots, a patch note. The pictures are interchangeable with any fantasy game landing page.
  2. **The 3D does not earn its cost.** Because the depth layers are re-aligned to the eye during flight, the flight is optically a 2D zoom-plus-crossfade. A CSS transform on two `<img>` elements produces the same pixels. Yet it ships a WebGL renderer, a depth-layer pipeline, 3 AVIF cuts per chapter at two resolutions, streaming/unload hysteresis, and per-chapter effects (ember bursts, gems, snow, lightning). Earlier records give 607–871 KB of scene bytes on desktop for this (not re-measured by me).
  3. **Scroll owns the picture, not the reader.** Text never moves, but the right half of the screen changes with every wheel notch over ~40% of a screen per flight. The reader is asked to watch a picture that does not relate to the paragraph beside it.
  4. **Generic AI-art look.** Symmetrical hero framing, god-rays, glowing jade runes, mist everywhere, painterly over-detail. Five of the seven pictures share the same "epic fantasy concept art" recipe; they read as stock.
  5. **It competes with the one thing the story should sell.** The only product-specific moment, the Climb (current → target rank), is chapter 5 of 6, at about 3,600 px of scroll on desktop and 2,900 px on phone.
- Decision: **replace**.
- Reason: a story should explain the offer faster than reading would. This one costs scroll distance and bytes to show unrelated pictures.
- Specification (replacement, see THREEJS-030 for the full home spec):
  - Remove the scroll-driven story stage, its six chapters and the seven paintings from the home page.
  - Lead with the product's own subject, the **rank climb**, as an interactive object in the hero (the Rank Ladder, THREEJS-020), then plain service rows, "How buying works", featured offers, reviews, FAQ.
  - No scroll-driven camera anywhere. Motion only answers an input (a rank change, a hover, a confirmed order state).
- Priority: P1. Effort: L (removal is S; the replacement hero depends on THREEJS-020).
- Assets: see `assets.md` A-01 (rank medallions), A-05 (service photography/renders). Backend/API: no.

**THREEJS-002: Three unrelated art families on the storefront, plus game IP emblems**
- App: storefront. Routes: `/`, `/games/mobile-legends`, configurator, package, orders. Viewports: all.
- Evidence: `static-home-1440-00-hero.jpg` (angel in clouds), `static-hub-1440-00.jpg` (hub service cards in a violet, MLBB-like painterly style), `static-home-1440-01…06` (green fantasy paintings), `poster-file-item-crystals-7.jpg` (flat low-poly gems), rank sprite `public/artwork/scenes/ranks-128-tokens.webp`.
- Problem: the hero angel, the story paintings, the hub service-card art and the procedural gems are four visual languages that do not share light, palette, rendering or subject. The only consistent visual is the MLBB rank emblem set, which is the game publisher's art (rights status is an owner question, not something I can verify).
- Decision: **replace** the decorative art set with one direction (section 8).
- Priority: P1. Effort: M (art direction) + asset production. Assets: A-01, A-05. Backend: no.

**THREEJS-003: The Climb chapter shows the climb twice and neither copy is readable**
- App: storefront. Route: `/`, chapter "See a climb before you build it". State: Static (seen at 1440), Light/phone poster (seen at 390), Full (code).
- Evidence: `static-home-1440-05-story-climb-duplicate-emblems.jpg`, `home-390-02-climb-poster.jpg`, `home-390-02b-climb-emblems-17px-zoom.png`.
- Problem: at 1440 the chapter shows an HTML rank pair (Epic, Legend) on the left and the same two emblems again on the painted stair on the right, at about 45 px. At 390 the two emblems on the poster are about 17 px and touch each other (Epic → Legend are adjacent stops). A player cannot identify their rank from the picture.
- Decision: **replace** with the Rank Ladder in the hero (THREEJS-020/030); delete this chapter.
- Priority: P1. Effort: S once the ladder exists. Assets: A-01. Backend: no.

**THREEJS-004: The hero is a portrait crop of a landscape painting, then repeats on the hub**
- App: storefront. Routes: `/` hero, `/games/mobile-legends` hub hero. Viewports: 1440 (seen Static), 390 (seen Light).
- Evidence: `static-home-1440-00-hero.jpg`, `home-390-00-hero-light.jpg`, `static-hub-1440-00.jpg`.
- Problem: the home hero is a 533 × 788 portrait aperture cut from a 16:9 painting (the wings are clipped by the frame); on a phone it takes the first 460 px before the headline. The hub uses the same angel in a 16:9 aperture. The hero says nothing a player can act on.
- Decision: **replace** (hero becomes the Rank Ladder plus headline and service list; THREEJS-030).
- Priority: P1. Effort: M. Assets: A-01. Backend: no.

### What should replace the story

See **THREEJS-030** (home page specification) and **THREEJS-020** (Rank Ladder component), which together are my answer to owner finding 1.

---

## 2. Owner finding 2: scroll-driven video for the storyline

**THREEJS-010: Scroll video measured and compared; recommendation: no scroll-driven story in any medium**
- App: storefront. Route: `/` story. Viewports: all.
- Evidence: `screenshots/video-test/` (encoder and quality scripts `enc.swift`, `vpsnr.swift`; crops `frame200-source-crop.jpg`, `frame200-h264-allintra-20Mbps-crop.jpg`, `frame200-h264-gop10-3Mbps-crop.jpg`).

#### How I measured (reproducible)
- Source: the seven shipped story paintings (`docs/brand/playora/scenes/generated-2026-11-13/*.png`), rendered into a 12 s, 30 fps (360 frames) camera push-in with 35% crossfades between pictures, the same kind of shot the current story flies. This is a fair proxy for "the current story as a video". A purpose-made CG video would differ (see "content matters" below).
- Encoder: Apple VideoToolbox through `AVAssetWriter` (the only H.264/HEVC encoder on this machine; no ffmpeg/x264 installed, and I did not install tools). VideoToolbox is a real-time encoder: an offline x264 `slow`/SVT-AV1 encode of the same frames would be roughly 30–50% smaller at equal quality (estimate, not measured).
- Quality: luma PSNR of each encode against the all-intra 20 Mbps encode, 24 sampled frames, plus visual crops. (PSNR against the source frames was distorted by colour-range conversion, so I used the best encode as reference and report it only relatively.)

#### Results (12 s, 360 frames)

| Encode | Size | Relative PSNR (mean / worst) | Seek behaviour | Notes |
|---|---|---|---|---|
| 1920×1080 H.264 all-intra 20 Mbps | 30.2 MB | reference | every frame seekable | still visibly softer than the source stills (crop) |
| 1920×1080 H.264 all-intra 10 Mbps | 15.0 MB | 33.0 / 29.7 dB | every frame | smeared foliage, cloud banding |
| 1920×1080 H.264 GOP 10, 6 Mbps | 9.3 MB | 34.7 / 31.1 dB | keyframe every 0.33 s | acceptable desktop scrub, still soft |
| 1920×1080 H.264 GOP 10, 3 Mbps | 4.6 MB | 32.9 / 28.8 dB | every 0.33 s | **mush** in crossfades (crop `frame200-h264-gop10-3Mbps-crop.jpg`) |
| 1920×1080 HEVC GOP 10, 3 Mbps | 5.2 MB | 33.2 / 28.8 dB | every 0.33 s | HEVC not decodable in Firefox on most platforms |
| 1280×720 H.264 GOP 10, 3 Mbps | 4.7 MB | (720p, own scale) | every 0.33 s | soft on a 1440 DPR-2 screen |
| 1280×720 H.264 GOP 10, 1.5 Mbps | 2.3 MB | — | every 0.33 s | visibly blocky |
| 720×1280 portrait H.264 GOP 10, 2 Mbps | 3.1 MB | — | every 0.33 s | phone variant |
| 720×1280 portrait H.264 all-intra 6 Mbps | 9.0 MB | — | every frame | phone variant, smooth scrub |
| Image sequence, 1080p AVIF q40, per frame | 50–84 KB | — | per frame | 180 frames (15 fps) ≈ 12 MB, 360 frames ≈ 23 MB; plus decode cost on scroll |
| Image sequence, 1080p JPEG q72, per frame | ≈ 430 KB | — | per frame | 180 frames ≈ 77 MB (not viable) |
| Current WebGL story (earlier record, not re-measured) | 0.61–0.87 MB | — | — | plus three.js runtime chunk |

#### Comparison

| Option | Bytes (desktop / phone) | Quality | Mobile behaviour | Accessibility | Loading | Can show the visitor's own data |
|---|---|---|---|---|---|---|
| A. Current WebGL dioramas | ~0.6–0.9 MB / posters only | sharp stills, flat flight | phones never get it | reduced motion handled; story still occupies scroll | streamed per chapter; poster → canvas swap | partly (emblems on paths) |
| B. Scroll-scrubbed video | 9–30 MB for clean 1080p; 3–9 MB portrait | soft unless ≥ 10 Mbps all-intra; AI-painting detail is a worst case for codecs | iOS Safari seeks only to keyframes; GOP > 1 judders while scrubbing; all-intra is heavy on cellular | needs a pause/skip control and a poster; motion is the content | must preload most of the file before scrubbing is smooth | no: ranks, prices, names cannot be baked |
| C. Image sequence on canvas | 12–23 MB (AVIF) | sharp per frame | decode of 50–80 KB AVIF per scroll step drops frames on mid phones | as B | many requests, long tail | no |
| D. Video + canvas overlay (emblems drawn live over video) | as B plus ~150 KB | as B | as B, plus sync drift between video time and overlay | as B | as B | yes, but overlay must track a moving picture |
| E. Hybrid: short pre-rendered clip (non-scrubbed, 3–4 s, plays once) + live overlay | 1–2 MB | good at 6–8 Mbps for 3 s | plays inline muted; no seeking problems | needs pause; can be skipped; poster for reduced motion | one request | yes (overlay) |
| F. No story; interactive Rank Ladder in the hero (recommended) | ~150–250 KB 3D (medallions + env map), 0 for HTML fallback | sharp, real-time | same component on phones (Light), 2D fallback identical in layout | input-driven only; keyboard via form controls | small; nothing to stream on scroll | yes, it is the visitor's own climb |

#### Content matters
The earlier rejection on file size holds, and my measurement makes it stronger: painted AI art with fine noise, rain, mist and foliage is close to the worst case for video codecs. A purpose-made CG video with clean surfaces, a controlled palette and slow camera would compress far better (I would expect 3–5 Mbps to look clean at 1080p), but it still cannot show the visitor's own ranks or prices, and it still makes the reader scrub a film to learn what the site sells.

- Decision: **do not adopt scroll-driven video, image sequence or video+overlay for the storyline. Remove the scroll story (THREEJS-001) and use option F.** If the owner wants a cinematic beat anyway, option E (a 3–4 s pre-rendered clip that plays once in the hero, muted, with a pause control and a still poster) is the only video form I would accept; asset A-07 specifies it as optional.
- Priority: P1 (decision). Effort: none for the decision. Assets: A-07 optional. Backend: no.

---

## 3. Owner finding 3: the configurator rank stage ("Climb")

All bugs reproduced in the built-in browser (Chromium engine, hardware WebGL 2, Apple M4 Pro), production build, `localStorage["playora.scenes"]="on"`, route `http://threejs.localhost:5301/games/mobile-legends/boosting/custom`, Goal step, unless stated. The live stage had `data-live="true" data-ready="true"` and a mounted `<canvas>` in every repro.

**THREEJS-011: Long climbs drop the current rank off the stage (P0)**
- Viewport: 1440×900 (Full tier) and 768×1024 (Light tier). Reproduced on both.
- Steps: 1. Open the route. 2. Scroll the stage into view and wait for it to go live. 3. In "Starting rank / division" click **Warrior**. 4. In "Target rank / division" click **Mythical Immortal**. 5. Look at the stage.
- Expected: Warrior at the foot, Mythical Immortal at the top, the path between.
- Actual: only the Mythical Immortal emblem is visible at the top; the Warrior emblem is outside the frame. The form says Warrior III → Mythical Immortal; the picture says "you are at the top".
- Evidence: `climb-1440-12-live-warrior-missing.png`, `climb-768-02-light-warrior-to-immortal.jpg`, `climb-768-02b-current-rank-cropped-out-zoom.png`.
- Cause (code): `scene-ascent.ts` `shotFor()` clamps the frame to the picture ("never show past the picture … A stretch too tall … keeps its target end, the top, in view"). The stairway picture is 1:1 and the stage is wide (792×440 at 1440; ~700×260 at 768), so a full-height climb cannot fit and the current end is dropped.
- Decision: **redesign** (THREEJS-020). The ladder must always show both endpoints; layout, not a camera on a painting, guarantees it.
- Priority: P0 (the visual contradicts the order being built). Effort: replaced by THREEJS-020. Assets: none for the fix. Backend: no.

**THREEJS-012: Clicking the current-rank emblem sets the target to the current rank**
- Viewport: 1440×900, Full.
- Steps: 1. Current = **Epic** (division V). 2. Target = **Mythical Glory**. 3. On the stage, hover the lower emblem (Epic): cursor becomes "pick" and the target-side **Epic** card gets the hover style. 4. Click that emblem.
- Actual: the target becomes **Epic** (`target:Epic`, `current:Epic`); the stage reframes to a single Epic coin. The user meant to touch "where I am", and lost their target.
- Evidence: `climb-1440-04-epic-to-glory.jpg` (before), `climb-1440-05-click-current-emblem-sets-target-epic.jpg` (after). Hit test from a pointer sweep: the Epic emblem returns `pick` at (373–421, 353–401) in stage coordinates.
- Cause (code): `RankGoalPair` `pick(family)` clicks the *target* card of that family; the Epic target card is enabled because a higher Epic division is a valid target. The scene treats every emblem as a target picker.
- Decision: **fix** now (if the stage survives) and **redesign** (THREEJS-020): the current endpoint is never a target button; selecting it opens nothing or focuses the current-rank picker.
- Priority: P1. Effort: S (fix) / part of THREEJS-020. Backend: no.

**THREEJS-013: A target below the current rank stays selected; the stage hides it silently**
- Viewport: 1440×900, Full.
- Steps: 1. Current = Epic, target = Epic (or any target). 2. Change current to **Mythical Immortal**.
- Actual: the target card **Epic** stays checked with its jade border and check mark, while every other lower card shows "Pick a rank above your current one" and is disabled. No inline error. The stage shows only the current emblem at the summit; the invalid target is simply not drawn. The summary still says "Choose your goal…".
- Evidence: `climb-1440-06-current-immortal-target-epic-stage-hides-invalid.jpg`, `climb-1440-07-stale-epic-target-stays-checked.jpg`.
- Decision: **fix** (form) and **redesign** (stage). When the current rank moves above the target: clear the target, move focus nowhere, announce in the target picker's live region "Target cleared: it was below your new current rank." and show the target endpoint as an empty slot on the ladder.
- Priority: P1. Effort: S. Backend: no.

**THREEJS-014: The stage ignores divisions and stars; same-rank climbs show one coin**
- Viewport: 1440×900, Full.
- Steps: Current = Epic V; target = Epic (division I, via the target division stepper), or any target in the same family.
- Actual: the stage shows a single Epic coin close-up (`climb-1440-05-…`); Epic V → Epic I looks identical to "no climb". Likewise Epic V 0★ → Legend V and Epic I 4★ → Legend V render identically, though the work differs.
- Cause (code): `ascent-model.ts`/`scene-ascent.ts` only know rank families; divisions and stars never reach the scene.
- Decision: **redesign** (THREEJS-020 shows family, division and stars at both ends and divides each family segment by division).
- Priority: P1. Effort: in THREEJS-020. Backend: no (all values already in the form answers).

**THREEJS-015: The stage is out of sight while the target is chosen**
- Viewport: 1440×900 (and every viewport).
- Steps: Pick the current rank, then scroll to "Target rank / division".
- Actual: the 440 px stage sits above both pickers. When the target cards are in view (about 1,000 px below the stage top) the stage is off screen, so the only moment the stage could react to the user's choice is never seen. On a 900 px tall screen the stage and the target picker never fit together.
- Evidence: `climb-1440-03-target-picker-stage-offscreen.jpg`.
- Decision: **redesign** (THREEJS-020: the ladder lives in the sticky summary column on ≥ 1024 and sticks under the step header on smaller screens).
- Priority: P1. Effort: in THREEJS-020. Backend: no.

**THREEJS-016: Emblem size changes with the length of the climb and is illegible on phones**
- Viewports: 1440×900 Full, 390×844 Light.
- Steps: 1440: Epic → Mythical Glory, then Epic → Mythic. 390: Epic → Mythical Glory.
- Actual: at 1440 the same emblems are about 54 px for the long climb and about 80 px for the short one (the camera reframes, so emblems scale with the shot). At 390 they are about 20 px: the rank cannot be identified. No emblem carries a name, division or star count.
- Evidence: `climb-1440-04-epic-to-glory.jpg`, `climb-1440-08-epic-to-mythic-emblems-double-size.jpg`, `climb-390-02-light-epic-to-glory-emblems-20px.jpg`.
- Decision: **redesign**: fixed endpoint sizes per breakpoint (THREEJS-020), labels in HTML.
- Priority: P1. Effort: in THREEJS-020. Backend: no.

**THREEJS-017: Intermediate rank stops are tiny hit targets; intermediate ranks inside the stretch cannot be picked**
- Viewport: 1440×900, Full. Current Epic, target Mythical Glory.
- Steps: sweep a mouse pointer over the stage (I swept a 8 × 12 px grid over the central 30% of the stage width with `pointermove` and read the stage's `data-pointer` and the mirrored card hover).
- Actual: Legend and Mythic respond only at one sample point each (about 8 px tall); Mythical Honor never responded in the sweep; ranks below the current one are outside the frame. Dragging the target works only with a mouse (`event.pointerType === "mouse"`), not touch or pen.
- Decision: **redesign**: every stop is a ≥ 44 × 44 px HTML button over the 3D medallion (THREEJS-020).
- Priority: P1 (WCAG 2.5.8 target size). Effort: in THREEJS-020. Backend: no.

**THREEJS-018: Poster and live scene are two different pictures, so the stage visibly swaps**
- Viewports: 1440×900 (Goal and Details), 768×1024 (Goal).
- Steps: open the configurator (or move to Details) and watch the stage while it loads.
- Actual: first a flat CSS rank pair on the plain panel (two labelled emblems, a dashed line, "Warrior III" / "Mythical Immortal"), then after load the whole stage changes to the stormy stairway painting with unlabelled coins. Different layout, different emblem positions, labels disappear. On the phone the poster shows two grey shield placeholders labelled "Current" / "Target" before any choice.
- Evidence: `climb-1440-11-css-poster-warrior-to-immortal.jpg` → `climb-1440-12-live-warrior-missing.png`; `climb-1440-09-details-step-css-poster-before-swap.jpg` → `climb-1440-10-details-step-after-swap-to-painting.jpg`; `climb-768-01-css-poster-warrior-to-immortal.jpg` → `climb-768-02-light-warrior-to-immortal.jpg`; `climb-390-01-poster-placeholders.jpg`.
- Note: the delay was long in my hidden pane; the swap itself is a design defect at any speed.
- Decision: **redesign**: the 2D fallback and the 3D ladder share one layout; 3D only replaces flat medallion images with lit medallions in the same boxes (THREEJS-020, "Fallback").
- Priority: P1. Effort: in THREEJS-020. Backend: no.

**THREEJS-019: Details step: the stage pushes every field below the fold**
- Viewport: 1440×900. Steps: complete Goal (Epic → Mythic, stars, play mode, region, server, win-rate "No preference"), press Continue.
- Actual: stage 561–1001 px; first field ("Your timezone") at 1,073 px. A "Matched Region from your selections." notice floats above the stage. The step whose purpose is entering details opens on decoration.
- Evidence: `climb-1440-09-…`, `climb-1440-10-…`.
- Decision: **remove** the stage from the Details step. Show a one-line summary chip instead ("Epic V · 0★ → Mythic · 2★, Edit goal").
- Priority: P1. Effort: S. Backend: no.

**THREEJS-033: Every rank change starts a camera move of almost a second**
- Viewport: 1440×900, Full, window in front (pre-checks passed).
- Steps: measured draw frames on the configurator canvas after clicking a rank card (WebGL `drawElements` counted per frame).
- Actual: choosing current = Epic animated for **1,068 ms** (128 drawn frames); choosing target = Mythical Immortal after current = Warrior animated for **850 ms** (101 frames). The code names 420 ms as the reframe duration, but the duration grows with the camera's travel (`max(420, travel / 2.5 × 1000)`). Other picks in the same session drew only once or twice a second apart, consistent with throttled intervals, so I don't cite them.
- Problem: a picker change should answer in about 300 ms. A one-second camera move after each click competes with the estimate updating in the summary, and the emblems change size during it (THREEJS-016).
- Decision: **redesign** (THREEJS-020: medallion travel 280 ms, no camera moves).
- Priority: P1 (with THREEJS-020). Backend: no.

**THREEJS-021: Empty state is 440 px of painting with nothing on it**
- Viewport: 1440×900. State: no rank chosen.
- Evidence: `climb-1440-01-empty-no-ranks.jpg`.
- Decision: **redesign**: empty ladder shows all ten rank stations at idle size with the prompt "Pick your current rank" on the current slot (THREEJS-020).
- Priority: P2. Backend: no.

### THREEJS-020: Specification: the Rank Ladder (replaces the Climb stage, the CSS RankStage and the package rank pair)

- Decision: **replace** the painted stairway stage (`scene-ascent.ts` + `backdrop-climb` dioramas) and the CSS `RankStage` with one component, the **Rank Ladder**, used on the home hero, the configurator Goal step, the package page and the order record.
- Purpose: show the visitor's own climb, both ends always visible, with family, division and stars, and let them change the target directly.

**Layout**
- ≥ 1024 (configurator): lives in the sticky right column above the estimate, width 360 px, height 300 px. Home hero variant: right half of the hero, width min(560 px, 44vw), height 420 px.
- 768–1023: full width of the form column, height 220 px, `position: sticky; top: <header height + 8 px>` while the Goal step's rank pickers are on screen (released when the step's last rank field scrolls out).
- < 768: a compact sticky bar under the step header, height 112 px: current medallion (64 px) left, target medallion (72 px) right, a 10-segment track between them; tapping the bar scrolls to the target picker.
- The ladder is a horizontal track on all sizes ≥ 768: ten stations evenly spaced, Warrior left to Mythical Immortal right. (Horizontal, not a staircase painting: it reads left-to-right like the form, fits every aspect, and never needs camera framing.)

**Sizes** (CSS px)
- Idle station medallion 40 (≥ 1024 hero), 32 (configurator ≥ 1024), 28 (768); hit area 44 × 44 regardless.
- Current endpoint 72; target endpoint 88 (hero: 96 / 112). Fixed per breakpoint; never scaled by climb length.
- Track 4 px tall, radius 2. Each family segment is subdivided by thin 1 px ticks per division (5 for Warrior–Epic families, per the catalog's division list; none for families without divisions).

**Labels (HTML, not in the canvas)**
- Under each endpoint: rank name (16/20, weight 600, `--text`), then "Division V · 2★" (14/18, `--text-muted`). Stars as "2★" text, not star glyph art.
- Above the track on ≥ 768: "From" / "To" small labels (12/16, `--text-subtle`).
- The canvas is `aria-hidden`; the endpoints and stations are real `<button>`s positioned over it.

**Colour**
- Ground: transparent over the panel `#0C1A15`. Track base `#2A4237`; climbed stretch `#5BE3A0` (jade = selection); division ticks `#06110D` at 60%.
- Medallion materials: as the asset (A-01); never champagne (money only).

**3D scene (Full and Light)**
- One shared `WebGLRenderer` (keep the existing host), alpha true, DPR cap 2 (Full) / 1.5 (Light), render on demand only.
- Camera: `PerspectiveCamera` fov 20, positioned so the track spans 90% of the stage width; looks straight on, 6° from above. Recompute on resize from the stage's CSS box (no picture to fit).
- Medallions: 10 glTF meshes (A-01) or, if the 3D asset is declined, one shared disc geometry (radius 1, depth 0.16, 48 segments, bevelled rim) with the rank art as an emissive-free `MeshStandardMaterial` map on the face and a brushed-metal rim (`metalness 0.9, roughness 0.35`).
- Lighting: `RoomEnvironment` through `PMREMGenerator` (no HDR download), intensity 0.8; one key `DirectionalLight` from upper-left (`#EEF3EC`, 1.2); no shadows. Tone mapping Neutral, exposure 1.
- No background painting, no fog, no particles, no postprocessing.

**States**
- Empty: ten idle stations, no endpoints; current slot shows a dashed 72 px ring with "Pick your current rank".
- Current only: current endpoint raised; stations below it at 40% opacity; target slot dashed ring "Pick a target".
- Valid climb: both endpoints; stretch filled jade; intermediate stations sit on the jade stretch at idle size, fully opaque.
- Same family (division/star climb): both endpoints in the same family slot, drawn side by side (current offset −28 px, target +28 px) with the division ticks between them filled.
- Invalid (target below current): target slot shows the cleared state (THREEJS-013), with the message in a polite live region.
- Hover (fine pointer) on a station above current: medallion lifts 4 px and turns 12° towards the pointer; the matching target card gets its hover style.
- Focus: stations are buttons with a 2 px `--focus` ring offset 2 px; keyboard Left/Right moves the target between valid stations (roving tabindex), Enter/Space confirms, Escape returns focus to the target picker.
- Paused / unavailable service: ladder visible, stations not interactive (`aria-disabled`), 60% opacity.

**Interaction rules**
- Clicking or tapping a station above the current rank sets the **target** (through the existing target card's handler, as today). Clicking the current endpoint never changes the target; it scrolls to and focuses the current-rank picker.
- Dragging the target endpoint along the track (mouse, pen and touch; `touch-action: none` only on the endpoint handle, `pan-y` elsewhere) snaps to stations; releasing commits.
- Wheel over the ladder scrolls the page (never captured).

**Motion**
- Target change: the target medallion travels along the track to its new station, 280 ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`; the jade fill grows or shrinks over the same 280 ms; the arriving medallion does one Y-axis turn of 180° then settles (360 ms, same easing, starting at 120 ms).
- Current change: same rules, current medallion.
- Nothing moves while the estimate is updating or near the price; no ambient motion, no idle bob, no camera moves.
- Reduced motion (`prefers-reduced-motion` or "Animated scenes: Off"): positions and fill change instantly; no turn.

**Fallback (Static tier, no WebGL, before the 3D chunk loads)**
- The same component in HTML/CSS: identical positions and sizes, medallions as `<img>` of the 2D rank art at the same boxes, track as divs. When the 3D chunk is ready, the `<img>` medallions are replaced in place by the canvas render; nothing moves, labels stay. This removes THREEJS-018.

**Responsive** as in Layout. **Accessibility**: labels in HTML; stations are buttons named "Set target to Legend"; disabled stations named "Legend, below your current rank" with `aria-disabled="true"`; the radio cards stay the source of truth.

- Priority: P1. Effort: L (component + 3D + fallback + four integrations). Dependencies: A-01 (or the disc fallback), catalog rank/division data (already present).
- Assets: A-01 (rank medallions), or none if the disc fallback with the existing 2D rank art is accepted.
- Backend/API: no.

---

## 4. Other live-scene surfaces

**THREEJS-022: Shop item "Diamonds" scene: low-poly opaque gems that read as plastic**
- App: storefront. Route: `/games/mobile-legends/shop/<diamond product without art>`, e.g. `00000000-0000-4000-8000-000000000101` (275 Diamonds). States: Static poster (seen, 1440), live (not mounted in my hidden pane; code).
- Evidence: `poster-shop-item-1440-275-diamonds.jpg`, `poster-file-item-crystals-7.jpg`; `app/scenes/scene-item.ts`.
- Problem: faceted gems with flat matte shading, no refraction, no specular highlights, mint-grey colour, gems intersecting each other and floating over a dark box. It looks unfinished next to real product art, and the "inspect" interaction (drag/keys) adds nothing a buyer needs.
- Decision: **replace** the live item scene with one pre-rendered image per tier (A-03). Remove `scene-item` and its inspect controls.
- Reason: a convincing gem needs transmission, dispersion and an environment map (`MeshPhysicalMaterial`), which costs GPU time for a decorative image; offline rendering gives a better result once.
- Specification: product image box 16:10, `object-fit: contain` on the panel colour; tiers 1/3/5/7 as today; same box for products with their own art; no motion.
- Priority: P2. Effort: S (code removal) + asset. Assets: A-03. Backend: no.

**THREEJS-023: Order "request" moment: the Static poster is an empty box while the live scene shows a picture**
- App: storefront. Route: `/orders/:id` (request state). State: Static poster (file seen), live (code).
- Evidence: `poster-file-moment-request-wide-EMPTY.jpg` (an empty dark rounded rectangle), `order-1440-request-moment-blank-280px.jpg` (Maya, order `7d8c169a-0de7-4000-8000-000000000001`, state `submitted`, 1440×900: a 1114 × 280 px blank region between "No payment is due for this request." and "Our team confirms the final price."), `app/scenes/scene-moment.ts` (request = the Handoff picture at dusk with a low gate light).
- Problem: reduced-motion and Animated-off visitors, and anyone whose tab was in the background when the page loaded, get a blank 280 px hole in the middle of their order record. Other moments (payment, completed) are gated on a recent server event, so with fixture data only the request moment was reachable; that gating is an environment limit, not a defect.
- Decision: **replace** all order moments with the Rank Ladder "order state" variant (THREEJS-024).
- Priority: P1. Effort: in THREEJS-024. Backend: no.

**THREEJS-024: Order moments: replace dioramas and 537 baked poster files with the ladder**
- App: storefront. Route: `/orders/:id/:section?`. States: request, payment, completed (code + poster files).
- Evidence: `build/storefront/client/artwork/scenes/posters/`: 537 files, 29 MB on disk, mostly `moment-{payment,completed}-{mlbb,neutral}-{token-<rank>,path,frame,empty}-{wide,narrow}-{480,768,1200}.{avif,webp,jpg}`; `poster-file-moment-payment-mythic-wide.jpg`, `poster-file-moment-completed-glory-wide.jpg`.
- Problem: a combinatorial poster set (rank × state × crop × width × format) to show a coin on a snowy bridge. Unrelated scenery again; heavy to maintain; any new rank or state multiplies files.
- Decision: **replace** with the Rank Ladder "order" variant for boost orders: endpoints = ordered climb; state shown by the fill (request: track outline only; paid: fill dashed; completed: fill solid with a check on the target medallion). Shop/account orders: no scene; a plain status header.
- Motion: on a server-confirmed state change only, the fill animates 600 ms `cubic-bezier(0.2,0.8,0.2,1)`; skippable by doing nothing (it is short); reduced motion: instant. Never near the money summary (the ladder sits in the order header, the totals below are static).
- Priority: P2. Effort: M. Assets: A-01. Backend: no (order state already server-confirmed via `moment-state.ts`).

**THREEJS-034: The "plays once" flag is written on page load, before the moment is ever on screen**
- App: storefront. Instance: `threejs.localhost:5304` (fixture API 8101, environment.md §11), signed in as Maya. Viewport 1440×900, Full; pre-checks passed (rAF 125/s, timeline advancing).
- Routes: payment moment `/orders/a211eed5-0de7-4000-8000-000000000005/payment` (stage top at 1,316 px); completed moment `/orders/f188c5f3-0de7-4000-8000-000000000007/progress` (stage top at 1,610 px). Both below the 900 px fold.
- Steps: 1. Remove the `playora.moment.*` localStorage keys. 2. Load the payment URL and do not scroll. 3. Poll `localStorage` every 500 ms.
- Actual: the `playora.moment.<hash>` key appears within 500 ms of load, while `scrollY` is 0, the stage has no canvas and is 400 px below the fold. A customer who reads the top of the order and leaves never sees the moment, and it will not play on their next visit. When scrolled into view during the same visit it does play: "Skip animation" shows for about 1.5 s (payment) and about 0.9 s (completed), then the final frame holds.
- Evidence: polling log in this session (key count 0 → 1 at 500 ms, `scrollY` 0, `canvas=false`); `moment-5304-1440-payment-page-top-moment-below-fold.jpg`, `moment-5304-1440-payment-final-frame-under-receipt.jpg`, `moment-5304-1440-completed-final-frame.jpg`.
- Decision: **fix** if moments stay; superseded by THREEJS-024 otherwise. Rule: mark a moment as played only after its stage has been at least 50% visible for its full duration, or after Skip.
- Priority: P1. Effort: S. Backend: no.

Further observations on the live moments (5304), feeding THREEJS-024:
- **Placement.** The payment moment is the last block of the Payment section, directly under "Paid USD 48.00 from your wallet" and the receipt; the completed moment sits between "Shared chat and proof" and "Your purchase review". Neither is near the order header or state where it would confirm something; both are below the fold.
- **Same picture for different news.** The payment and completed final frames are the same snowy bridge with the rank coin at the gate; the difference (trail lit or not) is not readable at a glance.
- **Motion near money.** The payment moment animates directly under the paid amount, which the scene code itself says it should avoid.
- **Order timeline wording (5304):** the progress steps read "Ordered, Paid, In progress, Done". No state names used as actions; nothing to report from the 3D side.

**THREEJS-025: Package page stage: frames once, then is a still painting**
- App: storefront. Route: `/games/mobile-legends/packages/epic_to_legend` (and others). State: Static (seen 1440), live (code: `mode: fixed`, "frames once, then still").
- Evidence: `static-package-1440-epic-to-legend.jpg`.
- Observation: the Static version (two labelled emblems with "Starting rank / Target rank", stars) is clearer than the live diorama would be.
- Decision: **replace** with the Rank Ladder, read-only, package endpoints, stations not interactive.
- Priority: P2. Effort: S after THREEJS-020. Backend: no.

**THREEJS-026: Boosting list "Climb preview" aside**
- Route: `/games/mobile-legends/boosting`, 1440. Evidence: `boosting-list-1440-rank-pairs.jpg`.
- Observation: the 2D rank pairs on the package cards are the clearest rank visual in the product. The sticky aside repeats a generic Warrior III → Mythical Immortal preview that follows hover.
- Decision: **keep** the card rank pairs (they become the ladder's 2D medallion style); **replace** the aside with a compact read-only ladder that follows hover/focus of a card.
- Priority: P2. Backend: no.

**THREEJS-027: Game hub portal (hover-driven picture swap)**
- Route: `/games/mobile-legends`. State: Static seen (`static-hub-1440-00.jpg`); live **not observed** (pane hidden).
- Decision (provisional, from code and Static): **remove** the hub portal scene; the hub hero becomes the game's title, one line, and the Rank Ladder entry ("Plan a climb") for games with boosting. Service cards keep their images (art direction per section 8).
- To confirm when the pane is visible: hover latency, swap timing, whether the portal stays responsive when moving quickly across four cards.
- Priority: P2. Backend: no.

---

## 5. Cross-cutting 3D engineering

**THREEJS-028: Scenes do not mount while the page is in the background; posters must equal the first frame**
- Observation: with the pane hidden the home hero and story never mounted; the configurator did. This is correct behaviour for a background page (no wasted GPU), but it means any visitor who opens the site in a background tab sees the posters first, then a swap. With THREEJS-020's shared layout there is no visible swap.
- Decision: **keep** the deferred mount; **fix** by design (fallback = same layout).
- Priority: P2. Backend: no.

**THREEJS-029: Remove dead and unreachable scene features**
- Evidence: `routes.md` §4.1 notes "Pause scene" shows only when a scene reports ambient, and none does (confirmed in code: only `types.ts` and `host.ts` mention ambient; no scene module sets it). Depth-map pipeline, story effects (`world/effects.ts`, 579 lines), `world/climb.ts`, `world/valley.ts`, `world/rig.ts` exist for the scroll story.
- Decision: **remove** with THREEJS-001: scene-story, scene-portal, scene-item, scene-moment, world/diorama, world/effects, world/painted-route, depth layers, the story posters and the `layersFor`/AVIF layer assets. Keep: host (renderer ownership, lifecycle, tier gate), stage (lazy mount), preference control (Auto/On/Off), budgets and the admin/booster boundary check.
- Priority: P2. Effort: M. Backend: no.

**THREEJS-030: Home page specification (replacement for the story)**
- Order, top to bottom:
  1. Hero (one screen max, natural height ≥ 1024: `min-block-size: min(100svh, 860px)`): left column headline (existing copy is fine: "Boosting, accounts and top-ups for Mobile Legends"), one sentence, the four service links as a 2×2 list (as today), "Sell your account". Right column: Rank Ladder (hero variant) preset Epic V → Legend V, with "Build this climb" button under it that opens the configurator with the climb prefilled (the existing `climbPreview` hand-off). Phones: headline first, then the compact ladder (height 160 px), then services.
  2. Services: four rows (not a story): title, one sentence, one real product image each (A-05), link. Static.
  3. How buying works: the existing four-step list. Static.
  4. Featured offers, sell your account, reviews, FAQ: unchanged structure.
- Motion on the page: only the ladder's input-driven motion and ordinary hover/focus transitions (120–160 ms). No scroll-linked effects.
- Priority: P1. Effort: M. Dependencies: THREEJS-020. Assets: A-01, A-05. Backend: no.

---

## 6. Admin and booster apps

**THREEJS-031: No 3D in staff apps: keep it that way**
- Evidence: build log `env/build.log`: "admin bundle: no scene code", "booster bundle: no scene code"; `scripts/check-scene-budget.mjs --boundary`.
- Checked live: admin `/admin/login` and `/admin` (owner) and booster `/booster` (kairo) at 1440: zero `<canvas>`, no three/scene/host/stage chunks among loaded resources, no running Web Animations on the login page.
- One art note: the admin sign-in shows a carved-gate painting (`admin-login-1440-gate-art.jpg`), a fifth image family (THREEJS-002). Staff sign-in needs no illustration; replace with the plain panel.
- Decision: **keep** no-3D. Staff screens get no canvas, no decorative motion. The Rank Ladder's 2D fallback may be reused read-only in admin order views (no three.js import in those bundles).
- Priority: —. Backend: no.

---

## 7. Accessibility notes on the current 3D

- Canvas is `aria-hidden="true"` and `tabIndex=-1` on the configurator (checked): correct, since the radio cards carry the values. But the stage offers pointer-only affordances (click a coin, drag the target) with no keyboard equivalent on the stage itself; acceptable only because the cards exist. THREEJS-020 adds real buttons.
- Reduced motion: `gate.ts` sends reduced-motion visitors to Static unless they pick "On", which gives a minimal mode. Keep this rule for the ladder (instant changes).
- Target sizes on the stage fail WCAG 2.5.8 (THREEJS-017).

## 8. Visual identity verdict

**Verdict: evolve.** Keep the dark green-black ground, the jade action colour and the champagne-for-money rule; they work and are distinctive among game-service sites. Replace the decorative imagery and the 3D's role.

- **Palette** (existing tokens kept):
  - Ground `#06110D`, panel `#0C1A15`, raised `#12241D`, line `#2A4237`, text `#EEF3EC`, muted `#A9BDB1`.
  - Jade `#5BE3A0`: actions, selection, the climbed stretch. Nothing decorative.
  - Champagne `#E8C98A`: money values only.
  - Danger `--red-300` as today.
- **Type**: keep the existing grotesk (Playora Sans) and Geist Mono for codes and IDs. Rank labels and numbers in the ladder use tabular figures.
- **Imagery**: real product subjects only: rank medallions (3D or 2D), the actual diamond/pass items (pre-rendered, A-03), account screenshots supplied by sellers, news cover images. No fantasy landscapes, no angels, no characters that are not the product.
- **Motion language**: motion answers input or a confirmed state; 120–160 ms for hover/focus, 280–360 ms for value changes, `cubic-bezier(0.2, 0.8, 0.2, 1)`; no scroll-linked motion, no ambient loops, no camera flights.
- **3D role**: one signature object, the rank medallion, lit and turned in the Rank Ladder (home hero, configurator, package, boost order). Everything else is HTML.

## 9. Pending live observations (pane hidden)

Done in the motion pass: story frame timing at slow and fast scripted scroll against a control (§1 "Motion pass"); configurator reframe timing (THREEJS-033); story and hero settled stills (§1 "Live observation").
Still not observed (the page throttled intermittently even in front, and the pass was time-boxed to about 20 minutes):
- Story with real wheel input and chapter-nav jumps; effects in motion (embers, snow, lightning); poster → canvas hand-over timing.
- Home hero at 768 (Light); hero hover-swap timing at 1440.
- Hub portal hover swaps at 1440 and 768.
- Configurator drag feel.
- Order moments (request, payment, completed) for Maya's orders.
- Shop item live inspection.
- Admin and booster: a pass to confirm no canvas and note transitions (not started).

## 10. Coverage

See `summary.md` §Coverage for the route × state × viewport table.
