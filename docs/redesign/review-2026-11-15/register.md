# Design review register, 15 November 2026

Merged findings of the five independent reviews of PLAYORA (storefront, admin and booster apps) at `main` `427ba50f`. This register is a record. It does not judge which reviewer is right, and it adds no findings of its own.

## 0. Header

**Sources.** Each folder holds `findings.md`, `summary.md`, `assets.md` and `screenshots/`. All paths in this register are relative to `docs/redesign/review-2026-11-15/`.

| Reviewer (skill) | Short name | Folder | Finding IDs |
|---|---|---|---|
| unslop | unslop | `unslop/` | `UNSLOP-001`…`UNSLOP-046` (006 and 023 unused) |
| design-taste-frontend | taste | `design-taste-frontend/` | `TASTE-001`…`TASTE-025`, `TASTE-030`…`TASTE-051`, plus `TASTE CLIMB-1`…`TASTE CLIMB-13` (written here with the TASTE prefix, because ui-ux-pro-max also uses CLIMB-n) |
| ui-ux-pro-max | uxpro | `ui-ux-pro-max/` | `UXPRO-001`…`UXPRO-080` (gaps in the numbering are the reviewer's). Its `CLIMB-1`…`CLIMB-10` are aliases of `UXPRO-010`…`UXPRO-019` and are not counted twice |
| impeccable | impeccable | `impeccable/` | `IMPECCABLE-001`…`IMPECCABLE-047` (047, the Rank Ladder specification, was given its ID in round 1) |
| threejs | threejs | `threejs/` | `THREEJS-001`…`004`, `THREEJS-010`…`034` |

**Date.** 15 November 2026. Environment and fixture limits: `environment.md`.

**Final state (after round 3, 15 November 2026).** The three AGREE / OBJECT / AMEND rounds are complete. Every R item now ends with its final status: **agreed** (87 items, each with its final spec) or **owner decision** (9 items; the remaining questions, D1–D13, are written for the owner in `owner-decisions.md`). §1–§4 end with the final position of each owner question; Q1 and ID are agreed, Q2 and Q3 carry owner decisions. The final asset requests are in §8.12 and §8.13. Round answers: each reviewer's `round-1.md` to `round-3.md`, copied verbatim into `register-rounds.md`.

**Round 2 (Phase 2).** Updated again after round 2: §1–§4 add the positions after round 2, and each R item that was in round 2 adds its status after round 2 (agreed position, or the settled points and the open question for round 3). Round-2 answers are in each reviewer's `round-2.md`, copied verbatim into `register-rounds.md`. Round 3 is the final round; whatever is still open after it goes to the owner side by side.

**Round 1 (Phase 2).** Updated after round 1 of the AGREE / OBJECT / AMEND rounds. Round-1 answers are in each reviewer's `round-1.md` and are copied verbatim into `register-rounds.md`, which also holds the round-1 outcomes and the round-2 questions. Each owner-question section (§1–§4) keeps its round-0 positions and adds the positions after round 1. Each R item keeps its round-0 status and adds its status after round 1, with the agreed position (closed items) or the settled points and the remaining question (narrowed and reopened items).

**How to read the register.**
- §1–§3 answer the owner's three questions; §4 records the visual identity verdicts. Each gives every reviewer's position side by side, then a classification.
- §5 holds the merged items, `R-001` to `R-096`, sorted by app (all apps first, then storefront, admin, booster) and then by route in the order of `routes.md` §2. Every reviewer finding appears in exactly one R item, or in Appendix W if its reviewer withdrew it. §10 maps every finding ID to its item.
- "Raised by" lists finding IDs only. Where a reviewer took a position without a finding ID (for example inside an owner-question section or an identity section), the item says so under "Decisions proposed", with the section reference. The status follows the finding IDs, but such positions are noted because they can turn a single-source item into a conflict in the rounds.
- Priorities are the reviewers' own: **P0** broken, **P1** major, **P2** polish; **keep** means no change proposed; **unranked** means the reviewer gave none.
- Evidence paths are as each reviewer cited them, with the reviewer's folder and `screenshots/` added in front. Where a reviewer cited a path under its own `motion/` or `measurements/` folder, that folder is kept.
- Fixture limits from `environment.md` §5 and §11 apply: the server-side first render ignores scenarios; non-curated dates are random, so inverted windows are fixture-only; the 8100 fixture's order events used the wrong `action` names (the corrected copy runs on 5304); headless GPU evidence counts when labelled "checks passed"; natural trackpad scrolling has no valid evidence from any reviewer.

**Status legend.**

| Status | Meaning |
|---|---|
| **agreed** | Every reviewer who raised it points the same way on the decision and the spec direction. Differences in exact numbers are noted but do not make a conflict. |
| **conflict** | The reviewers who raised it differ on the decision, or materially on the spec. The item states the exact point of disagreement. |
| **single-source** | Only one reviewer raised it by finding ID. |
| **fixture-suspect** | It may be an artefact of the fixture API under `environment.md`. |

Statuses after round 1 (see `register-rounds.md`):

| Status after round 1 | Meaning |
|---|---|
| **agreed** | Agreed at round 0 and not challenged, or closed in round 1: all five AGREE on one position, or every AMEND converges on one wording that every other answer already accepts. The item states the consolidated position and names its contributors. |
| **narrowed** | Converged on some sub-points; the item lists what is settled and the question that remains for round 2. |
| **reopened** | Agreed at round 0, but a reviewer AMENDed or a correction moved content into it in round 1; back in round 2. |
| **owner decision** | Still open after the final round (round 3); the open point goes to the owner with every position side by side (`owner-decisions.md`). Everything else on the item is agreed. |

For the owner's questions and the identity verdict (§1–§4), **gap** means some reviewers did not address the point.

---

## 1. Owner question 1: the storyline and the 3D

What is wrong with them, and what should replace them.

### 1.1 Positions at round 0

| Reviewer | What is wrong | What replaces it | Finding IDs |
|---|---|---|---|
| unslop | Repeats the hero's four service links over 3,848 px; generic fantasy paintings; the "3D" reads as a zooming picture and the Static posters look almost the same; the picture lags the text by up to a chapter; stopping between chapters leaves a 50/50 double exposure; the hero knight repeats as the first story frame; costs 853 KB more on desktop; fast scroll hitches up to 117 ms (267 ms on End). | "One composed hero": a full-bleed night-mountain scene with ten lanterns (A-01), a two-action headline, and a 720×200 live Climb preview panel (the UNSLOP-014 ladder, compact) overlapping the hero's bottom edge, then real product sections (packages, shop items, accounts, How buying works, sell, reviews, FAQ). One entrance animation; nothing on scroll. 3D: "None required"; at most an optional pointer parallax of ≤ 8 px on the hero scene's depth layers. | UNSLOP-001, 002, 003, 004, 005, 018 |
| taste | "A slideshow of seven unrelated paintings"; the flight is a zoom plus dissolve because parallax was removed; repeats the hero over about 3.5 screens of mostly empty 60svh chapters; emblems are "stickers" (two 20 px emblems overlap in the Climb chapter); Static Climb frame empty then duplicated; fast-scroll long tasks; in-flight magnification. | A **pinned three-chapter DOM product story**: `section#how` 300 svh tall with a sticky two-column container; chapters "Pick" (the rank ladder with a real catalog price), "Track" (an example order card, clearly labelled, no amounts) and "Done" (proof and review). Chapters switch at 33% and 66% of the section's scroll with a 320 ms fade-and-rise; text never moves; unpinned stack below 1024 and under reduced motion. The game world appears once, full-bleed, in the hero (owner key art A1 or clip A2). WebGL only in the hero as the page's one effect. | TASTE-002, 003, 005, 006, 047, 048, 049 (TASTE-004 withdrawn) |
| uxpro | "It tells no story": the chapters are a menu; the text column is about 55% empty; text and picture fall out of sync and rest half-blended; skimmed in about three momentum flicks; art is off-product; costs bytes but a warm start scrolls smoothly (cold-start stalls 158–491 ms not reproduced warm), so "performance is not the main reason"; the h1 fades in; phones get a list of pictures. | "From rank A to rank B, safely": four plain sections of natural height. (1) Hero with h1, a compact rank-ladder picker and a live estimate from the existing estimate endpoint, "Build this climb" primary; optional A2 key visual behind the right column. (2) Four-step how-it-works track. (3) Real reviews, figures and featured offers. (4) Payment and account-safety cards. No sticky stage, no scroll-scrubbing, no text motion. 3D only as optional 96 px emblem tokens in the configurator. | UXPRO-001, 002, 006, 007, 038, 072 |
| impeccable | "There is no story": six chapters read the sitemap aloud over unrelated AI paintings; flat zoom and crossfade at 0.40–0.65 MB plus 61–95 MB of GPU textures (code); text and scene drift out of sync; jumps and scroll-back leave blank frames; phones get a different, weaker list; the only meaningful part (Climb) is chapter 5; posters have a baked frame. Live: a muddy double exposure at rest; nav jumps show an empty stage for about 1 s. | Remove the story and the hero portal. One-screen hero: h1, one sentence, "Build this climb", and the interactive **Rank Ladder** (7/12 width, 560–640 px tall, ten emblems on a rising arc, 3D medallions on the Full tier, identical CSS on Light and Static), then four plain service doors, How buying works, offers, reviews, FAQ. On first view the ladder fills once (600 ms); nothing scroll-driven, nothing loops. | IMPECCABLE-001, 002, 038, 039, 041, 042, 043 |
| threejs | "A slideshow dressed as 3D": the depth layers are re-aligned to the eye, so a flight is a 2D zoom-plus-crossfade that "a CSS transform on two `<img>` elements produces"; no product truth; scroll owns the picture; generic AI-art look; buries the Climb at about 3,600 px. Measured against a no-WebGL control: 6–8 frames over 20 ms per slow pass at chapter crossings and 22% of frames missed on fast scroll. | Remove the story and its seven paintings. Hero: headline and the four service links left; **Rank Ladder** (3D medallions, `RoomEnvironment` lighting) right, preset Epic V → Legend V, "Build this climb" hands the climb to the configurator; then plain service rows with real product images, How buying works, featured offers, reviews, FAQ. No scroll-linked motion anywhere. | THREEJS-001, 002, 003, 004, 029, 030, 032 |

### 1.2 Classification at round 0: **conflict**

- **Agreed by all five:** the current story says nothing about the product, uses unrelated generated fantasy art, adds no real depth, and its text and picture fall out of step. All five remove the WebGL scroll story and its seven paintings, and all five move the Climb idea forward.
- **Conflict 1, scroll-linked content.** Taste replaces the story with a *pinned, scroll-switched* three-chapter DOM story (300 svh, switches at 33% and 66%). Unslop, uxpro, impeccable and threejs want nothing driven by scroll at all.
- **Conflict 2, what leads the hero.** Unslop (a night-mountain painting with a Climb preview panel under it) and taste (full-bleed owner key art) lead with a picture. Impeccable and threejs make the interactive Rank Ladder the hero object, with no scenery. Uxpro puts the ladder picker in the hero with an optional abstract key visual (A2) behind the right column.
- **Conflict 3, the role of 3D on the home page.** Unslop: none, or an optional pointer parallax on the hero picture. Taste: WebGL only as the hero's one effect; none in the story. Uxpro: no 3D on the home page. Impeccable and threejs: 3D medallions on the hero ladder.
- **Minor:** whether the hero gets an entrance animation (unslop and taste specify one for the text; uxpro removes the h1 fade; impeccable animates only the ladder fill once) and whether a price appears on the home ladder (uxpro and unslop yes, from the real estimate; impeccable only if the estimate works signed out; threejs no price).
- Related items: R-020 (replacement page), R-022 to R-031 (story defects), R-032 to R-034 (hero), R-018 (scene engine).


### 1.3 Positions after round 1

Source: each reviewer's `round-1.md`, row Q1 (all five answered AMEND).

| Reviewer | Scroll-linked content | Hero | Backdrop | 3D on the home page | Price and motion |
|---|---|---|---|---|---|
| unslop | None; objects to the pinned story | Moves to a ladder-led hero: h1 and one line left, ladder with the live estimate right, primary "Build this climb", services as a quiet text row | Optional, owner's choice only, calm and character-free (unslop A-01 or uxpro A2) behind the whole hero, never competing with the ladder | None required; medallions only as the optional enhancement of Q3 | Price only from the real estimate, none if it does not answer signed out; no text entrance; at most the ladder fills once (≤ 600 ms) |
| taste | **Withdraws** the pinned 300 svh story; its content becomes a natural-height three-step "How buying works" (Pick, Track, Done with static real-UI fragments) | Ladder-led: h1, one line, the Rank Ladder picker with the live estimate, primary "Build this climb" | **None** | Only the two endpoint medallions, Full tier, as the page's one effect, over an identical 2D sprite | Price only if the estimate answers signed out; the one moment is the ladder fill (600 ms, `cubic-bezier(0.16,1,0.3,1)`) |
| uxpro | None; objects to the pinned story | Ladder-led, From/To and live estimate, primary "Build this climb"; then How it works (four steps), offers and reviews, payment and safety, FAQ | **Drops** its optional A2: none by default (its ID answer keeps one optional abstract visual as an owner choice) | **None on home**; SVG/CSS only (three.js ≈ 122 KB gz is too much for decorative coins on the LCP page); medallions only on the configurator | Price only when the API answers signed out; ladder fill only |
| impeccable | None anywhere | Ladder-led, h1, one sentence, "Build this climb"; no painting or key art | None | Optional Full-tier enhancement over a complete 2D ladder; ships only if AS-01 and AS-02 meet the bar | Estimate already answers signed out (unslop saw "Estimate USD 5.20" signed out), 400 ms debounce, hidden on error; ladder settles once (600 ms) |
| threejs | None anywhere | Ladder-led, primary "Build your climb", preset Epic V → Legend V, services as a quiet list | None | Medallions on the Full tier only (≥ 1024, fine pointer, WebGL 2) over a complete 2D ladder; none if A-01 is declined | Price only if the endpoint answers signed out, never a catalog "from" figure as the visitor's price; no h1 entrance; ladder fill once ≤ 600 ms |

### 1.4 Classification after round 1: **narrowed**

- **Settled:** no scroll-linked or pinned content; a ladder-led hero; price only from the real estimate, hidden otherwise, never hard-coded; no hero text entrance; the only authored moment is the ladder filling once; natural section heights.
- **Open 1, backdrop:** optional, at the owner's choice (unslop: calm and character-free; uxpro: abstract, in its ID answer) versus none (taste, impeccable, threejs).
- **Open 2, 3D on the home ladder:** none (uxpro) versus optional Full-tier medallions (impeccable, threejs; taste the two endpoints only; unslop only under its Q3 conditions).
- **Open 3, "How buying works":** taste's three static steps (Pick, Track, Done with UI fragments) versus a four-step track (the others).
- **Minor:** primary label "Build this climb" (four) versus "Build your climb" (threejs); fill duration 600 ms (four) versus 300–320 ms (uxpro, ID answer); impeccable states the estimate already answers signed out, which would remove the needs-backend condition in §7 (not verified by this register).

### 1.5 Positions after round 2

Source: each reviewer's `round-2.md`, row Q1. Every reviewer answered AMEND to Q1 except uxpro on Q2 (AGREE).

| Open point | unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|---|
| Home 3D: which stations become medallions? | the two endpoints only, after an owner side-by-side | every station | the two endpoints only, loaded after `load` plus idle, never before LCP | the two endpoints only | the two endpoints only |
| Fill duration for value changes after the first view? | 320 ms | not restated in round 2 (round 1: value changes 280–320 ms) | 300 ms | 320 ms | 320 ms (configurator) |

### 1.6 Classification after round 2: **narrowed** (to round 3, the final round)

- **Settled:** Backdrop none (all five; unslop and uxpro withdrew theirs). Ladder-led hero, primary "Build this climb" (all five; threejs withdrew "your"). How buying works = the four-step track (all five; taste withdrew Pick / Track / Done). The first-view ladder fill is 600 ms once. Optional 3D only on Full over a complete 2D ladder.
- **Open 1:** Home 3D: which stations become medallions? (see the table)
- **Open 2:** Fill duration for value changes after the first view? (see the table)
- Related: R-020 (page order) and R-032 (services in the hero, fact line, h1 copy) remain open; see those items.

### 1.7 After round 3 (final): **agreed**

| Point | Outcome | Value |
|---|---|---|
| Q1.1 | closed | 3D, if it ships, only on the two endpoint medallions (current and goal), Full tier only, loaded after `load` plus an idle callback and never before LCP, over the complete 2D ladder (all five; taste withdrew every-station 3D). Unslop, taste and impeccable add the owner's side-by-side review as the approval step before it ships. |
| Q1.2 | closed | Value changes after the first view fill over 320 ms (all five; uxpro joined from 300 ms). |

**Final agreed position on the storyline and 3D (all five):** remove the WebGL scroll story and its paintings; no scroll-linked or pinned content anywhere on the home page; the hero is led by the interactive Rank Ladder on a plain ground with no backdrop; primary action "Build this climb"; a price on the hero ladder only from the real estimate, hidden otherwise and never hard-coded; no entrance animation on hero text; the one authored moment is the ladder filling once on first view (600 ms), with later value changes at 320 ms, `cubic-bezier(0.16,1,0.3,1)`; "How buying works" is the four-step track; 3D, if it ships, only on the two endpoint medallions on the Full tier, loaded after `load` plus idle and never before LCP, after the owner's side-by-side review (unslop, taste, impeccable). Page order: R-020. Hero details still for the owner: D4 (services row), D5 (starting-price line), D6 (headline) in `owner-decisions.md`.

---

## 2. Owner question 2: scroll-driven video against the alternatives

### 2.1 Positions and numbers at round 0

| Reviewer | Method | Key measured numbers | Current WebGL for comparison | Recommendation |
|---|---|---|---|---|
| unslop | 288 frames of the live story flight, VideoToolbox H.264/HEVC through AVFoundation, 30 fps, 1280×1344 and 640×672; quality by eye on 1:1 crops (PSNR relative only). Raw: `unslop/screenshots/video-test/encode-results.txt`. | 9.6 s: H.264 keyframe every 8, 4 Mbps 4.9 MB "good", seek ~15 ms; 8 Mbps 9.7 MB "near source"; keyframe every 300 4.5 MB but 66 ms seeks; all-intra 4 Mbps 5.9 MB blocky; HEVC k8 4 Mbps 5.7 MB; phone 640×672 2.5 MB; AVIF sequence 93 KB/frame → 11–22 MB. Extrapolated 12 s full-bleed story: 6–7 MB good, 12–14 MB near source, 3–4 MB phone. | ~0.85 MB (0.67 MB images + 0.16 MB three.js) | **No scroll-driven story.** Still hero scene (~0.25 MB, A-01) plus the Climb as the interactive moment. Optional 4 s one-shot lantern clip, desktop only, ≤ 1.2 MB (A-03). Override spec A-03b: 12 s, H.264 keyframe every 6, 4–5 Mbps. |
| taste | 19 s, 24 fps parallax push-in rendered from the shipped far/mid/near layers; WebCodecs encode/decode in the built-in browser; RGB PSNR; decode time per frame. Raw: `design-taste-frontend/measurements/scroll-video-results.json`. | 1080p keyframe every 12: AV1 11.2 MB / H.264 12.1 MB (≈ 6–8 MB estimated for offline encoders), PSNR 36.7 / 35.4 dB; seek p50 ≈ 14 ms, worst ≈ 26 ms on an M4. 720p k12: 6.1–8.5 MB (≈ 3.5–5 MB). 720p k6: 9.8–20.4 MB. All-intra 720p: 71–186 MB. Phone 720×1280 k12: 5.6 / 6.0 MB (≈ 3–4 MB). Image sequence: ≈ 27–41 MB. | 0.61–0.87 MB (history record) | **No scrubbed video.** Hybrid: a ≤ 6 s time-driven hero clip (≈ 1.2–1.5 MB, A2) or a still (A1), plus the DOM product story. If the owner insists: ≤ 6 s, 960×540, keyframe every 6, ≈ 1.5–2.5 MB, carrying no data (A7). |
| uxpro | 14 s, 7-chapter flythrough from the shipped layer cuts with parallax dolly and 25% crossfade; WebCodecs H.264/VP9/AV1; PSNR on 24 frames; WebP and AVIF sequences. Raw: `ui-ux-pro-max/measurements/`. | 1080p H.264 6 Mbps k6: 11.2 MB (33.9 dB); AV1 4 Mbps k6: 8.15 MB; k30: 9.97 / 6.44 MB with janky backward seeks; VP9 k6: 15.0 MB; 1440p: 18.7 MB; all-intra 1080p: 74.8 MB (38.4 dB). Phone 720×1280: 2.34–4.59 MB. Image sequence 1080p: 18.7–20.5 MB; 720p 11.3–13.3 MB; phone 8.1–10.0 MB. Real rendered footage: +30–60% bytes. | ~0.94 MB of layers; 1.86 MB page at 1440 DPR 2 | **Don't build it,** nor an image sequence or video with overlays. If the owner wants cinema: one **6 s seamless hero loop** (A2), ≤ 1.2 MB desktop / ≤ 0.6 MB phone, poster first, autoplay muted, visible pause. Override spec A8: 12 s, AV1 4 Mbps + H.264 6 Mbps, keyframe every 6. |
| impeccable | The story's seven pictures as a 10 s, 300-frame, 30 fps push-in and crossfade; VideoToolbox HEVC/H.264 through AVAssetWriter, keyframe 1/8/30, quality 0.3–0.6; AVIF sequence at 1600 w. Seeking not measured (needs a visible pane). | HEVC 1080p keyframe every 8: q0.45 2.9 MB (clean), q0.3 1.5 MB, q0.6 7.5 MB; H.264 k8: q0.45 6.2 MB, q0.3 3.3 MB; all-intra 32.3 / 39.4 MB; phone 720×1280: HEVC 1.5 MB, H.264 3.1 MB; 1440p HEVC 9.8 MB. AVIF sequence ≈ 40 KB/frame → 3–6 MB for 75–150 frames. A real fly-through ≈ 1.5–2.5× these. A 24 s story: 2.5–17 MB. | 0.40–0.65 MB plus 61–95 MB of GPU textures (code) | **No scroll story in any medium.** "Size is no longer the blocker. Content is": a video cannot show the visitor's ranks or prices, mobile scrubbing is uneven, and it doubles the asset pipeline. Optional one-shot 5–6 s intro (≈ 1–1.5 MB HEVC) that ends on the first frame of the live Rank Ladder (AS-09). |
| threejs | The seven shipped paintings as a 12 s, 360-frame, 30 fps push-in with 35% crossfades; VideoToolbox through AVAssetWriter; luma PSNR against the all-intra 20 Mbps encode. Scripts and crops: `threejs/screenshots/video-test/`. | 1080p H.264 all-intra 20 Mbps 30.2 MB ("still visibly softer than the source stills"); all-intra 10 Mbps 15.0 MB; GOP 10 6 Mbps 9.3 MB; GOP 10 3 Mbps 4.6 MB ("mush"); HEVC GOP 10 3 Mbps 5.2 MB; 720p 2.3–4.7 MB; portrait 3.1 MB (GOP 10) / 9.0 MB (all-intra); AVIF sequence 12–23 MB; JPEG sequence ≈ 77 MB. | 0.61–0.87 MB (earlier record, not re-measured) | **Not adopted** (option F: the interactive Rank Ladder in the hero). The only video form accepted: option E, a 3.5 s pre-rendered clip that plays once in the hero and ends on the ladder's exact layout (A-07, ≈ 2.6 MB desktop / 1.3 MB phone). |

### 2.2 Classification at round 0: **conflict** (on the fallback and on the reason; the core recommendation is agreed)

- **Agreed by all five:** do not build a scroll-scrubbed story video, an image sequence or a video with canvas overlays. All five give the same decisive reason besides bytes: a pre-rendered video cannot show the visitor's own ranks or prices.
- **Conflict 1, whether size is still a blocker.** Impeccable measured HEVC with a keyframe every 8 at 1.5–3 MB per 10 s and says size "is no longer the blocker". Unslop (6–14 MB for a 12 s story), taste (≈ 6–8 MB for 19 s), uxpro (8–11 MB for 14 s) and threejs (9–30 MB for clean 12 s) still count bytes against it. The numbers differ mainly by codec (HEVC versus H.264 versus AV1), quality target and source content, so they are not directly comparable.
- **Conflict 2, the optional cinematic fallback.** A one-shot clip that ends on a still: unslop A-03 (4 s, desktop only, ends on A-01), taste A2 (≤ 6 s, holds the last frame), impeccable AS-09 (5–6 s, ends on the live Rank Ladder), threejs A-07 (3.5 s, ends on the ladder layout). A seamless **loop** with a visible pause: uxpro A2 (6 s). Unslop's default is a still with no clip.
- **Conflict 3, a spec if the owner overrides.** Unslop A-03b (12 s, 1080p, keyframe every 6), taste A7 (≤ 6 s, 960×540, keyframe every 6, no data) and uxpro A8 (12 s, 1080p, keyframe every 6) each give one. Impeccable and threejs give none and accept only the one-shot clip.
- **Gap:** seek latency was measured by unslop (12–80 ms by keyframe interval) and taste (p50 14 ms, worst 26 ms at 1080p); impeccable did not measure it; no reviewer measured on a phone or in Safari.
- Related item: R-021.


### 2.3 Positions after round 1

Source: each reviewer's `round-1.md`, row Q2 (all five answered AMEND).

| Reviewer | Core | Reason order | Optional clip | Override spec |
|---|---|---|---|---|
| unslop | No scroll-driven story in any medium | Content decisive; size a real secondary cost, because universal playback needs H.264 (4.9 MB per 9.6 s at k8 / 4 Mbps; impeccable's 1.5–3 MB is HEVC) | One-shot, no loop, ≤ 4 s, desktop only, after first paint, skipped under reduced motion and Save-Data, ending exactly on the live ladder (supersedes its A-03 ending on a painting); objects to uxpro's loop | Keep one, "owner override only", merged from unslop A-03b and uxpro A8: 12 s, H.264 High + AV1, keyframe every 6, 1080p 4–5 Mbps, 720×1280 phone cut, poster frames until fully buffered |
| taste | Same | Content first; bytes second: "a cost, not the blocker" (accepting impeccable's HEVC figures) | No clip by default; if commissioned, a one-shot 3.5–6 s ending on the exact ladder layout; not a loop | Keep one: ≤ 6 s, desktop ≥ 1024 only, 960×540, HEVC with H.264 fallback, keyframe every 6, ≤ 2.5 MB, no data, poster under reduced motion, skip link |
| uxpro | Same | Bytes "still a blocker in practice, secondary to content": HEVC is not universal (Firefox has none), so H.264 sizes govern (8–11 MB for a 14 s 1080p story) | **Moves** from a 6 s loop to a one-shot ≤ 5 s ending on the ladder layout, poster first, muted; no pause control needed under 5 s (WCAG 2.2.2) | Keep one (its A8 or taste's A7), marked "not recommended" |
| impeccable | Same | **Reframes** its numbers: HEVC from Ken-Burns stills is not universal and real footage costs 1.5–2.5× more, so size is a secondary blocker; content and mobile scrubbing are primary | One-shot, not a loop, ending on the ladder's exact first frame | **Now includes** one merged spec, "not recommended": 12 s, 1080p, AV1 4 Mbps + H.264 6 Mbps, keyframe every 6, 720×1280 phone cut, poster per chapter, reduced motion = posters (uxpro A8 numbers) |
| threejs | Same | Content decides; size secondary; its H.264 numbers (9.3 MB at 6 Mbps GOP 10) are the honest cross-browser figure | One-shot ≤ 4 s, once per session, muted, ending on a frame identical to the live ladder; poster for reduced motion and Save-Data | **Now includes** one merged spec: ≤ 12 s, 1920×1080 and 720×1280, AV1 ≈ 4 Mbps + H.264 ≈ 6 Mbps, keyframe every 6 at 30 fps, rAF-throttled `currentTime` scrub, no prices, ranks or names; ≈ 6 MB AV1 / 9 MB H.264 desktop, ≤ 3 MB phone |

### 2.4 Classification after round 1: **narrowed**

- **Settled:** no scroll-driven story, image sequence or video with overlays; content is the decisive reason and size secondary; any optional clip is a one-shot (no loop) that ends on the live ladder layout, with a poster under reduced motion and Save-Data; one override spec is kept, labelled not recommended, carrying no visitor data.
- **Open 1, clip length and devices:** ≤ 4 s desktop only (unslop); ≤ 4 s once per session (threejs); ≤ 5 s (uxpro); 3.5–6 s (taste, no clip by default); length not restated (impeccable).
- **Open 2, override spec:** 12 s at 1080p with AV1 + H.264 and a phone cut (unslop, impeccable, threejs; uxpro offers A8 or A7) versus ≤ 6 s at 960×540, desktop only, ≤ 2.5 MB (taste).

### 2.5 Positions after round 2

Source: each reviewer's `round-2.md`, rows Q2 and R-021. Every reviewer answered AMEND to Q2 except uxpro on Q2 (AGREE).

| Open point | unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|---|
| Does the ≤ 4 s clip have a Skip button, and is it limited to fine pointers or the Full tier? | no Skip stated; Full tier | no Skip stated; no pause control; no pointer or tier condition stated | no Skip stated; no pointer or tier condition stated | Skip button; fine pointer; replaced by the ladder on the Static tier | no Skip stated; Full tier and fine pointer |
| Override byte caps and bitrates? | none stated in round 2 (round 1: H.264 1080p 4–5 Mbps) | caps AV1 ≤ 6 MB, H.264 ≤ 9 MB desktop, ≤ 3 MB phone | none stated (its A8: AV1 4 Mbps + H.264 6 Mbps) | none stated in round 2 (round 1: AV1 4 Mbps + H.264 6 Mbps) | AV1 ≈ 4 Mbps + H.264 ≈ 6 Mbps (round 1: ≈ 6 MB AV1 / 9 MB H.264 desktop, ≤ 3 MB phone) |

### 2.6 Classification after round 2: **narrowed** (to round 3, the final round)

- **Settled:** No scroll-driven story; content decisive, size secondary; one-shot clip ≤ 4 s, desktop ≥ 1024 only, once per session, ending on the live ladder layout, none under reduced motion or Save-Data (all five; taste withdrew 3.5–6 s). Override spec: 12 s, 1920×1080 plus a 720×1280 phone cut, AV1 + H.264, keyframe every 6, labelled not recommended, no visitor data (all five; taste withdrew its 960×540 spec).
- **Open 1:** Does the ≤ 4 s clip have a Skip button, and is it limited to fine pointers or the Full tier? (see the table)
- **Open 2:** Override byte caps and bitrates? (see the table)

### 2.7 After round 3 (final): **owner decision** (D11, D12)

| Point | Outcome | Value |
|---|---|---|
| Q2.1 | owner decision D11 | Skip button: none (unslop, taste, uxpro, impeccable) vs a Skip button (threejs). Unslop and uxpro also want any click, key press, scroll or touch to end the clip at once on its final frame; taste, impeccable and threejs do not address that. Settled: Full tier and fine pointer only; Light, Static, reduced motion and Save-Data show the ladder without the clip. |
| Q2.2 | owner decision D12 | Bitrates: AV1 ≈ 4 Mbps and H.264 ≈ 6 Mbps (unslop, taste, impeccable, threejs) vs AV1 ≈ 3.4, H.264 ≈ 5.6 and phone H.264 ≈ 1.8 Mbps (uxpro, who measured that 4 / 6 Mbps breaks the caps). Settled caps: AV1 ≤ 6 MB, H.264 ≤ 9 MB for the 12 s desktop cut, ≤ 3 MB for the phone cut. |

**Final agreed position on scroll video (all five):** no scroll-driven story in any medium (video, image sequence, video with overlays or WebGL); content is the deciding reason (a video cannot show the visitor's own ranks or prices; mobile scrubbing is uneven) and size is secondary. Optional one-shot clip of at most 4 s, once per session, desktop ≥ 1024 on the Full tier with a fine pointer, ending on the live ladder layout, never under reduced motion, Save-Data, Light or Static. One override spec, not recommended: 12 s, 1920×1080 plus a 720×1280 phone cut, AV1 + H.264, keyframe every 6, caps AV1 ≤ 6 MB, H.264 ≤ 9 MB, phone ≤ 3 MB, no visitor data. Owner decisions: D11 (Skip button or interrupt on any input) and D12 (override bitrates).

---

## 3. Owner question 3: the configurator Climb rank stage

Route `/games/mobile-legends/boosting/custom`, Goal step unless stated.

### 3.1 Reproduced bugs

"Reproduced" lists the reviewer, finding ID, viewport and browser as reported. "Code" means suspected from source, not seen.

| # | Bug | Reproduced by | R item |
|---|---|---|---|
| B1 | The stage is off screen while the target is chosen (stage and target picker never on one screen; stage not sticky). | unslop UNSLOP-007 (all four viewports, headless GPU, measured stage bottom 216–594 px above the viewport); taste CLIMB-6 (1440, 390); uxpro UXPRO-014 (1440 and 390, headed Chromium); impeccable IMPECCABLE-004 (1440, 1024, 768; built-in pane with live canvas, DOM-verified; also minimal mode); threejs THREEJS-015 (1440, built-in browser live canvas) | R-046 |
| B2 | A target below the current rank stays checked and enabled; the summary reads "From Mythical Glory to Mythic"; the stage silently drops or crops the target. | taste CLIMB-1, CLIMB-2 (1440, built-in browser; cause traced to `below = !checked && isBelow(item)` in `rank-goal-fields.tsx`); uxpro UXPRO-010 (any viewport, headed and headless GPU, built-in pane DOM); impeccable IMPECCABLE-005 (1440, live canvas: the Mythic coin cut off in a corner; the CSS poster disagrees); threejs THREEJS-013 (1440, live canvas). Not raised by unslop. | R-042 |
| B3 | An equal or zero-length goal is accepted with no message ("From Epic V to Epic V"; "Mythical Glory, 50 stars to Mythical Glory, 50 stars"). | unslop UNSLOP-013 (1440); taste CLIMB-3 (1440); impeccable IMPECCABLE-006 (DOM-verified) | R-043 |
| B4 | Continue with nothing chosen jumps to Details, URL `?step=review`, and shows "Estimate USD 5.20". | unslop UNSLOP-012 (1440, signed out) | R-044 |
| B5 | The live estimate never runs on the Goal step (zero `/estimate` requests in 3 s); the price appears only after Continue. | taste CLIMB-10 (1440, headless GPU checks passed) | R-045 |
| B6 | Long climbs crop the current rank out of the frame and hide every intermediate rank. | uxpro UXPRO-011 (1440 Goal and Details, 390); impeccable IMPECCABLE-007 (1440; 768 and 390 headless GPU); threejs THREEJS-011 (1440 Full and 768 Light, live canvas) | R-047 |
| B7 | Emblem size swings with the length of the climb (≈ 16–120 px); tiny on phones (≈ 16–20 px); soft from upscaling. | unslop UNSLOP-009 (1440, 390); taste CLIMB-5 (1440; ≈ 2.2× magnification estimated), TASTE-050 (390, canvas at 1.25 device px per CSS px on a 3× screen); uxpro UXPRO-012 (1440, 390); threejs THREEJS-016 (1440, 390) | R-048, R-061 |
| B8 | The stage shows no rank names, divisions or stars; Epic V 0★ and Epic I 4★ look identical; middle ranks are dots. | unslop UNSLOP-009; uxpro UXPRO-013 (1440); threejs THREEJS-014 (1440); impeccable IMPECCABLE-007 (code: `ends()` draws families only) | R-049 |
| B9 | Same-family or one-step climbs draw overlapping emblems or one coin. | taste CLIMB-4 (1440); threejs THREEJS-014 (1440); impeccable IMPECCABLE-015 (code, not seen) | R-050 |
| B10 | Clicking or dragging the stage does nothing unless the pointer hits an emblem; ranks outside the framed stretch cannot be clicked; drag is mouse only; hit targets ≈ 8 px; nothing is keyboard-focusable. | unslop UNSLOP-010 (1440, mouse); uxpro UXPRO-016 (1440, headed); threejs THREEJS-017 (1440, pointer sweep; Mythical Honor never responded) | R-051 |
| B11 | Clicking the current-rank emblem sets the target to the current rank and loses the goal. | threejs THREEJS-012 (1440, live canvas); impeccable IMPECCABLE-015 (code, not seen) | R-052 |
| B12 | Loading and live stages are two designs: placeholder shields, then a CSS rank pair, then a stormy painting with unlabelled coins; the CSS poster flashes back after scrolling or step changes. | unslop UNSLOP-011 (1440 On/Off, all viewports during load); taste CLIMB-7 (1440), CLIMB-8 (1440, confirmed headless GPU: poster at opacity 1 then gone within ~80 ms); impeccable IMPECCABLE-010 (1440, cold load), IMPECCABLE-011 (plausible, seen twice in a hidden pane; not seen in the live pass); threejs THREEJS-018 (1440 Goal and Details, 768, 390) | R-056 |
| B13 | Every rank change starts a camera move of 850–1,068 ms; the first pick hitches for 133 ms. | threejs THREEJS-033 (1440, window in front, checks passed); taste CLIMB-13 (1440, headless GPU checks passed); impeccable §7.1 saw the whole painting swoop for 0.5–1 s (live pane, no ID) | R-057 |
| B14 | The dashed jade route is a straight line that leaves the winding painted stair; emblems are flat stickers; the far coin is drawn larger (inverted perspective). | unslop UNSLOP-008 (1440); taste CLIMB-12 (judgement); impeccable IMPECCABLE-012 (1440) | R-058 |
| B15 | The empty state is 440 px of scenery with no prompt. | uxpro UXPRO-015 (1440 Full and Static); threejs THREEJS-021 (1440) | R-059 |
| B16 | The Details step repeats the full 440 px stage (not the 300 px strip the code intends) and pushes "Your timezone" below the fold. | taste CLIMB-9 (1440); uxpro UXPRO-018 (1440, measured 440 px); threejs THREEJS-019 (1440; first field at 1,073 px); impeccable IMPECCABLE-015 (code: a specificity bug) | R-060 |
| B17 | Disabled target tiles repeat "Pick a rank above your current one" up to eight times; the help line sits after the division stepper. | taste CLIMB-11 (1440); impeccable IMPECCABLE-013 (1440) | R-053 |
| B18 | Two inputs are named "Division" and four buttons "Lower/Higher division". | impeccable IMPECCABLE-008 (DOM-verified) | R-054 |
| B19 | Stars are a blank required field with no visible range; an invalid star value is announced as part of the goal. | uxpro UXPRO-017 (1440); impeccable IMPECCABLE-009 (DOM-verified) | R-055 |
| B20 | Phone and tablet stage: a 200 px / 260 px strip with ≈ 12–16 px coins, the current coin clipped; the bottom "No estimate yet / Continue" bar covers the target grid; Continue enabled while required fields are blank. | impeccable IMPECCABLE-014 (390, 768; corrected in §7.2: it is live 3D on phones, not only a poster); taste TASTE-050 (390); uxpro UXPRO-022 (390) | R-061 |
| B21 | Two full 10-card rank grids plus steppers: about 1,600 px of controls on a phone. | uxpro UXPRO-019 | R-041 |
| B22 | Code-suspected only (impeccable, IMPECCABLE-015): drag jitter without pointer capture; the jade trail redraws on unrelated changes; coins keep a pointer cursor on Details; hover can stick; a long task over 250 ms can drop the page to Static mid-session. | impeccable (code) | R-050 |

Checked and not a bug: uxpro found the phone page moves only 11 px on a real target click (an earlier "jump" was a harness artefact) and configurator CLS 0.015–0.04.

### 3.2 Target specification, per reviewer, at round 0

| | unslop (UNSLOP-014) | taste (TASTE-030) | uxpro (UXPRO-020) | impeccable (§4 spec, now IMPECCABLE-047; bugs 004–015) | threejs (THREEJS-020) |
|---|---|---|---|---|---|
| Component | Code-built HTML/SVG rank ladder; WebGL ascent scene removed | DOM/SVG "Rank ladder"; no WebGL, no painting | One "rank ladder" control: the visible ladder is the picker | "Rank Ladder", one component for home, configurator, package, boosting list | "Rank Ladder", one component for home, configurator, package, order record |
| Orientation | **Vertical** list of 10 rows (Immortal top) at ≥ 1024; horizontal row at 768; phone sticky bar | **Horizontal** track spanning the panel | **Horizontal** track | **Rising arc**, Warrior bottom-left to Immortal top-right | **Horizontal** track on all sizes ≥ 768 |
| Placement ≥ 1024 | Left column ≈ 360 px, sticky `top: 96px`, with the summary below it; form on the right | In the "Your goal" panel, 132 px tall, with two compact pickers directly under it | Inside the Goal card, full form width (≈ 760 px), 168 px tall | The whole "Your goal" card sticky at `top: 88px`: ladder 7/12, controls 5/12; controls scroll inside the card if needed | Sticky right column above the estimate, 360×300 px |
| Relation to the rank grids | Each row is the real `<label>` of the target radio; current chosen in the form; "Set as current" text button | Radio grids stay the primary input; the ladder adds two `role="slider"` thumbs | Replaces the two 10-card grids (two radiogroups share one track) | The ladder is the picker (radiogroup, roving tabindex) with an "Editing: You are / Goal" switch | Radio cards stay the source of truth; stations are HTML buttons over the canvas |
| Emblem sizes | 40 px rows; current/goal ringed | Steps 40, ends 64 px | 56 px | Stops 56, current 72, goal 88 px | Stations 32 (configurator), current 72, target 88 px |
| Divisions and stars | Text next to current/target rows; one jade segment per step | Per-division ticks; labels "Epic V · 3★" | Segmented division control and stepper with the range shown | Labelled rows "Your / Goal division and stars", range as placeholder, unique names | Labels under each end; family segments subdivided by division ticks |
| Invalid goal | Negative ring and "Pick a target above …" | Target cleared with a status message (impossible by construction) | Target cleared with an inline note (or auto-advance, announced) | **Goal kept**, path drawn as an amber hatched segment, inline message with a one-tap fix, Continue disabled | Target cleared, announced in a polite live region, empty slot on the ladder |
| 3D | None | None | Optional 96 px WebGL emblem tokens on Full only | 3D medallions (PBR pewter rim, HDR studio map AS-02) on Full; identical CSS on Light and Static; fixed camera | 3D medallions (glTF A-01 or a bevelled disc), `RoomEnvironment`, on Full and Light; identical HTML fallback |
| Motion | Fill 320 ms `cubic-bezier(0.22,1,0.36,1)`; ring fade 140 ms | Fill 240 ms `cubic-bezier(.2,.8,.2,1)`; ends 40→64 px over 200 ms | Fill 300 ms `cubic-bezier(0.2,0,0,1)`; emblem 1→1.08→1 over 200 ms | Fill 320 ms `cubic-bezier(0.16,1,0.3,1)`; goal coin 180° turn and 0.94→1 over 360 ms | Travel and fill 280 ms `cubic-bezier(0.2,0.8,0.2,1)`; 180° turn 360 ms from 120 ms |
| Drag | Not specified | Thumbs drag on fine pointers | Not specified (native radios) | No dragging | Drag the target with mouse, pen and touch, snapping to stations |
| Tablet | Horizontal, 32 px, sticky | 112 px | Desktop track, 44 px emblems | Not sticky; horizontal, 220 px, 44 px | 220 px, sticky while the pickers are on screen |
| Phone | Sticky 64 px bar (28 px emblems, estimate right) that expands into a sheet | 96 px horizontal scroll-snap strip, sticky under the game bar | Two "From"/"To" rows opening bottom sheets, plus a 12 px mini track | 2×5 grid of 64 px emblem buttons; a 44 px sticky mini summary | 112 px sticky bar with 64/72 px medallions |
| Details step | Goal holds ranks only | A 48 px summary chip | A one-line recap | A 120 px summary strip, non-interactive | A one-line summary chip |

### 3.3 Classification at round 0: **conflict**

- **Agreed by all five:** replace the painted stairway stage (and its CSS poster split) with one rank-ladder component that shows both ends at fixed sizes with names, divisions and stars; keep it visible while the visitor chooses; no camera moves; real, keyboard-usable controls; the estimate always from the API; instant under reduced motion; remove the stage from the Details step.
- **Conflict 1, 3D.** Unslop and taste: no WebGL. Uxpro: optional small tokens. Impeccable and threejs: 3D medallions as the signature object.
- **Conflict 2, invalid goals.** Impeccable keeps the user's goal and shows an amber hatched invalid path ("silent changes are worse"). Taste, uxpro and threejs clear the target and announce it. Unslop marks it invalid with a negative ring.
- **Conflict 3, picker model.** Uxpro and impeccable make the ladder the picker and drop the card grids. Taste and threejs keep the radio cards as the source of truth beside the ladder. Unslop makes each ladder row the target radio and keeps current in the form.
- **Conflict 4, layout.** Vertical (unslop) versus horizontal (taste, uxpro, threejs) versus arc (impeccable); a sticky column (unslop, threejs) versus a sticky card (impeccable) versus an integrated panel (taste, uxpro).
- **Conflict 5, drag.** threejs adds touch drag; impeccable forbids dragging; taste allows thumbs on fine pointers.
- Related items: R-041 to R-062.


### 3.4 Target specification after round 1

Source: each reviewer's `round-1.md`, rows Q3, R-041, R-042, R-046, R-061 (all five answered AMEND to Q3). Impeccable's specification now carries the ID IMPECCABLE-047.

| | unslop | taste | uxpro | impeccable (IMPECCABLE-047, amended) | threejs |
|---|---|---|---|---|---|
| 3D | None required; medallions only as a progressive enhancement with identical layout, no idle motion, turn ≤ 360 ms on a value change, and only if a side-by-side reads better than 2D | Endpoint medallions (current and target) on Full only, lazily after first interaction or idle; all stops 2D | Endpoint medallions only (72 / 88 px), Full, fixed camera, lazy after first interaction; configurator only | Complete 2D ladder on every tier; optional medallions on Full only, fixed camera, pixel-identical layout; ship 2D first | Medallions on Full only (withdraws Light); no 3D at all if A-01 is declined (withdraws the disc fallback) |
| Invalid goal | **Keep** the goal, negative ring, **no path**, inline message with one-tap fix, Continue disabled with the reason | **Keep** (moves from clear): amber hatched segment, message, one-tap fix, Continue disabled | **Keep** (moves from clear): amber path, message, one-tap fix, excluded from summary and estimate; Continue enabled, validates and focuses the message | **Clear** and announce (moves from keep), with a persistent inline amber note; Continue disabled with the reason; no auto-advance | **Keep** (moves from clear): amber stretch, message, one-tap fix, Continue disabled, polite live region |
| Picker | Ladder is the picker; both grids removed; "Editing: Now / Goal" switch; steppers beside it | Ladder stops are the target radiogroup; current set by a "Your rank" control (5×2 grid, a sheet on phones); both grids removed | Ladder is the picker: two native radio groups on one track; grids removed | Ladder is the picker: two radiogroups on one track with "Editing: Current / Goal" switch; grids removed | Ladder is the picker (withdraws cards beside it): radiogroup with roving tabindex and "Editing: You are / Goal" switch |
| Orientation | Horizontal at every width; withdraws its vertical list; objects to the arc | Horizontal at every width | Horizontal at ≥ 768; phone From/To rows | **Horizontal** at ≥ 768 (withdraws its arc) | **Rising arc** at ≥ 1024 (adopts impeccable's former arc); horizontal at 768 |
| Placement | Co-location by the picker; the summary card with estimate and Continue sticky at ≥ 1024 | Estimate card sticky at ≥ 1024 (`top: 88px`) | Integrated in the Goal card (≈ 320 px); nothing sticky at ≥ 768 | Integrated in the Goal card; only the estimate summary sticky | The whole "Your goal" card sticky at `top: 88px` |
| Drag | None | None (withdraws thumbs) | None | Not required; optional on fine pointers with pointer capture and snapping; never touch | None (withdraws its touch drag) |
| Sizes | Stops 40, current 56, goal 64 (768: 32/44/48) | (TASTE-030: steps 40, ends 64) | 56 stops; ends 72 / 88 | Stops 48, current 64, goal 72; 40 stops on tablet | Stations 56, current 72, goal 88 |
| Phone | Horizontally scrollable track with snap (32/44/48) plus the R-061 bottom bar | Sticky ladder bar (R-061) | From/To rows opening bottom sheets plus a mini track; one sticky bar | Current/Goal rows opening a sheet of ten 64 px emblems plus a 12 px mini track | 2×5 grid of 64 px emblem buttons plus a sticky mini summary |
| Motion | Fill 320 ms with the agreed curve | (TASTE-030: fill 240 ms) | Fill 300–320 ms, `cubic-bezier(0.16,1,0.3,1)` | Fill 320 ms, goal turn 360 ms | Fill 320 ms, goal 180° turn 360 ms; no camera, ever |

### 3.5 Classification after round 1: **narrowed**

- **Settled:** one rank-ladder component; a complete 2D HTML/SVG ladder on every tier, with any 3D only on the Full tier, identical layout and a fixed camera; the ladder is the picker and both 10-card grids are removed; no camera moves; real keyboard-usable controls with unique names; the estimate always from the API and live on the Goal step; the Details step without the stage; never a silent change to an invalid goal, invalid values never in the summary.
- **Open 1, invalid goal:** keep and mark invalid (unslop, taste, uxpro, threejs) versus clear and announce with a persistent note (impeccable). The positions swapped between taste/uxpro/threejs and impeccable in this round. Also the drawing (no path / amber hatched / amber path / amber stretch) and Continue (disabled with reason, four; enabled and validating, uxpro).
- **Open 2, orientation:** horizontal (unslop, taste, uxpro, impeccable) versus a rising arc at ≥ 1024 (threejs).
- **Open 3, sticky:** estimate summary only (unslop, taste, impeccable), nothing (uxpro), the whole goal card (threejs).
- **Open 4, 3D scope:** endpoints only (taste, uxpro) versus the ladder's medallions generally (impeccable, threejs) versus only after a side-by-side (unslop).
- **Open 5, setting the current rank:** an editing switch (unslop, impeccable, threejs), a separate "Your rank" control (taste), two radio groups on one track (uxpro).
- **Open 6, sizes and phone form:** see the table.
- **Open 7, drag:** none (four) versus optional fine-pointer drag (impeccable).

### 3.6 Positions after round 2

Source: each reviewer's `round-2.md`, rows Q3, R-041, R-042, R-046 and R-061. Every reviewer answered AMEND to Q3 except uxpro on Q2 (AGREE).

| Open point | unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|---|
| How is the invalid stretch drawn? | amber ring on the goal stop; no stretch drawn | amber segment with a 45° hatch | amber hatched stretch plus an amber goal ring | amber hatched stretch plus an amber goal ring | amber hatched segment |
| Continue's visual state while the goal is invalid or incomplete? | looks disabled (`aria-disabled`), stays focusable | enabled | looks disabled (`aria-disabled="true"`), focusable, reason via `aria-describedby` | enabled | enabled |
| 3D stations? | endpoints only | every station | endpoints only | endpoints only | endpoints only |
| Sizes at ≥ 1024 (stop / current / goal) and at 768? | 48 / 64 / 72; 768: 40 / 52 / 56 | 56 / 72 / 88; 768: 44 / 56 / 64 | 56 / 72 / 88; 768 not restated | 56 / 72 / 80 with an 84 px minimum stop pitch and a track ≥ 760 px; 768: 40 / 56 / 64 | 48 / 64 / 72; 768 not restated |
| Switch labels? | "Now / Goal" | "Now / Goal", starts on Now, switches to Goal automatically with a polite announcement, mode named on the track | "Now / Goal" as a visible two-option radiogroup above the track, starts on Now, switches to Goal automatically and announces it | "Your rank / Goal" | "Now / Goal" |

### 3.7 Classification after round 2: **narrowed** (to round 3, the final round)

- **Settled:** Keep an invalid goal and mark it, with an inline message and a one-tap fix (all five; impeccable returned to keep). Horizontal track at every width (all five; threejs withdrew the arc). Only the estimate summary sticky at ≥ 1024 (R-046, closed). "Editing" switch to set current versus goal (all five; taste and uxpro moved). Phone: From/To rows opening bottom sheets plus a 12 px mini track (all five). No drag (all five; impeccable withdrew its option). Pressing Continue with an invalid goal does not advance and moves focus to the message (all five).
- **Open 1:** How is the invalid stretch drawn? (see the table)
- **Open 2:** Continue's visual state while the goal is invalid or incomplete? (see the table)
- **Open 3:** 3D stations? (see the table)
- **Open 4:** Sizes at ≥ 1024 (stop / current / goal) and at 768? (see the table)
- **Open 5:** Switch labels? (see the table)
- R-046 (sticky) closed in round 2: only the estimate summary card is sticky at ≥ 1024, `top: 88px`.

### 3.8 After round 3 (final): **owner decision** (D1, D2, D3)

| Point | Outcome | Value |
|---|---|---|
| Q3.1 | closed | The invalid stretch is an amber 45° hatched stretch plus an amber ring on the goal stop (all five; unslop joined). |
| Q3.2 | owner decision D1 | Continue while the goal is invalid or incomplete: enabled-looking (unslop, uxpro) vs looks disabled but stays focusable, `aria-disabled="true"` with the reason linked by `aria-describedby` (taste, impeccable, threejs). Settled in both: pressing never advances and moves focus to the message. (The two camps swapped in this round.) |
| Q3.3 | closed | Endpoints only (all five). |
| Q3.4 | owner decision D2 | Sizes at ≥ 1024: stop 56 / current 72 / goal 80 px, minimum stop pitch 84 px, track ≥ 760 px; 768: 40 / 56 / 64 (unslop, taste, uxpro, threejs; uxpro adds a ≥ 44×44 px hit area on every stop) vs 48 / 64 / 72; 768: 40 / 52 / 56; pitch ≥ goal size + 8 px, ≥ 80 px (impeccable, who proposed 56 / 72 / 80 in round 2 and now calls it a preference). |
| Q3.5 | owner decision D3 | Switch labels: "Now / Goal" (unslop, uxpro, impeccable, threejs) vs "Your rank / Goal" (taste; impeccable moved away from it this round). Settled behaviour: a visible two-option radiogroup above the track that starts on the first option, switches to Goal automatically once the current rank is set, announces the switch politely, and names the active mode on the track. |

**Final agreed position on the Climb (all five):** see R-041's final agreed spec: one 2D-first Rank Ladder that is the picker, horizontal, with an "Editing" switch, no drag and no camera moves; 3D only on the two endpoints (Full tier, optional); invalid goals kept and marked with an amber hatched stretch and an amber goal ring; only the estimate summary sticky; From/To sheets on phones. Owner decisions: D1 (Continue's look while invalid; P0 through R-042), D2 (emblem sizes), D3 (switch label).

---

## 4. Visual identity verdict

### 4.1 Positions at round 0

| | unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|---|
| Verdict | **Evolve** | **Evolve** ("Ranked") | **Evolve** ("Clear climb") | **Evolve the shell, replace the imagery world and the role of 3D** ("Ranked") | **Evolve** |
| Keep | Ground `#06110D`, green neutral ramp, jade as the one accent, champagne only on money, wordmark and P mark, Playora Sans, the app shells | Ground, jade actions, champagne money, Playora Sans display (hero ≈ 88 px), wordmark, dense admin tables, account purchase summary | Ground (text 8.2–14.4:1), Mona Sans / Geist Mono, jade actions, champagne money, the component system | Ground, jade only for the primary action, champagne for money, the wide grotesk with mono figures, the rank emblems, the admin orders table, the "Needs you" list, the wallet card | Ground, jade actions, champagne money, Playora Sans and Geist Mono |
| Palette | Ground `#06110D`; surfaces `#0B1A14` / `#11231B` / `#182E24`; hairline text at 8%; text `#EEF3EC` / `#A9BDB1` / `#7F978A`; accent `#5BE3A0` on `#04140C`; money `#E8C98A`; positive `#4CC38A`, negative `#E5484D`, warning `#E8B04A` as **dots only** | Ground `#07110E`; surfaces `#0D1915` / `#122019`; line `#1E3229`; text `#EEF3EC`, muted `#9DB0A5`; jade `#5EE0A0` on `#06231A`; champagne `#E8C987`; amber `#F2B45A` (your move), rose `#F07A6E`, **sky `#7FB8E6` replacing violet** for "PLAYORA's move"; never violet | Ground `#06110D`; surface `#0E1D17`, raised `#14271F`, hairline `#24382F`; text `#EEF3EC` / `#A9BDB1`; jade `#5BE3A0`; champagne `#E8C98A`; **status families** info `#7FB8FF`, amber `#F2B544`, green `#3FCB7E`, rose `#F07A7A`, each with an icon and a word. Rejected the skill's neon-purple esports palette. | Ground `#07110E`; surfaces `#0D1C17` / `#12241D`; hairline `#1F3A2F`; text `#EEF3EC` / `#A9BDB1`; jade `#7FE0A8` (approximate) only for the primary action and the ladder path; champagne `#E9CF9A` (approximate) only for money; add one caution amber `#E6A65A`; no violet; rank colour only inside emblem art | Ground `#06110D`, panel `#0C1A15`, raised `#12241D`, line `#2A4237`, text `#EEF3EC`, muted `#A9BDB1`; jade `#5BE3A0`; champagne `#E8C98A`; danger `--red-300` |
| Type | Playora Sans only; display 64/68 (40/44 phone), titles 32/36 and 24/30 at weight 500, body 16/24, meta 13/20; weights ≤ 600; tabular numbers | Playora Sans; display 72/64/48, hero `clamp(40px, 6vw, 88px)`, weight 600, −0.02em; body 16/1.55; workspace h1 40 px (TASTE-020 says 32 px); tabular numbers | Mona Sans with width axis 125 for display only; Geist Mono tabular for amounts, ranks, IDs, timers; scale 13/14/16/18/22/28/40/56 | The current wide grotesk; H1 56–72 desktop, 36–40 phone; mono tabular for every number; body never below 14 px | Playora Sans and Geist Mono; tabular figures in the ladder |
| Imagery | **One** wide painted night-mountain scene with ten lanterns in the hero (A-01/A-02), the rank emblems, seller photos, optional original diamond objects; nothing else | **One** owner-owned full-bleed key art in the hero (an original champion climbing a jade-lit stair, A1), per-game hub key art, product renders (A3), designed news covers (A4) | Rank emblems as the hero object, real product UI fragments, **one** original abstract non-character key visual (an arena with jade light lines, A2) for the hero only | Rank emblems used large, product renders, real UI; **no** people, creatures, castles or landscapes; staff sign-in no art | Real product subjects only: rank medallions, pre-rendered items, seller screenshots, news covers; no fantasy landscapes, angels or characters |
| Motion | One curve `cubic-bezier(0.22,1,0.36,1)`; hover 140 ms; menus 180 ms; Climb fill 320 ms; one hero entrance (fade + 12 px rise, 400 ms, 50 ms stagger); no scroll scenes, loops or parallax | Hero entrance 700 ms `cubic-bezier(.16,1,.3,1)` staggered 60 ms, art fade 900 ms; card lift 2 px, photo zoom 1.03; **one pinned scroll moment** (the product story); pause for anything > 5 s | Cause → effect only; 120 / 200 / 320 ms; ladder fill 300 ms; no scroll storytelling; **no text fades** | Routine 150–200 ms; ladder fill 320 ms; one authored moment, the hero ladder settling once (600 ms); `cubic-bezier(0.16,1,0.3,1)`; nothing moves near money | 120–160 ms hover/focus, 280–360 ms value changes, `cubic-bezier(0.2,0.8,0.2,1)`; no scroll-linked motion, no ambient loops, no camera flights |
| 3D role | None required; optional ≤ 8 px pointer parallax on the hero picture (desktop, fine pointer) | WebGL only in the hero as its one effect; optional shop item viewer only with real meshes | One optional small 3D emblem token at the moment of choice (Full tier); 2D baseline everywhere | One data-driven object family: emblem medallions on the Rank Ladder (home hero, configurator, package) | One signature object: the rank medallion in the Rank Ladder (home hero, configurator, package, boost order) |
| Signature | The "climb line": jade segments between two emblems, only where a climb is real | The rank climb, prices and the live order | The rank ladder, current → target | The ten emblems, divisions, stars, the distance and real prices | The lit, turning rank medallion |

### 4.2 Classification at round 0: **conflict**

- **Agreed by all five:** evolve, not replace. Keep the green-black ground, jade for actions and champagne for money. Replace the generated fantasy imagery. No violet. Make the rank climb the brand's subject. No scroll-linked camera flights.
- **Conflict 1, whether any scenery survives.** Unslop keeps one painting (night mountain), taste one cinematic key art with an original champion (plus per-game hub art), uxpro one abstract arena key visual. Impeccable and threejs keep no scenery at all.
- **Conflict 2, the role of 3D.** None or a pointer parallax (unslop); hero-only WebGL effect (taste); optional small emblem tokens (uxpro); 3D medallions on the ladder (impeccable, threejs).
- **Conflict 3, motion.** Taste keeps one pinned scroll-switched moment; the other four allow none. Unslop and taste specify a hero text entrance; uxpro forbids text fades. Easing curves differ (four different curves).
- **Conflict 4, status colour.** Unslop reduces status to an 8 px dot on plain text; uxpro adds four coloured status pill families with icons; taste adds amber, rose and sky families (see R-004).
- **Gap / discrepancy to verify (round 0; resolved in round 1, see §4.4):** the UI typeface was named Playora Sans by unslop, taste and threejs, Mona Sans by uxpro, and "the wide grotesk" by impeccable. All five verified in round 1 that it is Playora Sans, a renamed Mona Sans subset.
- **Minor:** jade and champagne hex values differ slightly (`#5BE3A0` / `#5EE0A0` / `#7FE0A8`; `#E8C98A` / `#E8C987` / `#E9CF9A`), partly because impeccable gives approximate current values.

### 4.3 Positions after round 1

Source: each reviewer's `round-1.md`, row ID (all five answered AMEND), plus R-001, R-004 and R-039.

| | unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|---|
| Verdict | Evolve | Evolve | Evolve | Evolve | Evolve |
| Scenery | None in the product UI; at most one optional calm, character-free home-hero backdrop (owner's choice); objects to taste's champion art | None generated (**withdraws** A1/A2); only the game's own **licensed** key art on the hub header and game cards, if the owner holds rights | None by default (drops A2 behind the hub); one optional abstract key visual as an owner choice, never on purchase or workspace pages | **No scenery at all**; objects to all three scenery options; licensed key art only as a thumbnail ≤ 160×90 | None as decoration; licensed key art only as game identity on `/games` and the hub (thumbnail or ≤ 240 px band), never the home hero |
| 3D role | None required; medallions only under the Q3 conditions | Endpoint medallions only, optional, Full tier | Configurator end medallions only | Optional medallions on the ladder, Full only, over a complete 2D baseline | The rank medallion on the Full tier only |
| Motion | No pinned moment; no hero text entrance; one curve `cubic-bezier(0.16,1,0.3,1)` for value changes and fills; hover/press 120–160 ms | No scroll-linked motion; hero text visible at first paint; hover 140–160 ms, value changes 280–320 ms; `cubic-bezier(0.16,1,0.3,1)` for fills and `cubic-bezier(0.2,0.8,0.2,1)` for UI | No pinned moment; no text entrance on any h1; one moment, the ladder fill (300–320 ms, `cubic-bezier(0.16,1,0.3,1)`) | No pinned moment, no text entrance; ladder settle 600 ms; one curve `cubic-bezier(0.16,1,0.3,1)` product-wide | No scroll-linked motion, no loops, no text entrances; hover 120–160 ms, value changes 320 ms; one curve `cubic-bezier(0.16,1,0.3,1)` |
| Status colour | See R-004 | uxpro's four pill families, one pill per row | Word + dot, four families, sky for PLAYORA's move | Amber and rose only; the rest neutral | Word + dot; neutral for PLAYORA working |
| Hex values | Use the shipped tokens `#5BE3A0`, `#E8C98A` | (unchanged) | (unchanged) | Withdraws its approximations; uses `#06110D`, `#5BE3A0`, `#E8C98A` | `#06110D`, `#5BE3A0`, `#E8C98A` |
| Font | Verified in `frontend/app/ui/tokens.css`: Playora Sans is a renamed Latin subset of Mona Sans (OFL), plus Geist Mono | Verified computed `font-family: "Playora Sans", "Playora Sans Fallback", …`; use "Playora Sans" | Verified: `@font-face` "Playora Sans", weights 400–600, `font-stretch: 100% 118%`; `tokens.css:7` says it is a renamed Mona Sans subset; its display width corrected from 125 to 118% | Verified in `tokens.css`: "Playora Sans" plus "Geist Mono"; its "wide grotesk" is Playora Sans | Verified in `tokens.css`: renamed Mona Sans Latin subset, weights 400–600 only; a width-axis display style needs a subset with `wdth` or must be dropped |

### 4.4 Classification after round 1: **narrowed**

- **Settled:** evolve; keep the green-black ground, jade for actions only and champagne for money only, using the shipped token values; no generated scenery anywhere in the product; the rank climb is the brand subject; no scroll-linked motion, no loops, no text entrances; any 3D is optional and Full-tier only over a complete 2D ladder. **Font resolved:** the typeface is **Playora Sans**, a renamed Latin subset of Mona Sans under the OFL Reserved Font Name rule (`frontend/app/ui/tokens.css`), with Geist Mono for figures; all five reviewers mean the same face. This replaces the "to verify" note in §4.2.
- **Open 1, optional home-hero backdrop:** allowed at the owner's choice (unslop, uxpro) versus none (taste, impeccable, threejs).
- **Open 2, licensed game key art:** size and place (see R-001 and R-039).
- **Open 3, 3D scope:** see Q3 Open 4.
- **Open 4, easing:** one curve `cubic-bezier(0.16,1,0.3,1)` product-wide (unslop, uxpro, impeccable, threejs) versus that curve for fills plus `cubic-bezier(0.2,0.8,0.2,1)` for UI (taste).
- **Open 5, status colour:** see R-004.
- **Open 6, display width:** uxpro's display style uses `font-stretch: 118%` (served range 100–118%); threejs says a width-axis style needs a subset build with `wdth` or must be dropped. The two readings of the shipped subset differ; this register does not resolve it.

### 4.5 Positions after round 2

Source: each reviewer's `round-2.md`, rows ID, R-001, R-004 and R-039. Every reviewer answered AMEND to ID except uxpro on Q2 (AGREE).

| Open point | unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|---|
| Licensed key-art thumbnail size? | ≤ 160×90 | ≤ 160×90 | ≤ 160×90 | fixed 16:9, 64 px tall (114×64) | ≤ 160×90 |
| 3D scope: see Q3 (endpoints only versus every station). | endpoints | every station | endpoints | endpoints | endpoints |

### 4.6 Classification after round 2: **narrowed** (to round 3, the final round)

- **Settled:** Evolve; no backdrop or scenery anywhere (all five); one easing curve `cubic-bezier(0.16,1,0.3,1)` product-wide (all five; taste withdrew its second curve); licensed game key art only as a thumbnail on `/games` and the hub, only if licensed (all five; header bands withdrawn); type stays within the shipped Playora Sans subset (weights 400–600, served `font-stretch` 100–118%), no new font build (all five); status colour per R-004.
- **Open 1:** Licensed key-art thumbnail size? (see the table)
- **Open 2:** 3D scope: see Q3 (endpoints only versus every station). (see the table)
- Related: R-004 (status colour) remains open; the font question is closed (Playora Sans, §4.4).

### 4.7 After round 3 (final): **agreed**

| Point | Outcome | Value |
|---|---|---|
| ID.1 | closed | Licensed key art: a thumbnail of at most 160×90 (all five; impeccable joined; its 114×64 fits inside the cap). |
| ID.2 | closed | Endpoints only (all five). |

**Final agreed identity (all five): evolve.** Keep the green-black ground `#06110D`, jade `#5BE3A0` only for actions and selection, champagne `#E8C98A` only for money, from the shipped tokens. Type: Playora Sans (a renamed Latin subset of Mona Sans under the OFL), weights 400–600 within the served `font-stretch` range (up to 118%), no new font build, and Geist Mono with tabular figures for numbers. Imagery: product material only (rank emblems, item renders, seller screenshots, real UI); no generated scenery, characters or backdrops anywhere; licensed game key art only as a thumbnail of at most 160×90 on `/games` and the hub, if licensed. Motion: one curve `cubic-bezier(0.16,1,0.3,1)`; hover 120–160 ms, value changes 320 ms, the ladder's one first-view fill 600 ms; nothing scroll-linked, no loops, no text entrances; instant under reduced motion. 3D: optional, the two endpoint medallions of the Rank Ladder on the Full tier only. Status colour: R-004 final spec (word plus dot; amber, rose, green dot for done, neutral for working).

---
## 5. Merged items

Field order in every item: where; raised by; problem; decisions proposed; spec summary; status; priority; needs backend; assets; evidence. Asset IDs are the reviewers' own and are grouped in §8.

### 5.1 All apps (cross-cutting)

#### R-001 · Generated fantasy imagery across the product
- **Where:** storefront `/` (hero, story), `/games`, `/games/:slug` (hub hero, service thumbnails), sell section, order moments, accounts fallback; `/login`, `/admin/login`, `/booster/login`. All tiers and viewports.
- **Raised by:** UNSLOP-015 (P1), TASTE-001 (P1), THREEJS-002 (P1). Also stated without an ID in every identity section (§4), including uxpro §1 and impeccable §1.
- **Problem:** About 17 distinct generated fantasy paintings (angel knight, stairs, chest, knights, map, bridge, castle gate with "PLAYORA" carved in, violet trio, archer, queen) that show nothing of the product, share no light or palette, and bring violet and magenta into a green system. Threejs counts four or five unrelated art families.
- **Decisions proposed (round 0):** unslop: remove all except one hero scene. Taste: replace the art direction; owner-owned key art in the hero and per-game hub art. Threejs: replace the decorative set with real product imagery only. (Unslop notes in round 1 that its position is now "no scenery required; one optional character-free hero backdrop at the owner's choice"; threejs notes it now accepts licensed game key art as game identity on `/games` and the hub.)
- **Spec summary:** unslop: one night-mountain scene (A-01/A-02); sign-in, hub, sell, order records and service cards carry no paintings; files stay in the repository. Taste: hero full-bleed key art (A1) or clip (A2); hub uses the game's own key art; sign-in without art (customer may show a 30% crop of A1); no paintings in story or configurator. Threejs: medallions, pre-rendered items, seller screenshots, news covers; no scenery.
- **Status (round 0):** conflict. All three remove the paintings; they differ on whether any scenery replaces them (unslop one painting, taste a cinematic key art plus per-game hub art, threejs none). See §4.2.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Remove every generated painting (all five; taste withdrew its champion key art and per-game generated art; unslop withdrew its required night-mountain scene). Replace with product material: emblems or medallions, item renders, seller screenshots, real UI. No characters, no scenery on sign-in, sell, order records or service cards.
- **Open for round 2:** Is any optional scenery allowed, and how big may licensed game key art be?
  - unslop: one optional calm, character-free home-hero backdrop at the owner's choice; licensed key art only as a 64 px hub thumbnail (R-039).
  - taste: no generated scenery; the game's own licensed key art on the hub header and game cards if the owner holds rights.
  - uxpro: one optional abstract hero visual at the owner's choice; no picture on the hub (R-039).
  - impeccable: no scenery at all; licensed key art only as a hub/directory thumbnail ≤ 160×90.
  - threejs: no decorative scenery; licensed key art as game identity on `/games` and the hub, thumbnail or ≤ 240 px band.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** No generated scenery anywhere and no optional backdrop (all five); licensed game key art only as a thumbnail on `/games` and the hub, only if licensed.
- **Open for round 3:**
  - Thumbnail size? unslop: ≤ 160×90 (AGREE to impeccable's round-1 size); taste: ≤ 160×90; uxpro: ≤ 160×90; impeccable: 16:9, 64 px tall (114×64); threejs: ≤ 160×90.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Remove every generated painting; no scenery or backdrop anywhere in the product. Imagery is product material only: rank emblems (or the optional endpoint medallions), item renders, seller screenshots and real UI. Licensed game key art appears only as a thumbnail of at most 160×90 on `/games` rows and beside the hub title, and only if the owner holds the rights. Contributors: unslop, taste, uxpro, impeccable, threejs.
- **Priority:** P1, P1, P1 → **P1**.
- **Needs backend:** no.
- **Assets:** unslop A-01, A-02; taste A1, A2, A3, A4; threejs A-01, A-05.
- **Evidence:** `unslop/screenshots/sheets/home-1440-a.png`, `unslop/screenshots/sheets/home-1440-b.png`, `unslop/screenshots/sheets/hub-1440-hover-swaps.png`, `unslop/screenshots/login-d.png`, `unslop/screenshots/flow-d-admin-login-01.png`, `unslop/screenshots/sheets/order-moment-request.png`, `unslop/screenshots/games-d.png`; `design-taste-frontend/screenshots/home-hero-1440.jpg`, `story-0*`, `customer-login-1440.jpg`, `booster-login-1440.jpg`, `hub-1024.jpg`; `threejs/screenshots/static-home-1440-00-hero.jpg`, `static-hub-1440-00.jpg`, `static-home-1440-01…06`, `poster-file-item-crystals-7.jpg`; `ui-ux-pro-max/screenshots/story-source-pictures.jpg`; `impeccable/screenshots/story-art/`.

#### R-002 · Jade rim on every picture
- **Where:** every aperture, stage and poster in the storefront; all viewports.
- **Raised by:** UNSLOP-017 (P2).
- **Problem:** Every picture has a 60% jade rim (`--rim-outer`) plus an inner rim, so the accent stops meaning "action".
- **Decisions proposed:** unslop: remove.
- **Spec summary:** images use radius 12 and a 1 px hairline only on `--surface-1`; full-bleed scenes have no frame.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Remove the jade rim from every picture. Images use radius 12 and a 1 px hairline only when they sit on `--surface-1`; full-bleed images have no frame. Contributors: unslop (UNSLOP-017); AGREE from taste, uxpro, impeccable, threejs.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/home-1440-00-hero.png`, `unslop/screenshots/hub-d.png`, `unslop/screenshots/pkg-l2m-d.png`.

#### R-003 · Spacing and radius rhythm
- **Where:** all three apps.
- **Raised by:** UNSLOP-045 (P2).
- **Problem:** Cards inside cards, three radii side by side, nested panels.
- **Decisions proposed:** unslop: fix with its token set.
- **Spec summary:** card radius 12, panels 16, controls 8, nested radius = outer − padding; no card inside a card (use a hairline divider); 4 px grid and gutters 64/32/24/16 (§4 unslop).
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Unslop's token set: controls radius 8, cards 12, panels and dialogs 16, nested radius = outer − padding (minimum 4); no card inside a card (a hairline divider instead); 4 px grid; page gutters 64 / 32 / 24 / 16 px at 1440 / 1024 / 768 / 390. Contributors: unslop (UNSLOP-045); AGREE from all four others.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/cfg-1440-00-initial.png`, `unslop/screenshots/wallet-d.png`, `unslop/screenshots/a-finance-d.png`.

#### R-004 · Status colour system
- **Where:** `/orders`, `/support`, `/account`, admin lists, booster lists; all apps.
- **Raised by:** UNSLOP-034 (P2), UXPRO-030 (P1). Related positions without an ID: taste §1 palette (amber, rose, sky replacing violet) and TASTE-023 (grey "Response needed" pill should be amber; placed in R-094).
- **Problem:** unslop: rows carry two or three coloured pills in many hues, so nothing stands out and the accent is diluted. Uxpro: almost every status uses the same blue-grey pill with an hourglass (booster pills all neutral grey), so urgency is invisible.
- **Decisions proposed:** unslop: fix by reducing colour. Uxpro: fix by adding colour families.
- **Spec summary:** unslop: status as 13 px text with an 8 px dot (`--warning` customer must act, `--accent` PLAYORA working, `--positive` done, `--text-3` ended, `--negative` failed); "2 unread" as text; admin tables omit the default state. Uxpro: four families as 24 px pills with a 12% tint, icon and word: waiting on you amber `#F2B544`, in progress blue `#7FB8FF`, blocked rose `#F07A7A`, done green `#3FCB7E`, ended neutral.
- **Status (round 0):** conflict. Opposite readings of the same lists (too many hues versus too few) and opposite directions (dot on text versus coloured pill families). Also unslop's accent jade for "PLAYORA is working" versus uxpro's blue for "in progress".
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Status is shown as a word with one indicator per row (no rows with several pills); amber means "your move"; rose means failed or blocked; jade is never a status colour; admin tables omit the default state.
- **Open for round 2:** Pill or dot, which hue (if any) marks "PLAYORA is working", whether "done" is green, and where icons appear.
  - unslop: word + 8 px dot, no tinted pills; sky `#7FB8E6` for PLAYORA working; green done; icon only on failure.
  - taste: uxpro's original four pill families with icon and word (blue for PLAYORA working), at most one pill per row.
  - uxpro: word + 8 px dot in four families (sky for PLAYORA's move, green done, rose, neutral ended); only "your move" gets an amber tinted pill.
  - impeccable: icon + word; colour only for amber and rose; in progress, done (with a check) and ended neutral; dots in lists, a pill only in the record header; no blue or sky.
  - threejs: word + 8 px dot; amber, neutral PLAYORA working, green done, rose failed; ended as muted text with no dot; icons only on amber and rose.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Lists show the status as a word plus one 8 px dot; amber = your move; rose = failed or blocked; ended = muted text with no dot; jade is never a status colour; admin tables omit the default state.
- **Open for round 3:**
  - "Done" colour? unslop: green dot; taste: green; uxpro: green; impeccable: green `#4CC38A`, dot only (never a fill, pill, text or button); threejs: neutral, with a check icon.
  - "PLAYORA is working" colour? unslop: neutral dot; taste: sky `#7FB8E6`; uxpro: neutral grey; impeccable: neutral; threejs: neutral.
  - Pills and icons? unslop: pill only in the record header; icons only on amber and rose; taste: an amber tinted pill for "your move" in lists; the record header may show a pill; icons only on amber and rose; uxpro: tinted pill only in the record header; 14 px icons on amber and rose; impeccable: pill only in the record header, at most one per record; icons only on amber and rose; threejs: icon + word; a check icon on done; pill only in the record header.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Lists show the status as a word plus one 8 px dot: amber = your move; rose = failed or blocked; green `#4CC38A` = done, as a dot only (never a fill, pill, text colour or button); neutral = PLAYORA is working; ended = muted text with no dot. 14 px icons only on amber and rose. A tinted pill appears only in the order-record header, at most one per record. Jade is never a status colour; admin tables omit the default state. Contributors: unslop (dot form), uxpro (visible urgency, icons), impeccable (pill placement, green guard), threejs, taste.
- **Priority:** P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/orders-d.png`, `support-d.png`, `a-customers-d.png`, `sheets/order-records-1440.png`; `ui-ux-pro-max/screenshots/admin-orders-1440-static.jpg`, `booster-orders-1440.jpg`, `customer-390-static-sheet.png`.

#### R-005 · Links styled as body text
- **Where:** admin overview links, booster Today ("View assignment 5eedee64"); all apps.
- **Raised by:** UXPRO-070 (P1). Same observation without separate IDs inside R-083 (TASTE-022, IMPECCABLE-033).
- **Problem:** Several next-step links are body-coloured with no underline.
- **Decisions proposed:** uxpro: fix.
- **Spec summary:** every link is jade, or underlined when in body copy.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Every link is jade, or underlined when it sits in body copy. Contributors: uxpro (UXPRO-070); AGREE from all four others.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** none cited beyond UXPRO-061's `ui-ux-pro-max/screenshots/admin-overview-1440-static.jpg`.

#### R-006 · Date and time formats
- **Where:** all apps; clearest on `/orders/:id` Progress & sessions and "Latest update" (5304), booster Today.
- **Raised by:** UNSLOP-046 (P2), UXPRO-071 (P2), IMPECCABLE-046 (P2). UXPRO-052 also mixes 12 h/24 h (placed in R-094).
- **Problem:** Several formats on one page ("11/6/2026, 12:52:01 PM GMT+7", "Nov 9, 2026, 02:43", "15 Nov, 09:12 · 2 h ago"), seconds and a zone suffix on every value. Unslop also reports staff wording in the customer forecast note ("execution or assigned capacity changed") and a status change said twice (sentence plus chips). The inverted window is a fixture artefact and is excluded by all three.
- **Decisions proposed:** all three: fix with one formatter.
- **Spec summary:** unslop: "15 Nov, 09:12" this year, "15 Nov 2025, 09:12" otherwise; zone once per page; windows "6–17 Nov"; exact time in a tooltip; customer copy "Your booster's schedule changed. We'll confirm a new finish date."; latest update keeps the chips, drops the sentence. Uxpro: relative time under 7 days with the absolute date in `title` and `aria-label`, then "13 Nov 2026, 14:05"; zone once per section. Impeccable: "Sat 15 Nov, 09:12"; zone abbreviation only when it differs from the viewer's; no seconds; ranges "15–17 Nov".
- **Status (round 0):** conflict (spec). Same direction; they differ on relative time (uxpro only), a weekday (impeccable only) and where the zone appears (per page, per section, only when different).
- **Placement correction (round 1, unslop):** only the date-format part of UNSLOP-046 belongs here. Its other two parts (staff wording in the customer forecast note; the status change stated twice, sentence plus chips) belong with R-077 and are carried there (R-077 reopened). UNSLOP-046 stays indexed here, its primary placement.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** "15 Nov, 09:12", with the year only outside the current year; never seconds; ranges "15–17 Nov"; relative time only under 24 h, with the absolute time in `title` and `aria-label`; time zone shown only when it differs from the viewer's (all five); unslop's customer forecast copy (taste accepts it here; see R-077).
- **Open for round 2:** Is a weekday shown on session and schedule times, and exactly where does relative time apply?
  - Weekday on sessions and schedules ("Sat 15 Nov, 19:00"): unslop, taste, uxpro yes; impeccable (dropped its own) and threejs no.
  - Relative time under 24 h: in activity feeds and "Latest update" (unslop); activity and notification feeds (taste); lists and activity (impeccable); activity feeds (threejs); not restricted by context (uxpro).
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** "15 Nov, 09:12" (year only outside the current year), no seconds, ranges "15–17 Nov", time zone only when it differs; weekday on session and schedule times only, "Sat 15 Nov, 19:00" (all five; impeccable and threejs conceded); relative time under 24 h with the absolute time in `title` and `aria-label`, in activity and notification feeds and the "Latest update" line; absolute in records, receipts, schedules and money.
- **Open for round 3:**
  - Is relative time also used for list "Updated …" meta? unslop: yes; taste: no (feeds and Latest update only; never tables); uxpro: no (everywhere else absolute, including lists); impeccable: no (feeds and Latest update); threejs: no (activity feeds and Latest update; notification feeds not named).
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** One formatter: "15 Nov, 09:12", with the year only outside the current year; never seconds; ranges "15–17 Nov"; the time zone shown only when it differs from the viewer's; a weekday only on session and schedule times ("Sat 15 Nov, 19:00"); relative time (under 24 h, absolute time in `title` and `aria-label`) only in activity and notification feeds and the "Latest update" line; absolute everywhere else, including list "Updated …" meta, records, receipts, schedules and money. Contributors: unslop, taste, uxpro, impeccable, threejs.
- **Priority:** P2, P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/fixed-order-d-completed-top.png`, `unslop/screenshots/fixed-order-d-payment-top.png`; impeccable cites page text on 5304 (no screenshot named).

#### R-007 · Workspace loading shell: layout shift and signed-out header
- **Where:** customer and booster workspace pages (`/account`, `/orders`, `/orders/:id`, `/account/wallet`, `/support`, `/booster/*`) at 1440 and 1024; 768 under scenario `slow`. Phone CLS 0.
- **Raised by:** UNSLOP-032 (P1), TASTE-038 (P2).
- **Problem:** The loading shell is a different layout from the loaded page: CLS 0.23–0.95 at desktop (unslop), the footer and content jump, the h1 moves (x ≈ 54 → 12 px at 768), the tab bar is missing, and the header shows "Sign in" to a signed-in customer.
- **Decisions proposed:** both: fix.
- **Spec summary:** render the workspace frame (side nav or tabs, h1, a 32 px neutral account placeholder) from first paint; skeleton rows at final heights only in the content; never "Sign in" while the session request is pending. Unslop: target CLS < 0.05. Taste: no shimmer, or a 1.2 s opacity pulse that rests under reduced motion.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/capture-log.txt` (CLS per page), `unslop/screenshots/flow-d-orders-slow.png`; `design-taste-frontend/screenshots/orders-slow-loading-signed-out-header-768.jpg`, `wallet-slow-loading-768.jpg`, `orders-empty-768.jpg`.

#### R-008 · Header wallet chip adds cash and credit on small screens
- **Where:** storefront and booster header, 390 and 768, signed in (Maya).
- **Raised by:** UNSLOP-043 (P1), TASTE-013 (P1), UXPRO-073 (P2).
- **Problem:** The visible chip shows "USD 75.61" (cash 65.61 + non-withdrawable credit 10.00) with no label; the accessible name is correct and split.
- **Decisions proposed:** all three: fix (uxpro keeps the desktop chip as is).
- **Spec summary:** show cash only ("USD 65.61"), with a credit indicator (unslop and uxpro a dot; taste alternatively a "+10.00 credit" line in 11 px), and the split in the popover and the wallet page.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P1, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/account-m.png`, `unslop/screenshots/sheets/phone-workspaces.png`; `design-taste-frontend/screenshots/climb-14-phone-first-screen-390.jpg`, `home-hero-390.jpg`, `customer-account-768.jpg`.

#### R-009 · Programmatic heading focus ring; staff authenticator step hierarchy
- **Where:** workspace pages after navigation (`/account`, `/booster`), staff authenticator step on `/admin/login` and `/booster/login`; 1440.
- **Raised by:** TASTE-009 (P2), UXPRO-042 (P1), IMPECCABLE-017 (P2), UNSLOP-029 (P1).
- **Problem:** Script focus on h1 draws a box ring that looks like an input; on the authenticator step focus lands on the heading, "Sign out" is the first and (per unslop) the jade primary control above "Verify", and the Google-unavailable notice remains.
- **Decisions proposed:** all four: fix.
- **Spec summary:** hide the ring for script focus (taste: `h1[tabindex="-1"]:focus:not(:focus-visible)`); on the authenticator step move focus to the code input (`autocomplete="one-time-code"`, `inputmode="numeric"`); "Verify" is the only primary; sign-out becomes a text link under the button ("Not you? Sign out" per uxpro and impeccable; "Use a different account" per unslop); hide the Google notice after the email step (impeccable).
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P1, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/customer-account-1440.jpg`, `booster-today-1440.jpg`; `impeccable/screenshots/booster-login-mfa-step-1440.jpg`; `unslop/screenshots/flow-d-admin-login-02-mfa.png`; `ui-ux-pro-max/screenshots/booster-login-1440-authenticator-step-heading-focus-pane.jpg`, `booster-today-1440-h1-focus-ring-pane.jpg` (saved by uxpro in round 1).

#### R-010 · Sign-in pages: art, card layout, consent order
- **Where:** `/login`, `/admin/login`, `/booster/login`; all states; ≥ 768 (all widths for consent order).
- **Raised by:** UNSLOP-028 (P2), TASTE-008 (P2), UXPRO-037 (P1), UXPRO-040 (P2), IMPECCABLE-003 (P2), IMPECCABLE-016 (P2).
- **Problem:** The same castle painting (with "PLAYORA" carved in) fills half of all three portals and loads dim then pops; card and art tops are misaligned; the terms checkbox sits below the submit button, so the error appears after pressing; duplicate "Visit storefront" links; the centred card jumps by half its height when an error line appears (impeccable: a click missed the moved button).
- **Decisions proposed:** all: redesign; remove the art from staff portals.
- **Spec summary:** one card (unslop 400 px, taste 400 px padding 32, uxpro 440 px, impeccable 400 px) on the ground colour: wordmark, h1, portal label for staff, email, **terms checkbox above the button** (uxpro: 24 px box, 44 px row), primary, then "Lost access to your email?" as a link. Customer art: unslop none; taste optionally a dimmed 30% A1 crop; impeccable optionally a 320 px three-emblem ladder vignette at ≥ 1024; uxpro does not add any. Card position: unslop, taste and uxpro centred; impeccable top-aligned (`margin-top: clamp(48px, 12vh, 120px)`) so errors grow downward.
- **Status (round 0):** conflict. Agreed on removing staff art and moving consent above the button. Conflict on customer sign-in art (none, dimmed key art, or emblem vignette) and on centred versus top-aligned placement.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** All three sign-in portals have no art (customer included). One card, about 400 px wide, on the ground colour, horizontally centred and top-aligned at `margin-top: clamp(48px, 12vh, 120px)` so an error line grows downward and never moves the button. Order: wordmark, h1, portal label for staff, email, terms checkbox above the primary button, primary, "Lost access to your email?" link. Contributors: unslop and uxpro (no art), impeccable (top alignment, IMPECCABLE-016), taste and threejs (AGREE in substance). Note: impeccable's answer also accepts a centred card if the error slot reserves its height, and accepts top alignment otherwise; the closed wording is top-aligned, which every answer accepts.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2, P2, P1, P2, P2, P2 → **P1**.
- **Needs backend:** no.
- **Assets:** taste A5 (reuse of A1); impeccable AS-08 (CSS from AS-01, optional); uxpro A4 (none requested).
- **Evidence:** `unslop/screenshots/login-d.png`, `flow-d-admin-login-01.png`, `sheets/flows-login-dialogs.png`; `design-taste-frontend/screenshots/customer-login-1440.jpg`, `booster-login-1440.jpg`, `booster-login-empty-error.png`, `booster-login-terms-error.png`; `ui-ux-pro-max/screenshots/misc-login-games-accounts-article-404-catalog-sheet.png`, `booster-login-1440-art.png`, `booster-login-1440-loading.jpg`; `impeccable/screenshots/store-login-1440.jpg`, `booster-login-1440.jpg`, `admin-login-loading-1440.jpg`, `booster-login-terms-error-1440.jpg`.

#### R-011 · Single-field sign-in error shown twice
- **Where:** `/login`, `/admin/login`, `/booster/login`, empty submit, 1440.
- **Raised by:** UNSLOP-042 (P2), UXPRO-041 (P2). TASTE-008 (in R-010) makes the same point.
- **Problem:** "Complete this field." appears inline and again in an error summary (below the button, pushing the consent checkbox down).
- **Decisions proposed:** both: fix.
- **Spec summary:** inline error only on single-field forms ("Enter your email address" / "Enter your work email"); uxpro: a summary only for forms with 3 or more fields, placed above the fields and focused on submit (taste in R-010: two or more fields).
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/flow-d-login-01-empty-submit.png`; `ui-ux-pro-max/screenshots/booster-login-1440-empty-submit-double-error-pane.jpg` (saved by uxpro in round 1).

#### R-012 · Authenticator setup dialog: inverted action hierarchy
- **Where:** `/account/security` (storefront, admin, booster), authenticator setup dialog, 1440.
- **Raised by:** UXPRO-079 (P2).
- **Problem:** "Enable authenticator" is an outlined secondary button while "Cancel setup" is jade text. The QR, setup key disclosure, expiry and code input are good and kept.
- **Decisions proposed:** uxpro: fix.
- **Spec summary:** "Enable authenticator" primary, full width, 48 px, disabled styling until six digits, Enter submits; "Cancel setup" a neutral text button beneath.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** "Enable authenticator" is the primary jade button, full width, 48 px, disabled styling until six digits are entered, Enter submits; "Cancel setup" is a neutral text button beneath it. The QR, setup-key disclosure, expiry and code input stay. Contributors: uxpro (UXPRO-079); AGREE from all four others.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/mfa-setup-dialog-1440-pane.jpg`.

#### R-013 · Manual Refresh buttons on most pages
- **Where:** `/orders`, `/account/wallet`, `/notifications`, `/sell`, admin directory/operations/finance/media/products/catalogs, booster sessions/queue/earnings.
- **Raised by:** UNSLOP-040 (P2). Related: TASTE-040 hides Refresh on empty lists (R-017); UXPRO-032 restyles "Refresh order" (R-077).
- **Problem:** A manual refresh control on nearly every page suggests unreliable data.
- **Decisions proposed:** unslop: fix.
- **Spec summary:** refresh on focus/visibility and after actions; keep one quiet 16 px icon button with a "Refresh" tooltip only on staff queues (admin orders, support, finance).
- **Status (round 0):** single-source.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Refresh on focus, visibility and after actions; one quiet 16 px icon button with a "Refresh" tooltip only on staff queues (admin orders, support, finance). All five AGREE to unslop's spec.
- **Open for round 2:** Add uxpro's muted "Updated 2 min ago" line where data can be stale?
  - uxpro: AGREE plus that addition.
  - unslop, taste, impeccable, threejs: AGREE to unslop's spec without the addition (not yet answered).
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Refresh on focus, visibility and after actions; one quiet 16 px refresh icon only on staff queues; customer pages carry no refresh control and no staleness line (all five).
- **Open for round 3:**
  - On staff queues, add a muted 13 px "Updated 2 min ago" beside the refresh icon? unslop: yes; taste: yes; uxpro: no (withdrew its own addition); impeccable: yes (`--text-3`); threejs: no.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Data refreshes on focus, visibility and after actions. Customer pages carry no refresh control and no staleness line. Staff queues (admin orders, support, finance) keep one quiet 16 px refresh icon with a "Refresh" tooltip and a muted 13 px `--text-3` "Updated 2 min ago" beside it. Contributors: unslop (UNSLOP-040), uxpro (the timestamp), taste, impeccable, threejs.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/orders-d.png`, `wallet-d.png`, `a-customers-d.png`, `b-today-m.png`.

#### R-014 · Workspace and admin h1 at display size
- **Where:** `/admin/*`, `/orders`, `/booster/*`, 1440.
- **Raised by:** TASTE-020 (P2).
- **Problem:** A 64 px display h1 costs about 120 px on data screens.
- **Decisions proposed:** taste: fix.
- **Spec summary:** workspace h1 32 px, weight 600, line-height 1.15; a 64 px page-header row with the h1 left, primary action right and a 1 px bottom line. (Taste's §1 said 40 px; taste confirmed in round 1 that this was an error and corrected its `findings.md` to 32 px.)
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Workspace and admin h1 at 32 px, weight 600, line-height 1.15, in a 64 px page-header row with the h1 left, the primary action right and a 1 px bottom line. Contributors: taste (TASTE-020; its §1 "40 px" was an error, now corrected by taste); AGREE from all four others.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/admin-orders-1440.jpg`, `admin-finance-1440.jpg`.

#### R-015 · Duplicate page and section titles
- **Where:** `/booster/wallet` ("Your earnings wallet" twice), `/account/wallet` ("Wallet" / "Your wallet"), `/admin` ("Overview", tab and h2 "Operations overview"); 1440.
- **Raised by:** TASTE-012 (P2). IMPECCABLE-033 (in R-083) also drops the admin h2.
- **Problem:** Panel h2 repeats the page title.
- **Decisions proposed:** taste: fix.
- **Spec summary:** drop the repeating panel h2; tabs without an extra h2.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Drop any panel h2 that repeats the page title; tabs carry no extra h2 (covers `/booster/wallet`, `/account/wallet`, `/admin`). Contributors: taste (TASTE-012), impeccable (the admin h2 in IMPECCABLE-033); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/booster-wallet-1440.jpg`, `customer-wallet-1440.jpg`, `admin-overview-1440.jpg`.

#### R-016 · Activity rows and the list-row pattern
- **Where:** `/notifications`, `/booster/notifications`, `/admin/notifications` (unslop, 1440); customer `/sell`, `/notifications`, `/support`, `/orders` (taste, 768).
- **Raised by:** UNSLOP-035 (P2), TASTE-041 (P2).
- **Problem:** Activity titles are underlined jade links with "· Unread" appended plus a "Mark read" button per row; three different row patterns in one workspace.
- **Decisions proposed:** both: fix.
- **Spec summary:** one pattern: the whole row is the link, no underline, separators inside one panel, hover `--surface-2`; unread as a 6–8 px jade dot; time right-aligned; one "Mark all read" at the top (unslop: per-row mark-read as a hover icon button with tooltip; taste: reading a row marks it read). Unslop rows 56 px.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/notifications-d.png`; `design-taste-frontend/screenshots/selling-list-768.jpg`, `notifications-768.jpg`, `messages-768.jpg`.

#### R-017 · Empty and error states of workspace lists
- **Where:** `/orders` 768 (`empty`, `error`); customer `/account`, `/account/wallet` 390 (`error`).
- **Raised by:** TASTE-040 (P2), UXPRO-074 (P2).
- **Problem:** Empty lists keep search, Filters and Refresh with the message in a box; errors keep the controls and show a single red line; the overview error prints "send support this code: unavailable"; "Top up" stays the jade primary while the balance failed. Uxpro keeps the rose inline error plus "Try again" pattern.
- **Decisions proposed:** both: fix.
- **Spec summary:** taste: hide search and filters until there is a record; a centred 360 px block with a 40 px icon, "No orders yet", one line and "Browse Mobile Legends"; error block with a rose icon and secondary "Try again". Uxpro: show a copyable reference only when it is a real request ID; demote "Top up" while the wallet errors and keep "Try again" as the single primary.
- **Status (round 0):** agreed (complementary aspects).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/orders-empty-768.jpg`, `orders-error-768.jpg`; `ui-ux-pro-max/screenshots/states-error-390-empty-admin-1440-sheet.png`.

#### R-018 · Scene engine after the redesign, and the Animated scenes control
- **Where:** storefront scene code (`app/scenes/*`), the footer "Animated scenes" control, the home transfer budget.
- **Raised by:** THREEJS-029 (P2), THREEJS-028 (P2), UNSLOP-044 (P2), UXPRO-072 (P1).
- **Problem:** threejs: the story, portal, item and moment scenes, the depth pipeline, story effects and posters exist only for features being removed; the "Pause scene" control is unreachable (no scene declares ambient); scenes correctly defer mounting in background tabs, which makes posters swap. Unslop: once the scenes go, the footer control has nothing to control. Uxpro: removing the story and Climb scenes removes `three.*` (122 KB gz JS) and the diorama layers (1.86 MB home transfer at 1440 versus 0.57 MB on the phone).
- **Decisions proposed:** threejs: remove scene-story, scene-portal, scene-item, scene-moment, dioramas, effects, painted route, depth layers and story posters; **keep** the renderer host, Stage lazy mount, the Auto/On/Off preference control, budgets and the admin/booster boundary check; keep the deferred mount. Unslop: remove the footer control once 001/014/025/026 land; if the optional hero effect ships, a single "Reduce motion" toggle in Preferences. Uxpro: remove `three.*` from the storefront; optional emblem tokens load only on the configurator on Full.
- **Spec summary:** see decisions.
- **Status (round 0):** conflict. Whether three.js and the scene host survive at all (threejs keeps them for the 3D ladder; unslop removes all 3D; uxpro keeps only optional configurator tokens) and whether the Auto/On/Off control stays in the footer (threejs keep; unslop remove or move to Preferences).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Remove scene-story, scene-portal, scene-item, scene-moment, the dioramas, depth pipeline, effects, painted route and all posters (all five). three.js, the renderer host and the Stage lazy mount survive only if the optional medallions are approved (all five); otherwise three.js leaves the storefront. The footer "Animated scenes" control is removed; the OS reduced-motion setting is always honoured (all five). The admin/booster boundary check stays.
- **Open for round 2:** Is there a motion switch in Preferences when no 3D ships, where may three.js load, and are threejs's budgets and HDR rule adopted?
  - Preferences switch: only if the enhancement ships (unslop); "Reduce motion" in Preferences regardless (taste, uxpro, threejs); "Motion: Auto / Reduced" (impeccable).
  - Load scope: configurator only (uxpro); home hero, configurator and package (threejs); follows Q1/Q3 scope (others).
  - threejs adds: ≤ 130 KB gz JS, ≤ 450 KB medallion assets; `RoomEnvironment` first, the ≈ 40 KB HDR (impeccable AS-02) only if review finds flat rims. Not yet answered by others.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Remove the story, portal, item and moment scenes and all posters; three.js survives only if the optional medallions are approved and loads only where an endpoint medallion renders (home hero, configurator, package), on Full, lazily; ≤ 130 KB gz JS; `RoomEnvironment` first and the ≈ 40 KB HDR only if review finds flat rims; footer control removed; a motion setting in Preferences regardless of 3D, defaulting to the OS setting and also governing the ladder and order fills and CSS transitions (all five; labels differ: "Motion: Auto / Reduced" unslop, "Reduce motion" taste, uxpro, threejs, "Reduce motion (Auto / On)" impeccable, to settle in copy review).
- **Open for round 3:**
  - Medallion asset budget? unslop: ≤ 450 KB; taste: ≤ 450 KB; uxpro: ≤ 450 KB; impeccable: ≤ 450 KB; threejs: ≤ 60 KB per medallion, ≤ 130 KB before first render (the two endpoints), ≤ 600 KB if all ten are visited.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** Remove the story, portal, item and moment scenes and every poster. three.js survives only if the optional endpoint medallions are approved, and then loads only where one renders (home hero, configurator, package), on the Full tier, lazily (on home after `load` plus idle). ≤ 130 KB gz of three.js code; ≤ 130 KB of medallion assets before first render (the two endpoints), the rest on demand; `RoomEnvironment` lighting first and the ≈ 40 KB HDR map only if review finds flat rims. The footer "Animated scenes" control is removed; a motion setting in Preferences exists regardless of 3D, defaults to the device setting and also governs the ladder and order fills and CSS transitions (its label goes to the copy review).
- **Owner decision:** **D10** Download budget for the optional 3D emblems (`owner-decisions.md` § D10).
- **Priority:** P2, P2, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none (threejs A-06: no posters needed).
- **Evidence:** `routes.md` §4.1 and §14.3; `env/build.log`; `unslop/screenshots/home-1440-14-y6300.png`; uxpro §2 point 5 transfer figures.
- **Correction (round 1, uxpro):** the 1.86 MB figure is the whole home page at 1440 DPR 2, not the diorama layers; the layers are about 0.94 MB on disk and `three.*` is about 122 KB gz of JS (`three.module` 75 KB + `three.core` 47 KB).

#### R-019 · No 3D in the staff apps
- **Where:** admin and booster apps.
- **Raised by:** THREEJS-031 (keep).
- **Problem:** none: zero canvas and no scene chunks on `/admin/login`, `/admin`, `/booster` (checked live), and the build reports no scene code. The admin sign-in painting is treated in R-010.
- **Decisions proposed:** threejs: keep no-3D; the ladder's 2D fallback may be reused read-only in admin order views without importing three.js.
- **Spec summary:** staff screens get no canvas and no decorative motion.
- **Status (round 0):** single-source (keep).
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** The admin and booster apps stay free of 3D: no canvas, no decorative motion. A read-only 2D ladder may be reused in admin order views without importing three.js. Contributors: threejs (THREEJS-031); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** keep → **keep**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `env/build.log`; `threejs/screenshots/admin-login-1440-gate-art.jpg`.

### 5.2 Storefront: home `/`

#### R-020 · Home: remove the scroll story and define the replacement page
- **Where:** `/`, story section and page order; Full at ≥ 1024, Light at 768/390, Static.
- **Raised by:** UNSLOP-001 (P1), TASTE-002 (P1), UXPRO-002 (P1), IMPECCABLE-001 (P1), THREEJS-001 (P1), THREEJS-030 (P1).
- **Problem:** See §1: a 3,848 px six-chapter story that repeats the hero links over unrelated paintings, with a zoom-and-crossfade "3D", desynced text, ghosted rest states and extra bytes.
- **Decisions proposed:** all five: replace (remove the WebGL story).
- **Spec summary:** unslop: composed hero with full-bleed scene and a 720×200 live Climb preview panel overlapping the bottom by 96 px; then packages (3-column price cards), shop (4 items), accounts (3 listings), How buying works, sell, reviews, FAQ, coming games; one entrance animation. Taste: a pinned 300 svh three-chapter DOM product story (Pick / Track / Done) in an `app-frame`, switches at 33% and 66%, 320 ms fade-and-rise; price from the `epic_to_legend` catalog package, hidden if the read fails; "Track" marked "Example order" with no amounts; How buying works folded into chapter 3; "Skip the story" removed. Uxpro: four natural-height sections: hero with the ladder picker and live estimate; four-step track; reviews, figures and offers; payment and safety cards. Impeccable: one-screen hero with the Rank Ladder (7/12, rising arc, 3D on Full), four service doors, How buying works, offers, reviews, FAQ; copy "Climb to the rank you want." for owner approval. Threejs: hero (`min-block-size: min(100svh, 860px)`) with the ladder preset Epic V → Legend V and "Build this climb" using the existing `climbPreview` hand-off; then service rows with product images, How buying works, offers, sell, reviews, FAQ.
- **Status (round 0):** conflict. See §1.2: pinned scroll-switched DOM story (taste) versus no scroll-linked content (others); a picture-led hero (unslop, taste) versus a ladder-led hero (uxpro, impeccable, threejs); no 3D (unslop, taste, uxpro) versus 3D medallions (impeccable, threejs).
- **Correction (round 1, taste):** this line listed taste as "no 3D" while §1.2 listed "WebGL only in the hero"; taste's round-1 position supersedes both: optional endpoint medallions only.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** No scroll-linked or pinned section; natural section heights; ladder-led hero; price only from the real estimate, hidden otherwise (all five, see Q1).
- **Open for round 2:** What follows the hero, in which order, and what does "How buying works" show?
  - unslop: packages (price cards), shop items, accounts, How buying works (4-step track), sell, reviews, FAQ, coming games.
  - taste: service doors, a natural-height three-step "How buying works" (Pick, Track, Done with static real-UI fragments), featured offers, sell, reviews, FAQ.
  - uxpro: How it works (four steps), real offers and reviews, payment and safety, FAQ.
  - impeccable: four service doors (or text rows if assets are declined), How buying works, featured offers, reviews, FAQ.
  - threejs: service rows with product images where approved (text rows otherwise), How buying works, featured offers, sell, reviews, FAQ.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Natural heights, nothing pinned; after the hero: service rows, How buying works (four steps), featured offers, sell, reviews, FAQ, in some order (all five).
- **Open for round 3:**
  - Order of featured offers and How buying works? unslop: featured offers before How buying works; taste: How buying works, then featured offers; uxpro: How buying works, then featured offers; impeccable: How buying works, then featured offers; threejs: How buying works, then featured offers.
  - A closing "More games coming" line? unslop: yes; taste: not listed; uxpro: not listed; impeccable: yes; threejs: not listed.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Home page, natural section heights, nothing pinned or scroll-linked: ladder-led hero (R-032) → service rows (R-034) → How buying works, four steps → featured offers → sell your account → reviews → FAQ → one closing "More games coming: …" line from catalog data, shown only when the catalog lists coming games. Price on the hero ladder only from the real estimate. Contributors: all five (order from threejs, taste and uxpro; the closing line from unslop and impeccable, with the data condition from taste and threejs).
- **Priority:** all P1 → **P1**.
- **Needs backend:** impeccable: maybe; a signed-out home estimate needs the existing estimate endpoint to accept anonymous requests, otherwise show no price (never hard-code). Unslop, uxpro and threejs: no (existing endpoints; threejs shows no price). Taste: no (catalog API).
- **Assets:** unslop A-01, A-02 (optional A-03); uxpro A1, A2 (optional); impeccable AS-01, AS-03, AS-04, AS-05; threejs A-01, A-05; taste none for the story itself (A1/A2 for the hero).
- **Evidence:** `unslop/screenshots/sheets/home-1440-a.png`, `home-1440-b.png`, `story-1440-slow-scroll-frames-1.png`, `-2.png`, `home-1024-scroll.png`, `home-390-scroll.png`, `home-1440-static-posters.png`; `design-taste-frontend/screenshots/story-01…07`, `story-06b`, `story-1024-*`, `home-story-390-*`; `ui-ux-pro-max/screenshots/home-1440-full-headed-story-*.jpg`, `home-1440-full-headed-story-sheet.png`, `home-1440-full-headed-frame-stats.json`, `home-390-light-headed-story-sheet.png`; `impeccable/screenshots/home-hero-1440-poster-pane-hidden.jpg`, `home-hero-1024.jpg`, `home-story-ch1-1440-pane-hidden.jpg`, `home-390-story-intro.jpg`, `home-390-story-chapters.jpg`, `story-art/*`; `threejs/screenshots/static-home-1440-01-story-boosting.jpg` … `static-home-1440-06-story-buying.jpg`.

#### R-021 · Scroll-driven video for the story (owner question 2)
- **Where:** `/` story; all viewports.
- **Raised by:** THREEJS-010 (P1). The other four answer the same question in their §3/§4 sections without a finding ID (unslop §4, taste §3, uxpro §3, impeccable §3).
- **Problem:** Whether a scroll-scrubbed video, image sequence or video with overlays should replace the story.
- **Decisions proposed:** all five: do not adopt. Fallbacks differ (see spec).
- **Spec summary:** see §2.1. Optional clip: unslop 4 s one-shot (A-03); taste ≤ 6 s one-shot (A2); uxpro 6 s seamless loop with pause (A2); impeccable 5–6 s one-shot ending on the ladder (AS-09); threejs 3.5 s one-shot ending on the ladder (A-07).
- **Status (round 0):** conflict. Agreed on not adopting a scroll-driven story; conflict on whether bytes are still a blocker (impeccable no; others yes), on loop versus one-shot, and on whether an override spec is offered. See §2.2.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** No scroll-driven story in any medium; content (no visitor data, uneven mobile scrubbing) is the decisive reason and size is secondary; any optional clip is a one-shot, not a loop, ending on the live ladder layout; one override spec is kept, labelled not recommended (all five, see Q2).
- **Open for round 2:** Clip length and devices, and the override spec's length and resolution (see Q2).
  - See Q2 for the positions.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Same as Q2.
- **Open for round 3:**
  - Same questions as Q2 (clip Skip button and gating; override byte caps). unslop: as Q2; taste: as Q2; uxpro: as Q2; impeccable: as Q2; threejs: as Q2.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** No scroll-driven story in any medium. Optional one-shot clip of at most 4 s, once per session, desktop ≥ 1024 on the Full tier with a fine pointer only, ending on the live ladder layout; never under reduced motion, Save-Data, Light or Static; no pause control (under 5 s). One override spec, labelled not recommended: 12 s, 1920×1080 plus a 720×1280 phone cut, AV1 + H.264, keyframe every 6 frames, poster first, no visitor data, caps AV1 ≤ 6 MB and H.264 ≤ 9 MB desktop, ≤ 3 MB phone.
- **Owner decision:** **D11** A Skip button on the optional intro clip (`owner-decisions.md` § D11); **D12** Video quality settings if a scroll video is ever made (`owner-decisions.md` § D12).
- **Priority:** P1 → **P1**.
- **Needs backend:** no.
- **Assets:** unslop A-03, A-03b; taste A2, A7; uxpro A2, A8; impeccable AS-09; threejs A-07.
- **Evidence:** `threejs/screenshots/video-test/` (`enc.swift`, `vpsnr.swift`, `frame200-source-crop.jpg`, `frame200-h264-allintra-20Mbps-crop.jpg`, `frame200-h264-gop10-3Mbps-crop.jpg`); `unslop/screenshots/video-test/encode-results.txt`, `video-test/quality-crops-h264-hevc.png`; `design-taste-frontend/measurements/scroll-video-results.json`, `measurements/vidbench.js`; `ui-ux-pro-max/measurements/measure.mjs`, `seq.mjs`, `matrix.json`, `result-*.json`; `impeccable/screenshots/crop-hevc-1920x1080-k8-q0.3.png`, `crop-hevc-1920x1080-k8-q0.45.png`.

#### R-022 · Story text and picture out of step
- **Where:** `/`, Full tier, 1440 and 1024.
- **Raised by:** UNSLOP-002 (P1). Also described without an ID by taste §2, uxpro §2 point 3 ("News" heading beside the Accounts picture at y = 2700), impeccable §2 point 3 (code: text switches at 60%, flight 85%→45%, arrival at t ≥ 0.9) and threejs §1.
- **Problem:** The camera path does not match where each chapter's text sits; the active nav label also disagrees with the picture.
- **Decisions proposed:** unslop: remove (with R-020). If kept, tie picture changes to the chapter whose heading crosses 40% of the viewport.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source (by finding ID; the observation is shared in narrative).
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Removed with the story (R-020); no fallback spec needed. Contributors: unslop (UNSLOP-002); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/home-1440-03-y1350.png`, `sheets/story-1440-slow-scroll-frames-1.png` (frames 009–010), `sheets/home-1024-scroll.png` (frame 02); `ui-ux-pro-max/screenshots/home-1440-full-headed-story-news-text-accounts-picture.jpg`.

#### R-023 · Story rests in a double exposure between chapters
- **Where:** `/`, Full tier, 1440 and 1024 (impeccable: Full only; minimal mode hard-cuts).
- **Raised by:** UNSLOP-003 (P1), TASTE-003 (P2), IMPECCABLE-041 (P1). Uxpro §2 point 3 saw the same after a momentum flick (no ID).
- **Problem:** The dissolve is a direct function of scroll, so stopping between chapters holds a 50/50 blend of two paintings; the nav still names the previous chapter.
- **Decisions proposed:** all three: remove with R-020.
- **Spec summary:** if any scroll story survives: snap to a chapter at rest (unslop); hold each picture then a 180 ms dip to `--ground` (taste); complete flights on a 300–450 ms timer once a threshold is crossed (impeccable).
- **Status (round 0):** agreed (remove; fallback specs differ only if the story were kept).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/home-1440-06-y2700.png`, `sheets/home-1024-scroll.png` (frame 03); `design-taste-frontend/screenshots/story-01-arrival-to-boost-double-exposure-1440.jpg`; `impeccable/screenshots/live-story-arrival-to-boost-midflight-1440.jpg`, `live-story-doubleexposure-zoom-1440.jpg`, `live-story-boost-to-shop-midflight-1440.jpg`; `ui-ux-pro-max/screenshots/home-1440-headless-gpu-momentum-rest-double-exposure.jpg`.

#### R-024 · Story frame drops and long tasks
- **Where:** `/`, Full tier, 1440.
- **Raised by:** UNSLOP-004 (P2), TASTE-048 (P2), THREEJS-032 (P2), IMPECCABLE-043 (P2, plausible). Uxpro §2 point 5 (no ID) found warm runs smooth and cold first runs stalling 158–491 ms.
- **Problem:** Texture uploads land on the scroll path. Unslop: fast scroll 14 of 252 frames over 33 ms, max 117 ms; End key 267 ms. Taste: fast wheel p95 49.9 ms, four long tasks of 62–73 ms; slow scroll clean. Threejs: against a no-WebGL control, 6–8 frames over 20 ms per slow pass at chapter crossings and 22% of fast-scroll frames missing 8.3 ms; scene CPU < 1 ms p95 with 7–25 ms spikes. Impeccable: one ≈ 1.0 s frame on home only, cause unproven; its own scripted frame times matched the control, so it reports no other frame-rate defect.
- **Decisions proposed:** all four: remove with R-020. If kept, decode and upload neighbouring chapters before the reader reaches them, never during scroll.
- **Spec summary:** see decisions.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** all P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** unslop rAF measurements in findings; `design-taste-frontend/motion/results/story.json`, `motion/video/story-run-1440-headless-gpu.webm`; threejs table in findings §1 "Motion pass"; `ui-ux-pro-max/screenshots/gpu-story-*.json`, `home-1440-full-headed-frame-stats.json`, `home-1024-full-headed-frame-stats.json`.

#### R-025 · WebGL stages magnify paintings until soft
- **Where:** `/` story (Boosting → Shop flight) and the configurator stage; Full, 1440.
- **Raised by:** TASTE-049 (P2), TASTE-031 (P2). Uxpro UXPRO-012 (R-048) also reports a soft one-step close-up.
- **Problem:** In flight and on tight configurator framings the camera magnifies the source picture (≈ 2.2× estimated) until steps show block artefacts.
- **Decisions proposed:** taste: remove with R-020 and R-041; if a painted stage stays, cap magnification at 1.25 device pixels per source pixel.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Removed with the story and the stage (R-020, R-041). If any painted stage survived, cap magnification at 1.25 device pixels per source pixel. Contributors: taste (TASTE-031, TASTE-049); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/motion/story-flight-boost-shop-2.png`, `motion/results/story.json`; `design-taste-frontend/screenshots/climb-04-current-only-zoomed-1440.jpg`.

#### R-026 · Story nav jump: blank stage, clipped heading, wallet chip reload
- **Where:** `/`, Full, 1440; story progress nav.
- **Raised by:** IMPECCABLE-042 (P1). (Taste's restored-scroll wrong picture, TASTE-004, is withdrawn; see Appendix W.)
- **Problem:** Clicking "6 Buying" shows an empty stage for about 1 s; the target heading lands under the sticky nav (missing `scroll-margin-top`); the wallet chip re-renders "Loading balance…" on the hash change.
- **Decisions proposed:** impeccable: moot if the story is removed; the anchor and wallet behaviour are separate faults.
- **Spec summary:** no refetch or re-render of the wallet on same-page anchors; `scroll-margin-top` for anchored headings.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** The story stage defect is moot with R-020. Two independent faults are fixed regardless: `scroll-margin-top` on every anchored heading under sticky chrome, and no wallet refetch or re-render on same-page hash changes. Contributors: impeccable (IMPECCABLE-042); AGREE from all, each naming the two independent fixes.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `impeccable/screenshots/live-story-jump-to-buying-blank-stage-1440.jpg`, `live-story-jump-to-buying-after-1s-1440.jpg`.

#### R-027 · Story Climb chapter: tiny, overlapping and duplicated emblems
- **Where:** `/`, Climb chapter; Full 1440, Static 1440, Light/phone 390.
- **Raised by:** TASTE-005 (P1), TASTE-006 (P2), THREEJS-003 (P1). Impeccable §7.1 (no ID): emblems 12–16 px on a full painting, the subject under 1% of the stage.
- **Problem:** Epic → Legend draws two ≈ 20 px emblems that overlap (≈ 17 px on phone); the square picture is letterboxed with an inner frame; on Static the frame is empty for seconds, then the baked poster emblems and the 2D pair show two climbs at once.
- **Decisions proposed:** all: replace with the Rank Ladder (R-041); taste keeps the current/target selects and the "Build this climb" hand-off.
- **Spec summary:** taste (if anything survives): poster frames get a surface fill while loading; emblem chips reserve 96 px; never show baked emblems beside live ones.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** threejs A-01.
- **Evidence:** `design-taste-frontend/screenshots/story-06b-climb-emblems-tiny-overlapping-1440.png`, `story-06-climb-no-emblems-inset-1440.jpg`, `static-climb-empty-frame-labels-only-1440.jpg`, `static-climb-loaded-duplicate-emblems-1440.jpg`; `threejs/screenshots/static-home-1440-05-story-climb-duplicate-emblems.jpg`, `home-390-02-climb-poster.jpg`, `home-390-02b-climb-emblems-17px-zoom.png`; `impeccable/screenshots/live-story-climb-epic-immortal-1440.jpg`, `live-story-climb-glory-immortal-1440.jpg`.

#### R-028 · Light-tier story is a list of posters
- **Where:** `/`, Light tier, 390 (and 768).
- **Raised by:** UXPRO-038 (unranked; "removed by UXPRO-002"). Impeccable §2 point 5 and §7.2 (no ID) report the same at 768 and 390.
- **Problem:** Each picture sits exactly between two chapters, so it is unclear which text it belongs to.
- **Decisions proposed:** uxpro: removed by R-020.
- **Spec summary:** none.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Removed by R-020. Contributors: uxpro (UXPRO-038); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** unranked → **unranked**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/home-390-light-headed-story-sheet.png`; `impeccable/screenshots/hgpu-light-768-story-*.png`.

#### R-029 · Static poster state keeps the dead space
- **Where:** story, configurator, package with scenes Off or reduced motion; all viewports.
- **Raised by:** UXPRO-007 (P2).
- **Problem:** The story keeps its 60svh chapters around a sticky poster; the configurator poster is 440 px of two faint shields.
- **Decisions proposed:** uxpro: removed by R-020 and R-041; the 2D ladder is the reduced state, with no separate poster.
- **Spec summary:** none beyond R-041.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** The 2D ladder is the reduced state; there is no separate poster state. Contributors: uxpro (UXPRO-007); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/home-1440-static-headless-fullpage.jpg`, `configurator-1440-static-poster.jpg`.

#### R-030 · Lazy images draw empty or broken frames
- **Where:** `/` sell aperture and phone chapter posters (uxpro, Static headless); story and other lazy images (impeccable, DOM-verified); all viewports.
- **Raised by:** UXPRO-006 (P2), IMPECCABLE-038 (P2).
- **Problem:** The custom `data-srcset` loader leaves `<img>` without `src` (`chapter-buying`, `story-climb`, `story-buying`), so frames render empty or with a broken-image glyph until script runs. Uxpro notes headless capture may not trigger lazy loading.
- **Decisions proposed:** both: fix.
- **Spec summary:** native `loading="lazy"` with `srcset`, a reserved `aspect-ratio`, a surface placeholder (uxpro: the art's dominant colour), `decoding="async"`; never a broken-image icon; on error hide the aperture.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/home-1440-static-headless-fullpage.jpg`, `public-390-static-headless-sheet.png`; impeccable DOM check (no file).

#### R-031 · Poster bitmaps carry a baked frame
- **Where:** storefront posters (story Climb poster at 768 seen).
- **Raised by:** IMPECCABLE-039 (P2).
- **Problem:** Posters include a baked rounded frame that `object-fit: cover` crops into partial borders inside the CSS frame.
- **Decisions proposed:** impeccable: fix; moot if R-020 removes the posters.
- **Spec summary:** frameless posters; the frame is CSS only.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Posters are removed (R-018, R-020); any image that survives is frameless, with the frame drawn in CSS only. Contributors: impeccable (IMPECCABLE-039); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** re-export of existing posters, or none if removed.
- **Evidence:** `impeccable/screenshots/poster-story-climb-768-baked-frame.jpg`.

#### R-032 · Home hero composition (desktop, tablet, phone)
- **Where:** `/` hero; 1440, 1024, 768, 390.
- **Raised by:** UNSLOP-018 (P1), UNSLOP-021 (P2), TASTE-007 (P1), THREEJS-004 (P1), UXPRO-076 (P2).
- **Problem:** An 88 px four-line h1 beside a 3:4 portrait art card (a landscape painting cropped, wings clipped) with a jade rim; a 2×2 service grid plus a separate "Sell your account" button: two competing visuals, five actions, no primary. The figure line is empty in this data. At 768 the h1 wraps to six lines; at 390 the picture takes the first screen, the h1 starts at y ≈ 480, and "Choose a service" points at the tiles right below it and repeats.
- **Decisions proposed:** unslop: redesign; remove the phone button. Taste: redesign. Threejs: replace (hero becomes the Rank Ladder plus headline and service list). Uxpro: fix the 768 layout.
- **Spec summary:** unslop: full-bleed A-01 behind the hero, text left at ≈ 42%, h1 "Rank boosts, diamonds and accounts for Mobile Legends" 64/68 weight 500, one `--text-2` line, primary "Build your climb" plus a "Browse packages" link, services as a quiet text row; phone: 4:5 crop above the text. Taste: full-bleed A1 with a left scrim, h1 unchanged, one real-data fact line ("From USD {lowest active package price}" in champagne, hidden if absent), services as a 2×2 grid of 64 px rows, primary "Choose a service" and secondary "Sell your account" side by side; phone art a 40 svh band. Threejs: see R-020 (ladder right, services left). Uxpro: at 768–1023 stack the picture (16:9) above the text or no picture, h1 40 px full width, three lines maximum.
- **Status (round 0):** conflict. A full-bleed picture behind the hero (unslop, taste; different pictures) versus a ladder as the hero object (threejs; also impeccable and uxpro in R-020). Also different primary actions ("Build your climb" versus "Choose a service").
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Ladder-led hero with no picture first; h1 visible at first paint; secondary text link "Browse packages"; at 768 the ladder stacks under the h1 (40 px, at most three lines); at 390 the h1 comes first, then the compact ladder; no picture before the h1 (all five).
- **Open for round 2:** Primary label, services presentation, the fact line and any optional backdrop.
  - Primary "Build this climb": unslop, taste, uxpro, impeccable. "Build your climb": threejs.
  - Services: quiet text row (unslop, taste, impeccable); quiet 2×2 list (threejs).
  - Fact line "From USD {lowest active package price}" from catalog data: taste only.
  - Optional backdrop per R-001: unslop only.
  - h1 copy: unslop proposes "Rank boosts, diamonds and accounts for Mobile Legends"; impeccable earlier proposed "Climb to the rank you want." for the owner; threejs keeps the existing copy.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Ladder-led hero, primary "Build this climb", "Browse packages" text link, no backdrop, no picture first; h1 visible at first paint (all five).
- **Open for round 3:**
  - Are the four services in the hero as a quiet text row? unslop: no; the service rows sit directly below the hero; taste: yes; uxpro: yes; impeccable: yes; threejs: yes.
  - Fact line "From USD {lowest active package price}"? unslop: no; taste: yes, champagne tabular, from catalog data, hidden if absent; uxpro: no; impeccable: no; threejs: no.
  - h1 copy to put to the owner? unslop: two options: "Rank boosts, diamonds and accounts for Mobile Legends" and "Climb to the rank you want."; taste: "Rank boosts, diamonds and accounts for Mobile Legends"; uxpro: keep the current copy until the owner's copy review; impeccable: "Rank boosts, diamonds and accounts for Mobile Legends" (withdrew its slogan); threejs: the owner's call, existing copy as default.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** Ladder-led hero, no backdrop or picture; primary "Build this climb"; secondary text link "Browse packages"; the h1 visible at first paint with no entrance animation; at 768 the ladder stacks under a 40 px h1 of at most three lines; on phones the h1 comes first, then the compact From/To ladder.
- **Owner decision:** **D4** The four service links in the homepage hero (`owner-decisions.md` § D4); **D5** A "From USD …" starting-price line in the hero (`owner-decisions.md` § D5); **D6** Homepage headline wording (`owner-decisions.md` § D6).
- **Priority:** P1, P2, P1, P1, P2 → **P1**.
- **Needs backend:** no (taste uses existing discovery data).
- **Assets:** unslop A-01, A-02; taste A1 (A2 optional); threejs A-01; uxpro A6 (for the shop half of UXPRO-076).
- **Evidence:** `unslop/screenshots/home-1440-00-hero.png`, `home-1440-hero-crop-1x.png`, `sheets/home-390-scroll.png` (frames 00–01); `design-taste-frontend/screenshots/home-hero-1440.jpg`, `home-hero-390.jpg`; `threejs/screenshots/static-home-1440-00-hero.jpg`, `home-390-00-hero-light.jpg`; `ui-ux-pro-max/screenshots/sheet-768-static.png`; `impeccable/screenshots/hgpu-light-390-home-top.png`.
- **Note:** UXPRO-076 also covers the shop grid at 768 (two columns of 220 px tiles; spec: 3 columns at ≥ 768, 4 at ≥ 1200, 4:3 media, amount in Geist Mono 28 px). That half is cross-referenced in R-066.

#### R-033 · Hero h1 fades in after the picture
- **Where:** `/` hero, first load; all viewports.
- **Raised by:** UXPRO-001 (P2, downgraded on re-measurement).
- **Problem:** `.home-hero-text` animates from opacity 0 after a delay (`home-rise`); the h1 (the LCP element) is at about half opacity at first paint (fully invisible at 300 ms on one cold run) while the picture is fully shown.
- **Decisions proposed:** uxpro: fix; remove `home-rise` from the text, keep at most a 200 ms fade on the art.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source. Note: this conflicts with the hero text entrances specified in unslop §2 (fade + 12 px rise, 400 ms, 50 ms stagger) and taste §1 (headline 700 ms, 60 ms stagger); to be resolved in the rounds.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** No entrance animation on hero text: the h1 is at full opacity at first paint; the only authored hero motion is the ladder fill. Contributors: uxpro (UXPRO-001); unslop and taste withdrew their hero text entrances; impeccable and threejs AGREE. Note: uxpro answered OBJECT, directed at the unslop §2 and taste §1 entrances, which both withdrew in the same round; uxpro's stated position is identical to the closed one.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/home-1440-full-headed-load-300ms-no-headline.jpg`, `load-800ms.jpg`, `h1-fade-headed-vs-headless-gpu.png`, `momentum-and-first-paint-1440-headless-gpu.json`.

#### R-034 · Hero and hub hover-driven picture swap (portal)
- **Where:** `/` hero and `/games/mobile-legends` hub, ≥ 768 (measured at 1440 Full).
- **Raised by:** TASTE-047 (P1), UXPRO-003 (P1), IMPECCABLE-002 (P1), UNSLOP-016 (P2), THREEJS-027 (P2, provisional).
- **Problem:** Hovering a service row or card replaces the main picture with an unrelated painting within ≈ 100 ms (a cut), with 130–183 ms hitches on the hero and 67–83 ms on the hub (taste, headless GPU); the Shop preview crops the chest; the hub shows a second, different art set (violet anime-style card art) at the same time; the hero portal is a pointer-parallax view of the angel; hub cards were empty frames until lazy images arrived.
- **Decisions proposed:** all five: remove the hover-driven portal swap.
- **Spec summary:** taste: hero one full-bleed key art; rows get a 160 ms surface hover and a 4 px arrow nudge; hub cards **keep their own art** (photo zoom 1.03, 2 px lift). Uxpro: one static hero visual (A2) and 4-up service cards with consistent A3 art, whole-card links, border to jade 40% and art scale 1.03 on hover. Impeccable: hub hero without a picture unless licensed key art (AS-06, 16:9, 0.85 opacity, no motion); service doors with product-true 4:3 pictures and reserved placeholders. Unslop: remove the portal; hub = title block (64 px key-art thumbnail if licensed), then four service rows as large **text links with no thumbnails**, each with a real count or starting price. Threejs: hub hero = game title, one line, and a Rank Ladder entry ("Plan a climb"); service cards keep images.
- **Status (round 0):** conflict (spec). Agreed on removing the swap; conflict on the hub's service cards: unslop drops the thumbnails, taste keeps the current card art, uxpro, impeccable and threejs replace it with new product imagery.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Remove the hover swap (all). Never keep the current or violet card art (taste withdrew its keep). Whole-card links. Text rows with a real count or starting price are the fallback when no imagery exists.
- **Open for round 2:** Are commissioned product images the default for the four service cards, or are cards text-led?
  - unslop: text-led cards (title, one line, one real figure); a small product image only where a real product render exists.
  - taste: new product imagery: emblem pair (Boosting), item render (Shop), account screenshot frame (Accounts), typographic news card (News).
  - uxpro: new product imagery or the typographic fallback; hover border to jade 40%, art scale 1.03 over 200 ms.
  - impeccable: AS-03 to AS-05 product-true images; unslop's text rows if the owner declines them.
  - threejs: A-05 product images where approved; unslop's text rows until then.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Hover swap removed; no current or violet card art; whole-card links; text-led rows with a real count or "from" price are the fallback; the Boosting card can use the 2D emblem pair from the existing sprite.
- **Open for round 3:**
  - May the four cards use commissioned product images (uxpro A3, threejs A-05) if the owner approves them, or only real product material? unslop: real material only: emblem pair, a real item render, a real listing screenshot frame, a typographic News card; taste: product-true images where approved, text rows until then; uxpro: product-true images if approved, text rows otherwise; hover border jade 40%, art scale 1.03, 200 ms; impeccable: real material only; text-led default; Shop render only if AS-07 exists; News none; withdrew AS-03 to AS-05; threejs: product images by default (A-05 / AS-03…AS-05), text rows if declined.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** Hover swap removed; no current, violet or generated art; no scenes, characters or backdrops; whole-card links; a text-led row with one real figure (count or "from" price from catalog data, hidden if absent) whenever no picture exists; Boosting uses the 2D emblem pair from the existing sprite; Shop uses an item render where one exists; News a typographic card (unslop, taste, uxpro, threejs); hover: border jade 40%, art scale 1.03, 200 ms (taste, uxpro).
- **Owner decision:** **D7** Pictures on the four service cards (`owner-decisions.md` § D7).
- **Priority:** P1, P1, P1, P2, P2 → **P1**.
- **Needs backend:** no (unslop: counts and prices from catalog responses; show none if absent).
- **Assets:** uxpro A2, A3; impeccable AS-03…AS-06; threejs A-05.
- **Evidence:** `design-taste-frontend/motion/results/hero.json`, `motion/hero-hover-*.png`, `motion/hub.json`, `motion/hub-hover-*.png`; `ui-ux-pro-max/screenshots/hub-1440-headed-hover-shop.jpg`, `hub-package-item-order-1440-headed-sheet.png`; `impeccable/screenshots/home-hero-1440-live-shop-hover.jpg`, `live-hub-hover-boosting-1440.jpg`, `live-hub-hover-accounts-1440.jpg`, `live-hub-1440.jpg`; `unslop/screenshots/sheets/hub-1440-hover-swaps.png`; `threejs/screenshots/static-hub-1440-00.jpg`, `live-hero-1440-hover-accounts-swaps-picture.jpg`, `live-hero-1440-after-hover-shop-picture.png`.

#### R-035 · Featured offers: badge on every card, repeated disclaimer
- **Where:** `/` featured offers (and the hub); 1440, 1024.
- **Raised by:** UNSLOP-019 (P2), IMPECCABLE-018 (P2).
- **Problem:** Every card in "Featured offers" has a "Featured" badge; every card repeats "Not reserved. Price and availability are confirmed when you continue."; three 230 px cards leave a 4-column grid with an empty column; "7 remaining · Ends in 2 days" competes with the price.
- **Decisions proposed:** both: fix.
- **Spec summary:** drop the badge; the disclaimer once (unslop: in the section intro; impeccable: under the row, 13 px). Unslop: `repeat(auto-fill, minmax(280px, 1fr))`, card content order kind / title / compact climb line / champagne price 24/28 with struck original and "−10%" / meta 13 px. Impeccable: keep "N remaining" and "Ends in" in mono.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** unslop A-04 (emblems).
- **Evidence:** `unslop/screenshots/home-1440-10-y4500.png`, `home-1440-11-y4950.png`.

#### R-036 · Orphan "24/7" under the FAQ heading
- **Where:** `/` Questions; all widths.
- **Raised by:** UNSLOP-020 (P2).
- **Problem:** A lone "24/7" label with no noun.
- **Decisions proposed:** unslop: fix as "Support answers 24/7" (14 px) or remove.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** "Support answers 24/7" as one 14 px line, or remove the label. Contributors: unslop (UNSLOP-020); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no (support hours from site content). **Assets:** none.
- **Evidence:** `unslop/screenshots/home-1440-13-y5850.png`, `sheets/home-390-scroll.png` (frame 09).

### 5.3 Storefront: `/games` and the game hub

#### R-037 · Games directory leaves half the row empty
- **Where:** `/games`, 1440 and 1024.
- **Raised by:** UNSLOP-022 (P2).
- **Problem:** One live game in a 50%-wide card with the title outside the image; the right half empty; "Coming later" cards use more paintings.
- **Decisions proposed:** unslop: fix.
- **Spec summary:** live games as full-width 120 px rows (160×90 key-art thumbnail if licensed, name 24/30, services with counts, "Open" arrow); coming games as a plain text list with "Get notified" if alerts exist.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Live games as full-width 120 px rows (160×90 key-art thumbnail only if licensed, name 24/30, services with counts, "Open" arrow); coming games as a plain text list with "Get notified" if alerts exist. Contributors: unslop (UNSLOP-022); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/games-d.png`.

#### R-038 · Two navigation bars on game pages
- **Where:** every `/games/:slug/*` page, ≥ 1024.
- **Raised by:** UNSLOP-030 (P2).
- **Problem:** The site nav and the game nav repeat the same links, both underlined on Boosting; 122 px of chrome before the breadcrumb.
- **Decisions proposed:** unslop: fix.
- **Spec summary:** on game pages the site header keeps the logo, "Games ▾", Help and account; the game bar carries the sections; one underline.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** On game pages the site header keeps the logo, "Games ▾", Help and account; the game bar carries the sections; one underline. Contributors: unslop (UNSLOP-030); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/cfg-1440-00-initial.png`.

#### R-039 · Hub hero art repeats the home knight; hub card links
- **Where:** `/` hero, first story frame and `/games/mobile-legends` hub hero (desktop); the phone hub shows the archer from `/games`; 1440, 1024.
- **Raised by:** UNSLOP-005 (P2), TASTE-033 (P2), UXPRO-036 (P2).
- **Problem:** The same winged knight appears three times; desktop and phone disagree on the game's key art; the hub h1 sits beside a short, wide picture; service-card art is small and the "Explore …" links are separate small links.
- **Decisions proposed:** unslop: replace (one hero scene on home only; the hub uses no painting). Taste: fix (the hub uses the game's own key art, full-bleed behind the h1, like TASTE-007; service cards keep their art). Uxpro: fix (whole-card links per UXPRO-003; remove the "Explore" links).
- **Spec summary:** see decisions.
- **Status (round 0):** conflict. Unslop removes art from the hub; taste puts full-bleed per-game key art behind the hub h1; uxpro restyles the cards (and in R-034 uses A2 behind the hub header).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** No painting and no repeat of the home art on the hub; whole-card service links; the separate "Explore" links removed; no generated per-game art (taste withdrew it).
- **Open for round 2:** Is the game's licensed key art shown on the hub, and at what size?
  - unslop: a 64 px thumbnail beside the game name, only if licensed.
  - taste: a 16:9 header band (no motion, 0.85 opacity behind a scrim), only if licensed.
  - uxpro: no picture; title, one line and a ladder entry "Plan a climb".
  - impeccable: a thumbnail ≤ 160×90 beside the title, only if licensed.
  - threejs: a header band ≤ 240 px or a thumbnail, only if licensed.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** No painting on the hub; whole-card service links; no "Explore" links; licensed key art only as a thumbnail, only if licensed (all five; bands withdrawn).
- **Open for round 3:**
  - Thumbnail size? unslop: ≤ 160×90; taste: ≤ 160×90; uxpro: ≤ 160×90; impeccable: 16:9, 64 px tall (114×64); threejs: ≤ 160×90.
  - A ladder entry "Plan a climb" under the hub's one-line intro? unslop: not stated; taste: not stated; uxpro: yes; impeccable: not stated; threejs: not restated (its round-0 proposal).
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Hub: no painting and no repeat of the home art; whole-card service links; no separate "Explore" links; no separate "Plan a climb" entry; licensed game key art only as a thumbnail of at most 160×90 beside the game name, only if licensed. Contributors: unslop, taste, uxpro, impeccable, threejs.
- **Priority:** P2, P2, P2 → **P2**.
- **Needs backend:** no.
- **Assets:** unslop A-01; taste A1 (per-game variant); uxpro A2, A3.
- **Evidence:** `unslop/screenshots/home-1440-00-hero.png`, `home-1440-01-y450.png`, `hub-d.png`, `hub-m.png`; `design-taste-frontend/screenshots/hub-1024.jpg`; `ui-ux-pro-max/screenshots/hub-package-item-order-1440-headed-sheet.png`.
### 5.4 Storefront: `/games/:slug/boosting`

#### R-040 · Boosting list Climb preview aside and package cards
- **Where:** `/games/mobile-legends/boosting`; 1440, 1024 (aside clipped), 390 (custom boost card).
- **Raised by:** UNSLOP-024 (P2), TASTE-017 (P2), UXPRO-075 (P2), IMPECCABLE-019 (P2), THREEJS-026 (P2).
- **Problem:** The sticky "Climb preview" aside defaults to Warrior III → Mythical Immortal, a climb no package offers; it floats unframed in the right third (at 1024 the target emblem and label are cut off at the viewport edge) with a caption; "Boosting highlights" repeats a package; descriptions are cut mid-sentence (hiding scope terms); package art tiles are not links. Threejs judges the 2D rank pairs on the package cards the clearest rank visual in the product.
- **Decisions proposed:** unslop: replace the aside with the compact ladder of the hovered/focused package (first package when none). Threejs: keep the card rank pairs; replace the aside with a compact read-only ladder that follows hover/focus. Uxpro: remove the aside; whole-card links. Impeccable: remove the floating preview; keep the card rank pairs. Taste: redesign: a full-width "Custom boost" band at the top with an idle ladder and "Build a custom boost", packages below, featured badge inside the grid, no captions.
- **Spec summary:** grids: taste 3 / 2 at 1024 / 1 at 390; uxpro 3-up ≥ 1024, 2-up at 768; impeccable 3 columns ≥ 1280, 2 at 768–1279. Descriptions: taste two-line clamp ending at a sentence; impeccable three short scope facts. Uxpro hover: border to jade 40% over 200 ms.
- **Status (round 0):** conflict. Replace the aside with a hover-following ladder (unslop, threejs), remove it (uxpro, impeccable), or move the idle ladder into a top band (taste).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Remove the floating aside; keep the 2D rank pairs on package cards; no hover-following ladder (unslop and threejs withdrew theirs); whole-card links (all five).
- **Open for round 2:** Does the page get a custom-boost entry, and in what form; which grid breakpoints?
  - Full-width top "Custom boost" band with an idle ladder: taste, impeccable.
  - Custom boost as the first card or a compact band with no ladder: unslop.
  - No extra entry stated: uxpro and threejs (AGREE to remove the aside and keep the pairs).
  - Grid: 3-up ≥ 1024, 2-up 768 (uxpro); 3 columns ≥ 1280, 2 at 768–1279 (impeccable). Scope as three short facts (unslop, impeccable).
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Aside removed; 2D rank pairs on cards; a full-width "Custom boost" band at the top with "Build a custom boost" (all five); scope as three short facts; whole-card links.
- **Open for round 3:**
  - Does the band hold an idle, read-only 2D ladder? unslop: yes (static); taste: yes; uxpro: no; impeccable: yes; threejs: yes.
  - Three-column grid from which width? unslop: ≥ 1280 (2 at 768–1279); taste: ≥ 1024 (2 at 768–1023); uxpro: ≥ 1024; impeccable: ≥ 1024 (conceded); threejs: ≥ 1280 (AGREE to impeccable's round-1 grid).
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Boosting list: the floating aside is removed; package cards keep their 2D rank pairs, are whole-card links and show their scope as three short facts; a full-width "Custom boost" band at the top holds a static, read-only 2D ladder of all ten ranks with no endpoints selected and no default climb, plus "Build a custom boost"; grid of three columns from 1024, two at 768–1023, one below. Contributors: taste and impeccable (band), uxpro (no default climb), unslop and threejs (rank pairs), all five on the grid.
- **Priority:** all P2 → **P2**.
- **Needs backend:** no. **Assets:** unslop A-04.
- **Evidence:** `unslop/screenshots/boostlist-d.png`, `boostlist-m.png`; `design-taste-frontend/screenshots/boosting-list-1440.jpg`, `boosting-list-1440-mid.jpg`; `ui-ux-pro-max/screenshots/boosting-list-1024-static-preview-clipped.jpg`; `impeccable/screenshots/boosting-list-1440.jpg`, `boosting-list-mid-1440.jpg`; `threejs/screenshots/boosting-list-1440-rank-pairs.jpg`.

### 5.5 Storefront: configurator `/games/:slug/boosting/custom` (owner question 3)

#### R-041 · Rank ladder: the replacement for the Climb stage
- **Where:** configurator Goal step at all viewports; reused on home hero, package page, featured cards, boosting list, order records and booster progress (scope differs per reviewer).
- **Raised by:** UNSLOP-014 (P1), TASTE-030 (P1), UXPRO-020 (P1), UXPRO-019 (P2, = UXPRO CLIMB-10: two duplicated 10-card grids), THREEJS-020 (P1), IMPECCABLE-047 (P1, replace). IMPECCABLE-047, "Rank Ladder specification", is impeccable's findings §4 "What it should be", given its ID in round 1 and amended by its Q3 answer.
- **Problem:** The painted stairway stage (WebGL ascent scene plus CSS poster) has all the defects in R-042 to R-061, and the pickers duplicate it (20 cards plus steppers, ≈ 1,600 px on a phone).
- **Decisions proposed:** all five: replace with one rank-ladder component.
- **Spec summary:** see §3.2 (round 0) and §3.4 (after round 1).
- **Status (round 0):** conflict. 3D (none / optional tokens / 3D medallions); invalid-goal handling (clear versus keep with an amber path); whether the ladder replaces the card grids; vertical, horizontal or arc; sticky column, sticky card or integrated panel; drag. See §3.3.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** See Q3 settled points: one component; a complete 2D HTML/SVG ladder on every tier; optional 3D only on the Full tier with identical layout and a fixed camera; the ladder is the picker and both 10-card grids are removed; no camera moves; no drag (four of five); real keyboard-usable controls; estimate from the API.
- **Open for round 2:** See Q3 open points.
  - See Q3 for the positions.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** See Q3.
- **Open for round 3:**
  - Same questions as Q3 (stretch drawing, Continue state, 3D stations, sizes, switch label). unslop: as Q3; taste: as Q3; uxpro: as Q3; impeccable: as Q3; threejs: as Q3.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** One Rank Ladder component on the configurator Goal step, reused on the home hero, package page and boosting-list band: a complete 2D HTML/SVG ladder on every tier; horizontal at every width; the ladder is the picker and both 10-card grids are removed; an "Editing" switch (visible two-option radiogroup above the track, starts on the current rank, switches to Goal automatically and announces it); no drag, no camera moves; optional 3D only on the two endpoint medallions on the Full tier; invalid goals kept and marked with an amber 45° hatched stretch and an amber goal ring; first-view fill 600 ms once, value changes 320 ms, `cubic-bezier(0.16,1,0.3,1)`, instant under reduced motion; only the estimate summary card sticky at ≥ 1024 (`top: 88px`); live estimate on the Goal step; phone: From/To rows opening bottom sheets plus a 12 px mini track; the Details step shows a one-line recap, not the stage.
- **Owner decision:** **D1** Continue button while the climb is not valid yet (`owner-decisions.md` § D1); **D2** Rank-ladder emblem sizes (`owner-decisions.md` § D2); **D3** Label for the "which end am I setting" switch (`owner-decisions.md` § D3).
- **Priority:** P1, P1, P1, P2, P1 → **P1**.
- **Needs backend:** no (all five: rank families, divisions and star ranges are in the catalog response).
- **Assets:** unslop A-04; taste A6 (rights question); uxpro A1 / A1-alt; impeccable AS-01, AS-02; threejs A-01, A-04 (A-02: none needed). After round 1, threejs: if A-01 (3D medallions) is declined there is no 3D at all (it withdrew the flat-disc fallback); `RoomEnvironment` first, AS-02 only if review finds flat rims.
- **Evidence:** `unslop/screenshots/sheets/climb-1440-states.png`; taste §4; `ui-ux-pro-max/screenshots/climb-1440-full-headed-stage-sheet.png`, `climb-390-light-headed-sheet.png`; impeccable §4; threejs §3.

#### R-042 · A target below the current rank stays selected; the stage drops it
- **Where:** Goal step; any viewport (repro at 1440).
- **Raised by:** TASTE CLIMB-1 (P1), TASTE CLIMB-2 (P1), UXPRO-010 (P0, = UXPRO CLIMB-1), IMPECCABLE-005 (P0), THREEJS-013 (P1).
- **Problem:** Steps: current Epic, target Mythic, then current Mythical Glory. The checked Mythic stays checked and enabled while every other lower card is disabled; the summary reads "From Mythical Glory to Mythic" (with stars: "From Mythical Glory, 10 stars to Mythic, 5 stars"); no message until the server rejects it on Continue; the live stage drops the target (taste, uxpro, threejs) or pushes it into a cut-off corner (impeccable), while the CSS poster draws both plates with ghost dashes. Cause (taste): `below = !checked && isBelow(item)` in `catalog/rank-goal-fields.tsx` exempts the checked card; `selectionFor()` drops an invalid target in `scenes/scene-ascent.ts`.
- **Decisions proposed:** taste, uxpro, threejs: fix by **clearing the target** with an inline status message ("Target cleared. Pick a rank above Mythical Glory, 50★." / "Target cleared: pick a rank above Mythical Glory" / "Target cleared: it was below your new current rank."); uxpro also allows auto-advancing to the next valid rank with an announcement, and asks for an XS client-side fix before the redesign. Impeccable: **keep the user's goal** ("silent changes are worse"), draw an amber hatched path, show "Your goal must be above Mythical Glory." with a "Set goal to Mythical Immortal" button, disable Continue with a reason, and exclude invalid values from the summary.
- **Spec summary:** see decisions.
- **Status (round 0):** conflict. Clear the target and announce it versus keep it and mark it invalid with a one-tap fix.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Never a silent change; a visible inline message that persists; invalid values excluded from the summary and estimate; no auto-advance to a goal the visitor did not choose. The interim client fix (stop exempting the checked card: `below = !checked && …`) ships before the redesign (unslop, taste, uxpro).
- **Open for round 2:** Keep the invalid goal or clear it; how the invalid stretch is drawn; Continue state.
  - Keep the goal, mark it invalid, one-tap "Set goal to Mythical Immortal": unslop, taste, uxpro, threejs (taste, uxpro and threejs moved here from "clear").
  - Clear the goal and announce it, with a persistent inline amber note "Goal cleared: it was below your new rank, Mythical Glory.": impeccable (moved here from "keep").
  - Drawing: negative ring, no path (unslop); amber hatched segment (taste); amber path (uxpro); amber stretch (threejs).
  - Continue: disabled with the reason (unslop, taste, impeccable, threejs); enabled, validates and focuses the message (uxpro).
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Keep the invalid goal and mark it (all five); inline message "Your goal must be above Mythical Glory" with a one-tap "Set goal to Mythical Immortal"; invalid values excluded from the summary and estimate; no auto-advance; pressing Continue does not advance and moves focus to the message; the interim client fix (remove the `!checked` exemption) ships first.
- **Open for round 3:**
  - Drawing of the invalid state? unslop: amber ring on the goal stop; no stretch; taste: amber segment with a 45° hatch; uxpro: amber hatched stretch plus amber goal ring; impeccable: amber hatched stretch plus amber goal ring; threejs: amber hatched segment.
  - Continue's visual state? unslop: `aria-disabled`, focusable; taste: enabled; uxpro: `aria-disabled="true"`, focusable, reason via `aria-describedby`; impeccable: enabled; threejs: enabled.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** Keep the invalid goal and mark it with an amber 45° hatched stretch and an amber ring on the goal stop; inline message "Your goal must be above Mythical Glory" with a one-tap "Set goal to Mythical Immortal"; invalid values excluded from the summary and estimate; no auto-advance; pressing Continue never advances and moves focus to the message; the interim client fix (remove the `!checked` exemption) ships before the redesign.
- **Owner decision:** **D1** Continue button while the climb is not valid yet (`owner-decisions.md` § D1).
- **Priority:** P1, P1, P0, P0, P1 → **P0**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/climb-09-stale-target-below-current-checked-1440.jpg`, `climb-08-current-above-target-target-vanishes-1440.jpg`; `ui-ux-pro-max/screenshots/climb-1440-10-current-above-target-target-vanishes.jpg`, `gpu-climb-1440.json`; `impeccable/screenshots/climb-glory-to-mythic-1440.jpg`, `climb-glory-to-mythic-zoom-1440.jpg`; `threejs/screenshots/climb-1440-06-current-immortal-target-epic-stage-hides-invalid.jpg`, `climb-1440-07-stale-epic-target-stays-checked.jpg`.

#### R-043 · An equal or zero-length goal is accepted silently
- **Where:** Goal step, 1440.
- **Raised by:** UNSLOP-013 (P2), TASTE CLIMB-3 (P1), IMPECCABLE-006 (P1).
- **Problem:** Current = target (Epic V → Epic V; Mythical Glory 50 → Mythical Glory 50) shows one emblem, no message, and the summary announces the empty goal.
- **Decisions proposed:** all three: fix.
- **Spec summary:** an inline error under the target ("Pick a target above Mythical Glory" unslop; "Target must be above your current rank (Mythical Glory, 50★)." taste); unslop also greys the same-and-below options and shows their "Pick a rank above your current one" text visibly (compare R-053, where taste and impeccable find that repeated text too loud). Impeccable treats it with the invalid state of R-042.
- **Status (round 0):** agreed (note the R-053 tension on visible repeated help text).
- **Status after round 1:** **reopened**.
- **Round 1:** Agreed at round 0. Unslop AMENDs its own part: it withdraws the request to show "Pick a rank above your current one" visibly on every disabled option, and proposes one inline message under the goal ("Your goal must be above Epic V") with the below-current stops dimmed on the ladder (R-053).
- **Open for round 2:** Accept unslop's amended wording for R-043?
  - unslop: AMEND as above.
  - taste, uxpro, impeccable, threejs: not yet answered (their round-0 positions match the amended wording).
- **Status after round 2:** **agreed** (closed in round 2).
- **Agreed position:** Same or lower goal: one inline message under the goal ("Your goal must be above Epic V"), with the below-current stops dimmed on the ladder; no repeated help text on each disabled option (consistent with R-053). Contributors: unslop (amended wording), taste, uxpro, impeccable, threejs. All five AGREE.
- **Final (after round 3):** **agreed** in round 2; the agreed position above is the final spec.
- **Priority:** P2, P1, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/climb-d-08-same-rank.png`; `design-taste-frontend/screenshots/climb-11-drag-target-equals-current-1440.jpg`; impeccable DOM-verified (no file).

#### R-044 · Continue with no goal skips validation and shows a price
- **Where:** Goal step, 1440, signed out, nothing selected.
- **Raised by:** UNSLOP-012 (P1). Related: IMPECCABLE-020 and UXPRO-022 (Continue enabled while blank; R-062, R-061).
- **Problem:** Pressing "Continue" in "Your boost" jumps to Details (URL `?step=review`), shows no field error and shows "Estimate USD 5.20" for a climb never chosen.
- **Decisions proposed:** unslop: fix.
- **Spec summary:** Continue validates current, target and required stars; on failure stay on Goal, focus the first invalid group, show "Choose your current rank" / "Choose a target rank" (14 px, alert icon); the estimate appears only after a valid pair; `?step=` matches the visible step.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Continue on Goal validates current, target and required stars; on failure it stays on Goal, focuses the first invalid group and shows "Choose your current rank" / "Choose a target rank" (14 px, alert icon); the estimate is requested and shown only for a valid pair; `?step=` matches the visible step. Contributors: unslop (UNSLOP-012); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no; unslop asks that the API owner be told if the estimate endpoint prices an empty goal, but the frontend must not call it without a valid pair.
- **Assets:** none.
- **Evidence:** `unslop/screenshots/cfg-1440-continue-without-goal.png`.

#### R-045 · The live estimate never runs on the Goal step
- **Where:** Goal step, 1440, signed in (Maya).
- **Raised by:** TASTE CLIMB-10 (P1, raised from P2 after the headless GPU pass).
- **Problem:** With every required answer present (Epic V 0★ → Mythic 0★, "Play on my account") the summary stays "Choose your goal and required preferences to see an estimate." for 3–5 s with zero `/estimate`, `/discount` or `/validate` requests; the price appears only after Continue (≈ 100 ms later). Uxpro's UXPRO-017 (R-055) adds that the estimate stays "No estimate yet" until stars are entered.
- **Decisions proposed:** taste: fix; the live estimate must run on the Goal step.
- **Spec summary:** in TASTE-030: live estimate in the summary card, 400 ms debounce, "Updating…" skeleton at the same height, always the API value.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** The live estimate runs on the Goal step: 400 ms debounce, a same-height "Updating…" skeleton, always the API value. Contributors: taste (TASTE CLIMB-10); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/climb-12-continue-blank-summary-1440.jpg`; `design-taste-frontend/motion/results/climb.json` (`climb10`, `taste037`).

#### R-046 · The stage is off screen while the target is chosen
- **Where:** Goal step; all four viewports; live and Static; also minimal mode.
- **Raised by:** UNSLOP-007 (P1), TASTE CLIMB-6 (P1), UXPRO-014 (P1, = UXPRO CLIMB-5), IMPECCABLE-004 (P1), THREEJS-015 (P1).
- **Problem:** The 440 px stage is `position: relative` above both pickers; the target cards start ≈ 650–1,000 px below it (impeccable: a 1,218 px span against a 900 px viewport); unslop measured the stage bottom 216 px (1440), 362 (1024), 242 (768) and 594 px (390) above the viewport while the target group is centred. Every target change reframes off screen.
- **Decisions proposed:** all five: redesign so the picture and the picker are on screen together.
- **Spec summary:** unslop: sticky left column beside the pickers (desktop), sticky compact bar (phone). Taste: ladder in the goal panel with two compact pickers directly under it; sticky strip only below 768. Uxpro: the ladder is the picker, so nothing to separate. Impeccable: the whole "Your goal" card sticky at `top: 88px`, controls scroll inside it. Threejs: sticky right summary column at ≥ 1024; sticky under the step header below.
- **Status (round 0):** conflict (mechanism). Agreed on the problem and on co-location; they differ on how (sticky ladder column, sticky card, integrated panel, or ladder-as-picker). Part of the R-041 layout conflict.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Picture and picker stay together because the ladder is the picker (all five).
- **Open for round 2:** What, if anything, is sticky at ≥ 1024?
  - The estimate summary card only: unslop, taste (`top: 88px`), impeccable.
  - Nothing sticky at ≥ 768 (the module is about 320 px): uxpro.
  - The whole "Your goal" card sticky at `top: 88px`: threejs (adopting impeccable's original, which impeccable withdrew).
- **Status after round 2:** **agreed** (closed in round 2).
- **Agreed position:** Only the estimate summary card is sticky at ≥ 1024, at `top: 88px`; because the ladder is the picker, picture and picker cannot separate. Contributors: unslop, taste, impeccable (proposers); uxpro (moved from "nothing sticky") and threejs (withdrew its whole-card sticky). All five AGREE.
- **Final (after round 3):** **agreed** in round 2; the agreed position above is the final spec.
- **Priority:** all P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/climb-d-14-picking-target-viewport.png`, `climb-l-14-…`, `climb-t-14-…`, `climb-m-14-…`; `design-taste-frontend/screenshots/climb-03-cards-below-stage-1440.jpg`, `climb-05…`, `climb-16-phone-stage-offscreen-on-pick-390.jpg`; `impeccable/screenshots/config-goal-rankgrids-1440.jpg`, `config-target-grid-disabled-1440.jpg`; `threejs/screenshots/climb-1440-03-target-picker-stage-offscreen.jpg`.

#### R-047 · Long climbs drop the current rank off the stage
- **Where:** Goal and Details steps; 1440 Full, 768 Light, 390.
- **Raised by:** UXPRO-011 (P1, = UXPRO CLIMB-2), IMPECCABLE-007 (P1), THREEJS-011 (P0).
- **Problem:** Warrior (or Epic V) → Mythic / Mythical Honor / Mythical Immortal: the camera keeps the target end and crops the current one (threejs: the form says Warrior III → Mythical Immortal, the picture says "you are at the top"); impeccable: the goal coin shrinks to ≈ 16 px and no intermediate rank is shown. Cause (threejs, uxpro): `shotFor()` in `scene-ascent.ts` clamps the frame to the 1:1 picture inside a wide stage and "keeps its target end".
- **Decisions proposed:** all three: redesign so both ends are always visible (R-041); impeccable: a fixed camera that never reframes.
- **Spec summary:** see R-041.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P1, P0 → **P0**.
- **Needs backend:** no. **Assets:** none for the fix.
- **Evidence:** `ui-ux-pro-max/screenshots/climb-1440-11-warrior-to-mythic-current-offframe.jpg`, `climb-1440-14-warrior-to-honor-current-offframe.jpg`, `climb-1440-25-details-step-full-stage.jpg`, `climb-390-light-headed-sheet.png`; `impeccable/screenshots/climb-epicV-immortal-1440.jpg`, `climb-epicV-immortal-zoom-1440.jpg`, `hgpu-light-768-config-epic-glory.png`, `hgpu-light-390-config-epic-glory.png`; `threejs/screenshots/climb-1440-12-live-warrior-missing.png`, `climb-768-02-light-warrior-to-immortal.jpg`, `climb-768-02b-current-rank-cropped-out-zoom.png`.

#### R-048 · Emblem size swings with the climb; tiny and soft
- **Where:** Goal step; 1440 Full, 390 Light.
- **Raised by:** UNSLOP-009 (P1), TASTE CLIMB-5 (P1), UXPRO-012 (P1, = UXPRO CLIMB-3), THREEJS-016 (P1).
- **Problem:** The camera reframes to the stretch, so the same emblems are ≈ 28–30 px on long climbs and ≈ 54–120 px on short ones at 1440, ≈ 16–20 px at 390; a 176 px sprite drawn small then upscaled looks soft; tight framings magnify the 2048 px stair (≈ 2.2×, estimated).
- **Decisions proposed:** all four: replace with fixed emblem sizes per breakpoint and HTML labels.
- **Spec summary:** sizes differ by reviewer (see §3.2); direction agreed.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** all P1 → **P1**.
- **Needs backend:** no. **Assets:** unslop A-04 (crisp emblems).
- **Evidence:** `unslop/screenshots/climb-d-06-target-immortal.png`, `climb-d-09-full-range.png`, `sheets/climb-epic-honor-all-viewports.png`, `climb-d-10-immortal-zoom.png`; `design-taste-frontend/screenshots/climb-04-current-only-zoomed-1440.jpg`, `climb-10-one-step-emblems-crowd-wide-frame-1440.jpg`; `ui-ux-pro-max/screenshots/climb-1440-07-epic-to-immortal-tiny-emblems.jpg`, `climb-1440-12-one-step-closeup-soft.jpg`; `threejs/screenshots/climb-1440-04-epic-to-glory.jpg`, `climb-1440-08-epic-to-mythic-emblems-double-size.jpg`, `climb-390-02-light-epic-to-glory-emblems-20px.jpg`.

#### R-049 · The stage shows no names, divisions or stars
- **Where:** Goal step, 1440 Full.
- **Raised by:** UXPRO-013 (P1, = UXPRO CLIMB-4), THREEJS-014 (P1). Also stated in UNSLOP-009 (R-048) and IMPECCABLE-007 (R-047, code).
- **Problem:** Emblems carry no label; current and target differ only by position; divisions and stars never reach the scene (`ascent-model.ts`, `scene-ascent.ts` know families only), so Epic V 0★ and Epic I 4★ look identical and Epic V → Epic I looks like no climb; other ranks are grey dots that read as debris; the stage is `aria-hidden`.
- **Decisions proposed:** both: redesign (R-041) with family, division and stars at both ends.
- **Spec summary:** see R-041.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P1 → **P1**.
- **Needs backend:** no (values already in the form answers). **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/climb-1440-06-epic-legend-viewport.jpg`; `threejs/screenshots/climb-1440-05-…`.

#### R-050 · Same-family and one-step climbs overlap; code-suspected stage defects
- **Where:** Goal step (and Details step), 1440.
- **Raised by:** TASTE CLIMB-4 (P1), IMPECCABLE-015 (P2 until confirmed; a grouped list of code-only suspicions).
- **Problem:** Taste (seen): Mythical Glory → Mythical Immortal or a one-step climb shows one emblem or two overlapping ≈ 40 px discs with no visible jade stretch. Impeccable (code, not seen): same-family and Mythic stars-only climbs draw both coins at one point (z-fighting); clicking the current coin makes it the target (seen by threejs, R-052); dragging the target jitters (no pointer capture); every unrelated change redraws the trail; coins keep a pointer cursor and hover lift on Details; the Details strip is 440 px at ≥ 1024 (specificity) and a 120 px strip at 768–1023 clips plates; hover can stick; a long task over 250 ms in the first 3 s drops the page to Static.
- **Decisions proposed:** both: replace with the ladder (R-041); taste: a one-family climb is one 64 px emblem split diagonally with a "+N★" jade chip, never overlapping.
- **Spec summary:** see decisions; threejs (R-041) draws same-family ends side by side at ±28 px.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/climb-10-one-step-emblems-crowd-wide-frame-1440.jpg`; impeccable code references (no file).

#### R-051 · Stage pointer input: undiscoverable, mouse only, tiny targets
- **Where:** Goal step, 1440, live tier.
- **Raised by:** UNSLOP-010 (P1), UXPRO-016 (P2, = UXPRO CLIMB-7), THREEJS-017 (P1).
- **Problem:** Clicking or dragging the stairs does nothing unless the pointer hits an emblem; drag starts only on the target emblem with `pointerType === "mouse"`; ranks outside the framed stretch cannot be clicked; Legend and Mythic respond at ≈ 8 px, Mythical Honor never responded; no focusable element (`.ascent-stage [tabindex]` count 0); a hover sweep shows no feedback. Fails WCAG 2.5.8 (threejs).
- **Decisions proposed:** all three: replace with real controls (R-041).
- **Spec summary:** unslop: every emblem is the real radio for its rank. Uxpro: native radios. Threejs: ≥ 44×44 px HTML buttons over the medallions, drag with mouse, pen and touch. (Impeccable's §4 spec, without an ID here, forbids dragging; taste allows thumbs on fine pointers.)
- **Status (round 0):** agreed on real ≥ 44 px controls; drag is carried as part of the R-041 conflict.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** unslop script output (in its log) and `app/scenes/scene-ascent.ts` lines 320–378; `ui-ux-pro-max/screenshots/climb-1440-headed-steps.json` (`click-stage-upper`, `drag-stage-down`, `hover-stage-sweep`); threejs pointer sweep (in findings).

#### R-052 · Clicking the current emblem sets the target to the current rank
- **Where:** Goal step, 1440 Full.
- **Raised by:** THREEJS-012 (P1). Impeccable lists the same as a code suspicion inside IMPECCABLE-015 (R-050).
- **Problem:** Current Epic V, target Mythical Glory; clicking the lower (Epic) emblem sets target = Epic and the stage reframes to one coin. Cause: `RankGoalPair` `pick(family)` clicks the target card of that family, which is enabled because a higher Epic division is valid.
- **Decisions proposed:** threejs: fix now if the stage survives; redesign (R-041) so the current endpoint is never a target button (it focuses the current-rank picker).
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** In the ladder the current endpoint is never a target control; it focuses or sets the current-rank editor. Contributors: threejs (THREEJS-012); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `threejs/screenshots/climb-1440-04-epic-to-glory.jpg`, `climb-1440-05-click-current-emblem-sets-target-epic.jpg`.

#### R-053 · Disabled target tiles repeat their help text
- **Where:** Goal step target grid, 1440.
- **Raised by:** TASTE CLIMB-11 (P2), IMPECCABLE-013 (P2).
- **Problem:** Each disabled tile says "Pick a rank above your current one" (four tiles at Epic, eight at Mythical Glory), burying valid choices; the help line "What is your current rank" renders after the division stepper.
- **Decisions proposed:** both: fix; in the ladder, below-current ranks are simply dimmed stops (impeccable).
- **Spec summary:** see decisions. Unslop (UNSLOP-013, R-043) instead asks for that text to be shown visibly.
- **Status (round 0):** agreed (between the two raisers; see the R-043 tension).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised). The R-043 tension is removed by unslop's round-1 AMEND to R-043, which adopts this item's position.
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/climb-05…`, `climb-09…`; impeccable seen (no file named).

#### R-054 · Two controls share the accessible name "Division"
- **Where:** Goal step, divisioned tiers on both sides.
- **Raised by:** IMPECCABLE-008 (P1, accessibility).
- **Problem:** Two inputs named "Division" and four buttons "Lower division" / "Higher division"; the help under the first stepper describes the rank grid.
- **Decisions proposed:** impeccable: fix.
- **Spec summary:** unique names: "Current division", "Goal division", "Current stars", "Goal stars", "Raise goal division".
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Unique accessible names: "Current division", "Goal division", "Current stars", "Goal stars", "Raise goal division". Contributors: impeccable (IMPECCABLE-008); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** DOM-verified (no file).

#### R-055 · Stars field: hidden range, invalid value echoed
- **Where:** Goal step, 1440.
- **Raised by:** UXPRO-017 (P2, = UXPRO CLIMB-8), IMPECCABLE-009 (P2).
- **Problem:** "Current stars (required)" is a blank spinbutton with no default or visible range; the range appears only as an error after Continue ("Mythical Glory has 50 to 99 stars."); the estimate waits for stars. Typing 9 for Legend V (0–5) sets `aria-invalid` but the description repeats hint and error, the summary announces "From Legend V, 9 stars…", and the stage never shows stars.
- **Decisions proposed:** both: fix.
- **Spec summary:** uxpro: default 0, range inline ("Stars (0–4)") from the catalog rule; Mythic tiers use a number stepper with the range in the label. Impeccable: range as placeholder ("0–5"); while the error shows hide the hint; the summary excludes invalid values.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** uxpro step logs `ui-ux-pro-max/screenshots/climb-1440-headed-steps.json`; impeccable DOM-verified.

#### R-056 · Loading and live stages differ; the poster flashes back
- **Where:** Goal and Details steps; 1440 (On and Off), 768, 390.
- **Raised by:** UNSLOP-011 (P2), TASTE CLIMB-7 (P2), TASTE CLIMB-8 (P2), IMPECCABLE-010 (P2), IMPECCABLE-011 (P2, plausible), THREEJS-018 (P1).
- **Problem:** Three visuals for one component: placeholder shields "Current / Target", then a CSS rank pair with names, then the stormy painting with unlabelled coins (labels disappear, positions change); the CSS poster flashes back when the stage is released off screen and rebuilt on return (taste, headless GPU: opacity 1 → 0.26 within ≈ 80 ms) and on step changes (impeccable, not seen in its live pass); the frame, radius and rim change instantly while the canvas fades over 200 ms.
- **Decisions proposed:** all: one composition. Unslop and taste: no live/static split at all (no 3D). Impeccable and threejs: the CSS/HTML fallback and the 3D tier share one layout, pixel-aligned; the canvas replaces flat images in the same boxes.
- **Spec summary:** see decisions and R-041.
- **Status (round 0):** agreed on one composition; whether a 3D tier exists at all is carried in R-041.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2, P2, P2, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/climb-d-on-16-epic-honor.png`, `climb-d-off-16-epic-honor.png`, `climb-l-15-full.png`, `climb-m-15-full.png`; `design-taste-frontend/screenshots/climb-01-poster-before-scene-1440.jpg`, `climb-02-scene-no-selection-1440.jpg`, `climb-06-poster-flash-after-target-1440.jpg`, `climb-07-…png`, `design-taste-frontend/motion/results/climb.json` (`climb8`), `motion/climb-after-target-0.png`; `impeccable/screenshots/config-goal-loading-1440.jpg`, `config-goal-1440-pane-hidden.jpg`, `climb-glory-to-mythic-fallback-flash-1440.jpg`, `climb-epicV-epicI-1440-unconfirmed.jpg`; `threejs/screenshots/climb-1440-11-css-poster-warrior-to-immortal.jpg`, `climb-1440-09-details-step-css-poster-before-swap.jpg`, `climb-1440-10-details-step-after-swap-to-painting.jpg`, `climb-768-01-css-poster-warrior-to-immortal.jpg`, `climb-390-01-poster-placeholders.jpg`.

#### R-057 · Every rank change starts a long camera move
- **Where:** Goal step, 1440 Full.
- **Raised by:** THREEJS-033 (P1), TASTE CLIMB-13 (P2). Impeccable §7.1 (live pane, no ID): every target change swoops and zooms the whole painting for about 0.5–1 s.
- **Problem:** Choosing current = Epic animated for 1,068 ms (128 frames); target = Mythical Immortal after Warrior for 850 ms; the code's 420 ms grows with travel (`max(420, travel / 2.5 × 1000)`); the first pick hitches for 133 ms (3 frames over 33 ms) while the emblem atlas loads.
- **Decisions proposed:** both: redesign with no camera moves (threejs: 280 ms medallion travel).
- **Spec summary:** see R-041.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** threejs draw-frame counts (findings); `design-taste-frontend/motion/results/climb.json` (`climbPickCurrent.pacing`); `impeccable/screenshots/live-climb-reframe-t0-1440.jpg`, `live-climb-reframe-t1-1440.jpg`, `live-climb-reframe-settled-1440.jpg`.

#### R-058 · Route leaves the painted stair; emblems read as stickers
- **Where:** Goal step, live tier; clearest at 1440.
- **Raised by:** UNSLOP-008 (P1), TASTE CLIMB-12 (P2), IMPECCABLE-012 (P1).
- **Problem:** The dashed jade route is a straight screen-space line up the middle while the stair winds; emblems are flat discs with a pasted ring and no contact shadow; the far (target) coin is drawn larger than the near one; white "rank stop" dots read as bugs.
- **Decisions proposed:** all three: replace the painted stair (unslop: "Do not try to fit dashes to AI paintings").
- **Spec summary:** see R-041.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/climb-d-10-immortal-zoom.png`, `climb-d-06-target-immortal.png`, `climb-d-09-full-range.png`; `design-taste-frontend/screenshots/climb-07-epic-to-mythic-scene-1440.png`; `impeccable/screenshots/climb-epicV-mythic-zoom-1440.jpg`, `climb-epicV-only-zoom-1440.jpg`.

#### R-059 · Empty state is 440 px of scenery
- **Where:** Goal step before any choice, 1440 (Full and Static).
- **Raised by:** UXPRO-015 (P1, = UXPRO CLIMB-6), THREEJS-021 (P2).
- **Problem:** Misty stairs with no emblem and no prompt (Full) or two faint shields with a dashed line in a 440 px box (Static).
- **Decisions proposed:** both: redesign.
- **Spec summary:** threejs: ten idle stations with "Pick your current rank" on the current slot; uxpro: a legend only when a track end is missing ("Pick where you are now").
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/climb-1440-01-initial-empty.jpg`, `configurator-1440-static-poster.jpg`; `threejs/screenshots/climb-1440-01-empty-no-ranks.jpg`.

#### R-060 · The Details step repeats the full stage
- **Where:** Details step, 1440.
- **Raised by:** TASTE CLIMB-9 (P2), UXPRO-018 (P2, = UXPRO CLIMB-9), THREEJS-019 (P1). Impeccable notes the 440 px height as a specificity bug inside IMPECCABLE-015 (R-050).
- **Problem:** The 792×440 stage (not the intended 300 px strip) pushes "Your timezone" to 1,073 px on a 900 px screen; an orphaned "Matched Region from your selections." line sits above it.
- **Decisions proposed:** all three: remove the stage from Details.
- **Spec summary:** a one-line summary chip: "Epic V → Mythic · USD 12.70 · Edit goal" (taste, 48 px), "Epic III ★2 → Legend V ★0 · Edit" (uxpro), "Epic V · 0★ → Mythic · 2★, Edit goal" (threejs). Impeccable's §4 spec instead keeps a non-interactive 120 px strip with the two coins.
- **Status (round 0):** agreed among the raisers (impeccable's 120 px strip, without an ID here, differs).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/climb-13-details-step-full-stage-1440.jpg`; `ui-ux-pro-max/screenshots/climb-1440-25-details-step-full-stage.jpg`; `threejs/screenshots/climb-1440-09-…`, `climb-1440-10-…`.

#### R-061 · Phone and tablet Climb stage; the bottom estimate bar
- **Where:** Goal step, 390 and 768 (Light tier).
- **Raised by:** IMPECCABLE-014 (P1), TASTE-050 (P2), UXPRO-022 (P2).
- **Problem:** A 200 px (phone) / 260 px (tablet) live strip with ≈ 12–16 px coins and the current coin on the bottom edge (impeccable §7.2 corrected its first reading: it is live 3D, not only a poster); the phone canvas draws at ≈ 1.25 device pixels per CSS pixel on a 3× screen, so it is soft (taste); the sticky "No estimate yet / Continue" bar covers part of the target grid and stays for the whole Goal step with Continue enabled while required fields are blank (uxpro, impeccable).
- **Decisions proposed:** all three: fix (taste: remove with the WebGL stage).
- **Spec summary:** impeccable: a 2×5 grid of 64 px emblem buttons, a 44 px sticky mini summary once the card scrolls out, keep the bottom bar with `scroll-margin-bottom: 96px` on the goal card. Uxpro: show the bar only once a complete estimate exists (64 px, safe-area padding, Geist Mono 18 px champagne amount, 44 px button); before that an inline line under the ladder. Taste: the SVG ladder is sharp at any DPR. (Unslop's and threejs's phone specs in R-041 merge the bar into a sticky ladder bar.)
- **Status (round 0):** conflict. Keep the bottom bar from the start (impeccable), show it only after a complete estimate (uxpro), or merge it into a sticky ladder bar (unslop and threejs, in R-041).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** One sticky element on phones, at the bottom, 64 px, safe-area padding, the estimate in champagne tabular figures, `scroll-margin-bottom` on the goal card so the bar never covers a field; no separate top sticky ladder bar (unslop and threejs withdrew theirs).
- **Open for round 2:** When does the bar appear, and what does Continue do before the goal is valid?
  - Present from the start; Continue enabled and explains what is missing when pressed: unslop, uxpro.
  - Present from the start; Continue disabled with the reason: threejs.
  - Bar appears only once both ranks are chosen; before that an inline line under the ladder: impeccable.
  - taste: AGREE to the merged sticky ladder bar of unslop and threejs (emblems and estimate, expanding into a sheet), with Continue only once the goal is valid; both of those reviewers withdrew that bar in the same round.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** One 64 px bottom bar present from the start, safe-area padding, champagne estimate, `scroll-margin-bottom` on the goal card; pressing Continue before the goal is valid moves focus to the first missing group and names what is missing (all five).
- **Open for round 3:**
  - Continue's visual state before the goal is valid? unslop: explains when pressed (its R-042: `aria-disabled`, focusable); taste: enabled; uxpro: `aria-disabled`, with the missing item named; impeccable: enabled; threejs: enabled.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** Phones: one 64 px bottom bar present from the start, safe-area padding, the estimate in champagne tabular figures, `scroll-margin-bottom` on the goal card; pressing Continue before the goal is valid moves focus to the first missing group and names what is missing.
- **Owner decision:** **D1** Continue button while the climb is not valid yet (`owner-decisions.md` § D1).
- **Priority:** P1, P2, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `impeccable/screenshots/config-goal-390.jpg`, `hgpu-light-390-config-epic-glory.png`, `hgpu-light-768-config-epic-glory.png`; `design-taste-frontend/motion/motion-extra.json` (`c390stage`), `motion/climb-390-stage.jpg`; `ui-ux-pro-max/screenshots/climb-390-light-headed-sheet.png`.

#### R-062 · Configurator page structure
- **Where:** configurator, 1440 and 390.
- **Raised by:** UNSLOP-031 (P2), TASTE-025 (P1), UXPRO-021 (P2), IMPECCABLE-020 (P2).
- **Problem:** A picture card nested in the goal card; the stepper says Goal / Details / Review, but Goal also holds play mode, region, server, lane, heroes, win rate and hours; two Continue buttons; "Price & selections" duplicates the summary; "How pricing works" is separated from the price; at 390 the first screen has header, breadcrumb, h1, intro, "Save to favorites", "How pricing works" and the step bar but no rank control; ≈ 3,300 px of phone form; completion hours are free number fields with legal-sounding help.
- **Decisions proposed:** all four: fix or redesign together with R-041.
- **Spec summary:** unslop: Goal = ranks only; Details = play mode, region, server, lane/heroes, win rate, timing, coupon; one Continue in the sticky summary; "How pricing works" as a link under the estimate. Impeccable: Goal = ranks, divisions, stars; play mode and preferences to Details; Continue disabled with a reason; remove "Price & selections". Uxpro: Goal = ladder **plus play mode**; Region and Server required and outside a "Preferences (optional)" disclosure; one-line help; completion as three chips (Any time / Within 3 days / Within 7 days) if the catalog allows. Taste: "Save to favorites" as a 44 px icon beside the h1; one-line intro; "How pricing works" below the goal panel; at 390 the ladder strip and Current picker on the first screen.
- **Status (round 0):** conflict. Where play mode lives (Goal for uxpro; Details for unslop and impeccable) and whether required region/server stay on the first step (uxpro) or move (unslop).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Play mode moves onto the Goal step because it changes the price (all five; unslop and impeccable moved). One Continue (the summary's); "Price & selections" removed; "How pricing works" as a link under the estimate.
- **Open for round 2:** Where do region and server go, and are they merged?
  - Details step (required there): unslop, taste.
  - Details, merged into one "Where you play" select: impeccable (with R-064).
  - Goal step only if they change the price or availability in the catalog rules: uxpro; "any field the estimate endpoint requires": threejs.
- **Status after round 2:** **agreed** (closed in round 2).
- **Agreed position:** Rule: the Goal step holds every field the estimate endpoint (or the catalog's price rules) requires; every other field goes to Details. So region and server go on Details (required there, outside any optional disclosure) unless the estimate requires them, which is verified per game against the API contract and catalog before implementation. How the two fields are presented (merged or labelled separately) follows R-064. Contributors: threejs (rule), uxpro (price-affecting rule), unslop, taste, impeccable. Settled in round 1: play mode on Goal; one Continue; "Price & selections" removed; "How pricing works" as a link under the estimate.
- **Final (after round 3):** **agreed** in round 2; the agreed position above is the final spec.
- **Implementation note (round 3, unslop, taste, threejs; not a reopening):** the fixture catalog marks region and server `stage: "estimate"` and `required: true`, so under this rule they belong on the Goal step (as one select if D13 chooses the merge). Unslop adds that lane, hero, win-rate and timing fields are estimate-stage too and would follow the same rule unless they are optional with a neutral default. Checked against fixture data, not the live catalog.
- **Priority:** P2, P1, P2, P2 → **P1**.
- **Needs backend:** uxpro: no if it maps onto existing fields, otherwise a catalog field change (admin data, not API) for the completion chips. Others: no.
- **Assets:** none.
- **Evidence:** `unslop/screenshots/cfg-1440-00-initial-full.png`, `cfg-1440-00-initial.png`; `design-taste-frontend/screenshots/climb-02…`, `climb-14-phone-first-screen-390.jpg`; `ui-ux-pro-max/screenshots/public-390-static-headless-sheet.png`.

### 5.6 Storefront: packages and purchase review

#### R-063 · Package page rank visual
- **Where:** `/games/:slug/packages/:pack` (e.g. `epic_to_legend`), 1440.
- **Raised by:** TASTE-018 (P2), UXPRO-005 (P2), THREEJS-025 (P2).
- **Problem:** A 450×230 framed panel holds two small emblems and an arrow (Static) or the stair diorama with two unlabelled emblems almost touching and grey tick dots (live); the facts sit in a caption under it. Threejs finds the Static version clearer than the live one.
- **Decisions proposed:** all three: replace with the read-only Rank Ladder at fixed endpoints.
- **Spec summary:** taste: full left-column width, 132 px, directly followed by "What's included", no panel frame, no caption.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** all P2 → **P2**.
- **Needs backend:** no. **Assets:** uxpro A1.
- **Evidence:** `design-taste-frontend/screenshots/package-1440.jpg`, `design-taste-frontend/motion/package-live.jpg`; `ui-ux-pro-max/screenshots/hub-package-item-order-1440-headed-sheet.png`; `threejs/screenshots/static-package-1440-epic-to-legend.jpg`.

#### R-064 · Package form: timezone, region and server fields
- **Where:** `/games/:slug/packages/:pack`, 1440.
- **Raised by:** IMPECCABLE-021 (P2).
- **Problem:** The page is 3,868 px long; a second empty stage frame mid-page (possibly a hidden-pane artefact, but with no placeholder); "Your timezone" is free text; Region and "Server / usual play location" ask the same thing twice.
- **Decisions proposed:** impeccable: fix.
- **Spec summary:** one package visual at the top only; timezone a pre-filled searchable select from `Intl.DateTimeFormat().resolvedOptions().timeZone`; merge region and server into one "Where you play" select grouped by region.
- **Status (round 0):** single-source.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Timezone as a pre-filled searchable select; one package visual at the top only; stored fields unchanged (all five).
- **Open for round 2:** Merge Region and Server now, or label them distinctly until staff edit the catalog?
  - impeccable, unslop, taste, threejs: AGREE to the merge as specified.
  - uxpro: AMEND: they are authored catalog intake fields, so merging needs a staff catalog edit; until then label them "Region" and "Usual server".
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Timezone as a pre-filled searchable select; one package visual at the top; stored fields unchanged.
- **Open for round 3:**
  - Merge region and server now in the frontend, or label them separately until staff edit the catalog? unslop: label "Region" and "Usual server" until the catalog edit; taste: label until the catalog edit, then merge; uxpro: merge now into one "Where you play" select grouped by region; the catalog already links servers to regions, so no catalog or API change (withdrew its interim AMEND); impeccable: label until the catalog edit; threejs: label until the catalog edit.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** Timezone as a pre-filled searchable select; one package visual at the top only; stored fields unchanged. Implementation note from unslop, taste and threejs (round 3): the fixture catalog marks region and server `stage: "estimate"` and `required: true`, so under the closed R-062 rule they belong on the Goal step.
- **Owner decision:** **D13** Region and server: one question or two (`owner-decisions.md` § D13).
- **Priority:** P2 → **P2**.
- **Needs backend:** no (stored fields unchanged). **Assets:** none.
- **Evidence:** `impeccable/screenshots/package-top-1440.jpg`, `package-mid-blank-stage-1440-pane-hidden.jpg`.

#### R-065 · Purchase review dialog: star plurals
- **Where:** package and configurator review dialog, order recaps; all viewports.
- **Raised by:** UXPRO-078 (P2).
- **Problem:** "Goal: Epic II, 1 stars → Mythic, 1 stars". The dialog's structure (what you buy → details → what happens next → terms → sticky champagne total and one primary) is good and kept.
- **Decisions proposed:** uxpro: fix with `Intl.PluralRules`, or the recap format "Epic II ★1 → Mythic ★1".
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Use the rank recap format "Epic II ★1 → Mythic ★1"; where star counts remain in words, pluralise with `Intl.PluralRules`. Contributors: uxpro (UXPRO-078); AGREE from all (unslop and impeccable name the recap format, taste `Intl.PluralRules`).
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/package-review-dialog-1440-pane.jpg`.

### 5.7 Storefront: shop

#### R-066 · Shop cards: placeholder art, number-only tiles, supplier quantity
- **Where:** `/games/:slug/shop` list (and `/shop/:id` price meta); 1440, 768, 390.
- **Raised by:** TASTE-015 (P1), UXPRO-033 (P2), IMPECCABLE-024 (P2). The 768 grid density is in UXPRO-076 (R-032).
- **Problem:** Passes and bundles show a grey "P" logo; diamond packs show a big number on an empty tile, so about half the grid has no picture; "For quantity 0.5" (a supplier multiplier) appears under prices; "Sandbox product · simulated delivery" shows to customers.
- **Decisions proposed:** taste: fix with item renders (A3), never the logo; diamonds by a five-step tier render, keeping the amount as a label. Uxpro: "Price per pack" or nothing, quantity as a "Packs" stepper with the resulting total; tier diamond image (A6) instead of the logo. Impeccable: remove the "For quantity" line from cards (show quantity on the item page only when choosable); passes get a render or the typographic card; the typographic "275 / Diamonds" treatment is good and is the fallback.
- **Spec summary:** see decisions; taste tiles 1:1 with the item at 72% height; uxpro (UXPRO-076) 4:3 media at 768+.
- **Status (round 0):** conflict, with a fixture-suspect part. Taste counts number-only tiles as a problem to replace with renders; impeccable (and unslop §7, without an ID, "honest and readable") keep the typographic amount as good. "For quantity 0.5" and the Sandbox label may come from generated fixture data (impeccable and taste say so); the design point about exposing a supplier quantity stands either way.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Never the "P" logo; the typographic tile ("275 / Diamonds", tabular) is a designed state; remove "For quantity …" from cards; on the item page a "Packs" stepper with the resulting total only when quantity is choosable; the 0.5 value and Sandbox label are fixture data (all five).
- **Open for round 2:** For diamond packs, is the typographic tile the default even when renders exist?
  - Typographic default for diamonds; renders for passes and bundles: unslop, impeccable.
  - Renders replace the tile when the owner supplies them; typographic otherwise: taste, uxpro, threejs.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Never the "P" logo; typographic tile as a designed state; no "For quantity" on cards; a "Packs" stepper on the item page when quantity is choosable; renders lead for passes and bundles.
- **Open for round 3:**
  - When a diamond render exists, does it replace the typographic tile on cards? unslop: no: cards stay typographic; on the item page a supplied render may appear beside the amount; taste: no: typographic default even when renders exist; uxpro: no; impeccable: no; threejs: yes: the render replaces the tile, with the amount as a large tabular label on it.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Never the "P" logo. Diamond-pack cards stay typographic ("275 / Diamonds", tabular) even when renders exist; a supplied render may appear on the item page beside the amount; renders lead for passes and bundles; no "For quantity …" on cards; on the item page a "Packs" stepper with the resulting total only when quantity is choosable. The 0.5 value and Sandbox label are fixture data. Contributors: unslop, impeccable, taste, uxpro, threejs.
- **Priority:** P1, P2, P2 → **P1**.
- **Needs backend:** no.
- **Assets:** taste A3; uxpro A6; impeccable AS-07.
- **Evidence:** `design-taste-frontend/screenshots/shop-1440.jpg`, `shop-1440-mid.jpg`; `ui-ux-pro-max/screenshots/shop-item-1440-headed-gem-scene.jpg`, `sheet-768-static.png`; `impeccable/screenshots/shop-list-1440.jpg`; `unslop/screenshots/shop-d.png` (keep).

#### R-067 · Shop filter-options error shown as the main action
- **Where:** `/games/mobile-legends/shop`, scenario `error`; 1440 (unslop), 768 (taste).
- **Raised by:** UNSLOP-041 (P2), TASTE-039 (P2).
- **Problem:** The server-rendered grid still shows, but a red sentence ("…send support this code: unavailable") and a jade primary "Retry filter options" sit above it.
- **Decisions proposed:** both: fix.
- **Spec summary:** unslop: a quiet inline notice above the filters with a text button, icon only in `--negative`. Taste: the failure inside the Filters control (amber dot on the button; "Filters didn't load" with a secondary "Try again" in the sheet), nothing above the grid, support codes behind "Details".
- **Status (round 0):** agreed (both demote it; placement differs slightly).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/flow-d-shop-error.png`; `design-taste-frontend/screenshots/shop-error-filters-768.jpg`. (Server-side first render ignores scenarios: `environment.md` §5.)

#### R-068 · Shop item 3D gem scene
- **Where:** `/games/:slug/shop/:id` for Diamonds items without art (e.g. `…0101`, 275 Diamonds); all widths.
- **Raised by:** UNSLOP-025 (P2), TASTE-016 (P2), UXPRO-004 (P2), IMPECCABLE-022 (P1), THREEJS-022 (P2).
- **Problem:** Pale low-poly gems that intersect each other and the plinth, lit flat, in an empty box, with "Turn left / Turn right / Reset view" controls nobody needs. Drag holds 60 Hz (taste), so performance is fine; the object reads as a placeholder.
- **Decisions proposed:** all five: remove the item scene and its inspect controls; replace with a still.
- **Spec summary:** unslop: an original diamond-bundle image by tier (A-05) at 320 px, or no image and the typographic amount. Taste: A3 render at 1:1, 480 px; WebGL only if the owner supplies a real mesh. Uxpro: 1:1 A6 image, 480 px, 2× variant, tiers 1/3/5/7 by amount. Impeccable: AS-07 render in a 1:1 frame, four tiers, typographic card fallback. Threejs: one pre-rendered image per tier (A-03) in a 16:10 box, `object-fit: contain`.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised). Round-1 note from threejs (a concession, not an objection): it accepts the 1:1 frame of the other four instead of its 16:10, and re-specifies its asset A-03 as 1:1 masters at 1200×1200 with alpha. All five now agree on a 1:1 frame.
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2, P2, P1, P2 → **P1**.
- **Needs backend:** no.
- **Assets:** unslop A-05; taste A3; uxpro A6; impeccable AS-07; threejs A-03.
- **Evidence:** `unslop/screenshots/sheets/shop-item-and-package-stage.png`, `shopitem-100-d.png`, `shopitem-100-m.png`; `design-taste-frontend/screenshots/shop-item-diamonds-poster-1440.jpg`, `design-taste-frontend/motion/item-live.jpg`, `item-after-drag.jpg`; `ui-ux-pro-max/screenshots/shop-item-1440-headed-gem-scene.jpg`; `impeccable/screenshots/shop-item-275-1440.jpg`, `shop-item-gems-zoom-1440.jpg`; `threejs/screenshots/poster-shop-item-1440-275-diamonds.jpg`, `poster-file-item-crystals-7.jpg`.

#### R-069 · Shop region notice uses champagne
- **Where:** `/games/:slug/shop/:id`, "Check your account region", 1440.
- **Raised by:** IMPECCABLE-023 (P2).
- **Problem:** A champagne outline on a warning; champagne means money.
- **Decisions proposed:** impeccable: fix with the amber caution style and a 16 px info icon.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** The region notice uses the amber caution style with a 16 px info icon; champagne is for money only. Contributors: impeccable (IMPECCABLE-023); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** none cited.

### 5.8 Storefront: accounts

#### R-070 · Account listings without a picture share the key art
- **Where:** `/accounts`, `/games/:slug/accounts`, listing detail; all viewports.
- **Raised by:** UXPRO-034 (P2), IMPECCABLE-025 (P1).
- **Problem:** Every listing shows the same key art (a violet three-character painting); the detail page labels it "Reviewed screenshot 1 of 3". Both reviewers and taste say the fixture serves the same image for every listing; the design has no strong fallback for listings without a screenshot.
- **Decisions proposed:** both: fix the fallback.
- **Spec summary:** a typographic card with the rank emblem (64 px) and tabular hero and skin counts on `surface-2`; never shared key art; never label stand-in art "Reviewed screenshot".
- **Status (round 0):** fixture-suspect (the identical art is fixture data; the fallback design point stands).
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Listings without their own screenshot get a typographic card: the rank emblem at 64 px and tabular hero and skin counts on `surface-2`; never shared key art; never label stand-in art "Reviewed screenshot". All five accept that the identical art is fixture data; the fallback stands. Contributors: uxpro (UXPRO-034), impeccable (IMPECCABLE-025); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2, P1 → **P1**.
- **Needs backend:** no. **Assets:** uxpro A1.
- **Evidence:** `ui-ux-pro-max/screenshots/misc-login-games-accounts-article-404-catalog-sheet.png`; `impeccable/screenshots/accounts-list-1440.jpg`, `account-detail-1440.jpg`.

#### R-071 · Availability alert calls a missing endpoint
- **Where:** `/accounts`, `/games/mobile-legends/accounts`, account details; every viewport.
- **Raised by:** UXPRO-035 (P1), IMPECCABLE-040 (P1, not verified by impeccable; from `environment.md` §5).
- **Problem:** The alert form calls `GET /api/v1/games`, which is not in the API contract (console 404).
- **Decisions proposed:** uxpro: use the existing `/api/v1/catalog/games`. Impeccable: add the endpoint or use the catalog the page already has; hide the form until then.
- **Spec summary:** see decisions.
- **Status (round 0):** agreed (both accept the frontend fix).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P1 → **P1**.
- **Needs backend:** optional: impeccable yes if the current call is kept; uxpro no (use the existing endpoint).
- **Assets:** none.
- **Evidence:** `ui-ux-pro-max/measurements/bulk-results/*.json` (console 404 and overflow results, added by uxpro in round 1) with the script `ui-ux-pro-max/measurements/capture.mjs`; `environment.md` §5.

#### R-072 · Account detail purchase summary: keep
- **Where:** `/games/:slug/accounts/:id`, 1440.
- **Raised by:** TASTE-034 (keep, with a small P2 fix). Unslop §7 (no ID) also keeps the price breakdown.
- **Problem:** none in the summary (gallery left; facts and base + 5% fee = total in champagne, one primary, "Nothing is reserved or charged yet").
- **Decisions proposed:** taste: keep; "Refresh availability & terms" and "Save to favorites" become text buttons in one row under the primary.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source (keep).
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Keep the account detail purchase summary; "Refresh availability & terms" and "Save to favorites" become text buttons in one row under the primary. Contributors: taste (TASTE-034); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** keep → **keep**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/account-detail-1440.jpg`; `unslop/screenshots/account-100-d.png`.

### 5.9 Storefront: news and information pages

#### R-073 · News without art prints "Artwork unavailable"
- **Where:** `/games/:slug/news`, `/games/:slug/news/:article`, 1440 (the fixture serves no article images).
- **Raised by:** UNSLOP-027 (P2), TASTE-014 (P1), IMPECCABLE-026 (P1).
- **Problem:** Large empty cards (an 800 px or 480 px lead card) with a faint "Artwork unavailable" label; the article shows the same slab with a "PLAYORA" caption.
- **Decisions proposed:** unslop: text cards with no image slot; the article omits the hero slot; only a real load failure shows a neutral block with no text. Impeccable: text-led cards (kicker, title 28/18 px, mono date and read time); the featured slot uses the newest article with art. Taste: designed category covers (A4: Patch notes, Guides, Updates) at the card aspect, with the title set over them; remove the caption.
- **Spec summary:** see decisions. All three: never print "Artwork unavailable".
- **Status (round 0):** conflict. Text-only cards (unslop, impeccable) versus designed category covers (taste).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Text-led cards by default (kicker, title, mono date and read time); never print "Artwork unavailable"; remove the caption (all five).
- **Open for round 2:** Allow owner-supplied category covers (A4) at all?
  - taste: A4 covers only if the owner supplies them.
  - unslop, impeccable, threejs: object to category covers; uxpro: text-only cards.
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** No category covers; never "Artwork unavailable"; text-led cards for articles without art (all five; taste withdrew A4).
- **Open for round 3:**
  - When an article is supplied with its own image, does its card show it? unslop: yes, the article's own image at the card aspect; taste: text-only cards; uxpro: text-led cards only; impeccable: no category covers (not addressed for an article's own image); threejs: text-only cards.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** News: never print "Artwork unavailable" and never use category covers; an article supplied with its own image shows it at the card aspect; otherwise a text-led card (kicker, title, mono date and read time); the caption under the article image is removed. Contributors: unslop (article image), impeccable (text-led card), taste, uxpro, threejs.
- **Priority:** P2, P1, P1 → **P1**.
- **Needs backend:** no. **Assets:** taste A4.
- **Evidence:** `unslop/screenshots/news-d.png`, `article-d.png`; `design-taste-frontend/screenshots/news-1440-artwork-unavailable.jpg`, `article-1440.jpg`; `impeccable/screenshots/news-list-1440-artwork-unavailable.jpg`.

#### R-074 · How it works page is a plain document
- **Where:** `/how-it-works`, 1440.
- **Raised by:** TASTE-032 (P2).
- **Problem:** A document of bullet lists.
- **Decisions proposed:** taste: redesign; reuse the three-chapter product story (R-020, unpinned) as the first section, then Paying, Safety and Refunds as two-column rows with 1 px rules; no bullets for single sentences.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** No pinned story; Paying, Safety and Refunds as two-column rows with 1 px rules; no bullets for single sentences (all five).
- **Open for round 2:** What opens the page?
  - The 4-step How buying works track: unslop, uxpro.
  - The ladder plus the four-step track from home: impeccable.
  - The static three-step section (Pick, Track, Done) from home: taste.
  - Not specified beyond "no pinned story": threejs.
- **Status after round 2:** **agreed** (closed in round 2).
- **Agreed position:** How it works opens with the four-step How buying works track (the same as home), then Paying, Safety and Refunds as two-column rows with 1 px rules, no bullets for single sentences, no pinned story. Contributors: unslop and uxpro (opening track), taste (rows; moved from Pick / Track / Done), impeccable (withdrew "ladder plus track"), threejs. All five AGREE.
- **Final (after round 3):** **agreed** in round 2; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/how-it-works-1440.jpg`.

### 5.10 Storefront: customer workspace

#### R-075 · Workspace content column is narrow at 1440
- **Where:** customer `/account`, `/orders`, `/account/wallet`; booster `/booster`, `/booster/wallet`, `/booster/earnings`, `/booster/calendar`; 1440 and 1024.
- **Raised by:** UNSLOP-033 (P2), TASTE-010 (P2), IMPECCABLE-030 (keep).
- **Problem:** Content capped at ≈ 440–720 px and left-aligned beside the side nav, leaving 40–60% of the area empty (taste: 768 reads better with full width and top tabs).
- **Decisions proposed:** unslop: fix: two columns at ≥ 1200 (2/3 "Needs you" then "In progress"; 1/3 wallet summary and recent messages); one 1120 px max width for every workspace page. Taste: redesign: 8/12 main list plus a 4/12 right rail (next session, wallet, help) at ≥ 1280; lists and records full width (max 1120) with equal gutters. Impeccable: keep `/account` and `/account/wallet` ("Needs you" rows lead with the action, one button each; the wallet separates cash, held funds and credit) with polish: name the product in "Pay for order a6626d9d · USD 20.00" and drop "Mobile Legends" as the "In progress" title.
- **Spec summary:** see decisions.
- **Status (round 0):** conflict. Impeccable keeps the overview as it is (polish only) and does not address its width; unslop and taste change the layout. Unslop and taste agree with each other in direction.
- **Correction (round 1, impeccable):** IMPECCABLE-030 was a keep of the *content* ("Needs you" rows, the wallet card), not a position on width. It is compatible with the wider layout, not the opposing side; impeccable agrees with the two-column layout.
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** Two columns with a rail; one max width of 1120 px for every workspace page; impeccable's content polish (name the product in "Pay for order …", no "Mobile Legends" as a row title). Impeccable clarifies IMPECCABLE-030 kept the content and agrees with the wider layout.
- **Open for round 2:** Breakpoint and rail contents.
  - ≥ 1200, 2/3 + 1/3: taste, uxpro, threejs (AGREE with unslop's original), impeccable (8/12 + 4/12).
  - ≥ 1280, 8/12 + 4/12: unslop (now adopting taste's original).
  - Rail: wallet summary, next session, recent messages (unslop); wallet and recent messages (taste); wallet summary and next session (impeccable).
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** Two columns at ≥ 1200, 2/3 + 1/3 (8/12 + 4/12), max width 1120 px (all five; unslop moved back from 1280); impeccable's content polish; each rail block shown only when it has content.
- **Open for round 3:**
  - Does the customer rail include "next session"? unslop: no: customer rail = wallet summary + three recent messages; booster rail = next session + earnings; taste: yes (only if one exists); uxpro: yes; booster pages: next session and pay; impeccable: yes (when any); threejs: yes.
- **Status after round 3 (final):** **agreed** (closed in round 3).
- **Final agreed spec:** Workspace overview: two columns from 1200 (8/12 main + 4/12 rail), one maximum width of 1120 px for every workspace page; customer rail = wallet summary, next session (only when one exists), recent messages; booster rail = next session and pay; each block only when it has content; product names in "Pay for order …" rows and no "Mobile Legends" as a row title. Contributors: unslop, taste, uxpro, impeccable, threejs.
- **Priority:** P2, P2, keep → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/account-d.png`; `design-taste-frontend/screenshots/customer-account-1440.jpg`, `booster-today-1440.jpg`, `booster-calendar-1440.jpg`, `customer-account-768.jpg`; `impeccable/screenshots/account-overview-1440.jpg`, `wallet-1440.jpg`.

#### R-076 · Orders list leads with the game, not the product
- **Where:** `/orders` (customer); 1440, 390.
- **Raised by:** UXPRO-031 (P1), IMPECCABLE-027 (P2). IMPECCABLE-030 (R-075) asks the same of the overview.
- **Problem:** Every card's title is "Mobile Legends"; what was bought ("Legend to Mythic", "514 Diamonds") is small grey meta and the reference repeats.
- **Decisions proposed:** both: fix.
- **Spec summary:** title = order title or product (16/600); second line kind · game · ref (mono); keep the jade next-action line (impeccable: "the best thing on the page"); uxpro: 20 px game icon, status pill, amount right-aligned in Geist Mono.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P2 → **P1**.
- **Needs backend:** maybe (both): add `title` to the order summary if the list payload lacks it.
- **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/customer-390-static-sheet.png`; `impeccable/screenshots/orders-list-1440.jpg`.

#### R-077 · Customer order record header: hex title, repeated status, latest update
- **Where:** `/orders/:id` (e.g. …04 in progress; …07 completed; 5301 and 5304); 1440.
- **Raised by:** UXPRO-032 (P1 for correctness, P2 for layout), IMPECCABLE-028 (P2).
- **Problem:** The h1 is "Order 208636ff" / "Order f188c5f3"; status is stated four times ("Completed" pill, "Finished" chip, "Your order is finished.", the "Done" step; re-checked on 5304); "The goal: Mobile Legends → Mobile Legends" shows the game where ranks belong (verify on real data); "Latest update: Awaiting payment → In queue" sits on an order that is "In progress, 60%" (unchanged on 5304); "Refresh order" floats between the date and "Copy order reference".
- **Decisions proposed:** both: fix.
- **Spec summary:** h1 = product title (uxpro 28 px), ref in a mono meta line with a 24 px copy button; one status pill by the h1; the panel heading states the next action; the step track shows progress without repeating the word; the goal uses the rank recap; "Latest update" = the newest customer-visible event of any kind, with the status chip only for status events; "Refresh" as a 40 px right-aligned ghost icon button.
- **Status (round 0):** agreed. Fixture caveat: uxpro notes the goal line and the event ordering might be fixture data; the design point stands either way.
- **Also from UNSLOP-046 (by unslop's round-1 placement note; UNSLOP-046 stays indexed in R-006):** the customer forecast note uses staff wording ("Delivery forecast needs review: execution or assigned capacity changed. The previous range is retained for reference."), and "Status changed from Awaiting payment to In queue." repeats the chips beside it. Evidence: `unslop/screenshots/fixed-order-d-completed-top.png`, `fixed-order-d-payment-top.png`.
- **Status after round 1:** **reopened**.
- **Round 1:** Agreed at round 0 (h1 = product title, one status, latest update = newest event). Unslop's placement note moves two parts of UNSLOP-046 here: the staff wording in the customer forecast note and the status change stated twice (sentence plus chips).
- **Open for round 2:** Add these to R-077: customer copy "Your booster's schedule changed. We'll confirm a new finish date."; in "Latest update" keep the chips, drop the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip?
  - unslop: proposes the move (placement note).
  - taste: accepted the forecast copy inside R-006.
  - uxpro, impeccable, threejs: not yet answered.
- **Status after round 2:** **agreed** (closed in round 2).
- **Agreed position:** In addition to the round-0 agreed spec (h1 = product title, one status pill, latest update = newest customer-visible event, ref in mono with a copy button): the customer forecast note reads "Your booster's schedule changed. We'll confirm a new finish date."; in "Latest update" keep the From → To chips, drop the duplicate sentence, show the reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. Contributors: unslop (UNSLOP-046 copy parts), uxpro (UXPRO-032), impeccable (IMPECCABLE-028); taste and threejs AGREE.
- **Final (after round 3):** **agreed** in round 2; the agreed position above is the final spec.
- **Priority:** P1, P2 → **P1**.
- **Needs backend:** no (uxpro: the event ordering might be fixture).
- **Assets:** uxpro A1 (recap emblems).
- **Evidence:** `ui-ux-pro-max/screenshots/customer-order-0004-1440-static.jpg`; `impeccable/screenshots/order-record-completed-1440.jpg`.

#### R-078 · Order moment marked played before it is seen
- **Where:** `/orders/a211eed5-…0005/payment` and `/orders/f188c5f3-…0007/progress` on 5304; 1440 (impeccable also 390); headless GPU checks passed (impeccable) and window in front with checks passed (threejs).
- **Raised by:** IMPECCABLE-044 (P1), THREEJS-034 (P1).
- **Problem:** The moment region sits below the fold (y = 1,316 and 1,609 on a 900 px screen); the `playora.moment.*` flag is written within 500 ms of load while `scrollY` is 0 and no canvas exists; a customer who does not scroll never sees it and it never plays again.
- **Decisions proposed:** both: fix if moments stay (superseded by R-079 otherwise).
- **Spec summary:** mark played only after the stage has been at least 50% visible for its full duration, or after Skip.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `impeccable/screenshots/hgpu-moments-script.mjs.txt`, `hgpu-moments-inview-script.mjs.txt`, `hgpu-moment-inview-*.png`; `threejs/screenshots/moment-5304-1440-payment-page-top-moment-below-fold.jpg`, `moment-5304-1440-payment-final-frame-under-receipt.jpg`, `moment-5304-1440-completed-final-frame.jpg`; threejs localStorage polling log (findings).

#### R-079 · Order moments: content and placement
- **Where:** `/orders/:id` request (order 7d8c169a on 5301), payment (…0005 on 5304), completed (…0007 on 5304); 1440 (impeccable also 390).
- **Raised by:** UNSLOP-026 (P2), TASTE-051 (P2), UXPRO-080 (P2), IMPECCABLE-045 (P2), THREEJS-023 (P1), THREEJS-024 (P2).
- **Problem:** All three moments are a 280 px (≈ 21:9) strip of the same snowy castle-bridge painting with a rank emblem; payment and completed differ only by a dashed trail. They sit below the fold and out of context (under the receipt; between the shared chat and the review; on the request record between "No payment is due" and "Order options", pushing actions down). The payment moment animates right under the paid amount. The request moment's Static poster is an empty 1114×280 px box (threejs). 537 baked poster files (29 MB on disk) serve them.
- **Decisions proposed:** unslop: remove; the record's moment is the compact climb ladder in Progress (rank reached so far, or the booster's reported percentage). Taste: replace with a DOM confirmation band at the top of the record (72 px, 3 px jade left border, a 28 px check that draws once over 400 ms, "Payment received" / "Boost completed, Epic V → Mythic" with 32 px emblems, one action), once per order. Uxpro: remove the regions; inside the top status card the check icon scales 0.6 → 1 over 200 ms and the border flashes jade 40% → 0 over 600 ms, with "Payment received. We're assigning a booster." / "Boost completed: Legend V reached." and the rank recap. Impeccable: a status-native moment in the status panel: the step track's "Paid" segment fills over 320 ms with "Paid · USD 48.00" (real amount, no motion on it); for completion the order's own Rank Ladder fills over 600 ms with a 360 ms medallion turn. Threejs: the Rank Ladder "order" variant in the order header for boost orders (request: outline; paid: dashed fill; completed: solid fill and a check), 600 ms on a server-confirmed change only; shop and account orders get a plain status header.
- **Spec summary:** all: no painting, real amounts never animated, the existing played flag kept (fixed per R-078), reduced motion instant.
- **Status (round 0):** conflict. Remove with nothing new (unslop) versus a top confirmation band (taste) versus an animated status card (uxpro) versus a filled step track or ladder in the status panel (impeccable) versus a ladder order variant in the header (threejs).
- **Status after round 1:** **narrowed**.
- **Settled in round 1:** No painting and no separate moment region; the moment lives in the top status card or panel; payment fills the step track's "Paid" segment over 320 ms with the amount static; a completed boost fills the order's own ladder once; played flag per R-078; instant under reduced motion (all five).
- **Open for round 2:** Check icon motion, completion fill duration, and shop/account orders.
  - Check icon: draws in 400 ms (taste); scales 0.6 → 1 over 200 ms (uxpro); 0.8 → 1 over 200 ms (impeccable); none (unslop, threejs).
  - Completion fill: 600 ms (unslop, taste, impeccable, threejs, with a 360 ms medallion turn on Full if 3D ships per impeccable and threejs); 320 ms (uxpro).
  - Shop and account orders: plain status change (unslop); check only (taste); no moment (threejs); not stated (uxpro, impeccable).
- **Status after round 2:** **narrowed** (goes to round 3, the final round).
- **Settled after round 2:** No painting, no separate region; the moment sits in the top status card; payment fills the "Paid" step-track segment over 320 ms with a static amount; a completed boost fills the order's own ladder once over 600 ms, with a 360 ms medallion turn only on Full if 3D ships; played flag per R-078; instant under reduced motion (all five).
- **Open for round 3:**
  - Check icon motion? unslop: appears at the end of the fill, opacity 0 → 1 over 160 ms; taste: scales 0.8 → 1 over 200 ms; uxpro: scales 0.8 → 1 over 200 ms; impeccable: no separate animation; threejs: no separate animation.
  - Shop and account orders? unslop: the step-track fill on payment, then a plain status change on completion; taste: a plain status change with a static check, no fill; uxpro: the check only, no fill; impeccable: their step-track segment fills over 320 ms like any status change; threejs: a plain status change, no moment.
- **Status after round 3 (final):** **owner decision**.
- **Final agreed spec (everything except the owner decision):** No painting and no separate moment region; the moment lives in the top status card; payment fills the "Paid" step-track segment over 320 ms for every order kind, the amount static; a completed boost fills the order's own ladder once over 600 ms, with a 360 ms medallion turn on Full only if 3D ships; played flag per R-078; instant under reduced motion.
- **Owner decision:** **D8** The check mark after an order step completes (`owner-decisions.md` § D8); **D9** What shop and account orders show on completion (`owner-decisions.md` § D9).
- **Priority:** P2, P2, P2, P2, P1, P2 → **P1**.
- **Needs backend:** no (unslop: rank reached only if the progress payload carries it; otherwise the reported percentage).
- **Assets:** impeccable AS-01; threejs A-01; uxpro A1 (recap); unslop and taste none.
- **Evidence:** `unslop/screenshots/sheets/order-moment-request.png`, `moment-7d8c169a-0.png`, `moment-7d8c169a-8.png`, `sheets/order-moments-payment-completed.png`, `moment2-d-payment-*.png`, `moment2-d-completed-*.png`; `design-taste-frontend/motion/hub-moments.json`, `motion/moment-payment-region.jpg`, `motion/moment-completed-region.jpg`, `motion/moment-*-0.png`; `ui-ux-pro-max/screenshots/order-moments-1440-headless-gpu-sheet.png`, `order-moments-1440-headless-gpu.json`; `impeccable/screenshots/hgpu-moment-inview-payment-1440-1200ms.png`, `hgpu-moment-inview-completed-1440-1200ms.png`, `hgpu-moment-inview-completed-390-1200ms.png`; `threejs/screenshots/poster-file-moment-request-wide-EMPTY.jpg`, `order-1440-request-moment-blank-280px.jpg`, `poster-file-moment-payment-mythic-wide.jpg`, `poster-file-moment-completed-glory-wide.jpg`.

#### R-080 · Conversation: "Earlier messages" is a primary button
- **Where:** `/support/:id`, 768.
- **Raised by:** TASTE-042 (P2).
- **Problem:** Primary emphasis on a history control.
- **Decisions proposed:** taste: a quiet centred text button "Show earlier messages" (14 px, muted, underline on hover); primary only for "Send message".
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** "Show earlier messages" as a quiet centred 14 px text button (muted, underline on hover); primary emphasis only for "Send message". Contributors: taste (TASTE-042); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/conversation-768.jpg`.

#### R-081 · Sell-account dialog: labels, errors, dialog or page
- **Where:** `/sell/new?slug=mobile-legends`, step 1; 768 (taste), 1440 (impeccable).
- **Raised by:** TASTE-043 (P2), IMPECCABLE-029 (P2).
- **Problem:** Labels "Hero · 1", "Skin · 1", "Matches · 1"; lower-case vague help ("what is your account highest rank"); on empty submit a top summary lists every field, every field turns red with "This field is required.", and the title gets a second message; the dialog opens automatically over a chooser and is cut off at 900 px.
- **Decisions proposed:** both: fix labels ("Heroes owned", "Skins owned", "Ranked matches played") and sentence-case help. Taste: numeric inputs 12ch wide; focus the first wrong field; a compact count summary ("4 fields need an answer") only with four or more failures; keeps the dialog. Impeccable: make it a full page, not a dialog (three steps and uploads).
- **Spec summary:** see decisions. Taste notes the labels may be authored catalog intake text.
- **Status (round 0):** conflict. Dialog (taste) versus full page (impeccable).
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** The sell flow is a full page at `/sell/new` with a three-step stepper (deep-linkable), not a dialog. Labels "Heroes owned", "Skins owned", "Ranked matches played"; sentence-case help; numeric inputs about 12ch wide; on submit focus the first wrong field, one message per field, and a compact count summary ("4 fields need an answer") only with four or more failures. Contributors: impeccable (full page, IMPECCABLE-029), taste (labels and validation, TASTE-043; taste moved to the page); AGREE from unslop, uxpro, threejs.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no (taste: possibly catalog content, not API). **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/sell-dialog-768.jpg`, `sell-dialog-errors-768.jpg`; `impeccable/screenshots/sell-dialog-step1-1440.jpg`.
### 5.11 Admin

#### R-082 · Admin sidebar hides most modules at 900 px
- **Where:** every admin page; 1440×900 and 1024×768.
- **Raised by:** UXPRO-060 (P1).
- **Problem:** "Suppliers" is cut off behind the "Collapse sidebar" bar; Finance, Refunds, Reports, Jobs, Media, Content, News, Reviews, Submissions, Accounts, Wanted, Alerts and Privacy sit in a hidden inner scroll with no cue. (Unslop §7, without an ID, keeps the admin shell, its sidebar groups and the ⌘K finder.)
- **Decisions proposed:** uxpro: fix.
- **Spec summary:** six collapsible groups (Work, People, Money, Catalog & shop, Content, System) with 32 px headers; only the current group expanded; items 36 px; "Collapse sidebar" as a 32 px icon button in the header; a top/bottom fade when the list overflows; keep ⌘K.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Admin sidebar in six collapsible groups (Work, People, Money, Catalog & shop, Content, System) with 32 px headers; only the current group expanded; 36 px items; "Collapse sidebar" as a 32 px icon button in the header; a top/bottom fade when the list overflows; keep ⌘K. Contributors: uxpro (UXPRO-060); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/admin-overview-1440-static.jpg`, `admin-orders-1440-static.jpg`.

#### R-083 · Admin overview: KPI tiles, lists and links
- **Where:** `/admin` overview (owner), 1440.
- **Raised by:** UNSLOP-037 (P2), TASTE-022 (P2), UXPRO-061 (P1), IMPECCABLE-033 (P2).
- **Problem:** Ten equal tiles mixing queue counts and single orders, labels wrapping to three lines; request and session lists as underlined links inside boxed rows inside panels; "Open the complete order queue" and "Open staff calendars" look like body text; four equal outlined buttons; h1 "Overview" followed by h2 "Operations overview"; "Next confirmed sessions · within the next 24 hours" lists past dates with no relative time. Five tiles with the same title ("Customer withdrawals · Processing") are fixture data (taste, uxpro).
- **Decisions proposed:** all four: fix or redesign into fewer, compact figures.
- **Spec summary:** unslop: one row of four figures ("Orders waiting", "Messages waiting", "Withdrawals to send", "Sessions in the next 24 h") at 32/36 tabular with "oldest 2 h ago", then one "Needs attention" table. Uxpro: four whole-tile-link KPIs (Needs quote, Needs assignment, Payments to check, Withdrawals to send) at 32 px Geist Mono with an age line; two lists of max five rows with "View all"; a rose banner only when background tasks fail. Taste: rows as single links, two boxes deep at most; the five KPI cards become a compact stat strip. Impeccable: drop the h2; one-line labels (full text in `title`), 40 px mono numbers with a sub-line; plain rows with hairlines; jade footer links with an arrow; relative session times.
- **Status (round 0):** agreed (the repeated tile titles are fixture data; the layout point stands).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2, P1, P2 → **P1**.
- **Needs backend:** no (unslop: omit any count the overview data does not provide).
- **Assets:** none.
- **Evidence:** `unslop/screenshots/a-overview-d.png`; `design-taste-frontend/screenshots/admin-overview-1440-bottom.jpg`; `ui-ux-pro-max/screenshots/admin-overview-1440-static.jpg`; `impeccable/screenshots/admin-overview-1440.jpg`, `admin-overview-mid-1440.jpg`, `admin-overview-bottom-1440.jpg`.

#### R-084 · Admin site content editor header
- **Where:** `/admin/content`, 1440.
- **Raised by:** TASTE-036 (P2).
- **Problem:** The page opens on a policy note, an "Editor" select, "← Back to overview", an "Admin workspace" kicker and "Content home", with no clear h1.
- **Decisions proposed:** taste: fix: h1 "Site content" first, the editor select as a segmented control, the note as muted help under it.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** h1 "Site content" first, the editor select as a segmented control, the policy note as muted help under it. Contributors: taste (TASTE-036); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/admin-content-1440.jpg`.

#### R-085 · Admin finance order payments: customer copy, nested cards
- **Where:** `/admin/finance/*` order payments, 1440.
- **Raised by:** IMPECCABLE-034 (P2).
- **Problem:** The queue item reads "Payment information is being reconciled. Contact support if you need help." (customer copy in a staff queue); a select filter where other admin lists use tabs or chips; cards nested inside a card.
- **Decisions proposed:** impeccable: fix: staff copy ("Reconciling · 2 provider payments need review"), filter chips, rows instead of nested cards.
- **Spec summary:** see decisions.
- **Status (round 0):** fixture-suspect. Finance queues are generated from the API contract (`environment.md` §5), so the item copy may come from the fixture; the filter and nesting points are layout.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Filter chips like the other admin lists and rows instead of nested cards; if the queue copy is real (not fixture), staff copy such as "Reconciling · 2 provider payments need review". Contributors: impeccable (IMPECCABLE-034); AGREE from all, each accepting the fixture-suspect status of the copy.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `impeccable/screenshots/admin-finance-payments-1440.jpg`.

#### R-086 · Admin reports filter form
- **Where:** `/admin/reports`, 1440.
- **Raised by:** TASTE-046 (P2).
- **Problem:** Each filter is a full-width row (date inputs ≈ 1,100 px wide); the preview starts below the fold.
- **Decisions proposed:** taste: fix: one 12-column filter bar (Report 3, From 2, To 2, Status 2, Search 3) and "Apply", with the preview table directly under it.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** One 12-column filter bar (Report 3, From 2, To 2, Status 2, Search 3) and "Apply", with the preview table directly under it. Contributors: taste (TASTE-046); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/admin-reports-1440.jpg`.

#### R-087 · Admin catalog: a primary button on every game card
- **Where:** `/admin/catalog`, 1440.
- **Raised by:** UNSLOP-038 (P2), TASTE-019 (P2).
- **Problem:** Six jade "Edit …" buttons (plus "Reload catalogs") on one screen.
- **Decisions proposed:** both: fix: games as a table (Game, slug, state/status, revision, updated); one primary per page at most. Unslop: the whole row is the link; taste: "Edit" as a tonal button and "Reload catalogs" secondary.
- **Spec summary:** see decisions.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/a-catalog-d.png`; `design-taste-frontend/screenshots/admin-catalog-1440.jpg`.

#### R-088 · Admin editor lock on phones
- **Where:** `/admin/shop/:id`, `/admin/catalog` and other editors at 390.
- **Raised by:** UNSLOP-039 (P2), TASTE-045 (P2), UXPRO-063 (P2, "acceptable, keep").
- **Problem:** The banner says "Use a larger screen for editing." but the tabs and fields still render below (unslop) and every card still offers a jade "Edit Mobile Legends" (taste).
- **Decisions proposed:** unslop: fix: below 768 show a read-only summary with the notice, or allow editing and drop the notice; pick one per editor. Taste: fix: the edit buttons become secondary "View" links or are hidden. Uxpro: keep; make the message a full card with an icon and "Open on a computer", and keep read-only lists usable.
- **Spec summary:** see decisions.
- **Status (round 0):** conflict. Uxpro keeps the current lock as acceptable; unslop and taste call the partial lock a fault.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Below 768 every admin editor is read-only: a summary of the record with the notice as a full card (icon, "Editing needs a larger screen. Open on a computer."); no edit tabs or inputs rendered; card "Edit" buttons become secondary "View" links; read-only lists stay usable. Contributors: unslop (UNSLOP-039), taste (TASTE-045), uxpro (UXPRO-063, presentation; uxpro withdrew "acceptable"), impeccable; threejs AGREE with unslop's "no half lock", which this wording satisfies.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2, P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `unslop/screenshots/a-shop-product-m.png`; `design-taste-frontend/screenshots/admin-catalog-editor-lock-390.jpg`; uxpro catalog at 390 (no file named); `impeccable/screenshots/admin-catalog-390-editor-lock.jpg` (cited in R-089).

#### R-089 · Admin lists at 390 are too tall
- **Where:** `/admin/orders` and `/admin/catalog` at 390.
- **Raised by:** IMPECCABLE-037 (P2).
- **Problem:** Each order becomes a seven-row key/value card of ≈ 290 px (2.5 orders per screen); catalog cards have ≈ 32 px inner plus 32 px outer padding.
- **Decisions proposed:** impeccable: fix: a three-line phone row (ref and status pill / customer · product / champagne total · updated); 16 px catalog card padding.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Phone admin order rows in three lines (ref and status pill / customer · product / champagne total · updated); catalog cards with 16 px padding. Contributors: impeccable (IMPECCABLE-037); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `impeccable/screenshots/admin-orders-390.jpg`, `admin-catalog-390-editor-lock.jpg`.

#### R-090 · Admin orders table: keep; people shown as UUID prefixes
- **Where:** `/admin/orders`, `/admin/customers`, `/admin/news`, `/admin/discounts`, `/admin/accounts`, `/admin/shop` (taste); `/admin/orders` (impeccable, uxpro); 1440.
- **Raised by:** TASTE-035 (keep), IMPECCABLE-035 (keep, with one fix), UXPRO-062 (P1).
- **Problem:** The list template (search, Filters, Comfortable/Compact, Columns, sortable dense table, status pills with icons, mono IDs, champagne totals) is the most authored surface (impeccable). But the Customer and Assigned booster columns show 8-character UUID prefixes ("c0ffee00", "5eed9f53"), and the table is a fixed-height inner-scroll box that hides rows 17–24 (uxpro).
- **Decisions proposed:** taste and impeccable: keep the template (taste applies R-014 to the header only). Impeccable and uxpro: fix the identity columns (display name, with email or hash in a keyboard-reachable tooltip). Uxpro: the table grows with the page with a sticky header row and no inner scroll.
- **Spec summary:** see decisions.
- **Status (round 0):** agreed (keep and fix are compatible).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** keep, keep, P1 → **P1**.
- **Needs backend:** maybe: add `customer_name` and `assigned_name` to the admin order summary if it lacks them (uxpro, impeccable).
- **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/admin-orders-1440-static.jpg`; `impeccable/screenshots/admin-orders-1440.jpg`.

#### R-091 · Admin wide tables cut off at 768
- **Where:** `/admin/orders` and other wide tables, 768.
- **Raised by:** UXPRO-077 (P2).
- **Problem:** The Status column is cut off (pills truncated "Awaiting pay…") with no sign that the table scrolls sideways.
- **Decisions proposed:** uxpro: fix: below 1024 switch to a card list (title, status, total, updated), or keep the table with a sticky first column and a right-edge fade; pills never truncate.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** Below 1024 wide admin tables switch to a card list (title, status pill, total, updated); pills never truncate. Contributors: uxpro (UXPRO-077); unslop and taste explicitly choose the card list; impeccable and threejs AGREE.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/sheet-768-static.png`.

#### R-092 · Staff order records: repeated status, stacked wayfinding, tabs below the fold
- **Where:** `/admin/orders/:id` (awaiting payment) and `/booster/orders/:id`; 1440.
- **Raised by:** TASTE-021 (P2), TASTE-044 (P1), IMPECCABLE-036 (P2).
- **Problem:** Admin: a breadcrumb, "← Orders", an "Admin workspace" kicker and the h1, then a repeated "Admin workspace · Order … · Awaiting payment" line; "Awaiting payment" appears in the pill, "Customer's turn", "Waiting for payment.", the sticky bar and the Payment field; "Revision 5" unexplained; customer-voiced panel copy ("You can choose a booster once it's paid"); the Overview tab holds four facts and one button. Booster: "60%" appears four times; the status card fills the first screen so the section tabs start at y ≈ 800 of 900 and a tab click scrolls only ≈ 250 px; the raw key "rank_boost" in the header (see R-093).
- **Decisions proposed:** all three: fix or redesign the record header.
- **Spec summary:** taste: keep the breadcrumb and the h1 with the status pill; delete "← Orders", the kicker and the repeated line; a 72 px header row (title, pill, a 120 px progress bar and "60%"), sticky section tabs under it, the "your turn" card as a 56 px action strip, the latest update moved into Progress; at 1440 the first screen shows at least 400 px of the selected section; Overview as a two-column definition grid. Impeccable: one status pill; staff action copy ("Nothing to do until the customer pays. Check payment"); "Revision 5" moved into the Activity tab.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P1, P2 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/admin-order-record-1440.jpg`, `admin-order-record-1440-tabs.jpg`, `booster-order-record-1440.jpg`, `booster-order-record-progress-tab-1440.jpg`; `impeccable/screenshots/admin-order-record-1440.jpg`, `admin-order-record-tabs-1440.jpg`. (Taste and impeccable note these were reviewed on 8100 and do not depend on event wording.)

### 5.12 Booster

#### R-093 · Booster order cards: raw service key, missing route, links everywhere
- **Where:** `/booster/orders`, `/booster/orders/:id`, `/booster/earnings`, `/booster`; all widths (1440, 390 seen).
- **Raised by:** UNSLOP-036 (P1), TASTE-011 (P1), TASTE-024 (P2), UXPRO-050 (P1), IMPECCABLE-031 (P1).
- **Problem:** Titles show "Mobile Legends · rank_boost" (an internal key); the rank route a booster needs (Legend II ★3 → Mythic) is missing; the title, "Assignment 208636ff" and the pay line ("USD 24.00 agreed net · Agreement accepted") are all underlined jade links, so money is styled as a link.
- **Decisions proposed:** all: fix (taste redesigns the card).
- **Spec summary:** title = the public service name (unslop: "Custom rank boost", fallback "Boost"; taste: fallback a title-cased key) or the route itself (uxpro, impeccable: "Legend II ★3 → Mythic", 16/600); meta line game · play mode · mono assignment ref; status pill; progress bar (taste 4 px, uxpro 6 px with the % label); next session; one whole-card link; pay as plain champagne (mono) text with "agreed" secondary; no inner links.
- **Status (round 0):** agreed.
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P1, P1, P2, P1, P1 → **P1**.
- **Needs backend:** conditional: add `service_name` to booster assignment (and earning) responses if they lack it (unslop, taste, impeccable). Uxpro: no (the route is in the order answers already shown on the record; key → label from the catalog).
- **Assets:** uxpro A1 (20 px inline emblems).
- **Evidence:** `unslop/screenshots/b-earnings-m.png`, `flow-d-booster-order.png`, `sheets/phone-workspaces.png`; `design-taste-frontend/screenshots/booster-orders-1440.jpg`, `booster-earnings-1440.jpg`; `ui-ux-pro-max/screenshots/booster-orders-1440.jpg`, `booster-390-sheet.png`; `impeccable/screenshots/booster-orders-390.jpg`.

#### R-094 · Booster Today layout
- **Where:** `/booster` (Today), 1440.
- **Raised by:** TASTE-023 (P2), UXPRO-052 (P2), IMPECCABLE-032 (P2).
- **Problem:** A 460–620 px column with ≈ 40% of the width empty; "Your next session" is a bulleted list of one item (a six-day range, possibly fixture); a grey "Response needed" pill; "Needs you" items lead with instructions; cards repeat "Mobile Legends" as their title; "All orders" is a text link while "Earnings→" is a button; 12 h and 24 h times in one card.
- **Decisions proposed:** all three: fix.
- **Spec summary:** two columns (uxpro ≥ 1200: "Needs you" 2/3, next session and pay 1/3; impeccable ≥ 1280: needs-you and assigned 7/12, session and pay 5/12); the session as one block (impeccable: date mono 20 px, local time, duration, game ID); remove the bullet; "Response needed" in amber ("your move", taste); items = route title + status + action (uxpro); one link style; one date format (see R-006).
- **Status (round 0):** agreed. Fixture caveat: the six-day session range may be fixture data (impeccable).
- **Status after round 1:** **agreed** (agreed at round 0; not in round 1; no objection raised).
- **Final (after round 3):** **agreed** at round 0; the spec summary above, with any notes on this item, is the final spec.
- **Priority:** P2, P2, P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `design-taste-frontend/screenshots/booster-today-1440.jpg`; uxpro pane screenshot "Today" (no file named); `impeccable/screenshots/booster-today-1440.jpg`, `booster-today-bottom-1440.jpg`.

#### R-095 · Booster calendar: "Remove window" styled as primary
- **Where:** `/booster/calendar`, availability windows; all.
- **Raised by:** UXPRO-051 (P1).
- **Problem:** A destructive action as a solid jade primary, repeated per row.
- **Decisions proposed:** uxpro: fix: a 40 px secondary button with rose text and a confirm popover ("Remove this window? Sessions already confirmed stay."); one primary per screen ("Add availability").
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** "Remove window" becomes a 40 px secondary button with rose text and a confirm popover ("Remove this window? Sessions already confirmed stay."); one primary per screen, "Add availability". Contributors: uxpro (UXPRO-051); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P1 → **P1**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** `ui-ux-pro-max/screenshots/booster-390-sheet.png`.

#### R-096 · Booster wallet and earnings copy
- **Where:** `/booster/wallet`, `/booster/earnings`.
- **Raised by:** UXPRO-053 (P2).
- **Problem:** Accurate but dense copy ("Already excluded from available earnings", "Accepted work earnings enter your wallet after staff approve a separate release.").
- **Decisions proposed:** uxpro: fix: one-line explanations under each number ("Held until your withdrawal is sent"); long rules behind a "How pay works" disclosure.
- **Spec summary:** see decisions.
- **Status (round 0):** single-source.
- **Status after round 1:** **agreed** (closed in round 1).
- **Agreed position:** One-line explanations under each number ("Held until your withdrawal is sent"); long rules behind a "How pay works" disclosure. Contributors: uxpro (UXPRO-053); AGREE from all.
- **Final (after round 3):** **agreed** in round 1; the agreed position above is the final spec.
- **Priority:** P2 → **P2**.
- **Needs backend:** no. **Assets:** none.
- **Evidence:** none cited.

---

## Appendix W · Withdrawn by their reviewer

| Finding | Reviewer | Original claim | Reason for withdrawal | Counted |
|---|---|---|---|---|
| TASTE-004 | taste | At 1024, reload at "How buying works": the progress nav marks "6 Buying" but the stage shows the arrival angel (P1, plausible; `design-taste-frontend/screenshots/story-1024-restored-scroll-wrong-picture.jpg`). | Not reproduced with live rendering (headless GPU, checks passed): reload at the Buying chapter shows the Buying bridge at 1440 and 1024 (`design-taste-frontend/motion/story-buying-after-reload.jpg`, `motion/taste004-1024-after-reload.jpg`). The original capture came from the frozen pane. | No |
| TASTE-037 | taste | On Continue the configurator summary card empties for one capture (P2, plausible; `design-taste-frontend/screenshots/climb-12-continue-blank-summary-1440.jpg`). | Not reproduced (headless GPU, checks passed): sampled every 100 ms after Continue, the summary goes straight from "Updating your estimate…" to "Estimate USD 16.00" with no empty frame (`design-taste-frontend/motion/results/climb.json`, `taste037`). | No |

Other corrections the reviewers made to their own findings, kept in place rather than withdrawn: UXPRO-001 downgraded to P2 after re-measurement; UXPRO-002's performance argument downgraded ("not the main reason"); IMPECCABLE-002 raised to P1 after the live hub pass; IMPECCABLE-014 corrected (the phone stage is live 3D, not only a poster); IMPECCABLE-046 dropped its inverted-window part as a fixture artefact; TASTE CLIMB-10 raised to P1 and CLIMB-8 confirmed after the headless GPU pass.

---
## 6. Coverage gaps

Compiled from each reviewer's coverage table and "not checked" list (unslop §8, taste §6, uxpro §6, impeccable §6 and §7, threejs `summary.md` Coverage and findings §9), compared with the route index in `routes.md` §2. "Inspected" means the reviewer looked at it; uxpro's "captured only" (headless Static capture with automatic status, console and overflow checks, not looked at individually) is listed separately. Route-level only; `routes.md` lists about 2,085 states, and no reviewer claims state-level completeness.

### 6.1 Not checked by any reviewer

**Routes and resources**
- `/games/:slug/services/:service` (legacy redirect) and `/accounts/:id` (redirect): no reviewer reports visiting them.
- `/availability/unsubscribe` with a valid token (unslop checked the no-token state only).
- `/policies/:kind` other than terms, privacy and refunds (unslop inspected terms and refunds; uxpro captured privacy).
- `/sitemap.xml`, `/sitemap-pages.xml`, `/robots.txt`, `/games/:slug/news/sitemap.xml` (`/sitemap.xml` is 503 in this environment; unslop explicitly excluded these).
- `/admin/discounts/requests/:id`, `/admin/?view=audit` (owner-only audit view): not listed by anyone.
- `/booster/support/:id` (redirect or unavailable state): not inspected by anyone (uxpro's 20 captured booster routes may include it; not stated).
- The "Pause scene" control: seen by no one; `routes.md` §14.3 notes it is probably unreachable.

**Dialogs and mutation flows**
- Wallet top-up and withdrawal dialogs (storefront and booster), wallet payment of an order, hosted checkout instructions.
- Account reservation (listing detail).
- Review submission (`/reviews/:id`).
- The action-verification modal for protected actions; recovery codes result; session revoke; privacy requests.
- The configurator "Price & selections" sheet (impeccable proposes removing its button; no one opened it).
- Sell-account dialog steps 2 and 3; the support "new conversation" panel.
- Every admin editor dialog and publish: grant credit, catalog and news publishing, discounts, shop products, submissions.
- Booster progress updates and session proposals.
- Opened by one reviewer only: the package purchase review dialog (uxpro, UXPRO-078) and the authenticator setup dialog (unslop and uxpro).

**Scenario states**
- `notfound` scenario: no one.
- Every booster scenario state (`empty`, `error`, `slow`): no one.
- Admin `slow`: no one. Admin `error`: unslop (orders) only. Admin `empty`: unslop (overview) and uxpro (overview, orders) only.

**Order record**
- The order record at 1024 and 768 was captured by uxpro only and inspected by no one. Moments below 1440: impeccable at 390 only. The request moment was seen by unslop, taste (mount position) and threejs (blank poster), not by uxpro or impeccable.

**Motion, devices and assistive technology**
- Natural trackpad or wheel scrolling by a person: no valid evidence from any reviewer (`environment.md` §11). All scroll evidence is scripted or synthetic (uxpro ran synthetic momentum flicks).
- Safari, Firefox and WebKit; physical phones; screen readers: no reviewer.
- Scroll-video seeking on a phone or in Safari: no reviewer (see §2.2).
- The impeccable detector scan (`impeccable detect`): not run.

### 6.2 Checked by only one reviewer (inspected), and thin spots checked by two

Rows marked "(two)" were inspected by two reviewers; all other rows by one, or by none.

| Route or surface | Inspected by | Notes |
|---|---|---|
| `/games/:slug/reviews` | unslop (all four widths) | uxpro captured only |
| `/terms`, `/policies/refunds` | unslop | uxpro captured terms, privacy, refunds |
| `/availability/unsubscribe` (no token) | unslop | uxpro captured only |
| `/contact` (two) | unslop, taste | uxpro captured only |
| `/games/dota-2` and other all-off placeholder games | none inspected | uxpro captured only |
| `/games/no-such-game` | uxpro | |
| Customer `/favorites`, `/availability`, `/privacy`, `/reviews`, `/reviews/:id`, `/sell/:id` | unslop | uxpro captured only |
| Customer `/account/settings`, `/sessions`, `/recovery`, `/preferences` | unslop (taste opened `/account/security` at 768) | uxpro captured only |
| All 16 fixture order records (11 states, 4 kinds) | unslop (1440, first screen) | others saw 1–4 orders |
| Admin team (boosters, staff), media, alerts, privacy, wanted accounts, jobs, reviews, shop orders, suppliers, coupons, discounts/new, submissions, notifications, calendar, account settings | unslop (1440, 390; 1024/768 first screen) | uxpro captured only |
| Admin detail pages: accounts/:id, reviews/:id, submissions/:id, shop/:id, discounts/:id, finance/wallets/:id, finance/booster-earnings/:id, support/:id | unslop (first screen; section tabs not opened) | uxpro captured only; taste also opened `/admin/news/:id` |
| Admin finance views other than the default | none inspected beyond the default (unslop, taste) and order payments (impeccable) | uxpro captured all 10 views |
| Admin `/admin/reports`, `/admin/support` (two) | unslop, taste | |
| Booster `/booster/earnings/:id`, `/booster/notifications`, `/booster/account/*` | unslop | uxpro captured only |
| Booster `/booster/orders/:id` section tabs (progress, messages) | taste | unslop saw the overview only; sessions section by no one |
| Item scene drag (two) | taste (60 Hz), unslop (turn/drag) | |
| Live package scene (two) | taste, uxpro | |

- **Admin real sign-in UI:** unslop, taste, impeccable and threejs; uxpro used the shortcut only.

### 6.3 Viewport depth

- **1024 × 768:** signed-in pages were checked at first screen only (unslop), captured but mostly not inspected (uxpro inspected six pages), sampled (taste: home, story, hub) or not reached (impeccable, threejs).
- **768 × 1024:** unslop inspected the public pages; taste ran a refinement pass on states and lists (its 768 story posters did not load); uxpro inspected six pages; impeccable ran 768 in headless GPU for the home story and configurator; threejs reached the configurator only.
- **390 × 844:** covered by unslop, uxpro and impeccable for many routes; taste sampled home and the configurator; threejs covered the home, Light posters and the configurator.

### 6.4 Areas each reviewer said it did not cover

- **unslop:** most mutation dialogs (payments, top-up and withdrawal, reservation, review, MFA completion, recovery codes, session revoke, privacy requests, admin publishes and grants, booster progress and session proposals); finance's other nine views; admin detail section tabs; legacy redirects, sitemaps, robots, unsubscribe with a valid token; signed-in pages at 1024 and 768 beyond the first screen; Safari, Firefox, phones, screen readers; motion in the built-in pane (invalid; all motion is headless GPU).
- **taste:** 768 was reached only in the refinement pass (story posters did not load there); 1024 and 390 only sampled; storefront routes not opened: `/accounts`, `/accounts/:id`, `/terms`, `/policies/:kind`, `/availability/unsubscribe`, the account settings pages, `/favorites`, `/availability`, `/privacy`, `/reviews`, `/reviews/:id`, `/sell/new` steps 2–3, `/sell/:id`, `/games/:slug/reviews`, most order states and sections, the review/checkout and verification dialogs; admin routes not opened: team, media, alerts, privacy, account listing detail, wanted, finance sub-views, earnings detail, person wallet, jobs, reviews, shop orders, suppliers, shop product, coupons, discount new/request/record, submissions, notifications, conversation, calendar, account settings; booster: support redirect, notifications, earning detail, account settings; scenario `notfound` and all admin and booster scenarios; 768 scenes in motion; the Pause/Play control. Storefront 5301 and admin 5302 were down for its first 15 minutes.
- **uxpro:** motion in the built-in pane (hidden; headed and headless GPU runs instead); most routes at 768 and 1024 captured but not inspected individually; dialogs other than the package review and authenticator setup; error, empty and slow scenarios only partly (slow not inspected); the request moment and the moments below 1440; admin real-UI sign-in; real devices and screen readers.
- **impeccable:** about 80% of route × state × viewport cells (`/games`, news articles, `/reviews`, policies, info pages, `/accounts`, account settings, favorites, availability, support, notifications, privacy, sell list and records, 404, 37 other admin routes, 13 other booster routes); every scenario state; the configurator Details and Review steps; drag and click on 3D coins; the package and item scenes in motion; natural trackpad scrolling; the detector scan.
- **threejs:** every route without a scene (identity, workspace lists, shop/accounts/news/policies, admin parts 1–2, booster pages) beyond confirming the staff apps have no scene code; 1024 on every route; story with real wheel input and chapter-nav jumps; story effects in motion (embers, snow, lightning); the poster-to-canvas hand-over timing; the home hero at 768; hub portal hover swaps (provisional, from code and Static); configurator drag feel; shop item live inspection; an admin and booster transitions pass.

---

## 7. Needs backend

Every item where a reviewer flags a backend or API change, or makes one conditional. `environment.md` §1 forbids backend, schema and API changes in this work; each of these is a separate request for the owner.

| R item | Change | Who flags it | Condition |
|---|---|---|---|
| R-093 | Add `service_name` to booster assignment and earning responses | UNSLOP-036, TASTE-011, IMPECCABLE-031 | Only if the payloads lack the public service name. Uxpro (UXPRO-050) says no change is needed: the route is already in the order answers and the label can come from the catalog. |
| R-076 | Add `title` (product or order title) to the customer order summary | UXPRO-031, IMPECCABLE-027 | Only if the list payload lacks it (the record page already shows a title). |
| R-090 | Add `customer_name` and `assigned_name` to the admin order summary | UXPRO-062, IMPECCABLE-035 | Only if the summary lacks them. |
| R-071 | Add a `GET /api/v1/games` route | IMPECCABLE-040 | Only if the current frontend call is kept. Both IMPECCABLE-040 and UXPRO-035 prefer the frontend fix (use `/api/v1/catalog/games`), which needs no backend. |
| R-020 | Let the existing estimate endpoint price a climb for a signed-out visitor on the home hero | IMPECCABLE-001 | Only if it does not already; otherwise show no price on home. After round 1 all five show a price only if the endpoint answers signed out. Impeccable's round-1 answer says it already does (unslop's B4 saw "Estimate USD 5.20" signed out), which would make this item unnecessary; not verified here. |
| R-044 | Tell the API owner if the estimate endpoint returns a price for an empty goal | UNSLOP-012 | A report only; the frontend fix needs no backend. |
| R-062 | Catalog field change for completion-window chips | UXPRO-021 | Admin catalog data, not API; only if the chips do not map onto existing fields. |
| R-081 | Sell-dialog labels may be authored catalog intake text | TASTE-043 | Catalog content, not API. |

**Final (after round 3).** No reviewer added a backend request in rounds 1–3. Two notes from the rounds: impeccable states the estimate endpoint already answers signed out (R-020 line above; not verified here), and four reviewers verified against the fixture catalog that merging region and server (owner decision D13) needs no catalog or API change, because servers are already linked to regions (`single_parent`); uxpro keeps separate labels as the safe default in case the live catalog differs. The rows above remain the complete needs-backend list; every one is conditional.

Items explicitly needing no backend although they touch data: R-034 (unslop: counts and prices from catalog responses, else none), R-079 (unslop: rank reached only if the progress payload carries it, else the reported percentage), R-083 (unslop: omit counts the overview data does not provide), R-032 (taste: lowest package price from existing discovery data), R-041 (all five: ranks, divisions and star ranges are in the catalog).

---

## 8. Asset requests index

All asset IDs from the five `assets.md` files. Groups collect requests for the same asset. Status words are the reviewers'.

### 8.1 Rank emblems or medallions (the core identity asset)

| ID | Reviewer | Purpose and use | Type and spec (short) | Status |
|---|---|---|---|---|
| A-04 | unslop | Emblems for the Climb ladder, package cards, featured offers, order and booster progress | One SVG per tier, 48×48 viewBox, ≤ 6 KB, no text; or PNG/WebP with alpha at several sizes. Rights question first; originals: shield family bronze → crowned | required, or confirm rights to the current sprite |
| A6 | taste | The rank ladder and pickers use the existing `ranks-128-tokens.webp` | Rights question; originals: 10 crests 256×256 with alpha, one sprite ≤ 60 KB | rights question, not a generation request |
| A1 | uxpro | Rank ladder (configurator, package, home hero), booster cards and order recaps (20 px) | Official emblems at 64/128/256 px with alpha; owner must confirm Moonton rights in writing | rights confirmation required |
| A1-alt | uxpro | Same as A1 if rights are not confirmed | 10 flat SVG badges, 2 colours, 2 px stroke at 64 px; bronze → champagne-white | only if A1 rights are not confirmed |
| AS-01 | impeccable | Faces of the Rank Ladder medallions and stops (home hero, configurator, package, boosting list, Details strip; 3D textures and CSS sprite) | 10 masters 1024² PNG with alpha; 512²/256² AVIF textures; 176/352 px sprite replacing `ranks-176-v1.webp`; source from the licensed kit, never generate copies | rights check required; original-set fallback with prompt |
| A-01 | threejs | Rank Ladder medallions: home hero, configurator, package, boost order header; idle, current, target, completed states | 10 glTF 2.0 medallions plus 1 neutral; diameter 1.0, thickness 0.16, low-relief face; 2D companions | the signature 3D object |
| A-04 | threejs | Neutral medallion for non-MLBB games | Covered by threejs A-01 (the eleventh, blank-face medallion) | traceability only |

Note: unslop and threejs both use the ID `A-04` for different assets; this register always writes the reviewer with the ID.

### 8.2 Lighting for 3D medallions

| ID | Reviewer | Purpose | Spec | Status |
|---|---|---|---|---|
| AS-02 | impeccable | Believable metal reflections on medallion rims (Full tier only) | Equirectangular 1024×512 HDR/EXR master; shipped as a 128² prefiltered cube or RGBE PNG ≈ 40 KB | fallback: RoomEnvironment |
| A-02 | threejs | Reflections on the medallions | **No asset needed**: `RoomEnvironment` through `PMREMGenerator` at runtime (0 bytes) | listed so nobody commissions an HDR |

These two conflicted at round 0. After round 1 they converge on a review-time decision: threejs (R-018) starts with `RoomEnvironment` and ships the ≈ 40 KB prefiltered HDR only if the rendered medallions look flat in review; impeccable's AS-02 already names `RoomEnvironment` as its fallback. Both apply only if the optional medallions ship.

### 8.3 Hero key visual (still)

| ID | Reviewer | Purpose and use | Art direction (short) | Spec (short) |
|---|---|---|---|---|
| A-01 | unslop | The single bright element: `/` hero full-bleed from 768 up, all tiers | Dark mountain at night, a switchback path with ten lanterns brightening to jade; no people, characters or buildings; "modern Japanese animated film" painted background | 3200×1400 master; AVIF 2880×1260 ≤ 180 KB and smaller crops; WebP fallback |
| A-02 | unslop | Phone recomposition of A-01, `/` hero below 768, above the h1 | Same mountain and lanterns, path climbing vertically | 4:5, 1170×1462 master; AVIF ≤ 90 KB |
| A1 | taste | Hero background (every tier), per-game hub hero, optional dimmed sign-in backdrop | An original armoured champion climbing a broken stone stair toward a jade-lit gate; cinematic, crisp; no known characters, no violet | 5760×3240 (16:9) master; 3 compositions, then per-game versions |
| A5 | taste | Customer sign-in backdrop | No new asset: an A1 crop at 30% opacity; staff portals no art | — |
| A2 (still) | uxpro | `/` hero right column (≥ 1024) and the hub header; replaces the knight portal and story dioramas | Abstract esports arena at night: a glossy dark floor with jade light lines forming a stepped path; no characters, castles or wings | 16:10, 1600×1000 and 3200×2000; phone 4:5 1080×1350 |
| AS-06 | impeccable | Hub header, only if the owner holds rights to official key art | Licensed game key art | 16:9 2400×1350; AVIF ≤ 180 KB at 1800 w; optional |

Impeccable and threejs request no hero scenery (their hero is the Rank Ladder). **Round 1:** taste withdrew A1 and A2 as generated assets (it allows only the game's own licensed key art on the hub, if the owner holds rights); uxpro dropped A2 behind the hub and keeps it only as an optional owner choice; unslop keeps A-01/A-02 only as an optional, character-free backdrop at the owner's choice. Whether any optional backdrop is allowed is open (Q1, ID).

### 8.4 Optional hero clip (time-driven, not scrubbed)

| ID | Reviewer | Length and form | Size target | Ends on |
|---|---|---|---|---|
| A-03 | unslop | 4.0 s, 24 fps, one-shot, static camera; desktop ≥ 1024, fine pointer only | H.264 ≤ 1.2 MB, AV1 ≤ 0.8 MB | a frame identical to A-01, then replaced by the still |
| A2 (clip) | taste | 6.0 s, 24 fps, one-shot, no loop | ≈ 1.2–1.5 MB (AV1 + H.264) | its last frame, equal to the A1 still |
| A2 (loop) | uxpro | 6 s **seamless loop**, slow 5% dolly, visible pause; Full tier only | ≤ 1.2 MB desktop, ≤ 0.6 MB phone | loops |
| AS-09 | impeccable | 6.0 s, 30 fps, one-shot pre-rendered 3D intro, ≥ 768, first visit per session | HEVC ≈ 1–1.5 MB, H.264 ≈ 2–3 MB, phone cut, AV1 when available | a hard cut to the live Rank Ladder hero |
| A-07 | threejs | 3.5 s, 30 fps, one-shot; first visit only | ≈ 2.6 MB desktop / 1.3 MB phone (H.264), AV1 smaller | the Rank Ladder's exact layout, overlaid live |

**Round 1:** every optional clip is now a one-shot ending on the live ladder layout (uxpro moved from its loop; unslop's A-03 now ends on the ladder, not on A-01). Length is open: ≤ 4 s (unslop, threejs), ≤ 5 s (uxpro), 3.5–6 s (taste, no clip by default).

### 8.5 Scroll-scrubbed video, only if the owner overrides the recommendation

| ID | Reviewer | Spec (short) |
|---|---|---|
| A-03b | unslop | 12 s, 30 fps; 1920×1080 H.264 High, keyframe every 6, 4–5 Mbps (≈ 6–7.5 MB); phone 720×1280 ≈ 2.3–3 MB; shot list by scroll percentage over 300vh |
| A7 | taste | ≤ 6 s, 24 fps, 960×540, AV1 + H.264, keyframe every 6, ≤ 2.5 / 3.2 MB; ≥ 1024 only; carries no data |
| A8 | uxpro | 12 s, 30 fps; 1080p AV1 4 Mbps + H.264 6 Mbps, keyframe every 6 (≈ 7 / 9.6 MB); pinned 300vh |

Impeccable ("Not requested": no scroll-story video, image sequence or chapter pictures) and threejs gave no override spec at round 0. **Round 1:** all five now keep one override spec, labelled not recommended; impeccable and threejs merge it from A-03b / A8 (12 s, 1080p, AV1 + H.264, keyframe every 6, phone cut); taste keeps its ≤ 6 s 960×540 A7. Which spec is kept is open (Q2).

### 8.6 Shop item and diamond renders

| ID | Reviewer | Purpose and use | Spec (short) |
|---|---|---|---|
| A-05 | unslop (optional) | Diamonds items without supplier art: item page media slot (320×320) and optionally cards; tiers < 100, < 500, < 2,000, ≥ 2,000 | 960×960 master, transparent or card colour; AVIF/WebP 640 and 320 ≤ 40 KB; original gem shapes |
| A3 | taste | Replace P-logo placeholders, number-only tiles and the crystal scene: shop cards, item hero, featured offers, shop order records (11 items including passes; diamonds in five tiers) | 2048² master with alpha; 1:1 at 960 and 480, ≤ 70 KB |
| A6 | uxpro | Shop cards and item media when a listing has no art; tiers 1/3/5/7 | 1:1, 512 and 1024 px, transparent; ≤ 45 KB |
| AS-07 | impeccable | Item page intro frame; list cards without art (diamond tiers and Pass) | 1:1 1200² PNG with alpha; AVIF 400/800 w ≈ 30/60 KB |
| A-03 | threejs | Item page image box (16:10) and list cards for Diamonds items without art; tiers 1/3/5/7 | 4 images, 1600×1000 master, transparent; AVIF/WebP at 480–1600 w, ≤ 60 KB at 1200 w |

Note: threejs's `A-03` is this render set; unslop's `A-03` is the hero clip (§8.4). Round 1: threejs re-specifies its A-03 as 1:1 masters at 1200×1200 with alpha (R-068). After round 1 the renders are optional for diamond packs and wanted for passes and bundles; whether a render replaces the typographic diamond tile when supplied is open (R-066).

### 8.7 Service card or door imagery (home services row, hub cards)

| ID | Reviewer | Purpose and use | Art direction (short) |
|---|---|---|---|
| A3 | uxpro | Home services cards and hub "Choose a service" cards: Boosting, Shop, Accounts, News | Product objects lit on the brand ground: a stepped light path with two badge silhouettes; generic faceted gems; an abstract profile card; a tablet with a patch-note list |
| AS-03 | impeccable | Boosting door, home and hub | 4:3 1600×1200 render |
| AS-04 | impeccable | Shop door | A small pile of cut blue gems on a matte dark plinth |
| AS-05 | impeccable | Accounts door | A phone showing a generic, original game profile screen |
| A-05 | threejs | Home service rows (4) and hub service cards (4) | Product UI renders or photographs, not illustrations; Boosting = the Rank Ladder itself plus a phone with a rank-up result |

Unslop requests none (hub services as text rows); taste keeps the hub cards' current art. **Round 2:** impeccable withdrew AS-03, AS-04 and AS-05 (R-034: real material only); uxpro A3 and threejs A-05 remain proposed "if approved"; R-034 is open for round 3.

### 8.8 News covers

| ID | Reviewer | Purpose and use | Spec (short) |
|---|---|---|---|
| A4 | taste | Designed covers when an article has no art: news cards, article header, home featured news; the title set over them in HTML | 3 covers (Patch notes, Guides, Updates); 16:9 1600×900 and 800×450, plus 4:5 800×1000; abstract, texture-led |

Unslop and impeccable use text-only cards instead (R-073). **Round 1:** taste keeps A4 only if the owner supplies it; text-led cards are the settled default.

### 8.9 Sign-in art

| ID | Reviewer | Request |
|---|---|---|
| A5 | taste | No new asset; reuse A1 at 30% on the customer sign-in; staff none (also listed in §8.3) |
| A4 | uxpro | None requested; the staff login art is removed |
| AS-08 | impeccable | Optional customer sign-in vignette: three emblems composed in CSS from AS-01; no new file; staff none |

Unslop requests none.

### 8.10 Posters and retired assets

| ID or section | Reviewer | Content |
|---|---|---|
| A-06 | threejs | No poster assets needed after the redesign; the 537 baked poster files (29 MB on disk) can be retired |
| "Removed assets" | unslop | Retire from public pages: story dioramas, depth maps and layer cuts, portal hero/hub pictures, the four hub service thumbnails, the sign-in castle paintings, the sell-section portal art, the order moment pictures (files stay in the repository) |
| "Not requested" | impeccable | No scroll-story video, image sequence or chapter pictures; no replacement for the castle sign-in art |

### 8.11 Asset status after round 2

Where a reviewer withdrew or narrowed a request in rounds 1–2. "Open" means the request depends on an item still open for round 3.

| ID | Reviewer | Asset | Status after round 2 |
|---|---|---|---|
| A-01, A-02 | unslop | Night-mountain hero scene and phone crop | **Withdrawn** (round 2, Q1: no backdrop) |
| A-03 | unslop | Optional hero clip | Optional; now a one-shot ≤ 4 s, desktop ≥ 1024, once per session, ending on the live ladder (Q2; Skip and gating still open) |
| A-03b | unslop | Scroll-scrub override spec | Kept as part of the single merged override spec (12 s, 1080p + 720×1280, AV1 + H.264, keyframe every 6; byte caps open) |
| A-04 | unslop | Rank emblem set | Required (rights question stands) |
| A-05 | unslop | Diamond bundle objects | Optional; renders lead for passes and bundles; whether a render replaces the diamond card tile is open (R-066) |
| A1 | taste | Hero key art | **Withdrawn** (round 1) |
| A2 | taste | Hero clip | Withdrawn as a generated asset (round 1); any clip follows the merged Q2 spec |
| A3 | taste | Shop item renders | Optional, only if the owner supplies them; for passes and bundles (R-066 open on diamonds) |
| A4 | taste | News category covers | **Withdrawn** (round 2, R-073) |
| A5 | taste | Customer sign-in backdrop | **Moot**: no sign-in art (R-010 agreed) |
| A6 | taste | Rank emblems rights question | Stands |
| A7 | taste | ≤ 6 s 960×540 scroll override | **Withdrawn** (round 2, Q2) |
| A1, A1-alt | uxpro | Rank emblems / original badges | Required / fallback (rights question stands) |
| A2 (still) | uxpro | Abstract hero key visual | **Withdrawn** (round 2, Q1: no backdrop) |
| A2 (clip) | uxpro | Hero clip | Changed from a 6 s loop to a one-shot (round 1); now ≤ 4 s per Q2 |
| A3 | uxpro | Four service card illustrations | **Open** (R-034: commissioned images if approved, versus real material only) |
| A4 | uxpro | Staff login art | None requested (unchanged) |
| A6 | uxpro | Diamond pack product images | Optional; R-066 open on diamond cards |
| A8 | uxpro | Scroll-scrub override spec | Kept as part of the single merged override spec |
| AS-01 | impeccable | Rank emblem masters | Required (rights question stands) |
| AS-02 | impeccable | HDR environment map | Only if review finds flat rims; `RoomEnvironment` first (R-018) |
| AS-03, AS-04, AS-05 | impeccable | Service doors: Boosting, Shop, Accounts | **Withdrawn** (round 2, R-034: cards use real material only) |
| AS-06 | impeccable | Licensed game key art | Only as a thumbnail on `/games` and the hub, if licensed; size open (≤ 160×90 versus 114×64) |
| AS-07 | impeccable | Shop item renders (diamond tiers, Pass) | For passes and bundles; R-066 open on diamond cards |
| AS-08 | impeccable | Customer sign-in vignette | **Withdrawn** (round 1, R-010) |
| AS-09 | impeccable | One-shot intro video | Optional; now ≤ 4 s per Q2 |
| A-01 | threejs | Rank medallions (glTF) | Required only if the optional 3D ships; endpoints only (four reviewers) versus every station (taste) is open |
| A-02 | threejs | Environment lighting | No asset (`RoomEnvironment`) |
| A-03 | threejs | Diamond pack renders | Re-specified 1:1 at 1200×1200 with alpha (R-068); R-066 open on diamond cards |
| A-04 | threejs | Neutral medallion | Covered by A-01 |
| A-05 | threejs | Service imagery | **Open** (R-034); threejs still cites AS-03…AS-05, which impeccable withdrew |
| A-06 | threejs | Static posters | None needed |
| A-07 | threejs | Optional hero clip | Optional; now ≤ 4 s per Q2 |

### 8.12 Final asset requests (after round 3)

Every asset still active after the final round, for the asset batch. "Wanted by" names the reviewers whose answers keep the request; the asset IDs are each reviewer's own. Nothing here is to be generated from copyrighted game art.

| # | Asset | IDs | Final status | Spec in brief | Needed by | Wanted by |
|---|---|---|---|---|---|---|
| 1 | **Rank emblem set**, 10 tiers (Warrior to Mythical Immortal) | unslop A-04; taste A6; uxpro A1 (A1-alt fallback); impeccable AS-01 | **Required.** Rights question first: are the current MLBB emblems licensed for commercial use? If yes, export clean high-resolution masters from the licensed source; if no, commission an original set (A1-alt / AS-01 fallback prompt) | Transparent masters (impeccable 1024²; uxpro 64/128/256; unslop SVG 48 viewBox or alpha rasters); a sprite for the 2D ladder; 20–64 px uses | R-041 ladder (configurator, home hero, package, boosting band), R-063, R-035 offers, R-040, R-070 accounts fallback, R-077 recap, R-079 order ladder, R-093 booster cards | all five |
| 2 | **3D endpoint medallions** (optional) | threejs A-01 (with A-04 neutral medallion for non-MLBB games); faces from impeccable AS-01 | **Conditional:** only if the owner approves the optional 3D after a side-by-side review; only the two endpoints render, but every rank can be an endpoint, so all ten plus one neutral are needed | glTF 2.0, diameter 1.0, thickness 0.16, low-relief emblem face; ≤ 130 KB before first render; per-medallion and total caps are owner decision D10 | R-041, R-018, R-020 (home hero) | threejs, impeccable, taste, uxpro, unslop (all accept it as optional) |
| 3 | **Medallion lighting** | impeccable AS-02; threejs A-02 | **Conditional:** none by default (`RoomEnvironment`, 0 bytes); the ≈ 40 KB prefiltered HDR only if the review finds flat rims | 1024×512 HDR/EXR master, shipped ≈ 40 KB | R-018 | threejs, impeccable (and all five on R-018) |
| 4 | **Item renders for passes and bundles**, optionally diamond tiers for the item page | taste A3; uxpro A6; impeccable AS-07; threejs A-03; unslop A-05 | **Optional, if the owner supplies or commissions them.** Diamond-pack cards stay typographic even when renders exist (R-066); a supplied render may appear on the item page beside the amount | 1:1 masters with alpha (threejs A-03 now 1200×1200; impeccable 1200²; taste 2048²); AVIF/WebP ≤ 40–70 KB at card size; no characters, no in-game icons unless licensed | R-066, R-068 (replaces the 3D gem), R-034 (Shop card where a render exists) | all five |
| 5 | **Optional hero intro clip** | unslop A-03; uxpro A2 (clip, now one-shot); impeccable AS-09; threejs A-07 | **Optional; default declined.** If commissioned: one-shot ≤ 4 s, once per session, desktop ≥ 1024, Full tier, fine pointer only, ending on the live ladder's exact layout; never under reduced motion or Save-Data. Skip button is owner decision D11 | Real 3D render of the medallions on the ladder (impeccable, threejs), not zoomed stills; H.264 + AV1; ≈ 1–2.6 MB | R-021, Q2 | unslop, uxpro, impeccable, threejs; taste (withdrew its own A2 but accepts the merged spec) |
| 6 | **Scroll-video override spec** | unslop A-03b; uxpro A8 | **Only if the owner overrides the recommendation** (all five recommend against a scroll story) | 12 s, 1920×1080 plus 720×1280 phone cut, AV1 + H.264, keyframe every 6, caps AV1 ≤ 6 MB, H.264 ≤ 9 MB, phone ≤ 3 MB; bitrates are owner decision D12; carries no ranks, prices or names | R-021 | all five (as the one override spec) |
| 7 | **Licensed game key art thumbnail** | impeccable AS-06 (now a thumbnail) | **Owner-held, only if licensed**; not generated | At most 160×90 (a 16:9 thumbnail, e.g. 114×64), beside the game name on `/games` rows and the hub | R-001, R-037, R-039 | all five |

**Pending an owner decision:**

| Asset | IDs | Depends on | Status |
|---|---|---|---|
| Service-card pictures (Boosting, Shop, Accounts, News) | uxpro A3 | D7 (R-034) | Proposed "if approved" in round 2; in round 3 uxpro itself chose "real material only, no commissioned asset pipeline". If the owner allows commissioned product renders (D7), the only renders named in round 3 are product-true objects (a diamond pile, a pass card, an emblem pair, a generic profile frame); no scenes or characters. |

### 8.13 Appendix: withdrawn or no longer needed assets

Kept for the record; not part of the asset batch.

| IDs | Reviewer | Asset | Withdrawn when, and why |
|---|---|---|---|
| A-01, A-02 | unslop | Night-mountain hero scene and phone crop | Round 2 (Q1): no backdrop |
| A1 | taste | Hero key art (original champion) | Round 1 (R-001, ID): no generated scenery |
| A2 | taste | Generated hero clip | Round 1; a clip, if any, follows the merged spec (row 5 above) |
| A4 | taste | News category covers | Round 2 (R-073): no category covers |
| A5 | taste | Customer sign-in backdrop | Round 1 (R-010): no sign-in art |
| A7 | taste | ≤ 6 s 960×540 scroll override | Round 2 (Q2): merged into the 12 s override spec |
| A2 (still) | uxpro | Abstract arena hero visual | Round 2 (Q1): no backdrop |
| A4 | uxpro | Staff login art | Never requested (art removed) |
| AS-03, AS-04, AS-05 | impeccable | Service doors: Boosting, Shop, Accounts | Round 2 (R-034): real material only |
| AS-08 | impeccable | Customer sign-in vignette | Round 1 (R-010): no sign-in art |
| A-05 | threejs | Service imagery (staged product photos) | Round 3 (R-034): real product material only |
| A-06 | threejs | Static posters | No posters needed after the redesign |
| A-02 | threejs | HDR environment | No asset: `RoomEnvironment` (kept as row 3, conditional) |
| "Removed assets" / "Not requested" | unslop / impeccable | Story dioramas, depth maps, portal and hub pictures, castle sign-in art, sell portal art, moment pictures | Retired from public pages; files stay in the repository |

---

## 9. Counts

### 9.1 Findings per reviewer, by priority

| Reviewer | P0 | P1 | P2 | Keep | Unranked | Withdrawn | Total IDs |
|---|---|---|---|---|---|---|---|
| unslop | 0 | 15 | 29 | 0 | 0 | 0 | 44 |
| taste | 0 | 19 | 37 | 2 | 0 | 2 | 60 (47 TASTE + 13 TASTE CLIMB) |
| uxpro | 1 | 21 | 28 | 0 | 1 | 0 | 51 |
| impeccable | 1 | 17 | 27 | 2 | 0 | 0 | 47 (IMPECCABLE-047 added in round 1) |
| threejs | 1 | 18 | 9 | 1 | 0 | 0 | 29 |
| **All** | **3** | **90** | **130** | **5** | **1** | **2** | **231** |

Notes:
- Taste's P2 count is **37**. Its own table first stated "P2: 36" while listing 37 IDs; taste confirmed the arithmetic error in round 1 and corrected its `summary.md` and `findings.md` §7 to 37. The 37 IDs are TASTE-003, 006, 008, 009, 010, 012, 016–024, 031, 032, 033, 036, 038–043, 045, 046, 048–051 and CLIMB-7, 8, 9, 11, 12, 13. TASTE-034 is counted as keep (it carries a small P2 fix).
- Uxpro's UXPRO-063 ("acceptable, keep") is counted as P2, as the reviewer prioritised it. UXPRO-032 carries P1 and P2; it is counted as P1. UXPRO-038 has no priority.
- 229 findings are placed in R items (IMPECCABLE-047 joins R-041) and 2 (TASTE-004, TASTE-037) in Appendix W.

### 9.2 R items by round-0 status and highest priority

| Status | P0 | P1 | P2 | Keep | Unranked | Total |
|---|---|---|---|---|---|---|
| agreed | 1 | 24 | 12 | 0 | 0 | 37 |
| conflict | 1 | 15 | 6 | 0 | 0 | 22 |
| single-source | 0 | 9 | 23 | 2 | 1 | 35 |
| fixture-suspect | 0 | 1 | 1 | 0 | 0 | 2 |
| **Total** | **2** | **49** | **42** | **2** | **1** | **96** |

- P0 items: R-042 (conflict: a target below the current rank stays selected) and R-047 (agreed: long climbs drop the current rank).
- Owner-question and identity sections (§1–§4): all four classified **conflict** at round 0.

### 9.3 After round 1

63 items were in round 1 (59 R items and Q1, Q2, Q3, ID). Outcomes: **37 R items closed-agreed**; **22 R items and all four sections narrowed**; **no item open** (unchanged). Two agreed items were reopened (R-043 by unslop's AMEND; R-077 by unslop's placement note). Detail: `register-rounds.md`.

| Status after round 1 | P0 | P1 | P2 | Keep | Unranked | Total |
|---|---|---|---|---|---|---|
| agreed (35 agreed at round 0 and not challenged; 37 closed in round 1) | 1 | 33 | 35 | 2 | 1 | 72 |
| narrowed | 1 | 14 | 7 | 0 | 0 | 22 |
| reopened | 0 | 2 | 0 | 0 | 0 | 2 |
| **Total** | **2** | **49** | **42** | **2** | **1** | **96** |

Remaining for round 2: 24 R items (P0 1, P1 16, P2 7) and the four sections, all narrowed.

---

### 9.4 After round 2

28 items were in round 2 (the four sections and 24 R items). Outcomes: **5 R items closed-agreed** (R-043, R-046, R-062, R-074, R-077); **19 R items and all four sections still narrowed**; no item open with its conflict unchanged. No reviewer objected to a settled point or an agreed item. Detail: `register-rounds.md`.

| Status after round 2 | P0 | P1 | P2 | Keep | Unranked | Total |
|---|---|---|---|---|---|---|
| agreed | 1 | 37 | 36 | 2 | 1 | 77 |
| narrowed (to round 3) | 1 | 12 | 6 | 0 | 0 | 19 |
| **Total** | 2 | 49 | 42 | 2 | 1 | 96 |

Remaining for round 3 (final): 19 R items (P0 1, P1 12, P2 6) and Q1, Q2, Q3, ID.

### 9.5 Final (after round 3)

| Final status | P0 | P1 | P2 | Keep | Unranked | Total |
|---|---|---|---|---|---|---|
| agreed | 1 | 42 | 41 | 2 | 1 | 87 |
| owner decision | 1 | 7 | 1 | 0 | 0 | 9 |
| **Total** | **2** | **49** | **42** | **2** | **1** | **96** |

- Agreed per stage: 35 at round 0 (37 less the 2 later reopened), 37 in round 1, 5 in round 2 (including the 2 reopened items), 10 in round 3. Sections: Q1 and ID agreed in round 3; Q2 and Q3 carry owner decisions.
- Round 3 closed 22 of its 39 points; the other 17 points reduce to **13 owner decisions**: D1 (P0), D2–D12 (P1), D13 (P2). Owner-decision items: R-042 (P0); R-018, R-021, R-032, R-034, R-041, R-061, R-079 (P1); R-064 (P2).

---
## 10. Index: finding ID → R item

| Finding ID | Priority | R item | Item title | Status (round 0) | After round 1 / round 2 / final |
|---|---|---|---|---|---|
| UNSLOP-001 | P1 | R-020 | Home: remove the scroll story and define the replacement page | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-002 | P1 | R-022 | Story text and picture out of step | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-003 | P1 | R-023 | Story rests in a double exposure between chapters | agreed | agreed / agreed / **agreed** |
| UNSLOP-004 | P2 | R-024 | Story frame drops and long tasks | agreed | agreed / agreed / **agreed** |
| UNSLOP-005 | P2 | R-039 | Hub hero art repeats the home knight; hub card links | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-007 | P1 | R-046 | The stage is off screen while the target is chosen | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| UNSLOP-008 | P1 | R-058 | Route leaves the painted stair; emblems read as stickers | agreed | agreed / agreed / **agreed** |
| UNSLOP-009 | P1 | R-048 | Emblem size swings with the climb; tiny and soft | agreed | agreed / agreed / **agreed** |
| UNSLOP-010 | P1 | R-051 | Stage pointer input: undiscoverable, mouse only, tiny targets | agreed | agreed / agreed / **agreed** |
| UNSLOP-011 | P2 | R-056 | Loading and live stages differ; the poster flashes back | agreed | agreed / agreed / **agreed** |
| UNSLOP-012 | P1 | R-044 | Continue with no goal skips validation and shows a price | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-013 | P2 | R-043 | An equal or zero-length goal is accepted silently | agreed | reopened / agreed (closed in round 2) / **agreed** |
| UNSLOP-014 | P1 | R-041 | Rank ladder: the replacement for the Climb stage | conflict | narrowed / narrowed (round 3) / **owner decision** (D1, D2, D3) |
| UNSLOP-015 | P1 | R-001 | Generated fantasy imagery across the product | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-016 | P2 | R-034 | Hero and hub hover-driven picture swap (portal) | conflict | narrowed / narrowed (round 3) / **owner decision** (D7) |
| UNSLOP-017 | P2 | R-002 | Jade rim on every picture | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-018 | P1 | R-032 | Home hero composition (desktop, tablet, phone) | conflict | narrowed / narrowed (round 3) / **owner decision** (D4, D5, D6) |
| UNSLOP-019 | P2 | R-035 | Featured offers: badge on every card, repeated disclaimer | agreed | agreed / agreed / **agreed** |
| UNSLOP-020 | P2 | R-036 | Orphan "24/7" under the FAQ heading | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-021 | P2 | R-032 | Home hero composition (desktop, tablet, phone) | conflict | narrowed / narrowed (round 3) / **owner decision** (D4, D5, D6) |
| UNSLOP-022 | P2 | R-037 | Games directory leaves half the row empty | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-024 | P2 | R-040 | Boosting list Climb preview aside and package cards | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-025 | P2 | R-068 | Shop item 3D gem scene | agreed | agreed / agreed / **agreed** |
| UNSLOP-026 | P2 | R-079 | Order moments: content and placement | conflict | narrowed / narrowed (round 3) / **owner decision** (D8, D9) |
| UNSLOP-027 | P2 | R-073 | News without art prints "Artwork unavailable" | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-028 | P2 | R-010 | Sign-in pages: art, card layout, consent order | conflict | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-029 | P1 | R-009 | Programmatic heading focus ring; staff authenticator step hierarchy | agreed | agreed / agreed / **agreed** |
| UNSLOP-030 | P2 | R-038 | Two navigation bars on game pages | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-031 | P2 | R-062 | Configurator page structure | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| UNSLOP-032 | P1 | R-007 | Workspace loading shell: layout shift and signed-out header | agreed | agreed / agreed / **agreed** |
| UNSLOP-033 | P2 | R-075 | Workspace content column is narrow at 1440 | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-034 | P2 | R-004 | Status colour system | conflict | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-035 | P2 | R-016 | Activity rows and the list-row pattern | agreed | agreed / agreed / **agreed** |
| UNSLOP-036 | P1 | R-093 | Booster order cards: raw service key, missing route, links everywhere | agreed | agreed / agreed / **agreed** |
| UNSLOP-037 | P2 | R-083 | Admin overview: KPI tiles, lists and links | agreed | agreed / agreed / **agreed** |
| UNSLOP-038 | P2 | R-087 | Admin catalog: a primary button on every game card | agreed | agreed / agreed / **agreed** |
| UNSLOP-039 | P2 | R-088 | Admin editor lock on phones | conflict | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-040 | P2 | R-013 | Manual Refresh buttons on most pages | single-source | narrowed / narrowed (round 3) / **agreed** |
| UNSLOP-041 | P2 | R-067 | Shop filter-options error shown as the main action | agreed | agreed / agreed / **agreed** |
| UNSLOP-042 | P2 | R-011 | Single-field sign-in error shown twice | agreed | agreed / agreed / **agreed** |
| UNSLOP-043 | P1 | R-008 | Header wallet chip adds cash and credit on small screens | agreed | agreed / agreed / **agreed** |
| UNSLOP-044 | P2 | R-018 | Scene engine after the redesign, and the Animated scenes control | conflict | narrowed / narrowed (round 3) / **owner decision** (D10) |
| UNSLOP-045 | P2 | R-003 | Spacing and radius rhythm | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UNSLOP-046 (date part; its copy parts are carried in R-077) | P2 | R-006 | Date and time formats | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-001 | P1 | R-001 | Generated fantasy imagery across the product | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-002 | P1 | R-020 | Home: remove the scroll story and define the replacement page | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-003 | P2 | R-023 | Story rests in a double exposure between chapters | agreed | agreed / agreed / **agreed** |
| TASTE-004 | withdrawn | Appendix W | Withdrawn by their reviewer | — | — |
| TASTE-005 | P1 | R-027 | Story Climb chapter: tiny, overlapping and duplicated emblems | agreed | agreed / agreed / **agreed** |
| TASTE-006 | P2 | R-027 | Story Climb chapter: tiny, overlapping and duplicated emblems | agreed | agreed / agreed / **agreed** |
| TASTE-007 | P1 | R-032 | Home hero composition (desktop, tablet, phone) | conflict | narrowed / narrowed (round 3) / **owner decision** (D4, D5, D6) |
| TASTE-008 | P2 | R-010 | Sign-in pages: art, card layout, consent order | conflict | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-009 | P2 | R-009 | Programmatic heading focus ring; staff authenticator step hierarchy | agreed | agreed / agreed / **agreed** |
| TASTE-010 | P2 | R-075 | Workspace content column is narrow at 1440 | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-011 | P1 | R-093 | Booster order cards: raw service key, missing route, links everywhere | agreed | agreed / agreed / **agreed** |
| TASTE-012 | P2 | R-015 | Duplicate page and section titles | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-013 | P1 | R-008 | Header wallet chip adds cash and credit on small screens | agreed | agreed / agreed / **agreed** |
| TASTE-014 | P1 | R-073 | News without art prints "Artwork unavailable" | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-015 | P1 | R-066 | Shop cards: placeholder art, number-only tiles, supplier quantity | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-016 | P2 | R-068 | Shop item 3D gem scene | agreed | agreed / agreed / **agreed** |
| TASTE-017 | P2 | R-040 | Boosting list Climb preview aside and package cards | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-018 | P2 | R-063 | Package page rank visual | agreed | agreed / agreed / **agreed** |
| TASTE-019 | P2 | R-087 | Admin catalog: a primary button on every game card | agreed | agreed / agreed / **agreed** |
| TASTE-020 | P2 | R-014 | Workspace and admin h1 at display size | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-021 | P2 | R-092 | Staff order records: repeated status, stacked wayfinding, tabs below the fold | agreed | agreed / agreed / **agreed** |
| TASTE-022 | P2 | R-083 | Admin overview: KPI tiles, lists and links | agreed | agreed / agreed / **agreed** |
| TASTE-023 | P2 | R-094 | Booster Today layout | agreed | agreed / agreed / **agreed** |
| TASTE-024 | P2 | R-093 | Booster order cards: raw service key, missing route, links everywhere | agreed | agreed / agreed / **agreed** |
| TASTE-025 | P1 | R-062 | Configurator page structure | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| TASTE-030 | P1 | R-041 | Rank ladder: the replacement for the Climb stage | conflict | narrowed / narrowed (round 3) / **owner decision** (D1, D2, D3) |
| TASTE-031 | P2 | R-025 | WebGL stages magnify paintings until soft | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-032 | P2 | R-074 | How it works page is a plain document | single-source | narrowed / agreed (closed in round 2) / **agreed** |
| TASTE-033 | P2 | R-039 | Hub hero art repeats the home knight; hub card links | conflict | narrowed / narrowed (round 3) / **agreed** |
| TASTE-034 | keep | R-072 | Account detail purchase summary: keep | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-035 | keep | R-090 | Admin orders table: keep; people shown as UUID prefixes | agreed | agreed / agreed / **agreed** |
| TASTE-036 | P2 | R-084 | Admin site content editor header | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-037 | withdrawn | Appendix W | Withdrawn by their reviewer | — | — |
| TASTE-038 | P2 | R-007 | Workspace loading shell: layout shift and signed-out header | agreed | agreed / agreed / **agreed** |
| TASTE-039 | P2 | R-067 | Shop filter-options error shown as the main action | agreed | agreed / agreed / **agreed** |
| TASTE-040 | P2 | R-017 | Empty and error states of workspace lists | agreed | agreed / agreed / **agreed** |
| TASTE-041 | P2 | R-016 | Activity rows and the list-row pattern | agreed | agreed / agreed / **agreed** |
| TASTE-042 | P2 | R-080 | Conversation: "Earlier messages" is a primary button | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-043 | P2 | R-081 | Sell-account dialog: labels, errors, dialog or page | conflict | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-044 | P1 | R-092 | Staff order records: repeated status, stacked wayfinding, tabs below the fold | agreed | agreed / agreed / **agreed** |
| TASTE-045 | P2 | R-088 | Admin editor lock on phones | conflict | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-046 | P2 | R-086 | Admin reports filter form | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-047 | P1 | R-034 | Hero and hub hover-driven picture swap (portal) | conflict | narrowed / narrowed (round 3) / **owner decision** (D7) |
| TASTE-048 | P2 | R-024 | Story frame drops and long tasks | agreed | agreed / agreed / **agreed** |
| TASTE-049 | P2 | R-025 | WebGL stages magnify paintings until soft | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE-050 | P2 | R-061 | Phone and tablet Climb stage; the bottom estimate bar | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| TASTE-051 | P2 | R-079 | Order moments: content and placement | conflict | narrowed / narrowed (round 3) / **owner decision** (D8, D9) |
| TASTE CLIMB-1 | P1 | R-042 | A target below the current rank stays selected; the stage drops it | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| TASTE CLIMB-2 | P1 | R-042 | A target below the current rank stays selected; the stage drops it | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| TASTE CLIMB-3 | P1 | R-043 | An equal or zero-length goal is accepted silently | agreed | reopened / agreed (closed in round 2) / **agreed** |
| TASTE CLIMB-4 | P1 | R-050 | Same-family and one-step climbs overlap; code-suspected stage defects | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-5 | P1 | R-048 | Emblem size swings with the climb; tiny and soft | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-6 | P1 | R-046 | The stage is off screen while the target is chosen | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| TASTE CLIMB-7 | P2 | R-056 | Loading and live stages differ; the poster flashes back | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-8 | P2 | R-056 | Loading and live stages differ; the poster flashes back | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-9 | P2 | R-060 | The Details step repeats the full stage | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-10 | P1 | R-045 | The live estimate never runs on the Goal step | single-source | agreed (closed in round 1) / agreed / **agreed** |
| TASTE CLIMB-11 | P2 | R-053 | Disabled target tiles repeat their help text | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-12 | P2 | R-058 | Route leaves the painted stair; emblems read as stickers | agreed | agreed / agreed / **agreed** |
| TASTE CLIMB-13 | P2 | R-057 | Every rank change starts a long camera move | agreed | agreed / agreed / **agreed** |
| UXPRO-001 | P2 | R-033 | Hero h1 fades in after the picture | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-002 | P1 | R-020 | Home: remove the scroll story and define the replacement page | conflict | narrowed / narrowed (round 3) / **agreed** |
| UXPRO-003 | P1 | R-034 | Hero and hub hover-driven picture swap (portal) | conflict | narrowed / narrowed (round 3) / **owner decision** (D7) |
| UXPRO-004 | P2 | R-068 | Shop item 3D gem scene | agreed | agreed / agreed / **agreed** |
| UXPRO-005 | P2 | R-063 | Package page rank visual | agreed | agreed / agreed / **agreed** |
| UXPRO-006 | P2 | R-030 | Lazy images draw empty or broken frames | agreed | agreed / agreed / **agreed** |
| UXPRO-007 | P2 | R-029 | Static poster state keeps the dead space | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-010 (= UXPRO CLIMB-1) | P0 | R-042 | A target below the current rank stays selected; the stage drops it | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| UXPRO-011 (= UXPRO CLIMB-2) | P1 | R-047 | Long climbs drop the current rank off the stage | agreed | agreed / agreed / **agreed** |
| UXPRO-012 (= UXPRO CLIMB-3) | P1 | R-048 | Emblem size swings with the climb; tiny and soft | agreed | agreed / agreed / **agreed** |
| UXPRO-013 (= UXPRO CLIMB-4) | P1 | R-049 | The stage shows no names, divisions or stars | agreed | agreed / agreed / **agreed** |
| UXPRO-014 (= UXPRO CLIMB-5) | P1 | R-046 | The stage is off screen while the target is chosen | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| UXPRO-015 (= UXPRO CLIMB-6) | P1 | R-059 | Empty state is 440 px of scenery | agreed | agreed / agreed / **agreed** |
| UXPRO-016 (= UXPRO CLIMB-7) | P2 | R-051 | Stage pointer input: undiscoverable, mouse only, tiny targets | agreed | agreed / agreed / **agreed** |
| UXPRO-017 (= UXPRO CLIMB-8) | P2 | R-055 | Stars field: hidden range, invalid value echoed | agreed | agreed / agreed / **agreed** |
| UXPRO-018 (= UXPRO CLIMB-9) | P2 | R-060 | The Details step repeats the full stage | agreed | agreed / agreed / **agreed** |
| UXPRO-019 (= UXPRO CLIMB-10) | P2 | R-041 | Rank ladder: the replacement for the Climb stage | conflict | narrowed / narrowed (round 3) / **owner decision** (D1, D2, D3) |
| UXPRO-020 | P1 | R-041 | Rank ladder: the replacement for the Climb stage | conflict | narrowed / narrowed (round 3) / **owner decision** (D1, D2, D3) |
| UXPRO-021 | P2 | R-062 | Configurator page structure | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| UXPRO-022 | P2 | R-061 | Phone and tablet Climb stage; the bottom estimate bar | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| UXPRO-030 | P1 | R-004 | Status colour system | conflict | narrowed / narrowed (round 3) / **agreed** |
| UXPRO-031 | P1 | R-076 | Orders list leads with the game, not the product | agreed | agreed / agreed / **agreed** |
| UXPRO-032 | P1 | R-077 | Customer order record header: hex title, repeated status, latest update | agreed | reopened / agreed (closed in round 2) / **agreed** |
| UXPRO-033 | P2 | R-066 | Shop cards: placeholder art, number-only tiles, supplier quantity | conflict | narrowed / narrowed (round 3) / **agreed** |
| UXPRO-034 | P2 | R-070 | Account listings without a picture share the key art | fixture-suspect | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-035 | P1 | R-071 | Availability alert calls a missing endpoint | agreed | agreed / agreed / **agreed** |
| UXPRO-036 | P2 | R-039 | Hub hero art repeats the home knight; hub card links | conflict | narrowed / narrowed (round 3) / **agreed** |
| UXPRO-037 | P1 | R-010 | Sign-in pages: art, card layout, consent order | conflict | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-038 | unranked | R-028 | Light-tier story is a list of posters | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-040 | P2 | R-010 | Sign-in pages: art, card layout, consent order | conflict | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-041 | P2 | R-011 | Single-field sign-in error shown twice | agreed | agreed / agreed / **agreed** |
| UXPRO-042 | P1 | R-009 | Programmatic heading focus ring; staff authenticator step hierarchy | agreed | agreed / agreed / **agreed** |
| UXPRO-050 | P1 | R-093 | Booster order cards: raw service key, missing route, links everywhere | agreed | agreed / agreed / **agreed** |
| UXPRO-051 | P1 | R-095 | Booster calendar: "Remove window" styled as primary | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-052 | P2 | R-094 | Booster Today layout | agreed | agreed / agreed / **agreed** |
| UXPRO-053 | P2 | R-096 | Booster wallet and earnings copy | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-060 | P1 | R-082 | Admin sidebar hides most modules at 900 px | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-061 | P1 | R-083 | Admin overview: KPI tiles, lists and links | agreed | agreed / agreed / **agreed** |
| UXPRO-062 | P1 | R-090 | Admin orders table: keep; people shown as UUID prefixes | agreed | agreed / agreed / **agreed** |
| UXPRO-063 | P2 | R-088 | Admin editor lock on phones | conflict | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-070 | P1 | R-005 | Links styled as body text | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-071 | P2 | R-006 | Date and time formats | conflict | narrowed / narrowed (round 3) / **agreed** |
| UXPRO-072 | P1 | R-018 | Scene engine after the redesign, and the Animated scenes control | conflict | narrowed / narrowed (round 3) / **owner decision** (D10) |
| UXPRO-073 | P2 | R-008 | Header wallet chip adds cash and credit on small screens | agreed | agreed / agreed / **agreed** |
| UXPRO-074 | P2 | R-017 | Empty and error states of workspace lists | agreed | agreed / agreed / **agreed** |
| UXPRO-075 | P2 | R-040 | Boosting list Climb preview aside and package cards | conflict | narrowed / narrowed (round 3) / **agreed** |
| UXPRO-076 | P2 | R-032 | Home hero composition (desktop, tablet, phone) | conflict | narrowed / narrowed (round 3) / **owner decision** (D4, D5, D6) |
| UXPRO-077 | P2 | R-091 | Admin wide tables cut off at 768 | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-078 | P2 | R-065 | Purchase review dialog: star plurals | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-079 | P2 | R-012 | Authenticator setup dialog: inverted action hierarchy | single-source | agreed (closed in round 1) / agreed / **agreed** |
| UXPRO-080 | P2 | R-079 | Order moments: content and placement | conflict | narrowed / narrowed (round 3) / **owner decision** (D8, D9) |
| IMPECCABLE-001 | P1 | R-020 | Home: remove the scroll story and define the replacement page | conflict | narrowed / narrowed (round 3) / **agreed** |
| IMPECCABLE-002 | P1 | R-034 | Hero and hub hover-driven picture swap (portal) | conflict | narrowed / narrowed (round 3) / **owner decision** (D7) |
| IMPECCABLE-003 | P2 | R-010 | Sign-in pages: art, card layout, consent order | conflict | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-004 | P1 | R-046 | The stage is off screen while the target is chosen | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| IMPECCABLE-005 | P0 | R-042 | A target below the current rank stays selected; the stage drops it | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| IMPECCABLE-006 | P1 | R-043 | An equal or zero-length goal is accepted silently | agreed | reopened / agreed (closed in round 2) / **agreed** |
| IMPECCABLE-007 | P1 | R-047 | Long climbs drop the current rank off the stage | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-008 | P1 | R-054 | Two controls share the accessible name "Division" | single-source | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-009 | P2 | R-055 | Stars field: hidden range, invalid value echoed | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-010 | P2 | R-056 | Loading and live stages differ; the poster flashes back | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-011 | P2 | R-056 | Loading and live stages differ; the poster flashes back | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-012 | P1 | R-058 | Route leaves the painted stair; emblems read as stickers | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-013 | P2 | R-053 | Disabled target tiles repeat their help text | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-014 | P1 | R-061 | Phone and tablet Climb stage; the bottom estimate bar | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| IMPECCABLE-015 | P2 | R-050 | Same-family and one-step climbs overlap; code-suspected stage defects | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-016 | P2 | R-010 | Sign-in pages: art, card layout, consent order | conflict | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-017 | P2 | R-009 | Programmatic heading focus ring; staff authenticator step hierarchy | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-018 | P2 | R-035 | Featured offers: badge on every card, repeated disclaimer | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-019 | P2 | R-040 | Boosting list Climb preview aside and package cards | conflict | narrowed / narrowed (round 3) / **agreed** |
| IMPECCABLE-020 | P2 | R-062 | Configurator page structure | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| IMPECCABLE-021 | P2 | R-064 | Package form: timezone, region and server fields | single-source | narrowed / narrowed (round 3) / **owner decision** (D13) |
| IMPECCABLE-022 | P1 | R-068 | Shop item 3D gem scene | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-023 | P2 | R-069 | Shop region notice uses champagne | single-source | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-024 | P2 | R-066 | Shop cards: placeholder art, number-only tiles, supplier quantity | conflict | narrowed / narrowed (round 3) / **agreed** |
| IMPECCABLE-025 | P1 | R-070 | Account listings without a picture share the key art | fixture-suspect | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-026 | P1 | R-073 | News without art prints "Artwork unavailable" | conflict | narrowed / narrowed (round 3) / **agreed** |
| IMPECCABLE-027 | P2 | R-076 | Orders list leads with the game, not the product | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-028 | P2 | R-077 | Customer order record header: hex title, repeated status, latest update | agreed | reopened / agreed (closed in round 2) / **agreed** |
| IMPECCABLE-029 | P2 | R-081 | Sell-account dialog: labels, errors, dialog or page | conflict | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-030 | keep | R-075 | Workspace content column is narrow at 1440 | conflict | narrowed / narrowed (round 3) / **agreed** |
| IMPECCABLE-031 | P1 | R-093 | Booster order cards: raw service key, missing route, links everywhere | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-032 | P2 | R-094 | Booster Today layout | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-033 | P2 | R-083 | Admin overview: KPI tiles, lists and links | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-034 | P2 | R-085 | Admin finance order payments: customer copy, nested cards | fixture-suspect | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-035 | keep | R-090 | Admin orders table: keep; people shown as UUID prefixes | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-036 | P2 | R-092 | Staff order records: repeated status, stacked wayfinding, tabs below the fold | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-037 | P2 | R-089 | Admin lists at 390 are too tall | single-source | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-038 | P2 | R-030 | Lazy images draw empty or broken frames | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-039 | P2 | R-031 | Poster bitmaps carry a baked frame | single-source | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-040 | P1 | R-071 | Availability alert calls a missing endpoint | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-041 | P1 | R-023 | Story rests in a double exposure between chapters | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-042 | P1 | R-026 | Story nav jump: blank stage, clipped heading, wallet chip reload | single-source | agreed (closed in round 1) / agreed / **agreed** |
| IMPECCABLE-043 | P2 | R-024 | Story frame drops and long tasks | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-044 | P1 | R-078 | Order moment marked played before it is seen | agreed | agreed / agreed / **agreed** |
| IMPECCABLE-045 | P2 | R-079 | Order moments: content and placement | conflict | narrowed / narrowed (round 3) / **owner decision** (D8, D9) |
| IMPECCABLE-046 | P2 | R-006 | Date and time formats | conflict | narrowed / narrowed (round 3) / **agreed** |
| IMPECCABLE-047 (ID given in round 1) | P1 | R-041 | Rank ladder: the replacement for the Climb stage | conflict | narrowed / narrowed (round 3) / **owner decision** (D1, D2, D3) |
| THREEJS-001 | P1 | R-020 | Home: remove the scroll story and define the replacement page | conflict | narrowed / narrowed (round 3) / **agreed** |
| THREEJS-002 | P1 | R-001 | Generated fantasy imagery across the product | conflict | narrowed / narrowed (round 3) / **agreed** |
| THREEJS-003 | P1 | R-027 | Story Climb chapter: tiny, overlapping and duplicated emblems | agreed | agreed / agreed / **agreed** |
| THREEJS-004 | P1 | R-032 | Home hero composition (desktop, tablet, phone) | conflict | narrowed / narrowed (round 3) / **owner decision** (D4, D5, D6) |
| THREEJS-010 | P1 | R-021 | Scroll-driven video for the story (owner question 2) | conflict | narrowed / narrowed (round 3) / **owner decision** (D11, D12) |
| THREEJS-011 | P0 | R-047 | Long climbs drop the current rank off the stage | agreed | agreed / agreed / **agreed** |
| THREEJS-012 | P1 | R-052 | Clicking the current emblem sets the target to the current rank | single-source | agreed (closed in round 1) / agreed / **agreed** |
| THREEJS-013 | P1 | R-042 | A target below the current rank stays selected; the stage drops it | conflict | narrowed / narrowed (round 3) / **owner decision** (D1) |
| THREEJS-014 | P1 | R-049 | The stage shows no names, divisions or stars | agreed | agreed / agreed / **agreed** |
| THREEJS-015 | P1 | R-046 | The stage is off screen while the target is chosen | conflict | narrowed / agreed (closed in round 2) / **agreed** |
| THREEJS-016 | P1 | R-048 | Emblem size swings with the climb; tiny and soft | agreed | agreed / agreed / **agreed** |
| THREEJS-017 | P1 | R-051 | Stage pointer input: undiscoverable, mouse only, tiny targets | agreed | agreed / agreed / **agreed** |
| THREEJS-018 | P1 | R-056 | Loading and live stages differ; the poster flashes back | agreed | agreed / agreed / **agreed** |
| THREEJS-019 | P1 | R-060 | The Details step repeats the full stage | agreed | agreed / agreed / **agreed** |
| THREEJS-020 | P1 | R-041 | Rank ladder: the replacement for the Climb stage | conflict | narrowed / narrowed (round 3) / **owner decision** (D1, D2, D3) |
| THREEJS-021 | P2 | R-059 | Empty state is 440 px of scenery | agreed | agreed / agreed / **agreed** |
| THREEJS-022 | P2 | R-068 | Shop item 3D gem scene | agreed | agreed / agreed / **agreed** |
| THREEJS-023 | P1 | R-079 | Order moments: content and placement | conflict | narrowed / narrowed (round 3) / **owner decision** (D8, D9) |
| THREEJS-024 | P2 | R-079 | Order moments: content and placement | conflict | narrowed / narrowed (round 3) / **owner decision** (D8, D9) |
| THREEJS-025 | P2 | R-063 | Package page rank visual | agreed | agreed / agreed / **agreed** |
| THREEJS-026 | P2 | R-040 | Boosting list Climb preview aside and package cards | conflict | narrowed / narrowed (round 3) / **agreed** |
| THREEJS-027 | P2 | R-034 | Hero and hub hover-driven picture swap (portal) | conflict | narrowed / narrowed (round 3) / **owner decision** (D7) |
| THREEJS-028 | P2 | R-018 | Scene engine after the redesign, and the Animated scenes control | conflict | narrowed / narrowed (round 3) / **owner decision** (D10) |
| THREEJS-029 | P2 | R-018 | Scene engine after the redesign, and the Animated scenes control | conflict | narrowed / narrowed (round 3) / **owner decision** (D10) |
| THREEJS-030 | P1 | R-020 | Home: remove the scroll story and define the replacement page | conflict | narrowed / narrowed (round 3) / **agreed** |
| THREEJS-031 | keep | R-019 | No 3D in the staff apps | single-source | agreed (closed in round 1) / agreed / **agreed** |
| THREEJS-032 | P2 | R-024 | Story frame drops and long tasks | agreed | agreed / agreed / **agreed** |
| THREEJS-033 | P1 | R-057 | Every rank change starts a long camera move | agreed | agreed / agreed / **agreed** |
| THREEJS-034 | P1 | R-078 | Order moment marked played before it is seen | agreed | agreed / agreed / **agreed** |

231 finding IDs: 229 in R items and 2 withdrawn. UXPRO CLIMB-1 to CLIMB-10 are aliases of UXPRO-010 to UXPRO-019 and are not separate findings.
