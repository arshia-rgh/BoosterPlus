# Dota 2, game art kit master (card #461)

- **Master:** `juggernaut-bladeform-krea-2560x1515.jpg`. JPEG, 2560 × 1515, 445,842 bytes, sha256 `c3a13b11f62c46ea91db52c6550e12f9af25ddedd5a9133653c4a680310e8f15`.
- **Original:** Valve's Juggernaut "bladeform legacy" background, <https://cdn.steamstatic.com/apps/dota2/images/bladeform_legacy/bg_01.jpg>, 1600 × 947, sha256 `2614d8907eb35e33718869553bc1a5bf467b4c12405aca6bca9807d0e3308950`. It is kept unchanged as `docs/redesign/design/assets/game-dota.jpg` (recorded in `game-art-manifest.json`).
- **Upscale, a one-time exception.** The kit says "No export is ever upscaled". The owner approved this one image anyway, on 11 December 2026: "Approve all three as recommended" (card #461, main image A upscaled with Krea). Nothing else is covered.
  - **Krea job:** `9ef57f19-2a76-409a-937d-5d732ce7de40`, run on 11 December 2026 with Topaz Standard, High Fidelity V2, no face enhancement, sharpen 0.2, denoise 0.2, fix compression 0.5. Krea read the original straight from Valve's CDN.
  - **Krea output:** a 6400 × 3788 PNG, sha256 `1f2e4f146900ebefef248a35ba8139257fbffc153a398edc215f2029b45fac08`. It is not committed.
  - **Master:** reduced from that output to 2560 × 1515 with ffmpeg Lanczos, JPEG `-q:v 2`.
  - The upscaler is a faithful model, not a generative one: it adds no subject or detail of its own. At full size the master is slightly painterly.
- **Licence:** decision 2 on #375 (owner, 8 December 2026): the owner holds rights or press-kit permission for this art. Image choice: the owner, 11 December 2026, as above. No affiliation is implied. Public-release qualification stays the final-launch checkpoint, as for every publisher picture.
- **Content:** no words, logos, UI or watermarks. The belt buckle is part of the character's costume. Nothing is mirrored or outpainted.
- **Focal point:** x 50 %, y 57 % (Juggernaut's mask), inside every crop.

| Export | Crop in the master | Sizes | Grade | Encoder |
|---|---|---|---|---|
| Hub banner, 21:9 (`frontend/app/catalog/banners/dota-banner-*`) | x 0–2560, y 331–1428 | 1920 × 823, 960 × 412, 640 × 274 | O7 | AVIF libavif 1.4.2 `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86 |
| Thumbnail, 16:9 (`frontend/public/artwork/game-thumbs/dota-thumb-*`) | x 0–2560, y 38–1478 | 320 × 180, 160 × 90 | O7 | AVIF `-q 85` / `-q 90`, `-s 1 -y 444 -d 8`; WebP Chromium 0.90 / 0.95 |

Scaling, the O7 curve and the codec-headroom roll-off are as in card #476 (`../mobile-legends/HANDOVER.md`). Each file's knee T starts at 163 and steps down by 3, decoding each try in Chromium, until the decoded maximum is at or under 166:

| File | T | K | Decoded max | Bytes |
|---|---|---|---|---|
| dota-thumb-160x90.avif | 160 | 136 | 166 | 5,320 |
| dota-thumb-160x90.webp | 151 | 127 | 164 | 5,558 |
| dota-thumb-320x180.avif | 154 | 130 | 165 | 11,534 |
| dota-thumb-320x180.webp | 151 | 127 | 164 | 10,376 |
| dota-banner-640.avif | 148 | 124 | 164 | 16,590 |
| dota-banner-640.webp | 145 | 121 | 165 | 17,600 |
| dota-banner-960.avif | 151 | 127 | 165 | 29,273 |
| dota-banner-960.webp | 145 | 121 | 163 | 30,308 |
| dota-banner-1920.avif | 151 | 127 | 161 | 70,979 |
| dota-banner-1920.webp | 145 | 121 | 166 | 75,478 |

## Medals (`frontend/public/artwork/dota-ranks/`)

- **Source:** the Dota 2 wiki on Fandom (dota2.fandom.com). It is a third-party host of Valve's original medal art; Valve publishes no medal files on its own sites or CDN. Liquipedia refuses automated clients that do not send contact details. The 8 files below were downloaded on 11 December 2026 with the owner's approval ("Approve all three as recommended"). Each matched the wiki's own recorded size and sha1, and each is a PNG.
- **Licence:** O6 (owner, 8 December 2026: "you can use the each game rank image and use it it is ok, exactly like we did for mlbb").
- **Sheets:** one row of 8 square cells in medal order, at 128 px (1024 × 128) and 256 px (2048 × 256), RGBA, ffmpeg Lanczos. AVIF `-q 75 -s 2 -y 444 -d 8` with alpha, WebP Chromium 0.86. The medals are not graded, not mirrored and not recoloured. Ancient and Divine carry Valve's own blue-violet.
- **Sheet sizes (bytes):** `ranks-128-v1.avif` 33,237, `ranks-128-v1.webp` 44,112, `ranks-256-v1.avif` 79,679, `ranks-256-v1.webp` 90,284. Ceilings are 50,000 (128) and 100,000 (256).

| Cell | Medal | File | Bytes | sha256 |
|---|---|---|---|---|
| 0 | Herald | SeasonalRank1-0.png | 49,946 | `a2fab7f7ed6144681aaa5f88fde2ae836614020a1c9a9bc6daffeaa0b47b5eed` |
| 1 | Guardian | SeasonalRank2-0.png | 52,514 | `732bdc8c6bd8b3065df55cb42592b42e964ea4cc7115d92d336fb058ae0759c0` |
| 2 | Crusader | SeasonalRank3-0.png | 61,995 | `a11e60c371ea81e581137be5e377e26809ee5490fc45b1e857f8d4418e722b1f` |
| 3 | Archon | SeasonalRank4-0.png | 66,949 | `b0456a02ecfb1bfaca841a6bfd429f403470153e4bd792ef32a8699809d5234f` |
| 4 | Legend | SeasonalRank5-0.png | 85,985 | `a2707a46f135cc18815bd9c74a3ee29db89f02cf5a95faf8f0da3768df71790b` |
| 5 | Ancient | SeasonalRank6-0.png | 107,297 | `1e300ecfacc6bdb07433b63d549198dae640c9b6d771eb432ff49965ad728e3d` |
| 6 | Divine | SeasonalRank7-0.png | 99,787 | `c87acfaf749c5438fb3b736dfe4b47f1e709a9a0415111fd84dd1e0a8377ec8c` |
| 7 | Immortal | SeasonalRankTop0.png | 129,097 | `88327c77488f5b1e5b9438136414d9172ed02f1bc6c728b80383774188e89673` |

Each file's URL is `https://static.wikia.nocookie.net/dota2_gamepedia/images/<path>/<file>/revision/latest?format=original`, with the path recorded per file in `docs/redesign/design/assets/game-art-manifest.json`.

## Homepage picture (card #525)

`ascent-krea-1816x2270.png`, 1816 × 2270, sha256 `902b996c56ad34fb1650d3397d199376dd04045d3580663fcfb4b1d54f6e4295`.

- **Source:** generated by the owner on 11 December 2026 with Krea, model
  `google/nano-banana-3` (Nano Banana 3, Google), text to image only, on the
  owner's paid workspace, from the prompt card #461 wrote. Krea job
  `95030bd2-01b4-49ab-9224-b24abdff6b75`, candidate-1; returned 1817 × 2272, centre-cropped to exact 4:5; saved as sRGB PNG, never upscaled. The
  prompt and the rule check are in the coordinating session's
  `.cache/homepage-pictures/dota-2/README.md` (not in the repository).
- **Chosen by the owner,** 11 December 2026: "for valorant and wild rift go
  with 2, for other go with 1".
- **Licence:** owner, 12 December 2026: "yes to both, allow the exception
  and accept the licence" (card #525, relayed verbatim by the coordinating
  session). That is the exception to "generated art is never used for a
  publisher's game" for this picture, and acceptance of Krea's and Google's
  terms. See `docs/game-art-kit.md`, "Homepage pictures".
- **Content:** no words, logos, marks, UI or credits (checked at full size).
- **Focal point:** x 57 %, y 67 % (the climbing figure).
- **Grade:** O7 with the codec knee (`K = T − 24`, T from 163 down by 3 until
  the file decodes in Chromium at or under 166). ffmpeg `scale` with
  `lanczos+accurate_rnd+full_chroma_int`, then `lutrgb`. AVIF libavif 1.4.2
  `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86.

| File | T | K | Decoded max | Bytes (ceiling) |
| --- | --- | --- | --- | --- |
| dota-480.avif | 163 | 139 | 161 | 31,586 (90,000) |
| dota-480.webp | 163 | 139 | 161 | 34,462 (90,000) |
| dota-960.avif | 163 | 139 | 165 | 97,891 (180,000) |
| dota-960.webp | 163 | 139 | 166 | 106,380 (180,000) |
