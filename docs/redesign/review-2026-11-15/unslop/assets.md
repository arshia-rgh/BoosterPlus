# Unslop review: asset requests

Nothing here was generated, downloaded or invented by the reviewer. Each item is a request for the owner. Colour space for every raster: sRGB, 8-bit, edges matched to the page ground `#06110D`.

Summary: A-01 and A-02 are required for the recommended home page. A-04 is required for the Climb redesign (or a rights confirmation for the current sprite). A-03, A-03b and A-05 are optional.

---

## A-01: Home hero scene (desktop and tablet)

- **Purpose.** The single bright element of the storefront. Replaces the winged-knight card, the 3D portal hero and the whole scroll story (UNSLOP-001, -015, -018).
- **Exact use.** `/` hero, full-bleed behind the hero text, from 768 px up; `object-fit: cover`, `object-position: 70% 50%`. Static at all tiers. Not used anywhere else.
- **Type.** Still image (painted background art).
- **Technical spec.**
  - Master 3200×1400 (≈ 2.29:1), PNG, for archiving.
  - Delivery AVIF: 2880×1260 (1440 @2x) ≤ 180 KB; 1440×630 ≤ 70 KB; 1024 w and 768 w crops at 2x ≤ 120 KB / 90 KB. WebP fallback at the same sizes, ≤ 1.4× the AVIF.
  - The left 45% and the bottom 22% must be calm (low detail, low contrast) for the headline and the Climb panel that overlaps the bottom edge.
  - Edges: the outer 6% on all sides fall off to `#06110D` so the image can meet the page without a frame.
  - Optional depth: a 16-bit greyscale depth map at 1600×700 if the owner wants the optional pointer parallax (≤ 8 px).
- **Art direction.** A dark mountain at night. A narrow switchback path climbs from the lower right toward the summit in the upper right third. Ten small lanterns mark the path at even intervals; the lowest is a dim warm-grey, each one higher is a little brighter and greener, the topmost a clear jade (`#5BE3A0`) glow. No people, no characters, no buildings at the summit, nothing heroic. Thin cloud lies over the lower slopes. A clear, deep green-black sky (`#06110D` → `#0B1A14`) fills the left half with a few faint stars. Painted like the background art of a modern Japanese animated film: clean shapes, soft gradients, crisp but quiet detail. The light comes from the lanterns only. It should read in one second as "a climb with ten steps, at night".
- **Generation prompt (ready to paste).**
  > Wide painted background, modern Japanese animated film style. A dark mountain at night seen from a distance. A narrow switchback footpath climbs from the lower right toward the summit in the upper right. Ten small lanterns sit along the path at even intervals; the lowest lantern is dim and grey-warm, each higher lantern slightly brighter and greener, the highest lantern a clear jade green glow (#5BE3A0). Thin low cloud over the lower slopes. Clear deep green-black night sky (#06110D to #0B1A14) filling the left half, a few faint stars, calm and empty for text. Light only from the lanterns, soft and local. Muted greens and blue-greens, no saturated colours apart from the jade lantern. Edges fade softly to #06110D. Composition: subject in the right third, left 45% and bottom fifth calm and low in detail. Aspect 16:7, 3200×1400.
- **Negative prompt.**
  > text, letters, logo, watermark, UI, people, figure, character, silhouette, face, hood, cloak, armour, weapon, sword, wings, angel, halo, castle, temple, gate, ruins, tower, dragon, treasure, chest, crystal, gem, diamond, coins, purple, violet, magenta, pink, neon, lens flare, god rays, HDR, oversaturated, film grain, noise, paper texture, frame, border, vignette ring.
- **Variants.** 3, each from the same prompt with a different path shape (gentle S, tight zig-zag, long diagonal). The owner picks one.
- **Fallback if declined.** No image: the hero becomes text on `--ground` with the Climb preview panel as the visual (product-first hero). Still complete and on-brand.

## A-02: Home hero scene, phone crop

- **Purpose.** Same as A-01 on phones, where a 2.3:1 image would be a thin strip.
- **Exact use.** `/` hero below 768 px, above the h1, full width, 4:5.
- **Type.** Still image, recomposed from the chosen A-01 (not a centre crop: the path must climb vertically).
- **Technical spec.** 1170×1462 master (390 @3x); AVIF 1170 w ≤ 90 KB and 780 w ≤ 50 KB; bottom 30% calm, fades to `#06110D` so the h1 can start over it.
- **Art direction.** The same mountain, path and ten lanterns, path climbing from bottom centre to top right, sky in the upper left.
- **Prompt.** As A-01, replacing the composition line with: "Composition: tall 4:5, the path climbs from the bottom centre to the top right, the highest jade lantern near the top right, the bottom third calm and dark for text. 1170×1462."
- **Negative prompt.** As A-01.
- **Variants.** 1 per chosen A-01 variant.
- **Fallback.** Phone hero without an image (text, then the compact Climb bar).

## A-03 (optional): Hero one-shot clip, not scroll-linked

- **Purpose.** If the owner wants motion on the home page, this replaces the scroll story with a short entrance that never blocks content (§4 of findings: hybrid option).
- **Exact use.** `/` hero from 1024 px up, fine pointer only; plays once after first paint and the poster (A-01) is visible; ends on a frame identical to A-01, then the `<video>` is replaced by the still. Skipped under reduced motion, Save-Data, `deviceMemory < 4` and on phones.
- **Type.** Video.
- **Technical spec.** 1920×840 (and 2880×1260 for DPR ≥ 2 if the budget allows), 24 fps, 4.0 s (96 frames), no loop, no audio. H.264 High (`avc1.640028`) ≤ 1.2 MB and AV1 (`av01.0.08M.08`) ≤ 0.8 MB; keyframe every 48 frames (not scrubbed); `preload="none"`, started by script after `load` + idle. First and last frames: last frame byte-identical in look to A-01 (same lantern states).
- **Shot list (time → content).** Static camera throughout.
  - 0.0–0.6 s: the mountain and path in darkness, all ten lanterns off, sky with stars.
  - 0.6–3.3 s: the lanterns light one by one from the lowest to the highest, 0.3 s apart, each a 0.2 s fade-in; the light spills softly on the path near each lantern.
  - 3.3–4.0 s: the top lantern settles to its jade glow; hold.
- **Prompt (for a video model, using the chosen A-01 as the first and last frame reference).**
  > Static camera. The painted night mountain from the reference image. All ten lanterns along the switchback path start unlit. Over three seconds, the lanterns light one at a time from the lowest to the highest, evenly spaced in time; the lowest glows dim warm-grey, each higher one slightly brighter and greener, the highest a clear jade green. Soft local light on the path around each lantern. Nothing else moves. Ends exactly on the reference image.
- **Negative prompt.** As A-01, plus: camera movement, zoom, pan, flicker, flashing, sparks, particles, fire, smoke, people, animals, birds.
- **Variants.** 2 (lighting rhythm even vs slightly accelerating).
- **Fallback.** A-01 still only (recommended default anyway).

## A-03b (only if the owner overrides the recommendation): scroll-scrubbed hero/story video

Not recommended (findings §4: 6–14 MB desktop, 3–4 MB phone, coarse seeking on iOS). If commissioned anyway:

- **Exact use.** `/` replacing the story section; a sticky full-viewport `<video>` scrubbed by scroll over 300vh; Static posters (three key frames) until the file has fully downloaded; phones get the 720×1280 cut; reduced motion and Save-Data get the three posters only.
- **Technical spec.** 12 s, 30 fps, 360 frames. Desktop 1920×1080, H.264 High, keyframe every 6 frames, 4–5 Mbps (≈ 6–7.5 MB); AV1 at the same GOP ≈ 30% smaller. Phone 720×1280, H.264 k6, 1.5–2 Mbps (≈ 2.3–3 MB). `preload="auto"` only after first paint; scrub enabled when `readyState === 4` and `buffered` covers the full duration. Posters: frames 0, 180, 359 as AVIF ≤ 120 KB each.
- **Shot list with scroll positions** (percent of the 300vh scrub section):
  - 0–10%: the A-01 view, lanterns off; on-page text "Pick where you are and where you want to be".
  - 10–40%: the camera rises slowly along the path; lanterns 1–4 light as the camera passes them; text "Choose a package or build a custom climb".
  - 40–70%: camera continues up past lanterns 5–8; cloud parts; text "See the exact price before you pay".
  - 70–90%: lanterns 9–10 light, the summit comes into view; text "Follow your order until it is done".
  - 90–100%: hold on the summit view with all lanterns lit; text "Build your climb" + button.
- **Prompt.** As A-03 with: "Slow continuous upward camera move along the path from the base to the summit over twelve seconds; lanterns light as the camera passes each one." Negative prompt as A-03.
- **Variants.** 1.
- **Fallback.** A-01 + Climb hero (recommended design).

## A-04: Rank emblem set (10 tiers)

- **Purpose.** The emblems on the Climb ladder (UNSLOP-014), package cards, featured offers, order progress, booster progress. Today the app uses `/artwork/mlbb-ranks/ranks-176-v1.webp`, a 176 px sprite that looks soft when shown at 40 px on Retina and very soft when the 3D camera upscales it.
- **Rights question (please answer first).** Are the current emblems the owner's own artwork or the game publisher's rank icons? If they are the publisher's, the owner must confirm the right to use them commercially; otherwise commission originals as below.
- **Exact use.** Ladder rows (40 px), compact ladder and phone bar (28 px), hover/focus states (ring drawn in CSS, not in the image).
- **Type.** Vector (preferred) or raster set.
- **Technical spec.** One SVG per tier (Warrior, Elite, Master, Grandmaster, Epic, Legend, Mythic, Mythical Honor, Mythical Glory, Mythical Immortal), 48×48 viewBox, ≤ 6 KB each, no embedded raster, no text. If raster: PNG/WebP with alpha at 120, 160 and 240 px square (for 40 px at 1×/… and 3×), ≤ 10 KB each WebP. Consistent optical size and baseline across tiers; readable at 24 px.
- **Art direction (originals).** A family of ten shield-shaped badges that escalate in complexity and metal: dull bronze → steel → gold → engraved gold → green-gold with a jade inlay (Epic and above) → crowned forms for the Mythical tiers. Flat-shaded with one highlight band, no glow, no drop shadow, readable as a silhouette at 24 px. Not copies of any game's icons.
- **Prompt (for an illustrator or a vector-capable model).**
  > A set of ten flat-shaded rank badges for a competitive game ladder, shield silhouettes on a transparent background, escalating from plain bronze through steel, gold and engraved gold to green-gold with a small jade inlay, and three crowned top tiers. One soft highlight band, crisp edges, consistent size and baseline, readable at 24 px. No text, no numbers, no glow, no drop shadow, no game logos.
- **Negative prompt.** text, numbers, letters, glow, outer shadow, 3D render, photoreal, gradients from hue to hue, purple, magenta, copies of existing game rank icons.
- **Variants.** 2 style directions (flat metal vs line-engraved), then one full set.
- **Fallback.** Keep the current sprite only if rights are confirmed, re-exported at 2× and 3× from its source; otherwise use tier names with a coloured 12 px dot (no emblem).

## A-05 (optional): Diamond bundle objects for shop items without art

- **Purpose.** Replaces the 3D crystal-on-plinth item scene (UNSLOP-025) for "Diamonds" items whose supplier has no picture.
- **Exact use.** `/games/:slug/shop/:id` media slot (320×320 at 1×) and shop cards (if the owner wants an image beside the typographic amount). Four tiers by amount: < 100, < 500, < 2,000, ≥ 2,000.
- **Type.** Still images (product object renders).
- **Technical spec.** 960×960 master, transparent background (or exact `#0B1A14` card colour with a soft contact shadow), AVIF/WebP at 640 and 320 px, ≤ 40 KB each.
- **Art direction.** An original faceted blue-green gem shape (not the game's diamond icon), shown as a small pile that grows by tier: 3 gems, a handful, a heap, an overflowing heap on a plain stone tile. Studio light from the upper left, soft contact shadow, slightly from above at 20°.
- **Prompt.**
  > Product render, a small pile of original faceted blue-green gems on a plain dark stone tile, studio light from the upper left, soft contact shadow, seen slightly from above at 20 degrees, isolated on a plain #0B1A14 background, nothing else in frame. [Tier 1: three gems. Tier 2: a handful. Tier 3: a heap. Tier 4: an overflowing heap.] 960×960.
- **Negative prompt.** text, logo, numbers, UI, hands, chest, treasure box, coins, purple, magenta, neon glow, sparkles, lens flare, game diamond icon, film grain.
- **Variants.** 1 set of 4 (after one style test).
- **Fallback.** The typographic amount already used on shop cards ("55" large, "Diamonds" small). Recommended even if A-05 ships.

## Removed assets (for the record, no request)

The review recommends retiring, from public pages, the story diorama pictures and their depth maps and layer cuts, the portal hero/hub pictures, the four hub service thumbnails, the sign-in castle paintings, the sell-section portal art, the order moment pictures and the item crystal scene. They are other people's work: keep the files in the repository; only stop referencing them.
