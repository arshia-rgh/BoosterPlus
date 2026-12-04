# Art director · round 26 · build 29

26 November 2026. Build 29 is checked on 5301–5304 against `implementation/round-brief-26.md` and the acceptance criteria in `round-25-fixes.md`.

The manifests match the brief:
- 5301 and 5304: `manifest-8868067b` / `root-C75z7t-n`;
- 5302: `manifest-7990e351` / `root-DK6gNX8w`;
- 5303: `manifest-1bdad96a` / `root-DuDLCrvI`.

I signed in again on the fresh fixtures. All runs were read-only: every non-GET request was aborted, except estimates and quotes. No GPU timing was taken; the scene code is unchanged from build 28.

Evidence is in `r26/`: `af1.json`, `af4.json`, `fix26.json`, `more26.json`, the 3× badge crops `af1-*.png`, `af2-*.png`, `af4-*-end.png`, `ladder-768-dpr2.png`, `sheet-390.png` and the full capture sets.

## Part 1: re-checks

| Item | Result | Evidence |
| --- | --- | --- |
| **AF1** (AE2, G-08) | **PASS** | Measured at 768 (icon rail) and on the collapsed rail at 1024 and 1440. "2" shows as "2"; "12" and an injected "99+" show as "9+" (`af1.json`). Every pill is 16 px high, one line, with the text inside it. Nothing is lost to clipping: the widest pill ends at x 55.6, against the nav's clip edge at 56 (768) and 60 (≥ 1024). The nav's `scrollWidth` equals its `clientWidth`: 48/48 at 768 and 56/56 at ≥ 1024. The 6 px corner overlap is kept. Accessible names keep the full count ("Discounts, 12 seller requests waiting"). In the 3× crops (`af1-768-12.png`, `admin-1440-collapsed.png`) the pulse and percent glyphs stay recognisable beside the pill. |
| **AF2** (G-09) | **PASS** | On home and the hub, at 1440 and 390, the package plate shows its Legend → Mythic emblem pair and the account plate the Mythical Glory emblem (`af2-home-1440.png`). The fixture's named pass has no amount, so it keeps "In-game item" with the coins glyph, as the ruling allows. No plate prints its title. The empty slabs are gone. See N-1 for the emblem scale. |
| **AF3** (G-10) | **Ladder PASS. Phone sheet FAIL → AG1 (P2)** | The 768 ladder is one row at 13 px with one baseline. "Master" to "Grandmaster" is 5 px (x 237 → 242), which meets `--space-1`. At 1024 the row is 14 px. No soft hyphen anywhere (F-12 holds). See N-2. The phone sheet fails with a rank selected (AG1, below). *Amended after the coordinator's AG1 report: my first pass captured the sheet only at 390 with nothing selected, and wrongly read "Grandmaster" as centred.* |
| **AF4** (64 px strip) | **(a) PASS, (c) PASS, (b) partial → G-11 (P3)** | (a) On boosting, shop, game accounts, news, `/accounts` and the hub, at four widths, the last band meets the footer rule with a 0 px gap; the strip is gone. (c) `/accounts` (all games) now sits in a full-bleed sunken band. (b) The band's own padding is symmetric (96/96, 64/64, 48/48), but the space you see is not. See G-11. |

All round-24 items and build-27 passes still hold:
- **AE1:** 0 `/artwork/portal/` requests at 390 and 768, cold and with Save-Data. The 480 plate loads at 1024 and 1440. No 1920 banner below 1024.
- **AE3, AE5, AE8:** no duplicate headlines; no line-start "·".
- **AE9:** packages and news are 4 across at 1440 and 3 + 1 at 1024 (the accepted auto-fit).
- **AE10:** shop is 1 column at 390, with no marker overlapping a numeral.
- **AE11:** the rank-up on 5304 at 1024×768 and 1366×768 is in view on load (299–459 px) and writes one flag; with reduced motion it writes none, as intended.
- **AE12:** bands are sunken first; the hub keeps its alternation.
- **AE4 / G-07:** "Review order" is the only primary.
- **AC1–AC5 and AD1:** every amount is champagne (wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6), and every page has 0 jade-text states. "Amount due USD 283.50" is in one column, dTop −2.
- **F-02 to F-08, P-1 to P-6, DP1 and DP2:** unchanged from round 25.
- **Rank configurator (`hero326`):** the keyboard ArrowRight path and the Now/Goal radios hold. A failed portal image falls back with CLS 0.
- **Moments:** the order-state copy on 5304 is unchanged.
- **Brand font:** Playora Sans loaded at 560 / 118%.
- **Layout:** no sideways scroll on any page or width (`cap26`).

## Part 2: closing pass

### AG1 (P2, blocking): "Grandmaster" runs into Epic's cell in the phone rank sheet

- **Repro:** `/games/mobile-legends/boosting/custom`. Open "Choose your current rank" with Epic selected (the default, which shows its 2 px jade checked border). Measured at 320, 360 and 390, at 3× (`r26/ag1-sheet-{320,360,390}.png`, script `ag1.mjs`).

  | Width | Grandmaster cell | Grandmaster text | Epic cell (border) | Text into Epic's border | Space to "Epic" |
  | --- | --- | --- | --- | --- | --- |
  | 390 | 233.2–301.6 | 235.2–317.3 | 305.6 | 11.7 px | 9.4 px |
  | 360 | 215.2–277.6 | 217.2–299.3 | 281.6 | 17.7 px | 0.4 px |
  | 320 | 190.4–251.2 | 192.4–274.5 | 251.2 | 23.3 px | −6 px: it overlaps and reads "GrandmasteEpic" |

- **What you see:** at every phone width, the selection border cuts through "Grandmaster", which reads "Grandmaste|r". At 360 the two names touch, and at 320 "Grandmaster" and "Epic" overlap. The name isn't centred either: it starts at its cell's left edge and spills right only. So the AF3 claim that it "centres, spilling only into empty space" doesn't hold. The neighbouring space is a selectable cell, and when that cell is checked, its border is drawn over the name.
- **Why P2:** it is the primary input of the configurator's first step, on the default selection, at the most common phone widths. The rank name is the control's visible label. F-12 says "Grandmaster" shows whole on one line, and here it is cut.
- **Fix:** give each name a cell at least as wide as the name. On a sheet narrower than about 440 px, use `repeat(auto-fill, minmax(5.5rem, 1fr))` (or a fixed 4 columns). That gives 4 + 4 + 2, or 3 per row at 320, and each cell then holds "Grandmaster" at 13 px with padding. Keep 5 columns where the name fits. No soft hyphen (F-12), and keep the one size and one baseline per row (AF3).
- **Acceptance:** at 320, 360, 390 and 430, with each rank selected in turn (at least Grandmaster and its two neighbours), every name's ink stays inside its own cell, at least 4 px from the cell's border, with nothing crossing a selection border. One line, one size per row, and no sideways scroll.

### G-11 (P3): the visible band padding is still lopsided on news and shop

- **Repro:** `/games/mobile-legends/news` and `/games/mobile-legends/shop`, scrolled to the end, at four widths.
- **Evidence:** `af4-news-1440-end.png`. The space you see, from the band edge to the first and last content:

  | Width | News, above / below | Shop, above / below | Boosting and game accounts |
  | --- | --- | --- | --- |
  | 1440 | 95 / 211 | 119 / 180 | 120 / 120 |
  | 768 | 63 / 128 | 87 / 148 | 88 / 88 |
  | 390 | 47 / 112 | 71 / 132 | 72 / 72 |

  The 211 px under the short news list at 1440 is the same figure G-10's strip note reported in round 25. Only the band's own padding was made symmetric.
- **Cause:**
  - On news, `section.news-index` keeps its own `padding-block-end` of 115.2 px inside the band (and 64 px at 390).
  - On shop, `.shop-grid`'s 32 px bottom margin and `section.game-panel`'s 24 px bottom margin sit above the band's 96 px.
- **Fix:** inside a `.game-band`, the last child section and grid end at 0 (`padding-block-end: 0`, `margin-block-end: 0`), so the band's P-6 padding is the only space at the bottom. Boosting and accounts already do this, at 120/120.
- **Not blocking:** it is cosmetic, with no layout break, and it doesn't touch money or accessibility.

### Notes, not fixes

- **N-1 (AF2 scale):** the featured emblems are about 60 px inside a 421 × 316 plate at 1440, which leaves the plate sparse. Sizing the emblem to about 40% of the plate height would give it the weight of the list's numeral plates. Separately, the package plate's "Legend → Mythic" label echoes the title's rank words. I accept it, because it is the list face, as AF2 asked.
- **N-2 (AF3):** at 768, "Master" and "Grandmaster" are 5 px apart, close to one word space, so the pair can read as "Master Grandmaster". This meets the acceptance. If the owner revisits it, the best option is to show the names at the selected and endpoint stops only at this width.
- **N-3:** fixture artefacts are not failed: the five "Processing · customer withdrawals" tiles and "Mythic ★0" (the G-06 ruling).
- **N-4 (strengths):** the admin rail now reads cleanly at every width. The bands meeting the footer give the service pages a finished, grounded end. The featured row finally looks like the products it sells.

## Coverage

| Area | Widths | How |
| --- | --- | --- |
| Admin rail, AF1 | 768, 1024 and 1440 collapsed, at 3× | measured and cropped, with values injected (`af1.mjs`) |
| Featured plates, AF2 | 1440, 390 | home and hub, measured and captured |
| Ladder and sheet, AF3 | 1024, 768 at 2×, 390 | measured and captured |
| Bands, AF4 | 4 widths × 6 pages | `af4.mjs`, plus the visible above/below measurements and the cause chain |
| Round-24 and build-27 regressions | 4 widths | the r25 scripts re-run into `r26/`: fix, more, rk, probe, pay, mom, ac, font, rail, pkg, cap and hero3 |
| Not covered | — | GPU timing (scene code unchanged), physical devices, Safari, screen readers |

**OBJECT:** AG1 (P2), the phone rank sheet: "Grandmaster" crosses Epic's selection border at 320, 360 and 390, and overlaps "Epic" at 320. This replaces my earlier AGREE. G-11 (now AG2) stays a P3 follow-up and doesn't block.
