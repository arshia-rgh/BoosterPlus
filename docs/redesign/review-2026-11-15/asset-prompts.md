# Asset prompts for the owner's agent

Design review of PLAYORA, 15 November 2026.

You approved four asset requests in `assets.md` (your answers are in `owner-answers.md`). You said your own agent or tool will make them. This page gives one complete prompt per asset. Each section below can be pasted into your agent as it is: it repeats every rule it needs and does not point to other files.

When your agent has finished, put the files in the drop folder and tell the parent session. The parent checks every file against its spec before anything is used. A file that misses a point comes back with the exact difference.

| # | Asset | What it is | What you give your agent | Files out |
|---|---|---|---|---|
| 1 | Rank emblem set | The ten Mobile Legends rank emblems for the new rank ladder, as clean high-resolution masters and two sprite sheets | Moonton's official emblem images (or the repository copies). The repository has only small copies (largest 400 × 400 px; three are 192 × 192), so pick one of three routes in the section | 14 images (10 masters, 4 sprite sheets), plus a check sheet and a note |
| 2 | Shop item pictures | Pictures for the four diamond tiers, the passes and the bundles | Nothing. They are generated. You choose plain gem piles or chests for the top tiers | 6 pictures × 5 files = 30 images; up to 50 with the 4 optional pictures |
| 3 | Game thumbnail | A small 16:9 crop of the Mobile Legends key art, shown beside the game's name | Official Moonton key art (or the repository's `game-mlbb-1536.jpg`) | 5 images (1 master crop, 4 web files) |
| 7 | Accounts card picture | One 4:3 picture for the Accounts service card | Nothing. It is generated. You approve the picture before it is used | 5 images (1 master, 4 web files), after a first round of 2 or 3 drafts |

**Drop folder.** Everything goes in `docs/brand/playora/redesign-assets-2026-11-15/`, one subfolder per asset:

```
docs/brand/playora/redesign-assets-2026-11-15/
  01-rank-emblems/
  02-shop-items/
  03-game-thumbnail/
  07-accounts-card/
```

Each subfolder holds the files listed in its section and a `HANDOVER.md` note. Nothing goes into the product source folders (`frontend/…`); the implementers wire the files in after the parent's check.

---

## 1. Rank emblem set (ten ranks), path A: re-export of Moonton's official emblems

*Paste everything from here to the next horizontal rule into your agent.*

### Goal

Produce clean, high-resolution masters and two web sprite sheets of PLAYORA's ten existing Mobile Legends rank emblems, from a source the owner holds a licence for, without changing the emblems' design.

### Background you need

PLAYORA sells Mobile Legends: Bang Bang rank boosts. The site's new rank ladder shows ten rank emblems in a row; visitors tap one for their current rank and one for their goal. The owner confirms that Moonton's own images may be used for this, with no separate licensor needed, and that they may be re-exported at higher quality. This is a re-export job: **nothing is redesigned, recoloured or invented**.

The ten ranks, in this exact order (lowest to highest):

| # | Rank | File key |
|---|---|---|
| 01 | Warrior | `warrior` |
| 02 | Elite | `elite` |
| 03 | Master | `master` |
| 04 | Grandmaster | `grandmaster` |
| 05 | Epic | `epic` |
| 06 | Legend | `legend` |
| 07 | Mythic | `mythic` |
| 08 | Mythical Honor | `mythical-honor` |
| 09 | Mythical Glory | `mythical-glory` |
| 10 | Mythical Immortal | `mythical-immortal` |

### What the repository has today (measured 15 November 2026)

These are the only emblem files in the repository. None is high resolution.

| File | Size | Notes |
|---|---|---|
| `frontend/public/artwork/mlbb-ranks/warrior.png` | 400 × 400, RGBA PNG | emblem box 336 × 357 |
| `frontend/public/artwork/mlbb-ranks/elite.png` | 400 × 400, RGBA PNG | 339 × 362 |
| `frontend/public/artwork/mlbb-ranks/master.png` | 400 × 400, RGBA PNG | 348 × 371 |
| `frontend/public/artwork/mlbb-ranks/grandmaster.png` | 400 × 400, RGBA PNG | 325 × 368 |
| `frontend/public/artwork/mlbb-ranks/epic.png` | **192 × 192**, RGBA PNG | 166 × 192: touches the top and bottom edge |
| `frontend/public/artwork/mlbb-ranks/legend.png` | **192 × 192**, RGBA PNG | 156 × 192: touches the top and bottom edge |
| `frontend/public/artwork/mlbb-ranks/mythic.png` | **192 × 192**, RGBA PNG | 160 × 192: touches the top and bottom edge |
| `frontend/public/artwork/mlbb-ranks/honor.png` | 400 × 400, RGBA PNG | Mythical Honor, 344 × 373 |
| `frontend/public/artwork/mlbb-ranks/glory.png` | 400 × 400, RGBA PNG | Mythical Glory, 326 × 375 |
| `frontend/public/artwork/mlbb-ranks/immortal.png` | 400 × 400, RGBA PNG | Mythical Immortal, 323 × 387 |
| `frontend/public/artwork/mlbb-ranks/ranks-176-v1.webp` | 1760 × 176, lossy WebP with alpha | sprite: ten 176 px cells, no gaps, order as above. A derivative of the PNGs |
| `frontend/public/artwork/scenes/ranks-128-tokens.webp` | 1280 × 128, lossy WebP (quality 0.42) with alpha | sprite: ten 128 px cells, made from the 176 sprite. A second-generation derivative |

The PNGs carry no embedded colour profile. Their emblems do not share a baseline: in the 176 px sprite the bottom edges sit between 166 and 175 px.

**Rights.** The owner confirmed on 15 November 2026 that using Moonton's own Mobile Legends images is fine, with no separate licensor or written licence needed. The repository record (`docs/brand/playora/mlbb-rank-artwork-2026-10-26.json`) shows the current copies came from a fan blog and boostmlbb.pro; for the best quality, take the emblems from Moonton's own official sources instead (route A1).

**Violet note.** The Mythic and Mythical Immortal emblems contain violet and lavender gems. PLAYORA's design rule says no violet, but this is Moonton's art: **do not recolour it**. Keep the colours exactly as in the source; the owner decides separately whether that is acceptable.

### Choose one route

The owner chooses; your agent runs only the chosen route.

- **A1. Moonton's official originals (recommended).** Your agent finds the highest-resolution official Moonton versions of the ten emblems (official Mobile Legends website, press or media kit, official social channels, or extracted from the official game client), at least 1024 px or vector, saves them unaltered to `source/`, then re-exports and slices them. Best quality.
- **A2. Upscale the repository copies with a local upscaler.** Works with what is on disk. The seven 400 px emblems upscale acceptably; Epic, Legend and Mythic (192 px) will be soft at the 1024 px master size, because an upscaler can only guess the missing detail. Their tops and bottoms may already be clipped by the source crop, which no upscaler can restore.
- **A3. Faithful redraw.** A faithful vector redraw of each emblem from the repository copies (or better official Moonton references), traced by hand or in a vector tool. Text-to-image generation must not be used for this route: it does not reproduce an emblem faithfully.

### Inputs

- **A1:** Moonton's official original files, saved unaltered in `docs/brand/playora/redesign-assets-2026-11-15/01-rank-emblems/source/`, with the source URL or origin of each written in `HANDOVER.md`. Use the repository files listed above only to confirm which emblem is which.
- **A2:** the ten PNGs in `frontend/public/artwork/mlbb-ranks/` (not the sprites: they are lossy copies of the PNGs). Map `honor.png`, `glory.png` and `immortal.png` to the Mythical Honor, Mythical Glory and Mythical Immortal keys.
- **A3:** the ten PNGs in `frontend/public/artwork/mlbb-ranks/` as tracing references (or larger official Moonton references).

Read the input files; never edit or overwrite them.

### Outputs

All in `docs/brand/playora/redesign-assets-2026-11-15/01-rank-emblems/`.

**Masters (10 files), in `masters/`:**
- `rank-01-warrior-1024.png`, `rank-02-elite-1024.png`, `rank-03-master-1024.png`, `rank-04-grandmaster-1024.png`, `rank-05-epic-1024.png`, `rank-06-legend-1024.png`, `rank-07-mythic-1024.png`, `rank-08-mythical-honor-1024.png`, `rank-09-mythical-glory-1024.png`, `rank-10-mythical-immortal-1024.png`.
- Each: 1024 × 1024 px, PNG, RGBA (8 bits per channel), straight (not premultiplied) alpha, transparent background, sRGB (tagged with the sRGB IEC61966-2.1 profile, or untagged sRGB values; never Display P3 or Adobe RGB).
- **Safe box:** the emblem fits inside the central 880 × 880 px square, that is a 72 px (7%) empty margin on every side. Any margin from 61 px (6%) to 82 px (8%) passes, but use the same margin for all ten.
- **Baseline:** the lowest visible pixel (alpha above 16 of 255) of every emblem sits at y = 952 px, ± 4 px.
- **Centre:** each emblem is centred horizontally, ± 4 px.
- **Equal optical size:** scale each emblem so the ten read as the same size in a row. The main shield body of each emblem is within ± 5% of the others in width; the crowns of the Mythical ranks may rise higher inside the safe box.
- **A3 only, additionally:** `masters/svg/rank-01-warrior.svg` … `rank-10-mythical-immortal.svg`, one per rank, pure vector paths, no embedded raster images, about 6 KB or less each after optimisation (larger is acceptable if the emblem design needs it; note the size).

**Sprite sheets (4 files), in `web/`:**

| File | Pixels | Format | Target size |
|---|---|---|---|
| `ranks-128.avif` | 1280 × 128 | AVIF, 8-bit, 4:4:4, with alpha | about 60 KB or less |
| `ranks-128.webp` | 1280 × 128 | WebP, lossy with alpha | about 60 KB or less |
| `ranks-256.avif` | 2560 × 256 | AVIF, 8-bit, 4:4:4, with alpha | about 140 KB or less |
| `ranks-256.webp` | 2560 × 256 | WebP, lossy with alpha | about 140 KB or less |

- **Layout:** one row of ten square cells, no gaps, no padding between cells, in the order above (cell 0 = Warrior at x = 0, cell 9 = Mythical Immortal). Cell size is 128 px or 256 px.
- **Inside each cell:** each master scaled down as a whole (1024 → 128 or 256) with a high-quality filter (Lanczos3 or equivalent, in linear light if your tool offers it). Margins and baseline scale with it: 9 px and 18 px margins, baseline at y = 119 and y = 238.
- **No phone variant:** phones use the same sheets.
- sRGB, transparent background. Keep alpha edges clean: no white or black fringe around the emblems.
- Lower the encoder quality only as far as needed to meet the size target; if a file cannot meet its target without visible damage at 100% zoom, stop at the cleaner setting and say so in `HANDOVER.md`.

**Check sheet (1 file), in `checks/`:** `check-sheet.png`, the ten emblems on a solid `#06110D` background, shown as rows at 20, 24, 40, 56, 64, 72 and 80 px (scaled from the 256 px sheet), each row in rank order. This is for the review only, not for the site.

**Do not make now:** 512 px or 256 px coin-face versions. Those belong to the 3D coins request, which is waiting for the owner's decision.

### The prompt for your agent, by route

**Route A1 (Moonton's official originals):**

> You are preparing web assets from Moonton's official artwork, which the owner has cleared for use. First find the highest-resolution official Moonton versions (official site, press or media kit, official social channels, or the official game client) of the ten Mobile Legends rank emblems and save them unaltered, with their source, in `docs/brand/playora/redesign-assets-2026-11-15/01-rank-emblems/source/`. The emblems are: Warrior, Elite, Master, Grandmaster, Epic, Legend, Mythic, Mythical Honor, Mythical Glory, Mythical Immortal. Do not change the design, colours or details of any emblem. For each rank, export a 1024 × 1024 px RGBA PNG master in sRGB with a transparent background: the emblem centred inside the central 880 × 880 px safe box (72 px margin on every side), its lowest visible pixel at y = 952 px, and all ten scaled to the same optical size so they sit level in a row. If a source is vector, render it at 1024 directly; if it is raster, downscale with Lanczos3; never upscale in this route (if a source is smaller than needed, stop and report it). Then build two sprite sheets, one row of ten cells with no gaps, Warrior first: 1280 × 128 and 2560 × 256, each as AVIF with alpha and lossy WebP with alpha, at about 60 KB or less (128) and 140 KB or less (256). Make a check sheet on #06110D at 20, 24, 40, 56, 64, 72 and 80 px. Use the file names and folders given in the spec. Then run the self-check list and write HANDOVER.md.

**Route A2 (upscale the repository copies):**

> You are re-exporting Moonton's artwork (cleared by the owner) at a higher resolution with a local upscaler. Read only, never modify: the ten PNGs in `frontend/public/artwork/mlbb-ranks/` (warrior, elite, master, grandmaster at 400 × 400; epic, legend, mythic at 192 × 192; honor, glory, immortal at 400 × 400, which are Mythical Honor, Mythical Glory and Mythical Immortal). Do not use the `.webp` sprites; they are lossy copies. Do not change the design or colours of any emblem, and do not repaint, sharpen artistically or "improve" details.
>
> Upscaler: Swin2SR classical ×2 (`Xenova/swin2SR-classical-sr-x2-64`, ONNX, Apache-2.0), run locally on the CPU or GPU in 256 px tiles blended over a 24 px overlap. This model was already used in this project with the owner's approval; if it is not on this machine, downloading it (about 54 MB) needs the owner's go-ahead first. Upscale colour and alpha: run the model on the RGB channels, and upscale the alpha channel separately with Lanczos3 to the same size (an image model does not handle alpha). Run ×2 twice: 400 → 800 → 1600 px for the seven 400 px files, 192 → 384 → 768 px for Epic, Legend and Mythic. Then scale each result with Lanczos3 so the emblem fits the 880 × 880 px safe box of a 1024 × 1024 transparent canvas, centred, lowest visible pixel at y = 952, all ten at the same optical size. Epic, Legend and Mythic touch the top and bottom edge of their source; check whether anything was clipped and report it rather than inventing the missing part. Colour check: after upscaling, downscale each result back to its source size and compare with the source; every channel's mean must stay within 1 level of 255, and nothing may change hue.
>
> Then build two sprite sheets, one row of ten cells with no gaps, Warrior first: 1280 × 128 and 2560 × 256, each as AVIF with alpha and lossy WebP with alpha, at about 60 KB or less (128) and 140 KB or less (256). Make a check sheet on #06110D at 20, 24, 40, 56, 64, 72 and 80 px, and add a second check sheet, `checks/upscale-compare.png`, showing each source next to its master at the same display size. Use the file names and folders given in the spec. Run the self-check list and write HANDOVER.md, stating plainly which three masters come from 192 px sources.

**Route A3 (faithful redraw):**

> You are redrawing ten Moonton rank emblems as faithful vector artwork (the owner has cleared this). References, read only: the ten PNGs in `frontend/public/artwork/mlbb-ranks/` (warrior, elite, master, grandmaster, epic, legend, mythic, honor = Mythical Honor, glory = Mythical Glory, immortal = Mythical Immortal), or larger references the owner supplies. Trace each emblem as clean vector paths with the same silhouette, proportions, colours (sample them from the reference), shading bands and details; add nothing, remove nothing, do not stylise. Use flat fills and the reference's own gradients only where the reference has them. No text, no embedded raster images. Do not use text-to-image generation. Export each as an optimised SVG, then render each SVG to a 1024 × 1024 px RGBA PNG master in sRGB: centred inside the central 880 × 880 px safe box, lowest visible pixel at y = 952, all ten at the same optical size. Then build two sprite sheets, one row of ten cells with no gaps, Warrior first: 1280 × 128 and 2560 × 256, each as AVIF with alpha and lossy WebP with alpha, at about 60 KB or less (128) and 140 KB or less (256). Make a check sheet on #06110D at 20, 24, 40, 56, 64, 72 and 80 px, and `checks/redraw-compare.png` with each reference next to its redraw. Run the self-check list and write HANDOVER.md.

### Art direction

- The emblems stay exactly as Moonton made them: same shapes, metals, gems, colours and details. No glow, drop shadow, outline, background or plate is added.
- The site's page colour is `#06110D` (dark green-black) and its one accent is jade `#5BE3A0`. These matter only for the check sheet background; never tint the emblems towards them.
- No text, letters, numbers or logos are added. (Any detail that is part of Moonton's emblem stays.)

### Negative prompt

Not applicable to route A1 or A2 (nothing is generated). For route A3, the redraw must avoid: added glow, drop shadows, added outlines, background plates, new ornaments, simplified shapes, colour shifts, violet added where the reference has none, text, watermarks.

### Variants

One set. For route A2, if the 192 px masters look too soft, also deliver a second version of only Epic, Legend and Mythic at the largest size that stays sharp, and say which you recommend. The owner and the parent choose.

### Self-check before handover

Run every check and list the results in `HANDOVER.md`. On macOS, `sips -g pixelWidth -g pixelHeight -g hasAlpha -g space -g profile <file>` reports size, alpha and colour; `avifdec --info <file>` reports AVIF details.

1. Ten masters exist with the exact file names; each is 1024 × 1024, PNG, has alpha, sRGB.
2. The corner pixels of every master are fully transparent; there is no background.
3. Every emblem lies inside the 880 × 880 safe box (no opaque pixel in the outer 72 px; 61–82 px passes if all ten match).
4. Every emblem's lowest opaque pixel is at y = 952 ± 4; every emblem is centred ± 4 px. Write the ten measured values.
5. Four sprite sheets exist: 1280 × 128 and 2560 × 256, AVIF and WebP, with alpha. Cell k starts at x = k × cell size; the order is Warrior to Mythical Immortal.
6. File sizes: each 128 sheet at most about 60 KB, each 256 sheet at most about 140 KB. Write the byte counts.
7. Legibility: on the check sheet, every emblem is recognisable and told apart from its neighbours at 20 px and 24 px. Elite and Grandmaster, and Mythical Honor and Mythical Glory, are the pairs most likely to blur together; say how they read.
8. No fringe: viewed on `#06110D` at 100% and 200%, no white, grey or black halo around any emblem.
9. Colours match the source: compare each master with its source at the same size. No hue shift, no recolouring of the violet gems.
10. No text, watermark or added logo anywhere.
11. Route A2: the colour check (channel means within 1 level) passed, and any clipping in Epic, Legend or Mythic is reported.

### Handover

Send back the `01-rank-emblems/` folder with `masters/`, `web/`, `checks/` (and `source/` for A1, `masters/svg/` for A3), plus `HANDOVER.md` containing:
- the route used (A1, A2 or A3);
- the source files used, each with its SHA-256;
- the licence reference or clause the owner confirmed, in the owner's words;
- the tools, model names and versions, and settings (resize filter, encoder and quality, for A2 the tile size and overlap);
- the self-check results, with measured baselines and file sizes;
- anything that did not meet the spec, and why.

---

## 2. Shop item pictures: diamond tiers, passes and bundles

*Paste everything from here to the next horizontal rule into your agent.*

### Goal

Generate one consistent family of original product pictures for PLAYORA's Mobile Legends shop: four diamond-amount tiers, the passes and the bundles.

### Background you need

PLAYORA sells Mobile Legends: Bang Bang top-ups (diamonds, passes, bundles) in its shop. Today, items without their own picture show grey floating crystals or a grey "P" placeholder. These pictures replace them:
- on the shop item page, in a square frame (shown about 480 px wide);
- on shop cards for passes and bundles (diamond-pack cards keep the large typed amount, such as "275 Diamonds");
- on the Shop service card on the homepage and the game page.

They must be original: not the game's own diamond icon or any game's artwork.

### The items and tiers to picture

The site picks a diamond picture by the amount in the item's title:

| Picture | Amount rule | Shop items it covers |
|---|---|---|
| Diamond tier 1 | under 100 | 50 Diamonds, 55 Diamonds, 86 Diamonds (and the 19, 28 and 44 Diamonds packs) |
| Diamond tier 2 | 100 to 499 | 172, 257, 275 and 344 Diamonds |
| Diamond tier 3 | 500 to 1,999 | 514, 706 and 1,412 Diamonds |
| Diamond tier 4 | 2,000 and over | 2,195, 2,975, 3,688, 4,830 and 6,000 Diamonds |
| Weekly pass | — | Weekly Diamond Pass |
| Bundle | — | Elite Bundle, Collector Bundle |
| *Optional:* Twilight pass | — | Twilight Pass (the monthly-style pass) |
| *Optional:* Membership | — | Starlight Member |
| *Optional:* Collector bundle | — | Collector Bundle, if it should look richer than the general bundle |
| *Optional:* Item token | — | any future item with no better picture |

The six core pictures (four tiers, weekly pass, bundle) are the required set. The four optional pictures are made only if the owner asks for them.

### Inputs

None: generate from the description. No reference images are used, and no game artwork, screenshots or other sites' images may be given to the generator.

### Outputs

All in `docs/brand/playora/redesign-assets-2026-11-15/02-shop-items/`.

Picture names: `diamonds-tier1`, `diamonds-tier2`, `diamonds-tier3`, `diamonds-tier4`, `pass-weekly`, `bundle`; optional `pass-twilight`, `membership-starlight`, `bundle-collector`, `item-token`.

For each picture name, five files:

| File | Pixels | Format | Target size |
|---|---|---|---|
| `masters/<key>-2048.png` | 2048 × 2048 (at least 1200 × 1200 if the tool cannot reach 2048) | PNG, RGBA 8-bit, straight alpha | no limit |
| `web/<key>-480.avif` | 480 × 480 | AVIF with alpha, 8-bit, 4:4:4 | about 30 KB or less |
| `web/<key>-480.webp` | 480 × 480 | WebP, lossy with alpha | about 30 KB or less |
| `web/<key>-960.avif` | 960 × 960 | AVIF with alpha, 8-bit, 4:4:4 | about 70 KB or less |
| `web/<key>-960.webp` | 960 × 960 | WebP, lossy with alpha | about 70 KB or less |

- Square, 1:1. sRGB (tagged sRGB or untagged sRGB values; never Display P3).
- **Transparent background.** The only non-object pixels are the soft contact shadow, which is neutral dark (near black), semi-transparent (at most about 40% opacity at its darkest) and fades to fully transparent. No floor, no backdrop colour baked in. It must look right on the page colour `#06110D`.
- **Framing:** the object fills about 72% of the frame height (between 68% and 76%), centred horizontally; the shadow sits under it. Nothing touches the frame edge.
- The 960 file is the @2x version of the 480 display size; there is no separate phone file.
- Web files are scaled down from the master with Lanczos3 or equivalent.

Also deliver `checks/contact-sheet.png`: every final picture at 480 px on a `#06110D` background in one grid, plus each at 120 px, for the review only.

### Art direction

- **One family.** The same camera for every picture: three-quarter view from about 20–25° above, centred. The same key light: a soft warm key light from the upper left, one crisp highlight, and a faint jade (`#5BE3A0`) rim light from behind. Same render style, same gem cut, same shadow.
- **Gems:** original brilliant-cut faceted gems in cyan-blue to blue-green, with clear physically believable refraction and a little sparkle inside the stone (no bursts or flares outside it).
- **Diamond tiers:** across the four tiers, only the quantity changes. Tier 1: one gem. Tier 2: about three gems. Tier 3: a small heap (about 8–12). Tier 4: a generous heap (about 25–40).
- **Metals:** brushed silver, pewter or dark steel. Avoid gold and champagne: on PLAYORA, champagne is reserved for prices.
- **Colours:** the page ground is `#06110D` (dark green-black) and the one bright accent is jade `#5BE3A0`. Never violet, lavender, purple, magenta or pink, anywhere, including in gem reflections and in the Twilight pass.
- **Content rules:** no text, letters, numbers or logos in the image. No characters, faces or hands. No Mobile Legends icons, emblems or artwork, and nothing copied from any other game or site.
- Studio product photography feel: premium, calm, crisp detail. Nothing else in the frame.

**Two directions for the diamond tiers. The owner picks one:**
- **Direction A, plain gem piles (recommended by four of the five reviewers):** every tier is loose gems only, no container, chest, box or plinth.
- **Direction B, containers for the higher tiers (suggested by one reviewer):** tiers 1 and 2 stay as loose gems; tier 3 is a small dark leather pouch, open, with gems spilling out; tier 4 is a small open chest in dark wood with brushed pewter fittings (not gold), overflowing with gems.

**Passes and bundle (same in both directions):**
- **Weekly pass:** a premium ticket card in brushed silver, tilted slightly, with a single cyan-blue gem inset at its centre (or, as an alternative, a stamped ticket with a small jade wax seal). No writing on the ticket.
- **Bundle:** a small open case or crate in dark wood or dark steel with pewter fittings, holding a mix of a few gems, a folded ticket card and one small sealed pouch. No writing.
- **Optional Twilight pass:** the same ticket card as the weekly pass, in a deeper blue-green night tone with a darker gem. Not violet.
- **Optional Starlight membership:** a brushed silver card or pendant with a small star-cut cyan gem. No writing.
- **Optional collector bundle:** the bundle's case, larger and richer, with more gems and two ticket cards.
- **Optional item token:** a single brushed pewter coin with one inset cyan gem, plain face, no symbol or letter.

### Generation prompts

Run one prompt per picture. Keep the seed, camera and lighting settings fixed across the set where your tool allows.

**Diamond tiers (Direction A; fill the bracket per tier: "a single" / "a small group of three" / "a small heap of about ten" / "a generous heap of about thirty"):**
> Isolated product render on a transparent background, [a single | a small group of three | a small heap of about ten | a generous heap of about thirty] original brilliant-cut gems in cyan-blue to blue-green, physically accurate refraction with subtle sparkle inside the stones, cool studio lighting with one crisp highlight, soft warm key light from the upper left and a faint jade-green rim light from behind, soft neutral contact shadow only, three-quarter view from about 20 degrees above, centred, the gems filling about 72 percent of the frame height, square, premium product photography, crisp detail, no other objects.

**Diamond tiers 3 and 4 (Direction B):**
> Isolated product render on a transparent background, [a small open dark leather pouch with about ten | a small open chest in dark wood with brushed pewter fittings, overflowing with about thirty] original brilliant-cut gems in cyan-blue to blue-green, physically accurate refraction with subtle sparkle inside the stones, soft warm key light from the upper left, one crisp highlight and a faint jade-green rim light from behind, soft neutral contact shadow only, three-quarter view from about 20 degrees above, centred, filling about 72 percent of the frame height, square, premium product photography, crisp detail.

**Weekly pass:**
> Isolated product render on a transparent background, a premium brushed-silver ticket card tilted slightly, a single cyan-blue brilliant-cut gemstone inset at its centre, plain surface with no writing, soft warm key light from the upper left, one crisp highlight and a faint jade-green rim light from behind, soft neutral contact shadow only, three-quarter view from about 20 degrees above, centred, filling about 72 percent of the frame height, square, premium product photography.

**Bundle:**
> Isolated product render on a transparent background, a small open case in dark wood with brushed pewter fittings holding a few cyan-blue brilliant-cut gems, a folded plain silver ticket card and one small sealed dark pouch, no writing anywhere, soft warm key light from the upper left, one crisp highlight and a faint jade-green rim light from behind, soft neutral contact shadow only, three-quarter view from about 20 degrees above, centred, filling about 72 percent of the frame height, square, premium product photography.

For the optional pictures, adapt the weekly pass or bundle prompt with the description under Art direction, keeping every other phrase.

### Negative prompt

Use for every picture:
> text, letters, numbers, writing, watermark, logo, the Mobile Legends diamond icon, game icons, coins with symbols, hands, people, characters, faces, background scenery, floor, backdrop colour, glow, sparkle bursts, lens flare, bokeh, gold, champagne, brass, purple, violet, lavender, magenta, pink, low-poly look, cartoon outline, cropped edges

Add for Direction A diamond tiers: `chest, box, crate, pouch, plinth, pedestal, bowl`.
Add for the passes: `chest, box, crate, plinth`.
For the bundle and the Direction B containers, leave out `chest`, `box` and `crate` (they are the subject) but keep `plinth, pedestal`.

### Variants and how to choose

Work in two steps.

1. **Test round (send before the full set):** in `tests/`, deliver
   - two lighting or style tests on diamond tier 2 (for example a cooler and a warmer key light), as 960 px PNG;
   - diamond tier 4 in Direction A and in Direction B, as 960 px PNG.

   The owner picks one look and one direction. Choose by: the gems read clearly as cyan-blue at 120 px; the picture feels calm next to a dark green page; tier 4 looks clearly larger than tier 3; nothing looks like the game's own diamond icon.
2. **Full set:** every core picture (and any optional ones requested) in the chosen look and direction, with all five files each.

### Self-check before handover

List the results in `HANDOVER.md`. On macOS, `sips -g pixelWidth -g pixelHeight -g hasAlpha -g space -g profile <file>` and `avifdec --info <file>` report the basics.

1. Every picture key has its five files with the exact names; masters at 2048 × 2048 (or at least 1200 × 1200), web files at exactly 480 × 480 and 960 × 960.
2. Every file has alpha; the four corners are fully transparent; the only semi-transparent area outside the object is the contact shadow.
3. sRGB in every file; no Display P3 or other wide-gamut profile.
4. File sizes within target: 480 files at most about 30 KB, 960 files at most about 70 KB. Write the byte counts.
5. The object fills 68–76% of the frame height in every picture and is centred; nothing touches the edge. Write the measured percentages.
6. Consistency across the set: the same camera angle, the same light direction, the same gem colour and cut, and the contact shadows sit on the same baseline. Across the four diamond tiers only the quantity changes (and, in Direction B, the container).
7. Legibility at small size: at 120 px on `#06110D`, each picture is clear, and the four tiers are told apart by quantity alone.
8. No text, letters, numbers, logos or symbols anywhere, including on tickets, coins and case fittings.
9. No violet, lavender, purple, magenta, pink, gold or champagne tones (check gem reflections and the Twilight pass closely).
10. No resemblance to the Mobile Legends diamond icon or any game's item art.

### Handover

Send back the `02-shop-items/` folder with `tests/`, `masters/`, `web/` and `checks/`, plus `HANDOVER.md` containing:
- the image tool and model with version, and the settings (seed, sampler or quality setting, resolution, any upscaling step and its model);
- the exact prompt and negative prompt used for each picture;
- the chosen look and direction (A or B);
- confirmation that no reference images or third-party art were used as inputs, and the generator's terms for commercial use;
- the self-check results with measured sizes and fill percentages.

---

## 3. The game's key art as a small thumbnail

*Paste everything from here to the next horizontal rule into your agent.*

### Goal

Crop and export official Moonton Mobile Legends: Bang Bang key art into a small 16:9 thumbnail that identifies the game beside its name.

### Background you need

PLAYORA shows a small picture beside the game's name on the games directory (`/games`) and beside the title on the game page (`/games/mobile-legends`). It is shown at most 160 × 90 px (for example 114 × 64). It is the only place the game's own art appears. It is not a banner, backdrop or header band.

This is a crop and export job. **Nothing is generated, repainted or retouched.** The picture stays the official art, unaltered apart from cropping and resizing.

### Inputs

- **Official Moonton key art** (from the official site, press kit or social channels), saved unaltered in `docs/brand/playora/redesign-assets-2026-11-15/03-game-thumbnail/source/`, at least 320 × 180 px and ideally a large original (such as 2400 × 1350 or bigger), unaltered.
- The repository already has `frontend/public/catalog-assets/game-mlbb-1536.jpg` (1536 × 1024, 3:2, sRGB). The owner has cleared Moonton's images for use, so it may be used as the input; prefer a larger official original if one is found.

Read the input; never edit or overwrite it.

### Outputs

All in `docs/brand/playora/redesign-assets-2026-11-15/03-game-thumbnail/`.

| File | Pixels | Format | Target size |
|---|---|---|---|
| `masters/mlbb-thumb-master.png` | the largest 16:9 crop the source allows (for example 1536 × 864 from a 1536 × 1024 source) | PNG, RGB, no alpha | no limit |
| `web/mlbb-thumb-160x90.avif` | 160 × 90 | AVIF, 8-bit, no alpha | about 10 KB or less |
| `web/mlbb-thumb-160x90.webp` | 160 × 90 | WebP, lossy, no alpha | about 10 KB or less |
| `web/mlbb-thumb-320x180.avif` | 320 × 180 (@2x) | AVIF, 8-bit, no alpha | about 20 KB or less |
| `web/mlbb-thumb-320x180.webp` | 320 × 180 (@2x) | WebP, lossy, no alpha | about 20 KB or less |

- Exactly 16:9. sRGB (convert from any other profile with a perceptual conversion, then tag sRGB or leave untagged sRGB values). No transparency.
- All four web files use the same crop as the master, scaled down with Lanczos3 or equivalent.
- One file set per game. Only Mobile Legends is needed now.

Also deliver `checks/thumb-preview.png`: the 320 × 180 file shown at 160 × 90, 114 × 64 and 80 × 45 next to the words "Mobile Legends: Bang Bang" in white on `#06110D`, for the review only.

### Art direction

- **Crop:** a 16:9 window on the most recognisable part of the art, normally one hero's face or upper body or the strongest silhouette, filling at least 40% of the frame height so it still reads at 114 × 64 px.
- **Exclude text and logos:** choose a crop with no game wordmark, publisher logo, rating badge, caption or other lettering. If no good 16:9 crop avoids them, stop and report it with the two best options.
- **Unaltered:** no colour grading, sharpening beyond a light amount after downscaling, retouching, added vignette, border, overlay or text.
- The page around it is dark green-black `#06110D`. If the crop has a very bright or very busy edge, note it; do not edit the art to fix it.

### Generation prompt and negative prompt

Not applicable: this picture must not be generated. Do not run any image generator on it, including for "clean-up" or "extension".

### The prompt for your agent

> You are making a small thumbnail from Moonton's official key art (cleared by the owner). The input is official Mobile Legends: Bang Bang key art in `docs/brand/playora/redesign-assets-2026-11-15/03-game-thumbnail/source/`. Do not generate, repaint, extend or retouch anything. Find a 16:9 crop that shows the most recognisable part of the art (a hero's face, upper body or strongest silhouette, at least 40% of the frame height) and contains no wordmark, logo, badge or lettering. Save the largest such crop as a PNG master in sRGB, without alpha. From it, export 160 × 90 and 320 × 180 versions as AVIF and lossy WebP, sRGB, no alpha: about 10 KB or less at 160 × 90 and 20 KB or less at 320 × 180. Use Lanczos3 for scaling, then at most a light sharpen. Make a preview sheet showing the thumbnail at 160 × 90, 114 × 64 and 80 × 45 beside the game's name in white on #06110D. If no clean 16:9 crop exists, stop and send the two best candidate crops with the problem described. Use the file names and folders given in the spec. Run the self-check list and write HANDOVER.md.

### Variants and how to choose

Send two or three candidate crops first, as 320 × 180 PNGs in `tests/`, if the art offers more than one good focal point. Choose by: recognisable at 114 × 64; no text or logo; reads clearly against `#06110D`. Then deliver the full set for the chosen crop.

### Self-check before handover

1. Five files with the exact names; web files exactly 160 × 90 and 320 × 180; the master exactly 16:9 (width ÷ height = 1.777…, within one pixel).
2. No alpha channel in any file.
3. sRGB in every file.
4. File sizes: 160 × 90 files at most about 10 KB, 320 × 180 files at most about 20 KB. Write the byte counts.
5. The crop is the same in all four web files and the master.
6. No wordmark, logo, badge, caption or lettering anywhere in the crop.
7. Legible at 114 × 64 and still identifiable at 80 × 45 on the preview sheet.
8. Nothing altered apart from cropping, resizing and at most a light sharpen; colours match the source.

### Handover

Send back the `03-game-thumbnail/` folder with `source/`, `masters/`, `web/`, `checks/` (and `tests/` if made), plus `HANDOVER.md` containing:
- the source file name, pixel size and SHA-256;
- the owner's written confirmation of the licence for this file, in the owner's words;
- the crop rectangle in source pixels (x, y, width, height);
- the tools and settings (scaling filter, sharpening, encoder and quality);
- the self-check results with byte counts.

---

## 7. A picture for the Accounts service card

*Paste everything from here to the next horizontal rule into your agent.*

### Goal

Generate one original 4:3 picture for the Accounts card in PLAYORA's service rows, showing a generic game-account profile card, for the owner to approve before it is used.

### Background you need

PLAYORA is a marketplace for Mobile Legends: Bang Bang rank boosts, shop top-ups and game accounts. The homepage and the game page show one card per service. The Accounts card needs a picture; the other cards use existing material. The picture appears in a card shown from about 280 px wide (phones show it full width). The card's words are page text, never part of the picture.

The current Accounts art has violet in it; the new picture must have none.

### Inputs

None: generate from the description. No reference images, game screenshots, game interface elements or other sites' images may be given to the generator.

### Outputs

All in `docs/brand/playora/redesign-assets-2026-11-15/07-accounts-card/`.

| File | Pixels | Format | Target size |
|---|---|---|---|
| `masters/accounts-card-1600x1200.png` | 1600 × 1200 | PNG, RGB, no alpha | no limit |
| `web/accounts-card-800.avif` | 800 × 600 | AVIF, 8-bit, no alpha | about 70 KB or less |
| `web/accounts-card-800.webp` | 800 × 600 | WebP, lossy, no alpha | about 70 KB or less |
| `web/accounts-card-1600.avif` | 1600 × 1200 (@2x) | AVIF, 8-bit, no alpha | aim for about 160 KB or less (no agreed limit; report the size) |
| `web/accounts-card-1600.webp` | 1600 × 1200 (@2x) | WebP, lossy, no alpha | aim for about 160 KB or less (no agreed limit; report the size) |

- Exactly 4:3. sRGB. No transparency. No separate phone file: phones use the 800 px file.
- Web files are scaled down from the master with Lanczos3 or equivalent.

Also deliver `checks/card-preview.png`: the picture at 280 × 210, 400 × 300 and 800 × 600 on a `#06110D` page, for the review only.

### Art direction

- **Subject:** an original, minimal game-account profile card, floating at a slight angle (three-quarter view), on its own or shown on a phone screen. On the card: one metal rank medallion (an original, plain round medallion with a simple abstract mark, not any game's rank emblem) and two simple stat counters for heroes and skins, drawn as small abstract glyphs (for example a simple helmet shape and a simple brush shape) with filled bars or dots instead of numbers.
- **No readable text:** no words, letters or numbers anywhere, including on the card, phone or interface.
- **Ground:** dark green-black, matching `#06110D` at the picture's edges so the picture sits seamlessly in a dark card. A soft reflection on a glossy dark floor is allowed.
- **Light:** a single jade (`#5BE3A0`) key light from the upper left, subtle highlights, soft shadows. Jade appears only as light and as small accents on the card.
- **Composition:** the subject sits in the lower two-thirds and slightly right of centre; keep the top quarter calm and dark ("space at the top"). The medallion and both counters must still read when the picture is 280 px wide.
- **Colours:** never violet, lavender, purple, magenta, pink or red. Avoid gold and champagne: on PLAYORA, champagne is reserved for prices. Metals are silver, pewter or dark steel.
- **Content rules:** no characters, faces or hands; no Mobile Legends interface, icons, emblems or artwork; no logos or brands of any kind.
- Premium and minimal, studio product render.

### Generation prompt

> Studio product render on a dark green-black background (#06110D): an original, minimal game profile card floating at a slight three-quarter angle, showing a plain silver metal rank medallion with a simple abstract mark and two simple stat counters drawn as small abstract glyphs with filled bars instead of numbers, no readable text, no letters, no numbers, no real game branding or interface; a single jade-green (#5BE3A0) key light from the upper left, subtle highlights, soft reflection on a glossy dark floor, premium and minimal, 4:3, the subject in the lower two-thirds slightly right of centre, calm empty dark space at the top.

Phone variant (one of the drafts):
> The same original minimal profile card shown on the screen of a plain dark phone with no brand marks, the phone at a slight three-quarter angle, everything else as above.

### Negative prompt

> characters, people, faces, hands, game logos, Mobile Legends interface, game rank emblems, readable text, letters, numbers, words, paragraphs, watermark, brand marks, purple, violet, lavender, magenta, pink, red, gold, champagne, cluttered background, scenery, glow halos, lens flare, cartoon

### Variants and how to choose

1. **Draft round:** two or three drafts in `tests/`, as 1600 × 1200 PNG: at least one with the card on its own and one with the card on a phone screen.
2. **Choosing:** the owner picks one (and may reject all). Choose by: the medallion and both counters read at 280 px wide; nothing looks like text; the edges blend into `#06110D`; no violet or red anywhere; it feels calm next to the other service cards.
3. **Final:** the chosen draft, cleaned up if needed, as the full file set. The picture is used only after the owner's approval of this final.

### Self-check before handover

1. Five files with the exact names; the master and the 1600 files exactly 1600 × 1200, the 800 files exactly 800 × 600 (4:3).
2. No alpha channel in any file.
3. sRGB in every file.
4. File sizes: 800 files at most about 70 KB; report the 1600 files' sizes. Write the byte counts.
5. At 280 × 210 the medallion and both counters are recognisable.
6. No text, letters, numbers, logos or brand marks anywhere, including on the phone and the card. Zoom to 200% to check for fake lettering.
7. No violet, lavender, purple, magenta, pink, red, gold or champagne tones.
8. The edges of the picture are close to `#06110D`, so it shows no visible box on a dark page.
9. The top quarter is calm and free of the subject.
10. The medallion is original and does not resemble any game's rank emblem; there are no characters, faces or hands.

### Handover

Send back the `07-accounts-card/` folder with `tests/`, `masters/`, `web/` and `checks/`, plus `HANDOVER.md` containing:
- the image tool and model with version, and the settings (seed, quality setting, resolution, any upscaling step and its model);
- the exact prompt and negative prompt for each draft and for the final;
- which draft the owner chose, in the owner's words;
- confirmation that no reference images or third-party art were used as inputs, and the generator's terms for commercial use;
- the self-check results with byte counts.

---

Not included here: request 4 (intro clip) and request 8 (scroll video) are declined, and requests 5 and 6 (3D coins and their lighting file) wait for the owner's side-by-side decision, so no coin faces, coins or lighting files are made now.
