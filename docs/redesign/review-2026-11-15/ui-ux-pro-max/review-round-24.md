# ui-ux-pro-max · Review round 24 · build 27: the art-director proposals, AC1–AC5, the round-23 fixes and the closing pass

26 November 2026, Tehran, on build 27: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), on `uxpro.localhost`.

**Served manifests** (`review-round-24/candidate.mjs`), matching the brief:
- storefront and moments `a6eb4217`;
- admin `bbed0ea0`;
- booster `c9762198`.

**Ground rules kept:**
- I signed in again with the shortcut for Maya, the owner, the administrator and the booster.
- I started, stopped and restarted no server, edited no source and submitted nothing. Every non-GET request in my GPU and moments runs was aborted.
- My one write-shaped action was "Review order" on a package page. That is the form's validation POST; I closed the review dialog unpaid.
- I paused my chain (SIGSTOP) for the A, design-taste, unslop and threejs GPU windows, and timed only inside my own window (09:08–09:15).

**Method:** as in rounds 19–22.
- **Browsers:** Playwright Chromium 153 and WebKit 26.6.
- **Viewports:** 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024, and 390 × 844 with phone emulation.
- **Motion:** normal, device reduced motion and the app setting, plus forced colours on the new surfaces.
- **Disclosures:** every money or state read opens every `<details>` and every `aria-expanded="false"` toggle first.
- **GPU:** headless Metal. Renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"; visible; rAF 120 frames in 2,000 ms; `document.timeline` +1,999.9 ms; IntersectionObserver at 17 ms; no lost context.

**Evidence:** everything is in `review-round-24/`:
- scripts in `focus/`;
- logs in `runs-log/`;
- screenshots in `evidence/`;
- runner outputs in `runs/`, `workspaces/b27-*` and `admin/*-b27`.

## Part 1 · Re-checks

### AC1–AC5 (build 26 fixes, first time I see them)

| # | Verdict | What I saw |
|---|---|---|
| AC1 · wallet activity amounts | **PASS** | Every activity amount is champagne `rgb(232, 201, 138)` and tabular at four widths:<br>• `/account/wallet`: 22 amounts per width;<br>• `/booster/wallet`: 23;<br>• two `/admin/finance/wallets/:id` records: 30 each.<br>The words ("cash", "spending credit", "withdrawal hold") stay neutral (`focus/p24.mjs`, `focus/p24-run1.jsonl`). |
| AC2 · price breakdown lines | **PASS** | No breakdown or agreed-net amount outside the money style:<br>• customer orders, every section and disclosure;<br>• admin quote and history sections;<br>• the booster order pages and `/booster/earnings`.<br>My class sweep (182 admin routes at 1440, every disclosure open) has no amount flag except percentages, version strings and input hints. |
| AC3 · seller discount queue | **PASS** | `/admin/discounts?tab=requests`: 20 amounts per width, all champagne and tabular. "50%" and the labels are body colour. |
| AC4 · raw admin states | **PASS** | **Offer states:** the agreement sections of `/admin/submissions/6008cc5b…` and `e6aeee9b…` now read "Offer: Published", "Offer: Draft", "Offer: Reserved" and "Offer: Sold".<br>**Transfer state:** `/admin/orders/2beb26da…0010?section=fulfillment` reads "Transfer: Standard". "Standard" is the fixture string. |
| AC5 · case checklist done rows | **PASS** (coordinator ruling 1) | The two admin order Payment views with done rows (`…0014`, `…0016`):<br>• "Done" and "Paid" are body text;<br>• the icon is `--text-muted`;<br>• "USD 36.00" is champagne and tabular;<br>• no jade text is left (`focus/ac5.mjs`). |

### Round-23 fixes

| # | Verdict | What I saw |
|---|---|---|
| AD1 · payment breakdown rows | **PASS** | `/orders/fa29eecc…0011/payment` at four widths: each amount's top is its own label's top − 2 px ("Account price" 751 / "USD 270.00" 749; "Buyer fee (5%)" 783 / 781 at 1440), one full-width row per line. "Amount due" follows the rule, champagne. |
| DP1 · false "Selections changed" | **PASS** | No notice on a fresh load of `legend_to_mythic` or `epic_to_legend` at four widths, or after an edit before any check.<br>After a check ("Review order" runs the validation POST; I closed the dialog), an edit still shows no notice. The package form has no summary aside, and the next "Review order" re-validates, so nothing stale is shown. The positive case is covered by B's unit test (`dynamic-form.test.tsx:329`). |
| DP2 · jade status chips | **PASS** | The "Latest update" chips ("In progress", "Completed", "In queue", "Awaiting payment") are body text with neutral borders on all four orders I opened, at four widths. "New" is muted. |
| F-02 · tab underline | **PASS** | The selected record tab has no fill. It is body text at weight 600 with the 2 px jade underline, as in the game bar (customer Payment, Overview and Progress tabs, four widths). |
| F-03 · one tracker | **PASS** | No "Choose … Pay" stepper on any order record I opened. Only the Ordered → Paid → In progress → Done tracker remains. |
| F-04 · package composition | **PASS at ≥ 1024; FAIL at 768 and 390 (AE4, P3, confirmed)**, with the known gap | **≥ 1024:** the h1 leads the left column (x 64 / 32). The price card is `position: sticky` on the right, its Continue is secondary, and "Review order" is the one jade primary.<br>**768 and 390:** the card stacks under the climb. With real wheel scrolling (`focus/ae4.mjs`), the fixed `.package-action-bar` becomes visible and its jade "Continue" shows together with the form's jade "Review order" for six scroll steps at each width (from scrollY 2,160 at 390 and 1,800 at 768; `evidence/ae4-390.png`). That is two primaries on one screen. My first check jumped with `scrollTo`, which never revealed the bar, so I had wrongly read it as always hidden.<br>**Known gap:** the climb is the From/To rows, not the 80 px ladder (B §3). |
| F-05 · FAQ by service | **PASS** | "Questions about Mobile Legends" shows on the hub and on Boosting, and on none of Shop, Accounts or News, at four widths. |
| F-07 · admin rail | **PASS** | The rail is untinted, its divider runs to the footer at 768, 1024 and 1440, and there's no band above the footer (`evidence/v-admin-full-768.png`). |
| F-08 · overview tiles | **PASS on source** | Labels lead with the state ("Processing · customer withdrawals") and wrap to two lines; nothing is ellipsised to one line.<br>The five identical "Processing · customer withdrawals" tiles (8, 9, 3, 11, 2) are a fixture artefact: the schema-generated `/admin/operations` returns five rows with the same portal and state. The live API returns one row per portal and state. |
| F-16 · rail badges | **FAIL (AE2, P3)** | **One digit:** at 768 the "2" badge is 16 px high and overlaps the icon by 6 px only, as specified.<br>**Two digits:** the Discounts badge "12" (seller requests) wraps to two lines. "1" sits in the pill and "2" drops beneath it (`evidence/rail-768.png`). The same happens on the collapsed rail at 1440 (`evidence/rail-collapsed-1440.png`; `getClientRects()` = 2 lines in both).<br>See AE2 below. |

### P-1 to P-6

| # | Verdict | What I saw |
|---|---|---|
| P-1 · ladder hero | **PASS**, with the known gap | **Pair (1):** at 1440 the pair boxes are 128 and 160 px; at 1024, 96 and 120. `[data-hero-pair]` has `aria-hidden="true"`. There's no visible pair at 768 or 390.<br>**Mirroring (2):** a real click on Goal → Mythic changes the pair to "Epic V \| Mythic" in the same frame. A goal at or below Now turns the stroke into the 2 px dashed `--warning` `rgb(242, 185, 90)` (`evidence/pair-invalid-real-1440.png`).<br>**Coins (3, GPU):** exactly two `canvas.rank-medallion`, both in the pair: 128/160 at 1440 and 96/120 at 1024, each over its box. The canvases are unchanged across 1 s (no ambient loop), and there are none at 768.<br>**First screen (4):** "Build this climb" bottom is 592 at 1440 × 900 and 530 at 1024 × 768. LCP is `#home-title` at 1440, 1024 and 768, with and without GPU. Cold-load CLS is 0–0.0006.<br>**Forced colours:** the stroke becomes `CanvasText`.<br>**Known gap:** the stroke changes instantly, with no redraw. I count that as a note: it is the reduced-motion behaviour and nothing near money moves.<br>**Keyboard note (N-1):** Tab reaches the four service links, then the Now/Goal switch and rank radios (y ≈ 670), then goes back up to "Build this climb" (y 540). That is a logical "choose, then act" order, not a trap. |
| P-2 · typographic tiles | **PASS on 1, 2, 4, 5 and 6 at three widths; FAIL at 390 on the shop (AE10, P3)** | **Plates (1):** every `.tile-plate` on the hub, Boosting, Shop, Accounts and News is 4:3 within 1%, with `--surface-2` `rgb(18, 36, 29)` and no jade shadow or outline, at four widths.<br>**Pictures (2):** the only `img` in shop or account plates is a region flag, the globe or an emblem.<br>**Empty columns (4):** a short row at ≥ 1024 fills the row (hub: 3 items at 1312 / 960 px).<br>**Numerals (5):** tabular, body colour, never champagne. Prices stay in the copy.<br>**CLS (6):** at most 0.0014.<br>**Forced colours:** a 1 px `CanvasText` border.<br>**The shop at 390** stays two columns (173 px plates), not P-2's one column. In 4 of the first 12 plates the numeral collides with the region marker or the coins glyph ("1412", "2195", "275", "514"). See AE10 below.<br>**Known limit (B §3):** featured plates repeat the item name, so the name shows twice. |
| P-3 · rank-up moment | **PASS at ≥ 1280 and on the fallbacks; FAIL at 1024 × 768 (AE11, confirmed)** | **Timing, my own GPU run** (`focus/rankup24.mjs`, `focus/rankup24b.mjs`):<br>• **1440 first view:** one canvas in the 160 px `.rank-up-coin`, exactly over the 144 px emblem. Canvas pixels first change 7 ms after `data-moment-seen` and last change at 356 ms (the product's turn log says 338 ms). The 600 ms fill and check start in the same frame. Nothing is running at 650 or 1,500 ms. One `playora.moment.*` flag. Faces downloaded: Legend and Mythic only.<br>• **Reload:** no canvas, no `data-moment-play`, no pixel change and no scene request.<br>• **1024 × 768:** "seen" waits for the ladder rows, which are below the fold, so on load the 160 px coin rests on the **Legend** face beside "Mythic ★0" (`evidence/rankup-1024-first.png`; seen = 0 and no flag after 6 s). After a scroll the turn is 346 ms, starting in the same frame as "seen" with a 600 ms fill, nothing running after and one flag, but the coin is then above the fold. I first read this as "waits until in view"; the screenshot shows the coin and the text disagree on load, so I concur with AE11.<br>**Fallbacks:**<br>• 1440 reduced motion, 768 and 390: no canvas, the 2D emblem at 144 / 104 / 80 px in 160 / 120 / 96 px boxes, and no face or Three.js request. Under reduced motion the fill and check run at 0.01 ms.<br>**Content:** the rank text "Mythic ★0" matches the order's target. The card holds no amount, so no money is near the motion. |
| P-4 · one portal | **PASS on 1–6 at ≥ 1024; FAIL on the phone transfer (AE1, P2)** | **Size (1):** `.home-portal` is 480 × 480 at 1440 and 360 × 360 at 1024, radius 28 px, one `picture` with an AVIF source (WebP fallback `img`), `loading="eager"`, `fetchpriority="low"`, `alt=""`.<br>**LCP (2):** `#home-title`; CLS 0.<br>**Overlap (3):** the Now box crosses the bottom-left edge (box 848–976 × 504–632 against the portal's left edge 896 and bottom 585).<br>**Blocked image (5):** `data-failed="true"`, the box keeps 480 / 360 px, CLS 0.<br>**Forced colours:** a 1 px `CanvasText` border.<br>**Look:** label contrast reads well on the dark backings, and the dark coin plates over the art (A §6) look intentional to me: they read as cut-outs.<br>**Phones:** the portal is only *hidden* at 768 and 390, and its image still downloads: `mlbb-plate-960.avif`, 122,151 B at 390 (DPR 3), and `mlbb-plate-480.avif`, 56,604 B at 768. See AE1. |
| P-5 · hub banner | **PASS** | **Banner (1):** 2.333 ratio, radius 12 px with the §5.5 rim. Right of the h1 at 1440 (621 > 597) and 1024 (442 > 418); above the h1 at 768 (170 < 503) and 390 (154 < 331).<br>**Thumbnail (2):** none in the hub header; one on `/games`.<br>**First screen (3):** the first service row's top is 758 at 1440 × 900. CLS ≤ 0.0003.<br>**Forced colours:** `CanvasText` border. |
| P-6 · section rhythm | **PASS on home; concur with AE12 on the service pages** | **Service pages:** on `/games/mobile-legends/boosting` the bands are the transparent list panel, then a canvas FAQ at 96 px. There's no sunken band, as AE12 says.<br>**Alternation (1), home:** the six bands after the hero go sunken `rgb(3, 10, 7)`, canvas, sunken, canvas, sunken, canvas, ending on canvas, at four widths.<br>**Padding (2):** 96 / 96 / 64 / 48 px at 1440 / 1024 / 768 / 390.<br>**Full bleed (3):** every band spans the full `clientWidth` with content at `.wrap`'s edge (64 / 32 / 24 / 16 px).<br>**Forced colours:** each band gets a 1 px top border.<br>**Not reproduced (4):** the empty scenario couldn't be tested independently. The fixture's SSR public reads ignore the scenario cookie, so the bands I saw were the rich set, still alternating. B's 4/4 stands for that criterion. |

### Money, jade and motion on the new surfaces

**PASS.**
- **Money:** on home, hub, lists, package, order and admin pages, every standalone amount is champagne and tabular. The exceptions are struck "was" prices, which keep `rgb(134, 160, 148)` as intended, and amounts in running sentences ("You need USD 207.89 more").
- **Champagne:** none on non-money text anywhere I probed.
- **Jade:** no jade *text* outside actions, links, selection and the stepper marks. My probe reads text colour only, not borders, so it could not catch AE6 (the timeline's left rule) or AE7 (the wanted-chip border). I didn't check those two independently.
- **Motion near money:** the payment moment's "Paid USD 48.00 from your wallet" holds one position per width across about 314 frames (y = 1086.1 / 1115.7 / 1064.6 / 1035.2). Both moments play once. The rank-up card holds no amount.
- **Rank-up timing:** ≤ 360 ms, still under reduced motion.

## Part 2 · Closing whole-product pass

### Results

| Area | Result |
|---|---|
| Customer workspace sweep (`workspaces/b27-customer`) | 471 views at four widths: no overflow, no broken image, no console error and no CLS above 0.01. The only error text is the known blocked conversation POST ("Your text is still here", because the runner aborts writes) and fixture "unavailable" states. |
| Booster sweep | 124 views, nothing flagged. |
| States | 72 views and 24 recoveries. 20 show Retry. The 4 that don't are `/account/wallet` at each width, unchanged from round 22: the failing endpoint isn't the one the page needs, and its data still renders. |
| Interactions | 112 views and 32 interactions, nothing flagged. The only blocked background writes are 16 "mark as read" POSTs. |
| Sign-in | Exit 0. |
| Admin | Supplier, discount, article and roles: exit 0. Inventory: 1,148 rows, 0 failures. Wanted accounts: the 4 known fixture failures (same as round 22). Returns: 19 X13 filtered-runner timeouts (24 in round 22), the known runner gap. |
| My admin class sweep (`focus/sweep24.jsonl`) | 182 crawled admin routes, plus customer and booster routes at 1440 and 390, every disclosure open: no amount outside the money style except percentages, version strings and input hints; no champagne on non-money; no line-start or dangling "·". The lower-case matches are running copy. |
| Public journeys | 589 observations, 0 exceptions, axe 0 violations on 17 scans. X9 recovery: exit 0. |
| WebKit, accessibility, skip link | Exit 0. |
| Order CLS | 385 of 385 cold loads at 0. The six round-22 timeouts didn't recur. |
| Review and seller CLS | 79 loads, worst 0. |
| Phone lock | 268 admin routes at 390 × 844: PASS. |
| Y1 (purchase dialogs: package, custom, listing, shop at 390 and 768, three motion modes) | 96 of 96: money still, focus in the dialog, focus returned. |
| Moments on 5304 (GPU, `runs/moments-gpu/attempt-1`) | Payment and completion each play once at four widths. The second view isn't playing and holds one flag. "Paid USD 48.00 from your wallet" holds one y per width across about 314 frames. The run exits 1 only because of six X6 receipt rows (customer and booster at 390, three motion modes): their "View receipt" links sit in closed disclosures. All 15 other X6 dialogs are still, with focus held and returned. |
| Hero, hub, lists, package, order and admin overview at four widths | See Part 1. The first screens are in `evidence/v-*-{1440,1024,768,390}.png`. |

### Not run this round

The coordinator asked to swap in build 28, so I stopped my focus chain after Y1. These carry to round 25 on build 28:
- **Y2–Y9 and X13 re-checks:** these are round 21–22 items that build 27 didn't touch. The sweeps above found no regression on their routes.
- **The X6 receipt rows by hand (`focus/x6r.mjs`):** the receipt and wallet code is unchanged since round 22, which passed them.

### Findings

All are already on the shared list (`implementation/round-24-fixes.md`). I reproduced each one independently on build 27; the IDs below are the shared ones.

| ID | My evidence | Severity |
|---|---|---|
| **AE1** · the portal plate downloads where hidden | The 390 phone cold load fetches `mlbb-plate-960.avif` (122,151 B), 768 fetches `mlbb-plate-480.avif` (56,604 B), and `.home-portal` sits under a `display: none` `.home-pair` (`focus/portalnet.mjs`). Fix as listed: a media-gated `<source>` with an empty fallback below 1024. | **P2, blocking** |
| **AE2** · two-digit rail badge wraps | "12" gives 2 line boxes at 768 (expanded rail) and at 1440 (collapsed rail). The cause is the absolute badge's `white-space: normal` in both `admin/shell.css` rules (lines 559 and 599). Add `white-space: nowrap` to both. | P2 on the shared list; I'd call it P3 |
| **AE3** · coverless news cards broken | At 1440 (`evidence/game-news-1440.png`):<br>• the headline prints in the plate and again below it;<br>• the copy sits on the card edge;<br>• the lead plate is about 870 × 650 and empty;<br>• the neighbour's frame runs on as an empty band.<br>My plate probe measured those plates as 4:3 inside their frame and missed this. | **P2, blocking** |
| **AE4** · two jade primaries on the package page | Wheel scrolling at 390 and 768 shows the action bar's "Continue" with "Review order" for six steps each (`evidence/ae4-390.png`). | P3 |
| **AE5** · line-start "·" in account tiles | "Mythical Glory 60★ · 4 Legend skins" and "Legend I account · starter collection" break before "·" at 1440 and 1024 (`focus/ae5.mjs`). None on shop, hub or home. | P3 |
| **AE8** · featured plates repeat the name | The hub's Featured offers show the name in the plate and again in the title. | P3 |
| **AE9** · 3 + 1 packages | Boosting at 1440: 4 plates in 3 columns, last row 421 / 1312 px. I had read this as normal wrap; I accept the ruling. | P3 |
| **AE10** · shop at 390 | Two columns (`ui/immersive-card.css:527`, `.shop-grid.service-tiles`, overrides `.plate-grid`). 6 marker–numeral overlaps on 4 of the first 12 plates (`focus/plate24.mjs`), none at ≥ 768. | **P2, blocking** |
| **AE11** · rank-up at 1024 × 768 | On load the coin rests on the Legend face beside "Mythic ★0", and it turns only after a scroll (`evidence/rankup-1024-first.png`, `focus/rankup24b.mjs`). | **P2, blocking** |
| **AE12** · service pages have no P-6 band | Confirmed on Boosting. | P3 |
| AE6, AE7, AE13 | Not checked independently. My probes read text colour, not borders, and I took no phone LCP measure. | — |

### Notes (not fixes)

- **N-1 · hero focus order:** service links → rank track → "Build this climb". Choosing before acting is logical; consider whether the actions should follow the track in the layout too at ≥ 1024.
- **N-2 · coin plates over the portal (A §6):** they read as deliberate cut-outs to me, not a fault.
- **N-3 · hub lead at 390:** the lead sentence under "Mobile Legends" isn't shown on phones, while P-5's 390 row lists "the h1 and the lead". If that's intentional (shipped), it's fine; flagging for the art director.
- **N-4 · F-08 tiles:** the duplicate labels are a fixture artefact, as in the register's notes.
- **N-5 · my own misses, corrected above:**
  - F-04 / AE4: my first check jumped with `scrollTo`, so the bar never appeared;
  - P-3 at 1024: I first read the wait as by design;
  - AE3: my plate geometry passed what was visibly broken.

  The shared list's reviewers were right on all three.

**OBJECT:** AE1, AE3, AE10 and AE11 block agreement. Each reproduces on build 27 as described above, and all are already on the build-28 list. AE2, AE4, AE5, AE8, AE9 and AE12 should be fixed too, but wouldn't block on their own.
