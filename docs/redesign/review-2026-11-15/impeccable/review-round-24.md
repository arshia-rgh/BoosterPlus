# Round 24 · impeccable · build 27

**Build checked:** 5301 and 5304 `manifest-a6eb4217` (root CSS `root-BQIR2BCy`), 5302 `manifest-bbed0ea0`, 5303 `manifest-c9762198`, read from the served HTML on 26 November 2026 from 07:57 Tehran time. Fixture state fresh; signed in again as maya, owner and booster on my own host `impeccable.localhost`.

**Method:**
- Headless Chromium 153 at 390×844, 768×1024, 1024×768 and 1440×900, all at DPR 2.
- Every non-GET request is aborted. The one exception is DP1's edit-after-check test, which allows only `POST …/validate` (a read-only validation).
- Motion evidence is labelled "headless GPU (checks passed)", with the renderer string. It runs only in the coordinator's GPU window.
- Evidence: `impeccable/r24-evidence/`. Acceptance probes are `p24.mjs` (`p24/results.jsonl` and screenshots), `admin24.mjs`, `pair-mirror.mjs`, `portal-net.mjs`, `news-card.mjs`, `badge.mjs`, `ac-shots.mjs`, `ac5.mjs`, `dp1.mjs`, `axe24.mjs` and `anims.mjs`. The class sweep is `sweep.mjs` (`sweep-*/results.jsonl`), and the closing pass is `run24.sh` (`logs/`).

## Part 1 · Re-checks

### Round-22 fixes (build 26), at four widths

| Item | Verdict | Evidence |
|---|---|---|
| AC1 wallet activity amounts | **PASS** | Customer, booster and admin person wallets: every row's amount is champagne and tabular, and "cash", "spending credit" and "withdrawal hold" stay neutral (`ac-shots.mjs`). The class sweep finds 0 off-style amounts on the three wallets at four widths. |
| AC2 breakdown lines | **PASS** | "Account price: USD 100.00" and "Buyer fee (5%): USD 5.00": only the amount is champagne. The booster's "USD 24.00 agreed net for this assignment share" is champagne on the amount only. The admin quote and history sections show 0 sweep hits. |
| AC3 seller discount queue | **PASS** | `/admin/discounts?tab=requests`: 20 amounts per width, 0 not in the money style, at 390, 768, 1024 and 1440. |
| AC4 raw admin states | **PASS** | No `Offer: draft/published` on either submission, and no `Transfer: standard` on any `2beb26da` section (admin sweep plus admin order-section sweep). |
| AC5 case checklist | **PASS** (as ruled) | `/admin/orders/60860a64…?section=payment` at four widths: "Done" and "Paid" are body text with a neutral `--text-muted` icon, "USD 36.00" is champagne, and there is no jade (`ac5.mjs`). |

### Build-27 fixes

| Item | Verdict | Evidence |
|---|---|---|
| AD1 payment breakdown | **PASS** | `/orders/fa29eecc…0011/payment` at four widths: each amount's top is within 2 px of its own label's top, sits right of its label, and is champagne. "Amount due" is set apart under a rule (`p24/ad1-*.png`). |
| DP1 false "Selections changed" | **PASS** | No notice on a fresh load of a package page at four widths. Since F-04, the package page renders the summary, and with it the notice, only after a coupon prices the package. The "edit after a check" half therefore belongs to the custom boost, which needs a full climb before Continue enables. I did not reproduce that half; B's acceptance (8/8) and the unit test cover it. |
| DP2 status chips | **PASS** | "In queue → In progress" and "In progress → Completed" chips are neutral text with a neutral border. "New" is neutral. No jade chips on 3 orders at four widths. |
| F-02 tab underline | **PASS** | The selected record tab is `--text` at weight 600 with a 2 px jade underline and no fill (customer record, screenshots at 1440). |
| F-03 one tracker | **PASS** | No "1 Choose … 4 Pay" stepper on any order record. Only the Ordered, Paid, In progress and Done tracker remains. |
| F-04 package composition | **PASS** (known gap) | At ≥ 1024: h1 in the left column, a sticky price card on the right, "Continue" secondary, "Review order" the one primary, and the delivery form under "What's included". The climb is still the From/To rows (known gap). |
| F-05 FAQ | **PASS** | The FAQ shows on the hub and on boosting; none on shop, accounts or news at four widths. |
| F-07 admin rail | **PASS** | The rail divider runs from the header to the footer at 768 and 1440, with no band above the footer. |
| F-08 overview tiles | **PASS** | The state leads ("Processing · customer withdrawals"), titles wrap to two lines, and nothing truncates mid-label. The five identical withdrawal titles are fixture data, as ruled in round 22. |
| F-16 collapsed-rail badges | **FAIL, AE2 (P2)** | At 768 the "12" badge on Discounts wraps: "1" inside the amber pill, "2" below it. See AE2. |

### Owner-adopted proposals

| Item | Verdict | Evidence |
|---|---|---|
| P-1 ladder hero | **PASS** (GPU: 2 coins in the pair, mounted after LCP; 0 under reduced motion) | 1. One `[data-hero-pair]`; boxes 128/160 at 1440 and 96/120 at 1024, exact. At 768 and 390 the pair is `display: none`. 2. Changing Goal on the track updates the pair's emblem and label in the next frame; the pair is `aria-hidden="true"`; axe 0 violations. An invalid goal turns the stroke into a 6 px dashed `--warning` line with a neutral goal. 4. "Build this climb" ends at 592 (1440×900) and 530 (1024×768). CLS on a cold load is 0 at 390, 1024 and 1440 and 0.001 at 768. LCP is `#home-title` at all four widths. |
| P-2 tile language | **FAIL, AE3 (P2)** | Shop, boosting and accounts plates pass: 4:3 within 1%, `--surface-2`, no jade rim, no champagne, tabular numerals, no card photos apart from flags and rank emblems, CLS 0. News cards without a cover are broken (AE3). Notes AE4 and AE6. |
| P-3 rank-up moment | **PASS** (turn 337 ms at 1440 and 347 ms at 1024; still by 650 ms; plays once; note AE7) | `f188c5f3` on 5304: 2D emblem at 96/120/160 px, rank "Mythic ★0" from the order's target, no amount in the card. Under reduced motion: no canvas and 0 animations. The ladder fill and step check end at 600 ms. Absent on completed shop (`54cdc1db`) and account (`2beb26da`) orders, and on `60860a64` (a custom boost with a case payment), consistent with the D9/D17 gates. |
| P-4 home portal | **FAIL, AE1 (P2)** | At 1440: 480×480, 28 px radius, AVIF source with a WebP `img`, Now emblem crossing the bottom-left edge, labels at 11.3:1 or better at the 99th percentile. Blocked image: `[data-failed]`, size held, CLS 0. But the 122 KB plate downloads at 390 and 768, where the portal is hidden (AE1). |
| P-5 hub banner | **PASS** | Ratio 2.333 at four widths, 12 px radius, the §5.5 rim; right of the h1 at 1024 and 1440, above it at 768 and 390. No thumbnail in the hub header; one on `/games`. The first service row's top is 758 at 1440×900. |
| P-6 section rhythm | **PASS** | Home at four widths: after the hero, sunken, canvas, sunken, canvas, sunken, canvas, ending on canvas. Padding 48/64/96/96. Full bleed, with content on the `.wrap` edge. `scenario=empty`: sunken, canvas, sunken, canvas, with no adjacent sunken bands. |

### Money, jade and motion rules on the new surfaces

- **Champagne only for money:** **PASS.**
  - No plate text is champagne on any tile at four widths.
  - The P-3 card holds no amount.
  - The portal labels and the pair are `--text`.
  - The class sweep finds no champagne on non-money text other than the known fixture strings ("12500 USD").
- **Jade only for actions and selection:** **PASS.**
  - The pair stroke is the selected climb, the rank-up ring is the reached goal (as specified), and the tab underline is selection.
  - No jade status chip or done-status text remains.
  - The only jade text the sweep finds is the existing ✓ and "Ready ✓" marks from round 22.
- **Nothing moving near money; under 600 ms; a still under reduced motion; plays once:** **PASS** for everything except the timing.
  - Under reduced motion: no canvas on the hero or the record, and 0 running animations.
  - The ladder fill and step check finish at 600 ms.
  - The only animation still running is the header's scroll-linked `header-edge`, a scroll timeline, not motion.
  - The turn takes 337–347 ms, the moment plays once, and a reload plays nothing (GPU section below).

## Part 2 · Closing whole-product pass

### Findings

**AE1 · P-4 plate downloads on phones and tablets (P2, FAIL).** Reported at about 08:00.
- **Repro:** cold load of `/` on 5301 at 390×844 and 768×1024, DPR 2. The pair (and the portal in it) is `display: none`, yet `mlbb-plate-960.avif` returns 200 with 122,151 B at both widths.
- **Cause:** `home/portal.tsx` renders `<img loading="eager">` at every width, and CSS hides only an ancestor. `sizes` picks the 960 file at DPR 2.
- **Fix:** gate the image on ≥ 1024 with `media` on the sources and a fallback that doesn't fetch, or use `loading="lazy"`: a lazy image inside a hidden ancestor never loads, and at ≥ 1024 the portal is in the first viewport.
- **Acceptance:** at 390 and 768, no `/artwork/portal/` request; at 1024 and 1440, unchanged.
- **Evidence:** `portal-net.mjs`.

**AE2 · Collapsed-rail count badge wraps (P2, F-16 FAIL).** Reported at about 08:05.
- **Repro:** 5302 `/admin` as owner, 768×1024. On the Discounts item, `.admin-rail-count` "12" is 20×16 with `white-space: normal`. "1" renders inside the amber pill and "2" below it, so the rail reads "1". The accessible name ("12 seller requests waiting") is correct.
- **Fix:** `white-space: nowrap`, a 16 px minimum width and inline padding so the pill grows.
- **Acceptance:** "12" and "99+" render on one line inside the pill at 768.
- **Evidence:** `p24/f16-768.png`, `badge.mjs`.

**AE3 · News cards without a cover are broken (P2, P-2 FAIL).** Reported at about 08:12.
- **Where:** `/games/mobile-legends/news` and an article's "More news", at every width.
- **What's wrong:**
  - Every headline prints twice: on the plate and again as the card title under it (4 of 4 cards).
  - The title and meta sit 1 px from the card's 1 px border, with no inset, on a darker band than the plate.
  - At 1440 the lead layout stretches the second card to 732 px: a 317 px plate, then 414 px of empty card.
- **Fix:** one visible headline (keep the h3 for semantics). Inset the copy like the shop and account tiles, or drop the outer border. Stop the lead grid stretching sibling cards.
- **Acceptance:** at four widths, each headline shows once, the copy inset matches the other tiles, and no card has an empty band taller than its copy.
- **Evidence:** `p24/tiles-news-*.png`, `p24/article-more-1440.png`, `news-card.mjs`.

**Notes (P3, not blocking):**
- **AE4 · Orphan tiles.** Boosting and news cap at 3 columns at 1440 (the spec allows 4), so 4 tiles leave one tile alone on a second row with two empty columns. Accounts at 1024 is 5 tiles in 3 columns. P-2 acceptance 4 is about rows with fewer items than columns. With 4 across at 1440, boosting and news would fit in one row.
- **AE5 · P-6 on service pages.** The hub alternates (a sunken band, then the canvas FAQ). Boosting, shop, accounts and news have no sunken band: their lists sit on canvas, and boosting's FAQ is a second canvas band. The spec lists these routes under P-6, but its acceptance checks only `/`.
- **AE6 · Listing titles with "·".** At 1024 on `/games/mobile-legends/accounts`, "Mythical Glory 60★ · 4 Legend skins" and "Legend I account · starter collection" wrap to a line that starts with "·". These are fixture-authored titles, so this follows round 22's catalog-text ruling. Rendering title separators through `joinSeparators` would make it impossible.
- Featured package and account plates show the name only, with no emblem pair (B's listed limit).
- The hub drops its lead line on phones. That is deliberate (`game-shell.css`, 04 §4), not a P-5 defect.
- P-4 label contrast: the worst single pixel is 3.85:1 at 1440, but those pixels are the label box's rounded corners outside the backing. At the 99th percentile it is 11.3:1 (goal) and 17.1:1 (now).

### Coverage (CPU, no GPU)

| Area | Result |
|---|---|
| Class sweep, four widths | 840 cells (customer 160, booster 92, admin 396, admin order sections 192), 0 errors. The only hits are the struck "was" price, fixture titles and "12500 USD", the ✓ and "Ready ✓" marks and the "Merchant configuration: pending" line from round 22, the booster's split money spans (champagne), and line-start candidates. The per-character check confirms 0 real line starts on 20 views. |
| Public storefront | 76/76. Reduced motion 16/16. Shop entry 4/4. Purchases 8/8 (USD 105.00, 2.20, 50.00 and 10.00 reviews). |
| Asset navigation | Games menu thumbnail passes. The hub check needed updating: it waited for the hub thumbnail that P-5 removed by owner decision. The rerun finds the banner (`mlbb-banner-1920.avif`) and passes (`asset-navigation24.mjs`). |
| Customer workspaces | 185 of 189. The 4 failures are the stale "6 conversations" marker, as in round 22. 188 views with no overflow, no broken images and no bad tokens. |
| Booster workspaces | First run 116 of 128: 10 "reads did not settle" at 768 and 1024, plus the 2 known `waitForURL` timeouts. In a fresh context those reads finish at once, with nothing pending. A rerun with a fresh context per view gives 128 of 128, 0 errors, all money champagne. The failures were the harness's connection stall, not the product. |
| States, moments | States 8/8. Moments: 20 views, 0 errors. |
| Admin | Routes 412/412 (round 22's 2 harness failures are gone). Settled 111 views, 0 bad. Locks 32/32. Section navigation 16/16. Z1 216/216 with nothing written, Z2 8/8 badges muted, Z3 24/24. |
| Cross-portal | Skip link and states 40/40. Sign-in 12/12. Authenticator 4/4. Customer return 32/32. Route focus lands on the h1 at four widths. The wallet chip value is stable once loaded. Receipt dialog: 4 widths, all checks ok. |
| Y1 / Y2 | Y1 frames 48/48. Y2 CLS 0 on 40/40. |
| New surfaces, axe (WCAG 2.2 AA tags) | 18 scans (home, hub, shop, accounts, news, package, payment, the rank-up record and admin overview, at 390 and 1440): 0 violations. |
| Keyboard | The home hero at 1440 and 390: the pair is never focusable, every stop has a 2 px ring, and the order runs links, then the Now/Goal switch, the ladder, "Build this climb" and "Browse packages". |

### Motion timing: headless GPU (checks passed)

Renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)", Chromium 153. Coordinator's window, 09:16–09:21. Nothing else of mine was running.

**A's probe, rerun unchanged against my origins** (`a-probe.mjs`, `gpu24-a-probe/`), 7 of 7 pass:
- **P-3 at 1440, first view:**
  - one canvas in the 160 px box, lying exactly over the emblem;
  - turn 337 ms, starting 0 ms from `data-moment-seen`;
  - the fill starts 13 ms before seen (the same frame);
  - 0 animations running at 650 ms, and the canvas is identical at 650 and 950 ms;
  - one flag written; rank "Mythic ★0";
  - faces 42,066 B.
- **P-3 reload:** no canvas, no fill, no play mark, no scene request.
- **P-3 at 768, at 390, and at 1440 under reduced motion:** no canvas, no loading hold, the 2D emblem shown, no face downloaded.
- **P-1 at 1440:** 2 canvases, both in the pair, at 128 and 160 px, each over its box. A goal change turns the goal coin once, in 350 ms. First view downloads one 20,824 B face.
- **P-1 at 1024:** 2 canvases at 96 and 120 px. Turn 343 ms. No face files.

**My extras** (`gpu24-extra.mjs`, `p3-1024-scroll.mjs`, `gpu24/`):
- P-1 coins mount after LCP: LCP `#home-title` at 56 ms and the first canvas at 146 ms (1440); 44 ms and 148 ms (1024). Under reduced motion at 1440: 0 canvases.
- **P-3 at 1024:** A did not time this case.
  - On load the card is only 80% in view (top 275, bottom 892 in a 768 px viewport), so it is not "seen" and nothing plays.
  - After scrolling the card into view: turn 347 ms, starting 0 ms from seen; the fill starts 14 ms later (the same frame); 0 running at 650 ms; one canvas.
  - No amount in the card.
  - See AE7.

**Regression** (`motion.mjs`, `motion-7vC9gl/`), 28 rows, 0 failures:
- Payment and completed moments play once at 390, 768, 1024 and 1440, with 0 events on reload.
- Configurator coins turn in 338 ms (1024) and 339 ms (1440), 22 frames each.

**AE7 (P3 note): the rank-up coin rests on the start rank until the ladder is in view.**
- At 1024×768 the status card is taller than the space below the header.
- The moment waits until its target is fully in view (`moment-slot.tsx`, thresholds 0.99 and 1). The ladder is below the fold.
- Until the visitor scrolls about 124 px, the 160 px coin shows the start face (Legend) beside the static "Mythic ★0" text, and it turns only after the scroll.
- The rule is met (it plays once, on first view, under 600 ms). But the first screen pairs a Legend emblem with Mythic text.
- **Option:** start the turn when the rank-up block is in view rather than the ladder, or have the coin rest on the goal face until the moment is ready to play.

## Verdict

Every check in this round passes apart from three P2 failures:
- **AE1:** P-4's 122 KB plate downloads on phones and tablets.
- **AE2:** F-16's two-digit rail badge wraps at 768 and reads "1".
- **AE3:** P-2's news cards without a cover print each headline twice, sit flush to the card border, and stretch at 1440.

AE4–AE7 are P3 notes.

OBJECT: AE1 (P-4, phone download), AE2 (F-16, badge wrap) and AE3 (P-2, news cards) are P2 and block agreement.
