# Scene asset manifest

13 November 2026 · threejs-experience-spec §16.4. The machine-readable registry is `frontend/app/scenes/assets.ts` (an asset without a recorded rights status is never loaded; `allowed()` is the only path to a URL) and `frontend/app/scenes/poster.tsx` (`posterWidths`, `momentPosterNames`). Poster bytes per file are in `frontend/preview-public/artwork/scenes/posters.json`.

Local implementation and preview only. Nothing here is authorized for publication; the MLBB key art's publication-rights check (final-launch checkpoint) stays open.

## Runtime textures

| Asset | Path | Kind | Dimensions | Bytes | Source and rights status | Used by | Fallback |
|---|---|---|---|---|---|---|---|
| MLBB key art, Full | `/catalog-assets/game-mlbb-1536.avif` | raster | 1536 × 1024 | 104,840 | Official Moonton Miya wallpaper since card #476 (8 December 2026), served as the catalog image (same URL, so usually from the HTTP cache); publication rights open | valley plate (Full): hero, hub, story | key-art poster |
| MLBB plate, Light | `/artwork/scenes/plate-mlbb-960.avif` | raster | 960 × 640 | 41,873 | Derivative of the same official art (card #476: same 3:2 crop, Lanczos, AVIF q 62); publication rights open | valley plate (Light); moment valley | key-art / moment poster |
| MLBB plate 480 | `/artwork/scenes/plate-mlbb-480.avif` | raster | 480 × 320 | 17,122 | as above | not loaded since the valley revision (registered only) | — |
| MLBB depth map | `app/home/world-depth/mlbb-depth-768.jpg` (bundled) | depth map | 768 × 512 | 16,752 | In-house; D-3D-1 approval bound to SHA-256 `8f07e0fc930ced1c68a6624560adb093f59727e4598d5e24fc442c3c206f705a`, re-hashed at runtime (flat plate on mismatch). It is the depth of the generated key art that card #476 replaced, so it matches no shipped picture and is never paired with other artwork. Preview only. | valley layers (Full) | flat plate |
| Service views | `/artwork/service-scenes/{boost,shop,accounts,news}-v1-480.webp` | raster | 480 × 300 | 44,578–48,534 | PLAYORA-generated, already published | **not fetched** by the revised scenes (registered only) | — |
| Token emblem atlas | `/artwork/scenes/ranks-128-tokens.webp` | atlas | 1280 × 128 | 44,414 | Derived by `scripts/build-token-atlas.mjs` from `ranks-176-v1.webp` under `mlbb-rank-artwork-2026-10-26.json` | story, preview, package, moment | `ranks-176-v1.webp` |
| Rank sprite | `/artwork/mlbb-ranks/ranks-176-v1.webp` | atlas | 1760 × 176 | 91,318 | Recorded scope, already loaded on the configurator | configurator Ascent | plain pewter token |
| Noise normal map, contact shadow, terrace fade, environment | generated at startup (`world/materials.ts`) | procedural | 256², 64², 128², PMREM 128 | 0 downloaded | Seeded code | every scene with basalt | — |
| Plinths, monoliths, tokens, route, crystals, frames, slab, ledge, valley floor | generated at startup (`world/geometry.ts`, `world/objects.ts`, `world/climb.ts`, `scene-story.ts`) | procedural geometry | — | 0 downloaded | The O mark on marker bases follows the logo's two-arc path in `public/brand/playora-dark.svg` | every scene | — |

The valley floor in the story is not an asset: it samples the key art's own lower band in a shader. No replacement image was paired with the depth map.

Recorded deviations from §14.1/§16.2: geometry is built by a small runtime builder instead of precomputed typed arrays (smaller than the data it replaces), and the noise/shadow textures are generated at startup instead of committed PNGs (saves the ~24 KB download).

## Generated scene pictures (13–14 November 2026) — approved for publication

The owner had the seven Pinterest pictures replaced by original images generated from `IMAGE_BRIEFS_2026-11-13.md` with OpenAI's built-in image generator (`docs/brand/playora/scenes/generated-2026-11-13/`: prompts, per-image provenance JSON, `TERMS.md`, `verification.json`). No Pinterest picture, game art or artist reference was an input. **Usage status: approved for publication by the owner on 14 November 2026** ("terms are ok for publishing them, they made by my own agent so it is ok"). `TERMS.md` records provenance and the provider's terms. They ship with the 3D experience: preview builds only until its release is approved, so normal builds still carry none of them. The generator returned untagged RGB at 1672 × 941 (landscape) and 1254 × 1254 (Climb) instead of the requested sizes (see Resolution below).

Resolution: the generator returned 1672 × 941 (landscape) and 1254 × 1254 (Climb), below the brief. On the owner's instruction ("change resolution for those") every image was upscaled ×2 with Swin2SR classical (`Xenova/swin2SR-classical-sr-x2-64`, ONNX, Apache-2.0; model download approved by the owner), run locally in 256 px tiles blended over a 24 px overlap: 3344 × 1882 and 2508 × 2508 masters. A test tile kept every channel mean within 0.1 level of a plain resize (no colour shift). The masters are in the session scratchpad; the delivered originals are unchanged.

Pipeline (scripts kept in the session record): Lanczos resize of each master to its working size, then a depth map per picture with Depth Anything V2 Small (ONNX, Apache-2.0) from that picture only, then three diorama layers cut from that depth map (far, mid, near; **AVIF with alpha, quality 26 (main) and 24 (chapters), edges feathered about 4 px**) with the background behind each cut-out filled by push-pull. Fill colour is used only where the layer in front is fully opaque, so each rest view reproduces its picture. The AVIF pictures (fallbacks, the phone Climb poster) lower their quality until each is under the 60 KB preview target. The generator's own optional subject/background layers were reviewed and not used: they have edge fringing and repainted detail (their README), and the depth cut keeps exact alignment.

| Picture | Path | Pixels | Bytes | Layers (far/mid/near, AVIF) |
|---|---|---|---|---|
| Main (Full) | `/artwork/scenes/preview/main-2048.avif` | 2048 × 1152 | 51,605 | `layers/main-2048-*.avif` (54,120 B) |
| Main (Light) | `/artwork/scenes/preview/main-1280.avif` | 1280 × 720 | 56,960 | `layers/main-1280-*.avif` (32,058 B) |
| Boosting | `/artwork/scenes/preview/boost-1600.avif` | 1600 × 900 | 50,222 | `layers/boost-1600-*.avif` (55,217 B) |
| Shop | `/artwork/scenes/preview/shop-1600.avif` | 1600 × 900 | 56,076 | `layers/shop-1600-*.avif` (23,238 B) |
| Accounts | `/artwork/scenes/preview/accounts-1600.avif` | 1600 × 900 | 54,083 | `layers/accounts-1600-*.avif` (54,618 B) |
| News | `/artwork/scenes/preview/news-1600.avif` | 1600 × 900 | 51,054 | `layers/news-1600-*.avif` (50,930 B) |
| Climb | `/artwork/scenes/preview/climb-1280.avif` | 1280 × 1280 | 53,901 | `layers/climb-1280-*.avif` (65,538 B) |
| Climb (phone poster) | `/artwork/scenes/preview/climb-640.avif` | 640 × 640 | 33,919 | shares `climb-1280` |
| Handoff | `/artwork/scenes/preview/handoff-1600.avif` | 1600 × 900 | 57,280 | `layers/handoff-1600-*.avif` (54,773 B) |
| Handoff (moments) | `/artwork/scenes/preview/handoff-960.avif` | 960 × 540 | 54,177 | shares `handoff-1600` |

Each picture also has `<name>-depth.jpg` beside it (≤ 768 w). The 24 layer files total 390,492 bytes (the WebP layers of the first generated set were 1.2 MB at lower resolution). Quality was chosen by measurement: at 40 (756 KB) the home page's full-scroll scene bytes were 893 KB, at 28 640 KB, and with 26/24, the corrected byte count and the story poster no longer downloaded under a live scene, 607 KB against the 635 KB target; side-by-side crops at 40, 32, 28, 26 and 24 show no visible difference at display size. Layer cut thresholds (depth values): main 0.025/0.2; Shop 0.12/0.45; Accounts 0.15/0.5; Handoff and Climb 0.08/0.3; Boosting and News at the 42nd/72nd percentiles.

Retina cuts (14 November 2026, owner decision for Retina desktops only): `layers/{boost,shop,accounts,news,handoff}-2560-*.avif` and `layers/climb-2048-*.avif` (548,398 B for 18 files), cut from the same ×2 masters with each 1600/1280 cut's exact thresholds and its depth map scaled up, AVIF quality 24. Loaded by the story and the hero's service previews when the device pixel ratio is at least 1.5 on the Full tier, without mipmaps (2560 chapter ≈ 44 MB). See `docs/redesign/reviews/THREEJS_SMOOTH_2026-11-14.md`.

Decoded GPU memory (estimate, RGBA with mipmaps): main 2048 ≈ 38 MB, a 1600 chapter ≈ 23 MB, Climb 1280² ≈ 26 MB. Residency keeps it inside §15.1 (Full ≤ 96 MB, Light ≤ 48 MB): a stage that stops being the live one releases its pictures (the hero keeps only its main picture, the story none); the home story keeps two chapters resident; the hero/hub keep at most two service pictures (Light: one, with the 1280 main). Measured from the held-texture list with every hero row hovered and a full story scroll: Full peak 87.0 MB, Light peak 37.8 MB. Layer ImageBitmaps are closed once uploaded.

Painted points measured on these pictures (`app/home/climb-path.ts`, `scene-story.ts`, `world/effects.ts`): the Climb stairway from (0.47, 0.93) to the gate at (0.5, 0.18); the Boosting stairs from (0.5, 0.88) to the throne step (0.5, 0.4); the Handoff bridge from (0.17, 0.77) to the gate at (0.42, 0.56); the Shop chest mouth around (0.38–0.52, 0.47). Brief deviations noted by the generator (Climb's lowest steps about 40% wide; Boosting capes beyond the side bands) are absorbed by capping emblem sizes.

The first generated set (1280–1600 px, WebP layers, encoded from the native outputs) was replaced the same night and archived in the session scratchpad (`gen1-public-archive/`).

### Retired: owner-selected Pinterest pictures (13 November 2026)

The seven Pinterest reposts (M6, B1, S1, A2, N1, C2, H1; `PINTEREST_CANDIDATES_2026-11-13.md`) and every poster and layer rendered from them were removed from `preview-public/` on 14 November and archived in the session scratchpad (`pinterest-public-archive/`). They were never licensed and are no longer referenced anywhere.

## Posters (re-rendered from the upscaled generated pictures, 14 November 2026)

Rendered by `scripts/render-scene-posters.mjs` (headless Chromium, ANGLE Metal) from each stage's rest or final frame; JPEG via `sips`, AVIF via libavif `avifenc`, WebP via Chromium canvas. Never write AVIF with `sips`: macOS writes larger pictures as tiled (grid) AVIF, which Firefox cannot decode, and Firefox does not fall back to the WebP or JPEG source. On 14 November 2026 the 57 tiled files (51 posters, the five 1536 w catalog game images and `app/home/artwork/portal-1264.avif`) were re-encoded with `avifenc` at no more than their previous byte size. Story and chapter AVIF quality steps down until each poster meets its target (35 KB at 768 w, 60 KB at 1200 w). 537 files plus the token atlas in `preview-public/artwork/scenes/posters.json`; a page loads only the size its `srcset` selects.

| Group | Names | Widths | Use |
|---|---|---|---|
| Hero | `hero-mlbb` | 480/768/1200 (the 5-column aperture's widest capture) | home hero poster in preview builds |
| Hub rest | `hub-mlbb` | 480/768/1200/1680 | hub stage poster |
| Story keyframes | `story-{boost,shop,accounts,news,climb,buying}` | 480/768/1200 | ≥ 1024 sticky stage |
| Chapter posters | `chapter-*` (16:9) | 480/768/1200 | < 1024 chapter posters |
| Shop item | `item-crystals-{1,3,5,7}` | 480/768/1200 | eligible diamond items (procedural, unchanged) |
| Moments | `moment-request`, `moment-{payment,completed}-mlbb-token-<family>`, `…-path`, `…-empty`, `…-frame`, neutral variants | narrow 480/768, wide 768/1200 | static tier / reduced motion final frames |

## Optional generated artwork (`docs/brand/playora/threejs-optional-assets-2026-11-13/`)

Inspected; **none adopted** as runtime assets (D-3D-7: use only where it improves the design). `01-dusk-terrace` and `02-forest-world` would add a second world that is not the game's own art and compete with the current hero art; the dusk painting's warm horizon also sits close to champagne. `03-rank-ascent-reference` was used as a composition/material reference only (basalt plinths, segmented jade path, pewter tokens). Source PNGs are unchanged and no derivative was created.

## Not used

Character art, sign-in art, social art, the owner-supplied portal hero painting, 3D models, rigs, game client UI, fonts, music or voice. Official Moonton sources were researched and nothing found is licensed for this use (`ASSET_SOURCING_2026-11-13.md`). The scene pictures are the generated set above; scene objects are procedural geometry (emblem tokens, Shop gems, crystal and frame pieces) or existing recorded PLAYORA assets.
