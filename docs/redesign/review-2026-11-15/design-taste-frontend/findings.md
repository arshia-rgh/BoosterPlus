# design-taste-frontend review: findings (15 November 2026)

Reviewer: design-taste-frontend (tasteskill 2.5.1). Host `taste.localhost`, built-in browser, production build at `427ba50f` against the fixture API. Read-only; nothing outside this folder was changed.

## 0. How this review ran, and its limits (read first)

- **Storefront 5301 and admin 5302 were down at the start.** Only the fixture API and booster 5303 were listening. I reported it to the parent; both came back about 15 minutes later.
- **The browser pane stayed hidden for the whole session.** `tabs_context` reported "Browser pane is currently hidden" on every check, and I asked the parent once to have the owner show it. With a hidden pane the page runs as a background page: requestAnimationFrame is throttled, and scenes, lazy images and scroll-driven updates lag by seconds. So:
  - **I did not judge motion, frame rate, jank, easing or scroll-speed behaviour.** Nothing in this file claims a timing, frame-rate or smoothness result. Every motion item is listed under "not checked" in §6.
  - Screenshots are **final frames after waiting** (3–6 s). Composition, framing, layout and content are valid evidence. Anything that might be a throttling artefact is marked **"verify with a visible pane"** and given verdict PLAUSIBLE instead of CONFIRMED.
  - **Second attempt, after the parent's check.** rAF counted 241 frames in 2 s with `visibilityState` "visible", but the page was still not rendering:
    - `document.timeline.currentTime` stayed at 0 after 51 s;
    - the one-shot CSS entrance animations stayed "running" at time 0;
    - an IntersectionObserver never fired;
    - so the Stage never requested the scene host, and no canvas mounted on a fresh load of `/`.

    The motion pass was stopped again. This frozen animation clock also explains `home-hero-1440-firstpaint-hidden-pane.jpg`, where the hero text is missing. That capture is an environment artefact, not a finding.
  - **Third attempt: headless GPU (checks passed)**, per environment §10.
    - **Setup:** Playwright 1.63 Chromium (chromium-1243), new headless mode, `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, DPR 2 (DPR 3 for phone).
    - **Every run recorded the four §6 checks and the renderer:** rAF 115–122 frames in 2 s, `document.timeline` advanced 2,017 ms, the test IntersectionObserver fired, the canvas mounted, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`, tier "full" at ≥ 1024.
    - Headless rAF runs at a steady 60 Hz (16.7 ms), so pacing numbers are measured against 16.7 ms.
    - Natural trackpad scrolling was not reproduced; that still waits for the pane turn.
    - **Records:**
      - scripts: `measurements/motion.mjs`, `measurements/extra.mjs`;
      - results: `motion/results/*.json`, `motion/motion-extra.json`;
      - frames: `motion/*.png|jpg`;
      - the story run recorded as video: `motion/video/story-run-1440-headless-gpu.webm`.
    - Motion findings are marked "headless GPU (checks passed)".
  - Tier was checked on each scene page: `data-tier="full"` at 1440 and 1024, live `<canvas>` present (WebGL 2, hardware). At 390 the configurator ran Light (canvas 442×250). Static was reviewed deliberately with "Animated scenes: Off".
- **Viewports.** Deep pass at 1440×900 DPR 2. Sample pass at 1024×768 (home, story, hub) and 390×844 (home, configurator). **768×1024 was not reached.** See the coverage table in §6.
- **Fixture data, not product defects** (excluded from findings): the two booster wallet endpoints disagree (`/booster/wallet/balance` and `/booster/wallet` return different amounts), every account listing uses the same image, news articles have no artwork, "Google sign-in is currently unavailable", "Sandbox product · simulated delivery", and repeated identical admin KPI titles.
- Kind, in the skill's terms: PLAYORA sells boosting, accounts and top-ups to players of one game. I classify it as **page type `software`, site-kind `gaming`**. Effects and one scene are allowed, but the subject that must lead is **the product itself**: the rank climb, the price, the live order. A painting is not the subject.

## 1. Overall verdict on the visual identity: EVOLVE

**Keep**
- The dark green-black ground, the jade action colour and champagne reserved for money. That colour logic is the best thing in the system and reads as a fintech-grade marketplace.
- Playora Sans as the display face. The hero h1 at about 88 px with tight tracking is strong.
- The PLAYORA wordmark.
- The admin data screens: dense tables, status pills with icons, champagne totals.
- The account detail purchase summary (base + 5% fee = total, one primary button).

**Replace**
- **The art direction.** Every large picture is generic AI fantasy painting: a winged angel, a cathedral stair with archers, a treasure chest, a line-up of knights, a world map, a stormy mountain stair, a snowy bridge, and a castle with a cloaked traveller on all three sign-in pages. None of it is PLAYORA's product, and none of it is recognisably the game being sold. It reads as mood art, which the skill rejects ("the hero is the work, not a mood").
- **The picture-in-a-rounded-card composition.** On the hero, hub, story, configurator and package pages a framed painting sits beside text. The result is a scrapbook, not a world.

**Proposed direction: "Ranked"**

The product's own material is the imagery: rank emblems, the climb, prices and the live order. One full-bleed key-art moment sits in the hero only.

- **Palette.** These are tokens, not a gradient system. Never violet.

  | Token | Value | Use |
  |---|---|---|
  | `--ground` | `#07110E` | page |
  | `--surface` | `#0D1915` | panels |
  | `--surface-2` | `#122019` | raised and hover |
  | `--line` | `#1E3229` | rules and borders, 1 px |
  | `--text` | `#EEF3EC` | primary text |
  | `--muted` | `#9DB0A5` | secondary text, ≥ 4.5:1 on ground |
  | `--jade` | `#5EE0A0` | actions, selection, the lit climb |
  | `--jade-ink` | `#06231A` | text on jade |
  | `--champagne` | `#E8C987` | money values only |
  | `--amber` | `#F2B45A` | your move |
  | `--rose` | `#F07A6E` | failed or blocked |
  | `--sky` | `#7FB8E6` | PLAYORA's move |

  `--sky` replaces the violet now used for "PLAYORA's move" in the list status pills.
- **Type.**
  - Playora Sans for everything.
    - Display: 72/64/48 px at 1440 (`clamp(40px, 6vw, 88px)` for the hero only), weight 600, tracking −0.02em, line-height 1.02.
    - Body: 16/1.55.
    - Small: 14/1.45.
  - Tabular numerals (`font-variant-numeric: tabular-nums`) on every price, star count and balance.
  - Workspace and admin h1 at 32 px, not display size (see TASTE-020).
- **Imagery.**
  1. The hero gets one owner-owned, full-bleed key art (assets A1/A2), edge to edge behind the headline, with a scrim from the left.
  2. Product pages show the product: rank emblems, diamond and pass renders (A3), account screenshots.
  3. News gets designed covers (A4).
  4. No paintings inside cards on purchase or configuration pages.
- **Motion language.** The skill's layer:
  - The hero enters once on load: headline 700 ms `cubic-bezier(.16,1,.3,1)`, staggered 60 ms per line; art fades 0→1 over 900 ms.
  - Hover: linked cards lift 2 px over 160 ms; photos zoom 1.03 inside their frame over 400 ms; buttons darken on hover and press to `scale(.98)`.
  - Exactly one dealt moment per long page: the pinned three-chapter product story (§2). Nothing else moves with scroll.
  - Anything over 5 s gets a visible pause control. Reduced motion means no movement at all.
- **3D role.** WebGL only in the hero, as the page's one effect, and optionally as the shop item viewer if the owner supplies real meshes. The home story and the configurator rank stage become DOM/SVG (§2, §4). This removes the shared renderer from purchase flows.

## 2. Owner finding 1: the storyline and 3D

**What is wrong.** Evidence: `screenshots/story-01…07`, `story-06b`, `story-1024-*`, `home-story-390-*`.

1. **It is a slideshow of seven unrelated paintings.** The sequence is angel → stair with archers → chest → knights → world map → stormy stair → snowy bridge. Each sits in a framed portrait card on the right while a short paragraph sits on the left. None of the pictures shows anything PLAYORA does: no price, no rank change, no order, no booster.
2. **The 3D adds nothing a still could not.** The in-flight parallax was removed on 14 November to hide layer seams, so a flight is a zoom plus a dissolve. Mid-scroll you see a double exposure of two paintings (`story-01-arrival-to-boost-double-exposure-1440.jpg`).
3. **It repeats the hero.** The hero already lists Boosting, Shop, Accounts and News with one-line descriptions. The story lists the same four services again over about 3.5 screens. The six chapters are each `min-block-size: 60svh` of mostly empty dark ground, with 14 px body text.
4. **Emblems are stickers.** Rank emblems are flat discs laid on painted stairs. In the Climb chapter at 1440, a one-rank climb (Epic → Legend) shows two emblems about 20 px wide that overlap (`story-06b-climb-emblems-tiny-overlapping-1440.png`). The Climb picture is square, so it is letterboxed inside the portrait stage with a visible inner frame, unlike the other six chapters.
5. **Bugs observed** (each with a finding below): in-flight magnification breaks the picture up (TASTE-049); fast scrolling causes 62–73 ms long tasks (TASTE-048); on Static the Climb frame is empty, then shows a second emblem pair (TASTE-006); the Handoff "How buying works" chapter puts two rank emblems on a snowy bridge, which has nothing to do with paying.

**What should replace it.** Decision: **REPLACE**, as a DOM product story. Specification in TASTE-002. In short, three chapters pinned inside one section 300 svh tall, each showing **the real product UI** in one `app-frame`:
1. "Pick your climb": the rank ladder from §4, with an emblem pair and a live price.
2. "Watch it happen": an order tracker with the progress bar, a booster message and a status pill.
3. "Done, with proof": the completed state, a screenshot proof thumbnail and a wallet receipt.

Text stays still. Only the frame's content changes, by opacity and transform. The game world appears once, full-bleed, in the hero.

## 3. Owner finding 2: scroll-driven video, measured fresh

**Method.** I rendered a 19 s, 24 fps (456-frame) parallax push-in story from the shipped layer cuts: far, mid and near at 2048–2560 px wide, at different zoom rates, dissolving between the seven pictures. I encoded and decoded it with WebCodecs in the built-in browser (Chromium, Apple M4 Pro, hardware). For each run I measured bytes, RGB PSNR on every 19th frame against the source render, and decode time per frame. Raw data: `measurements/scroll-video-results.json`; script: `measurements/vidbench.js`.

Caveats:
- WebCodecs encoders are realtime-tuned. Offline x264 slow or SVT-AV1 two-pass usually needs about 0.5–0.7× these bytes for the same PSNR. The "offline estimate" column applies that factor; it is an estimate, not a measurement.
- This content is a flat 2.5D parallax. Truly cinematic rendered motion compresses 1.5–3× worse.

| Option | Size for the whole story (measured → offline estimate) | Quality | Scrubbing / mobile | Data-driven ranks | Accessibility / loading |
|---|---|---|---|---|---|
| **Current WebGL** (7 dioramas) | 0.61 MB at DPR 1, 0.87 MB on Retina (history, `THREEJS_SMOOTH`) | Sharp at rest; soft when the camera zooms into a picture (TASTE-031); double exposure in flight | Full tier only at ≥ 1024 px; posters below. Scrubbing is exact | Yes (emblems) | Posters exist; scene code is heavy; restored-scroll bug (TASTE-004) |
| **Scroll video, keyframe every 12 frames, 1080p** | AV1 11.2 MB / H.264 12.1 MB → **≈ 6–8 MB** | PSNR 36.7 / 35.4 dB mean, 32.7 / 29.3 min: visibly soft in fine painted detail | Arbitrary seek decodes up to 11 frames: measured p50 ≈ 14 ms, worst ≈ 26 ms at 1080p on an M4. That already exceeds a 16.7 ms frame; a mid phone is 3–5× slower. iOS Safari `currentTime` scrubbing is notoriously steppy | No: the ranks are fixed in the pixels | Needs a poster, preload and reduced-motion handling; large first-load cost |
| Scroll video, keyframe every 12, 720p | AV1 6.4 / H.264 6.1 / VP9 8.5 MB → **≈ 3.5–5 MB** | 33.7 / 32.6 / 35.0 dB: soft, with banding in skies | Seek p50 ≈ 7 ms | No | As above |
| Scroll video, keyframe every 6 frames, 720p | 9.8–20.4 MB | 33.8–38.0 dB | Seek p50 ≈ 4–5 ms | No | Heavy |
| Scroll video, every frame a keyframe, 720p | 71–186 MB | ≈ 40 dB | Instant seek | No | Unshippable |
| Phone portrait 720×1280, keyframe every 12 | AV1 5.6 MB / H.264 6.0 MB → **≈ 3–4 MB** | 36.3 / 34.9 dB | AV1 decodes at 1.2 ms/frame; H.264 at this size fell to 43 ms/frame in this browser (a software fallback) | No | Heavy on mobile data |
| Image sequence (AVIF 1280 px wide, ≈ 60–90 KB per frame) | 456 frames ≈ **27–41 MB**; 12 fps at 960 px ≈ 7–10 MB | Good per frame | Smooth scrubbing once loaded; huge preload | No | Unshippable at this length |
| Video plus canvas or DOM overlay for emblems | Video as above (≈ 4–8 MB) plus about 30 KB of sprite | As the video | As the video | Partly: the overlay must track the camera in the video for every aspect ratio; brittle | As the video |
| **Hybrid (recommended):** one time-driven hero clip, not scrubbed (6 s, AV1 + H.264, keyframe every 48 frames), plus a DOM product story | Clip ≈ 6.15 MB measured for 19 s at 1080p (keyframe every 48) → **≈ 1.2–1.5 MB for 6 s offline** (H.264 fallback ≈ 1.8 MB; phone ≈ 0.7 MB); story ≈ 0.1 MB of UI plus the existing emblem sprite | Clip ≈ 36 dB at that budget, fine for motion; UI is pixel-sharp | Native playback, no seeking; plays once, then holds the last frame | **Yes**: the story is real UI fed by real data | Poster frame; `prefers-reduced-motion` shows the poster; Pause control; no 3D needed in the story |
| No 3D story (DOM only, hero still) | ≈ 0.1 MB plus a hero image ≈ 250–350 KB | Sharp | Perfect | Yes | Best |

**Recommendation: do not scrub video for the story.** For a 19 s story it costs 7–14× the bytes of the current WebGL (about 6–8 MB versus 0.6–0.9 MB) at visibly lower quality. Seeking costs about a frame budget on an M4, it is unreliable on iOS Safari, and it cannot show the customer's actual ranks or prices. The earlier rejection holds on fresh numbers, and for a second reason the earlier test did not weigh: **the content itself is the problem.** No encoding fixes a slideshow of unrelated paintings.

Ship the hybrid:
1. The hero is a short, owner-supplied cinematic clip (A2) or a still key art (A1), time-driven, with a poster and a Pause control.
2. The story is the DOM product story (TASTE-002).
3. If the owner still wants a scroll-scrubbed cinematic, the only defensible form is ≤ 6 s, 960×540 on desktop, AV1 + H.264, a keyframe every 6 frames, ≈ 1.5–2.5 MB, with no data shown in it. Shot list in `assets.md` A7.

## 4. Owner finding 3: the configurator rank stage ("Climb")

**Setup for every reproduction:**
- Browser: built-in browser (Chromium), `http://taste.localhost:5301/games/mobile-legends/boosting/custom`, signed in as Maya, "Animated scenes: On".
- Viewport: 1440×900 DPR 2 (Full tier) unless stated; 390×844 (Light) where marked.
- The pane was hidden, so final frames only (see §0).

| ID | Bug | Steps | Evidence | Verdict |
|---|---|---|---|---|
| CLIMB-1 | **An invalid target stays selected.** Raising the current rank above the chosen target leaves the old target checked and enabled; the next family up (Mythical Honor) is disabled. The summary reads "From Mythical Glory to Mythic." No message appears until the server rejects it on Continue. | 1. Current = Epic. 2. Target = Mythic. 3. Current = Mythical Glory. | `climb-09-stale-target-below-current-checked-1440.jpg`. Cause: `RankPicker` computes `below = !checked && isBelow(item)` in `catalog/rank-goal-fields.tsx` (around line 444), so the checked card is exempt from the floor. | CONFIRMED |
| CLIMB-2 | **The stage silently drops the target** when the climb is invalid: only the current emblem stays, and the camera pulls back to the whole mountain. The stage gives no explanation. | Same as CLIMB-1, then look at the stage. | `climb-08-current-above-target-target-vanishes-1440.jpg`; `selectionFor()` sets `target = model.valid ? model.target : undefined` in `scenes/scene-ascent.ts`. | CONFIRMED |
| CLIMB-3 | **A zero-length climb is accepted.** Current Mythical Glory 50 stars and target Mythical Glory 50 stars gives no inline error; the summary reads "From Mythical Glory, 50 stars to Mythical Glory, 50 stars." | Current = Mythical Glory; drag the target emblem down onto the current one (the target becomes Mythical Glory); press "Decrease Current stars" (sets 50) and "Increase Target stars" (sets 50). | `climb-11-drag-target-equals-current-1440.jpg`; summary text quoted from the DOM | CONFIRMED |
| CLIMB-4 | **Current and target overlap** when they are in the same family or one step apart. A single emblem shows, or two overlapping roughly 40 px discs with no visible jade stretch. | Current = Mythical Glory, Target = Mythical Immortal. | `climb-10-one-step-emblems-crowd-wide-frame-1440.jpg` | CONFIRMED |
| CLIMB-5 | **Framing is inconsistent, and tight shots upscale the painting.** Current-only Epic V zooms into the stair: the visible part of the 2048 px picture is about 700 source px, drawn into 1584 device px, roughly 2.2× magnification and soft (estimated from the framing). Mythical Glory → Mythical Immortal frames the whole mountain with tiny emblems. | Pick Epic as current only; then pick Mythical Glory → Mythical Immortal. | `climb-04-current-only-zoomed-1440.jpg`, `climb-10…` | CONFIRMED (framing); softness estimated |
| CLIMB-6 | **The stage is not visible while choosing.** At 1440 the stage takes 440 px. The current cards start under it, and the target cards start about 650 px below the stage's top edge (y = 1183 with the stage at the top), so every target choice happens with the stage off screen. At 390 the stage sits above 10 stacked cards and scrolls away; the change happens off screen. | Pick any target at 1440; at 390 pick Epic. | `climb-03-cards-below-stage-1440.jpg`, `climb-05…`, `climb-16-phone-stage-offscreen-on-pick-390.jpg` | CONFIRMED |
| CLIMB-7 | **Two-stage loading pop.** First the poster shows generic shield icons labelled "Current"/"Target" over a mostly empty 440 px panel. Then a stormy landscape painting replaces it. | Load the page; watch the "Your goal" panel. | `climb-01-poster-before-scene-1440.jpg` → `climb-02-scene-no-selection-1440.jpg` | CONFIRMED (the order of states); timing not judged |
| CLIMB-8 | After picking a target, one capture showed the CSS poster (emblems on a dark ground) instead of the scene. The scene appeared on a later capture. | Current Epic → scroll down → target Mythic → scroll up. | `climb-06-poster-flash-after-target-1440.jpg` vs `climb-07-…png`. Headless GPU (checks passed): on scrolling back, the first sample has no live canvas and the CSS poster at opacity 1; the poster is at 0.26 by the next sample (~80 ms later) and gone after that. The scene is released off screen and rebuilt on return, so the visitor sees a different picture flash (`motion/results/climb.json`, `climb8`; `motion/climb-after-target-0.png`) | CONFIRMED |
| CLIMB-9 | **The Details step repeats the full 440 px stage** (the routes inventory calls it a strip). It pushes the only Details field, "Your timezone", below the painting. | Complete Goal → Continue. | `climb-13-details-step-full-stage-1440.jpg` (`.ascent-stage-tall.ascent-stage-details`, 792×440) | CONFIRMED |
| CLIMB-10 | The live estimate stayed on "Choose your goal and required preferences to see an estimate." with every required answer present. No `/estimate` request was sent until Continue, after which "Estimate USD 12.70" appeared. Continue also briefly emptied the summary. | Current Mythical Glory 50, target Mythical Immortal 100, play mode "Play on my account", wait 5 s. | `climb-12-continue-blank-summary-1440.jpg`; network log had no `estimate` request. Headless GPU (checks passed): Epic V 0★ → Mythic 0★ with "Play on my account" still shows "Choose your goal and required preferences to see an estimate." after 3 s, with **zero** `/estimate`, `/discount` or `/validate` requests. Continue then validates and shows "USD 16.00" within 100 ms (`motion/results/climb.json`, `climb10`, `taste037`). The live estimate never runs on the Goal step, so the price is hidden until Continue. | CONFIRMED (raised to P1) |
| CLIMB-13 | **The first rank pick hitches.** Choosing the first current rank produced a 133 ms frame (3 frames over 33 ms) while the camera moved and the emblem atlas loaded. | Load the configurator; pick Epic as current. | Headless GPU (checks passed): `motion/results/climb.json`, `climbPickCurrent.pacing` | CONFIRMED |
| CLIMB-11 | **Copy and help placement.** Each disabled target card repeats "Pick a rank above your current one" (up to 8 times). The help line "What is your current rank" renders after the Division stepper, detached from the cards it describes. | Pick Mythical Glory as current; look at the target cards. | `climb-05…`, `climb-09…` | CONFIRMED |
| CLIMB-12 | **Visual:** emblems are flat sprite discs with a ring pasted on a painted landscape; the jade "path" is a 2D dashed overlay up the stair. It reads as stickers on a poster, not a stage. | Any selection | `climb-07-epic-to-mythic-scene-1440.png` | CONFIRMED (judgement) |

**Specification: replace the stage with a "Rank ladder".** DOM and SVG, no WebGL, no painting. TASTE-030 has the full specification. Key points:
- **Layout.** The "Your goal" panel holds the ladder, and two side-by-side pickers sit directly under it, so the ladder is visible while choosing.
  - The ladder spans the panel's inner width, 132 px tall (≥ 1024).
  - The pickers: Current | Target, each a compact grid of 10 emblem chips of 56 px, plus a division and star row.
  - At 768–1023 the ladder is 112 px. At < 768 the ladder becomes a 96 px horizontal scroll-snap strip that is `position: sticky` under the game bar while the Goal step is open, so a pick is always seen.
- **Ladder.**
  - Ten family emblems (40 px, from the existing sprite) evenly spaced on a 2 px `--line` track.
  - Current and target emblems grow to 64 px, with a 2 px jade ring on the target and a 2 px `--muted` ring on the current.
  - The stretch between them fills jade, with per-division ticks (4 px).
  - Labels sit under the two ends only: "Epic V · 3★" at 14 px `--muted` and "Mythic · 0★" at 14 px `--text`.
  - A one-family climb draws the two ends as a 64 px emblem split diagonally, with "+12★" in a jade chip. They never overlap.
- **Behaviour.**
  - Clicking or tapping any family above the current one sets the target.
  - Choosing a current rank at or above the target **clears the target and says so** inline under the Target picker: "Target cleared. Pick a rank above Mythical Glory, 50★." (`role=status`; amber icon).
  - Equal rank and stars: error under Target stars, "Target must be above your current rank (Mythical Glory, 50★)."
  - Fixes CLIMB-1/2/3: drop the `!checked` exemption and validate client-side before the estimate.
- **Motion.** The jade fill animates its width over 240 ms `cubic-bezier(.2,.8,.2,1)`; the end emblems scale 40→64 px over 200 ms. No camera, no loop. Under reduced motion every change is instant.
- **Accessibility.** The ladder is `role="group"` labelled "Your climb". It contains two `role="slider"` thumbs ("Current rank", "Target rank") with `aria-valuetext` "Epic V, 3 stars". Arrow keys move one division and Shift+Arrow one family. The radio grids stay the primary input, so screen-reader users get both.
- **Details step.** Remove the stage; show a 48 px summary chip, "Epic V → Mythic · USD 12.70 · Edit goal".
- **Price.** Live estimate beside the ladder at ≥ 1024, in the sticky summary card. It always comes from the API; never compute it on the client.

---

## 5. Findings

Fields: app · route · state · viewport · evidence · problem · decision · reason · spec · priority · effort and dependencies · assets · backend.

### TASTE-001 · Art direction is generic AI fantasy mood art
- **Where:** Storefront: `/` (hero, story), `/games/:slug` (hub), configurator, `/login`; admin `/admin/login`; booster `/booster/login`. All tiers, all viewports.
- **Evidence:** `home-hero-1440.jpg`, `story-0*`, `customer-login-1440.jpg`, `booster-login-1440.jpg`, `hub-1024.jpg`.
- **Problem:** None of the pictures is the product or the game. The same castle painting fronts all three portals, and the winged angel fronts both the home page and the game hub.
- **Decision:** REPLACE.
- **Reason:** The skill's bar is the client's subject at true size. Mood art makes the site look template-made and does not sell boosting.
- **Spec:**
  - Hero: one owner-owned key art, full-bleed (A1), or a clip (A2).
  - Hub: the game's own key art (the owner already holds per-game art for the cards).
  - Sign-in: remove the art. Use a single centred 400 px card on the ground with the wordmark above it. The customer sign-in may show a 30%-opacity crop of A1 behind it.
  - Story and configurator: no paintings (TASTE-002, TASTE-030).
- **Priority:** P1 · **Effort:** M; depends on A1, A2 and A3 · **Assets:** A1, A2, A3, A4 · **Backend:** no.

### TASTE-002 · Home story: replace the seven-painting WebGL flight with a three-chapter DOM product story
- **Where:** Storefront `/`, story section. Full, Light and Static at every viewport.
- **Evidence:** §2.
- **Decision:** REPLACE.
- **Spec:**
  - **Section layout.** `section#how` is 300 svh tall at ≥ 1024. Inside it a sticky container (`top: var(--header-h)`, `block-size: calc(100svh - var(--header-h))`) holds two columns:
    - Left (5 of 12 columns): a chapter title at 48 px, a 16 px body of at most 2 lines, and a progress list "1 Pick · 2 Track · 3 Done" (current item in jade, weight 600, underline offset 4 px).
    - Right (7 of 12 columns): one `app-frame`, 16:10, radius 16, 1 px `--line` border, `--surface` ground.
  - **Chapter content.** Each chapter is a state of real components rendered read-only:
    1. **Pick:** the Rank ladder (TASTE-030) with Epic V → Mythic. The price "USD 18.00" comes from the published package `epic_to_legend`, read from the catalog API, never hard-coded; if the read fails the price line is hidden.
    2. **Track:** an order card with the "In progress" pill, a 62% progress bar, one booster message bubble, "Updated 2 h ago". Illustrative labels, clearly marked "Example order", with no amounts.
    3. **Done:** the "Completed" pill, a proof thumbnail (a placeholder screenshot frame with "Proof image" alt text), and "Leave a review".
  - **Motion.**
    - Chapter switches at 33% and 66% of the section's scroll.
    - The incoming state fades and rises: opacity 0→1 and `translateY(12px)`→0 over 320 ms `cubic-bezier(.2,.8,.2,1)`.
    - The outgoing state fades out over 200 ms. Text never moves.
  - **Responsive.** Below 1024 there is no pin: three stacked blocks, each with its frame above its text, frame aspect 4:3.
  - **Reduced motion and Static.** The three blocks stack with no pin and no transitions.
  - **Accessibility.**
    - The progress list is real links to `#how-pick`, `#how-track` and `#how-done`.
    - The frames are `aria-hidden`, and a visually hidden paragraph describes each step.
    - Keep "Skip the story" only if the section exceeds 2 screens on phones; it does not after this change, so remove it.
  - **Delete.** The Paths chapters (they duplicate the hero services) and the Handoff bridge picture. Keep "How buying works" as the footer of chapter 3: four steps in one row, plus the wallet note.
- **Priority:** P1 · **Effort:** L; depends on TASTE-030 · **Assets:** none · **Backend:** no.

### TASTE-003 · Story flights show a muddy double exposure
- **Where:** `/`, Full, 1440.
- **Evidence:** `story-01-arrival-to-boost-double-exposure-1440.jpg`.
- **Problem:** Mid-flight, two paintings are both at about 50% opacity.
- **Decision:** REMOVE, superseded by TASTE-002. If the WebGL story is kept at all, cut instead of dissolving: hold each picture, then a 180 ms dip to `--ground`.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-004 · WITHDRAWN: restored scroll position showed the wrong story picture
**Not reproduced with live rendering.** Headless GPU (checks passed): reload at the Buying chapter shows the Buying bridge at 1440 and at 1024 (`motion/story-buying-after-reload.jpg`, `motion/taste004-1024-after-reload.jpg`). The original capture came from the frozen pane. Kept below for the record only; not counted.

**Original entry:**
- **Where:** `/` at 1024×768, Full.
- **Evidence:** `story-1024-restored-scroll-wrong-picture.jpg`.
- **Steps:** Load `/` at 1024, scroll to "How buying works", reload. The progress nav marks "6 Buying" current, but the stage shows the arrival angel.
- **Decision:** FIX if the WebGL story survives: on mount and on `pageshow`, compute progress from `scrollY` and apply it before the first frame. Moot under TASTE-002.
- **Verdict:** PLAUSIBLE (hidden pane; the stage had 4 s to update).
- **Priority:** P1 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-005 · Story Climb chapter: tiny overlapping emblems and a letterboxed picture
- **Where:** `/` Climb chapter, Full, 1440.
- **Evidence:** `story-06b-climb-emblems-tiny-overlapping-1440.png`, `story-06-climb-no-emblems-inset-1440.jpg`.
- **Problem:** Epic → Legend draws two roughly 20 px emblems on top of each other. The square picture sits inside the portrait stage with an inner frame.
- **Decision:** REPLACE with the Rank ladder (TASTE-030) inside chapter 1 of TASTE-002. Keep the current and target selects and the "Build this climb" hand-off.
- **Priority:** P1 · **Effort:** M · **Assets:** none · **Backend:** no.

### TASTE-006 · Static tier: empty story frame, label-only emblems, then a duplicate climb
- **Where:** `/` with "Animated scenes: Off", 1440, scroll restored to the Climb chapter.
- **Evidence:** `static-climb-empty-frame-labels-only-1440.jpg` → `static-climb-loaded-duplicate-emblems-1440.jpg`.
- **Problem:** For several seconds the stage is an empty bordered box, and the 2D emblem pair shows "Epic"/"Legend" with no images. When it loads, the poster's baked-in emblems and the 2D pair show two climbs at once, and the baked one does not match the chosen ranks.
- **Decision:** FIX:
  - Poster frames get a `--surface` fill plus a 1 px `--line` border while loading.
  - Emblem chips reserve 96 px with a `--surface-2` circle while the sprite loads.
  - Never show baked emblems beside live ones.
  - Moot under TASTE-002.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-007 · Hero: picture boxed in a card, no hard fact, orphaned secondary action
- **Where:** `/` hero at 1440, 1024 and 390.
- **Evidence:** `home-hero-1440.jpg`, `home-hero-390.jpg`.
- **Problem:**
  - The art is a 3:4 rounded card at the right.
  - The figure line ("N+ products · 24/7 support") is empty in this data, so the first screen carries no fact.
  - "Sell your account" floats alone under the service rows.
  - At 390 the picture takes the whole first screen, the h1 starts at about y = 480 and the primary button is cut.
- **Decision:** REDESIGN.
- **Spec:**
  - Full-bleed key art (A1) behind the whole hero, `object-position` right at ≥ 1024, with a scrim from the left: `--ground` 92% → 40% across the left 55%.
  - h1 unchanged.
  - Under it, one fact line from real data only: "From USD {lowest active package price}" in champagne (from discovery data; hidden if absent), "· 24/7 support" when published.
  - The four service rows become a 2×2 grid of 64 px rows, each with an icon, a label, a one-line description and an arrow.
  - Then the primary "Choose a service" and the secondary "Sell your account" side by side.
  - At 390: the art is a 40 svh band at the top, the h1 sits over its lower edge on a scrim, and the buttons are full width.
  - The hero enters once (§1 motion).
- **Priority:** P1 · **Effort:** M; depends on A1 · **Assets:** A1 (A2 optional) · **Backend:** no (uses existing discovery data).

### TASTE-008 · Sign-in screens (customer, admin, booster)
- **Where:** `/login`, `/admin/login`, `/booster/login`, 1440, empty and error states.
- **Evidence:** `customer-login-1440.jpg`, `booster-login-1440.jpg`, `booster-login-empty-error.png`, `booster-login-terms-error.png`.
- **Problem:**
  - The same castle art on all three portals.
  - The "I accept the account terms" checkbox sits **under** the submit button, so you submit first and only then learn about the terms.
  - For a one-field form an error summary ("Check the highlighted fields" plus a linked list) repeats the inline error.
  - The card does not align with the art (different heights and tops).
- **Decision:** REDESIGN.
- **Spec:**
  - One centred card, 400 px wide, padding 32, on the ground. Contents in order: wordmark, h1 (28 px), the portal line ("PLAYORA Pro · booster workspace"), the email field, the terms checkbox **above** the button, then the full-width primary button.
  - Under that, "Lost access to your email?" as a text link.
  - Inline errors only; show an error summary only when two or more fields are wrong.
  - Staff portals get no art. The customer portal may use a dimmed A1 behind the card.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-009 · Programmatic focus draws a ring around page h1s
- **Where:** `/account`, `/booster` (Today) and other workspace pages after navigation, 1440.
- **Evidence:** `customer-account-1440.jpg`, `booster-today-1440.jpg` ("Your account" and "Today" outlined in jade).
- **Problem:** Focus moves to the h1 on route change, which is right, but the ring shows to mouse users.
- **Decision:** FIX: `h1[tabindex="-1"]:focus:not(:focus-visible) { outline: none }`. Keep the ring for keyboard navigation.
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### TASTE-010 · Workspace content column leaves 40% of the screen empty at 1440
- **Where:** Customer `/account`, `/orders`, `/account/wallet`; booster `/booster`, `/booster/wallet`, `/booster/earnings`, `/booster/calendar`. 1440.
- **Evidence:** `customer-account-1440.jpg`, `booster-today-1440.jpg`, `booster-calendar-1440.jpg`.
- **Problem:** The content is capped at about 640–720 px and left-aligned beside the side nav, leaving an empty right side. Edges are unequal (skill rule 4).
- **Decision:** REDESIGN.
- **Spec:**
  - At ≥ 1280, overview pages use 8 of 12 columns for the main list plus 4 of 12 for a right rail: next session, wallet summary and help.
  - Lists and records span the full content width (max 1120 px) with a centred container, so the left and right gutters are equal.
- **Priority:** P2 · **Effort:** M · **Assets:** none · **Backend:** no.

### TASTE-011 · Booster sees raw internal service keys
- **Where:** Booster `/booster/orders`, `/booster/earnings`, 1440.
- **Evidence:** `booster-orders-1440.jpg`, `booster-earnings-1440.jpg` ("Mobile Legends · rank_boost").
- **Problem:** An internal key is shown as copy.
- **Decision:** FIX: show the service's public name ("Custom rank boost"), falling back to a title-cased key with underscores replaced.
- **Priority:** P1 · **Effort:** S · **Assets:** none.
- **Backend:** no, if the assignment payload carries the service name. If it does not, **needs backend**: add `service_name` to booster assignment and earning responses.

### TASTE-012 · Duplicate page and section titles
- **Where:**
  - Booster `/booster/wallet`: h1 "Your earnings wallet" and panel h2 "Your earnings wallet".
  - Customer `/account/wallet`: "Wallet" / "Your wallet".
  - Admin `/admin`: h1 "Overview", tab "Operations overview", h2 "Operations overview".
- **Evidence:** `booster-wallet-1440.jpg`, `customer-wallet-1440.jpg`, `admin-overview-1440.jpg`.
- **Decision:** FIX: drop the panel h2 where it repeats the page title. Use tabs without an extra h2.
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### TASTE-013 · Phone wallet chip shows an unlabelled sum of cash and credit
- **Where:** Storefront header, 390×844, signed in as Maya.
- **Evidence:** `climb-14-phone-first-screen-390.jpg`, `home-hero-390.jpg` ("USD 75.61"). Desktop shows "USD 65.61 cash · USD 10.00 credit".
- **Problem:** On phones the chip shows cash + credit = 75.61 with no label. Credit cannot be withdrawn, so the number overstates spendable cash.
- **Decision:** FIX: on phones show "USD 65.61" (cash) with a small "+10.00 credit" line under it in 11 px `--muted`, or show cash only and keep the breakdown in the chip's popover.
- **Priority:** P1 (money clarity) · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-014 · News: "Artwork unavailable" slabs and a caption under the article image
- **Where:** `/games/:slug/news` (list), `/games/:slug/news/:article`, 1440, articles without art.
- **Evidence:** `news-1440-artwork-unavailable.jpg`, `article-1440.jpg`.
- **Problem:**
  - An 800 px lead card and the side cards render as empty grey boxes reading "Artwork unavailable".
  - The article page shows the same slab with a "PLAYORA" caption under it, which breaks skill rule 1 (no caption under a visual).
- **Decision:** FIX.
- **Spec:**
  - A missing cover renders a designed cover: the category cover from A4 (Patch notes, Guides, Updates) at the card's aspect, with the article title set in 32/40 px Playora Sans on it.
  - The list grid stays.
  - Never print "Artwork unavailable" to customers; the accessible name stays the article title.
  - Remove the caption line.
- **Priority:** P1 · **Effort:** S; depends on A4 · **Assets:** A4 · **Backend:** no.

### TASTE-015 · Shop cards: P-logo placeholders and number-only tiles
- **Where:** `/games/:slug/shop`, 1440.
- **Evidence:** `shop-1440.jpg`, `shop-1440-mid.jpg`.
- **Problem:** Weekly Pass, Twilight Pass, Starlight and bundles show a grey P logo. Diamond packs show a large number on an empty tile. About half the grid has no picture.
- **Decision:** FIX.
- **Spec:**
  - Product tiles use item renders (A3) on a `--surface` tile, 1:1, with the item centred at 72% of tile height and a soft floor shadow.
  - Diamonds use a five-step tier render chosen by amount (< 100, < 300, < 1000, < 3000, ≥ 3000) and keep the amount as a label under the image.
  - Missing art falls back to the tier render, never the logo.
- **Priority:** P1 · **Effort:** S; depends on A3 · **Assets:** A3 · **Backend:** no.

### TASTE-016 · Shop item 3D "crystals" look like primitive placeholders
- **Where:** `/games/:slug/shop/:id` (Diamonds items without art), 1440, Static poster `item-crystals-3`.
- **Evidence:** `shop-item-diamonds-poster-1440.jpg`.
- **Problem:** Low-poly flat-shaded gems on a grey box read as a stock primitive, and they sit in a 640 px panel.
- **Decision:** REPLACE with the A3 render as a still, at 1:1, 480 px. Remove the WebGL item scene unless the owner supplies a real mesh.
- **Priority:** P2 · **Effort:** S · **Assets:** A3 · **Backend:** no.

### TASTE-017 · Boosting list: floating sticky preview stage with a caption; highlights duplicate the packages
- **Where:** `/games/:slug/boosting`, 1440.
- **Evidence:** `boosting-list-1440.jpg`, `boosting-list-1440-mid.jpg`.
- **Problem:**
  - A sticky right column shows Warrior III → Mythical Immortal with a caption ("Preview: …"), unrelated to the cards beside it.
  - "Boosting highlights" repeats a package already listed.
  - Package descriptions are cut mid-sentence by ellipsis.
- **Decision:** REDESIGN.
- **Spec:**
  - Top: a "Custom boost" band, full width, holding the Rank ladder in its idle state (ten emblems with no selection) and a primary button "Build a custom boost".
  - Below: packages in a 3-column grid (2 at 1024, 1 at 390). Each card shows the emblem pair (48 px), the title, a two-line clamped description that ends at a sentence boundary, the time estimate, a champagne price and "View package".
  - Featured items carry a "Featured" badge inside the grid instead of a separate section.
  - No captions.
- **Priority:** P2 · **Effort:** M · **Assets:** none · **Backend:** no.

### TASTE-018 · Package page: large empty stage box
- **Where:** `/games/:slug/packages/:pack`, 1440.
- **Evidence:** `package-1440.jpg`.
- **Problem:** A 450×230 px framed panel holds two small emblems and an arrow; most of it is empty ground.
- **Decision:** REDESIGN: use the Rank ladder (TASTE-030) at its fixed endpoints, full left-column width, 132 px tall, followed directly by "What's included". Remove the panel frame.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-019 · Admin catalog editor: five primary buttons on one screen
- **Where:** `/admin/catalog`, 1440.
- **Evidence:** `admin-catalog-1440.jpg`.
- **Decision:** FIX: each game card becomes a row in a table (Game, Slug, Status, Revision, "Edit" as a tonal button). One primary at most per screen ("Reload catalogs" becomes secondary).
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-020 · Admin and workspace h1 at marketing display size
- **Where:** `/admin/*`, `/orders`, `/booster/*`, 1440.
- **Evidence:** `admin-orders-1440.jpg`, `admin-finance-1440.jpg`.
- **Problem:** A 64 px display h1 costs about 120 px on data screens.
- **Decision:** FIX: workspace h1 at 32 px / weight 600 / line-height 1.15. The page header row holds the h1 left and the primary action right, 64 px tall, `border-bottom: 1px solid var(--line)`.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-021 · Admin order record stacks four wayfinding devices
- **Where:** `/admin/orders/:id`, 1440.
- **Evidence:** `admin-order-record-1440.jpg`, `admin-order-record-1440-tabs.jpg`.
- **Problem:** A breadcrumb, "← Orders", an "Admin workspace" kicker and the h1, followed by a repeated "Admin workspace · Order … · Awaiting payment" line above the tabs. The Overview tab body is four facts and one button.
- **Decision:** FIX: keep the breadcrumb and the h1 with the status pill; delete "← Orders", the kicker and the repeated line. Overview gets a two-column definition grid with the order facts and the latest update, folding in the "Customer's turn" card.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-022 · Admin overview: request and session lists use underlined links inside boxed rows inside panels
- **Where:** `/admin`, 1440.
- **Evidence:** `admin-overview-1440-bottom.jpg`.
- **Decision:** FIX: rows become one link each (whole row hover `--surface-2`, no underline), two boxes deep at most. The five KPI cards become a compact stat strip.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-023 · Booster "Today": a one-item bullet list and a grey "Response needed" pill
- **Where:** `/booster`, 1440.
- **Evidence:** `booster-today-1440.jpg`.
- **Decision:** FIX: remove the bullet. The "Response needed" pill uses `--amber` (your move), matching the customer list colour logic.
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### TASTE-024 · Booster order cards: crowded, underlined links everywhere
- **Where:** `/booster/orders`, 1440.
- **Evidence:** `booster-orders-1440.jpg`.
- **Problem:** Title, assignment ID and pay agreement are all underlined jade links in one card, plus a pill and a progress bar.
- **Decision:** REDESIGN: the whole card is one link to the assignment. Inside it:
  - first line: title (16/600), then the status pill on the right;
  - second line: play mode · next session;
  - progress bar 4 px;
  - footer in 14 px `--muted`: "USD 24.00 agreed net".
  - No inner links. The agreement opens from the record.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-025 · Configurator page structure
- **Where:** `/games/:slug/boosting/custom`, 1440 and 390.
- **Evidence:** `climb-02…`, `climb-14-phone-first-screen-390.jpg`.
- **Problem:** At 390 the first screen holds the header, breadcrumb, h1, intro, "Save to favorites", "How pricing works" and the step bar, but no rank control. At 1440 the 440 px painting comes before any control.
- **Decision:** REDESIGN together with TASTE-030.
- **Spec:**
  - Move "Save to favorites" into an icon button beside the h1 (44×44, `aria-label`).
  - Collapse the intro to one line.
  - "How pricing works" moves below the goal panel.
  - At 390 the ladder strip and the Current picker are on the first screen.
- **Priority:** P1 · **Effort:** M · **Assets:** none · **Backend:** no.

### TASTE-030 · Rank ladder component (replaces the "Climb" WebGL stage): full specification
- **Where:** configurator Goal step, package page, boosting list band, home story chapter 1.
- **Decision:** REPLACE. Fixes CLIMB-1 to CLIMB-12.
- **Structure.**
  - `div.rank-ladder[role=group][aria-label="Your climb"]`
    - `svg` track
    - 10 `button.rank-ladder-step` (emblem plus a visually hidden name)
    - two thumb elements (`role=slider`) layered on the current and target positions
- **Sizes.**

  | Width | Height | Step emblems | End emblems | Padding | Label row |
  |---|---|---|---|---|---|
  | ≥ 1024 | 132 px | 40 px | 64 px | inline 24 px | 20 px |
  | 768–1023 | 112 px | 32 px | 56 px | — | — |
  | < 768 | 96 px; horizontal scroll-snap (`scroll-snap-type: x mandatory`, steps 64 px apart); sticky `top: calc(var(--header-h) + var(--gamebar-h))` while the Goal step is visible, with a `--ground` backdrop and a bottom 1 px `--line` | — | 48 px | — | — |

- **Colour.**
  - Track: 2 px `--line`.
  - Lit stretch: 4 px `--jade`, with per-division ticks 1 px `--jade-ink` at 50%.
  - Steps below current: 40% opacity.
  - Steps between: 100%.
  - Steps above target: 70%.
  - Current ring 2 px `--muted`; target ring 2 px `--jade`.
- **Type.** End labels 14/1.3; current in `--muted`, target in `--text`. Star counts in tabular numerals.
- **States.**
  - Empty: all steps 70%, hint text "Pick your current rank".
  - Current only: current ring and a dotted 2 px `--line` beyond it.
  - Valid climb.
  - Same family: one 64 px emblem with a "+N★" jade chip; never two overlapping.
  - Invalid: impossible by construction; the target clears with the status message in §4.
  - Unavailable: the paused service greys every step to 40% and shows "Ordering is paused for this game."
- **Interaction.**
  - Clicking a step above the current sets the target.
  - Clicking at or below the current sets the current and clears an invalid target with the message.
  - Thumbs drag on fine pointers.
  - Keyboard: Arrow moves one division or star step and Shift+Arrow one family. Home/End go to the lowest/highest allowed.
  - Pickers and ladder stay in sync two ways.
- **Motion.** Fill width over 240 ms `cubic-bezier(.2,.8,.2,1)`; end emblem scale 40→64 over 200 ms; no camera, no ambient. Reduced motion: instant.
- **Price.** A live estimate in the summary card. Debounce 400 ms; show "Updating…" skeleton text in place, with the same height so nothing shifts. Always the API value.
- **Accessibility.**
  - Thumbs carry `aria-valuetext` "Epic V, 3 stars".
  - A live region announces "Epic V to Mythic, 2 ranks" once per settled change.
  - Contrast ≥ 3:1 for rings against `--surface`.
- **Priority:** P1 · **Effort:** M · **Assets:** none (existing emblem sprite; see A6 on rights) · **Backend:** no.

### TASTE-031 · WebGL stages upscale the paintings when they zoom
- **Where:** configurator stage (Full, 1440); story chapters.
- **Evidence:** `climb-04-current-only-zoomed-1440.jpg`; framing analysis in CLIMB-5.
- **Decision:** REMOVE together with the stage (TASTE-030). If any painted stage stays, cap camera magnification so a source pixel never covers more than 1.25 device pixels.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-032 · How it works: a plain document of bullet lists
- **Where:** `/how-it-works`, 1440.
- **Evidence:** `how-it-works-1440.jpg`.
- **Decision:** REDESIGN. Reuse the three-chapter product story (TASTE-002) as the page's first section, unpinned, then Paying, Safety and Refunds as four two-column rows (title left, body right, 1 px rules between). No bullets for single sentences.
- **Priority:** P2 · **Effort:** S; depends on TASTE-002 · **Assets:** none · **Backend:** no.

### TASTE-033 · Game hub reuses the home hero painting
- **Where:** `/games/mobile-legends`, 1024.
- **Evidence:** `hub-1024.jpg`.
- **Decision:** FIX: the hub uses the game's own key art (A1 variant per game) full-bleed behind the h1, the same way as TASTE-007. The service cards keep their art, which is the one place picture cards work.
- **Priority:** P2 · **Effort:** S · **Assets:** A1 · **Backend:** no.

### TASTE-034 · Keep: account detail purchase summary
- **Where:** `/games/:slug/accounts/:id`, 1440.
- **Evidence:** `account-detail-1440.jpg`.
- **Decision:** KEEP: gallery left, facts and purchase summary right (base, fee, total in champagne, one primary), "Nothing is reserved or charged yet".
- **Small fix:** "Refresh availability & terms" and "Save to favorites" become text buttons in one row under the primary.
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### TASTE-035 · Keep: admin list template
- **Where:** `/admin/orders`, `/admin/customers`, `/admin/news`, `/admin/discounts`, `/admin/accounts`, `/admin/shop`, 1440.
- **Decision:** KEEP: search, Filters, Comfortable/Compact, Columns and a dense table are consistent and fast. Apply TASTE-020 to the header only.
- **Priority:** — · **Assets:** none.

### TASTE-036 · Admin site content editor: unclear page header
- **Where:** `/admin/content`, 1440.
- **Evidence:** `admin-content-1440.jpg`.
- **Problem:** The page opens on a policy note, an "Editor" select, "← Back to overview", an "Admin workspace" kicker and "Content home". There is no clear h1 at the top.
- **Decision:** FIX: h1 "Site content" first, then the Editor select as a segmented control, then the note as `--muted` help under it.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-037 · WITHDRAWN: the summary card empties on Continue
**Not reproduced.** Headless GPU (checks passed): sampled every 100 ms after Continue, the summary goes straight from "Updating your estimate…" to "Estimate USD 16.00" with no empty frame (`motion/results/climb.json`, `taste037`). Not counted.

**Original entry:**
- **Where:** configurator, 1440.
- **Evidence:** `climb-12-continue-blank-summary-1440.jpg`.
- **Problem:** On Continue the guidance text disappears, leaving an empty band in the card for one capture.
- **Decision:** FIX: keep the previous guidance until the next state is ready; reserve its height.
- **Verdict:** PLAUSIBLE (hidden pane).
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### Added in the static refinement pass (768, states, remaining routes)

### TASTE-038 · Workspace loading: the signed-out header flashes, and the h1 jumps
- **Where:** storefront `/orders`, `/account/wallet` (any page that needs sign-in), 768×1024, scenario `slow&ms=4000`, signed in as Maya.
- **Evidence:** `orders-slow-loading-signed-out-header-768.jpg`, `wallet-slow-loading-768.jpg`; compare `orders-empty-768.jpg`.
- **Problem:** While the session check runs:
  - the header shows "Sign in" to a signed-in customer;
  - the workspace tab bar is missing;
  - the page title sits at a different inset (x ≈ 54 px) from the loaded page (x ≈ 12 px), so the title jumps;
  - a centred logo spinner stands in for the content.
- **Decision:** FIX.
- **Spec:**
  - While the session check runs, the header shows a neutral 32 px avatar placeholder and no "Sign in".
  - Render the workspace frame (tabs or side nav, h1) at its final position immediately.
  - The content area shows two or three skeleton rows at the final row heights (`--surface-2` blocks, no shimmer, or a 1.2 s opacity pulse 0.6→1 that rests under reduced motion).
  - No layout shift when the data arrives.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-039 · A failed secondary feature is shown as the page's main action
- **Where:** `/games/:slug/shop`, 768, scenario `error`.
- **Evidence:** `shop-error-filters-768.jpg`.
- **Problem:** The product grid rendered from the server, but the failed filter-options request shows "That didn't go through. Try again. If it happens again, send support this code: unavailable" plus a jade primary "Retry filter options" above the products. The raw code "unavailable" is printed, and the retry takes primary emphasis.
- **Decision:** FIX:
  - Show the failure inside the Filters control: the button gets a small amber dot, and the sheet shows "Filters didn't load" with a secondary "Try again".
  - Nothing appears above the grid.
  - Support codes appear only behind a "Details" disclosure.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-040 · Empty and error lists keep their search, filters and refresh controls
- **Where:** `/orders`, 768, scenarios `empty` and `error`.
- **Evidence:** `orders-empty-768.jpg`, `orders-error-768.jpg`.
- **Problem:** With no orders, the search box, Filters and Refresh stay, and the empty message sits in a box. On error, the search and filter controls stay and the message is a single red line.
- **Decision:** FIX.
- **Spec:**
  - Empty: hide search and filters (show them once there is at least one record). Use one centred block 360 px wide: a 40 px icon, "No orders yet" (20/600), one line, then the primary "Browse Mobile Legends".
  - Error: the same block with a rose icon, "We couldn't load your orders", and a secondary "Try again".
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-041 · Three different list-row patterns in one workspace
- **Where:** customer `/sell`, `/notifications` (underlined link titles in boxed cards), `/support`, `/orders` (whole row is one link, no underline). 768.
- **Evidence:** `selling-list-768.jpg`, `notifications-768.jpg`, `messages-768.jpg`.
- **Decision:** FIX:
  - One row pattern everywhere: the whole row is the link, 1 px `--line` separators inside one panel, no underline, hover `--surface-2`.
  - Line 1: title (16/600), with the status pill on the right.
  - Line 2: meta (14 `--muted`), with the date on the right.
  - Notifications: an unread row gets a 6 px jade dot before its title instead of "· Unread" in the link text. "Mark read" becomes one "Mark all read" action at the top; reading a row marks it read.
- **Priority:** P2 · **Effort:** M · **Assets:** none · **Backend:** no.

### TASTE-042 · Conversation: "Earlier messages" is a primary button
- **Where:** `/support/:id`, 768.
- **Evidence:** `conversation-768.jpg`.
- **Decision:** FIX: a quiet centred text button "Show earlier messages" (14 px, `--muted`, underline on hover). Primary emphasis belongs to "Send message" only.
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### TASTE-043 · Sell-account dialog: unclear labels and noisy errors
- **Where:** `/sell/new?slug=mobile-legends`, step 1, 768; empty submit.
- **Evidence:** `sell-dialog-768.jpg`, `sell-dialog-errors-768.jpg`.
- **Problem:**
  - Labels read "Hero · 1", "Skin · 1", "Matches · 1" with help text such as "How many heroes you have".
  - Help text starts lower-case ("what is your account highest rank").
  - On an empty submit, an error summary at the top of a scrolled dialog lists every field, every field turns red and repeats "This field is required.", and the Account title gets a second, different message.
- **Decision:** FIX.
- **Spec:**
  - Labels say what to enter: "Heroes owned", "Skins owned", "Ranked matches played".
  - Help text in sentence case.
  - Use numeric inputs (`inputmode="numeric"`) with a width of 12ch for counts.
  - On submit: focus the first wrong field, show one message per field, and show a summary only when four or more fields fail (it is long here: keep it, but make it a compact count, "4 fields need an answer", that links to the first).
- **Note:** some of these labels may be authored catalog intake text. If so, the fix is in the catalog content plus the label rendering.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-044 · Order records repeat one fact many times, and section tabs sit below the fold
- **Where:** booster `/booster/orders/:id`; the same pattern on admin `/admin/orders/:id`. 1440.
- **Evidence:** `booster-order-record-1440.jpg`, `booster-order-record-progress-tab-1440.jpg`.
- **Problem:**
  - "60%" appears four times: the header line, the status card title, "Progress updated: 60%", and the section's "Reported progress".
  - The status card fills the first screen, so the section tabs (Overview, Progress, Messages & proof) start at about y = 800 of 900. Clicking a tab only scrolls about 250 px.
  - The raw key "rank_boost" appears in the header (TASTE-011).
- **Decision:** REDESIGN the record header.
- **Spec:**
  - The header row is 72 px: title, status pill and progress (a 120 px bar plus "60%").
  - Under it, the sticky section tabs (`top: var(--header-h)`).
  - The "your turn" card is a single 56 px action strip: the message on the left and "Update progress" on the right.
  - The latest update moves into the Progress section.
  - The first screen at 1440 shows the header, the strip, the tabs and at least 400 px of the selected section.
- **Priority:** P1 · **Effort:** M · **Assets:** none · **Backend:** no.

### TASTE-045 · Admin editor lock still offers the edit buttons on phones
- **Where:** `/admin/catalog`, 390.
- **Evidence:** `admin-catalog-editor-lock-390.jpg`.
- **Problem:** The banner says "Use a larger screen for editing.", but every card still shows a jade "Edit Mobile Legends" button.
- **Decision:** FIX: below 768, the edit buttons become secondary "View" links (read-only) or are hidden; the lock banner stays.
- **Priority:** P2 · **Effort:** XS · **Assets:** none · **Backend:** no.

### TASTE-046 · Admin reports: the filter form stretches across the full content width
- **Where:** `/admin/reports`, 1440.
- **Evidence:** `admin-reports-1440.jpg`.
- **Problem:** Report type, two dates, status and search are each a full-width row; date inputs are about 1100 px wide. The preview starts below the fold.
- **Decision:** FIX: one filter bar in a 12-column grid. Report spans 3 columns, From 2, To 2, Status 2, Search 3, followed by an "Apply" button. The preview table follows immediately.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### Added in the headless GPU motion pass

### TASTE-047 · Hero service hover: a hard picture swap with 130–180 ms hitches and a bad crop
- **Where:** `/` hero, 1440, Full.
- **Label:** headless GPU (checks passed).
- **Evidence:** `motion/results/hero.json`; `motion/hero-hover-*.png`.
- **Steps:** Hover each service row (Boosting, Shop, Accounts, News), sampling the hero stage every 100 ms.
- **Measured per hover:**
  - Frame-to-frame mean difference 59–76 (out of 255) in the first sample, then about 0: the whole picture is replaced within about 100 ms, which reads as a cut.
  - Frame pacing:

    | Row | Max frame | Frames > 33 ms | p95 |
    |---|---|---|---|
    | Boosting | 183 ms | 3 | — |
    | Shop | 133 ms | 8 | 117 ms |
    | Accounts | 183 ms | 3 | — |
    | News | 150 ms | 2 | — |

  - The Shop preview crops the chest off the left edge of the 3:4 frame (`motion/hero-hover-shop.png`).
- **Problem:** Every hover on the first screen's main navigation stutters and flashes a different, unrelated painting.
- **Decision:** REMOVE the hover-driven portal swap. Under TASTE-007 the hero is one full-bleed key art. Service rows get the standard hover only: row background `--surface-2` over 160 ms, arrow `translateX(4px)` over 160 ms `cubic-bezier(.2,.8,.2,1)`.
- **Priority:** P1 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-048 · Story: fast wheel scrolling produces 62–73 ms long tasks
- **Where:** `/` story, 1440, Full.
- **Label:** headless GPU (checks passed).
- **Evidence:** `motion/results/story.json` (`storyFastWheel`), `motion/video/story-run-1440-headless-gpu.webm`.
- **Measured:**
  - Slow scroll (3 px per frame through the whole story, 1,016 frames): steady 16.7 ms frames, none over 33 ms, no long tasks.
  - Fast scroll (real wheel events, 600 px every 40 ms): p95 49.9 ms, max 83.4 ms, 4 frames over 33 ms, and 4 long tasks of 62–73 ms (picture uploads as chapters arrive).
  - After the fast scroll the stage settled on the right chapter ("6 Buying").
- **Decision:** REMOVE with the WebGL story (TASTE-002). If kept: decode and upload every chapter's layers before the visitor can reach it (in idle time once the story section is within one screen), and never upload during a scroll frame.
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### TASTE-049 · Story flights magnify the leaving picture until it breaks up
- **Where:** `/` story, Boosting → Shop flight, 1440, Full.
- **Label:** headless GPU (checks passed).
- **Evidence:** `motion/story-flight-boost-shop-2.png` (mid-flight: the stair is magnified until the steps show block artefacts and softness); `motion/results/story.json` (`storyFlightDiffs_boostToShop_20pxSteps`).
- **Measured:**
  - Across a 20 px scroll step the stage changes by a mean of 13–21/255 for about 7 steps (140 px), then 4–8 for about 9 steps.
  - A second jump of about 13 comes near the end of the flight: emblems popping in near rest.
- **Decision:** REMOVE with TASTE-002. It also confirms TASTE-031.
- **Priority:** P2 · **Effort:** — · **Assets:** none · **Backend:** no.

### TASTE-050 · Phone Light tier draws the configurator stage at 1.25× on a 3× screen
- **Where:** configurator, 390×844 at DPR 3, Light.
- **Label:** headless GPU (checks passed).
- **Evidence:** `motion/motion-extra.json` (`c390stage`: canvas 442×250 for a 354 CSS-px-wide stage, about 1.25 device pixels per CSS pixel on a 3× screen); `motion/climb-390-stage.jpg`.
- **Problem:** The painting and emblems are visibly soft on phones.
- **Decision:** REMOVE with TASTE-030. The SVG ladder is sharp at any DPR.
- **Priority:** P2 · **Effort:** — · **Assets:** none · **Backend:** no.

### TASTE-018 (update after the live render)
The live package stage (`motion/package-live.jpg`) puts the Epic V and Legend V emblems almost touching on the stair, with two grey tick dots that read as dust. The CSS poster I saw earlier was the pre-mount state. A caption line sits under the visual ("Starting rank Epic V, 0 stars · Target rank Legend V, 0 stars"); remove it, because the ladder labels carry the same facts. The decision stays REDESIGN with the Rank ladder.

### TASTE-016 (update after the live render)
The live item scene (`motion/item-live.jpg`, `item-after-drag.jpg`) is three pale low-poly gems on a flat green block, with "Turn left / Turn right / Reset view" buttons. Dragging holds 60 Hz (`itemDrag`: p95 16.7 ms), so performance is fine. The decision stays REPLACE with A3 renders: the object itself reads as a primitive.

### TASTE-047 (extension): the game hub hover behaves the same way
- **Label:** headless GPU (checks passed).
- **Evidence:** `motion/hub.json`, `motion/hub-hover-*.png`.
- **Where:** `/games/mobile-legends`, 1440, Full. Checks: rAF 120, timeline 2,017 ms, the observer fired, canvas 1510×648, M4 Pro Metal.
- **Measured:** hovering each of the four service cards swaps the hub picture within about 100 ms (first-sample difference 46–66, then about 0), with maximum frames of 67–83 ms. On Shop, p95 was 50 ms with 9 frames over 33 ms.
- **Decision:** same as the hero: remove the portal swap. Hub cards keep their own art with the standard hover (photo zoom 1.03 inside the frame over 400 ms, card lift 2 px).

### TASTE-051 · Order confirmation moments sit below the fold and reuse an unrelated painting
- **Where:** `/orders/a211eed5…/payment` (payment moment) and `/orders/f188c5f3…/progress` (completed moment) on the corrected-fixture instance `taste.localhost:5304`, 1440, Full.
- **Label:** headless GPU (checks passed).
- **Evidence:** `motion/hub-moments.json`, `motion/moment-payment-region.jpg`, `motion/moment-completed-region.jpg`, `motion/moment-*-0.png`.
- **Measured:**
  - The `.moment-region` (280 px tall, 21:9) mounts about 0.9 s after load at y = 1,316 (payment) and 1,609 (completed), well below the 900 px first screen. Nothing plays until the visitor scrolls to it: no canvas while off screen, and the first-screen frame difference stays 0.
  - Once scrolled into view, it plays with a "Skip animation" button:
    - **Payment:** the same snowy castle-bridge painting as the home "Buying" chapter, with no emblem. It sits under the "Paid USD 48.00 from your wallet" receipt.
    - **Completed:** the Mythic emblem arriving at the gate on that same bridge with jade dashes. It sits between "Shared chat and proof" and "Your purchase review".
  - The request moment (order `…0001`) also mounts below the fold (y = 1,018).
- **Problem:** The confirmation is invisible at the moment it matters, which is when the page opens. When it is found, it is a decorative painting with no link to what was confirmed (payment shows no amount or check; completion shows a generic emblem on a bridge).
- **Decision:** REPLACE with a DOM confirmation band at the top of the order record.
- **Spec:**
  - Full content width, 72 px tall, `--surface` with a 1 px `--jade` left border of 3 px.
  - On the left, a 28 px check icon whose stroke draws once over 400 ms `cubic-bezier(.2,.8,.2,1)`.
  - Title 18/600:
    - payment: "Payment received";
    - completed: "Boost completed, Epic V → Mythic", with the ranks from order data and the 32 px emblems from the existing sprite beside it.
  - One line of next step (14 `--muted`), and on the right one action: "See receipt" or "Leave a review".
  - Shown once per order (keep the existing played-flag logic); afterwards the record's normal status header.
  - No painting and no WebGL. Under reduced motion the check is drawn instantly.
  - Amounts come from order data and never animate (no count-up).
- **Priority:** P2 · **Effort:** S · **Assets:** none · **Backend:** no.

### Fixture note: event wording (environment §11)
None of my findings depends on order-event `action` wording. TASTE-021 and TASTE-044 are about header and section structure and repeated facts, not timeline copy. The admin and booster records were reviewed on 8100 (old action names). Their timeline wording is not judged.

### TASTE-013 (scope extension)
The tablet header (768) also shows the summed "USD 75.61" (`customer-account-768.jpg`). The chip's accessible name is already correct ("Wallet, cash USD 65.61, spending credit USD 10.00"). Only the visible text is the problem.

### TASTE-010 (note)
At 768 the customer workspace uses the full width with top tabs, and it reads better than 1440 (`customer-account-768.jpg`). This supports the 1440 fix.

---

## 6. Coverage

Legend: ✔ seen and judged · ◐ seen with limits (final frame only, hidden pane) · ✘ not checked.

| App | Route | State(s) | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|---|---|
| Storefront | `/` | rich, Full | ◐ | ◐ | ✘ | ◐ (Light) |
| Storefront | `/` | Static ("Off") | ◐ | ✘ | ✘ | ✘ |
| Storefront | `/games` | populated | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/games/mobile-legends` (hub) | Full | ✘ | ◐ | ✘ | ✘ |
| Storefront | `/games/:slug/boosting` | populated | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/boosting/custom` | Goal: empty, current only, valid, invalid, same-family, zero-length; Details | ◐ | ✘ | ✘ | ◐ (Light, Goal only) |
| Storefront | `/games/:slug/packages/epic_to_legend` | default | ◐ | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/shop` | populated | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/shop/:id` (Diamonds, no art) | default | ◐ (the scene did not mount; poster seen) | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/accounts` | populated | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/accounts/:id` | default | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/news` | no-art state | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/games/:slug/news/:article` | no-art state | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/how-it-works`, `/contact` | default | ✔ | ✘ | ✘ | ✘ |
| Storefront | `*` 404 | default | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/login` | default, code step | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/account` | rich | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/orders` | rich | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/orders/:id` | completed package | ◐ (moment region not seen) | ✘ | ✘ | ✘ |
| Storefront | `/account/wallet` | rich | ✔ | ✘ | ✘ | ✘ |
| Admin | `/admin/login` | email, code and authenticator steps | ✔ (text and structure) | ✘ | ✘ | ✘ |
| Admin | `/admin` | rich | ✔ | ✘ | ✘ | ✘ |
| Admin | `/admin/orders`, `/admin/orders/:id` | rich, awaiting payment | ✔ | ✘ | ✘ | ✘ |
| Admin | `/admin/catalog`, `/admin/finance`, `/admin/customers`, `/admin/content`, `/admin/accounts`, `/admin/news`, `/admin/shop`, `/admin/discounts` | default | ✔ (top screen) | ✘ | ✘ | ✘ |
| Booster | `/booster/login` | default, empty error, terms error, code, authenticator | ✔ | ✘ | ✘ | ✘ |
| Booster | `/booster`, `/booster/orders`, `/booster/calendar`, `/booster/wallet`, `/booster/earnings` | rich | ✔ | ✘ | ✘ | ✘ |
| Storefront | `/` (refinement pass) | rich; lazy story posters did not load (frozen observers) | — | — | ◐ | — |
| Storefront | `/games/:slug/boosting/custom`, `/games/:slug/shop`, `/account` | rich | — | — | ✔ | — |
| Storefront | `/orders`, `/account` | scenario `empty` | — | — | ✔ | — |
| Storefront | `/orders`, `/games/:slug/shop` | scenario `error` | — | — | ✔ | — |
| Storefront | `/orders`, `/account/wallet` | scenario `slow` (loading) | — | — | ✔ | — |
| Storefront | `/sell/new?slug=mobile-legends` | step 1, empty submit errors | — | — | ✔ | — |
| Storefront | `/sell`, `/support`, `/support/:id`, `/notifications`, `/account/security` | rich | — | — | ✔ | — |
| Booster | `/booster/orders/:id` | overview, progress, messages | ✔ | — | — | — |
| Admin | `/admin/news/:id`, `/admin/reports`, `/admin/support` | default | ✔ | — | — | — |
| Admin | `/admin/catalog` | editor lock | — | — | — | ✔ |

**Not checked, and why**
- **Motion, headless GPU (checks passed), now covered:**
  - story at slow and fast scroll (1440), reload restore (1440 and 1024);
  - hero hover (1440);
  - configurator camera, return to stage, estimate and Continue (1440), and the phone Light stage (390);
  - live package frame;
  - item drag.
- **Also covered:** hub portal hover (1440) and order moments on 5304 (payment, completed, request).
- **Motion still not covered:**
  - 768 scenes;
  - natural trackpad scrolling and how the motion feels to a person. My pane turn could not provide this: rAF measured 3 frames in 2 s twice, after warm-up, while `tabs_context` reported the pane hidden.
- **768×1024** was sampled in the refinement pass (rows above). The story chapter posters at 768 did not load because IntersectionObservers were frozen in that capture, so the 768 story is not judged.
- **1024 and 390 for most routes**, except home, the hub and the configurator samples above.
- **Storefront routes not opened:** `/accounts`, `/accounts/:id` redirect, `/terms`, `/policies/:kind`, `/availability/unsubscribe`, `/account/settings|sessions|recovery|preferences`, `/favorites`, `/availability`, `/privacy`, `/reviews`, `/reviews/:id`, `/sell/new` steps 2–3, `/sell/:id`, `/games/:slug/reviews`, every other order state and section (payment, quoted, needs information, on hold, expired), the review/checkout dialog, and the verification dialog.
- **Admin routes not opened:** team, media, alerts, privacy, account listing detail, wanted accounts, finance sub-views beyond the default, earnings detail, person wallet, jobs, reviews, shop orders, suppliers, shop product, coupons, discount new/request/record, submissions and record, notifications, conversation, calendar, account settings pages.
- **Booster routes not opened:** the support redirect, notifications, the earning detail, the account settings pages.
- **Scenario states:** `empty`, `error` and `slow` were checked on a few customer pages at 768 (rows above). `notfound` and all admin and booster scenario states were not checked.
- **The Pause/Play scene control:** not seen. The routes inventory notes it is likely unreachable.

## 7. Counts

| Priority | Count | IDs |
|---|---|---|
| P0 | 0 | — |
| P1 | 19 | TASTE-001, 002, 005, 007, 011, 013, 014, 015, 025, 030, 044, 047; CLIMB-1, 2, 3, 4, 5, 6, 10 |
| P2 | 37 | TASTE-003, 006, 008, 009, 010, 012, 016, 017, 018, 019, 020, 021, 022, 023, 024, 031, 032, 033, 036, 038, 039, 040, 041, 042, 043, 045, 046, 048, 049, 050, 051; CLIMB-7, 8, 9, 11, 12, 13 |
| Withdrawn | 2 | TASTE-004, TASTE-037 (not reproduced with live rendering) |
| Keep | 2 | TASTE-034 (with a small fix), TASTE-035 |

The CLIMB rows in §4 carry these priorities: CLIMB-1 to CLIMB-6 and CLIMB-10 are P1; CLIMB-7, 8, 9, 11, 12 and 13 are P2. All of them are fixed by replacing the stage with TASTE-030 (CLIMB-10 also needs the live estimate to run on the Goal step). The four earlier PLAUSIBLE items were resolved by the headless GPU pass: CLIMB-8 and CLIMB-10 are confirmed, and TASTE-004 and TASTE-037 are withdrawn.
