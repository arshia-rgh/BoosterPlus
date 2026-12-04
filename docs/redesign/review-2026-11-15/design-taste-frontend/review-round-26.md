# Design Taste · round 26 · build 29

**OBJECT** on one item: AF3 / AG1 (P3, ruled blocking by the coordinator). "Grandmaster" still collides with its neighbours:
- In the phone rank sheet it overflows its cell, and the jade checked border runs through it.
- At 360 it runs into "Epic".
- On the 768 boosting list card it sits 3.2 px from "Master".

AF1, AF2 and AF4 pass. Every round-24 item and build-27 pass still holds. The closing pass found nothing else new.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost`, fixtures 8100/8101 (`/healthz` 200). The served manifests match the brief:
  - storefront and moments `manifest-8868067b` / `root-C75z7t-n`;
  - admin `manifest-7990e351` / `root-DK6gNX8w`;
  - booster `manifest-1bdad96a` / `root-DuDLCrvI`.
- **Sessions:** fresh sign-ins as Maya, owner, admin and Kairo.
- **Browser:** headless Chromium 153 with `--disable-gpu`.
- **No GPU timing this round.** Build 29 doesn't change the scene, hub or banner code, and my round-25 AE11 and P-1 timing stands. I paused for B's GPU block.
- **Fixture safety:** every check aborted non-GET requests.
- **Evidence:**
  - drivers: `measurements/r26-*.mjs`; new this round are [r26-af1.mjs](measurements/r26-af1.mjs), [r26-af.mjs](measurements/r26-af.mjs) and [r26-af3b.mjs](measurements/r26-af3b.mjs);
  - outputs: `r26/`.

## Part 1 · Re-checks

| Item | Verdict | Observation |
| --- | --- | --- |
| AF1 · Rail badge | **PASS** | See below. |
| AF2 · Featured plate faces | **PASS** | On `/` and the MLBB hub at four widths, each featured card now carries its item's face:<br>• boost: the Legend → Mythic emblem pair with its label;<br>• account: the Mythical Glory emblem;<br>• shop item: the coin glyph with "In-game item".<br>No plate repeats its card title (AE8 holds, 24 of 24). Prices are champagne. Note: the shop face falls back to the kind word with the glyph because the item's own list face is its name, which AE8 forbids repeating. At 1440 that card still reads as the emptiest of the three. This is a taste note, not a FAIL. |
| AF3 · "Grandmaster" rows | **FAIL (P3, blocking as AG1)** | Wherever the row has room, it shares one size and baseline (spread 0 px), and the gaps are 9.8 px on the home ladder at 768, 5 px on the custom page at 768, and 22–77 px at 1024 and 1440. It fails in two places; details below. |
| AF4 · P-6 band edges | **PASS** | On the MLBB boosting, shop, accounts and news pages and on `/accounts`, at four widths, every sunken band has symmetric padding (48/48, 64/64, 96/96).<br>• Shop, accounts, news and `/accounts`: the last band meets `.site-footer` with a gap of 0 px.<br>• Boosting: the canvas FAQ band follows the sunken band and also meets the footer at 0 px.<br>• `/accounts` now has its `market-band`.<br>• The short news list leaves 95–96 px under its last item at 1440, which equals the padding. The empty 211 px is gone. |

### AF1 · rail badge (owner, 5302 `/admin`, DPR 3)

| Rail | Pills shown | Pill box | Lost to clipping | Rail `scrollWidth` / `clientWidth` |
| --- | --- | --- | --- | --- |
| 768 (icon rail) | "2", "9+" | 16 × 16, 19.6 × 16, x 36–56 | 0 px | 48 / 48 |
| 1024 collapsed | "2", "9+" | the same | 0 px | 56 / 56 |
| 1440 collapsed | "2", "9+" | the same | 0 px | 56 / 56 |
| 1024 and 1440 expanded | "2"; an injected "99+" shows whole (33.4 × 22, x 183–216) | – | 0 px | 224 / 224 |

- Each pill sits on one line, and its `scrollWidth` equals its `clientWidth`.
- The accessible names keep the full count: "Discounts, 12 seller requests waiting" and "Activity, 2 unread".
- An injected 3-digit count shows "9+" on the icon rail.
- The pill covers 72 of the icon's 400 px²: the corner overlap is kept, and the percent and pulse icons stay recognisable (`r26/af1-rail-768-default.png`, `r26/af1-synth-*.png`).

### AF3 / AG1 · "Grandmaster" collides (P3, blocking)

**1. Phone rank sheet**
- **Repro:** `/` or `/games/mobile-legends/boosting/custom` at 390 × 800 and 360 × 800 (Pixel 7 UA). Tap the ladder row to open the sheet; Epic is the checked default.
- **What happens:**
  - At 390, the "Grandmaster" text spans x 235.2–317.3 inside `label.rank-sheet-cell` at 233.2–301.6. It overflows by 15.7 px, to the right only, because it isn't centred. Epic's 2 px jade checked border runs through its final "r".
  - At 360 it overflows by 21.7 px, and the gap to "Epic" is 0.4 px, so it reads "GrandmasterEpic" with the border across it.
- **Evidence:** `r26/af3b-390-_.png`, `r26/af3b-360-_.png`.
- **Cause:** the sheet names stay at `--fs-small` (13 px), and AF3's container query only resizes `.rank-ladder-name`. A 13 px "Grandmaster" is about 82 px wide, but the cell is 68 px at 390 and 62 px at 360.

**2. Boosting list-card ladder**
- **Repro:** `/games/mobile-legends/boosting` at 768.
- **What happens:** "Master" and "Grandmaster" are 3.2 px apart, under `--space-1` (4 px), so they read as one phrase.
- **Evidence:** `r26/af3b-768-_games_mobile-legends_boosting.png`.
- **Cause:** the row already drops to `--fs-micro`, but micro is 13 px, only 1 px below small (`ui/tokens.css`), so the drop doesn't buy the room the AF3 comment assumes.

**Fix:**
- In the sheet, centre a long name across its cell and keep it within the cell. Set a smaller size for the whole sheet row wherever a cell is under about 88 px, or use a 4-column sheet below about 400 px.
- On the ladder, step the whole row down to a size that actually gains room (about 12 px) wherever a stop is under about 88 px. Shrink rather than hyphenate or truncate (R-049, F-12).

**Acceptance:** at 360, 390 and 768, every rank name stays inside its cell, no checked or selected border crosses a glyph, and every gap between names is at least 4 px. F-12 still holds.

The 768 home ladder (9.8 px) and the custom page (5 px) pass.

## Round-24 items and build-27 passes: still hold

| Item | Verdict | Observation |
| --- | --- | --- |
| AE1 | **PASS** | No portal request at 390 or 768, cold or with Save-Data (8 of 8). |
| AE2 | **PASS** | Superseded by AF1. |
| AE3 | **PASS** | 8 of 8, and the shop inset matches 4 of 4. |
| AE4 | **PASS** | 8 of 8. My static F-04 check still counts the hidden bar's "Continue" (a driver artefact). |
| AE5 | **PASS** | 18 of 18. Dots pass: 109 routes, 0 line-start "·" (21 have trailing dots, which are allowed). |
| AE6, AE7 | **PASS** | The sweep's 49 jade-chrome hits are all `rank-ladder-fill` and `order-step-fill` (D17). 0 state elements. |
| AE8 | **PASS** | 24 of 24. |
| AE9 | **PASS** | 21 of 24. The other three are the accepted auto-fit wraps: [2,1] at 768 on `/` and the hub, and [3,1] at 1024 on boosting. |
| AE10, AE12, AE13 | **PASS** | AE10: one column at 390, 0 overlap. AE12: 16 of 16. AE13: no 1920 banner below 1024. |
| AE11 | **PASS** | Round-25 GPU timing stands; the scene code is unchanged. |
| F-12 | **PASS** | 12 of 12: no soft hyphens, and "Grandmaster" stays on one line. AF3 is about spacing, not breaking. |
| AC1–AC5 | **PASS** | AB1 at four widths: 0 bad, 0 non-champagne, 0 raw. AB2: four "Seller received" rows, 0 bad. AB3 holds. AC2/AC3 on six records at four widths: 0 bad. AC4 12 of 12, AC5 4 of 4. |
| AD1, DP1, DP2 | **PASS** | AD1 4 of 4, DP1 4 of 4. My DP2 driver flags the D17 fills, as before. |
| F-02 to F-08 | **PASS** | F-02 and F-03 4 of 4, F-05 12 of 12, F-08 3 of 3. F-04 holds through AE4. |
| P-1 to P-6 | **PASS** | P-3 gate 16 of 16 (no rank-up on non-completed orders); P-4 blocked 2 of 2; P-5 hub 4 of 4; P-6 ledger 16 of 16; P-2 28 of 32. The remaining P-1/P-4/P-5/P-6/P-2 flags are the same driver artefacts I listed in round 25. |

## Part 2 · Closing whole-product pass

- **Sweep:** 128 routes at 390 and 1440. Overflow 0, line-start dots 0, jade on state 0.
  - Totals are identical to round 25, except one extra "Mythic account · draft" hit: `/sell` was counted twice at 1440.
  - The rest are the known non-findings: "Made up of …" running text; struck prices; fixture "draft"; the authored "Merchant configuration: pending"; split money pieces on `/booster/orders`; and the "12500 USD"-class fixture strings.
- **Cold loads:** 400 loads; maximum CLS 0.0088, 0 overflow, 0 console errors.
- **Public lanes:**
  - Sweep, flows and states exit 0 at four widths, with the same sample counts as round 25.
  - Regressions exit 0 at 390, 768 and 1440 (1440 now completes).
  - At 1024 the run stopped at `rank-error-edits`, my driver's known X14 artefact. The direct probe shows focus on the rank message 9–24 ms after Continue at every width.
- **Y1, purchase reviews:** custom, package, shop and account reviews pass at four widths (29 samples per width), as do both reduced-motion variants (57 per width). 0 failures.
- **Y2, supplier page:** owner and admin at 390 / 767 / 768 / 1024 / 1440, 0 layout shift on all five steps.
- **Customer:** W1 and the workspace 0 at four widths. W3 has the same chat-selector mismatches as every round, from my driver. Identity passes.
- **Staff:**
  - Admin 30, booster 76, race 16 and returns 108 records: the same shape and exceptions as round 25.
  - Admin sweep: 104 rows, booster sweep: 21 rows, 0 failed and 0 harness errors at four widths.
- **Taste:** build 29 changes nothing outside AF1–AF4.
  - The "9+" pill is a clean resolution: it fits the icon corner and keeps the full count for screen readers.
  - The featured plates now read as products rather than labels.
  - The band edges close cleanly into the footer.
  - "Grandmaster" in the phone sheet is the one place where the type still looks unfinished.

**OBJECT:** AF3 / AG1 (P3, blocking).
- In the phone rank sheet at 390 and 360, "Grandmaster" overflows its cell by 15.7 and 21.7 px, the jade checked border crosses it, and at 360 it runs into "Epic" (0.4 px).
- On the 768 boosting list-card ladder it sits 3.2 px from "Master".
