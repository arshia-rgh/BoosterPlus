# Request 9, app icon set: handover

Exported 19 November 2026 by a Claude Code side session. Spec: `docs/redesign/review-2026-11-15/asset-audit.md` §9.

This is an export only: nothing was drawn, generated, recoloured or redesigned, and no image generator was used.

## Source

`frontend/public/brand/playora-symbol.svg` (read only, unchanged)
SHA-256 `15c16fbed0787808d35c885e595c9d0806eecffec3e47bb09da9a87d9335f17a`

It is a 104 × 104 viewBox containing:
- a rounded tile, `rx 24`, filled `#09110f`;
- one path, filled `#b4e8cb`, with `transform="translate(16 9) scale(.84)"`.

## Renderer

**Chromium 153.0.8010.12's Skia SVG rasteriser** (headless, Playwright 1.63.0 from the repo's `frontend/node_modules`). resvg, librsvg and Inkscape are not installed on this Mac, and the brief says not to download tools. Chromium rasterises the SVG as vectors directly at each target size: the SVG's `width` and `height` are set to the output size, so no raster is ever scaled.

PNGs are written with node `zlib` (level 9, no row filter, which gave the smallest files) and include an `sRGB` chunk.

How each file was built:
- **`apple-touch-icon-180.png`.** A full-bleed `<rect width="104" height="104" fill="#09110f"/>` with the SVG's own `<path>` element on top, unchanged, at its original size and position.
- **`icon-192.png`.** The SVG exactly as drawn. On the semi-transparent edge pixels of the rounded tile, the colour is written as exactly `#09110F`. These pixels are only tile; the mark sits well inside. This removes un-premultiply rounding noise and does not change the picture.
- **`icon-maskable-192.png` and `icon-maskable-512.png`.** The same full-bleed square, with the path wrapped in a `<g>` that scales it by 0.8208 and centres its bounding box.
  - The path's farthest point from its centre is 49.42 viewBox units, measured on a 2080 px render.
  - It was scaled to 39% of the icon size, inside the 40% safe-circle radius.

## Files

- `web/apple-touch-icon-180.png`
- `web/icon-192.png`
- `web/icon-maskable-192.png`
- `web/icon-maskable-512.png`
- `checks/icon-preview.png`:
  - every file at 100%;
  - the apple icon under an iOS-style rounded mask at 60 px;
  - the maskable icons under circle and squircle masks at 48 and 96 px;
  - the existing `favicon.ico` (16, 32, 48), `playora-icon-96.png` and `playora-logo-512.png` beside them.

  The sheet is shown on a light grey page so the tile edges and masks are visible.

## Self-check results

1. **Four files, exact names and sizes: PASS.** 180², 192², 192² and 512².

2. **Alpha: PASS.**
   - `icon-192.png` is RGBA with all four corners at α 0.
   - The other three are PNG colour type 2 (RGB); `sips` reports `hasAlpha: no`.

3. **Colours: PASS.** Measured, ±1 level:
   - every tile pixel is (9, 17, 15) = `#09110F`;
   - every mark pixel is (180, 232, 203) = `#B4E8CB`;
   - every other pixel is anti-aliasing on the line between the two (each channel within 3 levels of that line).

   | File | Tile px | Mark px | Anti-aliasing px | Other px |
   |---|---|---|---|---|
   | apple-touch-icon-180 | 24,199 | 7,547 | 654 | 0 |
   | icon-maskable-192 | 30,545 | 5,781 | 538 | 0 |
   | icon-maskable-512 | 218,241 | 42,318 | 1,585 | 0 |
   | icon-192 | 25,842 | 8,696 | 728 | 39 |

   The 39 "other" pixels in `icon-192.png` are on the transparent rounded-tile edge. The file stores them as `#09110F` with partial alpha; the browser's un-premultiply when reading them back shifts their colour slightly.

4. **Maskable safe circle: PASS.** The farthest mark pixel corner from the centre is:
   - 75.60 px at 192 (0.3938 of the size, against a 0.40 limit = 76.8 px);
   - 200.23 px at 512 (0.3911 of the size, against 204.8 px).

5. **Apple icon mark size: PASS.** The pixel box of the apple icon's mark (including anti-aliasing) is:
   - x 0.1833–0.7722, so width 0.5889;
   - y 0.1167–0.8722, so height 0.7555.

   The SVG's geometric box is width 0.5817 and height 0.7524. The difference is +1.2% in width and +0.4% in height, within the 2% limit; the extra is anti-aliasing.

6. **File sizes: PASS.**

   | File | Bytes | Target |
   |---|---|---|
   | `apple-touch-icon-180.png` | 2,456 | ≤ ~4 KB |
   | `icon-192.png` | 3,675 | ≤ ~4 KB |
   | `icon-maskable-192.png` | 2,307 | ≤ ~4 KB |
   | `icon-maskable-512.png` | 7,050 | ≤ ~12 KB |

7. **Preview: PASS.** The mark reads clearly at 48 px under the circle and squircle masks, and at 60 px under the iOS mask. It has the same shape, colours and proportions as the existing favicon and the 96 and 512 px logo files.

Nothing was missed against the spec, except that the renderer is Chromium/Skia rather than one of the three named renderers (see above).
