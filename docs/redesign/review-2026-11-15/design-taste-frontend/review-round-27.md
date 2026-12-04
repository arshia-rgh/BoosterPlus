# Design Taste · round 27 · build 30

**AGREE.** AG1 to AG4 pass. AF1, AF2 and AF4, every round-24 item and the build-27 passes still hold. The closing pass found nothing new.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost`, fixtures 8100/8101 (`/healthz` 200). The served manifests match the brief:
  - storefront and moments `manifest-57d3fc6f` / `root-C75z7t-n`;
  - admin `manifest-277d0ace` / `root-DK6gNX8w`;
  - booster `manifest-38784806` / `root-DuDLCrvI`.
- **Sessions:** fresh sign-ins as Maya, owner, admin and Kairo.
- **Browser:** headless Chromium 153 with `--disable-gpu`.
- **No GPU timing this round.** Build 30 touches the moment slot only to add the held state, and the coin stays gated on the decided moment. My round-25 AE11 and P-1 timing stands.
- **GPU window:** I paused for B's block, then resumed. AG4's first part is in `r27/ag4-part1.jsonl` and the rest in `r27/ag4-part2.jsonl`.
- **Fixture safety:** every check aborted non-GET requests.
- **Evidence:**
  - drivers: `measurements/r27-*.mjs`; new this round are [r27-ag1.mjs](measurements/r27-ag1.mjs), [r27-ag1-probe.mjs](measurements/r27-ag1-probe.mjs), [r27-ag23.mjs](measurements/r27-ag23.mjs) and [r27-ag4.mjs](measurements/r27-ag4.mjs);
  - outputs: `r27/`.

## Part 1 · Re-checks

| Item | Verdict | Observation |
| --- | --- | --- |
| AG1 · phone rank sheet and 768 ladder | **PASS** | See below. |
| AG2 · band spacing | **PASS** | MLBB boosting, shop, accounts and news, and `/accounts`, at 390, 768, 1024 and 1440: the space above the first content equals the space below the last, within 1 px (48/48, 64/64, 96/96; shop and news 95/96, `/accounts` 96/97). The news 95/211 and shop 119/180 gaps are gone. |
| AG3 · `/accounts` heading | **PASS** | The h1's ink clears `.market-band` by 19.2 px at 768 and 17.2 px at 1024 and 1440, matching the game pages. At 390 the sell link wraps under the heading and the band starts 24 px below it. |
| AG4 · order record layout shift | **PASS** | See below. |
| AF1 | **PASS** | "2" and "9+" show whole on the icon rail at 768 and on the collapsed rail at 1024 and 1440, with 0 px lost to clipping. The rail's `scrollWidth` equals its `clientWidth`. An injected "99+" shows whole on the expanded rail. The accessible names keep the full count. |
| AF2 | **PASS** | Each featured card still shows its item's face (24 of 24). The AF2 note is resolved: the shop plate now shows the ticket glyph that its shop tile uses. The shop plate still reads as the emptiest of the three at 1440, which is a taste note as before. |
| AF4 | **PASS** | Symmetric padding, and `/accounts` has its `market-band`. Shop, accounts, news and `/accounts` meet `.site-footer` at 0 px. On boosting the canvas FAQ band sits between the sunken band and the footer, as in round 26; my driver counts that as a gap. The boosting band's inner spacing is now an even 96/96 (it was 120/120 with the extra margin). |

### AG1 · phone rank sheet (5301, Pixel 7 UA, DPR 2)

**Coverage:** 88 sheets.
- Widths 320, 360, 375, 390, 412 and 430, on `/` and `/games/mobile-legends/boosting/custom`.
- Both the "current" and "goal" sheets.
- Each sheet with its default, Master, Grandmaster and Epic checked, plus Warrior on "current" so that the goal sheet could reach Master and Grandmaster.

**Results:** all 88 pass.
- **Inside its cell:** every name's ink stays inside its own cell, at least 4 px from the inner border edge. For Grandmaster that margin is 9 px at 320, 11.7 at 360, 14.2 at 375, 16.7 at 390, 4.4 at 412 and 6.6 at 430.
- **Selection border:** no name's ink touches any checked cell's 2 px border.
- **Gaps:** the smallest gap between neighbouring names is 30.8 px.
- **Rows:** each row uses one size (13 px) and one baseline (0 px spread). Grandmaster stays on one line, with no soft hyphen.
- **No sideways scroll:**
  - the page and grid have equal scroll and client widths;
  - an attempt to scroll the sheet sideways leaves `scrollLeft` at 0.
  - My first pass flagged the clipped sr-only legend and the emblem sprites, which are `overflow: hidden` by design. Those flags were artefacts.

**Columns:**
- 3 across from 320 to 410 (4 rows).
- 4 across from 412, rows of 4/4/2, up to the 5 × 2 breakpoint. That breakpoint is a 490 px sheet content width, about a 522 px viewport.
- This matches the owner's D16 clarification ("4 across is fine there"; `owner-decisions.md` line 425).
- Both layouts read cleanly (`r27/ag1-390-home-s0-Grandmaster.png`, `r27/ag1-sheet-430.png`).

**Ladder rows:**

| Width | Boosting list card | Home | Custom page |
| --- | --- | --- | --- |
| 768 | 4.6 px (was 3.2) | 11.2 px | 6.4 px |
| 820 | 9.8 px | 16.4 px | 11.6 px |
| 1024 | 27.9 px | 21.9 px | 29.7 px |

- Each row keeps one size and baseline.
- The ladder uses 13 px up to 820 and 14 px at 1024. Grandmaster stays on one line, with no soft hyphen.

### AG4 · order record layout shift (maya)

**Loads:** 259 cold (a fresh context each time) and 80 warm (reloads).
- Hosts: 5301 and the moments storefront on 5304.
- Orders: eligible f188c5f3 and ineligible 60860a64.
- Sections `/progress` and `/help`, at 1440 and 390.
- On 5301 every combination had at least 20 cold loads; on 5304, 10.

**Result:** CLS 0 on every load.
- The eligible order showed its rank-up block every time.
- The ineligible order never showed it.

**Reads forced 600 ms late** (5 loads per case on 5301):
- **Eligible:** 0 shift.
- **Ineligible:** the held block is removed when the reads land, so `order-status-ladder` and `latest-update` move up 94 px. That gives 0.0265 at 1440 and 0.087 at 390 for `/progress` (0.0263 and 0.087 for `/help`), matching B's figures. The settled card is clean (`r27/ag4-late-ineligible-390.png`).

**The trade-off is acceptable.** Build 30 removes the shift from the common, positive path: a finished boost shows its rank-up without moving the page. The remaining shift needs two things at once:
- a refunded boost or a boost with a case;
- refund or case reads that answer after first paint, which never happened in my natural loads.

Option (b), reserving the space with the card's heading, would change the P-3 layout for every order to cover a lab-only case. Option (a) narrows the case but doesn't remove it. I'd keep build 30's fix and record the late ineligible shift as a known limit.

## Round-24 items and build-27 passes: still hold

The items lane (167 records), AE (129), AB (28) and AC2/AC3 (24) have exactly the same results as round 26: no new failures, and every remaining flag is a driver artefact I listed in round 25. In particular:
- **AE1–AE13:** all PASS.
  - AE5 dots: 109 routes, 0 "·" at the start of a line (21 routes have dots at line ends, which are allowed).
  - AE6 and AE7: the 49 jade-chrome hits are all `rank-ladder-fill` and `order-step-fill` (D17).
  - AE9: the same three accepted auto-fit wraps.
  - AE11: the round-25 GPU timing stands.
- **AC1–AC5, AD1, DP1, DP2, F-02 to F-08, F-12 and P-1 to P-6:** all PASS.
  - P-3: on the order records the rank-up appears only on the completed eligible boost (the P3-gate scan is unchanged, and AG4 above confirms it).

## Part 2 · Closing whole-product pass

- **Sweep** (128 routes at 390 and 1440): overflow 0, line-start dots 0, jade on state 0.
  - Totals match round 26: bad 20, champNo 64, jadeChrome 49.
  - The one exception is raw, which rises from 7 to 8: the fixture "Mythic account · draft" on `/sell` is now counted at 390 as well as 1440.
  - All remaining hits are the known non-findings from round 26.
- **Cold loads:** 400 loads at four widths, across public, customer, admin and booster pages. Maximum CLS 0.0088 (the support thread at 1440, as before); 0 overflow, 0 console errors, 0 5xx.
- **Public lanes:**
  - Sweep, flows and states exit 0 at all four widths.
  - Regressions exit 0 at 768, 1024 and 1440. At 1024 the run now completes.
  - At 390 the run stopped at `rank-error-edits`, the known X14 driver artefact, so the cases after it in that run didn't execute at 390 (x14 change-current and change-goal, legend resubmit, repair and valid details). The direct probe (`r27-x14-probe.mjs`) shows focus on the rank message 10–18 ms after Continue at all four widths, signed in and signed out.
- **Y1, purchase reviews:** custom, package, shop and account reviews at four widths, plus both reduced-motion variants. All runs exit 0, and the review dialogs show 0 px movement.
- **Y2, supplier page:** owner and admin at 390, 767, 768, 1024 and 1440: 0 layout shift on all five steps.
- **Customer:** the run output is identical to round 26.
  - W1 and the workspace are 0 at four widths.
  - W3 has the same chat-selector mismatches as every round; they come from my driver.
  - Identity passes.
- **Staff:**
  - Records: admin 29 (the same 3 X2 driver exceptions), booster 76, race 16 and returns 108. The shapes and exceptions are the same as round 26.
  - The admin sweep (104 rows) and the booster sweep (21 rows) have 0 failed and 0 harness errors at four widths.
- **Taste:**
  - The 3-across sheet on small phones and the 4-across sheet on larger ones both give "Grandmaster" room to sit whole and centred, at the same size as its row.
  - The band edges now close evenly above and below.
  - The order record no longer jumps when the rank-up arrives.
  - Nothing outside AG1–AG4 changed.

**AGREE:** the redesign is done, apart from notes: the shop plate's sparseness (AF2) and the forced-late ineligible shift (AG4), which is a lab-only limit.
