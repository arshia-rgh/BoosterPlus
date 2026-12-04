# Impeccable: asset requests

Nothing here was generated, downloaded or invented. Each item is a request to the owner.

General rules for every image:
- sRGB with an embedded profile.
- Deliver a master, plus AVIF and WebP exports at the sizes listed.
- No characters, logos or art from Mobile Legends (Moonton) or any other game or site unless the owner holds the rights. AS-01 depends on that check.

---

## AS-01 · Rank emblem masters (10 tiers)

- **Purpose:** the faces of the Rank Ladder medallions and stops. This is the core imagery of the proposed identity.
- **Use:**
  - home hero ladder;
  - configurator Goal step (`/games/:slug/boosting/custom`);
  - package page;
  - boosting list cards;
  - the Details-step strip;
  - every tier: Full 3D textures, plus the Light and Static CSS sprite.
- **Type:** raster, transparent.
- **Specification:**
  - 10 files: warrior, elite, master, grandmaster, epic, legend, mythic, mythical-honor, mythical-glory, mythical-immortal.
  - 1024×1024 masters, PNG with straight alpha, sRGB, centred with 6% padding.
  - Exports:
    - 3D textures: 512² and 256² AVIF with alpha, about 25 KB each at 512.
    - CSS sprite: one horizontal strip at 176 px and 352 px cells, replacing `ranks-176-v1.webp` (91 KB). Target 140 KB for the @2x sprite.
- **Art direction:** these are the existing in-game rank emblems. The site already ships them at 176 px. The request is for higher-resolution, clean-alpha masters of the same emblems.
- **Rights:** the owner must confirm the right to use Moonton's emblems. If that cannot be confirmed, use the declined path below.
- **Generation prompt:** not applicable. Source them from the owner's licensed asset kit; do not generate copies of a third party's emblems.
- **Variants:** 1 set.
- **If declined or rights unclear:** commission or generate an **original** set of 10 tier medallions:
  - one silhouette family;
  - metal ramp bronze → silver → gold → jade-crystal → star-crown;
  - roman-numeral-free faces.
  - Prompt: "Set of ten original esports rank medallions for a progression ladder, front view, centered, transparent background, each a distinct heraldic shape escalating in ornament from plain bronze shield to radiant crowned crystal crest, polished metal with subtle enamel, consistent lighting from top left, crisp edges, game UI asset, no text, no letters, no numbers".
  - Negative prompt: "text, letters, numerals, watermark, logo, character, face, background scene, blur, drop shadow, cropped".

## AS-02 · Studio environment map for the medallions

- **Purpose:** believable metal reflections on the 3D medallion rims.
- **Use:** the Rank Ladder 3D (Full tier) only.
- **Type:** HDR environment.
- **Specification:**
  - Equirectangular, 1024×512 master in Radiance HDR or OpenEXR.
  - Shipped as a prefiltered 128² cube or an RGBE PNG, about 40 KB.
  - Linear colour.
  - Soft studio: one large warm softbox top-left, one cool rim strip behind, dark green-black (`#07110E`) surround.
- **Art direction:** a neutral product-photography studio. No objects, no sky.
- **Generation prompt:** "Equirectangular HDRI of a dark product photography studio, one large rectangular warm softbox upper left, one narrow cool vertical strip light behind subject, deep green-black walls, no objects, no windows, smooth gradients".
- **Negative prompt:** "furniture, people, windows, sky, text, visible equipment clutter".
- **Variants:** 1.
- **If declined:** use Three.js `RoomEnvironment` (procedural, 0 bytes) and accept generic reflections.

## AS-03 · Service door: Boosting

- **Purpose:** the Boosting door on home and hub; it replaces the throne-stairs painting.
- **Use:** `/` services row and `/games/:slug` service door, default state.
- **Type:** still render.
- **Specification:**
  - 4:3. 1600×1200 master, AVIF at 480, 800 and 1200 w (about 40, 70 and 110 KB).
  - Phone crop 4:3 at 800 w.
  - Must read at 280 px wide.
- **Art direction:**
  - Three original rank medallions (from AS-01, or the declined-path originals) stand on a rising line of thin jade light.
  - Ground `#07110E`, studio lighting, shallow depth of field on the lowest medallion.
  - No people, no landscape.
- **Prompt:** "Product render, three ornate metal rank medallions standing upright on a gently rising thin glowing jade line, ascending left to right, dark green-black seamless studio background, warm key light from top left, cool rim light, shallow depth of field, premium, minimal, 4:3".
- **Negative prompt:** "people, characters, castle, landscape, sky, text, numbers, violet, purple, clutter, lens flare".
- **Variants:** 3.
- **If declined:** a CSS composition of 3 sprite emblems (AS-01) on a jade hairline arc. No bitmap needed.

## AS-04 · Service door: Shop

- **Purpose:** the Shop door; it replaces the treasure-chest painting.
- **Use:** `/` services row and the hub service door.
- **Type:** still render.
- **Specification:** same as AS-03.
- **Art direction:**
  - A small pile of cut blue gems (cool cyan-blue, true diamond refraction) on a matte dark plinth, with one gem in focus.
  - Studio light, dark green-black ground.
- **Prompt:** "Product photography of a small pile of brilliant-cut blue gemstones on a matte dark plinth, cyan-blue refraction and sparkle, one gem in sharp focus, dark green-black seamless background, soft warm key light top left, subtle cool rim, premium e-commerce render, 4:3".
- **Negative prompt:** "treasure chest, gold coins, hands, text, logo, purple, fantasy castle, clutter".
- **Variants:** 3.
- **If declined:** a typographic door ("Diamonds & passes" with a mono "275" numeral).

## AS-05 · Service door: Accounts

- **Purpose:** the Accounts door; it replaces the five-hero line-up, which implied the characters are for sale.
- **Use:** `/` services row and the hub service door.
- **Type:** still render or composited UI.
- **Specification:** same as AS-03.
- **Art direction:**
  - A phone, three-quarter view, showing a **generic, original** game profile screen: rank medallion, a heroes count, a skins count.
  - Placed on a dark plinth.
  - It must not reproduce any real game UI.
- **Prompt:** "Three-quarter product render of a modern smartphone on a dark plinth, screen shows an original minimal game profile card with a metal rank medallion and two stat counters, no real game branding, dark green-black studio background, soft key light, 4:3".
- **Negative prompt:** "real game logos, Mobile Legends UI, characters, hands, text paragraphs, violet, clutter".
- **Variants:** 3.
- **If declined:** a typographic door (rank emblem plus "Reviewed accounts").

News uses no picture: a typographic door.

## AS-06 · Licensed game key art (optional)

- **Purpose:** the game hub header, when the owner holds rights to official key art.
- **Use:** `/games/:slug`, hero.
- **Type:** still.
- **Specification:**
  - 16:9 at 2400×1350, AVIF at 800, 1200 and 1800 w (target ≤ 180 KB at 1800).
  - Phone 4:3 crop at 900 w.
- **Art direction:** official art only, unaltered.
- **Prompt:** not applicable.
- **Variants:** 1 per game.
- **If declined:** the hub header has no picture (title, promise, doors).

## AS-07 · Shop item renders (Diamonds tiers and Pass)

- **Purpose:** they replace the 3D low-poly gems on the shop item page and the logo stand-in on pass cards.
- **Use:** `/games/:slug/shop/:id` intro frame; shop list cards when the product has no art of its own.
- **Type:** still, transparent.
- **Specification:**
  - 1:1 at 1200×1200 PNG with alpha.
  - AVIF with alpha at 400 and 800 w (about 30 and 60 KB).
  - 5 renders: tier 1 (1 gem), tier 3 (small pile), tier 5 (pile), tier 7 (overflowing pile), and a pass (a premium ticket card with a gem inset, no text).
- **Art direction:** the same gems as AS-04, isolated on transparency, consistent light.
- **Prompt (tier 5):** "Isolated product render on transparent background, a medium pile of brilliant-cut cyan-blue gemstones, true refraction and caustic sparkle, soft warm key light top left, cool rim light, premium e-commerce, square".
- **Pass prompt:** "Isolated product render on transparent background, a premium metallic ticket card tilted slightly, single cyan-blue gemstone inset at center, no text, soft studio lighting, square".
- **Negative prompt:** "text, numbers, logo, coins, chest, hands, background, purple".
- **Variants:** 2 each.
- **If declined:** the typographic card ("275 / Diamonds"). It is already good on the shop list.

## AS-08 · Customer sign-in vignette (optional)

- **Purpose:** a quiet brand moment on the customer `/login` only. Staff logins get nothing.
- **Use:** `/login` at ≥ 1024, above the card.
- **Type:** not needed if AS-01 exists: compose 3 emblems in CSS.
- **If declined:** no art.

## AS-09 · Optional one-shot intro video (only if the owner wants a cinematic moment)

- **Purpose:** a 5–6 s brand intro that ends exactly on the first frame of the live Rank Ladder hero.
- **Use:** `/` hero, first visit per session, ≥ 768 px, not under reduced motion, Save-Data or the Static tier.
- **Type:** pre-rendered 3D video. Real 3D renders, not zoomed stills, so the camera motion carries depth.
- **Specification:**
  - 6.0 s at 30 fps (180 frames). Hard cut to the live scene at frame 180, with no loop.
  - Encodes:
    - desktop 1920×1080, HEVC (Main, keyframe every 30, about 1–1.5 MB);
    - H.264 High at about 2–3 MB;
    - AV1 at about 0.8–1.2 MB;
    - phone 720×1280 HEVC at about 0.8 MB, H.264 at about 1.5 MB.
  - Delivered as an image sequence master (EXR or 16-bit PNG, Rec.709/sRGB) **and** the encodes.
  - Last-frame poster 1920×1080 AVIF at about 60 KB.
  - Muted, no audio track.
- **Shot list:**

  | Time | Beat |
  |---|---|
  | 0.0–1.2 s | Black `#07110E`. A thin jade line draws left to right, rising. |
  | 1.2–2.6 s | Ten medallions rise into place along the line, bronze to crown, each landing with a soft contact shadow. Camera dollies back at a steady 10%. |
  | 2.6–4.4 s | The light travels up the line from the 5th medallion to the 7th. Those two medallions turn to face the camera. |
  | 4.4–6.0 s | The camera settles to the exact framing, lens (fov 18 equivalent) and lighting of the live Rank Ladder hero. The final frame must match the live first frame pixel-for-pixel in composition. |

- **Prompt (for a generative video tool, if used instead of a 3D artist):** "Six-second product animation, dark green-black studio, a thin glowing jade line draws upward left to right, ten ornate metal rank medallions rise into place along it from bronze to crowned crystal, soft contact shadows, slow camera pull-back, light travels up the line, final frame static and centered, premium, minimal, no text".
- **Negative prompt:** "characters, faces, castle, landscape, sky, text, logos, violet, lens flare, fast cuts, shaky camera".
- **Variants:** 2 (one with the line drawing, one without).
- **If declined:** no intro. The hero ladder plays its 600 ms first-view fill. This is the recommended default.

## Not requested

- **No scroll-story video, image sequence or chapter pictures:** the review recommends removing the scroll storyline (findings §2–3).
- **No replacement for the castle sign-in art:** remove it.
