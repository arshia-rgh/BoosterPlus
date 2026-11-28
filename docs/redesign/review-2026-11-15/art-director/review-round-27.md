# Art director · round 27 · build 30

27 November 2026. Build 30 is checked on 5301–5304 against `implementation/round-brief-27.md` and the acceptance criteria in `round-26-fixes.md`. The owner's D16 amendment, in `owner-decisions.md`, is binding.

The manifests match the brief:
- 5301 and 5304: `manifest-57d3fc6f` / `root-C75z7t-n`;
- 5302: `manifest-277d0ace` / `root-DK6gNX8w`;
- 5303: `manifest-38784806` / `root-DuDLCrvI`.

I signed in again on the fresh fixtures. All runs were read-only: every non-GET request was aborted, except estimates and quotes. Choosing a rank in the sheet is client state only. No GPU timing was taken; scene code is unchanged.

Evidence is in `r27/`: `ag1.json` and `ag1-*.png` (3×), `ag234.json`, `ag3-accounts-*.png`, the round-26 script outputs re-run here (`fix27.json`, `more27.json`, `af1.json`, `af4.json` and the capture sets), and `ag1-card-ladder-768.png`.

## Part 1: re-checks

| Item | Result | Evidence |
| --- | --- | --- |
| **AG1** (phone rank sheet) | **PASS** (amended; see AH1) | **Fit.** On `/` and `/boosting/custom`, at 320, 360, 375, 390 and 430, with Master, Grandmaster and Epic each selected (30 states, `ag1.json`):<br>• every name's ink stays inside its own cell, at least 4.4 px from the border (4.4 at 320, 4.5 at 360, 7 at 375, 9.5 at 390 and 6.6 at 430);<br>• nothing crosses a selection border, and "Grandmaster" sits centred inside its checked border (`ag1-custom-320-Grandmaster.png`);<br>• the minimum gap between names is 19.5 px;<br>• there's no soft hyphen, each row has one size (13 px) and one first-line baseline, and nothing scrolls sideways;<br>• the 768 card ladder gap is 4.6 px, which meets `--space-1`.<br>**Columns:** auto-fill at a 92 px minimum gives 3 + 3 + 3 + 1 at 320 and 390, 4 + 4 + 2 at 414, 430 and 480, and 5 + 5 from 520. The owner accepts this under the D16 clarification. |
| **AG2** (G-11) | **PASS** | The bottom padding of the last child inside `.game-band` is zeroed. Space above and below the content, from the band edge to the first and last content:<br>• news: 95/96 at 1440, 63/64 at 768, 47/48 at 390 (was 95/211);<br>• game accounts: 96/96;<br>• boosting: 96/96;<br>• `/accounts`: 96/109 (the disclosure trigger's own 12 px padding);<br>• shop: 95/148, 63/116 and 47/100. Its margins are now 0; the 52 px left is padding at the bottom of the last row's tiles, not band spacing. See N-2.<br>Every band meets the footer with a 0 px gap. |
| **AG3** | **PASS** | On `/accounts`, the heading clears the band by 17 px at 1440, 1024 and 768, and by 27 px at 390 (`ag3-accounts-*.png`). It matches the game shell's 17 px. |
| **AG4** | **PASS** | Order `f188c5f3…0007` on 5304, `/progress` and `/help`, at 1440 and 390: CLS is 0 on all 80 cold loads (20 per page per width) and all 20 warm reloads (`ag234.json`). **The trade-off for ineligible orders is accepted:** it is 0 on natural loads, and shifts only when the reads are forced 600 ms late, by the same amount as build 29's eligible path. Holding the space for the likely case (an eligible completed boost) is the right call. If it is ever revisited, fade the held block out in place instead of collapsing it, but that is not needed now. |

These still hold:
- **AF1:** "2" and "9+" lose 0 px to clipping at 768, and on the collapsed rail at 1024 and 1440. The nav's `scrollWidth` equals its `clientWidth`, and the accessible names keep the full count.
- **AF2:** the featured package plate shows its emblem pair and the account plate its emblem, on home and the hub.
- **AF4:** the last band meets the footer with a 0 px gap on 6 pages at 4 widths.
- **AE1:** 0 portal requests at 390 and 768, cold and with Save-Data; the 480 plate loads at 1024 and 1440; no 1920 banner request below 1024.
- **AE3, AE5 and AE8:** 0 duplicate headlines and 0 line-start "·".
- **AE9 and AE10:** 4/3/2/1 auto-fit across the four widths; shop is 1 column at 390 with no marker overlapping a numeral.
- **AE11:** the rank-up on 5304 at 1024×768 and 1366×768 is in view on load (299–459 px) and writes one flag; with reduced motion it writes none.
- **Moments:** on 5304, only `f188c5f3…0007` shows the rank-up.
- **AE4 and G-07:** "Review order" is the only primary at all 4 widths.
- **AC and AD1:** every amount is champagne (all 8 payment amounts, wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6), with 0 jade-text states on all 18 pages; "Amount due USD 283.50" is in one column, dTop −2.
- **Rank configurator (`hero327`):** the keyboard ArrowRight path and the Now/Goal radios hold. A failed portal image falls back with CLS 0.
- **Layout:** no sideways scroll on any of the 64 captured pages.
- **Brand font:** Playora Sans at 560 / 118%.

## Part 2: closing pass

### AH1: withdrawn, owner-accepted

I first failed AH1, the 4 + 4 + 2 layout at 414–480 px, as P2 against the D16 amendment's "3 columns … below about 490 px". The owner then clarified D16 on 27 November ("4 across is fine there", `owner-decisions.md`): the sheet auto-fills columns of at least 92 px, giving 3 across on phones up to about 390 px and 4 across on larger phones. The 4 + 4 + 2 layout is therefore the accepted behaviour, not a failure. Every name stays whole at full size at those widths, at least 6.6 px inside its cell at 430.

### Notes, not fixes

- **N-1 (wrapping in a row):** in the 3-across sheet at 320, "Mythical Honor" wraps to two lines while "Mythical Glory" beside it stays on one, ending 4.4 px from its cell edge. The first lines share a baseline, so it passes AF3, but the row reads uneven. `text-wrap: balance` on `.rank-sheet-name` would give both the same two-line shape. Optional.
- **N-2 (shop band):** the shop band's bottom still reads heavier (95 above, 148 below at 1440) because the last row of tiles keeps its own 52 px of bottom padding. The band spacing itself is correct. This is acceptable.
- **N-3:** fixture artefacts are not failed: the five "Processing · customer withdrawals" tiles and "Mythic ★0" (the G-06 ruling). The AF2 glyph mismatch (coins versus ticket) is accepted as a note, per the brief.
- **N-4 (strengths):** the sheet now reads cleanly at every phone width. "Grandmaster" is whole and centred in its border, and the bands sit evenly on news and accounts. I see nothing left that reads unfinished.

## Coverage

| Area | Widths | How |
| --- | --- | --- |
| AG1 rank sheet | 320, 360, 375, 390, 430 × 2 pages × 3 selections; column count also at 414, 480, 520, 600 | `ag1b.mjs`, `cols.mjs`, 3× crops |
| AG2 and AG3 bands | 4 widths × 5 pages | `ag234.mjs`, plus the cause chain (`chain2.mjs`) |
| AG4 CLS | 1440 and 390 × 2 sections × 20 cold and 5 warm loads | PerformanceObserver layout shift, 5304 |
| Regressions | 4 widths | the round-26 scripts re-run into `r27/` |
| Not covered | — | GPU timing (scene code unchanged), physical devices, Safari, screen readers |

**AGREE:** the redesign is done, apart from the notes above. AH1 was withdrawn after the owner's D16 clarification; N-1 (`text-wrap: balance`) is optional.
