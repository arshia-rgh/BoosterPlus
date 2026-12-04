# Art director · round 28 · build 31

27 November 2026. A focused re-check of AF2 (my G-09 from round 25), plus a regression smoke, against `implementation/round-brief-28.md`.

The manifests match the brief:
- 5301 and 5304: `manifest-38a9c5d0` / `root-C75z7t-n`;
- 5302: `manifest-277d0ace` (unchanged);
- 5303: `manifest-38784806` (unchanged).

All runs were read-only (GET and HEAD only) and no GPU was used. Evidence is in `r28/`: `af2.json` (plates, CLS and the captured discovery response), `featured-{home,hub}-{1440,1024,768,390}.png` (2×), `fix28.json` and the list captures.

## Part 1: AF2

| Check | Result | Evidence |
| --- | --- | --- |
| 1. Season-start | **PASS** | On home and the hub at all four widths, the plate shows the Legend and Mythic emblems with the arrow, and the label "Legend V → Mythic" from `rank_route` (`featured-hub-1440.png`). |
| 2. Collector-account | **PASS** | The Mythical Glory emblem with "412" over "skins" in the tile numeral style, from `account_rank` and `skin_count`. The numeral is `--text`, not champagne. |
| 3. Weekly-pass | **PASS** | The name plate "In-game item", now with the ticket glyph that its shop tile uses. That also closes the round-26 coins-versus-ticket note. |
| 4. P-2 | **PASS** | Every plate is 4:3 (1.333), `rgb(18, 36, 29)` (`--surface-2`), with 0 px border, no shadow and no picture: only the emblem sprites, none on the shop plate. There is no champagne text on any plate, and one plate height per row at all widths. Each title is printed once, under the plate. The featured grid causes no layout shift (home 0.0000 at 1440, 1024 and 390). |
| 5. Public responses | **PASS** | `/api/v1/catalog/games/mobile-legends/discovery` adds only:<br>• `rank_route` on the package: from and to, each with `rank`, `label`, `units` and `units_display`;<br>• `account_rank` and `skin_count` on the account;<br>• nothing on the shop pass.<br>Every value is already public (the published package preset and the listing's published rank and total). `rank` is the catalog's public option key, as the configurator already uses. No seller, cost, supplier or private field appears. |

## Part 2: regression smoke

- **Lists:** home, the hub and the boosting, shop, accounts, news and all-games accounts lists render as on build 30, at four widths. Grids are 4/3/2/1 across 1440/1024/768/390 (shop 1 column at 390), with 0 duplicate headlines, 0 marker overlaps, 0 line-start "·" and no sideways scroll. The P-4 portal still makes 0 requests at 390 and 768, and loads `mlbb-plate-480.avif` at 1024 and 1440.
- **Money:** every featured price is champagne. The account sweep is unchanged: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6. On payment, every amount is champagne and "Amount due USD 283.50" is unchanged.
- **Jade on state:** 0 hits on all 18 sweep pages.
- **Admin and booster:** the same manifests as build 30.

## Known, noted, not failed

- **The hub's Shop "10+ items" count** arrives after load. I measured a shift of 0.0002–0.0003 from `.service-row-text` (hub at 1440, 1024 and 768; home at 768), as the brief describes. Reserving the count's line is a follow-up.
- **At 390,** `featured-home-390.png` shows the sticky header and the "Skip to content" link over the first card. That is a side effect of taking a screenshot of a tall section, not a page defect; the measured plates are correct.

## Notes

- **N-1:** the account plate now reads as the strongest of the three. The emblem plus "412 skins" is exactly the item-face language P-2 asked for. The package plate's "Legend V → Mythic" still echoes its title's rank words; that was accepted in round 26 as the list face.

**AGREE:** AF2 passes on build 31 and nothing has regressed. The only remaining items are the notes above.
