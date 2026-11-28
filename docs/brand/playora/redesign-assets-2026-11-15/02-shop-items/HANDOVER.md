# Asset 2, shop item pictures: handover

Produced 19 November 2026 by a Claude Code side session using the owner's Krea account (Individual Pro plan, OAuth MCP connection). Spec: `docs/redesign/review-2026-11-15/asset-prompts.md` §2.

## Owner's choices (test round, 19 November 2026)

- **Look:** "2 Warm key (Recommended)", the soft warm key light from the upper left.
- **Direction:** "A Plain gem piles (Recommended)", loose gems only for every tier.
- **Optional pictures** (Twilight pass, Starlight membership, collector bundle, item token): not requested, not made.

The test round is in `tests/`:
- `test-tier2-cool-960.png` and `test-tier2-warm-960.png`
- `test-tier4-direction-A-960.png` and `test-tier4-direction-B-960.png`
- `test-round-sheet.png`, the comparison the owner chose from

## Generator

- **Tool:** Krea (krea.ai), through Krea's MCP server.
- **Model:** **OpenAI GPT Image 2.6 "Flare"** (`openai/gpt-image-2.6-flare`).
- **Why this model:** it is the strongest image model on Krea that returns a true transparent cutout (`background: transparent`). Its sibling GPT Image 2.5 Flare and Qwen Image 2.1 also do, but they rate lower for detail. A transparent cutout means no local background removal, so no extra tool or model download is needed.
- **Settings:** `quality: "max"`, `resolution: "2K"` (2048 × 2048), `aspect_ratio: "1:1"`, `background: "transparent"`, `output_format: "png"`.
- **Seed:** the model exposes no seed, so none was set and none can be recorded. Consistency comes from repeating the same camera, light and material wording in every prompt.
- **Negative prompt:** the model has no separate negative field. The spec's negative terms (plus the Direction A and pass additions) were appended to each prompt as "Strictly avoid: …".
- **No upscaling model.** Each master is the 2048 generation, re-framed with a Lanczos3 resample. The scale factors are in the table below.
- **Inputs:** no reference images, game artwork, screenshots or third-party images were given to the generator. Every picture is text-to-image only.

**Commercial use.** Krea's Terms of Use (krea.ai/terms-of-use, read 19 November 2026, no "last updated" date on the page) say:
- "Krea may allow you to commercialize certain Content generated from the Services, subject to your adherence to our copyright dispute policy and any other restrictions or requirements (including pricing changes) imposed by Krea", and use is "subject to … your specific subscription tier".
- The user keeps their "ownership or license rights" in their submissions and generations, and Krea takes a broad licence to them.
- The terms do not say which tier allows commercial use, and they do not mention the upstream model providers' (OpenAI's) terms. **The owner should confirm on krea.ai/pricing that the Individual Pro plan covers commercial use.**
- If the plan has no private mode, generations may be visible to other Krea users.

## Final pictures, prompts and Krea jobs

All six use the same "warm key" wording:

> **Lighting:** a soft warm studio key light from the upper left, one crisp specular highlight, and a faint jade-green (#5BE3A0) rim light from behind.
>
> **Shadow:** a soft neutral near-black contact shadow directly under the [object], semi-transparent and fading out to fully transparent.
>
> **Camera:** three-quarter view from about 20 degrees above, centred.

| Key | Krea job | Subject wording (rest of the prompt as below) |
|---|---|---|
| `diamonds-tier1` | `81d0507b-6b61-4e81-8fc4-fcc3d6759b43` | "a single original brilliant-cut faceted gem in cyan-blue to blue-green" |
| `diamonds-tier2` | `a700f927-a1d9-49a8-9acd-623f91125fdd` (the chosen test picture) | "a small group of exactly three original brilliant-cut faceted gems in cyan-blue to blue-green, resting together" |
| `diamonds-tier3` | `91adafb3-6f00-46ec-9c11-cd0131165ca7` | "a small stacked cluster of about ten … gems resting on top of each other three high so the cluster is about as tall as it is wide, loose gems only" |
| `diamonds-tier4` | `167f59c1-c483-4a80-a9d1-23688abe0c9b` | "a tall conical pile of about thirty … heaped high on a narrow base so the pile is slightly taller than it is wide, like a small mountain of gems, loose gems only" |
| `pass-weekly` | `ee8f45fb-37f3-473a-a3b7-cfcc0d15d67f` | "a premium ticket card in cool neutral brushed silver (cool grey steel, no warm or golden tint), standing upright and tilted about 25 degrees toward the viewer … a single cyan-blue brilliant-cut faceted gemstone inset at its centre, completely plain surface with no writing, no engraving, no symbols" |
| `bundle` | `fc923b07-5d65-4a4d-8cc6-adcf4abc5516` | "a small open case in dark gunmetal steel with cool neutral grey pewter fittings (cool grey metal, no warm, golden, bronze or brass tint), holding a few cyan-blue brilliant-cut faceted gems, one folded plain cool-silver ticket card and one small sealed dark charcoal pouch, no writing, engraving or symbols anywhere" |

**Full prompt pattern for the gem tiers:**

> Isolated product render on a fully transparent background: [subject], physically accurate refraction with subtle sparkle inside the stones only. Lighting: a soft warm studio key light from the upper left, one crisp specular highlight, and a faint jade-green (#5BE3A0) rim light from behind. A soft neutral near-black contact shadow directly under the [gems / heap / cluster / pile], semi-transparent and fading out to fully transparent. Camera: three-quarter view from about 20 degrees above, centred. The [object] fills about 72 percent of the frame height [tiers 3 and 4: "and about 70 percent of the frame width, with clear empty space on the left and right"], nothing touches the frame edge. Square image, premium studio product photography, calm, crisp detail, no other objects. Strictly avoid: [tiers 3 and 4: "wide flat spread, "]text, letters, numbers, writing, watermark, logo, game icons, hands, people, background scenery, floor, backdrop colour, glow, sparkle bursts, lens flare, bokeh, gold, champagne, brass, purple, violet, lavender, magenta, pink, low-poly look, cartoon outline, cropped edges, chest, box, crate, pouch, plinth, pedestal, bowl.

The pass and bundle prompts follow the same pattern with their subject wording and "no more than 85 percent of the frame width".
- **Pass negative terms:** "text, letters, numbers, writing, barcode, watermark, logo, game icons, hands, people, background scenery, floor, backdrop colour, glow, sparkle bursts, lens flare, bokeh, gold, champagne, brass, bronze, copper, purple, violet, lavender, magenta, pink, low-poly look, cartoon outline, cropped edges, chest, box, crate, plinth".
- **Bundle negative terms:** the same list without "barcode, chest, box, crate", and ending "plinth, pedestal".

**Discarded generations.** Each was tried and replaced for one stated reason. Several came out too wide to reach 68–76% height without touching the frame edge, and the first metal pictures read slightly bronze.

| Job | What it was | Why it was replaced |
|---|---|---|
| `90e35291` | first tier 3 | too wide |
| `cf82a832` | second tier 3 | too wide |
| `ae3931e0` | tier 3 candidate 1 | the other candidate was more compact |
| `ddfcef6c` | first tier 4 (test round) | too wide |
| `45c3dc68` | second tier 4 | too wide |
| `e3efe06e` | tier 4 candidate 2 | candidate 1 was fuller |
| `830ec3ff` | first pass (notched ticket) | too wide and warm-toned |
| `0cf4be71` | first bundle | bronze-looking fittings |
| `07613407` | cool-key test | the owner chose warm |
| `10cfcadd` | Direction B test | the owner chose Direction A |

## Post-processing (local only)

Everything below ran in headless Chromium through Playwright from the repo's `frontend/node_modules`, plus libavif's `avifenc` and macOS `sips`. Nothing was downloaded.

1. **Framing.** Each picture was scaled with Lanczos3 in linear light (premultiplied) and placed on a 2048 × 2048 transparent canvas:
   - Object height (alpha > 128) is 72% of the frame. Tier 2 is capped at 90% width instead, which gives 69.5% height.
   - Each object is centred horizontally.
   - Every object's bottom sits on the same baseline, y = 1760.
2. **Alpha snapping.** The generator returns solid areas at alpha 254. Alpha ≥ 250 was snapped to 255 so the page never shows through the gems.
3. **Master PNGs.** RGBA 8-bit, straight alpha, `sRGB` chunk, written with node `zlib`.
4. **Web files.** 480 and 960 px via Lanczos3 in linear light.
   - **AVIF:** libavif 1.4.2 (aom 3.15.3), `avifenc -y 444 -d 8 -s 1`. Each file uses the highest quality that met its target (table below).
   - **WebP:** Chromium canvas encoder, lossy colour with lossless alpha. Each file uses the highest quality that met its target, except where noted.

| Key | Master scale | AVIF 480 | AVIF 960 | WebP 480 | WebP 960 |
|---|---|---|---|---|---|
| diamonds-tier1 | ×1.20 | q65 / qα70 | q60 / qα80 | q0.50 | q0.35 |
| diamonds-tier2 | ×1.12 | q55 / qα80 | q50 / qα80 | q0.35 | q0.30 (floor) |
| diamonds-tier3 | ×1.04 | q55 / qα80 | q50 / qα80 | q0.40 | q0.30 (floor) |
| diamonds-tier4 | ×0.92 | q55 / qα80 | q50 / qα80 | q0.45 | q0.30 (floor) |
| pass-weekly | ×0.91 | q80 / qα80 | q80 / qα80 | q0.90 | q0.85 |
| bundle | ×0.89 | q80 / qα80 | q70 / qα80 | q0.85 | q0.75 |

5. **Contact sheet.** `checks/contact-sheet.png` was rendered from the 480 AVIF files on `#06110D`: every picture at 480 px, then at 120 px.

## Self-check results

1. **Names and sizes: PASS.** Every key has its five files with the exact names. Masters are 2048 × 2048, and web files are exactly 480 × 480 and 960 × 960.
2. **Alpha: PASS, with a note.** Every file has alpha, and all four corners are fully transparent in every master. Outside the objects there is a thin dark semi-transparent band from the generator's cutout. It is neutral near-black (mean luminance about 11 of 255), and on `#06110D` it reads as soft shadow, not glow. The contact shadows themselves are faint: the generator made them lighter than the spec's "up to about 40%".
3. **sRGB: PASS.** Masters are tagged sRGB IEC61966-2.1; AVIF files are CICP 1/13/6 (sRGB); WebP files carry an ICC profile. There is no wide-gamut profile.
4. **File sizes: PASS except one file.** Limits are about 30 KB at 480 and about 70 KB at 960.

| Key | AVIF 480 | WebP 480 | AVIF 960 | WebP 960 |
|---|---|---|---|---|
| diamonds-tier1 | 30,580 | 30,300 | 69,669 | 71,420 |
| diamonds-tier2 | 28,140 | 29,866 | 63,359 | **83,876** |
| diamonds-tier3 | 28,166 | 29,828 | 65,770 | 72,058 |
| diamonds-tier4 | 28,151 | 30,636 | 69,742 | 72,462 |
| pass-weekly | 18,924 | 23,616 | 59,886 | 61,310 |
| bundle | 26,681 | 29,870 | 63,863 | 64,746 |

   **`diamonds-tier2-960.webp` is 83,876 bytes, about 20% over.** Chromium's WebP encoder always stores alpha losslessly. The densely faceted gems need about 84 KB even at quality 0.30, the lowest setting checked. Lower settings start to soften facets, so it stops at this cleaner setting. The AVIF version meets its target, so browsers with AVIF support never load the WebP. Tier 3 and tier 4 at 960 (72.1 and 72.5 KB) are within "about 70 KB".

5. **Fill and framing: PASS.** Object height (alpha > 128) as a share of the frame:

| Key | Height |
|---|---|
| diamonds-tier1 | 72.0% |
| diamonds-tier2 | 69.5% (width-capped at 90%) |
| diamonds-tier3 | 72.0% |
| diamonds-tier4 | 72.0% |
| pass-weekly | 72.0% |
| bundle | 72.0% |

   Every object is centred horizontally (centre x within 1 px of 1024). Nothing touches the edge: the smallest gap between the alpha > 16 halo and the frame is 101 px (tier 2, left).

6. **Consistency: PASS.**
   - The same camera, light direction (warm key from upper left, jade rim from behind), gem colour and cut throughout.
   - All objects sit on one baseline (y = 1760).
   - Across the four tiers only the quantity changes: 1, 3, about 10, about 30.
   - Tier 1's single gem is shown more side-on, so its pavilion is visible. Tier 4 is a tall cone, which separates it clearly from tier 3's rounded cluster.
7. **Legibility at 120 px: PASS.** On `#06110D` the gems read clearly as cyan-blue, and the four tiers are told apart by quantity and silhouette (contact sheet, bottom row).
8. **No text, letters, numbers, logos or symbols: PASS.** Checked at 100% and 200%, including the pass card, the bundle case, its clasps and the pouch.
9. **Colour: PASS, with a note.**
   - **Violet, lavender, purple, magenta, pink:** at most 0.02% of coloured pixels fall in the violet/magenta hue band, which is stray reflections and invisible.
   - **Gold and champagne:** the gem pictures have 0.45–0.85% of coloured pixels in the yellow-orange band.
   - **Pass and bundle metal:** 5.9% and 7.6% of coloured pixels are yellow-orange. This is the warm key light on neutral silver and gunmetal; the metals are not gold. Earlier, bronze-looking versions were discarded for this reason.
10. **No resemblance to game art: PASS.** These are generic brilliant-cut gems, a plain card and a plain case. Nothing resembles the Mobile Legends diamond icon or any game's item art, and no game material was used as input.

## Not made

- The four optional pictures, because the owner did not ask for them.
- The Direction B containers, because the owner chose Direction A.
