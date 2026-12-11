# League of Legends: game art kit master and rank emblems (card #462)

Owner, 11 December 2026 (card #462): "Each card should use the current image of those games ( for each we have one image that should be main image of that game in header and hub both), for each game you each card should find the original images of the ranks (exaactly like mlbb that has image of each rank)".

## Main image

- **Master:** `ahri-base-splash-1920x1080.jpg`. JPEG, 1920 × 1080, 195,039 bytes, sha256 `e89bcb67ec35957b0c12de0705fb816e9a18112d5523896a9164ee5db94c03aa`. The file is unchanged from the source.
- **Why this image:** the live League of Legends catalog image (`/catalog-assets/game-lol-1536.jpg`, rendered on playoragames.com) is Ahri's base splash: Data Dragon `Ahri_0.jpg`, 1215 × 717, sha256 `afe0ce66…d87770`, recorded in `docs/redesign/design/assets/game-art-manifest.json`. That file is too small for the 1920 × 823 hub banner, and no export is ever upscaled. Riot's Universe page carries the same painting at 1920 × 1080; the Data Dragon file is a crop of it.
- **Source:** Riot Games' official Universe champion page <https://universe.leagueoflegends.com/en_US/champion/ahri/> (champion image "Ahri_Base_Final_v2.jpg", listed in <https://universe-meeps.leagueoflegends.com/v1/en_us/champions/ahri/index.json>). File: <https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe_live/9e99dedf6a6e2c1e74bdfb81bd5a0a23b3ff4200-1920x1080.jpg?accountingTag=LoL>. Downloaded 11 December 2026.
- **Licence:** decision 2 on #375 (owner, 8 December 2026, comment 7495588796) and the owner's words above. No affiliation is implied. Public-release qualification stays the final-launch checkpoint, as for every publisher picture.
- **Content:** no logo, words or UI in the painting. Nothing is mirrored, upscaled or outpainted.
- **Focal point:** x 57 %, y 25 % (Ahri's face), inside every crop.

| Export | Crop in the master | Sizes | Grade | Encoder |
|---|---|---|---|---|
| Hub banner, 21:9 (`frontend/app/catalog/banners/lol-banner-*`) | x 0–1920, y 0–823 (top-aligned, so the ears have headroom; design-taste-frontend review) | 1920 × 823, 960 × 412, 640 × 274 | O7 | AVIF libavif 1.4.2 `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86 |
| Thumbnail, 16:9 (`frontend/public/artwork/game-thumbs/lol-thumb-*`) | x 560–1760, y 40–715 | 320 × 180, 160 × 90 | O7 | AVIF `-q 85` (320) / `-q 90` (160), `-s 1 -y 444 -d 8`; WebP Chromium 0.90 / 0.95 |

The catalog art (`/catalog-assets/game-lol-*`) is unchanged; it is not kit art.

Scaling and grade as in card #476: ffmpeg `scale` with `lanczos+accurate_rnd+full_chroma_int`, then the O7 curve per channel, then the gentlest highlight roll-off (knee `K = T − 24`, search from T 163 in steps of 3) that keeps each file's Chromium-decoded maximum at or under 166:

| File | T | K | Decoded max | Bytes |
|---|---|---|---|---|
| lol-thumb-160x90.avif | 157 | 133 | 165 | 7,797 |
| lol-thumb-160x90.webp | 139 | 115 | 163 | 7,674 |
| lol-thumb-320x180.avif | 154 | 130 | 163 | 17,262 |
| lol-thumb-320x180.webp | 136 | 112 | 166 | 15,804 |
| lol-banner-640.avif | 151 | 127 | 164 | 21,264 |
| lol-banner-640.webp | 133 | 109 | 160 | 22,706 |
| lol-banner-960.avif | 151 | 127 | 164 | 37,717 |
| lol-banner-960.webp | 139 | 115 | 164 | 40,636 |
| lol-banner-1920.avif | 151 | 127 | 164 | 92,127 |
| lol-banner-1920.webp | 136 | 112 | 160 | 99,520 |

## Rank emblems

- **Source:** Riot Games' official ranked emblems, from the Riot Developer Portal's League of Legends docs: <https://static.developer.riotgames.com/docs/lol/ranked-emblems-latest.zip> (64,478,096 bytes, sha256 `055a79d26590f2016bc97bd09eea0459c7d29f3a68d850e9c33da006fdb8d72f`), folder `Ranked Emblems Latest/Rank=<Tier>.png`, each 1000 × 1000 with transparency, dated 17 October 2023 in the archive. Downloaded 11 December 2026.
- **Licence:** O6 (owner, 8 December 2026: "you can use the each game rank image and use it it is ok, exactly like we did for mlbb") and the owner's words above.
- **Sheet:** `frontend/public/artwork/lol-ranks/ranks-{128,256}-v1.{avif,webp}`, one square cell per tier, lowest first, registered in `frontend/app/catalog/rank-sets/league-of-legends.ts`. Each emblem is cut to a square 4 % larger than its own opaque bounds (alpha above 24), centred, so every tier fills its cell. No grade, no colour change, nothing mirrored.
- **Encoders:** AVIF libavif 1.4.2 `-q 70 -s 2 -y 444 -d 8`; WebP Chromium canvas 0.78 (128) and 0.66 (256), to stay under the sheet ceilings (60,000 and 140,000 bytes).

| Cell | Tier | Source file | Bytes | sha256 |
|---|---|---|---|---|
| 0 | Iron | Rank=Iron.png | 188,074 | `a9b030af5525d1fb7f100613a007de5f7b0fd586948a742b3a366a2b912d8a2d` |
| 1 | Bronze | Rank=Bronze.png | 334,306 | `2ce661d817067eef87c5f57c9ddf1cf8213547f87c3d640669458eacd0fda32c` |
| 2 | Silver | Rank=Silver.png | 481,949 | `566c3def707c64384c0cc129e1f09aaffce75373364343215135f711918d0c26` |
| 3 | Gold | Rank=Gold.png | 554,097 | `0e736c3a19f22b4514c897fd179f728093913ac83642f352632d3bd9c959ce31` |
| 4 | Platinum | Rank=Platinum.png | 498,643 | `3ac5fa4d68db644a36f54c9258f18ad4669429528497458cb2401fd5f12b9e25` |
| 5 | Emerald | Rank=Emerald.png | 493,524 | `3c3252191b111ce11f44f59745b788a4100bfb1a3ecc1b8a7dd87ac418e326b8` |
| 6 | Diamond | Rank=Diamond.png | 591,513 | `052c7a82914eccc5333dc20f67b3208cf854f66130db12e4aa4f947f76a0b60f` |
| 7 | Master | Rank=Master.png | 578,336 | `83fe38066dfc796b55c46bb17cae72a0b23af93b819adfaf02c1c79b52919568` |
| 8 | Grandmaster | Rank=Grandmaster.png | 677,483 | `ea4f8579a5c2bbc82200531bc007d009ab39f8f59b2f81e2932d62ff63bd8c25` |
| 9 | Challenger | Rank=Challenger.png | 730,997 | `668f402b0c800562b61e7128d6b01bbfc81f508cc8a6232276158416ed81f725` |

| Sheet file | Bytes | sha256 |
|---|---|---|
| ranks-128-v1.avif | 40,871 | `23b3ffbc3de88703ae16529f2f0595bb7ecb28dc305787141d6b69f22f575370` |
| ranks-128-v1.webp | 56,978 | `fd953782fdb79dc50593e4efb105428f875e1623198f794c0a3520a431b99cfe` |
| ranks-256-v1.avif | 98,223 | `84c9ba2a8e8919c636afeb636c7203b75d2d9ca645e82f1b9449ecc1f20b1cce` |
| ranks-256-v1.webp | 135,538 | `b79b8adde67db06a2d5e7e46298279d63f3c426cd652aac59d175bb1f42179d8` |

## Homepage picture (card #525)

`ascent-krea-2720x1530.png`, 2720 × 1530, sha256 `339d04966e81997fb049113bcf67e8604e724369ccf25c08141dcd5d43863ce1`.

- **Source:** generated by the owner on 11 December 2026 with Krea, model
  `google/nano-banana-3` (Nano Banana 3, Google), text to image only, on the
  owner's paid workspace, from the prompt card #462 wrote. Krea job
  `f57227c0-915a-41af-b866-6f20d228ffbb`, candidate-1; returned 2720 × 1530, exact 16:9, no crop; saved as sRGB PNG, never upscaled. The
  prompt and the rule check are in the coordinating session's
  `.cache/homepage-pictures/league-of-legends/README.md` (not in the repository).
- **Chosen by the owner,** 11 December 2026: "for valorant and wild rift go
  with 2, for other go with 1".
- **Licence:** owner, 12 December 2026: "yes to both, allow the exception
  and accept the licence" (card #525, relayed verbatim by the coordinating
  session). That is the exception to "generated art is never used for a
  publisher's game" for this picture, and acceptance of Krea's and Google's
  terms. See `docs/game-art-kit.md`, "Homepage pictures".
- **Content:** no words, logos, marks, UI or credits (checked at full size).
- **Focal point:** x 62 %, y 12 % (the summit arch).
- **Grade:** O7 with the codec knee (`K = T − 24`, T from 163 down by 3 until
  the file decodes in Chromium at or under 166). ffmpeg `scale` with
  `lanczos+accurate_rnd+full_chroma_int`, then `lutrgb`. AVIF libavif 1.4.2
  `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86.

| File | T | K | Decoded max | Bytes (ceiling) |
| --- | --- | --- | --- | --- |
| lol-960.avif | 163 | 139 | 164 | 43,271 (90,000) |
| lol-960.webp | 163 | 139 | 166 | 44,674 (90,000) |
| lol-1920.avif | 163 | 139 | 165 | 148,239 (180,000) |
| lol-1920.webp | 160 | 136 | 162 | 147,278 (180,000) |
