# design-pro · review round 28 · build 31

27 November 2026. A focused, read-only review of build 31 on 5301–5304, host `designpro.localhost`. No GPU and no timing.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 | `manifest-38a9c5d0` | `root-C75z7t-n.css` |
| 5302 | `manifest-277d0ace` (unchanged) | `root-DK6gNX8w.css` |
| 5303 | `manifest-38784806` (unchanged) | `root-DuDLCrvI.css` |
| 5304 | `manifest-38a9c5d0` | `root-C75z7t-n.css` |

All four match `round-brief-28.md`.

**Probes:**
- `p28a.mjs`: featured plates on home and the hub at 390, 768, 1024 and 1440, with CLS observers (`r28/af2.log`, `r28/featured-*.png`).
- `p28b.mjs`: numeral type, featured against list plates.
- `p28c.mjs`: section and service-row heights.
- `capture28.mjs` + `scan28.mjs`: the storefront at four widths and the customer app at 390 and 1440, 112 captures diffed against build 30's `r27/cap.jsonl`.
- `p28m.mjs`: jade sweep.
- The public discovery read was fetched with curl.

**Nothing changed.** Nothing was submitted.

## Part 1 · AF2 on real fields

| Check | Result | Evidence |
|---|---|---|
| 1. Season-start | **PASS.** The Legend and Mythic emblems with `arrow-right` and "Legend V → Mythic" (112% wide, `--text`), on home and the hub at all four widths. Both emblem images loaded. It's drawn from `rank_route` (`featured-plate.tsx`), with no title parsing. | `r28/af2.log`, `r28/featured-home-1440.png` |
| 2. Collector-account | **PASS.** The Mythical Glory emblem with "412" over "skins". The numeral is Playora Sans 56 px, 560, 118%, tabular, `--text`: identical to the same listing's plate on the accounts list. | `p28b.mjs` |
| 3. Weekly-pass | **PASS, unchanged from build 30.** "In-game item" with the kind glyph top right. No amount in the title, so no numeral, as in build 30. | `r28/featured-home-1440.png` |
| 4. P-2 holds | **PASS.** Every plate is 4:3 (1.333) on `--surface-2` (`rgb(18 36 29)`), with no box-shadow or outline, no picture other than the emblems, and 0 champagne leaf nodes. Each row has one plate height (269 / 261 / 228 / 316 px at 390 / 768 / 1024 / 1440). Each title appears once in its card. **CLS from the featured grid: 0** at every width on both pages. | `r28/af2.log` |
| 5. Nothing private | **PASS.** Fetched `GET /api/v1/catalog/games/mobile-legends/discovery`: only `rank_route` (season-start), and `account_rank` and `skin_count` (collector) are new; weekly-pass has none. `rank_route` carries `{rank, label, units, units_display}`. Its `rank` values (`option_20`, `option_25`) are the public catalog option keys already in the same read and the catalog release, as `backend-fields.md` states. | curl |

**Note, not a finding.** The account plate's no-art path (`<PlateName name={rank}/>`) matches DESIGN.md §6.7. A package route with an unknown rank label would render `RankEmblem` with no source, and that component's own empty-box fallback applies. The fixture exercises neither path, as the brief says.

## Part 2 · Regression smoke

| Check | Result |
|---|---|
| Storefront and customer render | **PASS.** 112 captures: 108 × 200 and 4 × 404 (the intended 404 page, the only console errors). 0 overflow, 0 jade text, 0 money outside the champagne style, 0 shadows, 0 uppercase. The only gradient match is the known `standalone-link` class name. |
| Against build 30 | Every capture has the same status and money count. Height differs on only four: home at 390, 1024 and 1440 (+26 to +27 px) and the hub at 390 (+28). In each case the cause is the Shop service row's new "10+ items" line (`p28c`: the Shop row is 86 px against 60 for the other rows at 1440), not the plates. This is the brief's known item: 8100's figures had been stale on build 30. |
| Money | **PASS, unchanged.** USD 59.40, struck USD 66.00, USD 283.50, and USD 1.99, struck USD 2.29, all champagne and tabular. |
| Jade sweep | **PASS.** `p28m`, 31 routes at 1440 and 390: 0 hits. |
| Admin and booster | **PASS.** The manifests are unchanged (`277d0ace`, `38784806`). |

**Known, as the brief says:** the "10+ items" count line appears after load, with a whole-page shift of 0.0002–0.0003 from `.service-row-text`:
- the hub at 768, 1024 and 1440;
- home at 768.

It doesn't block. Reserving the count's line in the row would remove both the shift and the height jump.

**AGREE:** AF2 on real backend fields passes at every width on home and the hub, P-2 and CLS hold, nothing private is exposed, and there are no regressions. The only change from build 30 is the already-known "10+ items" line.
