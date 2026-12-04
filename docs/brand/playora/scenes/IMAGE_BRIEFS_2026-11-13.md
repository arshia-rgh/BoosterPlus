# Image briefs to replace the Pinterest pictures — 13 November 2026

These briefs describe seven images to generate as rights-clean replacements for the Pinterest pictures. Each fills one place in the 3D storyline. Every brief is written so an image-generation agent can use it directly.

## Rules for every image

**Rights.** The images must be original.
- No Mobile Legends characters, skins, logos, map or UI, and no other existing game's or artist's work.
- Never name a game or an artist in a prompt.
- Keep the generator's terms and the prompt with each file, as proof of rights.

**Format.**
- PNG or maximum-quality JPEG, sRGB.
- At least 2560 × 1440 for landscape images and 2048 × 2048 for the square image.
- No upscaling artefacts, no watermark, no signature.
- No text, letters, numbers, logos, currency symbols, HUD, UI frames or borders.

**Crops.** Every image is shown in three crops: a wide 21:9 strip (the hub), a near-square crop (the story stage, about 0.95:1), and a phone crop (about 1:1). So:
- Keep the main subject inside the central 50% of the width.
- Keep it between 25% and 75% of the height.
- Extend plain scenery (sky, mist, landscape) to the left and right edges.

**Depth.** We generate a depth map from each image to give it 3D relief, so the layers must separate clearly:
- a foreground subject with a clean silhouette;
- a midground;
- a soft, hazy background;
- no busy detail touching the silhouettes.

**Layers (strongly preferred; the 3D design depends on them).** Each picture becomes a small 3D diorama built from 3–4 layers that the camera flies through. For each image, deliver as separate files:
- the background alone (sky and far scenery) with the foreground subjects removed and the space painted in;
- the midground subject (for example the stairs, the castle, the chest, the guardian) on a transparent background (PNG with alpha);
- any foreground elements (front rocks, a chest lip, near figures) on transparent backgrounds;
- the flattened full image.

All layers must line up exactly at the same size. If the tool cannot do this, the flattened image alone works, and we cut the layers ourselves at lower quality.

**Painted paths.** Three images (Boosting, Climb, Handoff) need a visible path, because the site places 3D rank emblems on it. The path's exact position is given in each brief. Keep it unobstructed: no character, weapon or effect may cross it.

**Colour.** The website is very dark green-black.
- The images do not have to be green, but should sit well on that background: deep, cool shadows (teal, slate, midnight blue) with a few strong highlights.
- Avoid large areas of purple or magenta.
- Avoid large areas of saturated gold or champagne; the site reserves that colour for prices.
- Jade or emerald light is welcome as an accent.

**Shared style block** (prepend to every prompt):

> Original high-end fantasy action-game splash illustration, painterly yet crisp digital painting, cinematic composition, volumetric god rays and atmospheric haze, rich depth with clear foreground / midground / background separation, cool deep shadows in teal, slate and midnight blue with selective luminous highlights, subtle emerald-jade accent light, ultra detailed, 8k quality, professional key-art finish

**Shared negative prompt:**

> text, letters, numbers, watermark, signature, logo, UI, HUD, frame, border, currency symbol, dollar sign, existing game characters, celebrity likeness, purple-dominant palette, magenta, oversaturated gold, blurry, low resolution, jpeg artefacts, extra limbs, deformed hands, cropped subject, subject touching image edge

---

## 1. Main picture: hero and game hub (replaces M6)

**Size.** 3200 × 1800 (16:9). It must also work cropped to 21:9 and to 1:1.

**Role.** The first thing visitors see, beside the headline "Boosting, accounts and top-ups". It sets the tone: power, ascent, a guardian you can trust.

**Prompt.**
> [style block] A lone armoured guardian-champion soaring above a vast sea of clouds at dawn, original character design, sleek angular plate armour in dark steel and pale silver with thin emerald-jade light lines along the seams, large layered mechanical-feathered wings spread wide, one gauntlet raised holding a glowing jade ring of light, determined expression partially hidden by a crested helmet, three-quarter view flying toward the viewer and slightly left, dynamic diagonal pose, rim light from a low sun behind the clouds, distant floating island spires on the horizon at both sides, layers of cumulus clouds below in cool blue-grey, soft haze, light rays breaking through the clouds

**Composition.**
- Guardian centred at about 50% of the width and 44% of the height.
- Wings within 20%–80% of the width.
- Head in the upper third, never cut off.
- Clouds and sky extend to all edges.
- Lower 25%: soft clouds only, nothing important.

**Depth.** Guardian sharp in front, clouds in two or three soft layers behind, distant spires faint.

---

## 2. Boosting (replaces B1)

**Size.** 3200 × 1800 (16:9). Shown mostly as a near-square centre crop.

**Role.** "We take your rank up." Your current rank emblem sits at the foot of the stairs and your target at the top, joined by a glowing trail.

**Prompt.**
> [style block] A monumental stone staircase rising straight up the centre of a grand celestial arena toward a radiant throne-gate at the summit, tall pillars and banners on both sides, a column of light falling onto the throne from above, four original fantasy champions charging up the flanks of the stairs from both sides (a swordsman in a long coat, an archer, a heavy-armoured warrior with a round shield, a nimble assassin), all in motion and leaning toward the summit, dust and sparks in the air, embers drifting upward, epic upward perspective from the foot of the stairs

**Composition.**
- The staircase centre line is a clear, empty band from about 50% x, 90% y (bottom step) up to about 50% x, 42% y (top step, at the throne base). It is about 12% of the width wide at the bottom and 5% at the top.
- The champions stay in the left 15%–40% and right 60%–85% of the width, never on the central steps.
- The throne-gate sits at about 50% x, 25%–35% y.

**Depth.** Champions in the foreground and midground, stairs receding, throne and light far back.

---

## 3. Shop (replaces S1)

**Size.** 3200 × 1800 (16:9).

**Role.** Diamonds and items for your account. The site will add 3D diamonds that lift out of the chest when you hover.

**Prompt.**
> [style block] An ornate dark-steel treasure chest with its lid open, overflowing with large faceted glowing blue-cyan crystal diamonds, a few diamonds spilling onto a dark stone floor, cool cyan inner glow lighting the chest from inside, faint magical motes rising from the gems, dim vault interior behind with soft arches and haze, reflective highlights on the steel, close three-quarter view, low camera, shallow depth of field on the background

**Composition.**
- The chest is centred at about 45% x, 50% y and fills about 45% of the width.
- The open mouth of the chest, at about 45% x, 40% y, is clearly visible and unobstructed (3D diamonds will rise from there).
- Floor in the lower 20%; dark, soft background.
- No locks with symbols, no coins with marks, no currency signs.

**Depth.** Chest and spilled gems in front, the vault blurred behind.

---

## 4. Accounts (replaces A2)

**Size.** 3200 × 1800 (16:9).

**Role.** Reviewed accounts with their heroes and skins: a collection worth owning.

**Prompt.**
> [style block] A grand hall of champions, five original fantasy heroes posed together as a showcase lineup on a raised stone dais, each in a distinct, richly detailed costume (a crowned knight in dark steel, a sorceress in flowing teal robes with floating runes, a ranger with a long bow and cloak, a masked duelist with twin blades, a giant guardian with a stone hammer), dramatic spotlight beams from above onto each hero, polished floor reflections, tall arched windows with cool light behind, dust in the light beams, heroic confident poses facing the viewer

**Composition.**
- The heroes are spread across 15%–85% of the width, with the most striking hero in the centre (about 50% x).
- Heads in the upper 25%–45% of the height.
- Everyone fully inside the frame, feet visible on the dais (about 75% y).
- Even spacing, so a centre square crop still shows three complete heroes.

**Depth.** Dais and heroes in front, hall and windows behind in haze.

---

## 5. News (replaces N1)

**Size.** 3200 × 1800 (16:9).

**Role.** Patch notes, guides and the state of the world.

**Prompt.**
> [style block] A painted fantasy world map of an original continent seen from a high oblique angle, rendered as a three-dimensional relief: mountain ranges with snowy peaks, a great river delta, dense green forests, a desert in the south, a volcanic region glowing faintly red-orange, scattered tiny castles and towers, ocean in deep teal-blue around the coast, soft clouds drifting over parts of the land, subtle parchment texture at the edges fading into the ocean, cinematic top-left sunlight, no labels

**Composition.**
- The continent fills 15%–85% of the width and 15%–85% of the height, roughly centred.
- Its most interesting landmark (for example the snowy peaks with a citadel) is near 50% x, 40% y.
- Ocean and clouds reach every edge.
- No compass rose, no labels, no grid.

**Depth.** Clouds in front, mountains rising, ocean low.

---

## 6. Climb (replaces C2)

**Size.** 2048 × 2048 (square). The original was portrait; square fits the story stage.

**Role.** "See a climb before you build it." Every rank emblem stands on these steps, from the lowest rank at the bottom to the highest at the top, and visitors click a step to choose their target.

**Prompt.**
> [style block] A long ancient stone stairway climbing from the viewer's feet up a steep mountain ridge into a dramatic storm sky, the stairway winding gently left and right as it rises, low stone walls along both sides, wind-bent trees and rocks beside it, the summit at the top crowned by a glowing gateway of jade light breaking through dark storm clouds, lightning branches in the clouds, rain-swept mist in the valleys on both sides, strong sense of height and ascent, camera low at the bottom of the stairs looking up

**Composition.**
- The centre line of the stairway must be continuous and unobstructed from 47% x, 98% y (wide, near the viewer) up to 50% x, 12% y (narrow, at the summit gate).
- It may wind gently, staying within 40%–60% of the width.
- It is about 30% of the width wide at the bottom and 6% at the top.
- No figures on the stairs.
- The summit gate is at about 50% x, 8%–14% y.

**Depth.** Bottom steps very close, the stairway receding strongly, the summit far away.

---

## 7. Handoff and order moments (replaces H1)

**Size.** 3200 × 2160 (3:2) or 3200 × 1800 (16:9).

**Role.** "How buying works." Your ordered rank waits at the lit gate, reached by the bridge. The same image is the backdrop of the confirmation moments after a payment or a finished order.

**Prompt.**
> [style block] A majestic fortress-citadel on a snowy mountain at dusk, tall spires with warm lit windows, its great main gate glowing with a calm emerald-jade light, a long stone bridge with arches leading from the lower left across a frozen gorge straight to the glowing gate, light snowfall, cold blue mountains and glaciers in the background, a few distant ships frozen in the ice of a bay at the lower right, peaceful arrival mood, the destination at the end of a journey

**Composition.**
- The gate is at about 42% x, 55% y and is the brightest point in the image.
- The bridge deck is a clear, empty path from about 22% x, 75% y (start, lower left) to the gate.
- The citadel's spires rise in 35%–75% x, 5%–45% y.
- Nothing in the top-left corner but sky and mountains.
- No people on the bridge.

**Depth.** Bridge and gorge in front, the citadel in the midground, mountains far back.

---

## Delivery checklist

For each image:
- [ ] The file at the specified size.
- [ ] The prompt used.
- [ ] Generator name and version, with a link to its licence terms.
- [ ] Optional: subject-only PNG with alpha, and the background with the subject removed.

Name the files:
- `main.png`
- `boost.png`
- `shop.png`
- `accounts.png`
- `news.png`
- `climb.png`
- `handoff.png`
