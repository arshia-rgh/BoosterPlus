# Design Taste · round 24 · build 27

**OBJECT** on F-04 / AE4 (P3) and on AE2, AE5, AE6, AE7 and AE11. The coordinator has placed all six in build 28 (`round-24-fixes.md`).

The owner-adopted proposals are well built:
- P-1, P-2, P-4, P-5 and P-6 pass at four widths.
- P-3 passes at 1440 × 900.
- AC1–AC5, AD1, DP1, DP2, F-02, F-03 and F-05 pass.
- The closing pass found no regression in the customer, staff, admin or booster journeys.

What blocks AGREE:
- **F-04:** the package page shows two jade primaries on phones and tablets.
- **AE11:** the rank-up coin shows the starting rank on screen at 1024 × 768 and turns off-screen.
- **AE2, AE5, AE6 and AE7:** four P3 items: the rail badge, and three class items found by this round's widened sweep.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost` and fixtures 8100/8101 (`/healthz` 200). The served manifests match the brief:
  - storefront and moments `manifest-a6eb4217` / `root-BQIR2BCy`;
  - admin `manifest-bbed0ea0` / `root-DFEm-UX0`;
  - booster `manifest-c9762198` / `root-DnEU6Xm3`.
- **Sessions:** fresh sign-ins as Maya, owner and Kairo.
- **Browsers:**
  - 2D: headless Chromium 153 with `--disable-gpu`.
  - Motion: run in my GPU window (09:01–09:12) on `ANGLE Metal, Apple M4 Pro`.
- **Fixture safety:** every check aborted non-GET requests.
- **Pauses:** I paused for every other reviewer's GPU window. The cold-load lane was stopped for A's window and rerun from the start afterwards.
- **Evidence:**
  - drivers in `measurements/r24-*.mjs`, including my own build-27 item checks in [r24-items.mjs](measurements/r24-items.mjs) and the GPU run in [r24-rankup.mjs](measurements/r24-rankup.mjs);
  - outputs in `r24/`.
- **How I counted results:** my item drivers needed fixes during the round. One read colours before the page loaded, and one used old package link paths. Every FAIL they raised was confirmed by a direct probe or a screenshot before I counted or reported it.

## Part 1 · Re-checks

### AC1–AC5 (build 26)

| Item | Verdict | Observation |
| --- | --- | --- |
| AC1 · Wallet activity deltas | **PASS** | On `/account/wallet` and `/booster/wallet` at four widths, with "Recent balance activity" open: 0 standalone amounts outside the money style (booster: 23 amounts per width). |
| AC2 · Quote breakdown lines | **PASS** | On customer `208636ff`, `fa29eecc` and `2beb26da`, and admin `3cd72184` Quote and `cdebd876` History, at four widths: every line amount is champagne and tabular. |
| AC3 · Seller-requests queue | **PASS** | On `/admin/discounts?tab=requests` at four widths: all 20 amounts are money style. |
| AC4 · Offer and Transfer states | **PASS** | On `/admin/submissions/6008cc5b…` and `e6aeee9b…`, and on every section of `/admin/orders/2beb26da…`: no `Offer: draft` or `Transfer: standard` raw key at four widths. |
| AC5 · Case checklist | **PASS** | On `/admin/orders/1b7f17f9…?section=payment` at four widths: done rows show a muted `check-circle` with a neutral word, no status text is jade, and every amount ("USD 48.00", "USD 10.00", "Paid USD 36.00") sits in a `.money` span. [capture](r24/ac5-checklist-1440.png) |

### Build-27 fixes

| Item | Verdict | Observation |
| --- | --- | --- |
| AD1 · Payment breakdown | **PASS** | On `/orders/fa29eecc…/payment` at four widths, each amount's top is its label's top −2 px, on one row per line, and money style. "Amount due" follows the rule. The wallet-check expiry no longer shows. [1024](r24/ad1-1024.png) |
| DP1 · False "Selections changed" | **PASS** | All four package pages at four widths: no notice on a fresh load. I didn't test the "after an edit following a check" half, because the check posts to the fixture. |
| DP2 · Jade status chips | **PASS** for the named chips | The "Latest update" chips "In progress" and "Completed" are neutral outlines, and "New" is neutral, on all 12 Maya records at four widths. My widened jade sweep found two more jade-on-state uses (AE6 and AE7 below). |
| F-02 · Selected tab | **PASS** | On 12 records at four widths, the selected section tab is `--text` at weight 600 with the 2 px jade underline, never a filled pill. |
| F-03 · Purchase stepper | **PASS** | No "1 Choose …" stepper on any record. Only the order tracker remains. |
| F-04 · Package composition | **FAIL (P3)** | Passes at 1024 and 1440: the h1 is in the left column, the price card is sticky on the right (`fixed-receipt package-buy`, `position: sticky`), and "Review order" is the only primary. Fails at 390 and 768; see F-04 below. |
| F-05 · FAQ by service | **PASS** | The FAQ shows on the hub, `/boosting` and `/how-it-works`, and is absent on shop, accounts and news, at 390 and 1440. |
| F-07 · Admin rail | **PASS** | At 768 and 1440 the rail divider runs to the footer, with no stray band above it. |
| F-08 · Overview tiles | **PASS** | Tile labels wrap to two lines with the state first, and nothing truncates. The five identical "Processing · customer withdrawals" tiles come from the fixture's generic rows: any state other than "pending" reads Processing, and any portal other than "booster" reads customer. That is a fixture artefact, not a defect. |
| F-16 · Rail badges | **FAIL (P3), AE2** | One-digit badges sit on the icon's corner (18% overlap). The two-digit Discounts "12" wraps inside its 20 × 16 badge (scrollHeight 30), showing a ringed "1" with a bare "2" under it at 768. [zoom](r24/f16-768-zoom.png) |

### Proposals P-1 to P-6

| Item | Verdict | Observation |
| --- | --- | --- |
| P-1 · Ladder hero | **PASS** | **Pair:** one `aria-hidden` `[data-hero-pair]` at 1440 × 900 (boxes 128/160) and at 1024 × 768 (96/120); none is visible at 768 or 390.<br>**Track to pair:** choosing a new Goal on the track updates the pair's label in the next animation frame.<br>**Invalid goal:** the stroke turns 2 px dashed `--warning`.<br>**First screen:** "Build this climb" ends at 592 (1440) and 530 (1024). Cold-load CLS is 0.<br>**GPU:** exactly two `canvas.rank-medallion`, both in the pair; a Goal change turns its coin once in 349–350 ms. Reduced motion (both settings), 768 and 390 have 0 canvases.<br>[1440](r24/p1-home-1440.png) · [invalid at 1024](r24/p1-invalid-1024.png) |
| P-2 · Tile language | **PASS** | On shop, boosting, accounts and news lists and the highlight rows, at four widths: every plate is 4:3 ± 1% on `--surface-2` with no jade rim. No list-tile picture except flags and emblems, no repeated image, and no dead column at ≥ 1024. Every numeral is tabular, and no plate text is champagne. [shop at 1440](r24/p2-shop-1440-top.png) |
| P-3 · Rank-up | **FAIL (P2), AE11** | **Static block:** 96/120/160 at 390/768/≥ 1024. "Mythic ★0" matches the order's target, and the card holds no amount.<br>**Gating:** only completed boost `f188c5f3` shows the block. The completed shop order (`54cdc1db`), the account order (`2beb26da`) and the cancelled/refunded boost (`1b7f17f9`) don't.<br>**At 1440 × 900 (GPU):** one canvas over the 144 px emblem in the 160 px box. The turn takes 351.3 ms and starts 0 ms after `data-moment-seen`. The fill ends at 620 ms, and nothing is running at 650. On reload: no canvas, no replay, no scene code.<br>**Reduced motion:** at 1440 and 1024 under both settings, a 2D emblem and 0 canvases.<br>**Fails at 1024 × 768:** see AE11 below. |
| P-4 · Portal | **PASS** | **Size:** 480 × 480 at 1440 and 360 × 360 at 1024, with radius 28 px. Absent at 768 and 390.<br>**Markup:** AVIF `source` plus WebP `img`, the shipped pattern; `alt=""`, `loading="eager"`, `fetchpriority="low"`.<br>**Paint:** LCP is `#home-title`; CLS is 0.<br>**Pair:** the Now box crosses the portal's bottom-left edge. Labels sit on an `rgb(6 17 13 / .82)` backing.<br>**Image blocked:** `[data-failed]`, with CLS 0 and the pair still in front. [blocked at 1440](r24/p4-blocked-1440.png) |
| P-5 · Hub banner | **PASS** | **Banner:** ratio 2.333 at four widths, radius 12 px, and the §5.5 rim on `::after`. It sits right of the h1 at ≥ 1024 and above it at 768 and 390.<br>**Thumbnail:** none in the hub header; `/games` still has one.<br>**First screen:** the first service card's top is 758 at 1440 × 900.<br>**CLS** 0.0003–0.0005 (see note 3). [1440](r24/p5-hub-1440.png) · [390](r24/p5-hub-390.png) |
| P-6 · Section rhythm | **PASS** | **Home** at four widths: sunken, canvas, sunken, canvas, sunken, canvas. Padding is 48/64/96 px, every band is full bleed with content on `.wrap`, and the last band is canvas.<br>**Hub:** sunken, canvas, canvas (the last two share canvas, as specified).<br>**Ledger routes** (`/orders`, `/account/wallet`, `/booster`, `/admin`): no bands.<br>**Empty scenario** (`scenario=empty`, own context): featured offers and reviews drop out, and the home bands re-alternate sunken, canvas, sunken, canvas at four widths, never two sunken bands together; the hub stays sunken, canvas, canvas. |

### Money, jade and motion rules on the new surfaces

- **Money:**
  - No plate, portal, banner or rank-up text is champagne.
  - Money stays still in every moment frame.
  - The rank-up card holds no amount.
- **Jade:** used only for actions, selection and the progress fills (D17), except AE6 and AE7 below.
- **Motion:**
  - The rank-up is still by 607–620 ms.
  - The coin turns in 338–351 ms, under the ≤ 360 ms limit.
  - It plays once, with a 2D still under reduced motion.
  - The hero has no entrance motion.

## Part 2 · Findings

All were reported early. The coordinator logged them in `round-24-fixes.md` as build-28 required fixes, under these IDs.

### F-04 / AE4 (P3) · Two primaries on the package page at 390 and 768

- **Repro:** `/games/mobile-legends/packages/package_1` (or `epic_to_legend`) at 390 × 844 or 768 × 1024. Scroll until "Review order" is mid-screen.
- **What shows:** the fixed `.package-action-bar` (price plus a jade "Continue") is visible together with the form's jade "Review order". Its "Continue" only jumps to the form, which is already in view.
- **Cause:** the bar hides only while the price card is in view (`data-covered`).
- **Fix:** also cover the bar while the form's submit row is in view, or make the bar's Continue secondary.
- **Evidence:** [capture](r24/f04-both-package_1-390.png).

### AE11 (P2) · The rank-up coin shows the starting rank on screen, then turns off-screen

The coordinator merged my report into design-pro's AE11.

- **Repro:** `/orders/f188c5f3-0de7-4000-8000-000000000007/progress` at **1024 × 768**, with the moment flag cleared.
- **What shows:** the coin is fully in view (y 299–459) but rests on the **Legend** face beside "Mythic ★0" ([capture](r24/rankup-unseen-1024x768.png)).
- **Why:** the moment counts as seen only when the From/To rows enter the view, and their top is at 808, below the fold. When the visitor scrolls them in, the coin turns in 338 ms while it is off the top of the screen ([capture](r24/rankup-1024-650.png)). At 1440 × 700 it only just passes (rows at 666).
- **Spec:** P-3 says the coin turns "when the card is first in view".
- **Fix:** mark the moment seen when the `.rank-up` block itself is in view, or show the goal face still when the turn can't play in view.

### AE2 (P3) · F-16 two-digit rail badge

See the F-16 row above.
- **Fix:** `white-space: nowrap` on `.admin-rail-count`, with a pill that grows to fit.

### AE5 (P3) · "·" at a line start on account tiles

New on build 27, caused by P-2's narrower tiles.
- **Repro:** `/games/mobile-legends/accounts` and `/accounts` at 1440, four across at about 310 px.
- **What shows:** the titles break as "Mythical Glory 60★ / · 4 Legend skins" and "Legend I account / · starter collection". On build 25 these routes had 0 line-start dots.
- **Fix:** a no-break space before " ·" in titles, or the shared separator handling.
- **Evidence:** [capture](r24/sweep-accounts-1440.png).

### AE6 (P3) · Jade as a status colour on the order timeline

Pre-existing; the same class as DP2.
- **Cause:** `orders/order-workspace.css:566`, `.order-timeline li[data-status] { border-left-color: var(--action) }`.
- **Repro:** every "Status changed: …" entry in customer and admin History.
- **Evidence:** [capture](r24/sweep-timeline-1440.png).

### AE7 (P3) · Jade on the "Shown" chip

Pre-existing; the same class.
- **Cause:** `resale/wanted-admin.css:101`, `.wanted-chip[data-state="shown"] { border-color: var(--action) }` on `/admin/wanted-accounts`.

### Closing pass

- **Public:**
  - Sweep, flows and states passed at four widths with exit 0.
  - Regressions passed at 1024. At 390, 768 and 1440 they stopped only at `rank-error-edits`, my driver's X14 timing artefact (round 21 note 2). A fresh probe shows the product moving focus to the rank message in 7–22 ms at every width.
- **Customer:**
  - W1 money dialog, workspace and identity: 0 failures at four widths.
  - W3: the same 4 known Maya chat-selector mismatches per width as round 22.
- **Staff groups:** admin, booster and returns raised exactly the same known exceptions as rounds 21–22. Race raised 2 fewer.
- **Staff sweeps:** admin 104 rows and booster 21 rows at each of four widths, with 0 failures and 0 harness errors. This closes round 22's "not covered".
- **Widened class sweep** (all disclosures open; amounts, champagne, jade text, jade borders and fills, raw keys after "·", "|" and ":", and dots), 128 routes at 390 and 1440, including the new public surfaces:
  - **Findings:** AE5, AE6 and AE7 above.
  - **Not findings:**
    - "Made up of USD 15.00 cash." is running text.
    - The struck "was" prices on home, hub and `/orders` are deliberately muted.
    - "Merchant configuration: pending · …" is an authored sentence.
    - "Mythic account · draft" is a fixture title.
    - The order-tracker and ladder fills are D17 progress fills.
  - No overflow.
- **Cold loads, Y1, Y2 and the 109-route dots pass:**
  - **Cold loads:** 400 (100 routes × 4 widths, including the new home, hub, plate-list and package routes), all at or under 0.01, with no overflow and no page errors. Every public route measured 0. The highest is the support conversation at 1440 with 0.0088 (round 21: 0.0013), where a `button compact secondary` moves 198 → 740 px as the thread loads (note 6).
  - **Y2:** supplier-page cold loads have 0 CLS at four widths, for owner and admin.
  - **Y1:** package, custom, shop and account review dialogs × 4 widths × 3 motion settings. The total and the dialog never moved from the first visible frame (34 frames each).
  - **"·" at 390:** none of 109 routes has a line-start "·". The 22 routes with dots have them only at line ends. AE5 shows only at 1440, from the narrower tiles.

## Notes

1. **P-1 coins and emblem art:** in the invalid-goal capture at 1024, the Mythical Immortal emblem is drawn larger than its 96 px box, because that family's art includes wings. It doesn't overlap the h1 or the track, so I don't fail it.
2. **Hub lead on phones:** the 390 hub shows no lead under the h1. That predates P-5 (04 §4, "Phones drop the lead"), so it isn't a P-5 miss.
3. **Hub CLS:**
   - Cold-load CLS on the hub is 0.0003–0.0005 at 1024 and 1440 in my P-5 runs. One probe recorded 0.003, from the Boosting service-row text growing 60 → 86 px about 84 ms after navigation, probably a font swap.
   - That is far under my 0.01 bar but above P-5's "CLS is 0" acceptance.
   - It comes from the service rows, not from the banner, whose box is fixed.
4. **F-04's known gap** (From/To rows instead of the 80 px ladder object) and **P-1's instant stroke** are judged acceptable: both read clearly and nothing moves near money.
5. **Unchanged from round 21:** the support "All conversations" link and the discount editor's "Cancel" are still second links.
6. **Support conversation shift:** the 1440 cold load of `/support/e8c451fd…` shifts 0.0088 as a secondary button moves down while the thread renders. It is under my 0.01 bar, so I note it rather than fail it; reserving the thread's height would remove it.

## Not covered

- **DP1's second half** (the notice after an edit following a check): the check posts to the fixture.
- **Owner checks:** physical devices, a screen reader and natural trackpad scrolling.

**OBJECT**: F-04 / AE4 (P3: two jade primaries on the package page at 390 and 768) and the build-28 required fixes AE11 (P2: the rank-up coin shows the starting rank and turns off-screen at 1024 × 768), AE2 (two-digit rail badge), AE5 (line-start "·" on account tiles), AE6 (jade timeline status rule) and AE7 (jade "Shown" chip).
