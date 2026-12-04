# Asset requests for the owner (Phase 3)

Design review of PLAYORA, 15 November 2026. This is the single list of pictures, 3D files and videos the redesign could use, merged from the five reviewers' asset lists and the final register (`register.md` §8.12 and §8.13).

## How this works

**There are 8 requests:**
- **1 required:** the rank emblems.
- **3 optional:** item pictures for the shop, the game's own key art as a small thumbnail, and a short intro clip.
- **4 that only matter if a decision goes a certain way:** the 3D emblem coins, a lighting file for them, an Accounts card picture, and a scroll video.

**Nothing is invented, downloaded or generated without your answer.** No reviewer made any of these files, and nobody will until you reply.

**Each request needs one answer from you:**
- **Approve:** have it made to the spec below.
- **Decline:** the agreed fallback is used instead. Every request has one, and the site works without any of the optional files.
- **Supply my own file:** you provide it, and it is checked against the spec (see "How I will check your files" at the end).

**Who makes an approved file is your choice.** It could be your own tool or agent, or someone you commission. Please name who, once, here:

`Producer for approved requests: ___`

**Words used on this page:**
- **AVIF and WebP:** modern compressed image formats. Each request asks for both, so every browser gets one it can show.
- **PNG:** a lossless image format, used for the master copy you keep.
- **Alpha:** a transparent background, so the picture sits on the page colour without a box.
- **sRGB:** the standard colour setting for screens.
- **"@2x":** a version twice as large, so it stays sharp on high-resolution screens such as Retina laptops and most phones.
- **H.264 and AV1:** two video formats. H.264 plays everywhere; AV1 is smaller where it is supported.
- **Rank ladder:** the new row of the ten rank emblems, from Warrior to Mythical Immortal, which visitors tap to choose their current rank and their goal.
- **D1–D13:** the open decisions in `owner-decisions.md`.

**Rules that apply to every file:**
- **Colours:** the page colour is the dark green-black `#06110D`. Jade green `#5BE3A0` is the one bright accent. Never violet, lavender or magenta.
- **Content:** no text, letters, numbers or logos inside any image; all words stay on the page.
- **Rights:** no characters, logos or artwork from Mobile Legends, its publisher Moonton, or any other game or website, unless you hold the rights to them.
- **Colour space:** sRGB for every image (3D files have their own rule, given with request 5).
- **Master copy:** for every image, a full-size master in PNG, plus the AVIF and WebP versions listed.

---

## Required

### 1. Rank emblem set (ten ranks)

**What it is for.** These are the ten emblems on the new rank ladder, the main new element of the design. They appear in:
- the custom boost configurator (`/games/mobile-legends/boosting/custom`), in the "Your goal" step;
- the homepage's top section;
- each fixed package page (`/games/mobile-legends/packages/…`);
- the "Custom boost" band at the top of the boosting list, as a still ladder;
- featured offer cards;
- the order page of a finished boost;
- the purchase summary ("Epic II ★1 → Mythic ★1");
- booster order cards, as small 20 px emblems;
- account listings that have no screenshot, at 64 px.

**Status.** Required. Every reviewer asks for it. Request 5 (3D coins) and request 4 (intro clip) build on these designs.

**The rights question (please answer first).** The site currently uses a sprite of the Mobile Legends rank insignia (`ranks-128-tokens.webp` and `ranks-176-v1.webp`). All five reviewers believe these are the publisher's (Moonton's) designs, not PLAYORA's.
- Are they your own artwork, or licensed to you for commercial use?
- If they are licensed, may they be redrawn or re-exported at higher quality?
- If you can't confirm either, original PLAYORA emblems should be made instead (path B below), and the current sprite should not be redrawn or copied.

`Rights answer: (A) licensed, may be re-exported / (B) not licensed, make originals / (C) other: ___`

**Technical spec (agreed by the reviewers, merged):**
- **Files:** 10, one per rank: Warrior, Elite, Master, Grandmaster, Epic, Legend, Mythic, Mythical Honor, Mythical Glory, Mythical Immortal.
- **Master:** 1024 × 1024 px, square, PNG with a transparent background (alpha), sRGB. The emblem is centred with an empty margin of 6–8% on every side (the reviewers gave 6% and 8%; either works).
- **For the flat rank ladder:** two sprite sheets, each a single row of the 10 emblems.
  - 128 px cells: AVIF plus WebP, about 60 KB or less.
  - 256 px cells: AVIF plus WebP, about 140 KB or less.
  - These cover the largest on-screen size (the goal emblem, 72–80 px depending on decision D2) on sharp screens, down to the 20 px inline use.
- **For path B only:** SVG files are preferred, one per rank, no embedded pictures, about 6 KB or less each.
- **Readability:** each emblem must be recognisable at 20–24 px. All ten share the same optical size and baseline, so they sit level in a row.
- **No mobile variant:** phones use the same sheets.
- **If you approve the 3D coins (request 5):** add 512 × 512 and 256 × 256 versions with transparency (AVIF, about 25 KB each at 512) for use as coin faces.

**Art direction.**
- **Path A (licensed):** the existing emblems, unchanged, as clean high-resolution masters taken from your licensed source. Nothing is generated.
- **Path B (originals):** a family of ten badges that grows from plain to precious, so that each rank is told apart by shape and metal before any detail is read.
  - Plain shield shapes at the bottom, adding ornament as the rank rises.
  - Jade appears as an accent from the middle ranks.
  - Crowned forms for the three Mythical ranks.
  - Flat or lightly shaded, with crisp edges and no glow. Nothing resembling the game's own icons.

The reviewers proposed different metal ladders for path B. Pick one, or let the producer offer both:

| Rank | Ladder 1 (taste and threejs, close to each other) | Ladder 2 (unslop, uxpro and impeccable, simplified) |
|---|---|---|
| Warrior | iron | bronze |
| Elite | steel | bronze, more ornate |
| Master | bronze | silver or steel |
| Grandmaster | silver | silver, more ornate |
| Epic | jade enamel on silver | gold |
| Legend | gold with deep green | gold with a jade inlay |
| Mythic | dark metal with jade or teal | jade crystal |
| Mythical Honor | dark metal or white gold with gold or pearl | crowned |
| Mythical Glory | crowned, gold with warm amber | crowned, more ornate |
| Mythical Immortal | crowned platinum, finely engraved | radiant crowned crest |

**Generation prompt (path B; merged from the unslop, uxpro and impeccable prompts):**
> A set of ten original rank badges for a competitive game ladder, front view, each centred on a transparent background, one cohesive family. The shapes escalate in ornament from a plain shield at the lowest rank to a radiant crowned crest at the highest; the metal moves from dull bronze through steel and gold to jade and a crowned top tier; a small jade inlay appears from the middle ranks upward. Flat or lightly shaded with one soft highlight band, crisp edges, consistent lighting from the upper left, consistent size and baseline, readable at 24 pixels. No text, no letters, no numbers, no glow.

**Negative prompt:**
> text, letters, numbers, numerals, watermark, logo, Mobile Legends emblems, copies of any existing game's rank icons, characters, faces, animals, background scene, glow, drop shadow, photoreal 3D render, noisy gradients, purple, violet, magenta, cropped edges

**Variants.**
- Path A: one set.
- Path B: two style directions first (for example flat metal and line-engraved), then one full set of ten in the chosen direction.

**If declined.**
- Path A: the current sprite is kept, re-exported at 2× and 3× from its source.
- If no emblems can be used at all: the ladder shows text rank labels (the rank name and division in the number font) with a small coloured tier mark, and no emblem.

`Owner answer: ___`

---

## Optional

### 2. Item pictures for passes, bundles and diamond tiers

**What it is for.**
- **The shop item page** (`/games/mobile-legends/shop/…`): the picture in its square frame, replacing today's floating grey 3D crystals. For diamond packs, a supplied picture may sit beside the large amount.
- **Shop cards for passes and bundles:** replacing today's grey "P" logo placeholder. Diamond-pack cards stay as the large typographic amount ("275 Diamonds") even if pictures exist; that is agreed.
- **The Shop service card** on the homepage and the game page, which shows an item picture where one exists.

**Status.** Optional. All five reviewers suggest it. Nothing depends on it, because every item already has a typographic fallback.

**Technical spec (merged):**
- **Shape:** square, 1:1 (agreed).
- **Master:** at least 1200 × 1200 px (2048 × 2048 if possible), PNG with a transparent background, sRGB.
- **Delivery:** AVIF with transparency plus WebP, at 480 px (about 30 KB or less) and 960 px (about 70 KB or less). 960 px covers the 480 px display size on sharp screens.
- **Framing:** the object fills about 72% of the frame height, centred, with a soft contact shadow under it.
- **Consistency:** the same camera for every picture (three-quarter view, from about 20–25° above) and the same key light from the upper left. Across the diamond tiers, the only thing that changes is how many gems there are.
- **No mobile variant:** phones use the 480 px file.

**The set.**
- **Four diamond tiers, by amount, matching the tiers the shop uses today:**
  - under 100: one gem;
  - under 500: about three gems;
  - under 2,000: a small heap;
  - 2,000 and over: a generous heap.
- **A weekly pass:** a premium ticket card with a single gem inset, or a stamped ticket with a jade seal.
- **A bundle:** a case or crate of mixed items.
- **Optionally:** monthly pass, membership, collector bundle and a generic item token (proposed by one reviewer).

**Art direction.**
- Original faceted gems, in the cyan-blue to blue-green range, with clear refraction and one crisp highlight.
- Studio light, a faint jade rim light, and nothing else in the frame.
- Not the game's own diamond icon, unless you license it (then supply the official icon instead).
- Four reviewers want plain gem piles with no chest, box or plinth. One reviewer (taste) suggested containers (a pouch, a chest, a vault) for the higher tiers. Tell the producer which you prefer.

**Generation prompt (merged from the threejs, impeccable, uxpro and unslop prompts):**
> Isolated product render on a transparent background, a [single | small group of three | small heap | generous heap] of original brilliant-cut gems in cyan-blue to blue-green, physically accurate refraction with subtle sparkle, cool studio lighting with one crisp highlight, soft warm key light from the upper left and a faint green rim light, soft contact shadow only, three-quarter view slightly from above, centred, square, premium product photography, crisp detail.

**Pass prompt (impeccable):**
> Isolated product render on a transparent background, a premium metallic ticket card tilted slightly, a single cyan-blue gemstone inset at its centre, no text, soft studio lighting, square.

**Negative prompt:**
> text, numbers, logo, the Mobile Legends diamond icon, chest, box, plinth, coins, hands, characters, background scenery, glow, sparkle bursts, lens flare, purple, violet, low-poly look, cartoon outline

**Variants.** Two lighting or style tests on one tier first, then the chosen look for every picture.

**If declined.** The typographic tile: the amount set large with "Diamonds" under it, or the pass name in type. It never falls back to the "P" logo; that is agreed.

`Owner answer: ___`

### 3. The game's own key art, as a small thumbnail

**What it is for.** A small picture that identifies the game:
- beside the game's name on the games directory (`/games`);
- beside the title on the game page (`/games/mobile-legends`).

It is the only place the game's own art appears.

**Status.** Optional. Use it only if you hold the rights to official Mobile Legends key art. Nothing is generated for this request: it can only be your own licensed file.

**Technical spec:**
- **Display size:** at most 160 × 90 px, at 16:9 (agreed). For example 114 × 64 fits.
- **Supply:** at least 320 × 180 px (twice the display size), or a larger master such as 2400 × 1350, unaltered.
- **Delivery:** AVIF plus WebP, sRGB, no transparency, about 20 KB or less at 320 px.
- **Count:** one per game, as each game goes live.

**Art direction.** The official art only, unaltered. Not a backdrop, not a banner, not a header band (all agreed against).

**Generation prompt.** Not applicable: this must not be generated.

**If declined.** No thumbnail. The game's name stands alone (agreed).

`Owner answer: ___`

### 4. Short intro clip on the homepage (at most 4 seconds)

**What it is for.** A brief animated introduction in the homepage's top section that ends exactly on the live rank ladder, so the hand-over is invisible. All five reviewers say the homepage is complete without it. It is offered only in case you want one cinematic moment.

**Status.** Optional; the reviewers' default is to decline it.
- It uses the rank emblem designs (request 1).
- It shows 3D coins, so it fits best if you also approve request 5. If you decline the 3D coins, the clip would need to end on the flat ladder instead. The reviewers didn't specify that case.
- Open decision **D11:** a Skip button, or no button with any click, key or scroll ending the clip at once.

**Agreed rules:**
- At most 4 seconds; plays once per visit; muted; no loop.
- Only on desktop screens at least 1024 px wide, with a mouse, on computers capable of the richest graphics mode.
- Never shown to visitors who have asked their device to reduce motion or save data.
- Its final frame matches the live ladder's layout exactly.

**Technical spec (merged; values not agreed are marked):**
- **Duration and frame rate:** up to 4.0 s, at 30 frames per second (impeccable and threejs; unslop proposed 24).
- **Frame:** it must match the live ladder's box in the hero. The reviewers proposed 1440 × 1080, a 4:3 frame for the ladder's right-hand column (threejs), and 1920 × 1080 (impeccable). Choose once the hero layout is built.
- **Formats:** H.264 High (MP4) and AV1 (WebM). HEVC is optional.
- **Size:** aim for about 1.2–2.6 MB in H.264 and less in AV1 (the reviewers' estimates range across this).
- **Other:** colour standard BT.709 (the video equivalent of sRGB); no audio track; a keyframe about once per second.
- **Poster:** the last frame as an AVIF image, about 80 KB or less, shown instead of the clip whenever the clip doesn't play.
- **Source master:** EXR or 16-bit PNG frames, if the producer works in 3D.

**Shot list (merged from the threejs and impeccable versions):**

| Time | What happens |
|---|---|
| 0.0–1.0 s | The dark ground. A thin jade line draws itself from left to right: the ladder's track. |
| 1.0–2.4 s | The ten emblem coins land on their places along the line one after another, from Warrior to Mythical Immortal, each with a soft contact shadow. |
| 2.4–4.0 s | The camera eases in slightly while the two default emblems (Epic and Legend) lift and turn to face the viewer. It settles on the live ladder's exact framing and lighting, and holds. |

**Art direction.** Real 3D renders (not zoomed still pictures), so the camera movement shows depth. Studio light; no scenery, particles, lens flares or text.

**Generation prompt (merged from the threejs and impeccable prompts):**
> A four-second product animation on a near-black dark green background. A thin glowing jade line draws itself from left to right. Ten metal medallions with enamel faces land one after another on stations along the line, from plain bronze to an ornate crowned crest, each with a soft contact shadow. The camera eases in slightly as two medallions lift and turn to face the viewer, then holds on a static, centred final frame. Clean studio lighting, physically based metal, premium, minimal, no particles, no text.

**Negative prompt:**
> characters, faces, fantasy scenery, castle, landscape, sky, fire, lightning, particles, lens flare, text, logos, violet, purple, camera shake, fast cuts, loop

**Variants.** One or two (impeccable suggests one with the line drawing and one without).

**If declined.** No clip. The ladder fills once (600 ms) on the first view, which is the agreed default.

`Owner answer: ___`

---

## Only if a decision goes a certain way

### 5. 3D emblem coins ("medallions")

**What it is for.** In the richest graphics mode only (desktop computers with a mouse and capable graphics), the two chosen emblems on the rank ladder (current rank and goal) can be drawn as lit 3D coins. Everyone else sees the flat emblems from request 1.

They appear on:
- the configurator;
- the homepage's top section;
- package pages.

**Status.** Only if you approve the optional 3D after seeing it side by side with the flat version.
- Only the two chosen ranks are ever drawn in 3D. Every rank can be chosen, so all ten coins plus one blank coin (for other games) are needed.
- The coin faces come from request 1, and the rights answer there applies here too.
- Open decision **D10:** the size limits.

**Technical spec (from threejs, updated by the rounds):**
- **Files:** 11 coins in glTF 2.0 binary (`.glb`): the ten ranks plus one blank face.
- **Shape:**
  - A round coin, diameter 1.0 unit, thickness 0.16.
  - A bevelled rim of 0.04.
  - The emblem in low relief on the front face (0.02–0.04 deep), the back face plain.
  - Centre pivot, front face pointing +Z, Y up.
  - At most 6,000 triangles each. A shared rim mesh is allowed.
- **Materials:**
  - PBR metallic-roughness: rim metal and face enamel per rank.
  - Textures neutral, with no lighting baked in.
  - Colour textures in sRGB; the roughness/metal and surface-detail textures in linear colour.
- **Textures:** 1024² masters, delivered as 512² (enough for the on-screen size of 64–80 px on sharp screens). The coins are compressed with meshopt; textures go in as WebP rather than KTX2 (threejs's later answers dropped KTX2).
- **Size limits:**
  - The two coins shown first total at most 130 KB (agreed). The rest load only when a visitor picks them.
  - Per-coin and total limits are decision **D10**: 60 KB each / 600 KB total, or 45 KB each / 450 KB total, or 450 KB for the set with no per-coin limit.
- **No animation inside the files:** the turn is done in code.
- **Mobile variant:** none, because phones never get the 3D.

**Art direction (threejs, with impeccable's materials):**
- Coin-like medallions with a confident silhouette.
- Each rank is told apart by its rim metal and face colour before the emblem is read.
- Progression from humble to precious; see the ladders in request 1.
- A brushed-pewter or polished-metal feel, crisp edges, no glow, no text.

**Generation prompt (threejs; one coin per run, change the rank line):**
> Game-ready 3D medallion, round coin shape, 1 : 1 : 0.16 proportions, bevelled metal rim, low-relief emblem on the front face, PBR materials, neutral studio textures without baked lighting, clean topology under 6000 triangles, glTF. Rank: EPIC, polished silver rim, deep jade-green enamel face, emblem of a stylised shield with a single rising chevron. Crisp edges, readable silhouette at small size, premium trophy feel.

**Negative prompt:**
> text, letters, logos of real games or brands, characters, faces, gems glued on, glow, baked highlights or shadows, gradient background, plastic look, cartoon outline, detail that disappears below 64 px

**Variants.** Two style explorations first (Epic and Mythical Immortal), then the full set of 11.

**If declined.** No 3D anywhere. The flat ladder is used on every device (agreed).

`Owner answer: ___`

### 6. Lighting file for the 3D coins

**What it is for.** Believable reflections on the metal rims of the 3D coins (request 5).

**Status.** Only if request 5 is approved, and only if the side-by-side review finds the rims look flat with the free built-in studio lighting (`RoomEnvironment`, which costs 0 bytes). That built-in lighting is the agreed default.

**Technical spec (impeccable):**
- **Master:** an equirectangular HDR environment (a 360° studio image) at 1024 × 512, in Radiance HDR or OpenEXR, linear colour.
- **Delivery:** a pre-filtered 128² cube or an RGBE PNG, about 40 KB.

**Art direction.** A neutral product-photography studio:
- one large warm softbox at the upper left;
- one narrow cool strip light behind;
- dark green-black walls (`#06110D`);
- no objects, no windows, no sky.

**Generation prompt:**
> Equirectangular HDRI of a dark product photography studio, one large rectangular warm softbox upper left, one narrow cool vertical strip light behind the subject, deep green-black walls, no objects, no windows, smooth gradients.

**Negative prompt:**
> furniture, people, windows, sky, text, visible equipment clutter

**Variants.** One.

**If declined.** The built-in studio lighting (agreed default).

`Owner answer: ___`

### 7. A picture for the Accounts service card

**What it is for.** The Accounts card in the homepage's service rows and on the game page.

**Status.** Only if decision **D7** allows newly commissioned product pictures for the service cards. The other cards need nothing new:
- Boosting uses the emblem pair from request 1.
- Shop uses an item picture from request 2 where one exists.
- News is a text card.

If D7 goes the other way ("existing material only"), the Accounts card shows a real listing's screenshot (or a text line with a real figure) and this request falls away.

**Technical spec (merged from the uxpro and impeccable briefs):**
- **Shape:** 4:3.
- **Master:** 1600 × 1200 px, sRGB, no transparency.
- **Delivery:** AVIF plus WebP at 800 px (about 70 KB or less) and 1600 px.
- **Readability:** it must read when shown 280 px wide.
- **Mobile variant:** none; phones use the 800 px file at full width.

**Art direction.**
- An original, generic game-profile card: a rank emblem and two simple counters (heroes, skins), with no readable text and no real game screens or branding.
- Shown on its own or on a phone screen in three-quarter view.
- Dark green-black ground, a single jade key light from the upper left, no characters.

**Generation prompt (merged from uxpro's Accounts prompt and impeccable's):**
> Studio product render on a dark green-black background: an original, minimal game profile card floating at a slight angle, showing a metal rank medallion and two simple stat counters, no readable text, no real game branding; single jade key light from the upper left, subtle highlights, soft reflection on a glossy floor, premium and minimal, 4:3, space at the top.

**Negative prompt:**
> characters, faces, hands, game logos, Mobile Legends interface, readable text, paragraphs, watermark, purple, violet, red, cluttered background, cartoon

**Variants.** Two or three to choose from.

**If declined.** A real listing's screenshot frame, or a text-led card with a real figure (agreed).

`Owner answer: ___`

### 8. A scroll-controlled story video (not recommended)

**What it is for.** A video that plays forward and back as the visitor scrolls the homepage. All five reviewers recommend **not** making it: a video can't show the visitor's own ranks or prices, scrubbing is uneven on phones, and it costs several megabytes. It is specified only in case you decide to override that advice.

**Status.** Only if you override the recommendation. Open decision **D12:** the quality setting.

**Technical spec (agreed, except where marked):**
- **Length and frame rate:** 12 s at 30 frames per second.
- **Versions:** 1920 × 1080 for desktop and a 720 × 1280 cut for phones.
- **Formats:** AV1 and H.264 High.
- **Keyframes:** one every 6 frames, so scrolling backwards stays smooth.
- **Size limits:** AV1 at most 6 MB and H.264 at most 9 MB for desktop; at most 3 MB for the phone cut.
- **Quality setting (D12):** about 4 and 6 megabits per second (four reviewers), or 3.4 / 5.6 / 1.8 (one reviewer, who measured that the higher setting breaks the size limits).
- **Colour and audio:** BT.709 colour, no transparency, no audio.
- **Web delivery:** the file is set up for streaming (index data at the front of the file, served in pieces).
- **Posters:** a still frame for each story beat, as AVIF at 1600 px, about 120 KB or less each. These are shown first, and instead of the video for visitors who reduce motion or save data.
- **Content:** the video carries no prices, ranks or names. All words stay as page text.

**Art direction.**
- No storyboard was agreed. Two of the three the reviewers wrote were tied to backdrops that were later withdrawn: a night mountain with ten lanterns, and a champion climbing a stair.
- The remaining one (uxpro's) is an abstract, character-free setting: a dark green-black arena floor with a stepped path of thin jade light. It is shown below as written.
- Its arena is still a kind of scenery, which the agreed identity avoids. If you approve this request, you may prefer to ask for the same beats with only the emblem coins and the jade line, like the intro clip in request 4.

**Shot list with scroll positions (uxpro), across a pinned 300 vh section (three screen-heights of scrolling):**

| Scroll | Time | What happens | Page text (not in the video) |
|---|---|---|---|
| 0–20% | 0.0–2.4 s | Low on the dark floor; a path of light appears | "Pick your climb" |
| 20–45% | 2.4–5.4 s | The camera follows the path up two steps; two blank badge shapes light at its ends | "See the estimate" |
| 45–70% | 5.4–8.4 s | The path between them fills with jade light as the camera rises | "A booster plays it" |
| 70–100% | 8.4–12.0 s | The camera arrives at the top and settles on a calm wide frame | "Done, with proof" |

**Generation prompt (uxpro):**
> Single continuous 12-second cinematic camera move through an abstract dark green-black esports arena, starting low on a glossy floor, following a stepped path of thin jade light lines that climbs upward, two blank shield silhouettes light up at the ends of the path, the path fills with jade light, ending on a wide calm view with faint champagne-gold particles, volumetric haze, premium, no cuts.

**Negative prompt:**
> characters, people, faces, castles, dragons, angels, text, logos, Mobile Legends assets, purple, red, fast cuts, camera shake, flicker

**Variants.** One.

**If declined.** No scroll video; the homepage as agreed. This is the recommended outcome.

`Owner answer: ___`

---

## Appendix: withdrawn requests

These were proposed by a reviewer and later withdrawn. They are not part of this batch.

- **Night-mountain hero picture and its phone crop** (unslop A-01, A-02): withdrawn in round 2, because the hero has no backdrop.
- **Hero key art of an original champion on a stair** (taste A1): withdrawn in round 1, because no generated scenery is used.
- **Generated hero clip with the champion** (taste A2): withdrawn in round 1; any clip now follows request 4.
- **News category covers** (taste A4): withdrawn in round 2. News cards are text, or show the article's own image.
- **Customer sign-in backdrop** (taste A5): withdrawn in round 1, because sign-in pages have no art.
- **6-second low-resolution scroll video** (taste A7): withdrawn in round 2 and merged into request 8.
- **Abstract arena hero picture** (uxpro A2, still): withdrawn in round 2, because the hero has no backdrop.
- **Staff sign-in art** (uxpro A4): never requested; the art is removed.
- **Service-card pictures for Boosting, Shop, Accounts and News as a set** (uxpro A3): reduced to request 7. Boosting, Shop and News are covered by existing material, and uxpro itself chose existing material only in round 3.
- **Service "door" renders for Boosting, Shop and Accounts** (impeccable AS-03, AS-04, AS-05): withdrawn in round 2; the cards use real material.
- **Customer sign-in emblem vignette** (impeccable AS-08): withdrawn in round 1, because sign-in pages have no art.
- **Staged service photographs of hands, phones and product cards** (threejs A-05): withdrawn in round 3.
- **Static poster images** (threejs A-06): not needed after the redesign. The 537 existing poster files can be retired; they stay in the repository.
- **Separate environment-lighting asset** (threejs A-02): not needed by default; kept only as the conditional request 6.
- **Retired current artwork:** the story paintings and their depth layers, the portal and hub pictures, the castle sign-in paintings, the sell-section art and the order "moment" pictures. They stop being used on public pages, but the files stay in the repository (unslop "Removed assets", impeccable "Not requested").

## How I will check your files

Every supplied or produced file is checked against its request's spec before it is used:
- **Dimensions and shape:** the pixel size and aspect ratio (for example 1024 × 1024 square, 4:3, 16:9).
- **Format:** PNG, AVIF and WebP for images; glTF binary for 3D; H.264, AV1 or HEVC for video, plus the frame rate, duration and keyframe interval.
- **Transparency:** present where the spec asks for it (emblems, item pictures) and absent where it doesn't.
- **Colour:** sRGB (or linear, where a 3D or lighting file asks for it).
- **File size:** within the target for each delivered version.
- **For 3D files:** triangle count, pivot and orientation, and that the textures carry no baked lighting.
- **Content:** no text, logos or third-party characters; the safe margins and the empty areas the spec asks for.

A file that misses any point goes back with the exact difference noted, and nothing is used until it passes. Files that depend on rights (requests 1, 3 and 5 on path A) are used only after your written confirmation of those rights.
