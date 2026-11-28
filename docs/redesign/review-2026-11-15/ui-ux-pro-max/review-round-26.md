# ui-ux-pro-max · Review round 26 · build 29: AF1–AF4 and the closing pass

26–27 November 2026, Tehran, on build 29: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), on `uxpro.localhost`.

**Served manifests** (`review-round-26/candidate.mjs`), matching the brief:
- storefront and moments `8868067b`;
- admin `7990e351`;
- booster `1bdad96a`.

**Ground rules kept:**
- I signed in again with the shortcut, because the fixture state was fresh.
- I started, stopped and restarted no server, edited no source and submitted nothing.
- I took no GPU timing. The scene code is unchanged from build 28, which I timed in round 25.
- I suspended my runs for B's GPU block and resumed them on "window closed".

**Method:** as in round 25, with these changes:
- **New probes:**
  - `focus/af1.mjs`: the rail badges, real fixture counts plus "2" / "12" / "99+" written into both spans the way `shell.tsx` renders them, measured against every clipping ancestor;
  - `focus/af234.mjs`: featured plates, the ladder row and the bands;
  - `focus/af3q.mjs`, `af3z.mjs` and `af3l.mjs`: the phone sheet at 360–430 and the 768 ladder;
  - `focus/af4.mjs`: band padding and the footer join;
  - `focus/ladcls.mjs`: an order-header layout-shift repro.
- **Evidence:** everything is in `review-round-26/`:
  - scripts in `focus/`;
  - logs in `runs-log/`;
  - screenshots in `evidence/`;
  - runner outputs in `runs/`, `workspaces/b29-*` and `admin/*-b29`.

## Part 1 · Re-checks

| ID | Verdict | What I saw |
|---|---|---|
| **AF1** · rail badges | **PASS** | **Real fixture counts:** Activity shows "2"; Discounts shows "9+" with the name "Discounts, 12 seller requests waiting". Both are the same at 768 and on the collapsed rail at 1024 and 1440.<br>**"2", "12" and "99+" (written into both spans):**<br>• they render "2", "9+" and "9+" on one line, in a 16 px pill (36–52 or 36–56);<br>• pill and text lose 0 px to every clipping ancestor;<br>• the rail's `scrollWidth` equals its `clientWidth` (48 / 48 at 768, 56 / 56 collapsed);<br>• the 6 px corner overlap of F-16 is kept;<br>• the icons stay recognisable (`evidence/af1-768.png`, `af1-1440-collapsed.png`).<br>**Expanded rail (1024 / 1440):** the full "2", "12" and "99+" show, with no clipping.<br>**Note:** at 768 the 2 px canvas ring outside the "9+" pill is clipped by 1.6 px. That ring is the same colour as the untinted rail behind it, so the clip can't be seen. |
| **AF2** · featured plate faces | **PASS** (note N-1) | **Faces:** on the hub, at four widths, the package plate shows its rank pair ("Legend → Mythic" with both emblems), and the account plate shows its rank emblem.<br>**Pass plate:** the Weekly Diamond Pass keeps "In-game item" and the coins glyph. That is B's stated fallback, because the item has no amount or rank.<br>**AE8:** no plate repeats its title. The home "Featured offers" row shows the same three faces (`evidence/af2-featured-390-home.png`). |
| **AF3** · "Grandmaster" row | **PASS on the ladder; FAIL in the phone sheet (P2, reported early)** | **Ladder:** at 768, 820 and 900 the whole row is 13 px on one baseline, with gaps of 9.8 / 15 / 23 px and "Grandmaster" centred under its stop. At 1024 and 1440 it's 14 px, with gaps ≥ 33 px. No soft hyphen anywhere, so F-12 holds (`evidence/af3-ladder-768.png`).<br>**Phone sheet ("Your current rank", home hero and custom page):** the row is 13 px (the micro size) on one baseline. But "Grandmaster" (text 235–317 at 390) is wider than its own cell (233–302) and spills about 15 px to the right only, into the Epic cell:<br>• **390, Epic selected** (the home default "From"): Epic's 2 px jade border runs through the "r" of "Grandmaster" (`evidence/af3-row-390-epic-selected.png`);<br>• **390, Grandmaster selected:** its own border cuts through "er" (`af3-row-390-grandmaster-selected.png`);<br>• **360:** the text gap is 0.4 px, so it reads "GrandmasterEpic" (`af3-row-360-epic-selected.png`);<br>• **375:** 4.9 px; **430:** 21.4 px, but the text still crosses the Epic cell edge by 3.7 px.<br>The text-to-text gap at 390 (9.4 px) meets the letter of AF3, but the crowding it was meant to remove is still there, and now it crosses a selection border. See F-1. |
| **AF4** · P-6 band edges | **PASS** | **(a) Footer:** Shop, Accounts and News (one band each) and `/accounts` meet the footer with 0 px between the band and the footer rule, at four widths. The hub and Boosting continue into their canvas FAQ, as intended.<br>**(b) Padding:** the sunken band is symmetric: 96/96 at 1440 and 1024, 64/64 at 768, 48/48 at 390.<br>**(c) `/accounts`:** one full-bleed `market-band`, sunken `rgb(3, 10, 7)`, with the same padding and the footer rule (`evidence/af4-_accounts-1440.png`). |

**Round-24 items and build-27 passes still hold** (`focus/p26.jsonl`, `focus/n25.mjs`, `focus/ae8.mjs` and the sweeps):
- AE1: no portal image below 1024; P-4 is 480 / 360.
- AE3: news headlines appear once, with no empty band, on the list and "More news".
- AE5: no line-start "·".
- AE10: the shop is one column at 390.
- AE9: auto-fit at 1440.
- AE12 and P-6: bands as in AF4; home alternates 96/96/64/48.
- AE13: same requests as round 25.
- AC1–AC5, AD1, DP1, DP2, F-02 to F-08 and P-1 to P-6: unchanged from round 25. The only probe differences are the AF2 faces, plus my badge probe reading "22", which is its own text join of the hidden full span and the visible short span; the badge shows "2".
- **Jade sweep** (`focus/jade26.jsonl`): 378 route-views, 0 hits.
- **Money:** standalone amounts are champagne and tabular. Struck "was" prices stay `rgb(134, 160, 148)`. Body-coloured money appears only inside sentences.

## Part 2 · Closing whole-product pass

| Area | Result |
|---|---|
| Customer workspace sweep | 472 views: no overflow and no broken image. Two views shift above 0.01 (see F-2). The only blocked writes are the runner's conversation POSTs. |
| Booster sweep | 124 views, nothing flagged; worst shift 0.0003. |
| States | 72 views and 24 recoveries. 20 show Retry; the 4 that don't are `/account/wallet`, unchanged since round 22. |
| Interactions | 112 views and 29 interactions.<br>**Pause artefacts:** one `locator.focus` exception at 1440 and one 0.011 chat-history shift (timestamp 3,557 s). Both fall inside the GPU-block pause, as in round 25.<br>**Clean re-run:** at 1440 (`workspaces/b29r-interactions`, 28 views) there were no exceptions and no shift above 0.01. |
| Sign-in | Exit 0. |
| Admin | **Pass:** supplier, discount, article and roles (exit 0); inventory, 1,148 rows with 0 failures.<br>**Known runner gaps:** wanted accounts has the 4 fixture failures; returns has 21 X13 runner flags, the same three kinds as round 25's 18 (`locator.focus` and `ariaSnapshot` timeouts, and rows it can't match). |
| Public journeys | 589 observations: 0 overflow, no view with two primaries, and only the intended invalid time zone errors. X9 exits 0. |
| WebKit, skip link | 8 observations each, 0 failures. |
| Accessibility | 24 cells, 0 violations. |
| Order CLS (admin) | 385 of 385 cold loads at 0. |
| Review and seller CLS | 79 loads, worst 0. |
| Phone lock | 268 admin routes at 390 × 844: PASS. |
| Y1 · purchase dialogs | 96 of 96: money still, focus in the dialog, focus returned. |
| Y2 | 20 of 20 cells at 0. |
| Y3–Y9 | **Still pass:**<br>• Y3: 16 of 16.<br>• Y4: 4 of 4.<br>• Y5: 17 routes clean.<br>• Y6: at most one jade fill on all 40 screen checks.<br>• Y7: unchanged.<br>• Y8: amounts champagne.<br>• Y9: 16 of 16. |
| X13 · record returns | Direct and filtered checks pass at 390 and 1440. |
| Moments on 5304 | No GPU timing this round; the scene code is unchanged from build 28, where both moments played once with money still. The headless sweeps above include the moment order pages, apart from F-2. |

### Findings

| ID | Repro and evidence | Fix | Severity |
|---|---|---|---|
| **F-1 (AF3, phone sheet)** · "Grandmaster" crosses the selection border | **Repro:** at 390 × 844, open "Your current rank" from the home hero (or `/games/mobile-legends/boosting/custom`).<br>**What happens:** "Grandmaster" overflows its cell to the right by about 15 px. The selected Epic cell's jade border (the home default) cuts through its last letter. When Grandmaster is selected, its own border cuts "er". At 360 the labels touch ("GrandmasterEpic").<br>**Evidence:** `evidence/af3-row-390-epic-selected.png`, `af3-row-390-grandmaster-selected.png`, `af3-row-360-epic-selected.png`; figures from `focus/af3q.mjs`. | Size the sheet's columns to their content (`repeat(5, auto)` with `justify-content: space-between`; the five labels total about 235 px against 358 px at 390 and 328 px at 360), so each cell and its border contain the whole word. Or centre the label so it spills evenly, and keep the selection border outside the label. F-12 (no hyphen) must still hold. | **P2, blocking** |
| **F-2 (new on build 29)** · order header shifts on load | **Repro:** cold-load `/orders/f188c5f3…0007/help` or `/progress`. In the sweep, 2 of 2 at 1440 (0.026 each, source `order-status-ladder`); in my repro (`focus/ladcls.mjs`), 1 of 60 loads (1024 `/help`, 0.031).<br>**What happens:** about 142–250 ms after load, the header's order steps and mini rail drop out and the emblem rows appear. The ladder shrinks from 200 to 152 px, and "Latest update" moves down 94 px.<br>**Before build 29:** the same views showed 0 of 40 such shifts in rounds 24–25.<br>**Lead (not proven):** AF3 made `.rank-ladder` an inline-size container (`rank-ladder.css:12`). Containment changes how the ladder's width resolves in the order header, and could flip its layout once the stylesheet applies. | Make the order header's first paint use its final ladder layout, or reserve the header's height so the switch doesn't move content. The order CLS budget is 0. | P3 |

### Notes (not fixes)

- **N-1 · AF2:** the Weekly Diamond Pass plate is still a large slab with "In-game item" and a corner glyph, about 370 px tall on a phone. It follows the stated rule, because the pass has no amount or rank. The art director may want the coins glyph centred as the face.
- **N-2 · AF1:** the 768 "9+" pill ends exactly at the rail's inner edge (56 px), so its canvas ring is clipped by 1.6 px. It's invisible on the untinted rail.
- **N-3 · the pause:** suspending the chain for the GPU block caused the interaction exception and the chat-history shift again; the 1440 re-run is the evidence I rely on.

**OBJECT:** F-1 (AF3 in the phone rank sheet) blocks agreement. At 390 "Grandmaster" runs under the selected Epic cell's jade border on the default open state, and at 360 it touches "Epic". AF1, AF2 and AF4 pass, the closing pass is otherwise clean, and F-2 should be fixed but doesn't block on its own.
