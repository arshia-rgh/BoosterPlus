# threejs reviewer: summary (15 November 2026)

Full detail: `findings.md` (29 entries), `assets.md` (7 requests), evidence in `screenshots/` and `screenshots/video-test/`.

**Limit that shapes this report:** my Browser pane reported hidden throughout (parent informed; same for all reviewers). After the parent opened my window, rendering ran at 120 fps only briefly, long enough for the hero and story canvases to mount; I captured settled live stills (mid-flight zoom, crossfade, Shop gem effect, hero hover swap). Frame rates then fell back to ~3.5 fps, Then the parent brought my window to the front for a 20-minute motion pass (all four §6 pre-checks passed): the story was measured against a no-WebGL control (it drops 6–8 frames over 20 ms per slow pass at chapter crossings and 22% of frames on fast scroll; the control drops none), and configurator reframes took 850–1,068 ms. The hub portal and real wheel input were not reached; they stay "(code)". The configurator, tablet and phone stages did mount live and every Climb bug was reproduced on a live WebGL 2 canvas. Section 9 of `findings.md` lists what I will add once the pane is visible.

## Counts by priority

| Priority | Count | IDs |
|---|---|---|
| P0 broken | 1 | THREEJS-011 |
| P1 major | 18 | 001, 002, 003, 004, 010, 012, 013, 014, 015, 016, 017, 018, 019, 020, 023, 030, 033, 034 |
| P2 polish | 9 | 021, 022, 024, 025, 026, 027, 028, 029, 032 |
| Keep (no change) | 1 | 031 |

## Top ten decisions

1. **Replace the scroll story** (THREEJS-001): seven unrelated AI fantasy paintings flown through as a 2D zoom-crossfade (depth layers are re-aligned to the eye, so there is no real parallax). No product truth, high cost.
2. **No scroll-driven video, image sequence or video+overlay** (THREEJS-010): measured 9–30 MB for clean 1080p (all-intra 20 Mbps = 30.2 MB and still soft; 3 Mbps GOP 10 = 4.6 MB and mushy), 12–23 MB as AVIF frames; cannot show the visitor's own ranks.
3. **Build one signature 3D object, the Rank Ladder** (THREEJS-020): ten lit medallions on a horizontal track, both endpoints always visible with family, division and stars in HTML labels; used on home hero, configurator, package and boost orders.
4. **Fix the Climb's P0** (THREEJS-011): Warrior → Mythical Immortal crops the current rank off the stage at 1440 and 768.
5. **Stop the stage from picking the wrong thing** (THREEJS-012, -013): clicking the current emblem sets the target to the current rank; a target below the current rank stays checked and silently disappears from the stage.
6. **Make the ladder visible while choosing** (THREEJS-015, -016): sticky in the summary column (≥ 1024) or a sticky bar (phones); fixed endpoint sizes (72/88 px desktop) instead of 20–80 px depending on the camera.
7. **One layout for fallback and 3D** (THREEJS-018, -028): today the CSS rank pair swaps to a stormy painting after load; the 2D fallback must sit in the same boxes so nothing moves.
8. **Remove the stage from the Details step** (THREEJS-019): it pushes the first field to 1,073 px on a 900 px screen.
9. **Replace order moments and the empty request poster** (THREEJS-023, -024): a blank 1114 × 280 px hole on Maya's submitted order; 537 baked poster files (29 MB on disk) replaced by the ladder's order variant.
10. **Evolve the identity, don't replace it** (section 8): keep the green-black ground, jade for actions and champagne for money; drop the four unrelated art families (angel hero, fantasy paintings, violet hub art, carved-gate staff login) for real product imagery; motion only answers input or confirmed state.

## Storyline recommendation (owner finding 1)

Remove the six-chapter scroll story and its seven paintings. The home page leads with the visitor's own climb: headline and the four services on the left, the Rank Ladder (preset Epic V → Legend V, "Build this climb" hands the climb to the configurator) on the right; then plain service rows with real product images, How buying works, featured offers, reviews, FAQ. No scroll-linked motion anywhere. Spec: THREEJS-030 and THREEJS-020.

## Scroll video (owner finding 2)

Reconsidered with fresh measurements (VideoToolbox H.264/HEVC through AVAssetWriter on the shipped paintings, 12 s / 360 frames; scripts in `screenshots/video-test/`). Painted AI art is a worst case for codecs; clean scrubbing needs all-intra or short GOPs, which pushes 1080p to 15–30 MB, and phones seek only to keyframes. Recommendation: **not adopted**. If a cinematic beat is wanted, only option E: a 3.5 s pre-rendered clip that plays once in the hero and ends on the ladder's exact layout (asset A-07, ≈ 2.6 MB desktop / 1.3 MB phone).

## Configurator recommendation (owner finding 3)

Bugs reproduced (built-in browser, Chromium, hardware WebGL 2, production build): THREEJS-011 (P0, current rank cropped out), -012 (emblem click sets target = current), -013 (invalid target stays checked, hidden on stage), -014 (divisions and stars ignored), -015 (stage off screen while choosing the target), -016 (emblem 20–80 px depending on climb; 20 px on phones), -033 (each rank click starts an 850–1,068 ms camera move), -017 (8 px hit targets, Mythical Honor unhittable, drag is mouse-only), -018 (poster-to-painting swap), -019 (Details step fields below the fold), -021 (empty 440 px painting). Replace the stairway diorama and the CSS RankStage with the Rank Ladder (THREEJS-020): fixed sizes, HTML labels and ≥ 44 px station buttons, keyboard roving focus, 280 ms travel and 360 ms medallion turn with `cubic-bezier(0.2, 0.8, 0.2, 1)`, instant under reduced motion, identical HTML fallback.

## Asset requests

| ID | What | Needed for | If declined |
|---|---|---|---|
| A-01 | 11 rank medallions (glTF + 2D companions), game-insignia or original path | Rank Ladder everywhere | disc medallion with existing 2D rank art |
| A-02 | Environment lighting | — | none needed (RoomEnvironment) |
| A-03 | 4 diamond-tier product renders (transparent) | shop items without art | generic placeholder |
| A-04 | Neutral medallion | non-MLBB games | covered by A-01 |
| A-05 | 4 service images of the real product | home services, hub cards | text rows with icons |
| A-06 | Static posters | — | none needed after redesign |
| A-07 | Optional 3.5 s hero clip | cinematic beat only | live ladder alone |

## Coverage

Legend: ✔ seen in the browser; ◐ seen but the live scene did not mount (hidden pane), so only the poster/Static state is evidence; — not checked.

| App | Route | State(s) | 1440×900 | 1024×768 | 768×1024 | 390×844 |
|---|---|---|---|---|---|---|
| Storefront | `/` | Static tier (Animated: Off): hero + 6 story chapters | ✔ | — | — | — |
| Storefront | `/` | Live tier (Full/Light) | ✔ stills only: hero (idle, hover swap) and story at y = 1500/1570/1800 live; timing not valid (throttled) | — | — | ✔ Light: hero, Boosting/Shop/Climb posters (posters are the live design below 1024) |
| Storefront | `/games/mobile-legends` | hub view | ◐ Static only | — | — | — |
| Storefront | `/games/mobile-legends/boosting` | default | ✔ | — | — | — |
| Storefront | `/games/mobile-legends/boosting/custom` | Goal: empty; current only; Epic→Glory; Epic→Mythic; Epic→Epic; Immortal/Epic invalid; Warrior→Immortal; stage click/hover sweep | ✔ Full live | — | ✔ Light live (Warrior→Immortal, CSS poster) | ✔ Light live (empty poster, Epic→Glory) |
| Storefront | same | Details step (after Continue) | ✔ (poster then live) | — | — | — |
| Storefront | `/games/mobile-legends/packages/epic_to_legend` | default | ✔ Static | — | — | — |
| Storefront | `/games/mobile-legends/shop/…0101` (275 Diamonds) | default | ◐ poster | — | — | — |
| Storefront | `/orders/7d8c169a-…0001` (custom, submitted, Maya) | request moment | ◐ poster (blank) | — | — | — |
| Storefront | `/orders/f188c5f3-…0007` (package, completed, Maya) | no moment (gated on recent event) | ✔ | — | — | — |
| Storefront 5304 | `/orders/a211eed5-…0005/payment` (Maya) | payment moment: played-flag timing, playback, final frame | ✔ live | — | — | — |
| Storefront 5304 | `/orders/f188c5f3-…0007/progress` (Maya) | completed moment: playback, final frame, timeline wording | ✔ live | — | — | — |
| Storefront | poster files on disk (moment, item, story, chapter, hub, hero) | all | file review | | | |
| Admin | `/admin/login` | default | ✔ | — | — | — |
| Admin | `/admin` | owner overview | ✔ (no canvas, no scene chunks) | — | — | — |
| Booster | `/booster` | kairo, today | ✔ (no canvas, no scene chunks) | — | — | — |

**Not checked, and why:**
- Every other route and state in `routes.md` (identity, workspace lists, shop/accounts/news/policies, admin parts 1–2, booster pages), at every viewport: none of them has a scene; as the 3D reviewer I prioritised all scene surfaces and the owner's three findings, then confirmed the staff apps have no scene code. The other four reviewers cover these routes. I can extend on request.
- 1024×768 on every route: not reached yet.
- All live motion on home hero, story, hub portal, shop item inspection, configurator timing and order moments: pane hidden (see `findings.md` §0 and §9).
- Payment and completed order moments: not reachable on 8100 (fixture events too old); reviewed live on the 5304 instance at 1440 only.
