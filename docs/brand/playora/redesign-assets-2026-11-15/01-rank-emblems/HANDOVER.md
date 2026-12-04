# Asset 1, rank emblem set: handover

Produced 19 November 2026 by a Claude Code side session using the owner's Krea account (Individual Pro plan, OAuth MCP connection). Spec: `docs/redesign/review-2026-11-15/asset-prompts.md` §1.

## Route

**A2 (upscale the repository copies), after A1 found no source.** The owner chose "A1, then A2" in chat on 19 November 2026: official Moonton originals first; for any emblem with no official file of at least 1024 px, the Krea upscale of the repository copy.

A1 result: searches of the official Mobile Legends site, Moonton's English newsroom (en.moonton.com) and press material found no official rank emblem files at any size. Moonton's posts link key art, not rank emblems. The only official copies are inside the game client, which this session cannot open. So no file was downloaded, `source/` was not created, and **all ten masters come from route A2**.

The spec named Swin2SR as the A2 upscaler. It is not on this Mac, and downloading it needs the owner's go-ahead. The owner instead approved using Krea's upscaler at its most faithful setting (same chat answer). This is the one deviation from the A2 prompt.

## Rights (owner's words)

- 15 November 2026: "it is ok to use moonton assets we dont need to have licensor, the moonton itself is ok to use the moonton images"
- 15 November 2026, on `asset-prompts.md` and the repository record that the copies came from a fan blog and boostmlbb.pro: "The file is ok and i approve it, dont worry"

The repository record `docs/brand/playora/mlbb-rank-artwork-2026-10-26.json` still lists boostmlbb.pro as where the copies came from. The artwork is Moonton's.

## Source files (read only, unchanged)

| Rank | File | Size | SHA-256 |
|---|---|---|---|
| 01 Warrior | `frontend/public/artwork/mlbb-ranks/warrior.png` | 400 × 400 | `088e1aa6da86d5cf46ef11aba61c0b3eafa12961bd86ef7868f28d939fa55d93` |
| 02 Elite | `elite.png` | 400 × 400 | `2306b1d426831c890588654e2c557bb4bb4c00785034d00182fd7c8d8c5068eb` |
| 03 Master | `master.png` | 400 × 400 | `80b79fbc04841b3a74bfba9bddf56d76a8acc83a36a8354d883d2dd9878fe5c5` |
| 04 Grandmaster | `grandmaster.png` | 400 × 400 | `400bc4746553ecfdca368c555c4fd0d8e777b6d45b3d05460968d0cba9f0bbde` |
| 05 Epic | `epic.png` | **192 × 192** | `7d0cfee125cac1a0b770a8bb67fec54277087c617f6f0170eb544238fcc84937` |
| 06 Legend | `legend.png` | **192 × 192** | `ac159dabfd75b9f561e6c93fdedb85786c66b2d8c0e7476a3d8b87164252b98d` |
| 07 Mythic | `mythic.png` | **192 × 192** | `4f1107ec5de4f329966475ac80624f2f363e1788341fed6964d4349b8302c4e4` |
| 08 Mythical Honor | `honor.png` | 400 × 400 | `e2a00237f90788687c5ad8fcb797e448fe9081ac99b30ff3ddaa56be1d862d4c` |
| 09 Mythical Glory | `glory.png` | 400 × 400 | `f5eb4826db815843530aa5ea302ed397ce1525f27abfbff7023e2f9c43a1fc44` |
| 10 Mythical Immortal | `immortal.png` | 400 × 400 | `713e8085843683d8625300f755eb83bf3cc2a035bea86aa80d75d22196ebf5a7` |

The `.webp` sprites were not used.

**Three masters come from 192 px sources: Epic, Legend and Mythic.** They are softer than the other seven at 1024 px. At sprite sizes (128 and 256 px cells) and on the check sheet they look as crisp as the rest. Their sources touch the top and bottom edge of the 192 crop, so anything outside that crop is missing and was not invented. The clearest case is the Mythic crown tips, which end flat where the source was cut. A second, larger version of these three was not made, because there is no sharper data to make it from. A sharper master needs an official Moonton file.

## Tools and settings

1. **Flatten for the upscaler.** Each source PNG was composited over flat grey `#808080` (the upscaler takes no alpha). Done locally in headless Chromium (Playwright from the repo's `frontend/node_modules`, via a scratch script).
2. **Upscale: Krea → Topaz Standard** (`topaz/standard-enhance`), model **"CGI"**, chosen for being the most faithful. `upscaling_activated: true`, `image_scaling_factor: 4`, `sharpen: 0`, `denoise: 0`, `fix_compression: 0.3`, `face_enhancement: false`, `subject_detection: All`, seed 1337 (default). The service returned 16× outputs (6400 px from the 400 px sources, 3072 px from the 192 px sources), which were then scaled down.
   - **Trial before choosing:** Epic and Master were also run with "High Fidelity V2". It added metal grain that isn't in the art, so it was not used.
   - **Krea job IDs (CGI):** Warrior `f4158c8e-84d9-47aa-b31f-6fe9ac0a94cf`, Elite `d80b280c-4b54-4381-857a-146c1d33a2ea`, Master `f8187996-5ca1-4fd7-a1d8-68a9d152c714`, Grandmaster `e5f48df8-fedc-4626-87f4-78b5ff075ac4`, Epic `c81193dc-9ef3-46b0-b05a-eefbe7343ce5`, Legend `3b7b5a77-1cc5-49b5-9c92-82dc46cebf44`, Mythic `722da06b-7aad-46ac-915b-b7014df1a8b8`, Honor `3ea183d1-3c23-42b5-a5b4-73befe468afe`, Glory `8552c711-9588-4643-8ad8-b269d71a29ca`, Immortal `cdbcaec1-1a96-42e3-9e88-703b3709676d`.
3. **Downscale.** Lanczos3 (separable, premultiplied alpha) to 4× the source size: 1600 px, or 768 px for the 192 px sources.
4. **Alpha rebuilt.** The source's own alpha was upscaled with Lanczos3 to the same size (as the A2 prompt asks). Each colour was then un-matted from the grey: C = (C_flat − (1 − α)·128) / α. This removes the grey edge, so there is no fringe.
5. **Placement on a 1024 × 1024 transparent canvas (Lanczos3).**
   - **Equal optical size:** every emblem's bounding-box width is set to 700 px, so wings and rings count.
   - **Position:** centred horizontally, lowest visible pixel (alpha > 16) at y ≈ 951.
   - **Margin:** the minimum margin is 71–73 px for all ten.
6. **Master PNGs.** Written as 8-bit RGBA with straight alpha and an `sRGB` chunk (macOS reports the profile as sRGB IEC61966-2.1). Written with node `zlib`, level 9.
7. **Sprites.** One row of ten cells, Warrior first, no gaps. Each master was scaled as a whole with Lanczos3 **in linear light** (premultiplied).
   - **AVIF:** libavif 1.4.2 (aom 3.15.3), `avifenc -y 444 -d 8 -s 2`. The 128 sheet uses `-q 85 --qalpha 90`; the 256 sheet uses `-q 80 --qalpha 90`.
   - **WebP:** Chromium canvas encoder, lossy, quality 0.85 (128 sheet) and 0.80 (256 sheet). The alpha is kept lossless.
8. **Check sheets.** Rendered in headless Chromium from `web/ranks-256.avif`.

No other tools were downloaded. No third-party images were used.

## Files

- `masters/rank-01-warrior-1024.png` … `rank-10-mythical-immortal-1024.png` (10 files)
- `web/ranks-128.avif`, `web/ranks-128.webp`, `web/ranks-256.avif`, `web/ranks-256.webp`
- `checks/check-sheet.png` (rows at 20, 24, 40, 56, 64, 72 and 80 px on `#06110D`)
- `checks/upscale-compare.png` (each source next to its master)

## Self-check results

1. **Ten masters with the exact names: PASS.** Each is 1024 × 1024 PNG, has alpha, sRGB IEC61966-2.1.
2. **No background: PASS.** All four corners of every master have alpha 0.
3. **Safe box: PASS.** Measured minimum margins are 71–73 px, inside the 61–82 px band, the same for all ten (bounding boxes below).
4. **Baseline and centre: PASS.** Values are in the table below. The baseline target is y = 952 ± 4 and the centre target is x = 512 ± 4. All ten emblems are 700–701 px wide (equal optical width).

| Master | Lowest opaque y | Centre x | Box w × h | Min margin | Corners α | Violet px share |
|---|---|---|---|---|---|---|
| `rank-01-warrior-1024.png` | 951 | 512 | 700 × 743 | 72 | 0,0,0,0 | 0% |
| `rank-02-elite-1024.png` | 951 | 512 | 700 × 747 | 72 | 0,0,0,0 | 0% |
| `rank-03-master-1024.png` | 951 | 512 | 700 × 745 | 72 | 0,0,0,0 | 0% |
| `rank-04-grandmaster-1024.png` | 950 | 512 | 700 × 791 | 73 | 0,0,0,0 | 0% |
| `rank-05-epic-1024.png` | 951 | 511.5 | 701 × 807 | 72 | 0,0,0,0 | 0% |
| `rank-06-legend-1024.png` | 951 | 511.5 | 701 × 867 | 72 | 0,0,0,0 | 0% |
| `rank-07-mythic-1024.png` | 951 | 511 | 700 × 836 | 72 | 0,0,0,0 | 6.6% (Moonton's own gems) |
| `rank-08-mythical-honor-1024.png` | 951 | 511.5 | 701 × 759 | 72 | 0,0,0,0 | 0% |
| `rank-09-mythical-glory-1024.png` | 952 | 512.5 | 701 × 806 | 71 | 0,0,0,0 | 0% |
| `rank-10-mythical-immortal-1024.png` | 951 | 512 | 700 × 839 | 72 | 0,0,0,0 | 2% (Moonton's own gems) |

5. **Sprite sheets: PASS.** `ranks-128.*` is 1280 × 128 and `ranks-256.*` is 2560 × 256.
   - AVIF: 8-bit, YUV444, alpha present.
   - WebP: VP8X with the alpha and ICC flags set.
   - Layout: cell k starts at x = k × cell, Warrior to Mythical Immortal.
   - Measured baseline: y = 118 in the 128 sheet and 237 in the 256 sheet. These are the last opaque pixel rows; the spec's 119 and 238 are edge positions, so this is within 1 px.
6. **File sizes: PASS.**

| File | Bytes | Target |
|---|---|---|
| `ranks-128.avif` | 55,685 | ≤ ~60 KB |
| `ranks-128.webp` | 54,792 | ≤ ~60 KB |
| `ranks-256.avif` | 133,139 | ≤ ~140 KB |
| `ranks-256.webp` | 130,958 | ≤ ~140 KB |

7. **Legibility at 20 and 24 px: PASS with a note.** Every emblem is still a distinct shape and colour.
   - Elite (blue-grey ram, round) and Grandmaster (silver wolf, wider shield with blue tips) are told apart by silhouette.
   - Mythical Honor (cyan gems) and Mythical Glory (orange-gold, red gem) are told apart by colour. Both are crowned shields, so they are the closest pair at 20 px.
8. **No fringe: PASS.** Viewed on `#06110D` at 100% and 200%, there is no white, grey or black halo. The thin dark outline on some edges belongs to the source art.
9. **Colours match the source: PASS.** Each 4× intermediate was scaled back to its source size and compared on opaque pixels.
   - Channel mean differences are at most 0.34 of 255 levels (limit 1).
   - Per-pixel hue difference averages 1.1–3.3°, which is noise with no systematic shift.
   - The violet gems in Mythic and Mythical Immortal are unchanged, as instructed. Whether they are acceptable is the owner's decision.
10. **No text, watermark or added logo: PASS.** Nothing was added; the emblems are Moonton's art only.
11. **Route A2 checks: PASS / REPORTED.** The colour check is in item 9. Clipping in Epic, Legend and Mythic is reported above (Mythic's crown tips are the visible case).

## Did not meet the spec, and why

- **Upscaler:** Topaz Standard "CGI" via Krea instead of Swin2SR, with the owner's approval. Swin2SR isn't installed, and downloading it would need separate consent.
- **No `source/` folder:** route A1 found no official file.
- **Softer Epic, Legend and Mythic masters:** the cause is the 192 px sources. No sharper variant is possible without an official file.
