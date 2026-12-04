# Asset 7, Accounts service-card picture: handover

Produced 19 November 2026 by a Claude Code side session using the owner's Krea account (Individual Pro plan, OAuth MCP connection). Spec: `docs/redesign/review-2026-11-15/asset-prompts.md` §7.

## Owner's choice

From the three drafts in `tests/`, the owner picked "Draft 1 card (Recommended)" on 19 November 2026. The comparison they saw is `tests/draft-round-sheet.png`.

- `draft-1-card-1600x1200.png`: the card on its own, Nano Banana Pro. **Chosen.**
- `draft-2-phone-1600x1200.png`: the card on a phone screen, Nano Banana Pro.
- `draft-3-card-1600x1200.png`: the card on its own, GPT Image 2.6.

**The owner approved the cleaned-up final on 19 November 2026.** Shown `checks/card-preview.png` and asked "Do you approve the final Accounts card picture?", they replied: "Approve it". The picture may now be used.

## Generator

- **Tool:** Krea (krea.ai), through Krea's MCP server.
- **Model of the final:** **Google Nano Banana Pro** (`google/nano-banana-pro`).
- **Why this model:** Krea lists it as its most capable model. It is strong at prompt-faithful product renders, and, most important here, it is good at not inventing lettering. Draft 3 used OpenAI GPT Image 2.6 Flare for comparison; its bar rows came out text-like ("1111").
- **Settings:** `aspect_ratio: "4:3"`, `resolution: "2K"`. Krea returned a 2400 × 1792 sRGB JPEG for this model.
- **Seed:** the model exposes none, so none was set.
- **Negative prompt:** the model has no separate negative field. The spec's negative terms were appended as "Strictly avoid: …".
- **No upscaling.** The final is a downscale of the generation.
- **Inputs:** no reference images, screenshots, game interface or third-party images were given. Text-to-image only.

**Krea jobs:**

| Job | Draft | Model |
|---|---|---|
| `711a78fc-04ea-49b6-ac40-00749a69bef3` | Draft 1, the final | Nano Banana Pro |
| `8f704417-a473-49a5-9d92-1f84013cba88` | Draft 2 | Nano Banana Pro |
| `26ed23f8-2f8c-437c-b9f6-b5a0786b897e` | Draft 3 | GPT Image 2.6 Flare, `quality: max`, `background: opaque`, 2K, which returned 2368 × 1760 |

**Commercial use.** Krea's Terms of Use (krea.ai/terms-of-use, read 19 November 2026, no "last updated" date on the page) say:
- "Krea may allow you to commercialize certain Content generated from the Services, subject to your adherence to our copyright dispute policy and any other restrictions or requirements (including pricing changes) imposed by Krea", and use is "subject to … your specific subscription tier".
- The user keeps their "ownership or license rights" in their generations, and Krea takes a broad licence to them.
- The terms name no tier and do not mention the upstream providers' (Google's, OpenAI's) terms. **The owner should confirm on krea.ai/pricing that the Individual Pro plan covers commercial use.**

## Prompts

**Draft 1, the final.** Draft 3 used the same text.

> Studio product render on a deep dark green-black background (hex #06110D, the edges of the image must be exactly this flat dark colour): an original, minimal game profile card made of dark brushed steel and smoked glass, floating at a slight three-quarter angle, with a soft reflection on a glossy dark floor below it. On the card: one plain round silver metal rank medallion with a simple abstract chevron mark (an original design, not any game's rank emblem), and beside it two simple stat counters drawn as small abstract glyphs, a simple helmet silhouette and a simple paint-brush silhouette, each followed by a short row of filled bars and dots instead of numbers. Absolutely no readable text, no letters, no numbers, no words, no logos, no brand marks anywhere on the card. A single jade-green (#5BE3A0) key light from the upper left, subtle highlights, soft shadows; jade appears only as light and as small accents on the card. Composition: 4:3, the card sits in the lower two-thirds slightly right of centre, the top quarter of the image is calm empty dark space. Premium, minimal, crisp studio product render. Metals are silver, pewter or dark steel only. Strictly avoid: characters, people, faces, hands, game logos, game interface, game rank emblems, readable text, letters, numbers, words, paragraphs, watermark, purple, violet, lavender, magenta, pink, red, gold, champagne, cluttered background, scenery, glow halos, lens flare, cartoon.

**Draft 2, phone.** Same as Draft 1, but the subject is "a plain dark phone with no brand marks, floating at a slight three-quarter angle … On the phone screen, an original minimal game profile card: …", and it adds "no status bar icons".

## Clean-up of the final (local only)

Done in headless Chromium through Playwright from the repo's `frontend/node_modules`, plus libavif's `avifenc` and macOS `sips`. Nothing was downloaded.

1. **Composition.** The generation centred the card. A 2160 × 1620 crop (exactly 4:3) from the top-left of the 2400 × 1792 frame moves it into the lower two-thirds, slightly right of centre:
   - the card's top edge is at about 38% of the height;
   - the card's centre is at about 55% of the width.
   The crop was then scaled to 1600 × 1200 with Lanczos3. That is a 0.74× downscale, so the source JPEG's compression is not visible.
2. **Edges.** A 90 px band at each border is blended with a smoothstep curve toward exactly `#06110D`, so the outermost pixels equal the page colour and the picture shows no box. The generated background was already close, about `#0E1714`.
3. **Master PNG.** RGB 8-bit, no alpha, `sRGB` chunk, written with node `zlib`.
4. **Web files.**
   - **AVIF:** libavif 1.4.2 (aom 3.15.3), `avifenc -y 444 -d 8 -s 2`. The 800 file uses `-q 90` and the 1600 file uses `-q 88`. These are near-lossless because the dark image compresses well.
   - **WebP:** Chromium canvas encoder, lossy. The 800 file uses quality 0.92 and the 1600 file uses 0.90.

## Files

- `masters/accounts-card-1600x1200.png`
- `web/accounts-card-800.avif`, `web/accounts-card-800.webp`, `web/accounts-card-1600.avif`, `web/accounts-card-1600.webp`
- `checks/card-preview.png`: the picture at 280 × 210, 400 × 300 and 800 × 600 on `#06110D`
- `tests/`: the three drafts at 1600 × 1200 and the comparison sheet

## Self-check results

1. **Names and sizes: PASS.** All five files have the exact names. The master and the 1600 files are exactly 1600 × 1200, and the 800 files are exactly 800 × 600 (4:3).
2. **No alpha: PASS.**
   - The master PNG is colour type 2 (RGB), and `sips` reports `hasAlpha: no`.
   - The AVIF files report "Alpha: Absent".
   - The WebP files are VP8X with only the ICC flag set (`0x20`), no alpha flag.
3. **sRGB: PASS.** The master is tagged sRGB IEC61966-2.1, the AVIF files are CICP 1/13/6, and the WebP files carry an ICC profile.
4. **File sizes: PASS.**

| File | Bytes | Target |
|---|---|---|
| `accounts-card-800.avif` | 22,551 | ≤ ~70 KB |
| `accounts-card-800.webp` | 21,808 | ≤ ~70 KB |
| `accounts-card-1600.avif` | 78,474 | aim ~160 KB |
| `accounts-card-1600.webp` | 59,396 | aim ~160 KB |

5. **Legible at 280 × 210: PASS.** The medallion with its chevron, the helmet glyph and the brush glyph, and both rows of jade and grey dots are recognisable (see `checks/card-preview.png`).
6. **No text, letters, numbers, logos or brand marks: PASS.** Checked at 100% and 200%. The counters are filled squares and dots, and nothing on the card, glass or edges reads as lettering.
7. **No forbidden colours: PASS.** The automated hue check found 0% violet/magenta, 0% red and 0% gold among coloured pixels. Metals are dark steel and silver; the accents are jade.
8. **Edges match `#06110D`: PASS.** The mean border colour is exactly (6, 17, 13).
9. **Calm top quarter: PASS.** In the top quarter, maximum luminance is 19.8 of 255 and mean is 16.4. It is plain dark ground; the card starts at about 38% of the height.
10. **Original medallion, no characters, faces or hands: PASS.** The medallion is a plain round silver disc with a single chevron, unlike any Mobile Legends rank emblem.
