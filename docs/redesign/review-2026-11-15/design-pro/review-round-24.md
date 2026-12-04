# design-pro · review round 24 · build 27

26 November 2026. Read-only review of build 27 on 5301–5304 (manifests as in `round-brief-24.md`), host `designpro.localhost`. Fixture state fresh, signed in through the review shortcut.

**Coverage:**
- Playwright Chromium with `--use-angle=metal --enable-gpu`, at 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900.
- Reduced motion both on and off.
- Storefront (19 routes), customer (16), admin (15) and booster (7) at four widths, plus 390 and 1440 under reduced motion: 342 page captures with the fidelity scan, in `r24/cap/` and `r24/cap.jsonl`.
- Targeted probes are `p24a.mjs`–`p24x.mjs`, with their screenshots in `r24/`.
- Disclosures were opened only to read them. Nothing was submitted, and the Review dialog was closed without confirming.
- **No timing was done.** The ≤ 360 ms turn and the "still by 650 ms" checks are A's GPU run 6. I didn't ask for a window.

## Verdict

Most of build 27 works:
- The ladder hero, portal and hub banner are the strongest the site has looked.
- Every fix I raised in round 23 (DP1, DP2, F3, F6) is in.
- The money, jade and status rules hold on every route the sweep reached.

Three P2 defects came with the new work:
- **DP3:** the news tiles repeat every headline and lose their padding.
- **DP4:** the region marker covers the numeral on phone shop plates.
- **DP5:** at 1024 × 768 the rank-up coin waits on the starting rank, beside text that says the goal.

## Part 1 · Re-checks

| Item | Result | Evidence |
|---|---|---|
| AC1 wallet activity amounts | PASS | `p24o`: `/account/wallet` and `/booster/wallet` at 390 and 1440 have 0 amounts outside the money style. |
| AC2 breakdown lines and agreed net | PASS | `p24o`: the customer quote, the admin quote, `/booster/orders/a211eed5` and `/booster/earnings` are clean. |
| AC3 seller discount queue | PASS | `/admin/discounts?tab=requests` is clean at 390 and 1440. |
| AC4 raw admin states | PASS | No "Offer: draft" or "Transfer: standard" on `/admin/submissions/6008cc5b…` or `/admin/orders/2beb26da…`. |
| AC5 case checklist | PASS | `/orders/cdebd876…/help` has no jade text outside actions, and its amounts are champagne. |
| AD1 payment breakdown | PASS | `p24d`, `/orders/fa29eecc…/payment`: at 768, 1024 and 1440 each amount's `top` is within 2 px of its own label's, one row per line. 390 is the same. |
| DP1 false "Selections changed" | PASS | `p24a`: no notice on a fresh load of `/packages/legend_to_mythic` at four widths, signed in or out. The configurator is also clean on a fresh load (`p24c`).<br>Note: without a coupon the package page no longer renders the selection summary (F-04), so the notice can't appear there at all. An edit after Review order showed nothing (`p24b`), which is correct for that layout. |
| DP2 jade status chips and "New" | PASS | `p24d`: "In queue", "In progress", "Submitted", "Quoted" and "Completed" are body text with the `--line-control` border on a neutral fill. "New" is muted grey (`r24/rankup-1440.png`, `r24/moment-paid-1440.png`). |
| F-02 tab underline | PASS | 2 px jade underline, no pill, on customer, admin and booster records (`r24/order-cdebd876-1440-top.png`, `r24/cap/b-order-1440.jpg`). |
| F-03 one tracker | PASS | No "1 Choose … 4 Pay" on any order record at four widths. |
| F-04 package composition | PASS, with the known gap | `p24w`: h1 in the left column; `.package-buy` is sticky (top 222 → 136 after scrolling); "Review order" is the only filled primary at 1024 and 1440 (`r24/package-1440.png`). The From/To rows in place of the 80 px ladder are acceptable at this size. |
| F-05 FAQ per service | PASS | `p24g`: no FAQ on shop, accounts or news. The boosting list and hub keep it. |
| F-07 admin rail | PASS | The rail is untinted and its divider runs to the footer, with no stray band (`r24/cap/a-overview-1440-full.jpg`). |
| F-08 admin tiles | PASS (fixture note) | Labels wrap to two lines, state first.<br>The five tiles all read "Processing · customer withdrawals" only because the fixture sends states `succeeded`, `running`, `failed` and `queued`. The backend sends `pending` or `processing` (`operations/wallet.go:34`), and the code maps everything that isn't `pending` to "Processing". Real data gives at most four distinct tiles. This is a fixture artefact for B, not a product fault. |
| F-16 rail badges at 768 | FAIL (P3) | See DP6. The single-digit badge is right; the two-digit one wraps. |
| P-1 ladder hero | PASS | `p24e`:<br>• `[data-hero-pair]` exists at 1440 and 1024 only. Now/Goal boxes are 128/160 and 96/120, and the pair has `aria-hidden="true"`.<br>• Two `canvas.rank-medallion` render inside the pair with motion on, and 0 under reduced motion.<br>• "Build this climb" bottom is 592 at 1440 × 900.<br>• Changing the track's Goal to Mythical Honor updates the pair label in the same read (`p24t`).<br>• An invalid goal can't be picked on the hero track (Elite is `aria-disabled`), so the dashed state isn't reachable there.<br>• The instant stroke switch is acceptable. |
| P-2 tile language | FAIL (P2) | Plates are 4:3 (1.33) on `--surface-2` with no jade ring on every list, and shop and account cards have no picture `img` apart from flags and emblems (`p24h`). But see DP3 (news), DP4 (shop on phones) and DP7 (package grid). |
| P-3 rank-up | FAIL (P2) | Correct at 1440, 1366 × 768, 1280 × 800, 768 and 390, and under reduced motion:<br>• "Mythic ★0" is read from the order;<br>• the block holds no amount and no jade text;<br>• one canvas renders on the first view only, and the reload has none (`p24j`, `p24k`).<br>At 1024 × 768 it holds the wrong face and repeats on every view; see DP5. |
| P-4 portal | PASS | `.home-portal` is 480 × 480 at 1440 and 360 × 360 at 1024, with radius 28 px, and absent at 768 and 390.<br>The AVIF source plus WebP `img` pick the 960 file at DPR 2 (`p24f`). `loading="eager"`, `fetchpriority="low"`.<br>The rim break sits at the top-right corner (`r24/portal-tr.png`), and the Now emblem crosses the bottom-left edge (`r24/portal-1440-2x.png`). |
| P-5 hub banner | PASS | `p24g`: ratio 2.333 at every width, radius 12 px, right of the h1 at ≥ 1024 and above it below that. No thumbnail in the header. The first service row's top is 758 at 1440 × 900.<br>Note: the lead is `display: none` at 390 (the shipped 04 §4 rule) although P-5's 390 row lists it. I'd keep the shipped rule. |
| P-6 section rhythm | PASS | `/`: sunken, canvas, sunken, canvas, sunken, canvas after the hero at all four widths. Padding is 48/64/96, and each band is full width (`p24e`). |
| Money, jade and motion | PASS | The 342-capture sweep has 0 amounts out of the money style, no champagne on non-money (only the split "USD" code span), no stray jade text, no overflow and no console errors except the intended 404. Nothing moves near money. The rank-up block has no amount. The moment writes its flag once at 1440, 1366 and 1280. |

## Part 2 · New findings

### DP3 · P2 · News tiles repeat the headline and lose their padding

**Repro:** `/games/mobile-legends/news`, any width (`p24x`, `r24/cap/news-1440-full.jpg`, `r24/cap/news-390-full.jpg`).

- **Every card prints its headline twice, one above the other:** in the plate, then again as the card title directly under it (`dup: true` on all four cards at all four widths). The shop plate restating "55 / Diamonds" over "55 Diamonds · Global" reads as a picture and a caption. The news plate is the same sentence twice.
- **The copy has no inset.** The card keeps its 1 px bordered frame, but the title and meta sit 1 px from the left and right borders (`titleInset: 1` everywhere). "Best junglers for the Legend to Mythic climb" runs into the right border at 1440.
- **The lead layout doesn't suit an empty plate.**
  - At 1440 × 900 the lead "Patch notes" plate is 868 × 650. Its first screen shows only the word "Patch notes" and an icon above a 506 px empty box; the headline is below the fold.
  - The Guides card beside it stretches to 732 px, with 414 px of empty frame under its meta (361 px at 1024).
  - Row 2 then leaves its third column empty.

**Fix (smallest):**
- For news plates, show only the category word and the glyph in the plate, not the headline. Or drop the separate title and let the plate's headline be the link.
- Give the copy block the card's padding (`--space-4`), or remove the card frame so the copy aligns with the plate's edge, as shop and account cards do.
- Without a cover, let the lead card use the normal tile size (`align-items: start` and no lead span) until a cover exists. B already listed "news grid keeps its lead layout" as a limit; this is what it costs on screen.

### DP4 · P2 · Region marker covers the numeral on phone shop plates

**Repro:** `/games/mobile-legends/shop` at 390 × 844 (`p24i`, `r24/shop-tile-1412-390.png`).

- The shop is two columns at 390, with plates 173 × 130 px.
- The 24 px flag or globe marker overlaps the top of the amount numeral on "275", "514", "1412" and "2195": 110–323 px² of overlap.
- At 360 every amount plate collides, up to 599 px².
- The "1" of "1412" is half hidden.
- Pass plates also clip their name to "Weekly Diamond…".
- 768 and wider are clean.

**Fix:** P-2's grid is one column at 390 (`proposals-spec.md` P-2 §2); the shop is the only list at two. One column gives 358 × 268 plates and fixes both the overlap and the clipped names. If two columns are kept on purpose, cap the numeral so the marker row is clear: for example `font-size: min(…, 22cqi)` with the numeral placed below a `--space-8` marker band.

### DP5 · P2 · At 1024 × 768 the rank-up coin waits on the starting rank, and the moment repeats

**Repro (5304):**
1. Open `/orders/f188c5f3-0de7-4000-8000-000000000007/progress` at 1024 × 768 with motion on, after clearing `playora.moment.*`.
2. Don't scroll.

**Evidence:** `p24l`, `r24/rankup-1024-768.png`.

- The coin canvas mounts (`data-medallion="ready"`) and shows the **Legend** face. Beside it, the text reads "Mythic ★0 · Your order is finished."
- It stays that way. The fill's seen target is the From/To rows at y 616–816, which aren't fully in view at this height, so the moment never starts and the coin never turns.
- No played flag is written, so every reload mounts a canvas again and shows the same mismatch (`p24k`: canvas 1 after two reloads, flag absent).
- After scrolling 250 px, the turn plays and the flag is written.
- 1366 × 768, 1280 × 800 and 1440 × 900 are fine, because the desktop ladder row is short enough to be in view.

**Why it matters:** the one celebratory moment shows the wrong rank as a still, on one of the four review viewports (landscape tablet), until the buyer happens to scroll.

**Fix:**
- Start P-3 when the rank-up block itself is in view, and let the 600 ms fill run from the same t = 0 even if the fill's rows are partly below the fold. The coin is the moment's subject.
- Or keep the 2D **goal** emblem until the moment actually starts, and mount the coin on its starting face only then.
- Either way, the spec's "when the card is first in view" should mean the emblem block.

### DP6 · P3 · The two-digit rail badge wraps at 768 (F-16)

**Repro:** `/admin` at 768 × 1024, collapsed rail, Discounts item, "12 seller requests waiting" (`r24/admin-rail-768-3x.png`).

The "1" sits in the 16 px pill and the "2" drops below it, outside the pill. The single-digit Activity badge is correct.

**Fix:** `white-space: nowrap` on `.admin-sidebar .admin-rail-count` (`admin/shell.css:559`). The absolute box only has about 14 px of room at that inset.

### DP7 · P3 · The package grid is three across while other lists are four, so four packages leave an orphan

**Repro:** `/games/mobile-legends/boosting` at 1440 (`r24/cap/boosting-1440-full.jpg`, `p24h`).

`.package-tiles.service-tiles` keeps R-040's `repeat(3, …)` at ≥ 1024, and it wins over `.plate-grid`. The four fixture packages render 3 + 1, with two empty columns. Shop and accounts use the P-2 grid (four across at 1440).

**Fix:** let `plate-grid` govern packages too, as P-2 says "same for every list". Or, if R-040's three is still wanted, the coordinator records which rule wins.

## Notes (not blocking)

- **Shop plates restate the card title.** "Weekly Diamond Pass" sits in the plate and again in "Weekly Diamond Pass · Global". That's the spec's design, and the numeral plates read well. It becomes a problem only on news (DP3).
- **The hub lead is hidden at 390** (shipped rule) while P-5's table lists it. I'd keep it hidden, and DESIGN.md should say so in the rewrite.
- **The portal rim break is subtle:** a 5.4° gap, visible at 2× only. That's per spec. If the owner wants the "cut O" to read, it needs a wider gap.
- **The admin overview fixture** sends withdrawal states the backend never produces. That's why five tiles share one label (F-08 row above).
- **Known gaps I accept:** F-04's From/To rows, the instant P-1 stroke, and P-4 having no no-climb variant (not reachable).

## Verdict line

**OBJECT:** DP3 (news tiles, P2), DP4 (phone shop plate overlap, P2) and DP5 (rank-up at 1024 × 768, P2). DP6 and DP7 (P3) should be fixed in the same pass, but they don't block.
