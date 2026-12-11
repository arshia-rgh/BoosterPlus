# VALORANT rank badges (card #463)

Riot's official rank badges, one per tier, used by `frontend/app/catalog/rank-sets/valorant.ts`.

## Source

- **File:** Riot's rank chart on Riot Support, <https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/23b2db2e406fc78807038737efc03e710f431c1b-3500x2748.png>. PNG, 3500 × 2748, 971,985 bytes, sha256 `e9a95d904ebfadc8b9ccbe5dcba44fb4a83b190d57eeac0c8aeb53a35e76e30c`. Downloaded 11 December 2026. The chart itself is not committed.
- **Decisions (owner):** rank images O6, 8 December 2026: "you can use the each game rank image and use it it is ok, exactly like we did for mlbb". On 11 December 2026 (card #463): "Approve all three as recommended". That covers this source (Riot's chart), one badge per tier (each tier's division-3 badge, plus Radiant), and downloading this one file only.

## Cut

Each badge is a 300 × 300 crop of the chart, centred on the division-3 row (y 1636) at x 626, 906, 1210, 1514, 1850, 2180, 2500 and 2826, plus Radiant at (3114, 1922). The chart's slate panel and the grey plate behind each badge were then removed (scratch script, headless Chromium):

1. Background is the slate (a gradient, fitted per crop from its corners) and the plate shades (the frequent dim greys with a blue tint), when the crop's border reaches it through background colours. Neutral badge greys are kept, such as Iron's body.
2. Plate showing through inside an outline is removed too: enclosed patches of an exact plate shade, 40 px or larger.
3. The plate's anti-aliased rim is removed in two passes. The pips' shadow on the plate (the plate's tint: green and blue above red by 2 or more, dim, chroma 21 or less) goes in up to 14 passes, within 10 px of a pip face (a light neutral grey). Iron's body has the same tint, so Iron uses a stricter tint (green +4, blue +8 above red).
4. Edge pixels within 2 px of the background are un-mixed against the nearest background colour to rebuild alpha, so there is no slate fringe. A thin line with no solid pixel within 3 px (Ascendant's outer outline) is un-mixed against its own strongest nearby pixel, so it stays unbroken. Alpha under 12 % is cleared.
5. Only pieces within 122 px of the centre and 6 px or larger are kept. The row labels and the word RADIANT go, and so do faint (mean alpha under 50 %) or small dim grey (under 40 px) detached slivers of the plate's edge. Immortal's white sparkle dots stay.

**Known limit:** a faint shadow beside each of Iron's two pips stays, because its grey has the same tint as Iron's body. It is about 1 CSS pixel at display sizes. Impeccable round 6 found the same plate shadow on six more tiers and a broken Ascendant outline; steps 3 to 5 above fixed both (11 December 2026).

## Files

- `iron.png` … `radiant.png` (nine cut masters, 300 × 300 RGBA, straight alpha).
- `frontend/public/artwork/valorant-ranks/ranks-128-v1.*` and `ranks-256-v1.*`: one row of nine cells, Iron to Radiant. All nine share one scale, keeping Riot's relative sizes: the largest badge (Immortal, 236 px) fills 220 of a 256 cell. Each badge's box is centred in its cell. The 256 cells are therefore a 0.932× resample of the chart, and the 128 cells 0.466×. Nothing is upscaled. Resampled in Chromium canvas (high quality).
  - AVIF: libavif `avifenc -y 444 -d 8 -s 2`, `-q 85 --qalpha 90` (128) and `-q 80 --qalpha 90` (256).
  - WebP: Chromium canvas, quality 0.85 (128) and 0.80 (256).

| File | Bytes | Ceiling | SHA-256 |
|---|---|---|---|
| ranks-128-v1.avif | 33,793 | 45,000 | `1ce0e161ef98cef1fadb62407c075b1a8e8df2cc5e9b4f79dc9540bed882a7a3` |
| ranks-128-v1.webp | 32,654 | 45,000 | `81a798affd9fc9dce899a92cbdfde933bab96de43426c4199a9edd69df754478` |
| ranks-256-v1.avif | 67,212 | 90,000 | `72ec699e741d5cd60c92d907511b2ee652f1e2806b672fedbc9eab71721776b0` |
| ranks-256-v1.webp | 64,398 | 90,000 | `f470a6541bd41bbfa986553ec56aa3500a4e96d122e1518870101308fe763fdf` |

Rank art is 2D only. Coins and scenes stay Mobile Legends only (O6), and badges are never mirrored.
