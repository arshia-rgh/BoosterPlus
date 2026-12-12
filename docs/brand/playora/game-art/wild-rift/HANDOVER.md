# Wild Rift, game art kit masters (card #464)

Three files, kept together so the chain from the publisher's picture to the
served exports can be checked:

| File                             | Size                        | sha256                                                             | What it is                                                                            |
| -------------------------------- | --------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `wildrift-original-1280x720.jpg` | 1280 × 720, 124,318 bytes   | `a2c60272662c92db6df6ba76cc8ec5ee536102d6bf56bcefe1af961390c422cf` | The landscape master: Riot Games' Wild Rift picture (Jinx), unchanged from the source |
| `wildrift-crop-9x16-405x720.jpg` | 405 × 720, 87,860 bytes     | `da1c60cb2bb61bf74890349460ca7277c60d3ad39e7a5663c2c4604cbfc68a87` | The 9:16 crop of the original, x 650–1055, y 0–720                                    |
| `wildrift-master-972x1728.png`   | 972 × 1728, 2,443,442 bytes | `99d224fa18651ee6ffd7374949c0b179d4850a6a98f37a6cd86c3a654d5d96ea` | The portal master: the crop upscaled 2.4× with Krea                                   |

- **Source:** `https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data/58a1d5def09d35ea722ca402db31700f9c2b3580-1280x720.jpg?accountingTag=WR`,
  recorded in `docs/redesign/design/assets/game-art-manifest.json`.
- **Licence:** owner decision 2 on #375, 8 December 2026 (comment 7495588796):
  the owner holds rights or press-kit permission for Wild Rift art, and each
  picture is still approved through the kit.
- **Upscale:** O8 asks for a 9:16 master of at least 960 × 1707, and the
  original gives only 405 × 720 at that shape. At the #374 preview approval
  (8 December 2026) the owner said the Wild Rift master would be "made by
  upscaling the current Wild Rift image". The Krea result was accepted by the
  owner, relayed by the coordinating session on 9 December 2026 (card #464).
  It is an upscale of the publisher's own picture, not generated art; it
  adds no subject, words or logos. Every export is a downscale of it.
- **Content:** no words, logos, wordmarks, UI or credits. The stylised marks
  painted on the wheel behind the figure are part of the painting.
- **Focal point:** portal master x 28 %, y 20 % (Jinx's face); landscape
  master x 63 %, y 18 %.

| Export                                                               | From                    | Sizes                 | Grade | Encoder                                                         |
| -------------------------------------------------------------------- | ----------------------- | --------------------- | ----- | --------------------------------------------------------------- |
| Homepage picture, 9:16 (`frontend/public/artwork/portal/wildrift-*`) | the whole portal master | 960 × 1707, 480 × 853 | O7    | AVIF libavif 1.4.2 `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86 |

**Thumbnail (owner, 11 December 2026: one main image "in header and hub
both").** A 16:9 crop of the landscape master, x 500–1140, y 10–370, tight on
Jinx's head and launcher (her face is about 26 px tall at 160 × 90; taste
review round 6 asked for a closer crop than the banner's framing). It carries no words, logos or UI.

| File                        | T   | K   | Decoded max | Bytes (ceiling) |
| --------------------------- | --- | --- | ----------- | --------------- |
| wildrift-thumb-320x180.avif | 148 | 124 | 162         | 16,779 (25,000) |
| wildrift-thumb-320x180.webp | 148 | 124 | 162         | 15,690 (25,000) |
| wildrift-thumb-160x90.avif  | 148 | 124 | 152         | 7,104 (10,000)  |
| wildrift-thumb-160x90.webp  | 148 | 124 | 161         | 7,362 (10,000)  |

AVIF: `avifenc -s 1 -y 444 -d 8`, `-q 85` (320) and `-q 90` (160). WebP:
Chromium 0.90 and 0.95.

**Hub banner (owner, 11 December 2026: "(a) Upscale it").** The landscape
master (1280 × 720) is below the banner's 1920 × 823 minimum. As the owner's
exception to "No export is ever upscaled", for this one image only, it was
upscaled with Krea (Topaz Standard, High Fidelity V2, sharpen 0.3, denoise 0.3,
fix compression 0.5; job `96259283-09d5-4cc9-844b-8cd0166d523e`) to 2880 × 1620.
It was then scaled to 1920 × 1080 with ffmpeg lanczos:
`wildrift-banner-master-1920x1080.png`, sha256
`6cc73d90f29a87689748700e654fce4d99c7a03900ae6e2586d5f8eb0c88910f`. The
1280 × 720 original and its record are unchanged.

The banners are the 21:9 crop x 0–1920, y 30–853 of that master, graded O7
with the knee at T 145, K 121. AVIF is `avifenc -q 70 -s 2 -y 444 -d 8` and
WebP is Chromium 0.86.

| File                      | Decoded max | Bytes (ceiling)   |
| ------------------------- | ----------- | ----------------- |
| wildrift-banner-1920.avif | 160         | 96,144 (180,000)  |
| wildrift-banner-1920.webp | 165         | 105,188 (180,000) |
| wildrift-banner-960.avif  | 160         | 42,154 (90,000)   |
| wildrift-banner-960.webp  | 157         | 44,746 (90,000)   |
| wildrift-banner-640.avif  | 155         | 23,732 (60,000)   |
| wildrift-banner-640.webp  | 155         | 25,574 (60,000)   |

**Tier emblems.** These are Riot's own emblems, from the two strips on the
Wild Rift "Ranked Overview" support page (`ranks/`; sources and sha256 in
`docs/redesign/design/assets/game-art-manifest.json`). Each emblem is cut by
its alpha and fitted into a square cell: 116/128 of the cell, bottom at
122/128, centred. The cells form `public/artwork/wildrift-ranks/ranks-128-v1`
and `ranks-256-v1`. Riot's emblems are 133–164 px tall, so the 256 sheet is
resampled from them, as Mobile Legends' 256 sheet was from 192 px sources.
Sovereign, above Challenger, is not sold and has no cell. No grade is applied:
emblems keep the publisher's colours, as Mobile Legends' do. AVIF
`avifenc -s 2 -y 444 -d 8 --qalpha 88/90`, `-q 82` (128) and `-q 80` (256).
WebP: Chromium 0.85 and 0.80.

Scaling: ffmpeg `scale` with `lanczos+accurate_rnd+full_chroma_int` in sRGB,
then the O7 curve `v ≤ 72 ? v : 72 + (v − 72) / 2` per channel (`lutrgb`), with
no hue change. Codec headroom as for Mobile Legends: above the knee `K = T − 24`,
values in [K, 163.5] map linearly onto [K, T]; the search starts at T 163 and
steps down by 3 until the file decodes in Chromium at or under 166.

Superseded by card #525: the files below kept their names but now hold the
1:2 Krea picture (see "Homepage picture (card #525)" at the end). This table
records the Jinx exports as they were.

| File              | T   | K   | Decoded max | Bytes (ceiling)  |
| ----------------- | --- | --- | ----------- | ---------------- |
| wildrift-480.avif | 148 | 124 | 159         | 40,363 (90,000)  |
| wildrift-480.webp | 145 | 121 | 164         | 44,728 (90,000)  |
| wildrift-960.avif | 154 | 130 | 166         | 89,643 (180,000) |
| wildrift-960.webp | 145 | 121 | 165         | 99,730 (180,000) |

The picture shows only after the release that ships it, once staff turn on
**Approve art** for Wild Rift (#374). Until then the homepage shows the
typographic face.

## Homepage picture (card #525)

`climb-krea-1360x2720.png`, 1360 × 2720, sha256 `ef8e49e2a041f6eb7c9208a65e0cf185476a305827dbcfb34b8a57c40d7175b9`.

This replaces the 9:16 Jinx portal master (`wildrift-master-972x1728.png`) above; that file and its crop stay for the record and are no longer exported.

- **Source:** generated by the owner on 11 December 2026 with Krea, model
  `google/nano-banana-3` (Nano Banana 3, Google), text to image only, on the
  owner's paid workspace, from the prompt card #464 wrote. Krea job
  `1f4d1720-1aa6-49cc-897e-b07e6396c2a6`, candidate-2; returned 1530 × 2720, centre-cropped to exact 1:2 (85 px off each side); saved as sRGB PNG, never upscaled. The
  prompt and the rule check are in the coordinating session's
  `.cache/homepage-pictures/wild-rift/README.md` (not in the repository).
- **Chosen by the owner,** 11 December 2026: "for valorant and wild rift go
  with 2, for other go with 1".
- **Licence:** owner, 12 December 2026: "yes to both, allow the exception
  and accept the licence" (card #525, relayed verbatim by the coordinating
  session). That is the exception to "generated art is never used for a
  publisher's game" for this picture, and acceptance of Krea's and Google's
  terms. See `docs/game-art-kit.md`, "Homepage pictures".
- **Content:** no words, logos, marks, UI or credits (checked at full size).
- **Focal point:** x 50 %, y 45 % (the figure).
- **Grade:** O7 with the codec knee (`K = T − 24`, T from 163 down by 3 until
  the file decodes in Chromium at or under 166). ffmpeg `scale` with
  `lanczos+accurate_rnd+full_chroma_int`, then `lutrgb`. AVIF libavif 1.4.2
  `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86.

| File | T | K | Decoded max | Bytes (ceiling) |
| --- | --- | --- | --- | --- |
| wildrift-480.avif | 154 | 130 | 164 | 44,618 (90,000) |
| wildrift-480.webp | 151 | 127 | 163 | 47,564 (90,000) |
| wildrift-960.avif | 154 | 130 | 164 | 133,915 (180,000) |
| wildrift-960.webp | 151 | 127 | 165 | 139,144 (180,000) |
