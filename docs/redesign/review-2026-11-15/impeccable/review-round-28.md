# Round 28 · impeccable · build 31

**Build checked:** read from the served HTML on 27 November 2026, matching the brief:

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-38a9c5d0` | `root-C75z7t-n` |
| 5302 | `manifest-277d0ace` | unchanged |
| 5303 | `manifest-38784806` | `root-DuDLCrvI` |

Signed in again as maya on `impeccable.localhost`.

**Method:**
- Headless Chromium 153, DPR 2. Every non-GET request is aborted. No GPU used.
- Evidence: `impeccable/r28-evidence/`.
  - `af28.mjs`: plates, P-2 rules, layout shift and the public responses. Results in `af28/results.jsonl` and `af28/*.png`.
  - `wallet-shift.mjs` and `cls-src.mjs`: where the layout shift comes from.
  - `smoke28.mjs`: list pages and money.
  - `jade-state.mjs`.
  - Logs are in `logs/`.

## Part 1 · AF2 re-check

Home and the MLBB hub, each at 390, 768, 1024 and 1440 (8 views):

| Check | Verdict | Evidence |
|---|---|---|
| 1. Season-start | **PASS** | The plate shows two rank emblems (Legend's lion crest, then Mythic's violet crest), an arrow between them, and "Legend V → Mythic". This comes from `rank_route`: from `Legend V` ★0, to `Mythic` ★0. |
| 2. Collector-account | **PASS** | The plate shows the Mythical Glory emblem with "412 / skins". The numeral is neutral, not champagne. This comes from `account_rank` "Mythical Glory" and `skin_count` 412. |
| 3. Weekly-pass | **PASS** | It is the name plate, as in build 30: "In-game item", bottom-left. The glyph is now the ticket glyph, which settles my round-26 note about the coins glyph. |
| 4. P-2 | **PASS** | Every plate is 4:3 (ratio 1.333) on `--surface-2`, with no background image, border, outline or shadow, and no photo. The only images are the rank-emblem sprite cells, which are the item's own face. No champagne text on any plate. One plate height per row (268.5, 261, 228 and 316 px by width). Each title is printed once, under its plate. |
| 4. Layout shift | **PASS** | No layout-shift source inside the featured grid in any of the 8 views. |
| 5. Public responses | **PASS** | `GET /api/v1/catalog/games/mobile-legends/discovery?metrics=off` has three promotions. Each one's field list equals build 30's plus only the new fields: the package adds `rank_route`; the account adds `account_rank` and `skin_count`; the pass adds none. Every value is public, and no buyer, seller, cost or supplier field appears.<br>`rank_route` also carries the catalog option keys (`option_20`, `option_25`) and units. These are the public catalog's own keys, and the page shows only the labels. |

**Note (fixture, not product):** the collector-account card's description reads "Four Legend skins, ownership verified", while its plate reads 412 skins. Both strings come from `world.mjs`. Aligning them would make the fixture read sensibly; nothing in the product is wrong.

## Part 2 · Regression smoke

| Area | Result |
|---|---|
| List pages | Home, the hub, boosting, shop, MLBB accounts and `/accounts` at 390 and 1440. Each shows its h1, its cards and its money. No sideways scroll, no broken images, 0 page errors. Screenshots in `smoke28/`. |
| Money | Every visible USD amount on those pages is champagne, apart from the struck "was" prices. The account cards' amounts (105.00, 283.50, 42.00, 157.50) are champagne; "Includes 5% buyer commission" stays neutral. |
| Jade on state elements | 350 views, all three apps, at 1440 and 390: **0** hits (`jade-state.mjs`). |
| Admin and booster | Manifests unchanged: 5302 `manifest-277d0ace`, 5303 `manifest-38784806`. |

**Known shift, as the brief says:** the `.service-row-text` count line shifts the page by 0.0003 on home at 768 (3 of 3 loads, signed in or not) and by 0.00016–0.00029 on the hub at 768, 1024 and 1440.

**Also seen, not from this build (P3, follow-up):** when signed in, the header `.wallet-chip` shifts the page by 0.00064, about 450–500 ms after load, as its amount arrives.
- How often (`wallet-shift.mjs`, 10 cold loads per case): 10 of 10 on the hub and 2–3 of 10 on home, at 768 and 1024.
- Signed out, it doesn't happen. My older `cls-src.mjs` sample didn't catch it on home (0 of 3).
- It isn't from build 31: no wallet chip or header file has changed since 26 November (`wallet/balance.tsx` 25 Nov, `ui/site-chrome.css` 26 Nov), before build 30.
- It's tiny and in the header. Reserving the chip's width, as for the count line, would remove it.

## Verdict

AF2 passes at all four widths on home and the hub. The plates draw from `rank_route`, `account_rank` and `skin_count`, P-2 holds, the featured grid doesn't shift the page, and the responses add only the three public fields. The smoke checks are unchanged from build 30.

AGREE: build 31 is done. The open notes are the known `.service-row-text` shift, the pre-existing `.wallet-chip` shift (P3, follow-up) and the fixture's description/skin-count mismatch.
