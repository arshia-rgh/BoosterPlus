# design-pro · review round 27 · build 30

27 November 2026. Read-only review of build 30 on 5301–5304, host `designpro.localhost`. Fixture state was fresh, so I signed in again through the review shortcut in every browser context.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 | `manifest-57d3fc6f` | `root-C75z7t-n.css` |
| 5302 | `manifest-277d0ace` | `root-DK6gNX8w.css` |
| 5303 | `manifest-38784806` | `root-DuDLCrvI.css` |
| 5304 | `manifest-57d3fc6f` | `root-C75z7t-n.css` |

All four match `round-brief-27.md`.

**Coverage:**
- **Browser and sizes.** Playwright Chromium at 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900. For AG1 I added 320, 360, 375, 412, 414, 430, 480, 489, 490, 500, 520–560, 600, 640, 700 and 767; for the moments, 1280 × 800 and 1366 × 768.
- **Reduced motion:** checked on and off.
- **New probes:**
  - `p27ag1.mjs` (AG1 acceptance matrix, output `r27/ag1.jsonl`), `p27b.mjs` (sheet columns per width) and `p27c.mjs` (a selected "Mythical Glory").
  - `p27d.mjs` (AG2 band symmetry and AG3 header clearance, `r27/ag2-ag3.log`) and `p27e.mjs` (ladder gaps from 600 to 1440).
  - `p27f.mjs` (AG4 CLS, cold and warm), `p27g.mjs` (AG4 with the refund and case reads forced late) and `p27h.mjs`.
  - Screenshots are in `r27/`.
- **Earlier probes rerun on build 30:**
  - round 24: `r27-re-p24{a,b,c,d,e,g,j,o}.mjs`;
  - round 25: `r27-p25{a,b,e}.mjs`;
  - round 26: `p27af1.mjs` (AF1), `p27i.mjs` / `p27j.mjs` (AF2), `p27kb.mjs` (keyboard), `p27esc.mjs` (Escape), `p27k.mjs` (skip link), and `p27c2.mjs` / `p27w.mjs` (the two moments).
- **Whole-product capture:** `capture27.mjs` + `scan27.mjs`, the same 304-capture set as round 26 (`r27/cap/`, `r27/cap.jsonl`).
- **Nothing changed.** Nothing was submitted.
  - Selecting a rank in the sheet changes only the local form.
  - The only response edits were in my own browser: for AG4's ineligible path, `p27g` held the order's `/cases` and `/refunds` replies 600 or 1,500 ms and swapped in one made-up open case. Nothing was sent to the fixture.
- **No timing.** CLS is a layout measure, not a timing one. I didn't ask for a GPU window.

## Verdict

**AG2, AG3 and AG4 pass**, and so do AF1, AF2, AF4, every round-24 item and every build-27 pass.

**AG1 passes**, under the owner's D16 clarification of 27 November (`owner-decisions.md`: "4 across is fine there").
- Every name now stays whole and inside its own cell, at least 4.4 px from its border, at every width from 320 to 500.
- No ink crosses a selection border, gaps are at least 19.5 px, and there's no soft hyphen and no sideways scroll.
- It's 3 across up to a 411 px sheet and 4 across from 412 to 489, which the clarification specifies. It's 5 × 2 from 520.
- **Revision:** my first verdict on this build failed the 4-across range against the 27 November amendment. The coordinator relayed the owner's clarification during the review, and I withdrew that finding. The measurements are unchanged.

## Part 1: re-checks

| Item | Result | Evidence |
|---|---|---|
| **AG1**: phone rank sheet | **PASS.** 3 across to 411, 4 across at 412–489 (per the D16 clarification), 5 × 2 from 520. Every acceptance clause holds. | See "AG1" below and `r27/ag1.jsonl`. |
| AG1: 768 boosting-card ladder | **PASS.** "Master" to "Grandmaster" is **4.6 px** (was 3.2). The configurator has 6.4 and home 11.2; at 820 the card has 9.8. | `p27e.mjs` |
| **AG2**: band spacing | **PASS.** Above equals below in every band at all four widths: 48/48 (390), 64/64 (768) and 96/96 (1024, 1440) on the hub, boosting, shop, accounts and news. `/accounts` is 48/49, 64/65 and 96/97 (1 px of rounding). Every band meets the footer with 0 px. The 1440 news page's 211 px tail is gone. | `r27/ag2-ag3.log`, `r27/ag2-news-1440.png`, `r27/ag2-shop-1440.png` |
| **AG3**: `/accounts` header | **PASS.** From the h1 ink to the band: **19.2 px** at 768, **17.2** at 1024 and 1440 (game shell headers 17.1 / 16.7 / 16.8). "Sell an account →" now sits inside the header ground, clear of the band. | `r27/ag3-accounts-{768,1024,1440}.png` |
| **AG4**: order record CLS | **PASS.** `f188c5f3` `/progress` and `/help` at 1440 and 390, on 5304 (the moment fixture) and 5301: **CLS 0 on 160 of 160 cold loads** (20 per path, width and server) and **0 on 40 of 40 warm reloads**. | `r27/ag4-5304.log`, `r27/ag4-5301.log` |
| AG4: ineligible trade-off | **Accept.** See "AG4" below. | `r27/ag4-forced.log`, `r27/ag4-held-390-case.png`, `r27/ag4-after-390-{case,clear}.png` |
| AF1: rail badge | **PASS (unchanged).** "2" shows as "2"; "12" and "99+" show as "9+" at 768, and collapsed at 1024 and 1440. Pills are whole with 0 px clipped, the rail never scrolls sideways (48/48, 56/56), and the full count is in the link name. | `p27af1.mjs` |
| AF2: featured plates | **PASS (unchanged).** Rank pair, account emblem, and "In-game item" + glyph for the pass. No "Featured" badge. | `p27i.mjs`, `p27j.mjs` |
| AF4: bands to the footer | **PASS (unchanged).** 0 px band-to-footer on shop, accounts, news and `/accounts`. | `r27/ag2-ag3.log` |
| Round-24 items | **PASS (unchanged):** configurator first screen, Review dialog, buttons and package summary, order chips/tabs/money lines, home hero, hub banner and the money scan of 18 views. | `r27-re-p24*.mjs` |
| Round-25 and build-27 passes | **PASS (unchanged):** text-led news cards, no overlap or clipping at 360–1440, and the hub banner and home portal sources with Save-Data. | `r27-p25{a,b,e}.mjs` |

### AG1: the phone rank sheet

**Matrix:**
- Two routes: `/` and `/games/mobile-legends/boosting/custom`. (`/boosting/custom` is a 404; the configurator lives under the game.)
- Both rows ("From" and "To"), with Master, Grandmaster and Epic each selected.
- 108 runs. On the home "To" row, Master and Grandmaster are disabled below the default "From", so those runs measured the default goal.

| Sheet width | Columns × rows | Smallest ink-to-border | Smallest gap between names | Name size |
|---|---|---|---|---|
| 320 | **3 × 4** | 4.4 px ("Mythical Glory") | 30.8 px | 13 px |
| 360 | **3 × 4** | 4.5 px | 19.5 px | 13 px |
| 375 | **3 × 4** | 7.0 px | 24.5 px | 13 px |
| 390 | **3 × 4** | 9.5 px | 29.5 px | 13 px |
| 412, 414 | **4 × 3** | 6.4 px ("Grandmaster") | about 35 px | 13 px |
| 430 | **4 × 3** | 6.6 px ("Grandmaster") | 39.7 px | 13 px |
| 480, 489, 500 | **4 × 3** | 5.6 px | 40.5 px | 13 px |
| 520, 521 | 5 × 2 | 7.6 px | — | 13 px |
| 522 and up | 5 × 2 | see the note below | — | 14 px |

- **Every run:** no ink crosses a selection border, there's no soft hyphen, and the page and dialog have 0 px sideways scroll.
- Every row has one name size and one first-line baseline.
- `/` and `/games/mobile-legends/boosting/custom` measure identically.
- Screenshots: `r27/ag1-custom-320.png`, `r27/ag1-home-390.png`, `r27/ag1-sheet-412.png` and `r27/ag1-sheet-430.png`.

**4 across at 412–489.**
- From a sheet 412 px wide (a 380 px grid), `auto-fill` fits a fourth 92 px column, so the sheet shows rows of 4, 4 and 2 (`r27/ag1-sheet-412.png`).
- Names are whole at full size, with at least 6.4 px of margin.
- This is the owner's clarified D16 ("4 across is fine there"), so it passes.
- I first failed it against the 27 November amendment, before the clarification. That finding is withdrawn.

### AG4: judging the ineligible trade-off

I reproduced the coordinator's figures exactly by holding the `/cases` and `/refunds` replies in my browser:

| Reads held | Result | 1440 | 390 |
|---|---|---|---|
| 600 ms | clear (eligible) | **0** (5 of 5) | **0** (5 of 5) |
| 1,500 ms | clear (eligible) | 0 | 0 |
| 600 ms | one open case (ineligible) | **0.0265** (5 of 5) | **0.087** (5 of 5) |
| 1,500 ms | one open case (ineligible) | 0.0265 | 0.087 |

**What it looks like.**
- While the reads are pending, the status card keeps an empty space the size of the rank-up block above "Your order is finished." At 390 that's about 150 px (`r27/ag4-held-390-case.png`).
- **When the reads clear:** the emblem and "Mythic ★0" fill exactly that space, with no movement (`r27/ag4-after-390-clear.png`).
- **When a case or refund is found:** the space collapses, and the heading, latest update and ladder rise once (`r27/ag4-after-390-case.png`).

**My call: accept it.**
- It only appears when the reads are slower than first paint: on 160 natural cold loads it never did.
- It only appears on a completed boost that also has a refund or case, a rare record.
- It shifts once, upward, and stays below Google's 0.1 "good" line at both widths.
- The alternatives are worse:
  - Never hold, which puts the shift back on the far more common eligible order.
  - Always reserve the space, which leaves a permanent empty block on refunded orders.
- The rest size is unchanged.

## Part 2: closing whole-product pass

| Area | Result | Evidence |
|---|---|---|
| Whole-product capture | PASS | `scan27.mjs`, 304 captures: storefront, customer, admin and booster at four widths, plus storefront and customer at 390 and 1440 under reduced motion.<br>• **Status:** 298 × 200 and 6 × 404, all the intended 404 page, which is also the only page with a console error.<br>• **Overflow and labels:** 0 horizontal overflow, 0 stray jade text, 0 uppercase-tracked labels.<br>• **Money:** 0 amounts outside the money style. Champagne on non-money text is only the known split "USD" code span.<br>• **Effects:** 0 box-shadows. The only gradient hit is the `standalone-link` class-name match, as before.<br>• **Small targets:** the same per-route counts as build 29.<br>• **Against build 29:** the only differences are page heights. Hub, service, `/accounts`, news, reviews and home pages are 26–135 px shorter, all from AG2's trailing margins. Every band I measured (hub, boosting, shop, accounts, news, `/accounts`, home and reviews) is still symmetric at all four widths. |
| Four viewports | PASS | Every item at 390, 768, 1024 and 1440. AG1 also at 320–767. |
| Keyboard | PASS | `p27kb`, at 1440 and 390, signed in where needed. It covers the same 14 routes as round 26.<br>• **Rings:** 847 focus stops in all (849 on build 29; I didn't keep the per-route build-29 log, so I can't say where the two went), **0** without a visible ring, and 0 off screen or zero-size.<br>• **Escape (`p27esc`, 390):** it closes the phone rank sheet with focus back on its row, and the shop filter sheet with focus back on "Filters". It also closes the purchase review dialog (`r27-re-p24b`).<br>• **Skip link (`p27k`):** off screen until focused, as before. |
| Reduced motion | PASS | No medallion or story canvas anywhere, and the ladder hero is static (`r27-re-p24e`: no canvases under `reduce`). The rank-up shows its still end state with no flag, and the payment moment shows its end state at once and writes its flag. |
| Money | PASS | Every amount is in the money style. Nothing moves near money: the rank-up holds no amount (`r27-re-p24j`: `money:false`), and AG4's held block holds no amount either. |
| Jade | PASS | `p27m` (31 routes at 1440 and 390, 0 hits) plus the capture scan (0 jade text). |
| Moment 1: rank-up (5304) | PASS | `p27c2` at 1024 × 768, 1280 × 800, 1366 × 768 and 1440 × 900:<br>• It plays in view on load, and the flag is written once.<br>• It doesn't replay on reload.<br>• Under reduced motion it holds its still end state and writes no flag.<br>• `r27-re-p24j`: a medallion canvas only at 1024 and 1440 with motion on. The "Mythic ★0" block shows at every width.<br>• AG4's held state adds no motion. |
| Moment 2: payment confirmed (5304) | PASS | `p27w`, `/orders/a211eed5…0005/payment`:<br>• At 1024 × 768 and 390 the "paid" step starts below the fold (795, 815) and nothing plays on load.<br>• Once it's scrolled into view, the moment starts within 300 ms and the flag is written once.<br>• A reload doesn't replay it. Same under reduced motion.<br>• Identical to build 29. |

## Notes (not blocking)

- **5 × 2 just above the switch (sheet 522 to about 575 px).** At 522 the names step up to 14 px and the five columns are 95–104 px. "Mythical Glory" stays on one line about 99 px wide, so with it selected its ink is only **0.5 px** inside the 2 px jade border at 550, and 1.1 px at 556 (`r27/ag1-sheet-550-glory.png`). It doesn't cross the border, and AG1's 4 px rule is written for 320–430, but it's the same crowding AG1 removed. Two fixes:
  - Let the "Mythical …" names wrap between their words at 5 across, as "Mythical Honor" and "Mythical Immortal" already do.
  - Or raise the 5 × 2 threshold to about a 560 px container.
  - Only foldables and split screens land in that band. **P3.**
- **"Mythical" names break inconsistently in one row.**
  - At 320, "Mythical Honor" wraps to two lines while "Mythical Glory" beside it stays on one (`r27/ag1-custom-320.png`); at 390 it's Immortal against the other two.
  - Each row keeps one size and one first-line baseline, so it passes AG1, but the family reads unevenly.
  - Breaking all three "Mythical" names before their second word, wherever the sheet uses the micro size, would make the rows even. **P3.**
- **AG2:** every band now measures exactly symmetric, and the 1440 news page's 211 px tail is gone.
- **AF2, "In-game item":** unchanged, and on the brief's "Don't fail" list.
- **AE13 on high-DPR phones:** unchanged, an accepted trade-off.
- **Fixture artefacts, not findings:** the same ones as in round 25.

**AGREE:** the redesign is done, apart from notes. Every round-27 item passes, as does the closing pass:
- AG1, under the owner's D16 clarification;
- AG2, AG3 and AG4 (I accept the ineligible trade-off);
- AF1, AF2, AF4, every round-24 item and the build-27 passes.

The P3 notes are the selected "Mythical Glory" sitting 0.5 px inside its border with 5 across at a 522–575 px sheet, and the uneven wrapping of the "Mythical" names.
