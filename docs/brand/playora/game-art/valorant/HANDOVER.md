# VALORANT, game art kit master (card #463)

- **Master:** `jett-5120x1772.png`. PNG, 5120 × 1772, 1,295,636 bytes, sha256 `122b618d5a6ab127ce700600a319b15b92db539efb2cee24233c252d3d3a116c`. It is the same file as `docs/redesign/design/assets/game-valorant.png`, unchanged.
- **Source:** Riot Games' official Jett artwork on Riot's VALORANT content CDN: <https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data/74075835ddc4e8457fb30f7fe560d2aff6d51702-5120x1772.png?accountingTag=VAL>, as recorded in `docs/redesign/design/assets/game-art-manifest.json`. This card downloaded nothing new for it.
- **Licence:** Decision 2 on #375 (owner, 8 December 2026, comment 7495588796): the owner holds rights or press-kit permission for these games' art. The owner chose this picture as VALORANT's main image, for the header and the hub, on 11 December 2026: "Approve all three as recommended" (card #463, main image A). No affiliation is implied. Public-release qualification stays the final-launch checkpoint, as for every publisher picture.
- **Content:** the master carries the numeral "11." at about x 3,728–3,808, y 112–256. Every crop below excludes it. The thin red dashes and dots are part of the artwork, not text. No export carries words, logos or UI. Nothing is mirrored, upscaled or outpainted.
- **Focal point:** x 54 %, y 27 % (Jett's face), inside every crop.

| Export | Crop in the master | Sizes | Grade | Encoder |
|---|---|---|---|---|
| Hub banner, 21:9 (`frontend/app/catalog/banners/valorant-banner-*`) | x 1600–3720, y 60–969 (tightened after taste review round 6, so Jett fills the frame) | 1920 × 823, 960 × 412, 640 × 274 | O7 | AVIF libavif `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86 |
| Thumbnail, 16:9 (`frontend/public/artwork/game-thumbs/valorant-thumb-*`) | x 1900–3700, y 60–1072 | 320 × 180, 160 × 90 | O7 | AVIF `-q 85` / `-q 90`, `-s 1 -y 444 -d 8`; WebP Chromium 0.90 / 0.95 |

Scaling and grade follow card #476 exactly: ffmpeg `scale` with `lanczos+accurate_rnd+full_chroma_int`, the O7 curve per channel (`lutrgb`), then the per-file highlight roll-off (knee `K = T − 24`), with T searched from 163 down in steps of 3 until the file decodes in Chromium with no channel above 166:

| File | T | K | Decoded max | Bytes |
|---|---|---|---|---|
| valorant-banner-1920.avif | 151 | 127 | 164 | 23,615 |
| valorant-banner-1920.webp | 148 | 124 | 163 | 27,546 |
| valorant-banner-960.avif | 145 | 121 | 165 | 10,743 |
| valorant-banner-960.webp | 148 | 124 | 163 | 12,548 |
| valorant-banner-640.avif | 151 | 127 | 162 | 7,125 |
| valorant-banner-640.webp | 148 | 124 | 164 | 8,174 |
| valorant-thumb-320x180.avif | 154 | 130 | 161 | 6,357 |
| valorant-thumb-320x180.webp | 145 | 121 | 161 | 6,202 |
| valorant-thumb-160x90.avif | 157 | 133 | 163 | 3,422 |
| valorant-thumb-160x90.webp | 157 | 133 | 164 | 3,890 |

The homepage picture (3:1, with a 16:9 phone crop) is not cut from this master. It is PLAYORA's own scene, which the owner supplies from the prompt in card #463, and it is added when it arrives.
