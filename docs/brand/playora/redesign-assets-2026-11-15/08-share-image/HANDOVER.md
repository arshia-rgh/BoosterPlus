# Request 8, social share image (Open Graph): handover

Produced 19 November 2026 by a Claude Code side session using the owner's Krea account (Individual Pro plan, OAuth MCP connection). Spec: `docs/redesign/review-2026-11-15/asset-audit.md` §8.

## Route

**G: one coherent generated render.** Route C (compositing the approved masters) was not needed.

## Owner's choice

- **Draft:** the owner chose "Draft 1, with line (Recommended)" on 19 November 2026, from `tests/draft-round-sheet.png`.
- **Q1, wordmark:** treated as "no wordmark", the default recommended by the parent session. No wordmark variant was made.
- **Final approval: given.** On 19 November 2026 the owner was shown `checks/share-preview.png` and asked "Do you approve the final share image?". They replied: "Approve it". The picture may now be used.

## Generator

- **Tool:** Krea (krea.ai), through Krea's MCP server.
- **Model of the drafts and the final:** **OpenAI GPT Image 2.6 "Flare"** (`openai/gpt-image-2.6-flare`).
- **Settings:** `quality: "max"`, `resolution: "4K"`, `aspect_ratio: "2:1"` (returns 3840 × 1920), `background: "opaque"`, `output_format: "png"`.
- **Style references:** the three approved files listed below, via `image_urls`.
- **Seed:** the model exposes none.
- **Negative prompt:** the model has no separate negative field. The spec's negative prompt was appended as "Strictly avoid: …", with extra terms against the problems seen in round 1 ("chart, graph, zigzag line, long light beam across the frame").
- **No upscaling.** The final is a downscale of the 4K generation.

**Why this model.** Round 1 used the spec prompt on Nano Banana Pro (three drafts at 16:9 4K) and on GPT Image 2.6 (one draft).
- In every Nano Banana Pro draft the objects spread wider than the square-safe centre.
- Nano Banana Pro drew the climb line as a zigzag that read like a stock chart.
- In GPT Image's round 1 draft the line ran out to the frame edge.

Round 2 used firmer composition and line wording on both models. GPT Image placed the group inside the centre square and drew a single soft line of light. Nano Banana Pro made the line a solid neon rod and still put the group off-centre.

The three drafts shown to the owner are all GPT Image, so they compare like with like.

**Krea jobs:**

| Job | What it was | Used? |
|---|---|---|
| `6d0b5917-3827-45f8-b56f-52654904763e` | Draft 1 (line) | **the final** |
| `cc4fbcb1-062a-404e-b7ed-562a415fdbe7` | Draft 2 (no line) | draft only |
| `2a325f5e-b851-4980-a2a9-94b4995dcf43` | Draft 3 (with pass) | draft only |
| `e1a20a76`, `82d036d9`, `6ff16f4a` | Nano Banana Pro, round 1 | not shown; reasons above |
| `29da9a3a` | GPT Image, round 1 | not shown; reasons above |
| `d4c53bd8`, `6bb66dd9`, `96c97db9` | Nano Banana Pro, round 2 | not shown; reasons above |

**Commercial use.** Krea's Terms of Use (krea.ai/terms-of-use, read 19 November 2026) say:
- "Krea may allow you to commercialize certain Content generated from the Services, subject to your adherence to our copyright dispute policy and any other restrictions or requirements (including pricing changes) imposed by Krea", and use is subject to "your specific subscription tier".
- They name no tier and do not mention the upstream model provider's terms.

**The owner still has to confirm on krea.ai/pricing that the Individual Pro plan covers commercial use**, as for assets 2 and 7.

## Reference files

Read only, uploaded to Krea as style references:

| File | SHA-256 | Uploaded as |
|---|---|---|
| `02-shop-items/masters/diamonds-tier4-2048.png` | `30f0a8740d0a123e65ae076f12ddc5842685c3e78b868fad3a97e186bd03077b` | a 1024 px copy flattened on `#06110D` |
| `07-accounts-card/masters/accounts-card-1600x1200.png` | `09fe5c712c5fd3dc29768880b788c2ef1de9d1a6f0331897461ba011b9cefdaf` | unchanged |
| `02-shop-items/masters/pass-weekly-2048.png` | `858c221675b20be9a057e859e261bd1c9b316f68c30168b5544e49ced0415d94` | a 1024 px copy flattened on `#06110D` |

The pass reference was used only for Draft 3. No other reference images or third-party art were used: no game screenshots, game art, other sites' images or the current share image.

## Prompts

**Draft 1, the final:**

> Premium studio product photograph, wide frame, on a deep green-black background (#06110D) with a glossy dark floor and a very soft reflection. A small, compact still life sits exactly in the middle of the frame and is narrow: the whole group fits inside a centred square that is only half the width of the frame, with wide empty dark space on the left quarter and right quarter of the frame. The group: at the front left, a compact rounded heap of about thirty brilliant-cut gems in cyan-blue to blue-green, physically accurate refraction and subtle sparkle inside the stones; just behind and to the right, overlapping it in depth, a minimal dark game-profile card standing at a slight three-quarter angle, showing one plain brushed-silver round medallion with a simple abstract chevron mark and two small stat counters drawn as abstract glyphs (a helmet and a brush) with filled jade bars, no readable text. Behind the group, one short, straight, thin line of soft jade-green light (#5BE3A0) rises gently at a shallow angle from low left to high right; it is a single smooth stroke only slightly longer than the card, fading out at both ends well inside the central square, never reaching the edges of the frame. Soft warm key light from the upper left, one crisp highlight on each object, a faint jade-green rim light from behind, soft neutral contact shadows. Match the camera, gem cut, metal and card design of the reference images (style references only). Edges and corners are plain flat #06110D. Crisp detail, quiet, minimal, high-end product photography. Strictly avoid: chart, graph, zigzag line, long light beam across the frame, text, letters, numbers, words, writing, watermark, logo, brand marks, wordmark, characters, people, faces, hands, creatures, Mobile Legends art, game rank emblems, game icons, the Mobile Legends diamond icon, fantasy scenery, castle, temple, landscape, sky, mountains, fog, smoke, particles, sparkle bursts, lens flare, bokeh, glow halos, neon, gold, brass, champagne, purple, violet, lavender, magenta, pink, red, cluttered background, busy edges, cartoon, low-poly look, cropped objects.

**Draft 2, no line.** The same, without the line sentence. Its "Strictly avoid" list starts with "lines of light, light beams, light streaks, chart" and has no "zigzag" or "beam across the frame" terms.

**Draft 3, with pass.** As Draft 2, with these changes:
- "The group of three original objects …";
- adds "leaning against the right end of the profile card, a smaller plain cool brushed-silver pass card with a single cyan-blue gem inset at its centre, no writing";
- adds "pass card" to the reference-matching sentence;
- the pass reference is added to `image_urls`.

## Clean-up of the final (local only)

Done in headless Chromium through Playwright from the repo's `frontend/node_modules`. Nothing was downloaded.

1. **Crop to 1.905:1.** A centred 3657 × 1920 crop of the 3840 × 1920 generation.
2. **5% zoom-out so the line ends stay inside the square-safe centre.**
   - The crop was scaled with Lanczos3 to 2280 × 1197 and placed at (60, 32) on a 2400 × 1260 `#06110D` ground.
   - A 150 px smoothstep band at each border blends to exactly `#06110D`. The generated ground was already within about 2 levels of it, so the seam is invisible.
   - Nothing in the picture was repainted.
3. **Master.** PNG, RGB 8-bit, no alpha, `sRGB` chunk.
4. **Web file.** Lanczos3 to 1200 × 630, then encoded by Chromium's JPEG encoder (libjpeg-turbo) at quality 0.95:
   - baseline (SOF0), 4:2:0 (Y 2×2, Cb and Cr 1×1);
   - only a JFIF APP0 and an sRGB ICC profile (APP2), with no EXIF, XMP or other metadata.

## Files

- `masters/playora-share-2400x1260.png`
- `web/playora-share-v2.jpg`
- `checks/share-preview.png`: the web file at 1200 × 630, 500 × 262 and 300 × 157, plus the centre 630 × 630 square at 120 × 120, each on `#06110D` and on white
- `tests/`: three drafts at 2400 × 1260 and `draft-round-sheet.png`

## Self-check results

1. **Names and sizes: PASS.** The master is 2400 × 1260 and the web file is exactly 1200 × 630 (1.905:1).
2. **No alpha: PASS.** `sips` reports `hasAlpha: no` for both files.
3. **sRGB: PASS.** The master is tagged sRGB IEC61966-2.1 and the JPEG carries an sRGB ICC profile. There is no wide-gamut profile.
4. **JPEG: PASS.** Baseline, 4:2:0, metadata stripped (JFIF and ICC only), **111,690 bytes** (target ≤ about 180 KB, never above 300 KB).
5. **Square-safe centre and margin: PASS.** On the 1200 file, the subject box covers every pixel more than 28 levels away from `#06110D`, including the line, the gem reflections and the card.
   - The box is x 290–906, y 250–565.
   - That is inside the central square (x 285–915).
   - Nothing reaches the outer 60 px band (x < 60 or > 1140, y < 60 or > 570).
6. **Edges and corners: PASS.**
   - All four corners are exactly (6, 17, 13).
   - The outermost 2 px of the JPEG differ from `#06110D` by at most 0 levels on any channel.
   - The mean of the outer 5% band is (5.5, 16.7, 12.4).
7. **No text, letters, numbers, logos or brand marks: PASS.** Checked at 200% on the card, medallion, counters and floor. The counters are filled squares and dots, and nothing reads as lettering.
8. **No forbidden colours: PASS.**
   - The hue check on the master found 0% violet/magenta and 0% red among coloured pixels, and 0.15% yellow-orange: the warm key light's highlights on the steel.
   - The metals are dark steel and silver, and the gems are cyan-blue to blue-green.
9. **No characters, faces, hands, creatures or scenery: PASS.** The medallion is the plain chevron disc from the approved Accounts picture and resembles no game's rank emblem.
10. **Legibility: PASS.** At 300 × 157 and in the 120 × 120 centre crop, it reads as "gems and an account card on dark green" (see `checks/share-preview.png`). On white, the dark frame reads as an intentional dark product card.
