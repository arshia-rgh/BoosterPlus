# Unslop · round 27 · build 30

**Build:** I checked the served manifests at the start of the round, and all match the brief:
- Storefront and moments: `manifest-57d3fc6f` / `root-C75z7t-n`.
- Admin: `manifest-277d0ace` / `root-DK6gNX8w`.
- Booster: `manifest-38784806` / `root-DuDLCrvI`.

**Setup:**
- Host `unslop.localhost`, with fresh sign-ins. Screenshots are in `screenshots/r27/`.
- Scripts are in my scratchpad:
  - `ag1r27.mjs`: the phone sheet;
  - `af3r27.mjs`: the ladders and the 768 card;
  - `ag23.mjs`, `ag2b.mjs`, `ag2c.mjs`: the bands;
  - `ag4.mjs`, `ag4w.mjs`: order record CLS;
  - `af1.mjs`, `af2.mjs`, `af2c.mjs`: the round-26 passes;
  - `sweep27`, `ab27`, `jade27`, `kb27`, `done27`: the closing pass.
- **GPU:** no timing. The scene code is unchanged since round 25's timing, and build 30 touches only the order page.
  - I paused my AG4 run for B's GPU block and resumed after "window closed".
  - The run in flight at the pause hit a navigation timeout. I discarded all its loads and reran AG4 from scratch. Its 10 completed loads all had CLS 0.

## Part 1: re-checks

| ID | Verdict | Evidence |
|---|---|---|
| AG1 phone rank sheet | **PASS** | I checked `/` and `/games/mobile-legends/boosting/custom`, both sheets, at 320, 360, 375, 390, 430 and 520, in the default state and with Master, Grandmaster and Epic each selected. That's 60 sheet states (`ag1r27.mjs`).<br>On the "Your goal rank" sheet, Master and Grandmaster are disabled below the current Epic, as designed, so I checked those two as selected on the current sheet.<br>**Columns:** 3 across from 320 to 390 (cells 101–117 px, 4 rows), 4 across at 430 (97 px; the owner's D16 clarification), and 5 × 2 at 520 (94 px). Two-word names wrap between their words, as the cell's two-line minimum intends.<br>**"Grandmaster":** ink sits 11.0 px inside its cell at 320 and 18.7 px at 390. It's 8.6 px at 430 and 7.6 px at 520.<br>**Every state:**<br>• the worst inset is 6.4 px ("Mythical Glory" at 320), so every name is at least 4 px from its cell border;<br>• no name crosses a selected border;<br>• the smallest gap between names is 19.5 px;<br>• each row has one 13 px size and one baseline;<br>• there's no soft hyphen and no sideways scroll.<br>`ag1-home-s0-gm-320.png` shows Grandmaster selected at 320: whole, centred and clear of Epic.<br>**768 "Custom boost" card:** "Master" and "Grandmaster" are now 4.6 px apart (was 3.2). The custom page has 6.4 px and `/` has 11.2 px. Each page uses one size on its ladder. |
| AG2 band spacing | **PASS** | The band boxes are now symmetric on every service page: the content starts and the last child ends exactly at the band padding (48 / 64 / 96).<br>**News:** 95 / 96 at 1440, 47 / 48 at 390 (was 95 / 211).<br>**Shop:** the grid's last row ends at the band's bottom padding (96 at 1440, 48 at 390). Measured from text to text it's 90 / 109 at 1440, and the 19 px difference is the "View details" link's own line box (`ag2-shop-1440.png`).<br>**Boosting and accounts:** 96 / 96. |
| AG3 `/accounts` heading | **PASS** | The h1's ink clears the band by 17.2 px at 1024 and 1440 and by 19.2 px at 768, matching the game shell's 16.7–17.1 px. At 390 it's 54.7 px. |
| AG4 order record CLS | **PASS** for the acceptance. **Trade-off accepted, with a P3 note.** | **Eligible `f188c5f3`** (`/progress` and `/help`, 1440 and 390):<br>• 5304: 0 of 40 cold loads shifted;<br>• 5301: 0 of 20 cold loads shifted;<br>• warm reloads: 0 of 96 shifted.<br>**Ineligible `60860a64`**, a completed boost with a case:<br>• 0 of 60 cold loads shifted.<br>• Warm reloads: 2 of 96 shifted naturally, without forced delays. One was 0.0263 (5301 `/help` 1440, 99 ms); the other was 0.0265 (5304 `/progress` 1440). Both are the held block being removed. They show at 1440 only: none at 390.<br>• **Reads forced 600 ms late:** eligible 0 in all 8 loads; ineligible 0.0265 at 1440 and 0.087 at 390. The shifted nodes are `.order-status-ladder`, `.latest-update` and `.order-steps`, and the final card has no rank-up block, which matches B's numbers.<br>**Ruling:** I agree with the coordinator's trade-off. The positive, common path is now stable. The remaining shift is rare (2 of 96 warm reloads), small (0.026, under the 0.05 named), and only on a completed boost that has a refund or a case. |
| AF1 rail badge | **Still PASS** | Same numbers as round 26: "2" 16×16, "9+" 19.6×16, one line, 0 px clipped. The nav measures 48/48 and 56/56, the badge overlaps the icon by 6 px, and screen readers still get the full count ("Discounts, 12 seller requests waiting"). |
| AF2 featured plates | **Still PASS, and the round-26 note is fixed** | The "Weekly Diamond Pass" plate now uses `#ticket`, matching its shop tile (`af2c.mjs`: list and featured both `#ticket`). The rank pair and the account emblem are unchanged at 390 and 1440. |
| AF4 bands (a) and (c) | **Still PASS** | No sideways scroll anywhere in the sweep, and every service page's last band meets the footer. |
| Round-24 items and build-27 passes | **Still hold** | See Part 2: the money, jade, keyboard and moments results are identical to round 26. |

## Part 2: closing pass

- **Sweep** (`sweep27`): 528 of 528 route × width loads across all four apps.
  - 0 status errors, 0 sideways overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", and 0 loads with CLS above 0.01. The worst load was 0.0075 (a support thread at 1440); round 26 had 26 loads above 0, peaking at 0.0088.
  - The only loads with two primaries are the known account-listing "Continue" × 2 at 768 and 390, unchanged.
  - **Text-length changes against round 26:**
    - The home, hub, `/games` and two order pages are 6–43 characters shorter. This comes from the fresh fixture state; the hub and `/games` content is complete when read directly.
    - Round 26's transient 28-character `/admin/jobs` load now renders 747 characters.
- **Money probe** (`ab27`): 1,689 amounts over 232 loads, the same as round 26. 0 are in jade, and the flags are identical line for line.
- **Jade** (`jade27`): 0 hits in 104 loads with every disclosure open.
- **Keyboard** (`kb27`): 54 route × width pairs, identical to round 26 (38 ok, 16 flagged). The flags are the stretched-link tiles, with their ring around the whole card, as accepted earlier.
- **Moments on 5304** (`done27`):
  - The completed order plays and writes one flag: at load at 1440, and after scrolling at 390. It stays still on reload.
  - The in-progress order shows no moment and writes no flag.
  - Both are unchanged.
- **Motion:** build 30 adds only the held state to `moment-slot.tsx`. The rank-up states are the same as round 25 in all three motion modes.

## Notes (P3, non-blocking)

1. **AG4:** the ineligible completed boost (refund or case found) can still shift by about 0.026 at 1440 when the reads land after first paint. I saw this naturally on 2 of 96 warm reloads, and it's 0.087 at 390 with the reads forced late.
   - A cheaper fix is to decide from the activity events, which already list refunds and cases, before rendering the held block.
   - Leave it as is unless that's trivial.
2. The account-listing "Continue" × 2 and the fixture strings are unchanged and accepted.

**AGREE:** the redesign is done, apart from the AG4 note above.
