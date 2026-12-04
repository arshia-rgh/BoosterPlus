# Impeccable review: findings (15 November 2026)

Reviewer: impeccable. Host: `impeccable.localhost` (storefront 5301, admin 5302, booster 5303). Source `427ba50f`, production build, fixture API.

## 0. Method and limits (read first)

- **Lens.** The impeccable skill, as critique plus audit. Each surface is judged by its mode:
  - Home and game hub are Persuade.
  - Configurator, checkout, orders, wallet, admin and booster are Operate.
  - News and policies are Read.
- **Degraded run.** The skill wants two isolated assessments (design review plus detector). I did the design review here. Two read-only code mappers ran as sub-agents (Climb code, story code). The deterministic `impeccable detect` scan was **not run**, because the targets are live URLs and the in-page overlay needs a visible pane.
- **The browser pane was hidden for the entire session.** `tabs_context` reported "The Browser pane is currently hidden" from the first check to the last. This session was not open in any window, so `show_pane` could not help. I told the parent twice.
- **Consequences of the hidden pane:**
  - The home story and hero never mounted a WebGL canvas. `.home-story` reported `data-tier="full"`, but there was no `<canvas>`. Per the brief I stopped and reported it.
  - **No live 3D or scroll-driven motion was observed** on the home hero, the story or the game hub. Motion timing, frame drops and jank on those surfaces are **not checked**.
  - The configurator's `ascent` stage and the shop `item` stage did mount live canvases (`data-live="true" data-ready="true"`), and I screenshotted them. Their framing and state evidence is valid. Their animation timing is not.
  - Screenshots in a hidden pane are often **stale**: the frame shown does not match the DOM. I proved this three times by comparing screenshots against `scrollY` and computed styles.
    - Re-applying the same `resize_window` forces a fresh capture. I used that for every capture after 10:27.
    - Every claim below is labelled **DOM-verified** (measured in the page), **seen** (fresh capture) or **code** (from source, not seen on screen).
    - Captures I proved stale are not cited.
- **Viewports.** I used 1440×900 (DPR 2), 1024×768, 768×1024 and 390×844. Coverage per route is in §6. It is partial, and §6 says what was not checked and why.
- **Fixture effects** are named where they matter:
  - "For quantity 0.5" comes from generated supplier data.
  - All account cards share the key art.
  - News items have no art.
  - Admin queues are generated from the contract.
  - "Sandbox product · simulated delivery".
  - "Next 24 hours" sessions with past dates.
  The design consequence of each is still reported where the design handles the case badly.

Screenshots are in `screenshots/`. The seven generated story pictures are in `screenshots/story-art/` at 560 px wide.

---

## 1. Visual identity: verdict **Evolve the shell, replace the imagery world and the role of 3D**

**What is genuinely good and should stay:**
- The dark green-black ground and restrained product chrome.
- Jade reserved for the primary action.
- Champagne for money values.
- The wide grotesk display face with a monospace for figures.
- The rank emblems.
- The plain, data-dense admin orders table.
- The customer "Needs you" list.
- The wallet card.

These read as one competent system. On Operate surfaces the craft is close to good. What fails is precision: repeated status, opaque IDs, boxes inside boxes, and copy in the wrong voice.

**What fails the identity:**
- **The imagery world.** Every large picture is a generic AI fantasy matte painting:
  - a winged armoured angel with a halo (home hero, hub hero, story "main");
  - a gothic castle with a cloaked traveller (all three sign-in pages: customer, admin, booster);
  - heroes running up throne stairs (Boosting);
  - a glowing treasure chest (Shop);
  - a five-hero line-up in a cathedral (Accounts);
  - an island seen from the sky (News);
  - a gate on a snowy bridge (Buying).

  None of these pictures is about the product or about Mobile Legends' own look, which is bright, saturated mobile MOBA, readable at a glance. You could ship them unchanged on any fantasy site. The metaphors are literal (chest = shop) or simply unrelated (island = news; five heroes = accounts, which wrongly suggests the characters are for sale). The Accounts picture brings violet into a green system. The pictures are the single biggest reason the site looks generated rather than authored.
- **The role of 3D.** The 3D is applied as decoration to the wrong things: a slideshow of the paintings, a portal in the hero, an "item" made of matte low-poly gems. The one place where 3D could carry the product, the climb from your rank to your target, is buried as chapter 5 of the story and drawn as stickers on a photograph of stairs.

**Proposed direction: "Ranked".** The product's own vocabulary is the visual identity: the ten rank emblems, divisions, stars, the distance between where you are and where you want to be, and real prices. Build the brand on that.

- **Palette** (keep the base, tighten the roles):
  - Ground: `#07110E`.
  - Raised surfaces: `#0D1C17` (surface-1) and `#12241D` (surface-2, as in use).
  - Hairlines: `#1F3A2F`.
  - Text: `#EEF3EC` primary and `#A9BDB1` secondary (measured in use). Any tertiary text below `#7F968A` must not carry information.
  - Jade `#7FE0A8` (approximate current value) is **only** for the primary action and the selected or active path on the rank ladder. It is never used for body links that are not the next step.
  - Champagne `#E9CF9A` (approximate) is **only** for money. Do not use it for warnings. The region notice on the shop item currently uses a champagne outline.
  - Add **one** functional caution colour, amber `#E6A65A` at 12% fill with a 1 px border, for warnings and invalid-goal states.
  - **No violet.**
  - Rank colour stays inside the emblem art. Never tint UI by rank.
- **Type:**
  - Keep the current wide grotesk for display: H1 56–72 px desktop, 36–40 px phone, tracking −0.02em.
  - Keep the same family for UI at 14/16 px.
  - Keep the monospace with tabular figures for every number: prices, stars, divisions, counts, IDs.
  - Never drop the body size below 14 px. Story body copy is currently about 13 px at 1440.
- **Imagery** (in priority order):
  1. The real rank emblems, used large.
  2. Product renders that show the thing bought: diamonds, a pass, an account profile screenshot taken from the listing itself.
  3. Real UI: the order timeline, a chat with a booster.

  No people or creatures, no castles, no landscapes. Sign-in pages for staff get no art at all. Customer sign-in gets at most one quiet emblem composition.
- **Motion language.** Motion explains rank distance and state. It never decorates.
  - Routine changes: 150–200 ms.
  - The ladder fill when the goal changes: 320 ms.
  - The single authored moment is the hero ladder settling on first view: 600 ms, once.
  - Easing `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals. Exits run at 0.7× the duration.
  - Nothing moves near money.
  - With reduced motion the ladder state changes instantly, with no fade.
- **Role of 3D.** One data-driven 3D object family: the **emblem medallions** on a **rank ladder**. It appears in the home hero (interactive Climb), on the configurator Goal step and on the package page.
  - No WebGL scroll story, no portal and no 3D gem item.
  - Everything else is HTML, CSS and pictures.

  Details are in §2 and §4.

---

## 2. Owner item 1: the storyline and the 3D

### What is wrong

1. **There is no story.** The six chapters are the sitemap read aloud, one link per chapter:
   - Boosting, "Pick a fixed package, or build a custom climb…";
   - Shop, "Diamonds, passes and other items for your account. Each item says how it is delivered.";
   - Accounts, "Each account is listed with its own screenshots and video.";
   - News, "Patch notes and guides from the PLAYORA team.";
   - Climb;
   - Buying.

   There is no tension, no promise and no payoff. A visitor scrolls about six screens (the home page is 7,099 px tall at 1440 and 7,614 px at 390) to learn what the four links in the hero already said. **DOM-verified** copy and heights.
2. **The pictures carry the story, and the pictures are wrong.** See §1. They are unrelated to the chapters' meaning. The camera move between them is a flat zoom and crossfade: the 14 November record says in-flight parallax was removed to hide seams. So the "3D" is effectively a slideshow, at a cost of 0.40–0.65 MB of layer cuts plus 61–95 MB of decoded GPU textures (**code**, from the story mapper's sum of `assets.ts`).
3. **Text and scene are out of sync** (**code**):
   - The chapter text switches at 60% of the viewport.
   - The flight runs while the heading moves from 85% to 45%.
   - The arrival effect fires at t ≥ 0.9.
   - The handoff hard-snaps at t ≥ 0.999.

   Readers see the picture change before or after the words that explain it.
4. **Fragile streaming** (**code**, not seen because the pane was hidden):
   - Jumping with the chapter nav or "Skip the story", or a fast flick, releases the current pictures before the new ones load, so the stage renders nothing.
   - Scrolling back through the 0.98–0.85 band leaves the stage empty, then the picture pops in mid-dissolve.
   - Re-attaching after the hero shows an empty canvas while the layers decode.
   - A late texture upload can drop the page to Light mid-story. The Light posters were never fetched, so the stage goes blank and then pops.
5. **Phones and tablets get a different, weaker product.** Below 1024 px the story is a stacked list of seven poster images with captions (**seen** at 390). The images sit above their own headings with nothing grouping them, so they read as the end of the previous chapter. The custom `data-srcset` lazy loader leaves 224 px empty frames until JavaScript fills them (**DOM-verified**: `chapter-buying` image with no `src`).
6. **The only meaningful part is buried.** The Climb chapter (pick current and target rank) is the one moment that could show the product. It is chapter 5, so most visitors never reach it. Its Static form, two small plates jammed together with no path, is the weakest rendering of it on the site (**seen**, `home-story-static-climb-emblems-zoom-1440.jpg`).
7. **The posters have a rounded frame baked into the bitmap** (`poster-story-climb-768-baked-frame.jpg`). With `object-fit: cover` that frame is cropped into partial borders inside the real CSS frame.

### What should replace it

**Remove the scroll storyline and the hero portal entirely.** Replace them with one **interactive Climb hero** and a short, plain page (IMPECCABLE-001).

**Home, ≥ 1024 px:**
- **Hero, one screen.**
  - Left column, 5/12 width:
    - H1, 2 lines max: "Climb to the rank you want." (copy to be decided by the owner).
    - One sentence: "Pick your rank and your goal. See the climb and the estimate before you pay."
    - Primary button "Build this climb" (jade).
    - Secondary text link "Browse fixed packages".
  - Right, 7/12: **the Rank Ladder** (§4 specification), 560–640 px tall. Ten real emblems run along a gently rising arc. Two pickers are attached to it: "You are" (current) and "Goal" (target).
  - The ladder fills from current to target. Under it, in mono: "Epic V → Legend I · 6 divisions". If the existing estimate endpoint can price without sign-in, add "Estimate from USD __". Otherwise show no price; see "needs backend" in IMPECCABLE-001.
- **Services row:** four plain "doors" (Boosting, Shop, Accounts, News), each a 4:3 product-true picture (assets AS-03 to AS-05) with a title, one line and an arrow. No 3D, no hover crossfade.
- **"How buying works"**: keep the existing 4-step node track. It is good. Keep the payment line under it.
- Featured offers, reviews, FAQ: as now, with the fixes in IMPECCABLE-030/031.

**Phone, < 768:**
- Same order.
- The hero ladder becomes a vertical rail of 10 emblems at 40 px, two selects above it, and the button below it.
- Same Light-tier rendering (CSS plus emblem sprite) as the configurator.
- No WebGL on phones.

**Motion:**
- On first view the ladder fills once from the default current rank to the default target: 600 ms, `cubic-bezier(0.16, 1, 0.3, 1)`.
- After that, a goal change animates the fill over 320 ms and the target emblem scales from 0.94 to 1 over 200 ms.
- Nothing is scroll-driven. Nothing loops, so no Pause control is needed.
- With reduced motion the changes are instant.

---

## 3. Owner item 2: scroll-driven video, measured

### My measurements (this Mac, 15 November)

**Method:**
- I built the story's own seven pictures into a 10 s, 300-frame, 30 fps "push in + crossfade" sequence and encoded it with Apple VideoToolbox through `AVAssetWriter`: HEVC and H.264, with keyframe intervals of 1, 8 and 30 and quality 0.3–0.6.
- I also encoded an AVIF image sequence at 1600 w with `avifenc`.
- Scratch files, not deliverables: `scratchpad/video/`. Visual crops: `screenshots/crop-hevc-1920x1080-k8-q0.3.png` and `…q0.45.png`.

**Caveat.** This content is two stills with a slow zoom, so it compresses well. A real rendered fly-through, with parallax, particles and lighting change, typically costs 1.5–2.5× more at the same quality. I give both.

**HEVC and H.264 encodes (10 s, 300 frames, 30 fps):**

| Encode | Bytes measured | Realistic fly-through estimate |
|---|---|---|
| HEVC 1920×1080, all-intra (every frame a keyframe) q0.6 | 32.3 MB | 48–80 MB |
| H.264 1920×1080, all-intra q0.6 | 39.4 MB | 60–100 MB |
| HEVC 1920×1080, keyframe every 8, q0.6 | 7.5 MB | 11–19 MB |
| HEVC 1920×1080, keyframe every 8, q0.45 (clean) | 2.9 MB | 4.3–7.2 MB |
| HEVC 1920×1080, keyframe every 8, q0.3 (slightly soft) | 1.5 MB | 2.3–3.8 MB |
| HEVC 1920×1080, keyframe every 30, q0.6 | 5.9 MB | 8.9–15 MB |
| H.264 1920×1080, keyframe every 8, q0.45 | 6.2 MB | 9–15 MB |
| H.264 1920×1080, keyframe every 8, q0.3 | 3.3 MB | 5–8 MB |
| HEVC 720×1280 portrait, keyframe every 8, q0.45 | 1.5 MB | 2.2–3.7 MB |
| H.264 720×1280 portrait, keyframe every 8, q0.45 | 3.1 MB | 4.6–7.7 MB |
| HEVC 2560×1440, keyframe every 8, q0.6 | 9.8 MB | 15–25 MB |

**AVIF image sequence (1600 w, q35):** about 40 KB per frame. 75 frames (7.5 fps of scroll positions) is about 3.0 MB; 150 frames is about 6 MB. At q55 it is about 99 KB per frame, so 75 frames is about 7.4 MB.

**Not encoded here:** AV1 (no encoder on this machine). Industry experience puts AV1 at 30–40% below HEVC at equal quality, which would be about 1–2 MB for the clean 1080p cut.

**Seeking:**
- Not measured. My scrub test page (`scratchpad/video/scrub.html`) needs a visible pane.
- The 14 November record measured 9–13 ms per seek at DPR 1 and 26–36 ms at DPR 2 with keyframe interval 30, which is over a 16.7 ms frame.
- With a keyframe every 8, the worst-case decode chain is 8 frames instead of 30, so expect about a third of that. That is still unproven on the target devices.

### Comparison

**Current WebGL layered dioramas:**
- Bytes on desktop: 0.40 MB at DPR 1, 0.65 MB at DPR 2, plus 61–95 MB of GPU texture memory (code).
- Quality: sharp stills, but the motion is a flat zoom and crossfade with no parallax.
- Phone: not run; posters instead.
- Accessibility: needs a Static path, which exists.
- Loading: streaming windows, blank frames on jumps and pops on scroll back (code).
- Data-driven ranks: yes, only in the Climb chapter.

**Scroll-scrubbed video (HEVC, keyframe every 8, plus H.264 or AV1 fallback):**
- Bytes on desktop: 1.5–3 MB measured, 2.3–7 MB realistic, per 10 s. A full six-chapter story at about 4 s per chapter is 24 s, so 2.4×.
- Quality: cinematic and true camera motion, if the source footage is real 3D.
- Phone: a separate 720×1280 cut of 1.5–3.7 MB. iOS scrubbing by `currentTime` is uneven, and Low Power Mode blocks autoplay.
- Accessibility: needs a poster per chapter, plus Pause or no motion for reduced motion.
- Loading: must download before scrubbing is smooth. Without that, keyframe snapping on Firefox and older Safari.
- Data-driven ranks: no. A video cannot show the visitor's ranks.

**Image sequence on canvas (AVIF):**
- Bytes on desktop: 3–6 MB for 75–150 frames.
- Quality: sharp per frame, but steppy unless frames are dense.
- Phone: still 2–3 MB on a phone.
- Accessibility: same as video.
- Loading: decoding costs about 10–20 ms per frame unless pre-decoded, and needs memory budgeting.
- Data-driven ranks: no.

**Video plus canvas overlay (emblems drawn over the video):**
- Bytes and quality: as video, plus about 45 KB of emblem sprite.
- Phone: as video.
- Accessibility: as video.
- Loading: overlay registration must track the camera path frame by frame, which is fragile.
- Data-driven ranks: yes, but they float over footage. The current "stickers on a photo" problem, in motion.

**Hybrid: video intro, then a live scene:**
- Bytes: 1–2 MB for a 5–6 s one-shot plus the live scene.
- Quality: one cinematic moment, then a real interactive object.
- Phone: plays muted inline if allowed. Show the poster otherwise.
- Accessibility: one-shot, skippable, poster under reduced motion.
- Loading: a cold first paint is still a poster.
- Data-driven ranks: yes, after the intro.

**No 3D story (recommended):**
- Bytes: about 90–200 KB of emblem sprite plus the ladder scene.
- Quality: the product, at full sharpness.
- Phone: the same component on every device.
- Accessibility: simplest and best.
- Loading: nothing to stream.
- Data-driven ranks: yes, everywhere.

### Recommendation

**Do not build a scroll-driven storyline: not in video, not in WebGL, not as an image sequence.** A scroll-scrubbed story can only make the current problem expensive. A story with nothing to say becomes 2.5–17 MB (my measurement range for a 24 s story) of footage that cannot show a single real rank or price, and that phones download over cellular.

The 14 November rejection was right about size and data-driven ranks. With a keyframe every 8 frames, size is no longer the blocker: about 1.5–3 MB per 10 s in HEVC. What rules video out is **content**, plus the **mobile scrubbing behaviour**.

If the owner wants one cinematic brand moment, the only form I would accept is the **hybrid**:
- A **one-shot 5–6 s intro**, not scroll-linked, that plays once, muted and inline, ending on the exact first frame of the live Rank Ladder.
- HEVC 1080p at about 1–1.5 MB, H.264 fallback at about 2–3 MB, a 720×1280 phone cut and an AV1 variant when the encoder is available.
- Skip button.
- Under reduced motion or Save-Data, show the poster only.

The shot list is in `assets.md` AS-09. It is optional and needs a new owner budget decision.

---

## 3a. Coverage note for the owner items

Item 1 is §2. Item 2 is §3. Item 3 is §4: every Climb bug, with steps, viewport and browser (the built-in Chromium pane, hidden; live ascent canvas mounted), then the specification.

---

## 4. Owner item 3: the configurator Climb (rank stage)

Route: `/games/mobile-legends/boosting/custom`, Goal step. Browser: the Claude built-in browser (Chromium); pane hidden. The `ascent` stage mounted a live WebGL canvas (`data-live="true" data-ready="true"`), and I verified that before every capture.

### Reproduced bugs

**IMPECCABLE-004: the picker and the picture are never on screen together. Seen and DOM-verified. P1.**
- **Viewport:** 1440×900; also true at 1024×768 and 768×1024.
- **Steps:**
  1. Open the route.
  2. Choose Starting rank "Epic".
  3. Measure: the stage is at y = 535–975 and the target rank grid at y = 1,483–1,753.
- **Problem:** the vertical span is 1,218 px against a 900 px viewport, and the stage is `position: relative`, not sticky. Whenever you pick a target, the visual that reacts is off screen. Every target change is invisible.
- **Evidence:** `config-goal-rankgrids-1440.jpg`, `config-target-grid-disabled-1440.jpg`.

**IMPECCABLE-005: a target below the current rank is kept, drawn as a downhill climb and announced as valid. Seen and DOM-verified. P0.**
- **Viewport:** 1440×900.
- **Steps:**
  1. Starting rank Epic.
  2. Target Mythic.
  3. Change Starting rank to Mythical Glory.
- **Result:**
  - The target radio "Mythic" stays checked: `targetChecked: ["6"]`.
  - There is no inline error.
  - The price summary's live region reads "From Mythical Glory to Mythic. Choose your goal…".
  - The live 3D camera frames only Mythical Glory mid-path. The Mythic coin is pushed into the bottom-left corner and cut off by the frame.
  - The CSS poster (the Static tier) instead shows both plates with grey "ghost" dashes, so the two tiers disagree about the same state.
- **Evidence:** `climb-glory-to-mythic-1440.jpg`, `climb-glory-to-mythic-zoom-1440.jpg`.

**IMPECCABLE-006: an equal goal is accepted silently. DOM-verified. P1.**
- **Steps:**
  1. Starting rank Epic (division V).
  2. Target Epic (division V by default).
- **Result:** the summary announces "From Epic V to Epic V." There is no error until the price request, and nothing in the stage says the goal is empty.

**IMPECCABLE-007: long climbs shrink the goal to a speck and hide every rank in between. Seen. P1.**
- **Viewport:** 1440×900.
- **Steps:** Epic V → Mythical Immortal.
- **Result:**
  - The camera pulls back to the whole picture.
  - The target coin is about 16 CSS px at the top of the frame.
  - The current coin sits on the bottom edge.
  - No intermediate rank is shown or labelled: Legend, Mythic, Honor and Glory are missing.
  - The thing the customer is paying for, the distance, is unreadable.
- **Evidence:** `climb-epicV-immortal-1440.jpg`, `climb-epicV-immortal-zoom-1440.jpg`.
- **Code:** the scene draws only rank families. Division, stars and `levels` are never drawn (`scene-ascent.ts` `ends()`).

**IMPECCABLE-008: two controls with the same accessible name "Division". DOM-verified. P1 (accessibility).**
- **Steps:** set both ranks to divisioned tiers.
- **Result:**
  - Two inputs are labelled "Division".
  - Four buttons are labelled "Lower division" and "Higher division", twice each.
  - Screen-reader users cannot tell which one belongs to the target.
  - The help text under the first stepper reads "What is your current rank", which describes the rank grid, not the division.

**IMPECCABLE-009: invalid stars are echoed as part of the goal, and the error duplicates the hint. DOM-verified. P2.**
- **Steps:**
  1. Starting rank Legend V.
  2. Type 9 into Current stars (valid range 0–5).
- **Result:**
  - `aria-invalid="true"` is set, but the description reads "Legend V: 0–5 stars. Legend V has 0 to 5 stars." (hint and error both).
  - The summary's live region says "From Legend V, 9 stars to Mythic…", so the invalid value is announced as part of the goal.
  - The stage never shows stars at all.

**IMPECCABLE-010: loading swaps one composition for another. Seen. P2.**
- **Steps:** a cold load at 1440.
- **Result:**
  - "Preparing your form…" appears first, with generic placeholder shields labelled "Current / Target" joined by dashes.
  - Then a full-bleed stair picture with no ranks on it replaces that.
  - Then the emblem stickers appear after a rank is picked.
  - That is three different visuals for one component in the first few seconds.
- **Evidence:** `config-goal-loading-1440.jpg`, `config-goal-1440-pane-hidden.jpg`.

**IMPECCABLE-011: the poster-style plates flash in place of the scene during changes. Plausible, seen twice with the pane hidden. P2. Needs confirmation with the pane visible.**
- **Steps:** with the target set, change the current rank (Epic → Mythical Glory), or move the target division (Epic V → Epic I).
- **Seen:** the two-plate CSS composition ("Mythical Glory —— Mythic", "Epic V —— Epic I") instead of the stair scene, while the DOM reports poster opacity 0.
- **Code:** the poster is swapped back during step changes (Goal ↔ Details re-mounts the stage). The ready-state frame jumps because the background, radius and rim are applied instantly while the canvas fades over 200 ms.
- **Evidence:** `climb-glory-to-mythic-fallback-flash-1440.jpg`, `climb-epicV-epicI-1440-unconfirmed.jpg`.

**IMPECCABLE-012: perspective is inverted, and the emblems are stickers on a photo. Seen. P1 (design).**
- The coin further up the stairs (the target) is drawn **larger** than the near one. That is the opposite of the depth the picture implies.
- The coins are flat discs with no contact shadow, floating over a matte painting.
- The white "rank stop" dots on the treads read as UI bugs.
- The picture's lightning-gate stair is the same AI matte-painting world as the story.
- **Evidence:** `climb-epicV-mythic-zoom-1440.jpg`, `climb-epicV-only-zoom-1440.jpg`.

**IMPECCABLE-013: the disabled target tiles shout. Seen. P2.**
- **Steps:** Starting rank Epic.
- **Result:** four tiles each say "Pick a rank above your current one". At Mythical Glory, eight of the ten say it. The repeated sentence buries the valid choices.

**IMPECCABLE-014: the phone and tablet stage is a different, weaker component. Seen at 390 and 768. P1.**
- Below 1024 the Goal stage is a 200 px (phone) or 260 px (tablet) poster. Placeholder shields are labelled "Current" and "Target" until ranks are chosen. After choosing, the emblems are about 12 px on a picture strip.
- At 390×844 the sticky bottom bar "No estimate yet ^ Continue" covers part of the target grid.
- **Evidence:** `config-goal-390.jpg`.

**Suspected from code, not reproduced on screen** (pane hidden). IMPECCABLE-015 groups these, P2 until confirmed:
- **Same-family climbs** (Epic V → Epic I) and **Mythic stars-only climbs** draw both 3D coins at the same point (`ends()` uses families only), which causes z-fighting.
- **Clicking the current-rank coin** in 3D makes it the target and empties the goal.
- **Dragging the target coin** jitters between ranks: the camera move shifts the ray hit, and there is no pointer capture.
- **Every unrelated change redraws the jade trail** (stars, heroes, play mode), because the model key includes them.
- **On the Details step**, the coins keep a pointer cursor and a hover lift, but clicks do nothing.
- **Details strip height:** 440 px at ≥ 1024 (the specificity bug makes `ascent-stage-tall` override the 300 px rule). At 768–1023 it is a 120 px strip that clips "Mythical Immortal" plates into the next section.
- **Hover can stick** (`data-scene-hover`) when the stage loses live status mid-hover.
- **A long task** over 250 ms in the first 3 s drops the page to Static mid-session.

### What it should be: the Rank Ladder

**Decision: replace.** The ladder is one component used on the home hero, the configurator Goal step, the package page and the boosting list preview. The CSS tier and the 3D tier draw **the same composition**.

**Structure on the Goal step, ≥ 1024:**
- One card, "Your goal", in a 2-column grid: ladder 7/12, controls 5/12.
- The card is **sticky** at `top: 88px` (under the game nav) while the rest of the Goal step scrolls.
- If the controls are taller than the viewport minus 120 px, the controls column scrolls inside the card and the ladder stays fixed. The ladder and the pickers can never separate (fixes IMPECCABLE-004).

**The ladder:**
- Ten emblem stops on a rising arc, from Warrior at bottom-left to Immortal at top-right. Each stop shows a 56 px emblem and its name in 12 px secondary text.
- **The ladder is the picker.** It is a `radiogroup` with roving tabindex, arrow keys and Home/End.
- A two-segment switch above it, "Editing: You are | Goal", sets which end the next pick changes. The switch is announced, and it defaults to "You are" until a current rank is set, then flips to "Goal".
- The **current stop** gets a 72 px emblem with a 2 px secondary-text ring.
- The **goal stop** gets an 88 px emblem with a jade ring.
- The path between them fills jade at 4 px. Unvisited segments are 1 px hairlines.
- Intermediate ranks keep their 56 px emblems at 100% opacity. Ranks outside the climb drop to 45% opacity, with their names still readable at 4.5:1.

**Divisions and stars:**
- Under the ladder, two labelled rows: "Your division and stars" and "Goal division and stars".
- Each row has a division segmented control (V IV III II I, only the valid ones, 40 px targets) and a stars stepper with its range shown as the placeholder ("0–5").
- Accessible names must be unique: "Current division", "Goal division", "Current stars", "Goal stars", "Raise goal division" (fixes IMPECCABLE-008).
- For Mythic tiers the division row is replaced by stars only (Mythic 0–24, Honor 25–49, Glory 50–99, Immortal 100+).

**Summary line** under the controls, mono, tabular:
- "Epic V ★2 → Legend I ★0 · 6 divisions · 23 stars".
- It is the single source for screen readers (`aria-live="polite"`, 300 ms debounce).
- It is built only from **valid** values.

**Invalid goals** (fixes IMPECCABLE-005, 006, 009):
- **Goal ≤ current:**
  - Keep the user's goal selection. Do not auto-clear it, because silent changes are worse.
  - Draw the path as an amber hatched segment.
  - Show an inline amber message under the ladder: "Your goal must be above Mythical Glory." with a "Set goal to Mythical Immortal" button.
  - Disable Continue, with a reason under it.
  - The summary line reads "Choose a goal above your current rank".
- **Invalid stars:** the field error only, "Legend V has 0–5 stars." The hint is hidden while the error shows. The summary excludes the invalid value.

**Disabled ranks:** below-current tiles are not rendered as "disabled with a sentence each". In the ladder they are simply the dimmed stops. Picking one as the goal triggers the invalid state above.

**3D (Full tier only; Light and Static use the identical CSS composition):**
- Same layout, rendered as **medallions**:
  - Coin geometry: radius 1, depth 0.14, 64 segments, bevel 0.02.
  - Face: the emblem texture (AS-01) on an unlit plane inset at 0.86 radius.
  - Rim: `MeshPhysicalMaterial` brushed pewter, `metalness: 1`, `roughness: 0.38`, clearcoat 0.3.
  - Environment: a small HDR studio map at 128² (AS-02).
  - Key light warm (`#FFF1DC`) at 1.2 from top-left, rim light jade (`#7FE0A8`) at 0.6 from behind.
  - A soft contact shadow under each coin (baked radial texture).
  - **No backdrop picture.** The ground is the page colour with a 6% radial lift behind the goal.
  - The ladder arc is a 3D tube, radius 0.03, jade emissive 0.4 on the filled segment.
- **Camera:** orthographic-like (fov 18), fixed framing of the whole ladder. **Never** reframe to a selection, so there is no zooming to specks or offscreen targets (fixes IMPECCABLE-007).
- **Motion:**
  - On goal change, the filled tube grows from current to goal over 320 ms with `cubic-bezier(0.16, 1, 0.3, 1)`.
  - The goal coin turns 180° about Y and scales from 0.94 to 1 over 360 ms.
  - The previous goal returns to 56 px over 200 ms.
  - Nothing animates when stars, heroes or play mode change.
  - Reduced motion: instant state, no turn.
- **Interaction:**
  - Click or tap a coin is the same as picking that ladder stop for the active end.
  - No dragging.
  - The hover lift is 4% scale, 120 ms, and only on stops that are pickable for the active end.
  - On the Details step the ladder is non-interactive: no cursor, no hover. It becomes a 120 px tall summary strip showing current and goal coins only, on every width.
- **Loading:**
  - The CSS composition is the first paint and is **pixel-aligned** with the 3D (same stop coordinates from one shared layout function).
  - The canvas fades in over 200 ms only once the first frame is drawn.
  - The frame, radius and background never change at `data-ready` (fixes IMPECCABLE-010/011).

**Responsive:**
- **768–1023:** the card is not sticky. The ladder is horizontal above the controls, 220 px tall, with 44 px emblems.
- **< 768:**
  - The ladder becomes a 2×5 grid of 64×64 emblem buttons (names under them, 12 px) inside the "Your goal" card, followed by division and stars.
  - A sticky top mini-summary (44 px) "Epic V → Legend I · 6 divisions" appears once the card scrolls out.
  - The bottom estimate bar stays, and the goal card gets `scroll-margin-bottom: 96px` so the bar never covers the last row (fixes IMPECCABLE-014).

**Accessibility:**
- All controls are native or ARIA radio groups.
- The focus ring is a 2 px jade outline with a 2 px offset on every stop.
- Every state is announced through the summary line.
- The 3D canvas is `aria-hidden`, because the HTML ladder carries everything.

**Assets:** AS-01 and AS-02.

**Effort:** M–L (one shared layout module, CSS tier, 3D tier, validation copy).

**Dependencies:** the ladder component is shared with IMPECCABLE-001.

**Needs backend:** no.

---

## 5. All findings

Format: ID · app · route · state · viewport · priority · decision. Evidence and specification follow. Effort is S (under a day), M (1–3 days) or L (over 3 days). "Assets" points to `assets.md`. "Backend" is whether an API or backend change is needed.

### Storefront: identity, home, hub

**IMPECCABLE-001 · storefront · `/` · default · all viewports · P1 · replace**
- **Evidence:**
  - `home-hero-1440-poster-pane-hidden.jpg`, `home-hero-1024.jpg`, `home-story-ch1-1440-pane-hidden.jpg`;
  - `home-390-story-intro.jpg`, `home-390-story-chapters.jpg`;
  - `story-art/*`;
  - §2.
- **Problem:** see §2. A feature list told as a six-chapter scroll slideshow of unrelated AI art, with fragile streaming and a different product on phones.
- **Specification:** §2 "What should replace it". Remove `story`, the `hero` portal and their posters from the home page. Build the hero from the Rank Ladder (§4).
- **Copy:**
  - H1: "Climb to the rank you want."
  - Sub-line: "Pick your rank and your goal. See the climb and the estimate before you pay."
  - The owner must approve or rewrite these lines.
- **Effort:** L. **Assets:** AS-01, AS-03, AS-04, AS-05.
- **Backend:** maybe. A signed-out home estimate needs the existing estimate endpoint to accept anonymous requests. Check it; if it does not, show no price on home. Never hard-code one.

**IMPECCABLE-002 · storefront · `/`, `/games/:slug` · hero and hub portal · ≥ 768 · P1 · remove**
- **Problem:**
  - The hero portal is a pointer-parallax view of the angel painting.
  - The hub portal crossfades service pictures on hover.
  - Both are decoration with no information. The hub's four service cards were empty frames until lazy images arrived (no placeholder); this was in the hidden pane and is plausible on slow networks.
- **Specification:**
  - **Hub hero:** game title H1, a one-line promise, 4 service doors (see 001) and the game's short stats. **No picture** unless the owner supplies licensed game key art (AS-06), shown in a fixed 16:9 frame at 0.85 opacity, with no motion.
  - **Service doors:** a 4:3 picture with a `surface-2` placeholder in the same frame and `aspect-ratio` reserved, so nothing shifts.
- **Effort:** M. **Assets:** AS-03 to AS-06. **Backend:** no.

**IMPECCABLE-003 · storefront, admin, booster · `/login`, `/admin/login`, `/booster/login` · all states · ≥ 768 · P2 · remove / redesign**
- **Evidence:** `store-login-1440.jpg`, `booster-login-1440.jpg`, `admin-login-loading-1440.jpg`, `booster-login-terms-error-1440.jpg`.
- **Problem:**
  - All three portals show the same gothic-castle painting at 50% of the screen.
  - It loads dim, then pops to full colour about 1 s later.
  - Staff portals are Operate surfaces and gain nothing from it.
- **Specification:**
  - **Staff logins:** a single centred 400 px card on the ground colour. Wordmark top-left, "Admin" or "Pro" label.
  - **Customer login:** the same card. Optionally a 320 px ladder vignette (3 emblems) above the card at 1024+.
- **Effort:** S. **Assets:** none. **Backend:** no.

**IMPECCABLE-016 · all apps · sign-in · validation error · 1440 · P2 · fix**
- **Steps:** submit without ticking the terms box.
- **Problem:** the card is vertically centred, so adding or removing the error line moves the whole card by half its height. My click on "Send verification code" landed on empty space because of it (seen: the button moved from y 310 to 323).
- **Specification:** align the card to the top (`margin-top: clamp(48px, 12vh, 120px)`), so errors grow downward only. Put the terms checkbox **above** the primary button, because consent precedes the action.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-017 · all apps · sign-in · authenticator step · 1440 · P2 · fix**
- **Evidence:** `booster-login-mfa-step-1440.jpg`.
- **Problem:**
  - Focus lands on the "Verify authenticator" heading, which is drawn with a large box outline.
  - "Sign out" is the first control, above the instructions.
  - The code step keeps "Google sign-in is currently unavailable" above the form.
- **Specification:**
  - Move focus to the code input. Use `autocomplete="one-time-code"` and `inputmode="numeric"`.
  - Move "Sign out" to a text link under the primary button: "Not you? Sign out".
  - Hide the Google notice after the email step.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-018 · storefront · `/` · featured offers, reviews · 1440 · P2 · fix**
- **Problem:**
  - Every featured card repeats "Not reserved. Price and availability are confirmed when you continue."
  - Every card in a "Featured offers" section also carries a "Featured" chip.
- **Specification:**
  - Drop the chip.
  - Show the disclaimer once, under the row, in 13 px secondary text.
  - Keep the "N remaining" and "Ends in" data, in mono.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-019 · storefront · `/games/:slug/boosting` · default · 1440 · P2 · fix**
- **Evidence:** `boosting-list-1440.jpg`, `boosting-list-mid-1440.jpg`.
- **Problem:**
  - The sticky "Climb preview" defaults to "Warrior III → Mythical Immortal", which is not an offer.
  - It floats unframed in the right third, while packages use only two-thirds of the width.
  - Package descriptions are cut mid-sentence with an ellipsis, hiding scope terms ("No win-rate…").
- **Specification:**
  - Remove the floating preview. Each package card already shows its rank pair, which is the right pattern; keep that.
  - Use a 3-column grid at ≥ 1280 and 2 columns at 768–1279.
  - Show the scope as three short facts ("Play on your account · Any heroes · No win-rate target") instead of a truncated paragraph.
- **Effort:** S. **Backend:** no.

### Storefront: configurator, package, shop, accounts, news

IMPECCABLE-004 to 015 are the Climb bugs (§4).

**IMPECCABLE-020 · storefront · `/games/:slug/boosting/custom` · Goal step · all viewports · P2 · fix**
- **Problem:**
  - The Goal step carries everything: ranks ×2, stars ×2, play mode, region, server, heroes and win rate.
  - The summary panel shows "Continue" (primary) and "Price & selections" (secondary) while nothing is chosen.
- **Specification:**
  - Goal = ranks, divisions and stars only.
  - Move play mode and preferences to Details.
  - The summary panel shows only "Choose your goal to see an estimate" until the goal is valid, with Continue disabled and that reason under it.
  - Remove "Price & selections", which duplicates the summary.
- **Effort:** M. **Backend:** no.

**IMPECCABLE-021 · storefront · `/games/:slug/packages/:pack` · default · 1440 · P2 · fix**
- **Evidence:** `package-top-1440.jpg`, `package-mid-blank-stage-1440-pane-hidden.jpg`.
- **Problem:**
  - The page is 3,868 px long.
  - A second large stage frame sits empty mid-page in this capture. That may be an artefact of the hidden pane, but the frame has no placeholder either way.
  - "Your timezone" is free text ("For example Asia/Manila").
  - Region and "Server / usual play location" ask the same thing twice.
- **Specification:**
  - One package visual (the ladder in fixed mode) at the top only.
  - Timezone: a pre-filled select from `Intl.DateTimeFormat().resolvedOptions().timeZone`, with search.
  - Merge Region and Server into one "Where you play" select grouped by region.
- **Effort:** M. **Backend:** no; the stored fields stay the same.

**IMPECCABLE-022 · storefront · `/games/:slug/shop/:id` · Diamonds item · ≥ 1024 · P1 · replace**
- **Evidence:** `shop-item-275-1440.jpg`, `shop-item-gems-zoom-1440.jpg`.
- **Problem:** the 3D "item" is three matte, pale-mint low-poly gems that intersect each other and the plinth, lit flat. It looks like a placeholder, and the diamonds are not even blue.
- **Specification:**
  - Remove `scene-item`.
  - Use a static product render (AS-07) in a 1:1 frame: 4 tiers by amount, AVIF with alpha, on the `surface-2` ground.
  - The list card's typographic "275 / Diamonds" treatment is good. Use it as the fallback when no render exists.
- **Effort:** S. **Assets:** AS-07. **Backend:** no.

**IMPECCABLE-023 · storefront · `/games/:slug/shop/:id` · region notice · 1440 · P2 · fix**
- **Problem:** "Check your account region" uses a champagne outline. Champagne means money.
- **Specification:** the amber caution style from §1, with a 16 px info icon.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-024 · storefront · `/games/:slug/shop` · list · all viewports · P2 · fix**
- **Evidence:** `shop-list-1440.jpg`.
- **Problem:**
  - "For quantity 0.5" appears under every price. The fixture's generated supplier minimum shows a fragile pattern: a supplier quantity is exposed as customer copy.
  - The Weekly Pass card shows the PLAYORA logo as its picture.
- **Specification:**
  - Remove the "For quantity" line from cards. On the item page, show quantity only when the customer can choose one ("Quantity 1–5").
  - Passes get a pass render (AS-07 variant) or the typographic card ("Weekly / Diamond Pass").
- **Effort:** S. **Backend:** no.

**IMPECCABLE-025 · storefront · `/games/:slug/accounts`, `/accounts` · listing without own picture · all viewports · P1 · fix**
- **Evidence:** `accounts-list-1440.jpg`.
- **Problem:**
  - When a listing has no screenshot, the card falls back to the game key art: here a violet three-character painting.
  - Five accounts look identical.
  - For an accounts marketplace, a picture that is not of the account undermines trust. The detail page then says "Reviewed screenshot 1 of 3" over the same painting (`account-detail-1440.jpg`).
- **Specification:**
  - No-image listings get a typographic card: the rank emblem at 64 px, "Mythic", "125 heroes · 240 skins" in mono, on `surface-2`.
  - Never label stand-in art as a "Reviewed screenshot".
- **Effort:** S. **Backend:** no.

**IMPECCABLE-026 · storefront · `/games/:slug/news` · article without art · 1440 · P1 · fix**
- **Evidence:** `news-list-1440-artwork-unavailable.jpg`.
- **Problem:** a 480 px tall featured card, empty except for "Artwork unavailable" in faint text at the top. Side cards repeat it.
- **Specification:**
  - No-art articles get a text-led card: kicker ("Guide" or "Patch notes", 12 px secondary), title at 28 px (featured) or 18 px, date and read time in mono.
  - The featured slot uses the newest article **with** art if one exists.
  - Never print "Artwork unavailable" to customers.
- **Effort:** S. **Backend:** no.

### Storefront: workspace

**IMPECCABLE-027 · storefront · `/orders` · list · 1440 · P2 · fix**
- **Evidence:** `orders-list-1440.jpg`.
- **Problem:** each row leads with "Mobile Legends", the game. What was bought is secondary ("Account purchase · Ref fa29eecc").
- **Specification:**
  - Lead with the product title ("Mythic account · Collector collection", "Legend V → Mythic").
  - Second line: kind · game · ref (mono).
  - Keep the jade next-action line. That is the best thing on the page.
- **Effort:** S. **Backend:** maybe. If the list API lacks a product title, add one.

**IMPECCABLE-028 · storefront · `/orders/:id` · completed · 1440 · P2 · fix**
- **Evidence:** `order-record-completed-1440.jpg`.
- **Problem:**
  - The H1 is "Order f188c5f3".
  - Status is stated four times: the "Completed" pill, "Finished" pill, "Your order is finished." and the "Done" step.
- **Specification:**
  - H1 = the product title. The ref goes in mono under it.
  - One status pill next to the H1. The panel heading states the next action ("Leave a review"), and the step track shows progress without repeating the word.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-029 · storefront · `/sell/new` · step 1 dialog · 1440 · P2 · fix**
- **Evidence:** `sell-dialog-step1-1440.jpg`.
- **Problem:**
  - Labels read "Hero · 1", "Skin · 1", "Matches · 1".
  - Helper text is lowercase and vague: "what is your account highest rank", "All your rank matches".
  - The dialog opens automatically over a chooser page and is cut off at the bottom of a 900 px window.
- **Specification:**
  - Labels: "Heroes owned", "Skins owned", "Ranked matches played". Hints: "As shown on your profile".
  - Make it a full page, not a dialog. It has three steps and uploads.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-030 · storefront · `/account`, `/account/wallet` · default · 1440 · keep**
- **Evidence:** `account-overview-1440.jpg`, `wallet-1440.jpg`.
- **Why keep:** "Needs you" rows lead with the action and carry one button each. The wallet separates available cash (champagne, large), held funds and spending credit clearly.
- **Polish:**
  - "Pay for order a6626d9d · USD 20.00" should name the product.
  - The "In progress" list should drop "Mobile Legends" as its title (same as 027).

### Booster panel

**IMPECCABLE-031 · booster · `/booster/orders` · list · 390 · P1 · fix**
- **Evidence:** `booster-orders-390.jpg`.
- **Problem:**
  - The assignment title reads "Mobile Legends · rank_boost". A raw service key is shown to staff.
  - The title, "Assignment 208636ff" and the pay line ("USD 24.00 agreed net · Agreement accepted") are all underlined jade links. Money is styled as a link.
- **Specification:**
  - Title = the climb ("Legend V → Mythic") or the service's display name.
  - One link per card: the whole card.
  - Pay is plain champagne mono text with "agreed" in secondary.
- **Effort:** S. **Backend:** no, if the display name is in the payload; otherwise yes, add it.

**IMPECCABLE-032 · booster · `/booster` (Today) · default · 1440 · P2 · fix**
- **Evidence:** `booster-today-1440.jpg`, `booster-today-bottom-1440.jpg`.
- **Problem:**
  - Content is a 460 px column with about 40% of the width empty.
  - "Your next session" is a bulleted list of one item, with a six-day range ("Nov 12 10:28 PM – Nov 18 03:38 PM"). Possibly fixture data, but the design shows it uncritically.
  - Cards repeat "Mobile Legends" as their title.
  - "All orders" is a text link while "Earnings→" is a button.
- **Specification:**
  - 2 columns at ≥ 1280: Needs you plus Assigned on the left (7/12), Next session plus Pay on the right (5/12).
  - The session is one block: date (mono, 20 px), local time, duration, game ID.
  - Section links all use the same text-link style.
- **Effort:** S. **Backend:** no.

### Admin panel

**IMPECCABLE-033 · admin · `/admin` · overview · 1440 · P2 · fix**
- **Evidence:** `admin-overview-1440.jpg`, `admin-overview-mid-1440.jpg`, `admin-overview-bottom-1440.jpg`.
- **Problem:**
  - The H1 "Overview" is followed by the H2 "Operations overview".
  - The KPI tiles have 3-line wrapped labels.
  - The request and session lists are boxes inside a box.
  - "Open the complete order queue" and "Open staff calendars" are white text with no link affordance.
  - "Next confirmed sessions · within the next 24 hours" lists past dates (fixture, but the design shows no relative time).
- **Specification:**
  - Drop the H2.
  - KPI tiles: label on 1 line (abbreviate, with the full text in `title`), number at 40 px mono, sub-line "USD 64.00 held · oldest 3 d".
  - Lists are plain rows with hairline dividers, no inner boxes.
  - Footer links are jade text links with an arrow.
  - Sessions show relative time ("in 3 h") with the absolute time in secondary.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-034 · admin · `/admin/finance/*` · order payments · 1440 · P2 · fix**
- **Evidence:** `admin-finance-payments-1440.jpg`.
- **Problem:**
  - The queue item reads "Payment information is being reconciled. Contact support if you need help." That is customer copy in the staff queue.
  - The filter is a select, while every other admin list uses tabs or chips.
  - Cards are nested inside a card.
- **Specification:**
  - Staff copy: "Reconciling · 2 provider payments need review".
  - Filter chips like Orders.
  - Rows, not nested cards.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-035 · admin · `/admin/orders` · list · 1440 · keep, with one fix**
- **Evidence:** `admin-orders-1440.jpg`.
- **Why keep:**
  - A real data table with sortable headers.
  - Comfortable and compact density.
  - Status pills with icons.
  - Mono IDs, champagne totals.

  It is the most authored surface in the product.
- **Fix:** the Customer column shows an opaque hash ("c0ffee00"). Show the display name with the hash in a tooltip.
- **Backend:** maybe. Include the customer display name in the admin orders list if it is not already there.

**IMPECCABLE-036 · admin · `/admin/orders/:id` · awaiting payment · 1440 · P2 · fix**
- **Evidence:** `admin-order-record-1440.jpg`, `admin-order-record-tabs-1440.jpg`.
- **Problem:**
  - "Awaiting payment" appears in the header pill, "Customer's turn", "Waiting for payment.", the sticky bar and the Payment field.
  - "Revision 5" is unexplained.
  - The panel copy is customer-voiced: "You can choose a booster once it's paid".
- **Specification:**
  - One status pill.
  - The panel states the staff action: "Nothing to do until the customer pays. Check payment".
  - "Revision 5" goes into the Activity tab.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-037 · admin · lists at 390 · P2 · fix**
- **Evidence:** `admin-orders-390.jpg`, `admin-catalog-390-editor-lock.jpg`.
- **Problem:**
  - Each order becomes a 7-row key/value card of about 290 px, so only 2.5 orders fit on a screen.
  - Catalog cards have about 32 px of inner padding plus 32 px of outer padding.
- **Specification:**
  - Phone order row in 3 lines: ref + status pill / customer · product / total (champagne) · updated.
  - Catalog cards: 16 px padding.
- **Effort:** S. **Backend:** no.

### Global

**IMPECCABLE-038 · storefront · story and other lazy images · all viewports · P2 · fix**
- **Problem:** the custom `data-srcset` lazy loader leaves `<img>` elements with no `src` (DOM-verified: `chapter-buying`, `story-climb`, `story-buying`). They draw empty or broken frames until script runs.
- **Specification:** use native `loading="lazy"` plus `srcset`, with a reserved `aspect-ratio` and a `surface-2` placeholder.
- **Effort:** S. **Backend:** no.

**IMPECCABLE-039 · storefront · posters · P2 · fix**
- **Problem:** the poster bitmaps include a baked rounded frame (`poster-story-climb-768-baked-frame.jpg`). It is cropped by `cover` into partial borders inside the CSS frame.
- **Specification:** posters are frameless. The frame is CSS only.
- **Effort:** S. **Assets:** re-export of existing posters, or moot if 001 removes them. **Backend:** no.

**IMPECCABLE-040 · storefront · `/accounts`, `/accounts/:id`, game accounts · availability alert · P1 · fix (needs backend)**
- **Not verified by me.** It is a known issue in `environment.md` §5.
- **Problem:** the form calls `GET /api/v1/games`, which does not exist.
- **Decision:** either add the endpoint (backend) or use the catalog the page already has (frontend). Until then, hide the form rather than show one that 404s.
- **Backend:** yes, if keeping the current call.

---

## 6. Coverage

Legend:
- ✓ = seen, with a fresh capture or DOM-verified.
- ◐ = partial: top of the page only, or structure via DOM text only.
- ✗ = not checked.

"Pane hidden" means no live motion could be observed for that cell.

### Storefront

| Route | State | 1440 | 1024 | 768 | 390 | Notes |
|---|---|---|---|---|---|---|
| `/` | rich, Full tier | ◐ hero and story chapters, poster (pane hidden, no canvas) | ◐ hero | ✗ | ◐ hero, story list | Live scene motion ✗ (pane hidden). Static tier ✓ at 1440 (chapters 1 and 5). |
| `/` | scenes Off (Static) | ✓ | ✗ | ✗ | ✗ | Static crossfade between posters not verifiable (stale captures). |
| `/games` | — | ✗ | ✗ | ✗ | ✗ | Not reached. |
| `/games/:slug` hub | rich | ◐ top, featured, FAQ | ✗ | ✗ | ✗ | Portal scene ✗ (pane hidden). |
| `/games/:slug/boosting` | rich | ✓ | ✗ | ✗ | ✗ | |
| `/games/:slug/boosting/custom` | Goal: empty, loading, Epic, Epic→Mythic, Epic→Immortal, Glory→Mythic, Epic V→I, invalid stars | ✓ (live ascent canvas) | ✗ | ◐ Goal top | ✓ Goal | Details and Review steps ✗. Drag and click on 3D coins ✗. Motion timing ✗. |
| `/games/:slug/packages/:pack` | rich | ✓ | ✗ | ✗ | ✗ | Package scene ✗ (pane hidden). |
| `/games/:slug/shop` | rich | ✓ | ✗ | ✗ | ✗ | |
| `/games/:slug/shop/:id` | 275 Diamonds | ✓ (live item canvas) | ✗ | ✗ | ✗ | Drag-inspect ✗. |
| `/games/:slug/accounts` | rich | ✓ | ✗ | ✗ | ✗ | |
| `/games/:slug/accounts/:id` | rich | ✓ top | ✗ | ✗ | ✗ | Reserve flow ✗. |
| `/games/:slug/news` | rich (no art) | ✓ | ✗ | ✗ | ✗ | |
| `/games/:slug/news/:article`, `/reviews`, `/terms`, `/policies/*`, `/how-it-works`, `/contact`, `/availability/unsubscribe`, `/accounts` | — | ✗ | ✗ | ✗ | ✗ | Not reached. |
| `/login` | signed out, terms error | ✓ | ✗ | ✗ | ✗ | Code step ✓ on booster (same component). |
| `/account` | rich | ✓ | ✗ | ✗ | ✗ | |
| `/account/wallet` | rich | ✓ top | ✗ | ✗ | ✗ | Top-up and withdraw dialogs ✗. |
| `/account/settings`, `/security`, `/sessions`, `/recovery`, `/preferences` | — | ✗ | ✗ | ✗ | ✗ | |
| `/orders` | rich | ✓ | ✗ | ✗ | ✗ | |
| `/orders/:id` | completed fixed package | ✓ top | ✗ | ✗ | ✗ | Moment scene ✗ (none mounted). Other 10 states ✗. |
| `/favorites`, `/availability`, `/support`, `/support/:id`, `/notifications`, `/privacy`, `/reviews*`, `/sell`, `/sell/:id` | — | ✗ | ✗ | ✗ | ✗ | |
| `/sell/new` | step 1 | ✓ | ✗ | ✗ | ✗ | |
| `*` 404 | — | ✗ | ✗ | ✗ | ✗ | |
| Scenarios `empty`, `slow`, `error`, `notfound` | — | ✗ | ✗ | ✗ | ✗ | Not reached in time. |

### Admin

| Route | State | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|---|
| `/admin/login` | loading; real sign-in as owner | ✓ | ✗ | ✗ | ✗ |
| `/admin` | rich | ✓ full scroll | ✗ | ✗ | ✗ |
| `/admin/orders` | rich | ✓ | ✗ | ✗ | ✓ |
| `/admin/orders/:id` | awaiting payment, Overview tab | ✓ | ✗ | ✗ | ✗ |
| `/admin/customers` | rich | ✓ | ✗ | ✗ | ✗ |
| `/admin/finance` | order payments | ✓ top | ✗ | ✗ | ✗ |
| `/admin/catalog` | list, editor lock | ✗ | ✗ | ✗ | ✓ |
| All other 37 admin routes | — | ✗ | ✗ | ✗ | ✗ |

### Booster

| Route | State | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|---|
| `/booster/login` | empty, terms error, code, authenticator (real UI) | ✓ | ✗ | ✗ | ✗ |
| `/booster` Today | rich | ✓ full scroll | ✗ | ✗ | ✗ |
| `/booster/orders` | rich | ✗ | ✗ | ✗ | ✓ |
| Other 13 booster routes | — | ✗ | ✗ | ✗ | ✗ |

**Not checked, and why:**
- **All live 3D and scroll motion on home and hub:** the pane was hidden all session.
- **About 80% of routes × states × viewports:** the time went first into the owner's three items and the Climb reproduction. A hidden pane forces a resize-and-recapture for every image, roughly doubling the cost per capture.
- **The detector scan:** not run; see §0.
- **Error, empty and slow scenarios:** not reached.

I can complete the remaining matrix in the next round once the pane is visible.

---

## 7. Live addendum (in progress)

- **10:4x, 15 November:** the pane became live for about a minute.
  - rAF ran at about 120 fps (242 frames in 2 s), `visibilityState: visible`.
  - The hero `stage.home-hero-art` mounted a canvas at 1065 px wide, `data-ready="true"`, with the poster at opacity 0.
  - Hovering "Shop" in the hero list crossfades the hero picture to the treasure-chest painting (`home-hero-1440-live-shop-hover.jpg`).
  - This confirms the hover preview works as designed. It does not change the verdict: the preview swaps one unrelated painting for another (IMPECCABLE-002).
- The pop-out window was then throttled again to 2 fps, so the story, hub and Climb motion measurements are still pending. The parent has been asked to keep the window in front.
- **Re-check against the parent's liveness rule (rAF count, `document.timeline.currentTime` advancing, a test IntersectionObserver firing, canvas mounted).**
  - During that minute I confirmed the rAF count and the canvas mount only. I did not check the timeline or the IntersectionObserver.
  - I therefore record **no motion evidence** from that minute: no timing, no smoothness, no frame drops.
  - The only claim kept is static: the canvas drew the hero, and a hover changed the drawn picture.
  - Every motion item stays "not checked" until a pass that meets all four checks.


### 7.1 Live motion pass (about 11:00, 15 November)

**Liveness checks**, all passed before recording:
- rAF at 122 fps (1 s window);
- `document.timeline.currentTime` advanced 1,019 ms per second;
- a test IntersectionObserver fired;
- canvas mounted (`home-hero-art`, then `story-stage`, `game-hub-stage` and `ascent-stage`, all with `data-live="true" data-ready="true"`);
- `visibilityState` was visible.

Rest rates were re-checked mid-pass at 130–132 fps. Viewport 1440×900, DPR 2, Full tier, "Animated scenes: On".

**Story at rest**, chapter heading at 45% of the viewport, after 2 s of settle:
- Boost: `live-story-boost-rest-1440.jpg`.
- Shop: `live-story-shop-rest-1440.jpg`.
- Accounts: `live-story-accounts-rest-1440.jpg`.
- News: `live-story-news-rest-1440.jpg`.
- Climb: `live-story-climb-rest-1440.jpg`.
- Buying: `live-story-buying-rest-1440.jpg`.

All frames are clean at rest, with no seams. This confirms §2's content critique on the live scene:
- The same Epic → Legend emblem pair is pasted onto three different paintings (Boost, Climb, Buying).
- That pair is decoration. It is not tied to anything the visitor chose.

**Mid-flight frames: the reader can stop in a muddy double exposure (IMPECCABLE-041, new, P1).**
- Scroll so the Boosting heading sits at the 60% line (`scrollY` 965). The stage holds a half-and-half blend of the angel and the throne stairs for as long as the reader does not scroll: `live-story-arrival-to-boost-midflight-1440.jpg`, `live-story-doubleexposure-zoom-1440.jpg`.
- Boost → Shop does the same: `live-story-boost-to-shop-midflight-1440.jpg`.
- Because the flight is scroll-scrubbed with no snap, every stop between headings is a ghosted composite.
- The progress nav still says "1 Boosting" while the picture is 60% of the way to Shop.
- **Decision:** moot if IMPECCABLE-001 removes the story. If any scroll story survives, flights must complete on a timer (300–450 ms, `cubic-bezier(0.16, 1, 0.3, 1)`) once a threshold is crossed, so no in-between state can be held.

**Jumping with the progress nav shows an empty stage (IMPECCABLE-042, new, P1). Seen.**
- **Steps:** rest on Boosting, then click "6 Buying" in the story nav.
- **Result:**
  - The first frame after the jump shows the stage frame **empty** (surface colour only): `live-story-jump-to-buying-blank-stage-1440.jpg`.
  - The picture appears within about 1 s: `live-story-jump-to-buying-after-1s-1440.jpg`.
- **Other problems in the same jump:**
  - The "How buying works" heading lands **under** the sticky progress nav (missing `scroll-margin-top`), so the target heading is clipped.
  - The header wallet chip briefly re-rendered as "Loading balance…" on the hash change. A same-page anchor should not refetch or re-render the wallet.
- This confirms the story mapper's code finding.

**Home Climb chapter:**
- Changing the target to Mythical Immortal leaves both emblems at about 12–16 px near the top of a full-height painting: `live-story-climb-epic-immortal-1440.jpg`, `live-story-climb-glory-immortal-1440.jpg`.
- The subject of the chapter is under 1% of the stage area.

**Hub portal (live):**
- Hovering the service cards swaps the hero banner to the **story** paintings: stairs for Boosting, line-up for Accounts (`live-hub-hover-boosting-1440.jpg`, `live-hub-hover-accounts-1440.jpg`).
- The service cards themselves use a **third, different illustration set**: violet and gold anime-style art (`live-hub-1440.jpg`).
- So the hub shows two unrelated pictures for the same service at the same time, and brings violet back in.
- This strengthens IMPECCABLE-002, which is now **P1, remove**. One picture system site-wide (§1).

**Configurator Climb (live):**
- Every target change re-frames the camera: the whole stair painting swoops and zooms for about 0.5–1 s while the coins move (`live-climb-reframe-t0-1440.jpg`, `live-climb-reframe-t1-1440.jpg`, `live-climb-reframe-settled-1440.jpg`).
- The background moving on every click is the opposite of what a picker needs. The visual reference should stay still while the selection changes.
- This confirms the fixed-camera requirement in §4.
- In this pass I did **not** see the poster flash (IMPECCABLE-011), so it stays "plausible".

**Frame times:**
- A scripted scroll (`scrollTo` every rAF, 5 px per frame) gave p50 31 ms and p95 40 ms on the story.
- The **same script on a page with no WebGL** (`/games/mobile-legends/boosting`) gave the identical p50 30.7 ms and p95 39.3 ms. Those numbers are a limit of the harness, not of the scene, so I report **no frame-rate defect** for the story.
- One frame of about 1.0 s appeared in both home runs: story scroll max 1,008 ms, hero-region scroll max 1,006 ms. It did not appear in the control run (max 41 ms). It is likely a texture upload or scene start stall on home. The cause is unproven, so it is recorded **plausible, P2 (IMPECCABLE-043)**.

**Not covered in this pass:**
- **Light tier (768 and 390 live):** tier is read once per document, and a resize does not re-tier, so these need separate reloads.
- **Natural trackpad and wheel scrolling:** the harness drives scroll programmatically.
- **The package and item scenes in motion.**
- **Reduced motion with "On" (minimal mode).**


### 7.2 Headless GPU pass: Light tier and minimal mode (headless GPU, checks passed)

**Run setup:**
- Playwright Chromium from `frontend/node_modules/playwright`: `channel: 'chromium'`, new headless, `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`.
- `localStorage["playora.scenes"]="on"` set by init script.
- Signed in as maya.
- The script is kept as `screenshots/hgpu-run-script.mjs.txt`.

**Checks on every page:**
- rAF 122 in 2 s;
- `document.timeline` advanced 2,017 ms;
- the test IntersectionObserver fired;
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`;
- every mounted canvas reported its context not lost.

Natural trackpad scrolling is still not covered.

**768×1024 (DPR 2), Light tier:**
- **Home story:** a stacked list of posters (`hgpu-light-768-story-*.png`). Each picture sits above its own heading. The Shop chest follows directly under the Boosting link, so the pictures read as closing the previous chapter. This confirms §2 point 5 on the live Light tier.
- **Configurator** Epic → Mythical Glory (`hgpu-light-768-config-epic-glory.png`):
  - The ascent scene runs live in a 260 px strip.
  - The Glory coin is about 14 px at the top.
  - The Epic coin is clipped by the bottom edge.
  - This confirms IMPECCABLE-007 at tablet width.
  - As at 1440, the target grid starts about 700 px below the stage (IMPECCABLE-004).

**390×844 (DPR 3, mobile emulation with touch), Light tier:**
- **Home** (`hgpu-light-390-home-top.png`): the hero is a 390 px tall poster of the angel above the H1. Below 768 there is no live hero, by design. The first screen is half painting, and the service list starts below the fold after a "Choose a service" button.
- **Configurator** (`hgpu-light-390-config-epic-glory.png`):
  - The ascent scene **does run live** on the phone, in a 200 px strip.
  - Both coins are about 16 px. The Epic coin sits on the bottom edge.
  - This corrects §4 IMPECCABLE-014: on phones it is a live 3D strip, not only a poster. The legibility problem is the same.

**Minimal mode** (1440, `prefers-reduced-motion: reduce` with Animated scenes "On"):
- **Home story** at the midpoint between the hero and Boosting (`hgpu-minimal-1440-story-midpoint.png`): a clean Boosting frame with **no double exposure**. Minimal mode hard-cuts, as the code says, so IMPECCABLE-041 affects Full tier only.
- **Configurator** after a target pick: the capture shows the target grid, because the clicked radio scrolled into view and the stage was off screen. That makes IMPECCABLE-004 hold in minimal mode too. The instant camera cut could not be seen, and stays unverified.

**Not covered:**
- natural trackpad scrolling;
- the package and item scenes in motion;
- the moment scene on order records (none of the fixture orders mounted one).


### 7.3 Order confirmation moments (5304 / fixture 8101, headless GPU, checks passed)

**Setup:**
- Storefront `impeccable.localhost:5304`, signed in as maya.
- Checks on every run:
  - rAF 61–62 per second (half the earlier headless rate, but steady);
  - `document.timeline` advanced 1,017 ms per second;
  - the test IntersectionObserver fired;
  - renderer ANGLE Metal, Apple M4 Pro.
- Viewports 1440×900 DPR 2 and 390×844 DPR 3 (mobile, touch), plus 1440 with reduced motion and scenes "On".
- Scripts: `screenshots/hgpu-moments-script.mjs.txt` (page as loaded) and `screenshots/hgpu-moments-inview-script.mjs.txt` (moment scrolled into view).

**IMPECCABLE-044 · storefront · `/orders/:id/payment`, `/orders/:id/progress` · first visit after payment or completion · all viewports · P1 · fix**

**Evidence:** run 1 (page as loaded, no scrolling).
- The `.moment-region` sits **below the fold**: at y = 1,316 on the payment page and y = 1,609 on the completed page, against a 900 px viewport.
- Its stage never went live (no canvas, `data-live` absent, for 9 s).
- The played flag `playora.moment.*` was written to localStorage within **500 ms** of load.
- On reload the region is gone.
- So a customer who doesn't scroll down in the first few seconds **never sees the confirmation**, yet it is marked as played.

Run 2 (scrolled into view):
- The moment plays: canvas live, "Skip animation" shown for about 1.2–2 s.
- Then it settles: `hgpu-moment-inview-*.png`.

**Specification:**
- Mark the moment played only after it has been at least 50% visible for its full duration, or the reader pressed Skip.
- Place it where the customer looks at that moment, which is the status panel at the top of the record (see 045), not after "Receipt details".

**Effort:** S. **Backend:** no.

**IMPECCABLE-045 · storefront · order record · moments · all viewports · P2 · redesign**

**Seen:**
- The payment and completed moments use **the same snowy bridge painting** with the same Mythic emblem over the gate (`hgpu-moment-inview-payment-1440-1200ms.png`, `hgpu-moment-inview-completed-1440-1200ms.png`).
- The only difference is a dashed jade trail on the completed one.
- On the payment page the 280 px band comes after the receipt.
- At 390 it sits between "Open the shared chat" and "Your purchase review", with a roughly 20 px emblem (`hgpu-moment-inview-completed-390-1200ms.png`).
- It is a decoration band, and it states nothing the page does not already say.

**Decision:** replace it with a status-native moment inside the order's status panel.
- **Payment confirmed:** the step track's "Paid" segment fills over 320 ms. The panel heading changes to "Paid · USD 48.00" (real amount from the order, champagne, no motion on the figure).
- **Boost completed:**
  - The order's **own** climb is drawn as the Rank Ladder (§4) in fixed mode: current → target from the order data.
  - It fills over 600 ms, `cubic-bezier(0.16, 1, 0.3, 1)`, once.
  - The goal medallion turns over 360 ms.
  - Heading: "Legend V → Mythic. Done."

**Rules:**
- No backdrop painting.
- Skip is not needed under 1 s.
- Reduced motion: instant final state.
- Phones: the same ladder at 44 px emblems.

**Effort:** M. **Depends on:** the Rank Ladder. **Assets:** AS-01. **Backend:** no.

**IMPECCABLE-046 · storefront · `/orders/:id/progress` · progress details · all viewports · P2 · fix**

**Seen** on 5304:
- "Estimated start window: 11/6/2026, 12:52:01 PM GMT+7 – 11/17/2026, 7:50:58 AM GMT+7".
- "Estimated finish window: 11/18/2026, 1:37:11 PM GMT+7 – 11/16/2026, 12:24:37 PM GMT+7".

**Problem:** seconds and a US numeric date format, while the update above uses "15 Nov, 09:12".

(The finish window ending before it starts is a fixture artefact: the parent confirmed that non-curated dates are independent random values, per environment.md §5. That part is dropped.)

**Specification:**
- One date format product-wide: "Sat 15 Nov, 09:12", with time zone abbreviation only when it differs from the viewer's own.
- No seconds.
- Ranges as "15–17 Nov".

**Effort:** S. **Backend:** no.

**Re-check of the order timeline wording against 5304** (as asked):
- **IMPECCABLE-028 stands.** The 5304 completed record still says "Completed" (pill), "Finished" (chip), "Your order is finished.", "In progress → Completed" and the "Done" step.
- **IMPECCABLE-036 and the 5301 admin record:** not re-checked on 5304 (admin is not on that instance). Its finding is about repeated status and customer-voiced copy, not event action names, so it does not depend on the fixture bug.
- The payment record on 5304 reads well: "Your turn · Suggest a time to play · Work starts once a time is confirmed." This is a good model for the other states.
