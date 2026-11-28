# Round 26 · impeccable · build 29

**Build checked:** 5301 and 5304 `manifest-8868067b` (root `root-C75z7t-n`), 5302 `manifest-7990e351`, 5303 `manifest-1bdad96a`, read from the served HTML on 26 November 2026. Fixture state fresh; signed in again as maya, owner and booster on `impeccable.localhost`.

**Method:**
- Headless Chromium 153 at 390×844, 768×1024, 1024×768 and 1440×900, DPR 2.
- Every non-GET request is aborted.
- No GPU timing this round: the scene, hub and banner code is unchanged from build 28, which I timed in round 25.
- Evidence: `impeccable/r26-evidence/`.
  - AF checks: `af26.mjs` (`af26/results.jsonl` and crops) and `af3-detail.mjs`.
  - Regressions: `p24.mjs` (build 27), `p25.mjs` (round-24 items) and `jade-state.mjs`.
  - Closing pass: `run26-sweep.sh` and `run26.sh` (`logs/`).

## Part 1 · Re-checks (`round-25-fixes.md`)

| Item | Verdict | Evidence |
|---|---|---|
| **AF1** rail badge | **PASS** | At 768, and on the collapsed rail at 1024 and 1440: "2" shows as "2" (16×16) and 12 shows as "9+" (20×16), whole, on one line, inside the pill. 0 px are lost to any clipping ancestor. `nav.admin-rail-nav` `scrollWidth` equals `clientWidth` (48/48 at 768, 56/56 collapsed). The accessible names keep the full count ("Activity, 2 unread", "Discounts, 12 seller requests waiting"); the full value also sits in a hidden `.admin-rail-count-full` span. The pill covers 18% of the icon (the F-16 corner overlap), and the icon stays recognisable (`af26/af1-768.png`). Every two-digit count shows as "9+" by design, so "99+" renders the same. |
| **AF2** featured plate faces | **PASS** (note) | Home and hub at four widths: the package plate shows its emblem pair and "Legend → Mythic", and the account plate its rank emblem. None repeats the title. Note: the Weekly Diamond Pass plate still shows a kind word, "In-game item", with the coins glyph. Its own shop tile uses the pass name and the ticket glyph, but using the name here would repeat the title (AE8), so this fallback is reasonable. The ticket glyph would match its own face better (`af26/af2-home-1440.png`). |
| **AF3** "Grandmaster" rows | **FAIL (P3)** | One size per row (13 px at 390 and 768, 14 px from 1024), one first-line baseline per row, no soft hyphen, one line, at four widths. The phone sheet's minimum gap is 9.4 px, home at 768 9.8 px, the custom page at 768 5 px. **But** on `/games/mobile-legends/boosting` at 768, the "Custom boost" card's ladder has only **3.2 px** between "Master" and "Grandmaster" (`--space-1` is 4 px), so it still reads "Master Grandmaster" (`af26/af3-768-boosting-ladder.png`, `af3-detail.mjs`). 820 has 8.4 px and 900 has 16.4 px. Fix: apply the same rule to the list card's narrower ladder, or let the long name spill toward its emptier right side. |
| **AF4** P-6 band edges | **(a) PASS, (b) PASS, (c) FAIL (P3)** | (a) On every one-band page (game shop, accounts and news, and `/accounts`) the band ends exactly where `<main>` ends, so it meets the footer rule with no canvas strip (screenshot `af4-_games_mobile-legends_news-1440.png`). (b) Symmetric padding 48/48, 64/64 and 96/96 at 390, 768 and ≥ 1024. (c) `/accounts` now has its band (`.market-band`). **But** at 768, 1024 and 1440 the band starts flush under the page header: its top equals the h1 box bottom (150, 167 and 189), so the h1 glyphs run 5–7 px into the band, and "Sell an account →" ends exactly at the band's top. The game pages leave 17 px; `/accounts` at 390 has 31 px. Legible, but the header looks cramped against the tone edge (`af26/af4c-accounts-h1-1440.png`). Fix: the game shell header's bottom spacing on the `/accounts` header. |

**Still holding on build 29:**
- Round-24 items (`p25.mjs`):
  - AE1: 0 portal requests at 390 and 768, cold and with Save-Data; the plate loads at ≥ 1024; LCP is the h1.
  - AE3: headline once, no empty band.
  - AE4: the bar is covered at the form.
  - AE5: 0 line-start "·".
  - AE6/AE7: jade-on-state sweep, 350 views, **0**.
  - AE9: four in one row at 1440; the ruled 3 + 1 at 1024.
  - AE10: one column at 390, no overlap, nothing clipped.
  - AE13: 640, 960 and 1920 by width.
  - AE2 is superseded by AF1.
- Build-27 passes (`p24.mjs`):
  - AD1: within 2 px, champagne.
  - DP2: 0 jade chips. F-03: no stepper.
  - P-1: 128/160 and 96/120, the primary ends at 592 and 530, LCP is the h1.
  - P-3 static: 96/120/160, no canvas under reduced motion, no amount.
  - P-5: 2.333; first row at 758.
  - P-6 home bands. Tiles: no bad plate.

## Part 2 · Closing whole-product pass

Run from 16:19 to 17:06 on 26 November, CPU only. The coordinator's GPU-block messages reached me late, but the coordinator held the block: B's GPU steps started at 01:24 on 27 November, so nothing overlapped.

**Shared IDs:**
- My AF4(c) finding on `/accounts` is logged as **AG3**.
- AF3's phone-sheet failure, confirmed by four other reviewers, is **AG1**. My own measurement of the phone sheet at 390 found one line, 13 px, and a minimum gap of 9.4 px (`af26/af3-390-home.png`), so I did not reproduce AG1 at 390. My AF3 failure is the 768 list-card ladder. AG1 may be at another phone width or another sheet state; I defer to the four confirmations.
- The art director's band-spacing finding (**AG2**) is theirs. My AF4(b) measurements are symmetric 48/64/96.

### Findings

No P0–P2. The two P3s are in Part 1:
- **AF3:** "Master Grandmaster", 3.2 px apart, on the boosting list card's ladder at 768.
- **AF4(c):** the `/accounts` header sits on the band edge at ≥ 768.

Neither blocks.

Notes, unchanged from round 25 and accepted there:
- the 0.0003 home layout shift at 768 (the first service row's count line);
- the 1024×768 rank-up replay after a fast scroll (R-078);
- the `motion.mjs` flag assertion caused by the harness.

### Coverage

| Area | Result |
|---|---|
| Class sweep, four widths | 840 cells (customer 160, booster 92, admin 396, admin order sections 192), 0 errors. The hits are the same known ones as round 25: the struck "was" price, fixture titles and "12500 USD", "Merchant configuration: pending", the booster's split money spans (champagne), and line-start candidates (0 real). |
| Jade on state elements | 350 views at 1440 and 390, 0 hits. |
| Public storefront | 76/76. Reduced motion 16/16. Shop entry 4/4. Purchases 8/8. Asset navigation passes. |
| Workspaces | Customer 184/188: the stale "6 conversations" marker, as in rounds 22–25. 188 views with no overflow, no broken images, no bad tokens. Booster 126/128: the known `booster-work-finance-nav` `waitForURL` timeout at 390 and 1440 (harness, round 22). States 8/8. Moments: 20 views, 0 errors. |
| Admin | Routes 412/412. Settled 111 views, 0 bad. Locks 32/32. Section navigation 16/16. Z1 216/216, Z2 8/8, Z3 24/24. |
| Cross-portal | Accessibility and skip link 40/40. Sign-in 12/12. Authenticator 4/4. Customer return 32/32. Route focus lands on the h1. Receipt dialog ok at four widths. Y1 48/48. Y2 CLS 0 on 40/40. |
| Motion and money | No scene code changed. The P-3 static block, the money in its card and the reduced-motion state are unchanged (`p24.mjs`). I didn't rerun GPU timing; it was timed on build 28 (round 25: AE11 336–340 ms, A's probe 7/7). |
| Not rerun | axe on the changed surfaces (round 25: 18/18 clean; build 29 changes only CSS layout and the badge markup). The AF checks found no new focus or name problems. |

## Verdict

AF1, the round-25 blocker, passes: the collapsed rail shows whole "2" and "9+" pills, 0 px clipped, no sideways scroll, full counts in the accessible names. AF2 passes. AF4(a) and (b) pass. Every round-24 and build-27 item still holds. What remains are two P3s, neither blocking:
- **AF3:** "Master Grandmaster" at 3.2 px on the boosting list's ladder at 768.
- **AF4(c):** the `/accounts` header sits on its band's edge.

AGREE: the redesign is done, apart from the P3 notes above (AF3 and AG1, AG3 on `/accounts`, and AG2 as logged).
