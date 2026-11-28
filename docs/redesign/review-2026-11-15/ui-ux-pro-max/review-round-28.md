# ui-ux-pro-max · Review round 28 · build 31: AF2 on real backend fields

27 November 2026, Tehran. Build 31 on `uxpro.localhost`.

**Served manifests** (`review-round-28/candidate.mjs`), matching the brief:
- storefront and moments `38a9c5d0`;
- admin `277d0ace`, unchanged;
- booster `38784806`, unchanged.

**Ground rules kept:** read-only, no server touched, no GPU, nothing submitted.

**Evidence:** everything is in `review-round-28/`:
- `focus/af2.mjs`: home and MLBB hub at 1440, 1024, 768 and 390. It reads each plate's face and P-2 geometry, the CLS sources inside the featured section, and every public response carrying promotions.
- `focus/p24.mjs` and `focus/jade25.mjs`: the build-30 regression probe and the jade sweep.
- `focus/pkgcls.mjs`: package-page shift attribution.
- Screenshots in `evidence/af2-{home,hub}-{1440,1024,768,390}.png`.

## Part 1 · AF2

| Check | Verdict | What I saw |
|---|---|---|
| 1 · Season-start | **PASS** | At every width on home and the hub:<br>• two rank emblems (Legend, then Mythic) with the arrow between;<br>• the label "Legend V → Mythic".<br>The label comes from `rank_route` (`from.label` "Legend V", `to.label` "Mythic"), not the title. |
| 2 · Collector-account | **PASS** | The Mythical Glory emblem with "412" and "skins", from `account_rank` "Mythical Glory" and `skin_count` 412. The numeral is body colour `rgb(238, 243, 236)` and tabular. |
| 3 · Weekly-pass | **PASS** | No new fields on the offer. The plate reads "In-game item" with the **ticket** glyph, the same glyph as its shop tile. That closes the round-26/27 coins-versus-ticket note. |
| 4 · P-2 | **PASS** | **Every plate, at every width:**<br>• 4:3 (1.333);<br>• `--surface-2` `rgb(18, 36, 29)`;<br>• 0 px border, no shadow, no outline;<br>• no picture other than the rank emblems;<br>• no champagne text on the plate.<br>**Rows:** one plate height per row: 316 px at 1440, 228 at 1024, 261 at 768, 269 at 390. Each title prints once, under its plate. Prices under the plates are champagne, and the struck "was" prices stay `rgb(134, 160, 148)`.<br>**CLS:** 0 from the featured grid on all eight loads. |
| 5 · Public fields | **PASS** (note N-1) | The discovery response's promotions now carry `rank_route` (package only), `account_rank` and `skin_count` (account only), and nothing else new. The weekly pass carries none of them. No description, terms, region, seller, cost or buyer data appears beyond what the read already returned. That matches `backend-fields.md` and its integration test. |

## Part 2 · Regression smoke

| Area | Result |
|---|---|
| Regression probe vs build 30 (`p28.jsonl` vs `p27.jsonl`, 158 probes) | Only expected differences:<br>• the plate label now reads "Legend V → Mythic";<br>• the hub gains the "412" numeral (body colour, tabular);<br>• the fixture's news date moved from 25 to 26 November;<br>• ±1 px on the hub's first service row;<br>• +26 px on the 390 admin overview from fixture data.<br>Home, the hub, the boosting, shop and accounts lists, the package pages and the order pages otherwise match build 30. |
| Money | Unchanged: standalone amounts are champagne and tabular, struck prices are muted, and amounts in running text are body colour. |
| Jade sweep | 378 route-views, 0 hits. |
| Admin and booster | Same manifests as build 30. |

## Notes (not fixes)

- **N-1 · `rank_route` carries the catalog option keys.** It includes `option_20` and `option_25` next to the labels. They aren't displayed, and the public game catalog response already publishes them (19 and 15 occurrences), so nothing new is exposed. Shared UI keeps showing labels only, never `option_X`.
- **N-2 · the known hub shift is larger than the brief states.** The Shop card's "10+ items" count measures 0.0027–0.0031 at 1440 and 1024 on the hub, with `header-actions` among the sources (0.0003–0.0014 at 768). The brief says 0.0001–0.0005. It's still small and already a recorded follow-up (reserve the count's line).
- **N-3 · signed-in header wallet chip.** On the package page, signed in, the chip's width changes at about 430 ms when the balance arrives. That gives 0.0006 on 3 of 8 cold loads at 1024 and at 768, and 0 on 16 signed-out loads. Build 31 doesn't touch the header, so this isn't a regression. Reserving the chip's width would remove it.

**AGREE:** AF2 passes on real backend fields, the regression smoke is clean, and the three notes don't block.
