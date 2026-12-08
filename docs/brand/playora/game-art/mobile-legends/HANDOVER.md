# Mobile Legends: Bang Bang, game art kit master (card #476)

- **Master:** `miya-wallpaper-1920x1080.jpg`. JPEG, 1920 × 1080, 379,716 bytes, sha256 `52ffa4191d18fd4ae07d55b6915f05efe67c93a2d0284384be732cefc74654c9`. The file is unchanged from the source.
- **Source:** Moonton's official Miya desktop wallpaper, from the Wallpaper gallery on the official hero page <https://www.mobilelegends.com/hero/detail?channelid=3309114&heroid=1> ("More Wallpapers", Desktop). File: <https://akmweb.youngjoygame.com/web/gms/52ffa4191d18fd4ae07d55b6915f05efe67c93a2d0284384be732cefc74654c9.jpg>; the CDN file name is the file's own sha256. Downloaded 8 December 2026.
- **Licence:** the owner, 8 December 2026: "its responsibility is to find a appripriate image for mlbb scale to needed and use it", and on replacing asset 3 too, "i want replaced both" (card #476). Moonton publishes the file for download; the page shows no separate licence text. No affiliation is implied. Public-release qualification stays the final-launch checkpoint, as for every publisher picture.
- **Content:** the wallpaper carries the MOBILE LEGENDS logo at about x 45–240, y 45–100. Every crop below excludes it. No export carries words, logos or UI. Nothing is mirrored, upscaled or outpainted.
- **Focal point:** x 40 %, y 35 % (Miya's face and shoulders), inside every crop.

| Export | Crop in the master | Sizes | Grade | Encoder |
|---|---|---|---|---|
| Hub banner, 21:9 (`frontend/app/catalog/banners/mlbb-banner-*`) | x 0–1920, y 105–928 | 1920 × 823, 960 × 412, 640 × 274 | O7 | AVIF libavif 1.4.2 `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86 |
| Thumbnail, 16:9 (`frontend/public/artwork/game-thumbs/mlbb-thumb-*`) | x 60–1620, y 110–988 | 320 × 180, 160 × 90 | O7 | AVIF `-q 85` / `-q 90`, `-s 1 -y 444 -d 8`; WebP Chromium 0.90 / 0.95 |
| Catalog art, 3:2 (`frontend/public/catalog-assets/game-mlbb-*`), not kit art | x 300–1920, y 0–1080 | 1536 × 1024, 640 × 426 | none (outside the kit) | AVIF `-q 72 -s 2 -y 444 -d 8`; WebP and JPEG Chromium 0.86 |

Scaling: ffmpeg `scale` with `lanczos+accurate_rnd+full_chroma_int` in sRGB, then the O7 curve `v ≤ 72 ? v : 72 + (v − 72) / 2` per channel (`lutrgb`), with no hue change.

**Codec headroom.** Lossy encoding rings above the graded 163.5 around the brightest cyan and white edges: decoded channels reached 173–199, against the acceptance test's 168. Higher encoder quality would break the thumbnail byte ceilings, and raising the test limit is not allowed. So each kit export also gets the gentlest highlight roll-off that keeps its decoded maximum at or under 166. Above the knee `K = T − 24`, values in [K, 163.5] map linearly onto [K, T], and nothing changes below K. This is stricter than O7 (every channel still ends at or below 163.5) and changes no hue. The search starts at T 163 and steps down by 3, decoding each try in Chromium:

| File | T | K | Decoded max |
|---|---|---|---|
| mlbb-thumb-160x90.avif | 154 | 130 | 162 |
| mlbb-thumb-160x90.webp | 148 | 124 | 164 |
| mlbb-thumb-320x180.avif | 154 | 130 | 163 |
| mlbb-thumb-320x180.webp | 142 | 118 | 163 |
| mlbb-banner-640.avif | 151 | 127 | 164 |
| mlbb-banner-640.webp | 139 | 115 | 162 |
| mlbb-banner-960.avif | 148 | 124 | 165 |
| mlbb-banner-960.webp | 142 | 118 | 164 |
| mlbb-banner-1920.avif | 148 | 124 | 165 |
| mlbb-banner-1920.webp | 139 | 115 | 166 |
