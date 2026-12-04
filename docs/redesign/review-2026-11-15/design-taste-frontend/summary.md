# design-taste-frontend review: summary

**Limits first.**
- **Motion was measured in headless GPU Chromium (checks passed),** per environment §10. Every run recorded the four §6 checks and the M4 Pro Metal renderer. The built-in pane never rendered live (frozen animation clock), so natural trackpad scrolling and the hub hover still wait for the pane turn.
- Storefront 5301 and admin 5302 were down for the first 15 minutes.
- The deep pass was at 1440. 768 was sampled in the refinement pass (states, sell flow, lists); 1024 and 390 were sampled.
- Details and the full coverage table are in `findings.md` §0 and §6.

## Counts

| Priority | Count |
|---|---|
| P0 | 0 |
| P1 | 19 (12 TASTE + 7 CLIMB) |
| P2 | 37 |
| Keep | 2 |
| Withdrawn | 2 (TASTE-004, TASTE-037) |

The refinement pass added:
- TASTE-038: the loading state flashes a signed-out header and the title jumps.
- TASTE-039: a failed filter request is shown as the page's main action.
- TASTE-040: empty and error lists keep their search and filter controls.
- TASTE-041: three different list-row patterns.
- TASTE-042: "Earlier messages" is a primary button.
- TASTE-043: sell-dialog labels and errors.
- TASTE-044 (P1): records repeat one fact four times, and the section tabs sit below the fold.
- TASTE-045: the admin editor lock still offers Edit buttons.
- TASTE-046: the reports filter form.

The headless GPU motion pass resolved the four earlier PLAUSIBLE items:
- **CLIMB-8, confirmed:** the stage is released off screen and flashes the CSS poster on return.
- **CLIMB-10, confirmed and raised to P1:** the live estimate never runs on the Goal step (zero requests in 3 s); the price appears only after Continue.
- **TASTE-004 and TASTE-037: withdrawn** (frozen-pane artefacts).

It also added:
- **TASTE-047 (P1):** each hero service hover hard-swaps the picture within about 100 ms, with 130–183 ms frame hitches, and the Shop preview crops its subject. Remove the hover swap.
- **TASTE-048:** fast wheel scrolling through the story gives 62–73 ms long tasks. Slow scrolling holds 60 Hz cleanly.
- **TASTE-049:** in-flight magnification breaks the leaving picture up.
- **TASTE-050:** the phone Light stage draws at 1.25 device pixels per CSS pixel on a 3× screen.
- **CLIMB-13:** the first rank pick hitches for 133 ms.
- **TASTE-047 extended to the game hub:** a hard swap with hitches of 67–83 ms.
- **TASTE-051:** the order confirmation moments (5304) mount 1,000–1,600 px below the first screen and replay the home story's bridge painting. Replace them with a top-of-record confirmation band.

The pane turn itself gave invalid motion evidence (rAF at 3 fps), so natural trackpad scrolling is still unjudged.

## Identity verdict: EVOLVE ("Ranked")

- **Keep:** the green-black ground, jade for actions, champagne for money, Playora Sans and the dense admin tables.
- **Replace:**
  - The generic AI fantasy paintings everywhere: an angel, castles, a chest, a world map, and the same castle on all three sign-in pages.
  - The picture-in-a-card layouts.
- **Lead with the product instead:** the rank climb, prices and the live order. Use one owner-owned full-bleed key art, in the hero only.
- **Palette and other details:** tokens, type, motion and the 3D role are in `findings.md` §1. The palette swaps the violet "PLAYORA's move" pill colour for sky `#7FB8E6`.

## Top ten decisions

1. **TASTE-002 (replace):** replace the 7-painting WebGL story with a pinned three-chapter DOM product story: Pick (rank ladder and real price) → Track (order UI) → Done (proof and review).
2. **TASTE-030 (replace):** replace the configurator "Climb" painting stage with a DOM/SVG **Rank ladder**: ten emblems on a track, a lit jade stretch, two keyboard sliders, visible while choosing. On phones it becomes a sticky strip.
3. **CLIMB-1/2/3 (fix):** an invalid target stays checked ("From Mythical Glory to Mythic"), the stage drops it silently, and a zero-length climb (MG 50 → MG 50) is accepted. Cause: `below = !checked && isBelow(item)` in `rank-goal-fields.tsx`.
4. **TASTE-001 (replace):** replace the art direction. The owner supplies hero key art A1 (or clip A2) plus per-game hub art.
5. **TASTE-007 (redesign):** the hero becomes full-bleed art behind the headline, with one real-data fact ("From USD …"), a 2×2 service grid and two actions. The phone hero no longer pushes the h1 off screen.
6. **TASTE-013 (fix):** the phone wallet chip shows an unlabelled cash + credit sum ("USD 75.61"). Show cash, with credit separate.
7. **TASTE-014/015 (fix):** no "Artwork unavailable" slabs on news, and no P-logo placeholders in the shop. Use designed covers (A4) and item renders (A3).
8. **TASTE-011 (fix):** the booster sees the raw key "rank_boost". Show the service name; this may need `service_name` in the booster payloads (backend).
9. **TASTE-020/021/012 (fix):** workspace and admin h1 at 32 px, one wayfinding line per record, no duplicate h1/h2 titles.
10. **TASTE-008/009/010 (redesign):** sign-in becomes a single centred card with the terms checkbox above the button; no focus ring on programmatic h1 focus; the workspace layout gets equal edges with a right rail at ≥ 1280.

## Storyline recommendation (owner finding 1)

- **What is wrong:**
  - It is a slideshow of unrelated paintings that never shows the product.
  - Flights are a zoom and a double-exposure dissolve, because the parallax was removed.
  - It repeats the hero's four services over about 3.5 screens of empty ground.
  - Emblems are tiny stickers (two 20 px emblems overlap in the Climb chapter).
  - On a restored scroll position it shows the wrong picture.
- **Replace it with** the DOM product story from decision 1. The game world appears once, in the hero.

## Scroll video (owner finding 2), measured fresh

The measurement used a 19 s parallax story built from the shipped layers, encoded and decoded with WebCodecs on an M4 in the built-in browser:

| Option | Measured size | Quality and seek |
|---|---|---|
| Scrubbable video, 1080p, keyframe every 12 frames | 11–12 MB (≈ 6–8 MB with offline encoders) | PSNR 35–37 dB; seek p50 ≈ 14 ms, worst ≈ 26 ms on an M4 |
| Same at 720p | 6–8.5 MB | 33–35 dB |
| Every frame a keyframe | 71–186 MB | — |
| Image sequence | ≈ 27–41 MB | — |
| Current WebGL (for comparison) | 0.61–0.87 MB | — |

**Recommendation: no scrubbed video.** Use the hybrid: a ≤ 6 s time-driven hero clip (≈ 1.2–1.5 MB, A2) or a still (A1), plus the DOM product story. If the owner insists, the only acceptable form is ≤ 6 s at 960×540 with a keyframe every 6 frames, ≈ 2–2.5 MB, carrying no data (A7). Raw data: `measurements/scroll-video-results.json`.

## Configurator "Climb" (owner finding 3)

Twelve issues were reproduced with exact steps in `findings.md` §4, CLIMB-1 to CLIMB-12. Besides the three in decision 3:
- one-step climbs overlap the two emblems;
- the camera zooms into the painting until it is soft (estimated 2.2×);
- the target cards sit about 650 px below the stage, and on phones the stage scrolls off screen when you pick;
- the page loads in two pops: shield icons first, then the painting;
- the Details step repeats the full 440 px stage;
- disabled cards repeat their help text up to 8 times.

The replacement is fully specified as **TASTE-030 Rank ladder**.

## Asset requests (`assets.md`)

| ID | Asset |
|---|---|
| A1 | Hero key art (original champion on a jade-lit stair; 16:9 + 4:5) |
| A2 | Optional 6 s hero clip (AV1 + H.264, ≤ 1.4 MB) |
| A3 | 11 shop item renders with alpha |
| A4 | 3 news category covers |
| A5 | Sign-in backdrop: reuses A1, no new asset |
| A6 | Rank emblem rights question, with optional original crests |
| A7 | Scroll cinematic, only if the owner overrides the recommendation, with shot list and scroll beats |
