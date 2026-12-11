# World of Warcraft, game art kit master (card #465)

- **Master:** `midnight-epic-edition-1920x1080.jpg`. JPEG, 1920 × 1080, 114,860 bytes, sha256 `6f8d96ba2e9c5bd046fa5dd05785a6d7929b52882294ca6ce2920e8274f84400`. The file is unchanged from the source.
- **Source:** Blizzard Entertainment, the official text-free World of Warcraft: Midnight Epic Edition key art (`MidnightEpicEdition_TXTLESS.jpg`), published on the Midnight page <https://worldofwarcraft.blizzard.com/en-us/midnight>. File: <https://blz-contentstack-images.akamaized.net/v3/assets/blt3452e3b114fab0cd/blt4154045a61b681eb/689e2f25a317903d81445cc9/MidnightEpicEdition_TXTLESS.jpg>. Downloaded 11 December 2026.
- **Licence:** the owner, 11 December 2026: "Approve all three as recommended" (card #465: candidate #2, this picture, as World of Warcraft's main image in the game bar and on the hub). Blizzard publishes the file on its own site; the page shows no separate licence text. No affiliation is implied. Public-release qualification stays the final-launch checkpoint, as for every publisher picture.
- **Content:** a rider on a golden phoenix mount over Silvermoon at dusk, with a second rider at the upper right. The file carries no words, logo or UI. Nothing is mirrored, upscaled or outpainted.
- **Focal point:** x 50 %, y 45 % (the rider and the phoenix's body), inside every crop.

| Export | Crop in the master | Sizes | Grade | Encoder |
|---|---|---|---|---|
| Hub banner, 21:9 (`frontend/app/catalog/banners/wow-banner-*`) | x 0–1920, y 64–887 | 1920 × 823, 960 × 412, 640 × 274 | O7 | AVIF libavif `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86 |
| Thumbnail, 16:9 (`frontend/public/artwork/game-thumbs/wow-thumb-*`) | the whole master | 320 × 180, 160 × 90 | O7 | AVIF `-q 90` / `-q 85`, `-s 2 -y 444 -d 8`; WebP Chromium 0.95 / 0.90 |

Scaling, grade and codec headroom: as for Mobile Legends (`../mobile-legends/HANDOVER.md`). ffmpeg `lanczos+accurate_rnd+full_chroma_int` in sRGB, then the O7 curve `v ≤ 72 ? v : 72 + (v − 72) / 2` per channel, with no hue change. Each export then gets the gentlest highlight roll-off (top T, knee K = T − 24) that keeps its decoded maximum at or under 166:

| File | T | K | Decoded max | Bytes |
|---|---|---|---|---|
| wow-thumb-160x90.avif | 163 | 139 | 164 | 2,930 |
| wow-thumb-160x90.webp | 151 | 127 | 164 | 2,806 |
| wow-thumb-320x180.avif | 163 | 139 | 163 | 10,027 |
| wow-thumb-320x180.webp | 151 | 127 | 165 | 10,304 |
| wow-banner-640.avif | 151 | 127 | 161 | 10,306 |
| wow-banner-640.webp | 142 | 118 | 164 | 11,518 |
| wow-banner-960.avif | 154 | 130 | 165 | 18,351 |
| wow-banner-960.webp | 139 | 115 | 163 | 19,778 |
| wow-banner-1920.avif | 154 | 130 | 165 | 48,874 |
| wow-banner-1920.webp | 151 | 127 | 166 | 50,410 |

The homepage picture is not cut from this master. It is the owner's own panorama, still to come (card #465, `HOMEPAGE-PICTURE-PROMPT`).

## Rank icons

See `ranks/README.md` beside this file.
