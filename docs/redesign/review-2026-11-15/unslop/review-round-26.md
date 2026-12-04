# Unslop · round 26 · build 29

**Build:** I checked the served manifests at the start of the round, and all match the brief:
- Storefront and moments: `manifest-8868067b` / `root-C75z7t-n`.
- Admin: `manifest-7990e351` / `root-DK6gNX8w`.
- Booster: `manifest-1bdad96a` / `root-DuDLCrvI`.

**Setup:**
- Host `unslop.localhost`; screenshots are in `screenshots/r26/`.
- Scripts are in my scratchpad:
  - `af1.mjs`, `af1b.mjs`, `af1c.mjs`: the rail badges;
  - `af2*.mjs`: the featured plates;
  - `af3*.mjs`, `ag1.mjs`: "Grandmaster" on the ladders and in the phone sheet;
  - `af4.mjs`, `ag23.mjs`: the P-6 bands;
  - `done26.mjs`, `rmm.mjs`: the moments;
  - `sweep26.mjs`, `ab26.mjs`, `jade26.mjs`, `kb26.mjs`, `jobs.mjs`: the closing pass.
- **GPU:** I didn't time anything this round, because the scene code is unchanged from build 28, which I timed in round 25.
  - I paused all my runs for B's GPU block and resumed after "window closed".
  - Before the block was announced, `rmm.mjs` ran once (about 20 s, three page loads) with the GPU flags on. It reads animation states only, not timing. I told the coordinator.

## Part 1: re-checks

| ID | Verdict | Evidence |
|---|---|---|
| AF1 rail badge | **PASS** | Owner on `/admin`, DPR 3. I injected each value into the first badge, filling both the full and the short span as the component would. The results are the same at 768, at 1024 collapsed and at 1440 collapsed:<br>• "2" renders as "2", 16×16 px.<br>• "12" and "99+" render as "9+", 19.6×16 px.<br>• Every case is one line, loses 0 px to any clipping ancestor, and its text sits inside the pill.<br>• The nav's `scrollWidth` equals its `clientWidth` (48/48 at 768, 56/56 collapsed).<br>• The pill overlaps the icon by 6 px, and 14 px of the 20 px icon stays clear, so the icon is still recognisable.<br>• Accessible names keep the full count: "Activity, 2 unread" and "Discounts, 12 seller requests waiting" (which shows "9+").<br>• The expanded rail at 1024 and 1440 still shows "12" and "99+" in full, 22 px high.<br>The badge colour is the amber attention token `rgb(242,185,90)`, not champagne. Crops: `af1-*.png`. |
| AF2 featured plates | **PASS, with a P3 note** | Home and hub at 390 and 1440:<br>• "Legend to Mythic" shows its emblem pair with "Legend → Mythic".<br>• "Mythical Glory 60★ account" shows its rank emblem.<br>• Each title still appears once, under the plate.<br>The remaining gap: "Weekly Diamond Pass" has no amount, so it falls back to "In-game item" with the `#coins` glyph, while its own shop tile uses `#ticket` (`af2-home-1440.png`, `af2-shop-weekly-390.png`). This is the coordinator's note in `round-26-fixes.md`; align the glyph if it's trivial. |
| AF3 "Grandmaster" | **FAIL, P2**, AG1 below | The ladders are fine at most widths: one size, one baseline, no soft hyphen, and one line wherever "Grandmaster" appears. Gaps at 768 are 9.8 px on `/` and 5.0 px on the custom page.<br>Two problems remain:<br>• In the phone sheet, "Grandmaster" overflows its cell (AG1).<br>• On the `/games/mobile-legends/boosting` "Custom boost" card's ladder, "Master" and "Grandmaster" are 3.2 px apart at 768, below `--space-1` (4 px). It's 4.4 px at 780 and 8.4 px at 820 (`af3-boosting-768.png`). |
| AG1 phone rank sheet | **FAIL, P2** (confirmed) | Details below. |
| AF4 P-6 bands | **(a) and (c) PASS; (b) P3**, AG2 and AG3 | **(a)** On every service page the last band meets the footer rule, with a gap of \|x\| < 0.5 px at four widths. No sideways scroll.<br>**(b)** Band padding is now symmetric (48/64/96), but the visible space isn't on news and shop, because the last child's own bottom padding and margin add to it (AG2):<br>• news at 1440: 95 px of space above, 211 px below;<br>• shop at 1440: 119 above, 180 below.<br>• Boosting and accounts are 120/120.<br>**(c)** `/accounts` (all games) now has its sunken band. But at 768 and 1440 the band starts 4.8–6.8 px above the bottom of the h1's ink, so the heading runs into it (AG3). At 390 the gap is 30.7 px. |

### Round-24 items and build-27 passes still hold

Nothing regressed:
- **Money and the AC/AD/DP items:** `ab26` is identical to round 24 and round 25. The counts match field for field.
- **Jade:** `jade26` finds 0 hits in 104 loads.
- **Moments, P-1 to P-6, F-02 to F-08:** the moment eligibility and flags, and the sweep fields, are unchanged from round 25.
- **Rank-up:** `rmm.mjs` gives the same animation states as round 25 in all three motion modes: the 320 ms fill with motion on, and a 0.01 s fill under both reduced-motion settings.
- **Timing:** no timing rerun (see Setup).

## AG1 (P2): "Grandmaster" overflows its cell in the phone rank sheet

**Repro:**
- `/` ("Your current rank", Epic checked by default) and `/games/mobile-legends/boosting/custom` (both sheets).
- Open the sheet at 320, 360, 375, 390 and 430 px.

**Evidence** (`ag1.mjs`, `ag1-home-320.png`, `ag1-home-390.png`, `ag1-custom-*.png`):
- The grid keeps 5 columns. Every name is 13 px, with one baseline, and there's no sideways scroll.
- "Grandmaster" starts 2 px inside its cell's left edge and ends past its right edge, by the same amount on both pages:

| Width | Past the cell's right edge | Into Epic's checked border | Gap to "Epic" |
|---|---|---|---|
| 430 | 7.7 px | 3.7 px | |
| 390 | 15.7 px | 11.7 px | 9.4 px |
| 375 | 18.7 px | 14.7 px | |
| 360 | 21.7 px | 17.7 px | 0.4 px |
| 320 | 23.3 px | 23.3 px | −6 px: overlaps, reads "GrandmasteEpic" |

**Correction:** I passed the sheet in my first AF3 pass, but I had measured only the gap between names and not the ink against the cell edge.

**Fix,** as in `round-26-fixes.md`:
- Widen the cells below about 440 px, or step the sheet row down to a real smaller size (12 px; `--fs-micro` is also 13 px).
- Centre the label in its cell.
- Shrink, never truncate; no soft hyphen.
- Also bring the 768 "Custom boost" card gap to at least 4 px.

## Part 2: closing pass

- **Sweep** (`sweep26`): 528 of 528 route × width loads across all four apps.
  - 0 status errors, 0 sideways overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", and 0 loads with CLS above 0.01.
  - The only loads with two primaries are the known account-listing "Continue" × 2 at 768 and 390, unchanged.
  - Text-length changes against round 25 are small: the new featured-plate text, and one-character date and time drifts in the fixtures.
  - One sweep load of `/admin/jobs` at 768 rendered 28 characters. A fresh load gave 747 characters twice, with no errors. It was transient around the GPU-block pause, not a defect.
- **Money probe** (`ab26`): 1,689 amounts over 232 loads, 0 in jade. Flags are identical to rounds 24 and 25.
- **Jade** (`jade26`): 0 hits in 104 loads with every disclosure open.
- **Keyboard** (`kb26`): 54 route × width pairs, identical to round 25 (38 ok, 16 flagged). The 16 flags are the stretched-link tiles, whose ring is drawn around the whole card; I confirmed this visually in round 25.
- **Moments on 5304** (`done26.mjs`):
  - The completed order plays and writes one flag (at 390 after scrolling), and stays still on reload.
  - The in-progress order shows no moment and writes no flag.
  - Both are unchanged.

## Notes (P3, non-blocking)

1. AF2: the "Weekly Diamond Pass" featured plate uses `#coins` while its shop tile uses `#ticket`.
2. AG2: the visible space in the news and shop bands is lopsided (95/211 and 119/180 at 1440). Zero the last child's bottom padding and margin inside `.game-band`.
3. AG3: on `/accounts` at 768 and 1440, the h1 runs 5–7 px into the band. Give the header the game shell's bottom spacing.
4. The fixture strings and the account-listing "Continue" × 2 are unchanged and accepted.

**OBJECT:** AG1 (P2) blocks agreement: "Grandmaster" overflows its cell in the phone rank sheet and crosses Epic's selected border at 320–430 px, overlapping "Epic" at 320. The 768 "Custom boost" card's 3.2 px gap belongs to the same fix.
