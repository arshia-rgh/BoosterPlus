# Round 27 · impeccable · build 30

**Build checked:** 5301 and 5304 `manifest-57d3fc6f` (root `root-C75z7t-n`), 5302 `manifest-277d0ace` (root `root-DK6gNX8w`), 5303 `manifest-38784806` (root `root-DuDLCrvI`), read from the served HTML on 27 November 2026, matching the brief. Fixture state fresh; signed in again as maya, owner and booster on `impeccable.localhost`.

**Method:**
- Headless Chromium 153, DPR 2. Every non-GET request is aborted.
- No GPU timing this round. Build 30 changes the moment slot only by adding the held state, and AG4 is a layout question, which CPU loads answer.
- I paused everything for B's GPU window (03:34 to "window closed"). The pass ran after it: AG4's last case, then the sweep and closing pass from 04:14 to 05:18. Nothing overlapped.
- Evidence: `impeccable/r27-evidence/`.
  - AG checks: `ag27.mjs` (`ag27/results.jsonl` and screenshots) and `ag1-cols.mjs`.
  - Regressions: `af26.mjs`, `p24.mjs`, `p25.mjs` and `jade-state.mjs`.
  - Closing pass: `run27-sweep.sh` and `run27.sh` (`logs/`).

## Part 1 · Re-checks (`round-26-fixes.md`)

| Item | Verdict | Evidence |
|---|---|---|
| **AG1** phone rank sheet | **PASS** | **Scope:** 320, 360, 375, 390 and 430, on `/` and `/games/mobile-legends/boosting/custom`, with the default, Master, Grandmaster and Epic each selected. Both the "Your current rank" and "Your goal rank" sheets were measured each time: 80 sheet states.<br>**Results:** every name's ink sits at least **4.4 px** inside its own cell's border. The tightest is "Mythical Glory" at 320; "Grandmaster" is 9 px in. Ink gaps between neighbouring names are at least 19.5 px. **0** names cross a selection border. Sheet and page `scrollWidth` equal `clientWidth`. Every row has one size (13 px) and one first-line baseline. No soft hyphen.<br>**Columns:** 3 across (4 rows) from 320 to 408. 4 across (4, 4, 2) from about 412 to 500. 5 × 2 from 540. I first reported 4 across at 412–430 against the brief's "3 across below about 490"; the coordinator's owner clarification of D16 rules auto-fill columns of at least 92 px correct, so 4 across there is not a FAIL.<br>**768 card ladder:** on `/games/mobile-legends/boosting` "Master"–"Grandmaster" is now **4.6 px** (was 3.2), with 6.4 px on the custom page and 11.2 px on home. One size and baseline per ladder at 768, 820, 1024 and 1440; "Grandmaster" stays on one line.<br>**Screenshots:** `ag27/ag1-320-home-from-Grandmaster.png`, `ag1-414-home-from.png`, `ag1l-768-boosting-card.png`.<br>**Note (P3, not blocking):** at 320 "Mythical Glory" fits on one line, 4.4 px from its border, while "Mythical Honor" and "Mythical Immortal" wrap onto two. The third row mixes one-line and two-line names. It is legible; a matching break would read more evenly. |
| **AG2** band spacing | **PASS** | I measured visible ink inside every sunken band on home, the hub, the four service pages and `/accounts`, at four widths. Above and below now differ by at most 9 px, for example news at 1440 is 90/99 (was 95/211) and shop 90/96 (was 119/180). The remainder is the first heading's line-box leading against the last control's box edge. Padding is symmetric 48/64/96. |
| **AG3** `/accounts` header | **PASS** | The h1's ink clears `.market-band` by **17.2 px** at 1024 and 1440 and 19.2 px at 768; the game pages measure 16.7–17.1 px. "Sell an account →" ends 24 px above the band, the same as the game pages (`ag27/ag3-accounts-1440.png`). |
| **AG4** order record layout shift | **PASS** | Order `f188c5f3`, `/progress` and `/help`, at 1440 and 390, on 5301 and 5304: **160 cold loads** (20 per case, a fresh context each) and 24 warm reloads. Layout shift **0** on every load, with no shift sources.<br>**Ineligible trade-off: accepted.** Holding the P-3 block while the refund and case reads run removes the shift on the common eligible path. A late removal shifts the page only when those reads land after first paint. That happened 0 times in 160 natural loads, and when forced its size equals what the eligible path showed on build 29. Removing the hold would bring back a shift on the orders that do show the moment. |

**Still holding on build 30:**
- **AF1:** at 768, and on the collapsed rail at 1024 and 1440, the badges read "2" and "9+": one line each, 0 px lost to clipping, and the rail's `scrollWidth` equals its `clientWidth` (48/48 and 56/56). The full counts are still in the accessible names.
- **AF2:** every featured plate on home and the hub, at four widths, shows its own face without repeating the title. The pass's coins glyph is the ruled note.
- **AF4:** (a) on every one-band page the band ends exactly at the bottom of `<main>`, the same as round 26. (b) Padding is symmetric 48/64/96. (c) `/accounts` has its band.
- **Round-24 items** (`p25.mjs`):
  - AE1: 0 portal requests at 390 and 768, with and without Save-Data; the plate loads at 1024 and wider; LCP is the h1.
  - AE13: the banner is 640, 960 or 1920 depending on width.
  - AE3, AE4, AE5, AE9 and AE10 are unchanged.
  - AE6/AE7: the jade-on-state sweep found **0** across 350 views.
- **Build-27 passes** (`p24.mjs`, same output as round 26):
  - F-12: "Grandmaster" stays on one line with no soft hyphen.
  - AD1, DP2, P-1, P-3 static, P-5 and the P-6 home bands still pass.

## Part 2 · Closing whole-product pass

CPU only, 04:14 to 05:18 on 27 November, after B's GPU window closed.

### Findings

No P0, P1 or P2, and nothing new or regressed. The one P3 note is the AG1 line-wrap mix at 320 above.

Notes accepted earlier, unchanged:
- the 1024×768 rank-up replay after a fast scroll (R-078);
- the `motion.mjs` flag assertion, which the harness causes.

### Coverage

| Area | Result |
|---|---|
| Class sweep, four widths | 840 cells (customer 160, booster 92, admin 396, admin order sections 192), 0 errors. The totals are identical to round 26, hit for hit. The hits are the known ones: the struck "was" price, fixture titles and "12500 USD", "Merchant configuration: pending", the booster's split money spans (champagne), and line-start candidates (0 real). |
| Jade on state elements | 350 views at 1440 and 390: 0 hits. |
| Public storefront | 76/76. Reduced motion 16/16. Shop entry 4/4. Purchases 8/8, with money champagne in each review. Asset navigation passes. Y1 frames 48/48. Y2 layout shift 0 on 40/40. |
| Workspaces | **Customer:** 185/189. The 4 failures are all the stale "6 conversations" marker, the same in rounds 22–26. **Booster:** 128/129. The 1 failure is the known `booster-work-finance-nav` `waitForURL` timeout at 390, a harness issue since round 22; 1440 passed this time. **States:** 9/9. **Moments on 5304:** 21 views, 0 errors. |
| Admin | Routes 412/412. Settled 111 views, 0 bad. Locks 32/32. Section navigation 16/16. Z1 216/216, Z2 8/8, Z3 24/24. |
| Cross-portal | Accessibility and skip link 40/40. Sign-in 12/12. Authenticator 4/4. Customer return 32/32. Route focus lands on the h1. Receipt dialog fine at three widths with both motion settings. The header wallet chip settles to its amount within about 480 ms. |
| Motion and money | The moment slot only adds the held state (AG4). With a static scene, the P-3 block, the money in its card and the reduced-motion state are unchanged (`p24.mjs`). GPU timing was not rerun; it was last timed on build 28 (round 25: AE11 336–340 ms). |
| Not rerun | axe on the changed surfaces (round 25: 18/18 clean). Build 30 changes only CSS layout and the held block; the AG checks found no focus or name problems. |

## Verdict

AG1, the round-26 blocker, passes, following the owner's D16 clarification on the column count:
- In 80 sheet states at 320–430, every name stays at least 4.4 px inside its own cell.
- Nothing crosses a selection border and nothing scrolls sideways.
- The 768 card ladder is now 4.6 px apart.

AG2, AG3 and AG4 pass: 0 layout shift on 160 cold loads, and I accept the ineligible trade-off. Every earlier item still holds, and the closing pass matches round 26 with nothing new.

AGREE: the redesign is done, apart from the P3 note above (AG1 at 320: "Mythical Glory" on one line while "Mythical Honor" and "Mythical Immortal" wrap onto two).
