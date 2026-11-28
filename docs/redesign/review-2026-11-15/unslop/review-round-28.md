# Unslop · round 28 · build 31

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront (5301) and moments (5304): `manifest-38a9c5d0` / `root-C75z7t-n`.
- Admin (5302): `manifest-277d0ace` / `root-DK6gNX8w`, unchanged.
- Booster (5303): `manifest-38784806` / `root-DuDLCrvI`, unchanged.

**Setup:** host `unslop.localhost`. Screenshots are in `screenshots/r28/`. Scripts are in my scratchpad: `af2r28.mjs` (plates), `api28.mjs` (public responses), and `sweep28`, `ab28`, `jade28` (smoke). No GPU was used.

## Part 1: AF2 re-check

**PASS** on every item. I checked home and the MLBB hub at 390, 768, 1024 and 1440 (`af2r28.mjs`, `af2-home-*.png`, `af2-hub-*.png`).

| # | Check | Result |
|---|---|---|
| 1 | Season-start | The plate shows the Legend → Mythic emblem pair, both images loaded, with "Legend V → Mythic". Same at every width on both pages. |
| 2 | Collector-account | The plate shows one rank emblem and "412 skins". The emblem is the gold Mythical Glory art, matching the rank sheet's cell, and the title "Mythical Glory 60★ account" names the rank. |
| 3 | Weekly-pass | Same as build 30: the "In-game item" name plate with the ticket glyph, no amount. |
| 4 | P-2 | Every plate is 4:3 (1.333) on `--surface-2` (`#12241d`), with no border, no background image and no picture. There's 0 champagne text on any plate, each row has one plate height, and each title prints once, under its plate. The featured grid causes no layout shift at any width. |
| 5 | Public responses | `/api/v1/catalog/games/mobile-legends/discovery` and the hub's server data carry only the three new optional fields, with public values. `season-start` has `rank_route` (catalog option keys, the labels "Legend V" and "Mythic", "0 stars"). `collector-account` has `account_rank: "Mythical Glory"` and `skin_count: 412`. `weekly-pass` has none of them. No seller, cost, private or staff fields appear. |

## Part 2: regression smoke

- **Storefront sweep** (`sweep28`): 240 of 240 loads across 5301 and 5304 at four widths.
  - 0 status errors, 0 sideways overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", and 0 loads with CLS above 0.01.
  - The only two-primary loads are the known account-listing "Continue" × 2.
  - **Text changes against round 27:**
    - Home, `/games` and the hub are 10–55 characters longer. That's the refreshed figures, including the hub Shop card's "10+ items", plus the plate labels.
    - Two order pages and one support thread differ by 6–7 characters, which are fixture dates.
    - Nothing is missing.
- **Money** (`ab28`, the storefront routes): 458 amounts over 76 loads, all champagne. The flags are identical, line for line, to round 27's storefront flags.
- **Jade** (`jade28`): 0 hits in 104 loads, every disclosure open.
- **Admin and booster:** manifests unchanged from build 30, so not re-swept.

## Notes (non-blocking)

1. **Known Shop-card shift:** "10+ items" appears after load, shifting `.service-row-text` by 0.0002–0.0003. I saw it on the hub at 768, 1024 and 1440 and on home at 768. It's already recorded as a follow-up (reserve the count's line).
2. Shop amounts are still read from the title, and an account rank without emblem art isn't exercised by the fixture; both were accepted in the brief.

**AGREE:** build 31's AF2 change is correct and nothing regressed.
