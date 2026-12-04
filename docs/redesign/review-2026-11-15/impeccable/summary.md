# Impeccable review: summary

**Run conditions:**
- The browser pane was hidden for the whole session; this session was not open in a window. The home story and hero never mounted a canvas, so **live scroll and 3D motion on home and hub were not observed**. I told the parent twice.
- The configurator Climb and the shop item stage did run live canvases, so their framing and state bugs are verified.
- Hidden-pane screenshots were often stale. Every claim is labelled seen, DOM-verified or code. Proven-stale captures are not cited.
- The deterministic detector scan was not run.
- Coverage is partial (findings §6).

## Counts

43 findings after the live motion pass (46 after the order-moments pass below):
- **P0: 1**
- **P1: 15** (adds 041 and 042)
- **P2: 25** (adds 043)
- **Keep: 2**

002 is raised to P1 after the live hub pass.

Two items (027, 035) may need a field added to a list API. One (040) needs a backend route, or a frontend change to stop calling it.

## Visual identity verdict: evolve the shell, replace the imagery world and the role of 3D

**Keep:**
- dark green-black ground;
- jade only for the primary action;
- champagne only for money;
- the wide grotesk with mono figures;
- the rank emblems;
- the admin orders table, the customer "Needs you" list and the wallet.

**Replace:**
- every AI fantasy matte painting: angel hero, castle sign-in, throne stairs, chest, hero line-up, island, gate;
- 3D used as decoration.

**Direction, "Ranked":** the product's own vocabulary is the brand. That means the ten emblems, divisions, stars, the distance you climb and real prices. Imagery is emblems, product renders and real UI. Motion explains rank distance only. 3D is one data-driven object family: medallions on a rank ladder.

## Top ten decisions

1. **Remove the scroll storyline and the hero portal.** Replace them with an interactive **Rank Ladder** hero, the same component as the configurator (001, 002).
2. **Do not adopt scroll-driven video.** Do not adopt a WebGL or image-sequence story either. Allow at most an optional one-shot 6 s intro that hands off to the live ladder (§3, AS-09).
3. **Replace the Climb** with the Rank Ladder:
   - the ladder is the picker;
   - the goal card is sticky, so picker and picture are always on screen together;
   - fixed framing;
   - CSS and 3D tiers are pixel-aligned (004–015).
4. **Invalid goals are visible:** an amber hatched path, an inline "Your goal must be above X" with a one-tap fix, Continue disabled, and no downhill announcement (005, 006, 009).
5. **Unique accessible names** on the division and star controls (008).
6. **Replace the 3D gem item** with product renders, falling back to the typographic card (022).
7. **Accounts with no screenshot get a typographic rank card.** Never show stand-in art labelled "Reviewed screenshot" (025).
8. **News with no art gets text-led cards.** Never print "Artwork unavailable" (026).
9. **Remove the art from staff sign-in.** Customer sign-in gets a top-aligned compact card, with consent above the button (003, 016, 017).
10. **Operate surfaces in the panels:**
    - lead with the product, not "Mobile Legends";
    - one status per record;
    - staff-voiced copy;
    - no raw keys ("rank_boost");
    - money is never a link (027, 028, 031, 033, 034, 036).

## Storyline recommendation (owner item 1)

There is no story: six chapters read the sitemap aloud over unrelated AI paintings, with a flat zoom and crossfade.
- It costs 0.40–0.65 MB and 61–95 MB of GPU textures (code).
- Text and scene drift out of sync.
- Jumps and scroll-back leave blank frames (code).
- Phones get a long list of images.

Replace it with one screen: an H1, one sentence, "Build this climb", and the interactive Rank Ladder. Then four plain service doors, "How buying works", offers, reviews and FAQ.

## Scroll video recommendation (owner item 2)

**Measured** with VideoToolbox, using the story's own pictures for 10 s at 30 fps:

| Encode | Size |
|---|---|
| HEVC 1080p, keyframe every 8 frames | 1.5–2.9 MB |
| H.264 1080p, keyframe every 8 frames | 3.3–6.2 MB |
| All-intra (every frame a keyframe) | 32–39 MB |
| 720×1280 phone, HEVC | 1.5 MB |
| 720×1280 phone, H.264 | 3.1 MB |
| AVIF image sequence | about 40 KB per frame (3–6 MB for 75–150 frames) |

A real 3D fly-through would cost about 1.5–2.5× these figures.

Size is no longer the blocker. Content is:
- a video cannot show the customer's ranks or prices;
- mobile scrubbing is uneven;
- it doubles the asset pipeline.

**Recommendation:** no scroll story in any medium. If the owner wants a cinematic moment, use the optional one-shot intro of about 1–1.5 MB (HEVC) that ends on the live ladder.

## Configurator recommendation (owner item 3)

Bugs reproduced in the built-in Chromium pane with a live ascent canvas at 1440×900:
- The stage and the target picker are 1,218 px apart against a 900 px viewport, so the stage is never visible while you pick (DOM-verified).
- A target below the current rank stays selected. The 3D frames it off canvas, and the summary announces "From Mythical Glory to Mythic" (P0).
- An equal goal is accepted silently.
- Long climbs shrink the goal emblem to about 16 px and show no intermediate ranks.
- The two division controls are both named "Division".
- Invalid stars are announced as part of the goal.
- The loading sequence shows three different visuals.
- Perspective is inverted: the far coin is drawn larger.
- Repeated "Pick a rank above…" text on disabled tiles.
- A weak 200 px poster on phones.

**Suspected from code, not confirmed:** coin overlap on same-tier climbs, drag jitter, a click that inverts the goal, trail redraws on unrelated changes, the Details strip sizing, sticky hover.

**Specification:** findings §4. The ladder is the picker and the goal card is sticky. Medallions in PBR metal, no backdrop picture, fixed camera. 320 ms fill on goal change, nothing animated on unrelated changes. Amber invalid states. Unique labels. Phones get the same composition as a 2×5 emblem grid.

## Asset requests (assets.md)

| ID | Request | Status |
|---|---|---|
| AS-01 | Rank emblem masters, 10 tiers at 1024² with alpha | Rights check required; original-set fallback with prompt |
| AS-02 | Studio HDR environment for the medallions | Fallback: RoomEnvironment |
| AS-03 | Service door render: Boosting | Product-true, no characters |
| AS-04 | Service door render: Shop | Product-true, no characters |
| AS-05 | Service door render: Accounts | Product-true, no characters |
| AS-06 | Licensed game key art for the hub | Optional |
| AS-07 | Diamond tier and Pass renders | Replace the 3D gems |
| AS-08 | Customer sign-in vignette | CSS from AS-01, no new asset |
| AS-09 | Optional 6 s intro video with shot list and encodes | Default: declined |

## Live motion pass (findings §7.1)

All four liveness checks passed (122 fps, timeline advancing, IntersectionObserver fired, canvas mounted). New findings:

| ID | Priority | What happens |
|---|---|---|
| 041 | P1 | Stopping between chapters holds a muddy double exposure of two paintings. |
| 042 | P1 | Jumping with the story nav shows an empty stage for about 1 s. The target heading lands under the sticky nav, and the wallet chip re-renders "Loading balance…". |
| 043 | P2, plausible | A one-off stall of about 1 s on the home page only. |

Also seen live:
- The game hub shows two unrelated art sets for the same service at once, including violet card art.
- The configurator re-frames the camera, so the whole painting swoops on every rank click.

Story frame-time numbers matched a page with no 3D, so they are a limit of the test harness and not a defect.

## Headless GPU pass (findings §7.2, labelled "headless GPU, checks passed")

Light tier at 768 and 390, and minimal mode at 1440:
- At both widths the Climb runs live in a 260 px (tablet) or 200 px (phone) strip. The coins are 14–16 px, and the current coin is clipped by the bottom edge. This corrects 014: it is live 3D on phones, not a poster.
- The phone home spends its first screen on the angel poster.
- Minimal mode hard-cuts the story, so the double exposure (041) is Full tier only.

Natural trackpad scrolling is still not covered.

## Order moments (findings §7.3, 5304, headless GPU, checks passed)

| ID | Priority | Finding | Fix |
|---|---|---|---|
| 044 | P1 | The payment and completed moments sit below the fold, about 400–700 px down, yet are marked played within 500 ms. A customer who doesn't scroll never sees them. | Mark played only after the moment was 50% visible for its duration. |
| 045 | P2 | Both moments are the same snowy-bridge painting with a Mythic emblem. | Replace with a status-native moment: the step track fills, or the order's own Rank Ladder climb plays once in the status panel. |
| 046 | P2 | Progress windows use a different date format, with seconds (the inverted window was a fixture artefact and is dropped). | One date format product-wide, no seconds, ranges like "15–17 Nov". |

Counts are now 46 findings: P0 1, P1 16, P2 27, keep 2. 028 is re-checked on 5304 and stands.

## Next round

Have the pane visible. Then I will:
- observe home and hub motion if anything of them survives;
- confirm the code-suspected Climb items;
- run the scrub-latency test;
- complete the coverage matrix (empty, slow and error scenarios, settings pages, remaining admin and booster routes, 768 and 1024 passes);
- run the detector.
