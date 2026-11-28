# Unslop review: findings

Reviewer: unslop (skill `unslop` by Damir Sokolovsky, CC BY 4.0). Date: 15 November 2026. Source under review: `main` at `427ba50f`, production build served on `unslop.localhost` ports 5301 / 5302 / 5303 against the fixture API.

## 0. How this review was done, and its limits

- **Browser.** My built-in browser pane reported "hidden" for the whole session (asked the parent twice). With the pane hidden, `requestAnimationFrame` ran 2 frames in 2 s and the home canvas never mounted, so pane screenshots were not valid evidence. I used **Playwright Chromium 1243 (new headless) with `--use-angle=metal`** instead. It reports the hardware renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`, passes the app's gate and runs the live tiers. Verified on every scene page: home `.home-story` `data-tier="full"` at 1440 and 1024, `light` at 768 and 390; a live `<canvas>` (WebGL 2, three.js r187) in `.stage.home-hero-art`, the hub, the configurator `.ascent-stage[data-live=true]`, the package stage, the shop item stage and the order moment region. Idle frame time 16.7 ms p95 everywhere. Footer "Animated scenes" set to **On** (`localStorage["playora.scenes"]="on"`) on my hostname. Static posters were reviewed deliberately with scenes **Off** and with `prefers-reduced-motion: reduce`.
- **Evidence label: "headless GPU (checks passed)".** Every motion, frame-time and live-scene observation in this file carries that label (environment.md §10). The four §6 checks were recorded on `/` at 1440×900 DPR 2 on 15 November:
  - `document.visibilityState` was "visible".
  - rAF ran 122 frames in 2 s.
  - `document.timeline.currentTime` advanced 2,017 ms over the same 2 s.
  - A test IntersectionObserver fired (`isIntersecting: true`).
  - The Full-tier canvas mounted with its WebGL 2 context not lost. Renderer string: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.

  The pane turn was attempted on 15 November and was invalid. At 1440×900, after a warm-up wheel scroll, rAF ran 15 and then 2 frames in 2 s. Visibility was "visible", the timeline advanced, the IntersectionObserver fired and the canvas mounted. Because rAF was throttled, no motion evidence was taken from the pane, and the turn was handed back. Natural trackpad or wheel scrolling has not been observed; all motion evidence remains headless GPU (checks passed).
- **Caveat on timing.** Headless frame pacing is vsync-free compositing on the same GPU; frame-time numbers are indicative, not field data. No physical phone, no Safari/Firefox, no screen reader.
- **Viewports.** `d` = 1440×900 DPR 2, `l` = 1024×768 DPR 1, `t` = 768×1024 DPR 2 (touch, mobile UA), `m` = 390×844 DPR 3 (touch, mobile UA). Width is read once per document by the gate, so every viewport was a fresh page load.
- **Screenshots.** `screenshots/` (all mine). `*-full.jpg` are full-page captures; sticky headers repeat in them because of how full-page capture works, not because of a product bug. Contact sheets of sequences are in `screenshots/sheets/`. Video measurements are in `screenshots/video-test/`. `capture-log.txt` lists every capture with HTTP status, h1, tier, canvas count, page width and CLS.
- **Scripts** used for captures live only in my scratchpad; nothing in the product was changed.

---

## 1. Direction (the five lines this review judges against)

- **Product.** A marketplace where Mobile Legends players buy rank boosts, diamonds and reviewed accounts, then follow the work until it is done.
- **Character.** Exact, competitive, accountable.
- **World.** The ranked ladder: tiers from Warrior to Mythical Immortal, stars, divisions, the scoreboard after a match. Not castles, angels or treasure chests.
- **Moments.** (1) The home hero: one wide original scene of a lone player-figure at the foot of a long climb at night, with the product rising from its bottom edge. (2) The Climb: the real rank emblems on a code-built ladder with the chosen stretch lit and the live estimate beside it, used in the configurator, packages and the order record.
- **Signature.** The climb line: a jade segmented track between two rank emblems, one tick per division or star. It appears only where a climb is real (configurator, package, order progress, booster progress) and nowhere else.

## 2. Visual identity verdict: **evolve**

The chrome is close to good. The richness is in the wrong place.

**Keep**
- Green-black ground `#06110D`, text `#EEF3EC`, the green neutral ramp (`--surface-1/2/3`). It is a real brand tint and reads as "night match lobby", not template grey.
- Jade `#5BE3A0` as the one accent for the primary action, the selection and the climb line.
- Champagne `#E8C98A` only on money figures. This is one of the few deliberate rules in the product and it works: prices read instantly.
- The PLAYORA wordmark and P mark (flat, one colour, no glow).
- Playora Sans as the single family. Its wide display cut suits "competitive"; its text cut is readable at 16 px.
- Workspace shells (customer bottom tabs on phone, admin sidebar app shell) are real app proportions. Keep the structure.

**Change**
- **Imagery.** The site carries at least 17 distinct generated fantasy paintings: a winged silver knight with a halo (hero, story, hub), a stone stair, a treasure chest of diamonds, crowned knights in a cathedral, a fantasy map, a snowy castle bridge, a lightning mountain stair, a gate-castle at sunset with a cloaked figure (sign-in, with "PLAYORA" baked into the stone), a violet-lit trio in a portal (sell), an archer heroine (games, phone hub), a crowned queen (accounts), and four separate service thumbnails on the hub. None shows the product, they share no light or palette, and several use violet and magenta neon that fights the green brand. Replace all of them with one hero scene and real product material (UNSLOP-015).
- **Frames.** Every picture sits in a rounded card with a jade 60% rim (`--rim-outer: rgb(91 227 160 / .6)` plus an inner rim). That is the "neon border on every surface" sign; the accent stops meaning "action". Drop the rim; the hero scene runs edge to edge, product images get a 1 px hairline at text-colour 8% (UNSLOP-017).
- **3D.** Five live WebGL scenes exist (portal hero/hub, story, ascent, item, moment). Measured on this build they add 853 KB of transfer to the home page at 1440 (1.43 MB with scenes on vs 1.02 MB off) and a second rendering path that must stay in sync with the Static posters. In return they show a flat painting that zooms and cross-fades: the Static posters look almost the same (`sheets/home-1440-static-posters.png` vs `sheets/home-1440-a.png`). Remove the story, item and moment scenes; replace the ascent scene with a code-built ladder; keep at most one optional hero effect (UNSLOP-001, -025, -026, -007…-014).

**Proposed direction (implementable)**

| Token | Value | Use |
|---|---|---|
| `--ground` | `#06110D` | page |
| `--surface-1` | `#0B1A14` | cards, sidebar |
| `--surface-2` | `#11231B` | raised rows, inputs |
| `--surface-3` | `#182E24` | active row, hover |
| `--hairline` | `rgb(238 243 236 / .08)` | every border |
| `--text` | `#EEF3EC` | primary |
| `--text-2` | `#A9BDB1` | secondary (already in use) |
| `--text-3` | `#7F978A` | meta, ≥ 4.5:1 on `--surface-1` (check) |
| `--accent` | `#5BE3A0` on `--jade-ink #04140C` text | primary action, selection, climb line |
| `--money` | `#E8C98A` | amounts only |
| `--positive` | `#4CC38A` | done states (dot only) |
| `--negative` | `#E5484D` | errors (text and dot) |
| `--warning` | `#E8B04A` | "your turn" dot only |

- **Type.** Playora Sans only. Display 64/68 at 1440 (hero), 40/44 at 390; page titles 32/36 weight 500; section titles 24/30 weight 500; body 16/24 400; meta 13/20 400 `--text-3`; numbers `font-variant-numeric: tabular-nums`. No weight above 600. Display tracking −0.02em from 40 px, 0 below 16 px.
- **Radius.** Controls 8, cards 12, panels and dialogs 16, nested = outer − padding (min 4). Pills only for real chips (filter chips), not for status.
- **Spacing.** 4 px grid; page gutter 64 (1440), 32 (1024), 24 (768), 16 (390); section gap 96 / 64 / 48; card padding 24 / 20.
- **Icons.** One line set (lucide is already in use), 16 px in rows and 18 px in nav, stroke 1.5, colour `--text-2`.
- **Imagery.** One wide painted night scene in the hero (asset A-01), the rank emblems (A-04), the account listing photos the sellers upload, and an original diamond-bundle object set for shop items without supplier art (A-05). Nothing else.
- **Motion language.** One curve `cubic-bezier(0.22, 1, 0.36, 1)`. Hover/press 140 ms (colour and surface only; press scale 0.98). Menus and popovers 180 ms fade + 8 px rise. Climb fill 320 ms. One hero entrance on load (fade + 12 px rise, 400 ms, 50 ms stagger over three items). No scroll-driven scenes, no ambient loops, no parallax. `prefers-reduced-motion`: all durations 0 except opacity fades ≤ 120 ms.
- **3D role.** None required. Optional: one hero depth effect on the A-01 scene (subtle pointer-following parallax ≤ 8 px on the two depth layers, desktop fine pointer only, off under reduced motion and Save-Data). If the owner declines even that, the hero is a static image.

---

## 3. Owner finding 1: the storyline and the 3D

**What is wrong**

1. **It tells the visitor nothing new.** The six chapters (Boosting, Shop, Accounts, News, Climb, Buying) repeat the four service links that sit directly above them in the hero (`home-1440-00-hero.png`), with one sentence each. A 3,848 px scroll section delivers four sentences, one rank picker and the "How buying works" list.
2. **The pictures are generic and unrelated.** Each chapter's picture is a fantasy painting (stair, chest, knights, map, castle bridge) that could belong to any fantasy game or NFT site. The product's own world, ranks and progress, appears only as two small emblems in the Climb chapter.
3. **The 3D is not perceptible as 3D.** The "camera flight through layered dioramas" is, on screen, a framed rectangle on the right whose painting zooms and dissolves into the next. Static posters at the same scroll positions look almost the same (`sheets/home-1440-static-posters.png`).
4. **Text and picture fall out of step.** At 1440 the picture lags the text by up to a chapter: "Shop" heading beside the stair (Boosting) picture (`home-1440-03-y1350.png`), "Accounts" heading beside the chest (`story/slow-010` in `sheets/story-1440-slow-scroll-frames-1.png`), "News" beside the knights at 1024 (`sheets/home-1024-scroll.png`). See UNSLOP-002.
5. **Ugly resting states.** Because the cross-fade is a direct function of scroll, stopping between chapters freezes a double exposure: two paintings at half opacity (`home-1440-06-y2700.png`, `sheets/home-1024-scroll.png` frame 03). See UNSLOP-003.
6. **Duplicate opening image.** The winged knight from the hero card reappears as the first story frame directly below it (`home-1440-01-y450.png`), and again as the game hub hero.
7. **Cost.** 853 KB more transfer on desktop than with scenes off; fast scroll hitches (14 of 252 frames over 33 ms, worst 117 ms; End key 267 ms; UNSLOP-004).

**What should replace it**: see UNSLOP-001. In short, remove the story and give the home page one composed hero (a wide scene plus a live Climb preview rising from its bottom edge), then real product sections that show actual offers with prices.

## 4. Owner finding 2: scroll-driven video for the storyline

**My measurements (this build, this machine, 15 November).** Source footage: 288 frames of the live story flight rendered by the current scene at 1288×1360 (DPR 2), i.e. the same painterly, detail-heavy content a generated scroll video would carry. Encoded with Apple VideoToolbox through AVFoundation at 30 fps, 1280×1344 (desktop) and 640×672 (phone). Quality judged by eye on 1:1 crops (`video-test/quality-crops-h264-hevc.png`). The PSNR column is relative only: a colour-conversion offset caps it near 29 dB. Raw table: `video-test/encode-results.txt`.

| Encode (9.6 s, 288 frames) | Size | Quality on 1:1 crop | Random seek+decode (AVFoundation, M4) |
|---|---|---|---|
| H.264, keyframe every 300, 4 Mbps | 4.5 MB | good | 66 ms (stutters when scrubbing back) |
| H.264, keyframe every 8, 2 Mbps | 2.5 MB | soft, blocky cloak | 14 ms |
| H.264, keyframe every 8, 4 Mbps | 4.9 MB | good | 15 ms |
| H.264, keyframe every 8, 8 Mbps | 9.7 MB | near source | 16 ms |
| H.264, all-intra, 4 Mbps | 5.9 MB | blocky, worse than k8 at the same size | 13 ms |
| HEVC, keyframe every 8, 4 Mbps | 5.7 MB | good | 14 ms |
| Phone 640×672, H.264 k8, 2 Mbps | 2.5 MB | acceptable | 12 ms |
| AVIF image sequence, q55, per frame | 93 KB (1280) / 39 KB (640) | good | decode per frame; 120–240 frames = 11–22 MB desktop |

Extrapolated to a full-bleed 16:9 story of 12 s (360 frames): about **6–7 MB** at "good" (H.264 k8 ≈ 0.08 bpp) and **12–14 MB** at "near source" on desktop; **3–4 MB** for a 720×1280 phone cut. AV1 would save roughly 30% where supported (not measured: no AV1 encoder on this machine). The current WebGL story costs about **0.67 MB** of images plus 0.16 MB of three.js on desktop.

**Comparison**

| Option | Bytes (desktop / phone) | Quality | Phone | Accessibility | Loading | Verdict |
|---|---|---|---|---|---|---|
| Current WebGL dioramas | ~0.85 MB / 0.22 MB images (phone gets posters) | flat painting, dissolves; ghosting between chapters | posters only | posters + skip link; motion off under reduced motion | lazy after load; hitches on fast scroll | remove |
| Scroll-scrubbed video | 6–14 MB / 3–4 MB | high if k ≤ 8 and ≥ 4 Mbps | iOS Safari seeks are coarse and often show the previous keyframe; must preload the whole file to scrub; data-heavy | needs captions-free alternative text per beat; must stop under reduced motion (show poster frames) | must download most of the file before scrubbing feels right; first scrub shows grey or a stale frame | not recommended |
| Image sequence on canvas | 11–22 MB / 4.7 MB | high | memory heavy (each decoded 1280 frame ~6.9 MB) | same as video | many requests; decode stalls | no |
| Video + canvas overlays (ranks, text) | video cost + overlay code | high | as video | as video | as video | no |
| Hybrid: static hero scene + one short non-scroll clip (plays once on entry, 3–4 s) | 0.25 MB image + 1–1.5 MB clip (optional) | high | phone gets the still | stops under reduced motion; never blocks content | clip loads after first paint | acceptable as an option |
| **No 3D story: one hero scene + live code-built Climb + real offers** | **~0.25 MB image** | high | same layout, stacked | full; everything is real text | instant; nothing to scrub | **recommended** |

**Recommendation.** Do not build a scroll-scrubbed story. The cost (8–16× today's story bytes) buys a smoother version of a section that has no content worth scrolling through. Spend the bytes on one excellent still hero scene (A-01) and make the Climb the interactive moment, because it shows the customer's own order. If the owner still wants motion in the hero, ship the optional 4 s one-shot clip A-03 (not scroll-linked), loaded after first paint, desktop only, skipped under reduced motion and Save-Data. If the owner insists on a scroll-scrubbed story after all, the minimum viable spec is in A-03b: 12 s, H.264 High, keyframe every 6 frames, 4–5 Mbps desktop and 1.5–2 Mbps phone cut, preload fully before enabling scrub, Static posters until ready.

## 5. Owner finding 3: the configurator "Climb" rank stage

All on `/games/mobile-legends/boosting/custom`, Goal step, Chromium (hardware GPU), live tier unless stated. Bugs are UNSLOP-007 to UNSLOP-013; the replacement design is UNSLOP-014.

| ID | Bug | Viewport | Repro (short) |
|---|---|---|---|
| UNSLOP-007 | Feedback happens off-screen: when the target rank cards are in view, the stage is 216–594 px above the viewport | all four | Pick current, scroll to Target rank, pick one |
| UNSLOP-008 | The jade route is a straight screen-space line; on long climbs it leaves the winding painted stair | 1440 (all) | Current Epic, target Mythical Immortal |
| UNSLOP-009 | Emblems tiny (≈30 px at 1440, ≈20 px at 390), unlabelled, blurry; middle ranks invisible | all | Current Warrior, target Mythical Immortal |
| UNSLOP-010 | Click and drag on the stage do nothing except on a direct hit on a small emblem; ranks outside the framed stretch can never be clicked; mouse only | 1440 | Warrior→Elite, click the upper stairs, drag upward |
| UNSLOP-011 | Live and Static stages are different designs (painting with no labels vs plates with names) | 1440 on/off | Toggle "Animated scenes" |
| UNSLOP-012 | Continue with no goal chosen jumps to Details and shows "Estimate USD 5.20"; URL says `?step=review` | 1440 | Load page, press Continue in "Your boost" |
| UNSLOP-013 | Same current and target shows one emblem and no message; nothing explains why there is no estimate | 1440 | Current = target = Mythical Glory |

---

## 6. All findings

Priority: **P0** broken, **P1** major, **P2** polish. Effort: S (≤ 1 day), M (2–4 days), L (≥ 1 week).

### Storefront: home and story

#### UNSLOP-001: Replace the home scroll story
- **App / route / state / viewport.** Storefront, `/`, default (rich), all four; live Full at 1440/1024, Light at 768/390, Static with scenes off.
- **Evidence.** `sheets/home-1440-a.png`, `sheets/home-1440-b.png`, `sheets/story-1440-slow-scroll-frames-1.png` and `-2.png` (30 frames, wheel 40 px every 50 ms), `sheets/home-1024-scroll.png`, `sheets/home-390-scroll.png`, `sheets/home-1440-static-posters.png`.
- **Problem.** See §3: 3,848 px of story that repeats the hero links, generic fantasy paintings, 3D that reads as a zooming picture, desynced text, ghosted rest states, extra 853 KB.
- **Decision.** Replace.
- **Reason.** One bright element per screen. The story's richness sits in decoration, not in the product.
- **Specification.**
  - Remove `HomeStory` and its chapter nav, "Skip the story" link and story stage. Keep the chapter copy only where it says something specific (moved into the sections below).
  - **Hero (first screen, `min-block-size: 100svh` minus header, natural height on phone).** Full-bleed scene A-01 behind the whole hero, subject on the right third, calm sky on the left. Text block on the left at the optical centre (≈ 42% from top): h1 "Rank boosts, diamonds and accounts for Mobile Legends" (64/68 px, weight 500, max 12ch per line, 2–3 lines; 40/44 on phone), one line of `--text-2` 18/28 ("See your price before you pay. Follow every step of your order."), then two actions: primary "Build your climb" (jade, 48 px), secondary text link "Browse packages". The four service links become a quiet row of text links with 16 px icons under the actions (Boosting, Shop, Accounts, News), no cards.
  - **Product rising from the bottom edge.** A 720×200 px panel (`--surface-1`, 16 radius, hairline) overlaps the hero's bottom by 96 px: the live Climb preview (UNSLOP-014 component, compact mode): two rank selects, the ladder track and the live estimate in champagne from the real estimate endpoint, plus "Continue in the configurator". On phone it sits below the hero text, full width.
  - **Below the hero, in this order.** (1) "Packages": the real featured offers as a 3-column grid of price cards (UNSLOP-019). (2) "Shop": 4 real shop items. (3) "Accounts": 3 real listings with their seller photos. (4) "How buying works" (keep the 4-step stepper; it is good). (5) Sell your account (text + one action, no art). (6) Reviews, FAQ, coming games.
  - Responsive: hero text over the scene down to 768; at 390 the scene becomes a 4:5 crop (A-02) above the text.
  - Accessibility: scene `alt=""` (decorative) because the h1 carries the meaning; the Climb preview is a form with real labels.
  - Motion: one entrance (h1, sub, actions: fade + 12 px rise, 400 ms, 50 ms stagger). Nothing on scroll.
- **Priority.** P1. **Effort.** L. Depends on A-01, A-02 and UNSLOP-014.
- **Assets.** A-01, A-02 (optional A-03).
- **Backend/API.** No. (Featured offers, shop items, listings and the estimate already come from existing endpoints.)

#### UNSLOP-002: Story text and picture out of step
- **Where.** `/`, Full tier 1440 and 1024.
- **Evidence.** `home-1440-03-y1350.png` (Shop heading, Boosting stair picture), `sheets/story-1440-slow-scroll-frames-1.png` frames 009–010 (Accounts heading, chest picture), `sheets/home-1024-scroll.png` frame 02 (Shop heading, stair).
- **Problem.** The camera position is a function of scroll that does not match where each chapter's text sits; the active chapter label in the nav also disagrees with the picture.
- **Decision.** Remove (resolved by UNSLOP-001). If the story were kept, tie picture changes to the chapter whose heading crosses 40% of the viewport, not to a continuous camera path.
- **Priority.** P1 (as part of 001). **Effort.** —. **Assets.** none. **Backend.** No.

#### UNSLOP-003: Double-exposure resting state between chapters
- **Where.** `/`, Full tier, 1440 and 1024, any scroll position between two chapters.
- **Evidence.** `home-1440-06-y2700.png` (knights showing through the map), `sheets/home-1024-scroll.png` frame 03.
- **Problem.** A scroll-scrubbed dissolve has no resting point: stop scrolling mid-way and the picture stays a muddy 50/50 blend.
- **Decision.** Remove (with 001). Any future scroll-linked transition must snap to a chapter at rest.
- **Priority.** P1. **Effort.** —. **Assets.** none. **Backend.** No.

#### UNSLOP-004: Hitches during fast scroll and jumps
- **Where.** `/`, Full tier, 1440.
- **Evidence.** Measured with rAF timing: slow wheel scroll 3 of 740 frames over 33 ms (max 117 ms); fast wheel scroll (300 px every 16 ms) 14 of 252 frames over 33 ms, 5 over 50 ms, max 117 ms; End key 2 frames over 33 ms, max 267 ms.
- **Problem.** Texture uploads and diorama loads land on the scroll path.
- **Decision.** Remove (with 001). No replacement scene should load textures during scroll.
- **Priority.** P2. **Effort.** —. **Assets.** none. **Backend.** No.

#### UNSLOP-005: The same winged knight three times
- **Where.** `/` hero card, `/` first story frame, `/games/mobile-legends` hub hero (desktop); the phone hub instead shows the archer heroine from `/games`.
- **Evidence.** `home-1440-00-hero.png`, `home-1440-01-y450.png`, `hub-d.png`, `hub-m.png`.
- **Problem.** Repetition makes the art feel like filler, and desktop and phone disagree about which image is the game's key art.
- **Decision.** Replace with one hero scene (A-01) on home only; game hub uses no painting (UNSLOP-016).
- **Priority.** P2. **Effort.** S. **Assets.** A-01. **Backend.** No.

#### UNSLOP-018: Hero composition
- **Where.** `/`, 1440 and 1024.
- **Evidence.** `home-1440-00-hero.png`, `home-1440-hero-crop-1x.png`.
- **Problem.** 88 px weight-560 headline in four lines on the left, a portrait art card with a jade rim on the right, a 2×2 grid of service rows plus a separate "Sell your account" button stacked under it. Two competing visuals, five actions, no primary.
- **Decision.** Redesign (spec in UNSLOP-001 hero).
- **Priority.** P1. **Effort.** M. **Assets.** A-01. **Backend.** No.

#### UNSLOP-019: Featured offers grid
- **Where.** `/` Featured offers, 1440/1024; same pattern on the hub.
- **Evidence.** `home-1440-10-y4500.png`, `home-1440-11-y4950.png`.
- **Problem.** Three 230 px cards in a 4-column grid leave an empty column; every card wears a "Featured" badge (meaningless when all are featured); "7 remaining · Ends in 2 days" sits in the same weight as the price; footnote "Not reserved…" floats under the grid.
- **Decision.** Fix.
- **Specification.** Grid `repeat(auto-fill, minmax(280px, 1fr))`, gap 16; card padding 24, radius 12, `--surface-1`, hairline. Content order: kind (13 px `--text-3`: "Fixed package", "Account", "Shop item"), title (18/24 500), the climb line with two emblems when the offer is a climb (UNSLOP-014 compact), price row: champagne price 24/28 tabular + struck original 14 px `--text-3` + "−10%" as plain text, then meta "7 left · ends in 2 days" 13 px `--text-3`. No "Featured" badge (the section title says it). Footnote moves into the section intro line.
- **Priority.** P2. **Effort.** S. **Assets.** none (emblems: A-04). **Backend.** No.

#### UNSLOP-020: Orphan "24/7" under the FAQ heading
- **Where.** `/` Questions, all widths.
- **Evidence.** `home-1440-13-y5850.png`, `sheets/home-390-scroll.png` frame 09.
- **Problem.** A lone "24/7" label under "More answers in How it works" with no noun.
- **Decision.** Fix: "Support answers 24/7" as one 14 px `--text-2` line, or remove.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No (support hours come from site content).

#### UNSLOP-021: Phone hero has a button that points at the grid below it
- **Where.** `/`, 390.
- **Evidence.** `sheets/home-390-scroll.png` frames 00–01.
- **Problem.** "Choose a service" (full-width jade) sits directly above the four service tiles it scrolls to, then a second "Choose a service" button repeats.
- **Decision.** Remove the button; follow UNSLOP-001's phone order (scene, h1, sub, primary "Build your climb", the four text links).
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

### Storefront: configurator Climb (owner finding 3)

#### UNSLOP-007: Climb feedback happens off-screen
- **Where.** `/games/mobile-legends/boosting/custom`, Goal step, all four viewports, live and Static.
- **Evidence.** Measured with the target rank group centred in the viewport after choosing Epic → Mythic: stage bottom at −216 px (1440×900), −362 px (1024×768), −242 px (768×1024), −594 px (390×844); stage `position: relative` (not sticky). `climb-d-14-picking-target-viewport.png`, `climb-l-14-…`, `climb-t-14-…`, `climb-m-14-…`.
- **Repro.** 1. Open the page. 2. Choose a starting rank. 3. Scroll to "Target rank / division". 4. Choose a target. The stage above animates its reframe where nobody sees it.
- **Decision.** Redesign (UNSLOP-014): the ladder sits beside the rank pickers on desktop (sticky) and in a sticky compact bar on phone.
- **Priority.** P1. **Effort.** part of 014. **Assets.** none. **Backend.** No.

#### UNSLOP-008: The route leaves the painted stair
- **Where.** Same page, live tier, every viewport; clearest at 1440.
- **Evidence.** `climb-d-10-immortal-zoom.png` (2× crop): the dashed jade line runs straight up the middle while the painted stair winds left and right, so the dashes cross cliffs and fog. Also `climb-d-06-target-immortal.png`, `climb-d-09-full-range.png`.
- **Repro.** Current Epic, target Mythical Immortal; wait 2 s for the reframe.
- **Problem.** The route is drawn on the stair layer in scene space but the reframed camera shows a curved path; the dash line does not follow it. The whole idea (ranks standing on a painted path) depends on this matching.
- **Decision.** Replace the painted stair (UNSLOP-014). Do not try to fit dashes to AI paintings.
- **Priority.** P1. **Effort.** part of 014. **Assets.** none. **Backend.** No.

#### UNSLOP-009: Emblems too small, unlabelled and blurry
- **Where.** Same page, live tier.
- **Evidence.** `climb-d-06-target-immortal.png` (target emblem ≈ 30 px at 1440), `climb-d-09-full-range.png`, `sheets/climb-epic-honor-all-viewports.png` (≈ 20 px at 390), `climb-d-10-immortal-zoom.png` (soft edges from a 176 px sprite drawn small then upscaled by the camera).
- **Problem.** On a wide climb the camera pulls back to frame the stretch, so both endpoints shrink; the live stage has no rank names, no division and no stars; middle ranks are "small ticks" that are not visible at all. The Static poster at least prints "Epic V" and "Mythical Immortal".
- **Decision.** Replace (UNSLOP-014): emblems at fixed size, names and division/stars as text.
- **Priority.** P1. **Effort.** part of 014. **Assets.** A-04 (crisp emblems). **Backend.** No.

#### UNSLOP-010: Stage click and drag barely work
- **Where.** Same page, 1440, live tier, mouse.
- **Evidence.** Warrior → Elite, then: click at the upper stairs (50%, 15% of the stage) → selections unchanged; mouse drag from 70% to 10% height → unchanged (script output in this review's log). Source: `app/scenes/scene-ascent.ts` lines 320–378 pick only on a raycast hit on a clickable emblem and drag only from the target with `pointerType === "mouse"`; the camera frames only the selected stretch, so higher ranks are outside the picture and cannot be clicked. The stage has no focusable element (`.ascent-stage [tabindex]` count 0).
- **Problem.** The stage looks interactive (pointer cursor on hover over emblems) but the only reliable control is the rank cards below. Touch users get nothing.
- **Decision.** Replace (UNSLOP-014): every emblem on the ladder is the real radio input for its rank.
- **Priority.** P1. **Effort.** part of 014. **Assets.** none. **Backend.** No.

#### UNSLOP-011: Live and Static stages are two different designs
- **Where.** Same page, 1440, scenes On vs Off; also the first paint before the scene loads at every viewport.
- **Evidence.** `climb-d-on-16-epic-honor.png` (painting, no labels) vs `climb-d-off-16-epic-honor.png` (two emblems with names on an empty 792×440 card); `climb-l-15-full.png`, `climb-m-15-full.png` show the Static plates during load, then the painting replaces them.
- **Problem.** The visitor sees one design swap into another a second after load, and the two disagree on what information is shown.
- **Decision.** Replace with one design (UNSLOP-014) that has no live/static split.
- **Priority.** P2. **Effort.** part of 014. **Assets.** none. **Backend.** No.

#### UNSLOP-012: Continue without a goal skips validation and shows a price
- **Where.** Same page, 1440, signed out, nothing selected.
- **Evidence.** `cfg-1440-continue-without-goal.png`: after pressing "Continue" in "Your boost", the stepper shows Details, the URL is `?step=review`, no field error is shown and "Estimate USD 5.20" appears. Before: only "Play on my account" and "No preference" checked; after: no rank radios checked.
- **Repro.** 1. Fresh load. 2. Press "Continue" in the summary card.
- **Problem.** A price is shown for a climb the customer never chose; the required rank fields are not enforced at the step boundary; URL step and visible step disagree.
- **Decision.** Fix.
- **Specification.** "Continue" on Goal validates current and target (and stars where required). On failure: stay on Goal, focus the first invalid group, show "Choose your current rank" / "Choose a target rank" under each group (14 px `--negative`, with a 16 px alert icon), and keep "Your boost" saying "Choose your current and target rank to see an estimate". The estimate only appears after a valid pair. Keep the URL `?step=` in sync with the visible step.
- **Priority.** P1 (money shown for an unchosen order). **Effort.** S. **Assets.** none. **Backend.** No (if the estimate endpoint returns a price for an empty goal, also flag it to the API owner, but the frontend must not call it without a valid pair).

#### UNSLOP-013: Same current and target gives no message
- **Where.** Same page, 1440.
- **Evidence.** `climb-d-08-same-rank.png`.
- **Problem.** One emblem, no route, no text; the summary stays on "Choose your goal…".
- **Decision.** Fix: when the target equals or is below current (with divisions/stars), show under the target group "Pick a target above Mythical Glory" and grey the same-and-below rank options (they already carry "Pick a rank above your current one" in their label; show it visibly, not only in the label text).
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-014: Redesign the Climb as a code-built rank ladder
- **Where.** Configurator Goal step (all viewports); compact variant in the home hero preview, package page, featured offer cards, boosting list preview, customer order Progress section and booster assignment progress.
- **Evidence.** All of 007–013; `sheets/climb-1440-states.png`.
- **Decision.** Replace the WebGL ascent scene and the painted stair with an HTML/SVG component.
- **Specification.**
  - **Structure (desktop ≥ 1024).** Two columns inside the Goal step. Left (≈ 360 px, sticky `top: 96px`): the ladder. Right: the existing form (rank pickers, divisions/stars, play mode, preferences). "Your boost" summary moves below the ladder in the same sticky column, so the ladder, the estimate and Continue are always in view while the visitor edits.
  - **The ladder.** A vertical track of the 10 tiers, Mythical Immortal at top, Warrior at bottom. Each tier is a row 48 px tall: emblem 40×40 (A-04, 2× and 3× sources), tier name 15/20 500, and for the current/target rows the division or stars as 13/20 `--text-3` ("Epic V · 3 stars"). Between rows a 2 px track at x = 20 (emblem centre), `--hairline`. Between current and target the track is jade, drawn as one segment per division/star step (2 px gap between segments), so a long climb shows its size. Current row: emblem with a 2 px `--text-2` ring and the label "Now". Target row: emblem with a 2 px jade ring and the label "Goal". Tiers outside the stretch at 60% opacity; tiers below current at 40% with "Below your rank" on hover/focus.
  - **Input model.** Each row is a real `<label>` wrapping the radio of the target group (one source of truth, no duplicate controls). The current rank is chosen in the form (it changes less often); a small "Set as current" text button on hover/focus of a row sets current. Keyboard: the ladder is the radio group (arrow keys move the target, Space selects); visible focus ring 2 px `--text` offset 2 px.
  - **Estimate.** Under the ladder: "Epic V → Mythical Honor · 23 stars" (14 px `--text-2`), then the estimate in champagne 28/32 tabular from the real estimate response, then "Our team confirms the final price" 13 px `--text-3`, then primary "Continue" (disabled-looking but focusable when invalid; on press runs UNSLOP-012 validation).
  - **Motion.** On target change the jade fill grows or shrinks from the current row to the new target with `stroke-dashoffset`/`transform: scaleY` over 320 ms, ease `cubic-bezier(0.22,1,0.36,1)`; the target ring fades in 140 ms. No camera, no scroll movement. Reduced motion: instant.
  - **Tablet (768).** Ladder becomes horizontal above the form: 10 emblems 32 px in one row (scroll-snap if needed), jade segment line under them, names only for current and goal. Sticky at top under the header (height 96 px) while the Goal fields are on screen.
  - **Phone (390).** A sticky bar under the header, 64 px: current emblem 28 px, "Epic V", a jade segmented line (one segment per tier crossed), target emblem 28 px, "Mythical Honor", and the estimate right-aligned in champagne. Tapping it expands a sheet with the full vertical ladder (same component). The existing bottom "No estimate yet / Continue" bar merges into this.
  - **States.** Empty (no current): ladder shows all tiers at 60% and the line "Choose your current rank". Current only: current ring + "Now", hint "Choose a goal". Invalid (same or below): target row with `--negative` ring and the message from UNSLOP-013. Loading estimate: the price area keeps its height and shows a 120 ms-delayed skeleton line. Estimate error: "Estimate unavailable. Try again" with a text button.
  - **Accessibility.** Ladder is a `fieldset` with legend "Target rank"; each row announces "Mythical Honor, goal, 23 stars above your current rank". The live estimate region is `aria-live="polite"`. Contrast of dimmed tiers stays ≥ 3:1 for the emblem and ≥ 4.5:1 for the name.
  - **Remove.** `AscentStageSlot` on the configurator, the stair painting, the poster split, `scene-ascent` for configure mode, and the package stage (packages use the compact ladder as a still).
- **Priority.** P1. **Effort.** M–L. Depends on A-04.
- **Assets.** A-04.
- **Backend/API.** No.

### Storefront: other pages

#### UNSLOP-015: Replace the generated fantasy paintings
- **Where.** Home hero and story, hub hero and four service thumbnails, sell section, login (customer, admin, booster), order moments, games directory key art, accounts fallback.
- **Evidence.** `sheets/home-1440-a.png`, `sheets/home-1440-b.png`, `sheets/hub-1440-hover-swaps.png`, `login-d.png`, `flow-d-admin-login-01.png`, `sheets/order-moment-request.png`, `games-d.png`.
- **Problem.** Decorative filler with no product meaning; inconsistent light and palette; violet/magenta neon in the sell and accounts art; text baked into an image ("PLAYORA" carved in the admin and customer sign-in gate).
- **Decision.** Remove all except one hero scene (A-01, A-02). Sign-in pages, hub, sell, order records and service cards carry no paintings.
- **Priority.** P1. **Effort.** M (removal) + asset time. **Assets.** A-01, A-02. **Backend.** No.

#### UNSLOP-016: Hub hero swaps to a different painting on hover
- **Where.** `/games/mobile-legends`, 1440/1024, hub view.
- **Evidence.** `sheets/hub-1440-hover-swaps.png` (hover Boosting → stair painting while its card shows a warrior; Shop → chest variant; Accounts → knights; News → map).
- **Problem.** Hovering a card changes a picture far away from the pointer; each service has two unrelated paintings; motion with no information.
- **Decision.** Remove the hover swap and the portal hero. Hub layout: game title block (key art thumbnail 64 px if the owner has rights, game name 48/52, one line), then four service rows as large text links with a one-line description and a real count or starting price from data ("Packages from USD 18.00", "8 items", "5 accounts"), no thumbnails.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No (counts and prices are already in catalog responses; if a "from" price is not available per service, show none).

#### UNSLOP-017: Jade rim on every picture
- **Where.** Every aperture/stage/poster across the storefront.
- **Evidence.** `home-1440-00-hero.png`, `hub-d.png`, `pkg-l2m-d.png`; token `--rim-outer: rgb(91 227 160 / 0.6)`.
- **Problem.** The accent becomes decoration and the pictures look like framed game UI.
- **Decision.** Remove. Images use 12 radius and a 1 px `--hairline` only when they sit on `--surface-1`; full-bleed scenes have no frame.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-022: Games directory leaves half the row empty
- **Where.** `/games`, 1440/1024.
- **Evidence.** `games-d.png`.
- **Problem.** One live game in a 50%-wide card with its title outside the image; the right half is empty; "Coming later" cards below use more paintings.
- **Decision.** Fix: live games as full-width rows (120 px tall): key art thumbnail 160×90 (if licensed), name 24/30, the four services as text with counts, "Open" arrow. Coming games as a plain text list "Coming: World of Warcraft, League of Legends, VALORANT, Dota 2, Wild Rift" with a "Get notified" link if alerts exist.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-024: Boosting list preview defaults to Warrior III → Mythical Immortal
- **Where.** `/games/mobile-legends/boosting`, 1440/1024 (sticky "Climb preview" aside), 390 (Custom boost card).
- **Evidence.** `boostlist-d.png`, `boostlist-m.png`.
- **Problem.** The preview shows the most extreme climb by default, which no one buys and which reads as an advert.
- **Decision.** Replace with the compact ladder of the hovered/focused package (UNSLOP-014 compact); with nothing focused, show the first package's climb.
- **Priority.** P2. **Effort.** S. **Assets.** A-04. **Backend.** No.

#### UNSLOP-025: Remove the shop item 3D gem
- **Where.** `/games/mobile-legends/shop/:id` for "Diamonds" items without their own art, all widths.
- **Evidence.** `sheets/shop-item-and-package-stage.png`, `shopitem-100-d.png`, `shopitem-100-m.png`.
- **Problem.** A generic low-poly crystal on a plinth floating in an empty 755×472 box with "Turn left / Turn right / Reset view". It is the "floating crystal" filler sign and tells the buyer nothing they need (amount, region, delivery, price).
- **Decision.** Remove the item scene. Use an original diamond-bundle object image by tier (A-05) at 320 px on the left, or no image and a large typographic amount ("55" 96/96 tabular, "Diamonds" 16 px) as the shop cards already do well.
- **Priority.** P2. **Effort.** S. **Assets.** A-05 (optional). **Backend.** No.

#### UNSLOP-026: Remove the order "moment" paintings
- **Where.** `/orders/:id` customer, 1440, all three moment states:
  - request: order 7d8c169a on 5301;
  - payment: `/orders/a211eed5-…/payment` on the corrected fixture 5304;
  - completed: `/orders/f188c5f3-…/progress` on 5304.
  All headless GPU (checks passed).
- **Evidence.** `sheets/order-moment-request.png`, `moment-7d8c169a-0.png` ("Skip animation" chip visible) and `moment-7d8c169a-8.png`; `sheets/order-moments-payment-completed.png`, `moment2-d-payment-*.png` and `moment2-d-completed-*.png`. Payment and completed show the same snowy castle-bridge painting; a rank emblem fades in at the gate, and the "Skip animation" chip disappears after about 1.5 s.
- **Problem.** All three moments use a 280 px painting inside a transactional record:
  - Request: it sits between "No payment is due for this request" and "Order options", pushing the actions below the fold.
  - Payment: it sits under the receipt, at the end of the page.
  - Completed: it sits between the shared chat and the review.
  The same picture stands for "requested", "paid" and "finished", so it says nothing about the state.
- **Decision.** Remove. The order record's moment is the progress itself: the compact climb ladder (for boosts) in the Progress section showing the rank reached so far, from real progress data.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No (only shows rank reached if the progress payload already carries it; otherwise show the percentage the booster reported, which it does today: "60% reported").

#### UNSLOP-027: Missing-art fallback looks broken
- **Where.** `/games/mobile-legends/news`, `/games/mobile-legends/news/:article`, 1440 (fixture serves no article images, so the fallback is what renders).
- **Evidence.** `news-d.png`, `article-d.png`.
- **Problem.** Large empty cards with a tiny centred "Artwork unavailable" label; on the article a full-width pill-shaped strip with the same text. It announces a failure where there is nothing to apologise for.
- **Decision.** Fix: articles without art render as text cards (title 20/26, dek 2 lines, meta) with no image slot; the article page omits the hero slot. Only a real load failure of an existing image shows a neutral `--surface-2` block with no text.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-028: Sign-in pages
- **Where.** `/login`, `/admin/login`, `/booster/login`, all widths.
- **Evidence.** `login-d.png`, `flow-d-admin-login-01.png`, `sheets/flows-login-dialogs.png`.
- **Problem.** A fantasy castle painting with "PLAYORA" carved into it fills half the page; staff portals use the same art; the terms checkbox sits below the submit button, so the error "Accept the account terms to continue" appears after pressing; "Visit storefront" (header) and "Visit the PLAYORA website" (card) duplicate.
- **Decision.** Redesign.
- **Specification.** Centred card 400 px wide on `--ground`, no art. Order: wordmark, h1 "Sign in to PLAYORA" (staff: "PLAYORA Admin" / "PLAYORA Pro" as a 13 px label above "Sign in"), Google button (when available), divider "or", email field, terms checkbox, primary "Send code", then "Lost access to your email?" as a text link. Staff: no terms duplication if staff terms differ; one "Back to the storefront" link in the header only.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-029: "Sign out" is the primary button on the staff authenticator step
- **Where.** `/admin/login` after the email code, 1440.
- **Evidence.** `flow-d-admin-login-02-mfa.png`: a jade "Sign out" button above "Verify authenticator".
- **Problem.** The destructive escape is styled as the main action.
- **Decision.** Fix: "Verify" is the only primary; "Use a different account" becomes a text link under it.
- **Priority.** P1. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-030: Two navigation bars with the same links on game pages
- **Where.** Every `/games/:slug/*` page, 1024 and up.
- **Evidence.** `cfg-1440-00-initial.png` (site nav "Boosting Shop Accounts News" and game nav "Boosting Shop Accounts News Reviews", both underlined on Boosting).
- **Problem.** Two underlined "Boosting" items, 122 px of chrome before the breadcrumb.
- **Decision.** Fix: on game pages the site header keeps only the logo, "Games ▾", Help and account; the game bar carries the sections. One underline.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-031: Configurator page structure
- **Where.** `/games/mobile-legends/boosting/custom`, 1440.
- **Evidence.** `cfg-1440-00-initial-full.png` (as `sheets` source), `cfg-1440-00-initial.png`.
- **Problem.** "Your goal" card contains a picture card (nested frames); the stepper says Goal / Details / Review but the Goal step holds play mode, region, server, lane, win-rate and hours too; two "Continue" buttons (summary and form bottom); "How pricing works" disclosure separated from the price.
- **Decision.** Fix together with UNSLOP-014: Goal = ranks only (ladder + pickers); Details = play mode, region, server, lane/heroes, win-rate, timing, coupon; Review = the existing review. One Continue (in the sticky summary; the form-bottom one becomes the same button on phone). "How pricing works" moves under the estimate as a text link opening a popover.
- **Priority.** P2. **Effort.** M. **Assets.** none. **Backend.** No.

#### UNSLOP-041: Shop error state mixes a retry primary with stale results
- **Where.** `/games/mobile-legends/shop`, scenario `error`, 1440.
- **Evidence.** `flow-d-shop-error.png`.
- **Problem.** Red sentence plus a jade primary "Retry filter options" above a product grid that still shows (server-rendered) items.
- **Decision.** Fix: a quiet inline notice above the filters ("Filters could not load. Try again" with a text button), `--negative` icon only, no primary.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-042: Empty email shows the same error twice
- **Where.** `/login`, submit with empty email, 1440.
- **Evidence.** `flow-d-login-01-empty-submit.png`.
- **Problem.** "Complete this field." under the input and again in a summary list "Check the highlighted fields · Email address: Complete this field."
- **Decision.** Fix: on single-field forms, inline error only ("Enter your email address").
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

### Workspaces (customer, booster) and global

#### UNSLOP-032: Workspace pages shift on load and show "Sign in" while signed in
- **Where.** Every customer and booster workspace page at 1440 and 1024 (`/account`, `/orders`, `/orders/:id`, `/account/wallet`, `/support`, `/booster/*` …). Phone: CLS 0.
- **Evidence.** CLS per page from `capture-log.txt` (desktop): `/orders` 0.93, `/privacy` 0.93, `/orders/:id` 0.30–0.95, `/account/sessions` 0.44, `/account` 0.37, `/booster/calendar` 0.55, `/booster/earnings` 0.49. Shift sources: `.experience.workspace-experience` and `.site-footer` at ≈ 250 ms, then `.header-actions`. `flow-d-orders-slow.png` (with 4 s latency): the page is only a centred "Orders" heading and a spinner, header shows "Sign in", no sidebar.
- **Problem.** The loading shell is a different layout from the loaded shell, so the footer and content jump by most of the viewport; the header briefly tells a signed-in customer to sign in.
- **Decision.** Fix.
- **Specification.** Render the workspace frame (sidebar, header account slot as a 32 px skeleton chip, page title) from the first paint; only the content area shows a skeleton (rows at their final height). Never render "Sign in" while the session request is pending. Target CLS < 0.05.
- **Priority.** P1. **Effort.** M. **Assets.** none. **Backend.** No.

#### UNSLOP-043: Phone wallet chip shows cash and credit added together
- **Where.** Header wallet chip, customer and booster, 390 (and below the width where the long label collapses).
- **Evidence.** Visible text "USD 75.61" at 390 for Maya, whose wallet is "USD 65.61 cash · USD 10.00 credit" at 1440; the accessible name stays split ("Wallet, cash USD 65.61, spending credit USD 10.00"). `account-m.png`, `sheets/phone-workspaces.png`.
- **Problem.** Spending credit cannot be withdrawn; summing it with cash in the only visible number overstates what the customer has.
- **Decision.** Fix: phone chip shows cash only ("USD 65.61") with a 6 px jade dot when credit exists; the wallet page and the chip's popover show the split.
- **Priority.** P1 (money presentation). **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-033: Customer overview uses a narrow column at 1440
- **Where.** `/account`, 1440 and 1024.
- **Evidence.** `account-d.png`.
- **Problem.** "Needs you" and "In progress" are a 440 px column; the right 60% of the content area is empty, while `/orders` uses full width.
- **Decision.** Fix: two columns at ≥ 1200: left 2/3 "Needs you" then "In progress"; right 1/3 wallet summary (cash in champagne, credit, Top up), then "Recent messages" (3 rows). One content max-width (1120) for every workspace page.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-034: Status chips in many hues
- **Where.** `/orders`, `/support`, `/account`, admin lists, booster lists.
- **Evidence.** `orders-d.png`, `support-d.png`, `a-customers-d.png`, `sheets/order-records-1440.png`.
- **Problem.** Amber "Awaiting payment", blue "Delivery processing", bright jade "Unread messages", green "Active" on every customer row, rose, violet: each row has two or three coloured pills, so nothing stands out and the accent is diluted.
- **Decision.** Fix: status as text 13 px `--text-2` with an 8 px dot: `--warning` when the customer must act, `--accent` when PLAYORA is working, `--positive` when done, `--text-3` when ended, `--negative` when failed. "Unread messages" becomes "2 unread" in `--text` next to the message icon. In admin tables, omit the default state entirely ("Active" shows nothing; only "Suspended" shows).
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-035: Activity list is a column of underlined links and buttons
- **Where.** `/notifications`, `/booster/notifications`, `/admin/notifications`, 1440.
- **Evidence.** `notifications-d.png`.
- **Problem.** Every item's title is an underlined jade link with "· Unread" appended, plus a "Mark read" button per row.
- **Decision.** Fix: rows 56 px, title 15 px `--text` (unread) or `--text-2` (read), an 8 px jade dot for unread, time right-aligned 13 px `--text-3` tabular; the whole row is the link; "Mark all read" once in the header; per-row mark-read on hover as an icon button with a tooltip.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-036: Booster pages show the raw service key "rank_boost"
- **Where.** `/booster/earnings`, `/booster/orders`, `/booster/orders/:id` (all widths).
- **Evidence.** `b-earnings-m.png` ("Mobile Legends · rank_boost"), `flow-d-booster-order.png` ("Mobile Legends · rank_boost"), `sheets/phone-workspaces.png`.
- **Problem.** An internal identifier as visible copy.
- **Decision.** Fix: show the service's public name ("Custom rank boost") from the catalog; fall back to "Boost" if missing.
- **Priority.** P1 (copy bug, visible to staff daily). **Effort.** S. **Assets.** none. **Backend.** No (the public name is in the catalog response; if the booster API omits it, list it as a needs-backend item: add `service_name` to the assignment payload).

#### UNSLOP-040: "Refresh" buttons everywhere
- **Where.** `/orders` "Refresh", `/account/wallet` "Refresh wallet", `/notifications` "Refresh activity", `/sell` "Refresh submissions", admin "Refresh directory / operations / finance / media / products / catalogs", booster "Refresh sessions / queue / earnings".
- **Evidence.** `orders-d.png`, `wallet-d.png`, `a-customers-d.png`, `b-today-m.png`.
- **Problem.** A manual refresh button on nearly every page adds a control per screen and suggests the data is unreliable.
- **Decision.** Fix: refresh on focus/visibility and after actions (the app already polls some views); keep one quiet icon button (16 px, tooltip "Refresh") only on queues staff watch (admin orders, support, finance queues).
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-046: Order record copy: three date formats, internal wording, repeated status change
- **Where.** `/orders/:id`, customer, Progress & sessions and the "Latest update" block. Checked on the corrected fixture `unslop.localhost:5304` (fixture 8101), order f188c5f3 and order a211eed5, 1440.
- **Evidence.** `fixed-order-d-completed-top.png` and `fixed-order-d-payment-top.png`. Page text on 5304:
  - "Estimated start window: 11/6/2026, 12:52:01 PM GMT+7 – 11/17/2026, 7:50:58 AM GMT+7"
  - "Calculated Nov 9, 2026, 02:43"
  - "By PLAYORA support · 15 Nov, 09:12 · 2 h ago"
  - "Delivery forecast needs review: execution or assigned capacity changed. The previous range is retained for reference."
  - "Status changed from Awaiting payment to In queue." followed by chips "Awaiting payment → In queue"
- **Problem.**
  - One page uses three date formats, two of them with seconds and a time-zone suffix.
  - The forecast note is staff language ("execution or assigned capacity").
  - The status change is said twice, once in the sentence and again in the chips.
  - (The finish window on f188c5f3 ending before it starts is a fixture artifact, per environment.md §5, and is not part of this finding.)
- **Decision.** Fix.
- **Specification.**
  - One date format everywhere in workspaces: "15 Nov, 09:12" for this year, "15 Nov 2025, 09:12" for other years. No seconds.
  - Show the zone once per page ("Times in Asia/Jakarta"), not per value.
  - Write windows as "6–17 Nov"; keep exact timestamps in a title tooltip.
  - Customer copy for the forecast change: "Your booster's schedule changed. We'll confirm a new finish date."
  - Latest update: keep the chips and drop the sentence. Under the chips, the reason in 14 px `--text-2`; then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

### Admin

#### UNSLOP-037: Overview stat tiles
- **Where.** `/admin` Overview, 1440.
- **Evidence.** `a-overview-d.png`.
- **Problem.** Ten equal tiles, five of them titled "Customer withdrawals · Processing" with different numbers; tiles repeat the label instead of naming what differs.
- **Decision.** Fix: one row of four compact figures that matter for today ("Orders waiting", "Messages waiting", "Withdrawals to send", "Sessions in the next 24 h"), each with the number 32/36 tabular and "oldest 2 h ago" 13 px. Below, one table "Needs attention" (type, item, age, action). No tiles per item.
- **Priority.** P2. **Effort.** M. **Assets.** none. **Backend.** No (counts come from existing overview data; if a count is not provided, omit that figure).

#### UNSLOP-038: Admin catalog: one primary per game card
- **Where.** `/admin/catalog`, 1440.
- **Evidence.** `a-catalog-d.png`.
- **Problem.** Six jade "Edit …" buttons on one screen.
- **Decision.** Fix: games as a table (Game, slug, state, revision, updated) with the whole row as the link; one primary on the page at most.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-039: Editor lock on phone is partial
- **Where.** `/admin/shop/:id` (and other editors) at 390.
- **Evidence.** `a-shop-product-m.png`: "Use a larger screen for editing." notice, then the full tab set and fields still render below.
- **Problem.** The notice says one thing, the page does another.
- **Decision.** Fix: below 768 show the record summary (read-only) and the notice; hide edit tabs and inputs, or allow editing and drop the notice. Pick one per editor.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

### Global

#### UNSLOP-044: Footer "Animated scenes" control
- **Where.** Storefront footer, all widths.
- **Evidence.** `home-1440-14-y6300.png`.
- **Decision.** Remove once UNSLOP-001/014/025/026 land (nothing left to animate). If the optional hero effect ships, keep a single "Reduce motion" toggle in Preferences instead of the footer.
- **Priority.** P2. **Effort.** S. **Assets.** none. **Backend.** No.

#### UNSLOP-045: Spacing and radius rhythm (global pass)
- **Where.** All three apps.
- **Evidence.** `cfg-1440-00-initial.png` (card in card), `wallet-d.png` (12/16/20 radii side by side), `a-finance-d.png` (nested panels).
- **Decision.** Fix with the tokens in §2: one card radius (12), panels 16, controls 8, nested radius = outer − padding; no card inside card (use a hairline divider instead).
- **Priority.** P2. **Effort.** M. **Assets.** none. **Backend.** No.

---

## 7. Things I judged good (keep)

- Shop cards: big typographic amount ("55 Diamonds") with region flag and price; honest and readable (`shop-d.png`).
- Order record: "Your turn / PLAYORA's turn" chip, latest update with From → To, the four-step progress line (`sheets/order-records-1440.png`). Keep; restyle chips per UNSLOP-034.
- "How buying works" stepper (home).
- Account listing detail: price breakdown (base, 5% fee, total in champagne), gallery thumbnails (`account-100-d.png`).
- Customer phone shell with bottom tabs and counts.
- Admin app shell: sidebar groups, command search "Find a module ⌘K", dense tables with Comfortable/Compact.
- Error and empty states are plain and actionable (`flow-d-orders-empty.png`, `flow-d-orders-error.png`, `flow-d-admin-orders-error.png`).
- No horizontal overflow on any captured public page at 768 or 390 (`scrollWidth` equal to viewport on all 42 captures).

---

## 8. Coverage

Legend: ✓ seen (screenshot of first screen + full page unless noted); 1 = first screen only; – not checked. Tier noted for scene pages. "Scenes off" = Static posters; "RM" = reduced motion.

### Storefront public

| Route | State | 1440 | 1024 | 768 | 390 | Notes |
|---|---|---|---|---|---|---|
| `/` | rich | ✓ Full, scroll sequence, slow/fast scroll timing | ✓ Full, scroll sequence | ✓ Light, scroll sequence | ✓ Light, scroll sequence | scenes off ✓ (1440); RM + On ✓ (1440) |
| `/games` | rich | ✓ | ✓ | ✓ | ✓ | |
| `/games/mobile-legends` | hub, hover each card | ✓ + hover sequence | ✓ | ✓ | ✓ | |
| `/games/mobile-legends/boosting` | rich | ✓ | ✓ | ✓ | ✓ | |
| `/…/boosting/custom` | empty, 9 rank states, click/drag, rapid changes, continue-empty, scenes off | ✓ | ✓ (Epic→Honor, target picking) | ✓ (same) | ✓ (same) | Details/Review steps only seen on the continue-empty path |
| `/…/packages/legend_to_mythic`, `/package_1` | rich, Continue (signed in) | ✓ | ✓ | ✓ | ✓ | Continue only at 1440 |
| `/…/reviews` | rich | ✓ | ✓ | ✓ | ✓ | |
| `/…/shop` | rich, filters dialog, error | ✓ | ✓ | ✓ | ✓ | dialog/error 1440 only |
| `/…/shop/:id` (2 items) | rich, turn/drag | ✓ | ✓ | ✓ | ✓ | |
| `/accounts`, `/…/accounts`, `/…/accounts/:id` | rich | ✓ | ✓ | ✓ | ✓ | reserve flow not run |
| `/…/news`, `/…/news/:article` | rich (fixture images missing → fallback) | ✓ | ✓ | ✓ | ✓ | |
| `/terms`, `/policies/refunds` | rich | ✓ | ✓ | ✓ | ✓ | other policy kinds – |
| `/how-it-works`, `/contact` | rich | ✓ | ✓ | ✓ | ✓ | |
| `/availability/unsubscribe` | no token | ✓ | ✓ | ✓ | ✓ | valid token – |
| `/login` | empty submit, no terms, code step, wrong code, success | ✓ | 1 | 1 | 1 | flow at 1440 only |
| `/no-such-page` | 404 | ✓ | ✓ | ✓ | ✓ | |

### Storefront signed in (Maya)

| Route | State | 1440 | 1024 | 768 | 390 | Notes |
|---|---|---|---|---|---|---|
| `/account` | rich, empty | ✓ | 1 | 1 | ✓ | |
| `/account/settings`, `/security`, `/sessions`, `/recovery`, `/preferences` | rich; security: authenticator setup dialog | ✓ | 1 | 1 | ✓ | dialog 1440 only; recovery codes result – |
| `/account/wallet` | rich, empty, slow | ✓ | 1 | 1 | ✓ | Top up / Withdraw dialogs – |
| `/orders` | rich, empty, error, slow | ✓ | 1 | 1 | ✓ | |
| `/orders/:id` | all 16 fixture orders (11 states, 4 kinds) | ✓ first screen | – | – | – | moments: request ✓ (5301); payment ✓ and completed ✓ (corrected fixture 5304); timeline/activity copy re-checked on 5304 |
| `/favorites`, `/availability`, `/notifications`, `/privacy`, `/reviews` | rich | ✓ | 1 | 1 | ✓ | |
| `/reviews/:id`, `/support/:id`, `/sell/:id` | rich | ✓ 1 | – | – | ✓ 1 | |
| `/support` | rich | ✓ | 1 | 1 | ✓ | new conversation panel – |
| `/sell`, `/sell/new` | rich, stepped dialog step 1 | ✓ | 1 | 1 | ✓ | steps 2–3 – |

### Admin (owner)

| Route | 1440 | 1024 | 768 | 390 | Notes |
|---|---|---|---|---|---|
| `/admin/login` (email, MFA, after) | ✓ | – | – | – | |
| Overview (rich, empty), customers, boosters, staff, media, alerts, content, privacy, accounts, wanted, finance (default view), reports, jobs, reviews, news, shop, shop orders, suppliers, catalog, coupons, discounts, discounts/new, submissions, orders (rich, error), notifications, support, calendar, account settings, security, 404 | ✓ | 1 | 1 | ✓ | finance other 9 views – |
| Detail: orders/:id, accounts/:id, reviews/:id, submissions/:id, shop/:id, discounts/:id, finance/wallets/:id, support/:id, booster-earnings/:id, news/:id | ✓ 1 | – | – | ✓ 1 (most) | section tabs not opened; dialogs (grant credit, publish, etc.) – |

### Booster (Kairo)

| Route | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/booster`, `/orders`, `/notifications`, `/calendar`, `/wallet`, `/earnings`, `/account/settings`, 404 | ✓ | 1 | 1 | ✓ |
| `/booster/orders/:id` (overview) | ✓ | – | – | – |
| `/booster/earnings/:id` | ✓ 1 | – | – | ✓ 1 |

### Not checked, and why

- **Interactive coverage is partial.** I did not open every dialog or run every mutation: checkout and payment (wallet pay, top-up, withdrawal), account reservation, review submission, MFA enrolment completion and recovery codes, session revoke, privacy requests, all admin editor dialogs and publishes, booster progress updates and session proposals. Time went to the owner's three findings and the scene pages.
- **Motion in the built-in pane.** Not valid (pane hidden). All motion evidence is from hardware-GPU headless Chromium.
- **Order moments**: all three recorded (request on 5301; payment and completed on the corrected fixture 5304). Order-timeline and activity wording re-checked on 5304. UNSLOP-035 is about layout, not wording, so it stands; UNSLOP-046 was added.
- **Light tier** home story on 768/390 is a poster stack by design; reviewed as such.
- **Legacy redirects, sitemaps, robots, unsubscribe with a valid token**: not in the visual scope I covered.
- **Browsers and devices.** No Safari, Firefox, physical phone, or screen reader.
- **1024/768 for signed-in apps**: first screen only (taken in a final pass).

---

Part of a review using unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.
