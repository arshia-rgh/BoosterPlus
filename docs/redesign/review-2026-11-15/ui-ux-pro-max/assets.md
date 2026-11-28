# ui-ux-pro-max: asset requests

Nothing here was generated, downloaded or invented by this reviewer. Each request needs the owner's approval and, where marked, a rights confirmation.

---

## A1: Rank emblem set (10 ranks)

- **Purpose:** the main object of the new identity and the rank-ladder control.
- **Exact use:**
  - `/games/:slug/boosting/custom`, rank ladder (UXPRO-020): all ten ranks on the track; the selected "From"/"To" ends larger.
  - `/games/:slug/packages/:pack`: read-only ladder.
  - Home hero ladder (UXPRO-002).
  - Booster order cards and the customer order recap: small 20 px inline emblems.
  - Account listing fallback cards (UXPRO-034).
- **Type:** raster with alpha, or SVG if the source allows.
- **Technical spec:**
  - 10 emblems: Warrior, Elite, Master, Grandmaster, Epic, Legend, Mythic, Mythical Honor, Mythical Glory, Mythical Immortal.
  - Square 1:1, centred, transparent background, 8% safe margin.
  - Sizes 64, 128 and 256 px (1×/2×/4× of the 64 px use), one sprite sheet per size: 10 cells in a row.
  - sRGB, AVIF (q 70) plus WebP fallback. Target ≤ 60 KB for the 128 px sheet and ≤ 140 KB for the 256 px sheet. No mobile variant; the 64 px sheet serves phones.
- **Art direction:** the in-game look players recognise.
- **Rights:** the current site ships an MLBB rank sprite (`artwork/scenes/ranks-128-tokens.webp`). These are Moonton's designs. **The owner must confirm in writing that PLAYORA may use them commercially.**
- **Prompt:** not applicable if the official emblems are licensed (export at higher resolution from the licensed source).
- **If the rights are not confirmed:** see A1-alt.
- **Variants:** 1 set.
- **Fallback if declined:** A1-alt; if that is declined too, text-only rank chips (rank name + division in Geist Mono) with a tier colour bar.

## A1-alt: Original PLAYORA tier badges (only if A1 rights are not confirmed)

- **Purpose, use and spec:** the same as A1.
- **Type:** SVG preferred (ten flat badges, 2 colours each, 2 px stroke at 64 px).
- **Art direction:** a family of 10 shield shapes that grow more complex with rank. Tiers 1–3 are plain shields; 4–6 add wings; 7–10 add crowns and points. Metals move from bronze → silver → gold → jade → champagne-white. Flat, crisp and readable at 20 px. No characters, and nothing resembling Moonton's emblems.
- **Prompt (vector illustration):** "Set of 10 flat vector rank badges for a competitive gaming service, shields that increase in complexity from a plain bronze shield to an ornate crowned champagne-white shield with jade gem, consistent 2px line weight, front view, centered on transparent background, minimal detail readable at 20 pixels, cohesive family, no text"
- **Negative prompt:** "characters, faces, animals, copyrighted logos, Mobile Legends emblems, gradients with noise, 3D render, drop shadow, text, watermark"
- **Variants:** 2 directions to choose from.
- **Fallback if declined:** text chips, as in A1.

## A2: Hero key visual (still, plus an optional short loop)

- **Purpose:** one atmospheric visual on the home hero right column (≥ 1024) and behind the hub header. It replaces the winged-knight portal and all story dioramas.
- **Exact use:** `/` hero (`.home-hero-art` replacement) and `/games/:slug` hub header. Static on every tier. The loop plays only on the Full tier when not reduced-motion and not Save-Data, and always has a visible pause.
- **Type:** still image (required), plus a seamless video loop (optional).
- **Technical spec, still:**
  - 16:10, 1600×1000 and 3200×2000 (2×).
  - Phone crop 4:5, 1080×1350.
  - sRGB, AVIF q 60 with a WebP fallback. Target ≤ 140 KB (1×), ≤ 320 KB (2×), ≤ 90 KB phone.
- **Technical spec, loop:**
  - 6.0 s, 30 fps, seamless (first frame = last frame), 1920×1200 for desktop and 1080×1350 for phone.
  - Rec.709 colour, no alpha.
  - AV1 (`av01.0.08M.08`) plus H.264 High fallback, keyframe every 1 s.
  - Desktop ≤ 1.2 MB, phone ≤ 0.6 MB. These are estimates from my measurements; see `findings.md` §3.
  - Poster = the still.
- **Art direction:** an abstract competitive-game atmosphere, not a character or a fantasy castle. A dark green-black arena floor seen low and close, with soft jade light lines tracing a path that climbs upward and back like a ranked ladder into depth, and faint champagne particles drifting. A calm, premium, night-time feel. The right third stays darker so overlaid UI reads. No text.
- **Prompt (still):** "Cinematic abstract esports arena at night, low camera close to a dark green-black glossy floor, thin glowing jade light lines forming a stepped path that climbs into the distance, faint champagne-gold dust particles in the air, soft volumetric haze, premium and calm, shallow depth of field, high detail, wide 16:10 composition, darker right third for text overlay"
- **Negative prompt:** "characters, people, faces, weapons, castles, dragons, angels, wings, fantasy creatures, logos, text, watermark, purple neon, red, oversaturated, cartoon, low resolution"
- **Prompt (loop):** the same scene. "Slow forward dolly 5% over 6 seconds that loops seamlessly; light lines pulse once gently; particles drift upward slowly; no cuts."
- **Shot list (loop):**
  - 0.0–3.0 s: slow dolly in, particles rise.
  - 3.0–6.0 s: dolly continues, and the light pulse travels up the path; the frame at 6.0 s matches 0.0 s.
  - This is not scroll-driven, so there are no scroll beats.
- **Variants:** 3 stills; 1 loop of the chosen still.
- **Fallback if declined:** no hero art. The hero becomes text plus the rank ladder on the ground colour; the layout already supports `data-art="none"`.

## A3: Service card illustrations (4)

- **Purpose:** one consistent art language for the four service cards on the home and hub pages. It replaces both the current MOBA-character thumbnails and the portal dioramas.
- **Exact use:** home "services" cards and hub "Choose a service" cards (UXPRO-003, UXPRO-036): Boosting, Shop, Accounts, News.
- **Type:** still.
- **Technical spec:**
  - 4:3, 800×600 and 1600×1200 (2×).
  - sRGB, AVIF q 60 + WebP. Each ≤ 70 KB (1×).
  - Phone uses the 1× file at 100% width.
- **Art direction:** product objects lit on the brand ground, in the same lighting and camera for all four:
  - Boosting: an ascending stepped light path with two badge silhouettes (no real emblems).
  - Shop: a stack of faceted generic gems with a soft jade rim light.
  - Accounts: a sleek abstract profile card with stat bars and a shield.
  - News: a folded paper / tablet with a highlighted patch-note list (no readable text).
  - Dark green-black background, a jade key light from the upper left, champagne accents only on small highlights.
- **Prompt (template):** "Studio product render on dark green-black background, [OBJECT], single jade key light from upper left, subtle champagne rim highlights, soft reflection on glossy floor, minimal, premium, centered with space at top, 4:3"
  - Boosting: "a glowing stepped path rising to the right with two blank shield badges at its ends"
  - Shop: "a neat pile of faceted cut gems in teal-green glass"
  - Accounts: "an abstract floating profile card with three stat bars and a small shield icon, no text"
  - News: "a thin tablet showing an abstract highlighted list, no readable text"
- **Negative prompt:** "characters, faces, game logos, Mobile Legends assets, readable text, watermark, purple, red, cluttered background, cartoon"
- **Variants:** 2 per service.
- **Fallback if declined:** a 48 px icon from one set (Phosphor duotone) on a surface tile. No pictures.

## A4: Staff login art

- None requested. The art is removed (UXPRO-040).

## A6: Diamond pack product images (4 tiers)

- **Purpose:** the shop product image when a listing has no art of its own. It replaces the procedural gem scene (UXPRO-004) and the "P" placeholder (UXPRO-033).
- **Exact use:** `/games/:slug/shop` cards and `/games/:slug/shop/:id` media column, chosen by amount: tier 1 (< 100), 3 (< 500), 5 (< 2000), 7 (≥ 2000), as the current item tiers.
- **Type:** still with alpha.
- **Technical spec:**
  - 1:1, 512 px and 1024 px (2×), transparent background.
  - sRGB, AVIF q 65 + WebP. Each ≤ 45 KB (512).
- **Art direction:** generic faceted teal-green gems in 1, 3, 5 and 7 piece arrangements on an invisible plane, with soft contact shadows. Not the in-game diamond icon, unless the owner licenses it (then supply the official icon instead).
- **Prompt:** "Product render of [1|3|5|7] faceted teal-green cut gems arranged neatly, transparent background, soft studio lighting from upper left, gentle contact shadow, crisp edges, premium e-commerce style, square"
- **Negative prompt:** "Mobile Legends diamond icon, logos, text, hands, background scenery, purple, low poly, cartoon"
- **Variants:** 1 set of 4.
- **Fallback if declined:** an amount-first card (big tabular number "275" + "Diamonds" in Geist Mono on a surface tile), which the shop list already does for some products.

## A8: Scroll-driven story video (**not recommended**; specified only in case the owner overrides `findings.md` §3)

- **Purpose:** a scroll-scrubbed replacement for the home story.
- **Exact use:** `/` between the hero and the featured offers. Pinned for 300vh, with the scroll position mapped to `currentTime`.
- **Type:** video.
- **Technical spec:**
  - 12.0 s, 30 fps.
  - Desktop 1920×1080 AV1 4 Mbps with keyframes every 6 frames, plus H.264 High 6 Mbps with keyframes every 6 frames as a fallback. Measured on a comparable synthetic render: about 8.2 MB and 11.2 MB for 14 s, so about 7 MB / 9.6 MB for 12 s.
  - Phone 720×1280 H.264 2.5 Mbps with keyframes every 6 frames: about 3.9 MB.
  - Rec.709, no alpha, `moov` atom at the start, served with byte ranges.
  - Poster for every beat (AVIF 1600 px, ≤ 120 KB each) for reduced motion, Save-Data and the first paint.
- **Art direction:** one continuous camera move through a single original world: the A2 arena. No cuts, no characters, no fantasy architecture.
- **Shot list and scroll positions** (percent of the pinned 300vh):
  - 0–20% (0.0–2.4 s): low on the arena floor; the light path appears. Beat text "Pick your climb".
  - 20–45% (2.4–5.4 s): the camera follows the path up two steps; two badge silhouettes light at the ends. Beat text "See the estimate".
  - 45–70% (5.4–8.4 s): the path segment fills with jade light as the camera rises. Beat text "A booster plays it".
  - 70–100% (8.4–12.0 s): the camera arrives at the top; champagne particles burst softly; it settles on a wide calm frame. Beat text "Done, with proof".
  - The beat text is DOM, not baked into the video.
- **Prompt:** "Single continuous 12-second cinematic camera move through an abstract dark green-black esports arena, starting low on a glossy floor, following a stepped path of thin jade light lines that climbs upward, two blank shield silhouettes light up at the ends of the path, the path fills with jade light, ending on a wide calm view with faint champagne-gold particles, volumetric haze, premium, no cuts"
- **Negative prompt:** "characters, people, faces, castles, dragons, angels, text, logos, Mobile Legends assets, purple, red, fast cuts, camera shake, flicker"
- **Variants:** 1.
- **Fallback (recommended):** don't build it; use the four plain sections in `findings.md` §2 with the optional A2 loop.
