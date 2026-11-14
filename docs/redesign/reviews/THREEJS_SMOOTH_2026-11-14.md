# Story smoothness, Retina pictures and scroll video (14 November 2026)

The owner said: "make it smoother, the storyline has lags and dont have good quality, and also check if we can or it is good to have scroll based video play? and use that for the storyline scroll". Local preview only (`?3d=preview`); uncommitted and undeployed. Skills used: `threejs-performance` (profiling worksheet: frame-time distribution, upload stalls, memory trend) and `threejs-animation` (scroll mapped to a defined timeline, reverse and jump handling, reduced motion).

## Diagnosis

Measured on this Mac (Apple M4 Pro, headless Chromium with the real GPU, 1440 × 900; desktop reference, no physical device of the owner's).

- **Frame time was not the problem.** Scrolling the story like a trackpad at DPR 1: p50/p90/p99 rAF 16.7/16.7/16.8 ms, no long tasks, host CPU p90 0.4 ms, GPU p90 0.27 ms, worst single frame 20.5 ms (a layer upload).
- **The flight design was.** Each flight ran over 10% of a screen (about 90 px), so one wheel notch fired a whole flight in about 0.2 s after a full screen of stillness. The dioramas stood 16 units apart and the picture being left faded over its first 1.2 units, so most of each flight crossed an empty dark stage towards a small picture in the distance. Frame-to-frame change across a captured flight showed one 60–90 jump at every flight start (`scratchpad/video/pops.jpg`).
- **The pictures were soft on Retina.** At rest a chapter's 1600 × 900 layers give about 0.97 texels per CSS pixel; at DPR 2 that is about 0.5 per device pixel, and the renderer drew at DPR 1.5 at most, which the browser then upscaled. Quality-24 AVIF artefacts were magnified with it (`scratchpad/sharpness-1600-vs-2560.jpg`).
- **Narrow windows and tablets (768–1023 px) got 770 px posters** for a 792 px-wide picture at DPR 2 (the 1200 w files existed but were not offered); the Climb still was 640 px for 518 CSS px.
- **The owner's built-in browser pane** is 856 px wide, below the 1024 px live-story floor, so it shows the stacked still layout by design; when it was emulated at 1440 px it was scaled down, which also softens it.

## Changes

- **Timeline** (`app/home/story.tsx`, `app/scenes/types.ts`): the probe reports `leg` and `travel`; the flight into a chapter follows its heading from 85% up to 45% of the screen (about 40% of a screen per flight). The heading is read, and the picture rests, from 45% upward. The Handoff settle and its stillness near payment are unchanged.
- **Transition** (`app/scenes/scene-story.ts`): dioramas 4.5 units apart (more than the 2.4 deepest recess, so two never interleave). Presence follows the camera's own progress along the leg: the arriving picture fades in over 10–55%, the leaving one dissolves over 30–75%, and each layer still fades before the camera reaches it. Rank emblems come in with their picture near rest. Reduced motion still cuts.
- **Uploads:** a stop's layers are uploaded with `renderer.initTexture`, one per idle slot, as soon as they load, so a flight frame never pays for an upload.
- **Retina desktops** (DPR ≥ 1.5, Full tier): the story and the hero and game-hub service previews use 2560 w layer cuts (Climb 2048²), loaded without mipmaps (never drawn far below 1:1); the renderer draws at DPR up to 2, without multisampling at DPR ≥ 2. Owner decision: "Raise it for Retina (Recommended)", for Retina desktops only.
- **Memory:** a suspended hero releases its main picture and reloads it before it is drawn again (`resume`, poster shown meanwhile; `app/scenes/host.ts`, `scene-portal.ts`). On Retina the hero holds one service preview at a time and loads the next only after the previous has faded out.
- **Below 1024 px:** chapter posters offer 1200 w on 768–1023 px screens, phones keep ≤ 768 w (`ScenePoster` `phoneMax`); the Climb still offers 1280 w above 767 px.
- **Checks:** `check-scene-budget.mjs` now also caps every layer file at 60 KB; `measure-scenes.mjs` has a `retina` profile (1440 × 900, DPR 2).

Retina cuts were made with the existing pipeline from the ×2 masters, using each shipped cut's exact thresholds and its depth map scaled up, AVIF quality 24 (`layers/*-2560-*.avif`, `climb-2048-*.avif`, 548,398 B for all 18 files).

## Measurements after the change

Production `VITE_3D_PREVIEW=1` build on `server.mjs` (5211), `?3d=preview`, same machine. Desktop reference only; phone is emulation.

| | Scene bytes, cold full scroll | Target |
| --- | --- | --- |
| Home, desktop DPR 1 | 610,597 | ≤ 635 K (unchanged) |
| Home, Retina DPR 2 | 870,951 | about 870 K (owner decision, Retina only) |
| Hub, DPR 1 / Retina | 226,456 / 237,491 | ≤ 300 K |
| Configurator (all) | 214,402 | ≤ 220 K |
| Home, phone emulation | 224,220 (scene files) | phones unchanged |

- **Frames:** home story at DPR 2, reading pace (one flight, then a 1.5 s pause): rAF p50/p90/p99 16.7/16.7/16.8 ms over 30 s, one 33 ms frame (the first chapter's upload as the story begins), no long tasks. Fast trackpad-speed scroll (whole story in 5 s): p99 33 ms with three 33–50 ms frames, each just after a picture's layers arrived. Measure-scenes frame p95: CPU 1.2 ms, GPU 1.1 ms (Retina), rAF 16.7 ms.
- **Decoded GPU memory** (held layer textures; Retina cuts without mips): Retina peak 94.6 MB including fast hero hovers (it was 132 MB before the hero released its main picture and 126 MB on hover crossfades before previews were sequenced); DPR 1 peak 83.8 MB (≤ 96 MB).
- **Flight continuity:** frame-to-frame change over each flight is now spread over about seven 50 px steps (largest step 36–42) with no single jump; no empty-stage frame (`scratchpad/strip/prod2-sheet.jpg`).
- **Checks:** typecheck (three apps), ESLint, Stylelint, Prettier, 361 Vitest files / 2,494 tests, 26 server tests, scene budgets and admin/booster boundary ("no scene code"), lifecycle PASS, no motion near money PASS at DPR 1 and DPR 2.

## Scroll-scrubbed video: evaluated, not adopted

Measured by encoding the story's own flight (300 frames of the live stage, 10 s at 30 fps) with WebCodecs in Chromium on this Mac, and the image-sequence alternative. Scratch evidence: `scratchpad/video/result-dpr1.json`, `result-dpr2.json` and crops.

| Option | DPR 1 (644 × 680) | DPR 2 (1288 × 1360) |
| --- | --- | --- |
| All-intra (smooth arbitrary seeking), clean quality | 13–18 MB | 27–39 MB |
| All-intra, bitrate-starved | ≥ 3.1 MB (≈ 29 dB) | ≥ 7.7 MB |
| GOP 30, clean quality | 1.6–2.5 MB | 3.2–5.0 MB |
| GOP 30, at the 635 K budget | 0.59–0.67 MB, visibly soft (≈ 30 dB) | ≥ 1.0 MB |
| WebP image sequence | 14.2 MB (≈ 4 MB without duplicate frames) | 29.2 MB (≈ 7 MB) |

- GOP-30 seeks decode about 16 frames each: p95 9–13 ms at DPR 1 and 26–36 ms at DPR 2, against a 16.7 ms frame. Real `<video>.currentTime` scrubbing adds container and seek scheduling; Firefox has historically snapped to keyframes and older Safari lacks VP9/AV1.
- Nothing measured fits the phone budget; at the desktop budget only visibly soft streams fit, and they add to the 3D bytes rather than replacing them unless the live story is removed.
- A video is fixed at one resolution and aspect, cannot carry the customer's selected ranks (they come from real data), cannot respond to hover or the Climb's rank picker, and would need its own reduced-motion and Pause handling.
- **Conclusion:** the live scene gives sharper pictures at a fraction of the bytes and keeps interactive, data-driven ranks. A pre-rendered video would only make sense for a short, non-interactive cinematic with a separately approved budget. That would be an owner decision; nothing was built.

## Review

Independent rendered motion and design review (one reviewer, production preview at 1440 × 900 DPR 2 and DPR 1 and at 1024 × 768; scratch evidence `scratchpad/review-motion/`).

**Round 1: FAIL** (one Blocker, two Majors).
- **B1 (Blocker).** After a jump into the story (progress link or reload), scrolling back up left the stage empty seven times, for 0.5–1 s each. The camera flew towards a picture that had not loaded yet, and that picture was drawn at zero presence. *Fixed:* a leg flies only between two loaded pictures. While one is still loading, the camera holds on the loaded one, which stays fully drawn.
- **M1 (Major).** With dioramas 4.5 units apart, the arriving picture's jade rim crossed the stage as stray bars, and dark letterbox bands showed behind the dissolve. *Fixed:* the diorama rim is hidden in the story (the stage is the aperture), and pictures in flight are zoomed (the arriving one never below 93% of its rest size).
- **M2 (Major).** The stage showed an empty box with a broken-image glyph for about 1.3 s at entry, flashed the Boost still, and showed the empty box again on the way back to the hero. *Fixed:* on Full the stage's poster is the hero's own still, which is the story's first picture and the already-downloaded file. The chapter keyframes are not shown on Full, and the 1.2 s fallback reveal was removed.
- **Minors fixed.** Travel is now linear (the dissolve spreads over the flight). The arrival burst fires at t ≥ 0.9. The Handoff settle runs from 1.4 to 1.1 screens (the Climb holds longer). The probe comment is corrected.

**Round 2: FAIL** (B1, M2 and the rim bars fixed; empty frames 0 of 850, 816, 1113, 703 and 518 across the reproductions).
- **M1 remaining (Major).** Flights into and out of the Climb showed hard vertical strips of the other picture, cut-out layer seams and a stray rounded corner. *Cause:* in flight the pictures kept their rest layer layout while the camera moved off the rest eye, and the ±0.6 off-axis placement exposed the other picture. The old 16-unit design hid this by fading the leaving picture within 1.2 units. *Fixed:* every picture on screen during a leg has its layers laid out for the camera's own eye, its rest centre kept on the camera's axis, and is zoomed there (arriving ≥ 0.93, leaving ≤ 1.4×). At rest this is exactly the rest view. The same fix removed seams on the arrival picture early in its first flight.
- **New Minor.** The still-to-live hand-over shrank the angel by 20–25%. The still is the hero's entrance-start render, framed tighter than any rest view. The arrival now rests at overscan 0.7, a change of about 10% at 1440; an exact match would leave the arrival at about 0.5 texels per device pixel on Retina.

**Round 3: PASS** (no Blocker or Major).
- Every round-2 Climb reproduction is clean at 1440 DPR 2, DPR 1 and 1024.
- Empty-stage counts: 0 of 848 frames for the jump back up, 0 of 1126 for the forward read.
- Other flights are clean crossfades. Emblems are placed correctly, there is no pop at the end of a flight, and all seven pictures are correctly framed at rest.
- The stage holds completely still with the payment text on screen.

Minors left open:
- The still-to-live swap at entry still shrinks the angel by 10–15%, with about 60 ms of double exposure.
- At 1024 the arrival crop shows only one wing.
- The last few percent of camera travel, and the emblems growing in, run until about heading 41% (just past the 45% reading line).
- The Shop burst plays at heading 48–45%.
- The 856 px chapter poster is slightly soft; 1200 w is the largest available.
- **Design trade-off for the owner:** to remove the seams, flights are now a clean zoom and crossfade with no visible depth parallax or sideways drift while travelling. This is less "dimensional" than "Through the Portal" implies. **Owner decision (14 November 2026): "Keep it as is".** The flat zoom-and-crossfade stays; do not reintroduce in-flight parallax without a new owner decision.

Final re-checks on the round-3 build:
- typecheck (three apps), ESLint, Stylelint, Prettier, 361 Vitest files / 2,494 tests;
- scene budgets with the admin/booster boundary;
- lifecycle PASS, and no motion near money PASS at DPR 1 and DPR 2;
- GPU peak 94.6 MB on Retina (hero hover peak 82.0 MB);
- reading-pace rAF p50/p99 16.7/16.8 ms with two slow frames (33 and 50 ms) at the story's start-up, while the arrival still covers the stage.

## Open

- Physical-device, WebKit and Firefox checks were not run.
- Release of the 3D experience, copy review and the hero poster in normal builds remain owner decisions (unchanged).
