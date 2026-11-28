# threejs · review round 28 · AF2 from backend fields (build 31)

27 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 31 on 5301–5304, with the updated fixture. Each app served the brief's manifest and root CSS:
- storefront and moments: `manifest-38a9c5d0` / `root-C75z7t-n`;
- admin: `manifest-277d0ace` / `root-DK6gNX8w` (unchanged);
- booster: `manifest-38784806` / `root-DuDLCrvI` (unchanged).

Every script checks the served manifest on each page (`R17_MANIFESTS=38a9c5d0,277d0ace,38784806`). All runs are layout runs: Chromium 153 with the GPU disabled, on `threejs.localhost`, from 12:15 Tehran. No GPU window was taken; no scene code changed.

Evidence is in `threejs/screenshots/r28/`:
- `p28.mjs`: plates, API fields and featured-grid shifts;
- `p25c.mjs`: the list grids, rerun and compared with build 30;
- `sweep.mjs` storefront and moments, and `class.mjs` storefront at four widths and moments at 1440.

## Part 1 · Re-check (AF2)

Home `/` and the hub `/games/mobile-legends`, at 390, 768, 1024 and 1440 (`p28-EKoPjL/plates.jsonl`, `plates-*.jpeg`).

| # | Check | Verdict | What I measured |
| --- | --- | --- | --- |
| 1 | Season-start | **PASS** | The plate shows two rank emblems with an arrow glyph and "Legend V → Mythic". The images are the rank sprite (`ranks-256-v2.avif`, or `ranks-128-v2.avif` at 1024). |
| 2 | Collector-account | **PASS** | The plate shows one rank emblem (Mythical Glory) and "412 skins". |
| 3 | Weekly-pass | **PASS** | "In-game item" with the ticket glyph, as in builds 29 and 30 (round 26 AF2 evidence). There's no emblem and no image. |
| 4 | P-2 | **PASS** | Every plate is 4:3 (1.333), `rgb(18, 36, 29)` (`--surface-2`), with 0 px border, no shadow and no picture. No champagne text is on any plate; the only champagne is the card's price (USD 283.50 and the others) under the plate. Each title is printed once. The plates in a row share one height and one top: 1024 and 1440 are 3 across; 768 is 2 + 1; 390 is stacked. **No layout shift comes from the featured grid** on any of the 8 loads. |
| 5 | API | **PASS** | `GET /api/v1/catalog/games/mobile-legends/discovery` adds only the three fields. The package promotion gains `rank_route` (from and to each give `rank`, `label`, `units`, `units_display`: Legend V, 0 stars → Mythic, 0 stars). The account promotion gains `account_rank` ("Mythical Glory") and `skin_count` (412). The weekly pass has none of them. Every other key is the same set as before. Values are public catalog labels and option keys (`option_20`, `option_25`), the same keys the public catalog configuration already serves. No seller, cost or private field appears. |

## Part 2 · Regression smoke

- **Lists:**
  - The boosting, shop, accounts, news and `/accounts` grids are identical to build 30 at all four widths (`p25c`).
  - Home and the hub are 1–28 px taller than on build 30: home +27 at 390, 1024 and 1440 (+2 at 768); hub +28 at 390 (+1–2 at 768 and 1440).
  - That brings them back to build 29's heights (home's first section at 390 is 1463 → 1436 → 1463). It fits the known Shop "10+ items" count line returning now that the fixture's figures are fresh. It also explains the "27 px shorter" note in my round 27.
- **Sweep:** storefront and moments, 336 of 336 visits at four widths and three motion modes, with 0 flags. The largest session shift is 0.0031, on the hub at 1440 (known, below).
- **Money and jade:** the class scan is identical to build 30 on money (storefront 6, moments 1), champagne-on-non-money (0), orphan "·" (16) and jade (storefront 8/7/8/3 by width; moments 13).
  - The only difference is "raw" 4 → 7 per width. Those are the plate's "skins" label on `/`, the hub and `/reviews`. My raw-key heuristic flags any lone lower-case word, so it's a detector artefact, not a key leak.
  - Jade-on-state finds 0. The jade hits are the ruled classes only.
- **Admin and booster:** both apps serve the same manifests as build 30.

## Notes, not FAILs

1. **The known "10+ items" shift.** In `p28` the shift sources are `span.service-row-text` (the brief's known item) and `div.header-actions`:
   - hub: 0.0014 at 768, 0.0027 at 1024, 0.0031 at 1440;
   - home: 0.0003 at 768 from the count line.
   It also appears on the hub at 768, not just the widths in the brief. The `div.header-actions` part (0.0006–0.0014 on home) is the same as in the build 29 and build 30 sweeps, so it isn't new.
2. **Not exercised:** account rank without emblem art (no fixture) and structured shop amounts (owner or catalog decision), as the brief says.

## Verdict

**AGREE.** AF2 passes on all five checks at four widths: season-start, collector-account and weekly-pass plates; P-2 holds; and the API adds only the three public fields. The regression smoke found nothing new.
