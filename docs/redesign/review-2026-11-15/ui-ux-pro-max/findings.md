# ui-ux-pro-max review: findings

Reviewer: ui-ux-pro-max (skill loaded and applied: priority order accessibility → interaction → performance → style → layout → type/colour → motion → forms → navigation). Host `uxpro.localhost`. Build `427ba50f`, fixture API. 15 November 2026.

Read with: `summary.md` (short version), `assets.md` (asset requests), `screenshots/` (evidence), `measurements/` (scroll-video scripts and raw results).

---

## 0. How this review was done, and its limits

**Browsers used, and why.**

1. **Built-in browser pane** (real GPU, ANGLE Metal, M4 Pro). Used for: booster sign-in through the real UI (empty submit, email code, authenticator), DOM and state inspection, the configurator invalid-rank repro, the scroll-jump check, contrast and font-size sampling. **The pane was reported hidden for the whole session** (`tabs_context`: "The Browser pane is currently hidden"; `get_layout`: this session is not open in any window). The page only painted when a screenshot was taken: first paint on `/` was 16.6 s and 18.3 s after navigation, and rAF ran at 30 Hz between screenshots. So **no motion, timing or frame evidence below comes from the pane**. I told the parent twice; the pane never became visible.
2. **Headed Playwright Chromium 1.63** (a visible window, not headless) on the same Mac. Renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`, hardware. It reached `data-tier="full"` at 1440×900 DPR 2 and 1024×768 DPR 1, and `light` at 390×844 DPR 3 (phone emulation). All motion, scroll, frame-time and live-3D evidence comes from here. It's labelled "headed" in file names. It's a real-GPU live run, but it isn't the built-in pane the brief asked for.
3. **Headless Playwright Chromium.** This is the **Static tier** (software renderer, so posters). Used for bulk full-page captures of every reachable route at all four viewports, plus status, console and horizontal-overflow checks. These files are labelled "static" or "headless" and are never used as 3D evidence. They double as the deliberate review of the **Static poster state**.
4. **Headless GPU (checks passed)** (environment §10, added after the first report). Playwright Chromium in new headless mode on `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`. Each run records the four §6 checks: rAF 121–122 in 2 s, `document.timeline` +1000 ms, test IntersectionObserver fired, and canvas mounted with the context not lost. Used to re-run the story at 1440 and 1024 and the Climb at 1440. I also re-ran the headed story twice with the same four checks recorded (rAF 241 in 2 s). Results: `screenshots/gpu-story-*.json`, `gpu-climb-1440.json`.
5. **Pane turn (rotation, last).** With the owner bringing my window forward, two tries on `/` at 1440×900 DPR 2 after a warm-up scroll still failed every check: rAF 0 in 2 s, timeline +0 ms, no IntersectionObserver callback, no paint, no canvas; `document.hasFocus()` false, and `tabs_context` said hidden. I reported "uxpro pane invalid" to the parent. Instead I ran a cold-load and **synthetic momentum-wheel** pass in **headless GPU (checks passed)**: trackpad-like flicks of 60 wheel events about 8 ms apart, with deltas decaying from 60 px to 1 px (about 1,300 px per flick), and a 400 ms rest. Results: `screenshots/momentum-and-first-paint-1440-headless-gpu.json`, `home-1440-headless-gpu-momentum-sheet.png`. **Natural trackpad or wheel scrolling by a person remains unverified for this reviewer.**

**Fixture caveats** (environment §5). Admin data is generated and less coherent: KPI labels repeat, every game's slug shows `mobile-legends`, and some order answers are garbled. I mark findings that may be fixture artefacts as "verify on real data". Whatever the data, the layout and hierarchy problems hold.

**Not reachable.** The order "moment" scene did not run on completed order `…0007` or quoted order `…0002`; it needs a live state transition (`moment-state.ts`). It was later reviewed on the corrected fixture at port 5304 (environment §11; UXPRO-080). Hosted crypto checkout and live SSE are fixture limits.

---

## 1. Overall verdict on the visual identity: **Evolve** (keep the base, replace the imagery and the 3D)

**What is good and should stay**
- The dark green-black ground with high-contrast off-white text. Measured pairs run 8.2:1 to 14.4:1, and the lowest body text is still 8.2:1 (`screenshots/` sampling on the configurator). This is a strong, accessible base. Keep it.
- Playora Sans / Geist Mono type (Playora Sans is the CSS name of the self-hosted Latin subset of Mona Sans, renamed under the OFL Reserved Font Name rule; `frontend/app/ui/tokens.css:7`, built `@font-face` with `font-stretch: 100% 118%`). Sizes are sane: body 16 px, meta 14 px, nothing below 13 px in the configurator sample.
- Jade as the action colour and champagne for money. This is a clear, learnable code. Keep it, with one change: also give status its own colour (UXPRO-030).
- The component system (cards, pills, steppers, disclosures, tables) is consistent across the three apps.

**What is wrong**
- **The imagery is generic AI high fantasy that has nothing to do with the product.** It shows a winged angel knight, a cathedral staircase with archers, a treasure chest, a throne hall, an island map, a misty mountain stair and a snow castle (`screenshots/story-source-pictures.jpg`). On the staff login it's a castle with "PLAYORA" written on its gate. None of it shows Mobile Legends, ranks, a boost, a price, a booster or an order. It reads as stock wallpaper, and it competes with the product. It also mixes art sets: the hub's service thumbnails use MOBA-character key art, while the portal behind them uses the fantasy dioramas (`screenshots/hub-1440-headed-hover-shop.jpg`).
- The 3D isn't 3D in any useful sense. It's 2.5D parallax of flat pictures cut into three depth layers. That gives depth seams and a "cardboard" look, at a 0.6–0.9 MB cost. A warm start scrolls smoothly; cold first runs showed 0.15–0.5 s stalls (§2 point 5).

**Proposed direction: "Clear climb".** The product is a trusted service for ranked players, so the identity should feel like a **competitive HUD**: precise, fast and data-led. It should not feel like a fantasy book cover.
- **Palette** (keep the tokens, clarify their roles):
  - ground `#06110D`; surface `#0E1D17`; raised surface `#14271F`; hairline `#24382F`;
  - text `#EEF3EC`; secondary text `#A9BDB1` (both measured AA+);
  - action jade `#5BE3A0` (buttons, selection, focus ring only); money champagne `#E8C98A` (amounts only);
  - status: info `#7FB8FF`, waiting-on-you amber `#F2B544`, done green `#3FCB7E`, problem rose `#F07A7A`. Each status is always paired with an icon and a word.
  - The skill's generic gaming suggestion (neon purple `#7C3AED` with a rose CTA, and Russo One / Chakra Petch) was considered and **rejected**. It's the default esports template. It would erase the one distinctive asset the brand has, and purple-plus-rose reads as "casino" next to a wallet.
- **Type.** Keep Playora Sans (the Mona Sans subset) for UI and headings, using its width axis: `font-stretch: 118%` (the subset's maximum; corrected from 125 in round 1) for display H1/H2 only. Use Geist Mono with tabular figures for amounts, ranks, IDs and timers. Scale: 13 / 14 / 16 / 18 / 22 / 28 / 40 / 56 (display ≥ 1024 only), line-height 1.5 for body and 1.1 for display.
- **Imagery**
  1. Real rank emblems are the hero object of the brand: the rank ladder, current → target. The owner must confirm rights; see `assets.md` A1.
  2. Real product UI fragments (order card, progress track, wallet) shown honestly as interface.
  3. One original, non-character atmospheric key visual for the hero only (A2).
  - No fantasy dioramas on commerce pages, and no art on login, admin or booster.
- **Motion language.** Motion confirms a cause → effect and never decorates.
  - Durations: 120 ms for press and hover feedback; 200 ms ease-out for selection changes, `cubic-bezier(0.2,0,0,1)`; 320 ms ease-out for a panel or sheet entering, and exits at 70% of that.
  - The rank-ladder fill animates once per change, over 300 ms.
  - No scroll-scrubbed storytelling. No text fades on the H1.
  - `prefers-reduced-motion` gets instant state changes.
- **The role of 3D.** One optional, small, interactive 3D object at the moment of choice: the emblem lift and tilt in the rank ladder, rendered at 200×200 per emblem, only on Full tier. The baseline is a 2D SVG/CSS ladder that works everywhere. No full-scene dioramas.

---

## 2. Owner item 1: the storyline and the 3D

**What is wrong (evidence: `screenshots/home-1440-full-headed-story-*.jpg`, `home-1440-full-headed-story-sheet.png`, `home-1440-full-headed-frame-stats.json`, `home-390-light-headed-story-sheet.png`)**

1. **It tells no story.** The chapters are a menu: Boosting, Shop, Accounts, News, Climb, Buying. Each one is a small heading, one sentence and a link, sitting next to a sticky wallpaper. Nothing carries from one chapter to the next: no character, no place, no cause → effect. A visitor learns what the header nav already says, and spends about 4,000 px of scrolling to learn it (story height 3,848 px at 1440).
2. **The text column is mostly empty.** Each chapter takes 60svh, but its content is about 120 px tall. At 1440 that leaves the left 55% of the screen as black space for most of the scroll (`home-1440-full-headed-story-news-text-accounts-picture.jpg`; the static full-page capture shows the gaps clearly, `home-1440-static-headless-fullpage.jpg`).
3. **Text and picture fall out of sync.** At scroll y = 2700 (1440×900), the heading in view is "News", but the progress nav says "3 Accounts" and the picture is still the Accounts hall, with the News island ghosting through it mid-dissolve. The switch line sits at 60% of the viewport, so for much of each scroll the visible text and the picture disagree.
   - **It also comes to rest half-blended.** Under the momentum-wheel pass (headless GPU, checks passed), the frame taken 400 ms after a flick stopped shows the winged knight ghosted over the Boosting stairway. Because the dissolve is tied to scroll position, a reader who stops between chapters keeps a permanent double exposure. The same frame shows a lighter seam band along the bottom edge of the picture (`screenshots/home-1440-headless-gpu-momentum-rest-double-exposure.jpg`).
   - **At momentum speed the story is skimmed.** The whole six-chapter story passed in about three flicks (about 4 s), so most chapters never land (`home-1440-headless-gpu-momentum-sheet.png`). Frame timing stayed smooth during this pass: p95 16.7 ms at 60 Hz, one 50 ms frame, no long tasks. On the configurator no frame exceeded 16.8 ms.
4. **The art is off-product and off-game** (see §1), and the dissolves produce muddy double exposures.
5. **It costs bytes; on a warm start it runs smoothly.** 1,856 KB is transferred for the page at 1440 DPR 2 (1,433 KB at 1024, 570 KB on the phone Light tier).
   - Frame timing, corrected on re-measurement. Three repeat runs at 1440 DPR 2 recorded all four §6 checks (rAF 241 in 2 s headed / 121 headless, timeline +1000 ms, IntersectionObserver fired, canvas on `ANGLE Metal M4 Pro`, Full tier): two **headed** and one **headless GPU (checks passed)**, plus one headless GPU run at 1024.
     - Slow scroll was smooth: p95 9.2 ms at 120 Hz (16.8 ms at 60 Hz), worst frame 50–59 ms, no long tasks.
     - Fast scroll had three long tasks of 63–81 ms, which are small hitches.
     - Files: `screenshots/gpu-story-*.json`.
   - My **first** headed runs (cold start, right after the servers came back) showed far bigger stalls: 471/491 ms at hero start and 158–286 ms during slow scroll at 1440 and 1024 (`home-1440-full-headed-frame-stats.json`, `home-1024-full-headed-frame-stats.json`; the four checks weren't recorded then). They didn't reproduce on a warm start, so treat them as a first-visit (cold cache, first texture decode) risk to confirm in the pane turn, not as the steady state.
   - Performance is therefore **not** the main reason to replace the story. The reasons are 1–4 and 7.
6. **It fades the headline in.** `.home-hero-text` animates from opacity 0 after a delay (`home.css` `home-rise`, delayed by 2/7 of `--dur-world`).
   - In a headed run with checks recorded, first paint came at 268 ms with the H1 at about half opacity while the picture was already fully shown (`screenshots/h1-fade-headed-vs-headless-gpu.png`, first frame).
   - In the headless GPU run it was fully visible by 300 ms. In a fresh cold-load headless GPU run, first paint and LCP (the hero `IMG`) came at 92 ms, with the H1 at opacity 0 until about 160 ms, 0.72 at 269 ms and 1.0 by about 650 ms (`momentum-and-first-paint-1440-headless-gpu.json`).
   - My first cold run caught it fully invisible at 300 ms (`home-1440-full-headed-load-300ms-no-headline.jpg`).
   - The H1 is the LCP element and text motion adds nothing.
7. **On phones (Light tier) it degrades into a long list of pictures.** Each picture sits exactly between two chapters, so it's unclear which text it belongs to (`home-390-light-headed-story-sheet.png`).

**Decision: remove the scroll story and replace it** with a product-led page (UXPRO-002). The Climb chapter's idea, "see your climb before you build it", is the only part that helps a buyer, and it moves into the hero as the real rank-ladder entry.

**Replacement storyline**, "From rank A to rank B, safely", with four beats on one page. There's no sticky stage and no scroll-scrubbing; each beat is a normal section of natural height.
1. **Hero, first screen.** H1, then a compact rank-ladder picker (UXPRO-020), "From [Epic] to [Legend]", then a live estimate from `POST /catalog/games/:slug/estimate`, already used by the configurator. Then "Build this climb" (primary) and secondary links to Shop, Accounts and News. Art: the A2 key visual behind the right column at ≥ 1024, or none.
2. **How it works.** A four-step horizontal track (Choose → Pay from wallet → Booster plays → Done) as plain DOM. It never shows a fake order, price or state.
3. **Proof.** Real reviews (`/public/reviews`), real figures (`/site/figures`) and the real featured offers, all as today, kept.
4. **Safety and payment.** Wallet, NOWPayments, refunds and account safety, as short cards with policy links.

Motion: none on scroll. The ladder animates only on a user change (§1 motion language). Remove the hero H1 fade.

---

## 3. Owner item 2: scroll-driven video, compared fresh with my own measurements

**Method** (`measurements/measure.mjs`, `seq.mjs`, `matrix.json`, `result-*.json`):
- Rendered a 14-second, 7-chapter flythrough from the shipped story layer cuts (`build/storefront/client/artwork/scenes/preview/layers/*-2560|2048-{far,mid,near}.avif`), with a parallax dolly per chapter and a 25% crossfade, the same motion idea as today.
- Encoded it with WebCodecs in Chromium (H.264 High, VP9, AV1 software encoders) at several bitrates and keyframe intervals, decoded it back, and computed PSNR on 24 sampled frames.
- Image sequences: per-frame WebP (canvas encoder, quality 0.7) for all 168 frames at 12 fps, plus AVIF (avifenc q55, speed 6) on 6 sample frames.

**Caveat.** This synthetic motion, flat layers sliding, compresses more easily than a truly rendered camera move with fog, particles and lighting. Expect a real generated video at the same bitrate to look softer, or to need roughly 30–60% more bytes for the same quality.

| Option | Resolution / codec | Keyframe interval | Size, 14 s story | PSNR avg/min (dB) | Notes |
|---|---|---|---|---|---|
| **Current WebGL dioramas** | 2560-wide layer cuts, AVIF | n/a | layers about 0.94 MB on disk for all chapters; page total 1.86 MB at 1440 DPR 2 | n/a | warm start smooth (worst frame 50–59 ms slow scroll, 63–81 ms tasks on fast scroll); cold first run 158–491 ms stalls; no data-driven ranks on the home story |
| Scroll video, scrubbable | 1080p H.264 6 Mbps | 6 frames (0.2 s) | **11.2 MB** | 33.9 / 27.9 | the smallest seek granularity that scrubs acceptably in Chrome |
| Scroll video, scrubbable | 1080p AV1 4 Mbps | 6 | **8.15 MB** | 34.0 / 30.7 | Safari before iOS 17 / M3 has no AV1 decode, so it needs an H.264 fallback anyway |
| Scroll video | 1080p H.264 6 Mbps | 30 (1 s) | 9.97 MB | 34.6 / 28.3 | seeking backwards stalls up to 1 s of decode; janky |
| Scroll video | 1080p AV1 4 Mbps | 30 | 6.44 MB | 36.2 / 30.7 | same janky seeking |
| Scroll video | 1080p VP9 5 Mbps | 6 | 15.0 MB | 36.8 / 31.2 | no gain |
| Scroll video | 1440p H.264 10 Mbps | 6 | 18.7 MB | 36.1 / 28.8 | Retina-sharp costs nearly 19 MB |
| Scroll video, all-intra (perfect seeking) | 1080p H.264 | 1 | **74.8 MB** | 38.4 / 33.8 | unusable |
| Scroll video, phone | 720×1280 H.264 2.5 Mbps | 6 | 4.59 MB | 32.9 / 26.6 | |
| Scroll video, phone | 720×1280 H.264 1.5 Mbps 24 fps | 12 | 2.67 MB | 32.0 / 26.7 | soft |
| Scroll video, phone | 720×1280 AV1 1.5 Mbps | 12 | 2.34 MB | 33.9 / 29.4 | needs an H.264 fallback |
| Image sequence | 1080p WebP q0.7, 12 fps | every frame | 20.5 MB (125 KB/frame) | n/a | 168 requests or a sprite; huge decode memory |
| Image sequence | 1080p AVIF q55, 12 fps | every frame | about 18.7 MB (111 KB/frame) | n/a | AVIF decode is slow per frame |
| Image sequence | 720p AVIF / WebP | every frame | about 11.3 / 13.3 MB | n/a | |
| Image sequence, phone | 720×1280 AVIF / WebP | every frame | about 8.1 / 10.0 MB | n/a | |
| Video + canvas overlays | the video sizes above, plus a canvas | n/a | about 8–12 MB, plus overlay code | n/a | overlays must track video frames exactly; drifts on seek |
| Hybrid: one short hero loop, no story | 6 s seamless loop, 1080p AV1 + H.264 | 30 | estimated ≤ 1.2 MB desktop, ≤ 0.6 MB phone (from the rows above) | n/a | autoplay muted; poster first; pause control |
| No 3D story | DOM only | n/a | 0 media bytes beyond the hero | n/a | fastest; clearest |

**Behaviour beyond bytes**
- **Mobile.** iOS Safari seeks with `currentTime` on every scroll event, which stutters unless keyframes are dense (and dense keyframes raise the size). Low Power Mode blocks autoplay but still allows seeking. Decoding 1080p on mid-range Android while scrolling costs battery and heat. Phone data plans pay 2.5–4.6 MB for a section most people scroll past.
- **Loading.** Nothing can be scrubbed until enough of the file has buffered. Chrome needs byte-range requests and the `moov` atom at the front. Over 11 MB the first 5–10 s of a 4G visit show a poster.
- **Accessibility.** A video conveys no text, so every beat still needs DOM text. Reduced motion has to swap in a poster. Scroll-jacked pinning breaks keyboard and screen-reader reading order, and WCAG 2.2.2 requires a pause for anything moving longer than 5 s. A scrubbed video is user-driven, which is acceptable, but the pinning still isn't.
- **Data.** A pre-rendered video can't show the visitor's own ranks, real prices or real order states. The one useful part of the current story, "see your climb", becomes impossible.

**Recommendation: don't build a scroll-scrubbed story video,** and don't use an image sequence or video-with-overlays either. On my measurements they cost 10–40× the bytes of today's layers. Smooth scrubbing needs keyframes every 0.2 s or less, which puts a 1080p story at 8–11 MB (AV1 / H.264) before the quality penalty of real rendered footage. They can't show data. Replace the story as in §2, and if the owner wants cinematic motion, use **one short hero loop** (A2: 6 s, ≤ 1.2 MB desktop and ≤ 0.6 MB phone, poster first, autoplay muted, visible pause, disabled under reduced motion or Save-Data). That keeps cinematic quality where it's seen most (the first screen) at about a tenth of the cost.

**The earlier rejection still holds, on fresh numbers.** It was right for a different reason, though: the biggest problem is that a video can't show the visitor's climb or prices. Bytes are the second problem.

---

## 4. Owner item 3: the configurator rank stage ("Climb"), bugs and specification

Route: `/games/mobile-legends/boosting/custom`, Goal and Details steps. Browser: headed Chromium 1.63, Full tier at 1440×900 DPR 2 and Light at 390×844 DPR 3 (`screenshots/climb-1440-*.jpg`, `climb-1440-full-headed-stage-sheet.png`, `climb-390-light-headed-sheet.png`, step logs `climb-1440-headed-steps.json`, `climb-390-headed-steps.json`). The invalid-rank logic was also reproduced in the built-in pane through the DOM. A **headless GPU (checks passed)** re-run at 1440 (`screenshots/gpu-climb-1440.json`) reproduced the same selection states, including current Mythical Glory with target Mythic still checked.

### Bugs, with reproduction

**CLIMB-1 (P0): a downward boost is accepted silently.** UXPRO-010.
- Steps, at any viewport:
  1. Starting rank: Epic.
  2. Target rank: Mythic.
  3. Change the starting rank to Mythical Glory.
- Result:
  - The target radio "Mythic" stays checked and enabled. Every other rank below Glory is disabled with "Pick a rank above your current one", but the checked one isn't.
  - The summary reads **"From Mythical Glory to Mythic"**, and after entering stars it reads "From Mythical Glory, 10 stars to Mythic, 5 stars".
  - The stage drops the target emblem without saying why (`climb-1440-10-current-above-target-target-vanishes.jpg`).
  - No inline message appears until "Continue" is pressed. Then the server returns "Choose a target above your current rank." and "Mythical Glory has 50 to 99 stars."
- Expected: changing current to ≥ target clears the target at once and shows inline "Target cleared: pick a rank above Mythical Glory". Or auto-advance the target to the next valid rank and announce it politely. Either way the summary never shows a downward climb.

**CLIMB-2 (P1): long climbs push the current rank out of the picture.** UXPRO-011.
- Steps: current Warrior, target Mythic, Mythical Honor or Mythical Immortal.
- Result: the camera keeps the target end and crops the foot of the stairs. Only the target emblem is visible, with jade dashes running off the bottom edge.
- Seen on the Goal step (`climb-1440-11-warrior-to-mythic-current-offframe.jpg`, `climb-1440-14-warrior-to-honor-current-offframe.jpg`), on the Details step (`climb-1440-25-details-step-full-stage.jpg`) and at 390 (`climb-390-light-headed-sheet.png`). This is the code path "a stretch too tall for that keeps its target end" in `scenes/scene-ascent.ts` `shotFor`.
- Expected: both ends always visible.

**CLIMB-3 (P1): emblem size swings 4× between framings.** UXPRO-012.
- Steps: Epic → Legend (emblems about 120 px at 1440), then Epic → Mythical Immortal.
- Result: the emblems shrink to about 28 px; at 390 they're about 16–20 px (`climb-1440-07-epic-to-immortal-tiny-emblems.jpg`). The one-step climb Warrior → Elite zooms so far that the 2048² stair picture is visibly soft (`climb-1440-12-one-step-closeup-soft.jpg`).

**CLIMB-4 (P1): the stage carries no information.** UXPRO-013.
- The emblems have no labels.
- Current and target look the same apart from their position; the current is the lower one.
- Divisions and stars aren't shown, so Epic V ★0 and Epic I ★4 look identical.
- The other ranks appear as grey dots that read as dust or debris (`climb-1440-06-epic-legend-viewport.jpg`).
- For a screen reader the stage is `aria-hidden` and adds nothing.

**CLIMB-5 (P1): the stage is disconnected from the controls.** UXPRO-014.
- At 1440×900 the 440 px stage fills the first screen of the form. The Starting rank cards start just below it, and the Target rank cards start about 1,000 px further down.
- So when the user picks a target, the stage is off-screen and the change can't be seen. On the way back up, the picture has already reframed.
- At 390 the stage is 200 px, and the target cards are two screens below it.

**CLIMB-6 (P1): the initial state is 440 px of empty scenery.** UXPRO-015.
- Before any choice, the Full tier shows the misty stairs with no emblem and no prompt (`climb-1440-01-initial-empty.jpg`).
- The Static poster shows two faint shield icons labelled "Current" and "Target", with a dashed line, in a 440 px box (`configurator-1440-static-poster.jpg`).
- Either way, the most valuable space on the page explains nothing.

**CLIMB-7 (P2): pointer interaction is undiscoverable.**
- Clicking an empty part of the stairs (1440, stage point 50% / 20%) did nothing.
- Dragging from there did nothing.
- A hover sweep across the stairs gave no visible feedback (`climb-1440-headed-steps.json`, steps `click-stage-upper`, `drag-stage-down`, `hover-stage-sweep`: target unchanged).
- Per the code, only a press directly on the target emblem starts a drag (mouse only). Nothing tells the user that.

**CLIMB-8 (P2): stars are a required blank text field with an unknown range.**
- "Current stars (required)" is an empty `role=spinbutton` text input with no default and no visible range.
- The range appears only as an error after Continue ("Mythical Glory has 50 to 99 stars.").
- The estimate stays "No estimate yet" with both ranks chosen until stars are entered.

**CLIMB-9 (P2): the Details step repeats the full stage.**
- The routes doc says it should be a 300 px strip at ≥ 1024; it measured 440 px tall at 1440 (stage rect `[561, 440, 792]`).
- It pushes the actual Details fields below the fold.
- An orphaned status line, "Matched Region from your selections.", sits above it with no context (`climb-1440-25-details-step-full-stage.jpg`).

**CLIMB-10 (P2): duplicated pickers.** Two full 10-card rank grids (20 cards), plus a division stepper and a star field for each side. On a phone that's about 1,600 px of controls before Play mode.

Checked and **not** a bug: on a phone, choosing a target with a real click moves the page by 11 px only (built-in pane, 375×812). An apparent "jump to the stage" in my Playwright run was a test-harness artefact. Layout shift on the configurator is CLS 0.015–0.04, under 0.1.

### Specification: replace the stage and the two grids with one "rank ladder" control (UXPRO-020)

- **Structure.** One component: the visible ladder **is** the picker. Two `radiogroup`s (current, target) share one visual track. Remove the stairway diorama, the scene-ascent stage on the configurator, and the 20-card grids.
- **Desktop (≥ 1024).** A horizontal track inside the Goal card, 100% of the form column (about 760 px), 168 px tall.
  - Ten emblems at 56 px, evenly spaced, with the rank name under each in 13 px.
  - The current end is outlined by a 2 px secondary-text ring with the label "From" above.
  - The target end has a 2 px jade ring plus a 4 px jade glow, with the label "To" above.
  - The segment between them fills with jade, 4 px tall and round-capped. Ranks below the current one are at 40% opacity with `aria-disabled`.
  - Under the track sits one line: "Epic III · ★2 → Legend V · ★0", "7 divisions", and the estimate in champagne from the live estimate API (unchanged).
- **Division and stars.** Under each end, a compact segmented division control (V IV III II I, 32 px segments) and a stepper.
  - Default stars 0; the range shown inline as "Stars (0–4)" from the catalog rule.
  - Mythic-type stars (Mythic 0–24, Glory 50–99, and so on) use a number stepper with that range in its label.
- **Phone (< 768).** Two stacked rows, "From" and "To". Each is a 56 px tall button showing emblem (32 px) + rank + division + stars. Tapping opens a bottom sheet with the ten ranks as a 2-column list (emblem 40 px, 56 px rows) plus division and star controls. A mini track (12 px tall, ten dots, jade fill between the ends) sits under the two rows as the visual summary.
- **Tablet (768–1023).** The desktop track, with emblems at 44 px.
- **Behaviour**
  - Choosing a current ≥ target clears the target and shows an inline note (CLIMB-1).
  - The keyboard works through native radios: arrow keys move, and disabled ranks are skipped.
  - Every change updates the summary and the estimate (500 ms debounce, as now).
  - A legend appears only when a track end is missing ("Pick where you are now").
- **Motion.** On change, the jade fill animates its width over 300 ms with `cubic-bezier(0.2,0,0,1)`, and the newly selected emblem scales 1 → 1.08 → 1 over 200 ms. No camera, no scenery. Under reduced motion, changes are instant.
- **Optional 3D (Full tier only).** The two selected emblems render as small WebGL tokens, 96 px canvases, with a 6° tilt following the pointer and a soft key light from the upper left. If WebGL isn't there, it's the same PNG. Never a full-scene picture.
- **Package page.** The same track in read-only mode replaces the package stairs scene.
- **Details step.** A one-line read-only recap ("Epic III ★2 → Legend V ★0 · Edit") instead of the stage.
- **Accessibility**
  - The track is real form controls. Each emblem `img` has `alt=""` because the visible label carries the name.
  - Live estimate updates are announced with `aria-live="polite"` as one phrase: "Estimate USD 37.60".
  - Focus rings are 2 px jade with a 2 px offset.
  - Targets are at least 44×44 px.
- **Assets.** Rank emblems at 128 px and 256 px with transparent background (A1, rights confirmation needed).
- **Backend.** None. Rank families, divisions and star ranges are already in the catalog response.

---

## 5. Findings register

Format: ID · app · route · state · viewport. Then evidence; problem; decision; reason; spec; priority; effort and dependencies; assets; backend.

### Storefront: home and 3D

**UXPRO-001 · storefront · `/` · hero, first load · all**
- Evidence: `home-1440-full-headed-load-300ms-no-headline.jpg` (art visible, no H1) and `load-800ms.jpg`; `app/home/home.css` `.home-hero-text { animation: home-rise … calc(var(--dur-world)*2/7) both }`.
- Problem: the H1 (the LCP element) fades in after a delay. It's at about half opacity at first paint while the picture is already fully shown (fully invisible at 300 ms on a cold run).
- Decision: fix. Reason: it hurts LCP and readability, and text motion adds nothing.
- Spec: remove `home-rise` from `.home-hero-text`. Keep only a 200 ms opacity fade on the art, or none.
- P2 (downgraded on re-measurement) · effort XS · assets none · backend no.

**UXPRO-002 · storefront · `/` · story section · all**
- Evidence: §2 (screenshots `home-1440-full-headed-story-*.jpg`, `home-390-light-headed-story-sheet.png`, frame stats JSON).
- Problem: there's no narrative; most of the screen is dead space; text and picture fall out of sync; the art is off-product; the scenes add 0.6–0.9 MB and showed 158–491 ms stalls on a cold first run (smooth on warm repeats).
- Decision: replace (remove the scroll story; four plain sections as in §2).
- Reason: buyers need the climb, price, trust and how-it-works within one or two screens.
- Spec: §2 replacement storyline.
- P1 · effort M · depends on UXPRO-020 (ladder) · assets A1, A2 (optional) · backend no.

**UXPRO-003 · storefront · `/`, `/games/:slug` · hero portal scene · ≥ 768**
- Evidence: `hub-1440-headed-hover-shop.jpg`, `hub-package-item-order-1440-headed-sheet.png`.
- Problem: hovering a service card swaps the hero picture to an unrelated fantasy diorama (chest, hall, island), while the card thumbnails show a different art set. Two art languages appear on one screen, and the hover swap moves the most prominent picture away from the pointer.
- Decision: remove the hover-driven portal. Use one static hero visual, and per-service imagery inside the cards only.
- Reason: one art language; motion should happen where the cause is.
- Spec: a static hero (A2 poster) at 16:10 in the right column. Service cards 4-up at ≥ 1024, 2-up at 768, 1-up at < 768, each 4:3 art from A3, title 18 px, one-line description at 14 px, the whole card one link. Hover: border to jade-40%, art scale 1.03 over 200 ms.
- P1 · effort S · assets A2, A3 · backend no.

**UXPRO-004 · storefront · `/games/:slug/shop/:id` · Diamonds item scene · all**
- Evidence: `shop-item-1440-headed-gem-scene.jpg`.
- Problem: three flat-shaded low-poly gems intersect each other above a dark box. It reads as placeholder clip art. "Turn left / Turn right / Reset view" are 44 px buttons for spinning a gem, a control nobody needs to buy diamonds.
- Decision: replace with a static product image (A6) and remove the view controls.
- Reason: product clarity, and less code on a purchase page.
- Spec: a 1:1 image, 480 px at ≥ 1024 and full width on a phone, AVIF/WebP with a 2× variant; the quantity tier visual (1/3/5/7 gems) chosen by amount, as now.
- P2 · effort S · assets A6 · backend no.

**UXPRO-005 · storefront · `/games/:slug/packages/:pack` · climb package · all**
- Evidence: `hub-package-item-order-1440-headed-sheet.png`.
- Problem: the same stairway diorama with two unlabelled emblems; the information sits in a text line under it ("Starting rank Epic V…").
- Decision: replace with the read-only rank ladder (UXPRO-020).
- P2 · effort S · depends on 020 · assets A1 · backend no.

**UXPRO-006 · storefront · `/` · featured offers, sell, reviews · Static/headless 1440**
- Evidence: `home-1440-static-headless-fullpage.jpg`.
- Problem: the "Sell your Mobile Legends account" art aperture renders as an empty bordered box until lazy art arrives. The phone chapter posters render as empty boxes with a broken-image glyph in full-page captures (`public-390-static-headless-sheet.png`).
- Decision: fix.
- Spec: reserve the box with a surface tint and the art's dominant colour (no glyph). Use `loading=lazy` with an explicit aspect-ratio, and `decoding=async`. Never show a broken-image icon; on error, hide the aperture.
- P2 · effort XS · backend no.
- Note: headless capture may not trigger lazy loading; verify in the live pane.

**UXPRO-007 · storefront · Static poster state · story, configurator, package · all**
- Evidence: the headless captures (Static tier): `home-1440-static-headless-fullpage.jpg`, `configurator-1440-static-poster.jpg`.
- Problem: with scenes Off or reduced motion, the story keeps its 60svh chapters around a sticky poster, so the same dead space remains. The configurator poster is 440 px of two faint shields.
- Decision: removed by UXPRO-002 and UXPRO-020. The replacements have no separate poster state: the 2D ladder **is** the reduced state.
- P2 · effort covered by 002/020.

### Storefront: configurator (beyond §4)

**UXPRO-010 · CLIMB-1** (P0), **UXPRO-011 · CLIMB-2** (P1), **UXPRO-012 · CLIMB-3** (P1), **UXPRO-013 · CLIMB-4** (P1), **UXPRO-014 · CLIMB-5** (P1), **UXPRO-015 · CLIMB-6** (P1), **UXPRO-016 · CLIMB-7** (P2), **UXPRO-017 · CLIMB-8** (P2), **UXPRO-018 · CLIMB-9** (P2), **UXPRO-019 · CLIMB-10** (P2).
- Evidence and repro in §4. All are covered by UXPRO-020.
- CLIMB-1 also needs a client-side fix even before the redesign: when current changes, if the target index ≤ the current index, clear the target and set the inline message. XS effort.

**UXPRO-020 · storefront · configurator and package · rank ladder · all**
- Decision: redesign (spec in §4).
- P1 · effort M · assets A1 · backend no.

**UXPRO-021 · storefront · configurator · Goal step, long form · 390**
- Evidence: `public-390-static-headless-sheet.png`, configurator column.
- Problem:
  - About 3,300 px of form on a phone.
  - "Earliest / Latest preferred completion (hours)" are free number fields with long legal-sounding help text.
  - Win-rate has five option cards plus numeric fields.
  - "How your information is shared" sits after Continue.
- Decision: fix with progressive disclosure.
- Spec:
  - Goal = ladder + play mode only, then Continue.
  - Move Region / Server / Lane & heroes / Win-rate / completion window into a "Preferences (optional)" disclosure. Mark the required ones (Region, Server) and keep them outside the disclosure, as two selects side by side ≥ 768 and stacked below.
  - Shorten help to one line each, e.g. "Where you usually play. We ask for your Zone ID after payment."
  - Replace the completion hours with a 3-option chip group (Any time / Within 3 days / Within 7 days) if the catalog allows; otherwise keep the numbers with the label "Finish within (hours)".
- P2 · effort M · backend no, if it maps onto existing fields; otherwise **needs catalog field change (admin data, not API)**.

**UXPRO-022 · storefront · configurator · phone sticky bar · 390**
- Evidence: `climb-390-light-headed-sheet.png`.
- Problem: the bar says "No estimate yet" plus Continue for the whole Goal step, and covers 72 px of the form. Continue is enabled while required fields are blank.
- Decision: fix.
- Spec: show the bar only once a complete estimate exists. Until then show an inline "Estimate appears when you choose ranks and stars" line under the ladder. Bar: 64 px with safe-area padding, the amount in Geist Mono 18 px champagne, and the button "Continue" at 44 px.
- P2 · effort S.

### Storefront: catalog, shop, accounts, pages

**UXPRO-030 · all apps · status pills · all lists**
- Evidence: `admin-orders-1440-static.jpg`, `booster-orders-1440.jpg`, `customer-390-static-sheet.png`.
- Problem: In progress, In queue, Awaiting payment, Quoted, On hold, Delivery processing and Needs information all use the same blue-grey pill with an hourglass. Only Submitted (amber) and Completed (green) differ. In the booster app every pill is neutral grey. Urgency is invisible.
- Decision: fix.
- Spec: four status families, each with colour + icon + word:
  - waiting on you: amber `#F2B544`, icon "hand", for Awaiting payment, Quoted (customer), Needs information;
  - in progress: blue `#7FB8FF`, icon "spinner-dots", for In queue, In progress, Delivery processing;
  - blocked: rose `#F07A7A`, icon "pause/alert", for On hold, Rejected, Failed;
  - done: green `#3FCB7E`, icon "check", for Completed;
  - ended: neutral, icon "dash", for Cancelled, Expired.
  The pill is 24 px tall with 12 px horizontal padding, 13 px/600 text, and a 12% tint background with the full-colour icon. Staff views keep the same families with their own wording.
- P1 · effort S · backend no.

**UXPRO-031 · storefront · `/orders` (customer) · list · all**
- Evidence: `customer-390-static-sheet.png` (Orders column).
- Problem: every card's title is "Mobile Legends". What was bought ("Legend to Mythic", "514 Diamonds") is small grey meta text, and the reference ID repeats.
- Decision: fix.
- Spec: title = order title or product (16 px/600), game as a 13 px secondary line with a 20 px game icon, status pill, next action as the one jade link, amount right-aligned in Geist Mono. Data: the order title is already used on the record page (the fixture provides a title), so check the list summary payload. If the summary lacks the title → **needs backend: add `title` to the order summary**.
- P1 · effort S.

**UXPRO-032 · storefront · `/orders/:id` · header · all**
- Evidence: `customer-order-0004-1440-static.jpg`.
- Problems:
  - The title is "Order 208636ff" (a hex ID) rather than the product.
  - "The goal: Mobile Legends → Mobile Legends" shows the game name where the ranks should be. Verify on real data; may be fixture.
  - "Latest update: Awaiting payment → In queue" sits on an order whose status is "In progress, 60%".
    - Re-checked on the corrected fixture (5304, backend action names, environment §11): both the goal line and this latest update are unchanged there.
    - Whether the fixture lacks the queued → in-progress event is unknown. The design point stands either way: "Latest update" shows a two-day-old payment status change instead of the newest activity, the booster's progress report ("Reported 3 wins tonight, +2 stars").
    - Spec: "Latest update" = the newest event of any kind the customer can see (status change, progress report, staff message), with the status-change chip only when the event is one.
  - "Refresh order" floats centred between the date and "Copy order reference".
- Decision: fix.
- Spec:
  - H1 = product title (28 px), with the ID in a mono meta line + copy icon button (24 px target, aria-label "Copy order reference").
  - The goal uses the rank recap component from UXPRO-020.
  - "Latest update" always shows the newest event.
  - Action row: right-aligned "Refresh" as a 40 px ghost icon button with a label.
- P1 (goal and latest-update correctness), P2 (layout) · effort S · backend no; the events ordering might be fixture.

**UXPRO-033 · storefront · `/games/:slug/shop` and `/shop/:id` · price meta · all**
- Evidence: `shop-item-1440-headed-gem-scene.jpg` ("For quantity 0.5"); shop list at 390.
- Problem: "For quantity 0.5" surfaces the supplier's quantity multiplier to customers (`shop/published-price.tsx`). "Sandbox product · simulated delivery" also shows on the customer page. Many product cards show the generic "P" placeholder art.
- Decision: fix.
- Spec: show "Price per pack" or nothing; show the quantity as a stepper labelled "Packs" with the resulting diamond total ("2 packs · 550 Diamonds"). Placeholder art: a tier-based diamond image (A6) instead of the logo.
- P2 · effort S · backend no.

**UXPRO-034 · storefront · `/accounts`, `/games/:slug/accounts` · listing cards · all**
- Evidence: `screenshots/misc-login-games-accounts-article-404-catalog-sheet.png` (column 3, 390): every listing shows the same key-art image.
- Problem: identical art across different accounts reads as fake. Probably partly the fixture (artwork endpoints serve repository images), but the design has no strong fallback.
- Decision: fix.
- Spec: card media = the listing's first screenshot. Without one: a generated card with the rank emblem (A1) and big tabular numbers for heroes and skins, never shared key art.
- P2 · effort S.

**UXPRO-035 · storefront · accounts pages · availability alert · all**
- Evidence: console 404 on `/accounts`, `/games/mobile-legends/accounts` and account details at every viewport (`GET /api/v1/games`), also noted in environment §5.
- Problem: the alert form calls a path that doesn't exist.
- Decision: fix (frontend should use `/api/v1/catalog/games`).
- P1 · effort XS · backend no (use the existing endpoint).

**UXPRO-036 · storefront · `/games/:slug` hub · service cards and FAQ · 1440**
- Evidence: `hub-package-item-order-1440-headed-sheet.png`.
- Problem: the hub's H1 block sits beside a short, wide hero picture; the service cards' art is small; the "Explore …" links are separate small links under each card.
- Decision: fix.
- Spec: per UXPRO-003 (whole-card links). Remove the separate "Explore" links.
- P2 · effort S.

**UXPRO-037 · storefront · customer `/login` · consent · all**
- Evidence: `screenshots/misc-login-games-accounts-article-404-catalog-sheet.png` (column 1); booster and admin share the pattern.
- Problem: "I accept the account terms" sits **below** the primary button. Users reach the button first and then see an error.
- Decision: fix.
- Spec: order = email field → consent checkbox (with the terms link) → primary button. The checkbox has a 24 px box and a 44 px row hit area.
- P1 · effort XS.

**UXPRO-038 · storefront · story on phone · Light · 390**
- Evidence: `home-390-light-headed-story-sheet.png`.
- Problem: chapter pictures sit exactly between chapters, so their ownership is ambiguous.
- Decision: removed by UXPRO-002.

### Staff sign-in (booster and admin)

**UXPRO-040 · booster/admin · `/booster/login`, `/admin/login` · all states · all**
- Evidence: `booster-login-1440-art.png`, `booster-login-1440-loading.jpg`.
- Problem: a 420 px fantasy castle (with "PLAYORA" on its gate) beside a work sign-in. It loads late (a dark blurred placeholder first), and the art box and form card aren't aligned at the top (art top about 108 px, card top about 48 px at 1440).
- Decision: remove the art.
- Spec: a centred 440 px card on the ground colour, logo + "Booster workspace" wordmark above. No imagery.
- P2 · effort XS.

**UXPRO-041 · booster/admin · login · empty submit · 1440**
- Evidence: the pane screenshot (`booster-login` flow; inline "Complete this field." plus a summary under the button, "Check the highlighted fields. • Work email address: Complete this field.").
- Problem: one-field form, two error messages. The summary sits **below** the button and pushes the consent checkbox down. "Complete this field." is generic.
- Decision: fix.
- Spec: single-field forms show only the inline error, "Enter your work email". Use an error summary only for forms with 3 or more fields, placed **above** the fields and focused on submit.
- P2 · effort XS.

**UXPRO-042 · booster/admin · login · authenticator step and routes · 1440**
- Evidence: the pane screenshot. The heading "Verify authenticator" has a focus rectangle exactly like an input box, and "Today" in the booster shows the same box.
- Problem:
  - Programmatic focus on headings renders a visible ring that looks like a text field. Users click it.
  - "Sign out" is the first, prominent control above the code field.
- Decision: fix.
- Spec:
  - Programmatically focused headings (`tabindex=-1`) get `outline: none` when focused by script, since the focus ring is for keyboard-focused controls. On the authenticator step, move focus to the code input instead.
  - "Sign out" becomes a text link under the card ("Not you? Sign out").
- P1 · effort XS.

### Booster app

**UXPRO-050 · booster · `/booster/orders`, `/booster`, `/booster/earnings` · cards · all**
- Evidence: `booster-orders-1440.jpg`, `booster-390-sheet.png`.
- Problem: titles show the raw service key "Mobile Legends · rank_boost". The rank route a booster needs (Legend II ★3 → Mythic ★0) is missing from the card. Every card has 3 underlined jade links (title, assignment, pay).
- Decision: fix.
- Spec:
  - Title = the human service name plus the route: "Legend II ★3 → Mythic", 16 px/600.
  - Meta line: game · play mode · "Assignment 208636ff" in mono 13 px.
  - Status pill (UXPRO-030), progress bar 6 px with the % label, next session.
  - One whole-card link. The pay amount is champagne text, not a link.
  - Service key → label mapping from the catalog.
- P1 · effort S · backend no (route = the order answers already shown on the record).

**UXPRO-051 · booster · `/booster/calendar` · availability windows · all**
- Evidence: `booster-390-sheet.png` (calendar).
- Problem: "Remove window" is a solid jade primary button, repeated per row. That's a destructive action styled as the main action.
- Decision: fix.
- Spec: a 40 px secondary button, rose text, with a confirm popover ("Remove this window? Sessions already confirmed stay."). One primary per screen: "Add availability".
- P1 · effort XS.

**UXPRO-052 · booster · `/booster` Today · layout · 1440**
- Evidence: the pane screenshot "Today".
- Problem:
  - Content is a 620 px column with about 600 px empty on the right.
  - The "Needs you" items lead with instructions ("Open it to see whether you can start.") instead of identity.
  - Dates mix 12 h and 24 h in the same card ("04:09 AM GMT+7" vs "21:20").
- Decision: fix.
- Spec:
  - Two columns at ≥ 1200: "Needs you" (left, 2/3) and "Next session + Pay" (right, 1/3).
  - Item = route title + status pill + action button.
  - One date format everywhere: locale-aware, 24 h if the locale is 24 h, with the time zone shown once at the section level.
- P2 · effort S.

**UXPRO-053 · booster · wallet and earnings · copy**
- Problem: "Already excluded from available earnings", "Accepted work earnings enter your wallet after staff approve a separate release." Accurate, but dense.
- Decision: fix.
- Spec: one-line explanations under each number ("Held until your withdrawal is sent"). Long rules go behind an "How pay works" disclosure.
- P2 · effort XS.

### Admin app

**UXPRO-060 · admin · all pages · sidebar · 1440×900 and 1024×768**
- Evidence: `admin-overview-1440-static.jpg`, `admin-orders-1440-static.jpg`. "Suppliers" is cut off behind the "Collapse sidebar" bar at 900 px tall. Finance, Refunds, Reports, Jobs, Media, Content, News, Reviews, Submissions, Accounts, Wanted, Alerts and Privacy sit in a hidden inner scroll.
- Problem: more than half the modules are invisible at a common laptop height, with no scroll cue.
- Decision: fix.
- Spec:
  - Group into 6 collapsible sections (Work, People, Money, Catalog & shop, Content, System), each section header 32 px.
  - Show only the group of the current page expanded.
  - Item height 36 px (from 40).
  - Pin "Collapse sidebar" as a 32 px icon button in the header, not a bar.
  - The nav list scrolls with a top/bottom fade when it overflows.
  - Keep ⌘K "Find a module" (good).
- P1 · effort S.

**UXPRO-061 · admin · `/admin` overview · KPI tiles and links · 1440**
- Evidence: `admin-overview-1440-static.jpg`.
- Problems:
  - Ten tiles in two rows mix two different kinds: counts by queue, and single orders with descriptions. Labels wrap to three lines. Five tiles had the same label in the fixture (fixture).
  - "Open the complete order queue", "Open staff calendars" and "Inspect and recover background tasks" are styled as plain body text and don't look clickable.
  - Four outlined buttons in a row have equal weight.
- Decision: redesign the overview.
- Spec:
  - Row 1: 4 KPI tiles (Needs quote, Needs assignment, Payments to check, Withdrawals to send), each with a 32 px number in Geist Mono, a one-line label, an age line ("oldest 2 d"), and the whole tile a link.
  - Row 2: two lists ("Oldest requests", "Next sessions"), max 5 rows each, with a "View all" link styled as a link (jade, underline on hover).
  - Background tasks: a rose alert banner only when failures exist.
- P1 · effort M · backend no.

**UXPRO-062 · admin · `/admin/orders` and other tables · identity columns · 1440**
- Evidence: `admin-orders-1440-static.jpg`.
- Problems:
  - The Customer and Assigned booster columns show 8-character UUID prefixes ("c0ffee00", "5eed9f53"). Staff can't recognise people.
  - The table is an inner-scroll box: rows 17–24 are hidden under the fold of a fixed-height container, while the page itself has room.
- Decision: fix.
- Spec:
  - Show the display name (and an email on hover or tooltip, keyboard reachable). If the order summary lacks names → **needs backend: add `customer_name` and `assigned_name` to the admin order summary**.
  - The table grows with the page; sticky header row; no inner scroll.
- P1 · effort S.

**UXPRO-063 · admin · editors < 768 · lock · 390**
- Evidence: the catalog at 390 ("Use a larger screen for editing.").
- Assessment: acceptable. Keep. Make the message a full card with an icon and "Open on a computer" text, and keep read-only lists usable.
- P2 · effort XS.

### Cross-cutting

**UXPRO-070 · all · links styled as text**
- Several "next step" links are body-coloured with no underline: admin overview links (061), and "View assignment 5eedee64" in booster Today.
- Decision: fix. Every link is jade, or has an underline when it's in body copy.
- P1 · effort XS.

**UXPRO-071 · all · dates and time zones**
- Formats are inconsistent ("Nov 1, 2026, 04:09 AM GMT+7", "Nov 11, 2026, 21:20", "13 Nov, 14:05 · 2 days ago").
- This finding is about the product's own display formats only (environment §5). The fixture's random date values, including windows that end before they start, aren't part of any finding in this review.
- Decision: fix. One formatter: relative time for anything under 7 days ("2 days ago", with the absolute date in `title` and `aria-label`), then "13 Nov 2026, 14:05". The time zone is shown once per section.
- P2 · effort S.

**UXPRO-072 · all · performance · 3D removal benefit**
- Measured transfer (§2 point 5): 1.86 MB home transfer at 1440 DPR 2 versus 0.57 MB on the phone Light tier.
- Decision: implementing 002/020 removes `three.*` (122 KB gz JS) and all diorama layers from the storefront. The optional emblem tokens load only on the configurator, only on Full.
- P1 · effort covered.

**UXPRO-073 · storefront and booster · wallet chip · header**
- Evidence: all signed-in screens.
- Assessment: "USD 65.61 cash · USD 10.00 credit" in champagne is clear on desktop; on a phone it collapses to "USD 75.61", which mixes cash and credit. Keep desktop as is. On a phone show the cash amount only, with a credit dot indicator, and open a popover with the split on tap.
- P2 · effort XS.

**UXPRO-074 · storefront · `/account`, `/account/wallet` · error scenario · 390**
- Evidence: `screenshots/states-error-390-empty-admin-1440-sheet.png`.
- What's good, and should be kept: every list shows a rose inline error plus "Try again", and the layout doesn't collapse.
- Problems:
  - The overview error says "send support this code: unavailable". The raw API code reads as a word, not a reference.
  - On the wallet error, "Top up" stays a solid jade primary while the balance failed to load.
- Decision: fix.
- Spec:
  - Show a copyable reference only when it's a real request ID ("Reference 7F3K-…"); otherwise "Try again, or message support."
  - While the wallet errors, demote "Top up" to secondary, and keep "Try again" as the single primary.
- P2 · effort XS · backend no.

**UXPRO-075 · storefront · `/games/:slug/boosting` · Climb preview aside · 1024**
- Evidence: `screenshots/boosting-list-1024-static-preview-clipped.jpg` (Static, headless).
- Problems:
  - The sticky "Climb preview" aside's target emblem and label ("Mythical Immortal") are cut off at the right viewport edge.
  - With nothing hovered, the preview shows "Warrior III to Mythical Immortal", a climb no package offers.
  - The package art tiles aren't links; only the small "View package" text is.
- Decision: remove the aside (the package cards already show their climb) and make each package card one link.
- Spec: packages in a 3-up grid at ≥ 1024 and 2-up at 768. The card = emblem pair tile, title, price, delivery estimate, with the whole card the link. Hover: border to jade 40%, 200 ms.
- P2 · effort S · backend no.

**UXPRO-076 · storefront · `/` hero and `/games/:slug/shop` · 768**
- Evidence: `screenshots/sheet-768-static.png`.
- Problems:
  - At 768 the home H1 wraps to six lines in a narrow column beside the picture.
  - The shop grid is two columns of 220 px square tiles that are mostly an empty placeholder or a big number, so about two products show per screen.
- Decision: fix.
- Spec:
  - Hero at 768–1023: stack the picture above the text at 16:9 (or no picture), with the H1 at 40 px across the full width, three lines maximum.
  - Shop: 3 columns at ≥ 768 and 4 at ≥ 1200. Card media 4:3 (not 1:1); amount in Geist Mono 28 px; price and delivery on one line.
- P2 · effort S · assets A6.

**UXPRO-077 · admin · `/admin/orders` and other wide tables · 768**
- Evidence: `screenshots/sheet-768-static.png` (last column).
- Problem: the Status column is cut off at the right (pills truncated "Awaiting pay…"), and the table gives no sign that it scrolls sideways.
- Decision: fix.
- Spec: below 1024, wide tables switch to a card list (title, status pill, total, updated). Alternatively, keep the table with the first column sticky and a right-edge fade showing it scrolls; pills never truncate.
- P2 · effort S.

**UXPRO-078 · storefront · package and configurator review dialog, order recaps · all**
- Evidence: `screenshots/package-review-dialog-1440-pane.jpg` (built-in pane, static judgement; the first capture was mid opening fade, and the settled dialog is opaque). It shows "Goal: Epic II, 1 stars → Mythic, 1 stars".
- What's good, and should be kept: the dialog's structure (what you're buying → your details → what happens next → terms → sticky footer with the champagne total and one primary "Continue to payment").
- Problem: singular/plural agreement in unit copy.
- Decision: fix with `Intl.PluralRules` ("1 star", "2 stars", "0 stars"). Better still, use the rank recap format "Epic II ★1 → Mythic ★1" from UXPRO-020.
- P2 · effort XS.

**UXPRO-079 · storefront and booster/admin · `/account/security` · authenticator setup dialog · 1440**
- Evidence: `screenshots/mfa-setup-dialog-1440-pane.jpg`.
- What's good, and should be kept: a large QR code on white, the setup key behind a disclosure, the expiry stated, and the code input with `inputmode=numeric` and `autocomplete=one-time-code`.
- Problem: inverted action hierarchy. "Enable authenticator", the dialog's purpose, is an outlined secondary button, while "Cancel setup" is jade text.
- Decision: fix.
- Spec: "Enable authenticator" is the primary jade button, full width, 48 px, disabled styling until 6 digits are entered, with Enter submitting. "Cancel setup" is a neutral text button beneath it.
- P2 · effort XS.

**UXPRO-080 · storefront · `/orders/:id/payment` (payment moment), `/orders/:id/progress` (completed moment) · 1440**
- Evidence:
  - `screenshots/order-moments-1440-headless-gpu-sheet.png` and `order-moments-1440-headless-gpu.json`. Corrected fixture on 5304, Maya, orders …05 and …07. **Headless GPU (checks passed)**: rAF 121 in 2 s, timeline +1000 ms, IntersectionObserver on `.moment-region` fired, canvas on ANGLE Metal M4 Pro, context not lost.
  - In a first run with the IntersectionObserver aimed at the H1, the check didn't pass and no canvas mounted, because the region was never scrolled into view. I don't count that run as motion evidence; it does show the placement problem.
- What happens:
  - A 280 px tall, about 21:9 strip of the snowy castle-bridge picture, with a rank emblem in a ring and jade dashes running along the bridge.
  - The payment moment plays about 3.2 s (the emblem fades out and back in); the completed moment about 2.4 s (the dashes travel to the emblem).
  - "Skip animation" shows while it plays.
- Problems:
  - **Placement.** The region starts at 1,316 px (payment) and 1,609 px (completed) on a 900 px screen. It's below the receipt or below "Shared chat and proof", and it plays only once scrolled into view. The confirmation the customer actually reads ("Paid USD 48.00 from your wallet") is at the top and is already clear. On the completed page the strip sits between the chat notice and "Your purchase review", out of context.
  - **Meaning.** A fantasy castle and one emblem say nothing about a payment. For a completed boost the emblem isn't labelled as the reached rank.
  - It's the same off-product art language as the story (§1).
- Decision: remove the moment regions. Put the confirmation inside the top status card.
- Spec:
  - On the first view after a server-confirmed transition (the same gating as `moment-state.ts`), the status card's check icon scales 0.6 → 1 over 200 ms `cubic-bezier(0.2,0,0,1)` and its border flashes jade 40% → 0 over 600 ms. The text reads "Payment received. We're assigning a booster." or "Boost completed: Legend V reached."
  - For a completed boost, show the rank recap from UXPRO-020 in that card (From → To, with the reached end highlighted).
  - Reduced motion: no scale or flash; the text is still shown. Plays once per order (keep the existing played flag).
  - Removes `scene-moment` and its posters from the order page.
- P2 · effort S · assets none (A1 emblems for the recap) · backend no.

---

## 6. Coverage (honest)

Legend:
- **C** = captured headless (Static tier), full page, at that viewport, with status, console and horizontal-overflow checked automatically.
- **I** = I looked at the capture myself.
- **L** = live run (headed real GPU, or the built-in pane where stated).
- **–** = not checked.

Automated result across all captures: **no horizontal overflow on any route at any viewport** (`measurements/bulk-results/*.json`, 632 visits; capture script `measurements/capture.mjs`). Console errors only on the accounts pages (`GET /api/v1/games` 404, UXPRO-035) and the intentional 404 routes.

| App / route | 1440 | 1024 | 768 | 390 | States seen |
|---|---|---|---|---|---|
| storefront `/` | C I L | C L | C | C I L | rich; Full and Light live; Static poster |
| `/games` | C I | C | C | C I | rich |
| `/games/mobile-legends` (hub) | C L(hover) | C | C | C I | rich, hover portal |
| `/games/dota-2` (all-off placeholder) | C | C | C | C | captured only |
| `/games/no-such-game`, `/no-such-page` | C | C | C | C I | 404 |
| `/games/…/boosting` | C | C | C | C I | rich |
| `/games/…/boosting/custom` | C I L | C | C | C I L | Goal, Details, invalid ranks, Static poster |
| `/games/…/packages/epic_to_legend`, `package_1` | C L | C | C | C | live package scene |
| `/games/…/reviews` | C | C | C | C | captured only |
| `/games/…/news`, 2 articles | C I(article) | C | C | C | |
| `/games/…/shop`, 2 products | C L(item) | C | C | C I | live item scene |
| `/accounts`, game accounts, 2 listings | C | C | C | C I | console 404 |
| `/terms`, `/policies/privacy`, `/policies/refunds` | C | C | C | C | captured only |
| `/how-it-works`, `/contact`, `/availability/unsubscribe` | C | C | C | C | captured only |
| `/login` (customer) | C | C | C | C I | signed out |
| `/orders` signed out | C | C | C | C | |
| customer (Maya) `/account` + 5 settings views | C | C | C | C I(overview) | rich |
| `/account/wallet` | C | C | C | C I | rich |
| `/orders` | C | C | C | C I | rich |
| `/orders/:id` ×4 (…02 quoted, …04 in progress, …07 completed, …08 shop) | C I(…04) L(…02, …07) | C | C | C I(…02) | 8100: moment not triggered; 5304: payment (…05) and completed (…07) moments seen as headless GPU, 1440 only (UXPRO-080) |
| `/support` + 6 threads | C | C | C | C I(1 thread) | |
| `/favorites`, `/availability`, `/notifications`, `/privacy` | C | C | C | C | captured only |
| `/reviews` + 4 records | C | C | C | C | captured only |
| `/sell`, `/sell/new`, `/sell/new?slug=`, 5 submissions | C | C | C | C I(new) | |
| new customer, 10 routes | C | C | C | C | empty data, captured only |
| admin (owner), 62 routes incl. 10 finance views, editors, details | C I(overview, orders; 4 more at sheet resolution) | C | C | C I(catalog) | rich; empty scenario captured in the background run (see below) |
| booster, 20 routes | C I(orders, Today in pane) | C | C | C I(6 routes) | rich |
| booster sign-in, real UI | L (pane: empty error, code, authenticator) | – | – | – | |

**Not checked, and why**
- **Motion in the built-in pane.** The pane was hidden for the whole session (§0). The headed real-GPU runs replace it, labelled.
- **Most routes at 768 and 1024 were captured but not inspected individually.** The automated overflow, console and status checks passed for all of them. Inspected after the first report:
  - at 768: home, hub, configurator, shop, customer order …04 and admin orders (`sheet-768-static.png`);
  - at 1024: home, boosting list, game accounts, customer account, admin overview and booster order …04 (`sheet-1024-static.png`).
  These led to UXPRO-075 to 077.
- **Dialogs.** Opened later: the package purchase review dialog and the authenticator setup dialog (UXPRO-078, 079). Not opened: the action-verification modal, recovery codes, the "Price & selections" sheet, and the sell-account stepped dialog beyond step 1.
- **Error, empty and slow scenarios.** Partly covered:
  - error: customer `/account`, `/orders`, `/account/wallet` and `/support` at 390 inspected (UXPRO-074); other customer routes captured only;
  - empty: admin overview and orders at 1440 inspected ("No orders yet" is fine); other admin routes captured only;
  - slow (4 s): capture still running when this report was written, so not inspected.
  That's a gap for the next round.
- **The order moment scene.** Reviewed later on 5304 at 1440 only (UXPRO-080). Not seen: the request moment (…01), and the moments at 1024, 768 and 390.
- **Admin and owner real-UI sign-in.** Shortcut only.
- **Real devices and screen readers.** None.
