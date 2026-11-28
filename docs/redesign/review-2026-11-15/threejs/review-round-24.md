# threejs · review round 24 · the art director's six proposals, the round-22/23 fixes and the closing pass (build 27)

26 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 27 on 5301–5304, with fresh fixtures 8100/8101, restarted together at 07:56 Tehran.
- **Manifests:** each app served the brief's manifest: storefront and moments `manifest-a6eb4217`, admin `manifest-bbed0ea0`, booster `manifest-c9762198`.
- **Per-page check:** every layout script also checks the served manifest on each page (`R17_MANIFESTS=a6eb4217,bbed0ea0,c9762198`).

All runs are mine, from 07:57 on, on `threejs.localhost`. I paused, with my processes suspended, during A's GPU window and ran nothing during it.

**Evidence** is in `threejs/screenshots/r24/`. It uses the round-22 harness plus:
- `p24.mjs`: P-1, P-2, P-4, P-5, P-6, P-3 static and ineligible, AD1, DP1, DP2, F-02, F-03, F-05, and a hue scan (`HUE`) of jade and champagne paint on the new surfaces;
- `p24b.mjs`: whether the hero pair follows the track, hidden-pair downloads, and the sources of layout shift on home and the hub;
- `p24c.mjs`: DP1 after a check, the pair read one frame after a track change (`P1F`), F-04, the admin chrome and AC4;
- `portalbytes.mjs`: portal bytes per width, with and without Save-Data;
- `rail.mjs`, `li.mjs`: the admin rail badges and the order-timeline items;
- `ac24.mjs`: AC1–AC5 acceptance;
- `shift24.mjs`, `acc24.mjs`: reruns of the sweep outliers and the account-title wrap;
- `p3play.mjs`, `p3scroll.mjs`: the rank-up play decision, second view and seen target (AE11);
- `gpu24.mjs`: the GPU timing for P-3 and P-1. `gpu24b.mjs` is a follow-up I didn't run.

Layout runs use Chromium 153 with the GPU disabled. The GPU section carries its renderer string.

## Part 1 · AC1–AC5, the round-23 fixes and P-1 to P-6

### AC1–AC5 (round-22 fixes, first review on build 27)

`ac24.mjs` opens every disclosure and records, for each visible text node with an amount, the colour and numerals of the element that paints the digits (`ac24-6O0IpQ/`).

| # | Verdict | Evidence |
|---|---|---|
| **AC1** | **PASS** | At 390, 768, 1024 and 1440, every "Recent balance activity" row amount is champagne and tabular: 11 of 11 rows on `/account/wallet`, 15 of 15 on `/booster/wallet` and 15 of 15 on `/admin/finance/wallets/c0ffee00-…`. Every amount on those pages is champagne: 20, 23 and 30 of 30. The words "cash", "spending credit" and "withdrawal hold" stay neutral (`AC1-*-390.jpeg`). |
| **AC2** | **PASS** | Breakdown lines ("Rank climb:", "Account price:", "Buyer fee (5%):") on the 16 customer order records (390 and 1440) and on admin `?section=quote` and `?section=history` for four orders (four widths): 58 of 58 line amounts are champagne and tabular. The booster "agreed net" line on three booster orders and every amount on `/booster/earnings` and an earnings record are champagne. The only "miss" is the admin price field's help text "Enter the price in the selected currency, e.g. 12.00", which is help text, not an amount. |
| **AC3** | **PASS** | `/admin/discounts?tab=requests` at four widths: 20 of 20 amounts are champagne and tabular. Struck "was" figures keep their tone; "50%" and the labels are neutral. |
| **AC4** | **PASS** | `/admin/submissions/6008cc5b…?section=overview`, `/admin/submissions/e6aeee9b…`, `/admin/orders/2beb26da…` and its delivery section, at 390 and 1440: no "Offer: …" or "Transfer: …" raw strings (`p24c-BUfATK/AC4.jsonl`). The four-width class sweep found no raw keys on these routes. |
| **AC5** | **PASS** | Every case checklist row on the admin order overview, payment and history sections, and on the customer help/payment sections (390 and 1440). Done rows ("Case decision Done", "Booster pay · Kairo Paid USD 36.00") have body-white status text and a muted icon `rgb(169, 189, 177)`, per A's R-004 note. Every amount in a row ("USD 48.00", "USD 10.00", "USD 36.00", "USD 8.00") is champagne. No jade text remains outside links, buttons, tabs and labels. |

### Round-23 fixes

| # | Verdict | Evidence |
|---|---|---|
| **AD1** | **PASS** | Account payment breakdown at four widths: "Account price USD 270.00" and "Buyer fee (5%) USD 13.50". Each amount sits on its label's row (top offset −2 px) and is champagne. No "This wallet check expired" (`p24-oF530y/AD1-*.jpeg`). |
| **DP1** | **PASS** | No "Selections changed" notice on a fresh load of `legend_to_mythic` or `package_1` at four widths. At 390 and 1440 there is also none after an edit before the check, after "Review order", or after an edit once the review closed (`p24c-BUfATK/DP1.jsonl`). I didn't reproduce the positive case, a real change after a check, in the browser; B's Vitest covers it. |
| **DP2** | **PASS** | On `/orders` and three order records at 390 and 1440, no status chip is jade. The jade paint left is the progress fill, step fill and step check, plus the P-3 coin ring. The jade left border on `.order-timeline li[data-status]` is an older status use (note N-2). |
| **F-02** | **PASS** | On customer, admin and booster order records at 390 and 1440, the selected tab is body text `rgb(238, 243, 236)`, weight 600, with no fill, no box border and a 2 px jade `::after` underline (`F02-*.jpeg`). |
| **F-03** | **PASS** | The three payment views have one tracker, `order-steps`. The old "1 Choose" stepper is gone. |
| **F-04** | **PASS** (known gap) | At 1024 and 1440 the h1 and climb are on the left and the price card is on the right (x 628 and 874). "Continue" is the transparent secondary, and the page has no jade primary above the fold. At 390 and 768 the card follows the h1, with one jade primary. The climb still uses the From/To rows; the brief lists that as known (`F04-*.jpeg`). |
| **F-05** | **PASS** | FAQ on the hub ("Questions about Mobile Legends"), boosting and How it works only. None on shop, accounts or news. |
| **F-07** | **PASS** | The admin rail has no surface tint (transparent) and its divider runs to the footer at 768, 1024 and 1440. No stray band above the footer (`ADM-*.jpeg`). |
| **F-08** | **PASS** | Overview tile titles lead with the state and wrap. The five identical "Processing · customer withdrawals" tiles are five identical fixture rows (note N-4). |
| **F-16** | **FAIL · P3** | See below. |

### P-1 to P-6 (art director's acceptance in `proposals-spec.md`)

| # | Verdict | Evidence |
|---|---|---|
| **P-1** ladder as the hero | **PASS** (known gap) | <ul><li>**Geometry:** pair boxes are 128 and 160 px at 1440 and 96 and 120 px at 1024. Below 1024 the pair is in the DOM with `display: none`. It is `aria-hidden="true"`.</li><li>**Buttons:** "Build this climb" ends at 592 px (1440) and 530 px (1024), inside the first screen.</li><li>**Pair follows the track:** read one frame after each change, at 1024 and 1440, the labels match the track. Goal → Mythical Immortal, Goal → Mythic, Now → Grandmaster all match. The stroke is solid jade `rgb(91, 227, 160)` with no dash (`p24c-BUfATK/P1F.jsonl`).</li><li>**Not exercised:** the invalid state, because the track doesn't let me pick a lower goal.</li><li>The stroke switches instantly with no redraw; the brief lists that as known.</li></ul> |
| **P-2** typographic tiles | **PASS** | Shop (12 plates), boosting (4), accounts (5), news (4), `/accounts` and home (3), at 390 and 768. Every plate is 4:3 on `--surface-2` `rgb(18, 36, 29)`, with no jade, no champagne and tabular numerals. The only images in plates are region flags and rank emblems; no picture repeats. The grids have no empty column. |
| **P-3** rank-up | Static layout and gating **PASS**; first-view trigger **FAIL · P2** (AE11, under "Three.js, motion and money") | <ul><li>**Coin:** on `f188c5f3…/progress` the coin is 96, 120, 160 and 160 px at 390, 768, 1024 and 1440, with emblems of 80, 104, 144 and 144 px. It has the spec's 2 px jade ring.</li><li>**Rank text:** "Mythic ★0" in body colour. The card holds no amount.</li><li>**Layout mode:** 0 canvases.</li><li>**Gating:** a completed shop order (`cdebd876`), a completed account order (`2beb26da`) and an in-progress boost (`208636ff`) have no rank-up. Only the completed boost does (`P3N.jsonl`).</li><li>Timing is under "Three.js, motion and money".</li></ul> |
| **P-4** portal | **FAIL · P3** on phone bytes; layout **PASS** | <ul><li>**Size:** 480 × 480 at 1440 and 360 × 360 at 1024. Radius 28 px, an AVIF source plus `<img>`, and the rim break at the top right.</li><li>**Pair over the portal:** the Now emblem crosses the left and bottom edges.</li><li>**LCP** is `#home-title` at every width.</li><li>**Image blocked:** `data-failed`, the same box size and no extra shift.</li><li>**Phones:** the hidden portal still downloads 122 KB (FAIL below).</li></ul> |
| **P-5** hub banner | **PASS** | <ul><li>**Shape:** ratio 2.333 at all four widths. Right of the h1 at 1024 and 1440, above it at 390 and 768.</li><li>**Rim:** 12 px radius with the jade inset rim.</li><li>**Thumbnails:** none in the hub header; the `/games` row still has its thumbnail. `/games/dota-2` has no banner and no empty box.</li><li>**First service row:** starts at 757.7 px (1440) and 724.5 px (1024).</li></ul> |
| **P-6** section rhythm | **PASS** | Home sections alternate sunken `rgb(3, 10, 7)` and canvas, ending on canvas, with both the rich and the empty fixture. Padding is 48, 64 and 96 px at 390, 768 and 1024+. Every band is full bleed, and its content starts at the page margin (16, 24, 32 px). |

**Money and jade on the new surfaces** (`HUE.jsonl`, home, hub, shop, boosting, package, accounts, news and the rank-up record, 390 and 1440):
- Champagne paints only amounts.
- Jade outside actions is only:
  - the spec'd pair stroke;
  - the rank-up coin ring;
  - the ladder and step fills;
  - the step check.
- No jade or champagne in any plate or banner.

### FAILs

**P-4 · P3 · The hidden portal downloads on phones.**
- **Repro:** load `/` at 390 or 768, with or without Save-Data. The `.home-portal` is `display: none`, but the page fetches `/artwork/portal/mlbb-plate-960.avif`, 122,151 B, because the image is `loading="eager"`. At 1024 the page fetches the 480 file (56,604 B) and at 1440 the 960 file, both shown (`portalbytes-bvC6Rv/bytes.jsonl`).
- **Why it fails:** the spec's layout row for 768 and 390 is "None", and Save-Data is "no change … a static picture". A phone on Save-Data pays 122 KB for an image it never shows. That's more than the whole shared CSS budget.
- **Fix:** gate the `<source>` sets with `media="(min-width: 1024px)"` and give the `<img>` a 1 px transparent `src` below 1024. Or use `loading="lazy"`, which a `display: none` image never triggers; at ≥ 1024 the portal is in the first screen, so lazy loading still starts it at once. The h1 stays the LCP either way.
- **Status:** reported to the coordinator when it reproduced. It matches impeccable's AE1, logged with my Save-Data detail.

**F-16 · P3 · The collapsed rail's two-digit badge wraps at 768.**
- **Repro:** `/admin` at 768. The Discounts badge "12" sits in a 20 × 16 px `.admin-rail-count` box, so the "2" wraps under the pill and crosses the icon (`p24c-BUfATK/ADM-768-rail.jpeg`, `rail-8LsNis/rail.jsonl`). One-digit badges are fine, and 1024 and 1440 show no collapsed badges.
- **Cause:** `admin/shell.css:559–568` fixes the collapsed badge at `block-size: 16px`, `line-height: 14px` and `min-inline-size: 16px`, with no `white-space: nowrap`. Two digits overflow the inline size and wrap onto a second line outside the 16 px pill. The badge colour is the warning amber (`--warning`), not champagne.
- **Fix:** add `white-space: nowrap` to the collapsed `.admin-rail-count`, so the pill grows to fit "12". Or show "9+" in the collapsed rail.
- **Status:** reported to the coordinator when it reproduced.

## Part 2 · closing whole-product pass

**Route sweep:** all **3,012** route × width × motion visits of the inventory ran, 753 per width:
- storefront 300, customer 672, moments 36, admin 1,668, booster 312, and 12 sign-in pages each for admin and booster;
- every tabbed element is checked for visibility and a focus ring, with representative screenshots.

**Result:**
- **No issues:** no overflow, broken image, missing h1, page error, unexpected status, staff canvas or staff scene request. Every tabbed element was visible with a ring (`coverage-summary.json`).
- **One flag, a price change:** `/admin/finance/wallet-activity` at 1024, device-reduced. The first sample read six amounts and the last read none. That visit ran across my suspension during A's GPU window. Two fresh reruns held the same six amounts in place for 3 s (`shift24-*/wallet`). I count it as a suspension artefact, not a defect.
- **Largest layout shift:** 0.0306 on the rank-up record (`f188c5f3…/progress`) at 1024, device-reduced, once in 12 visits of that page. Eight reruns across 1024, 1440 and 768, in all three modes, gave 0 every time (`shift24-*/rankup`). It ran while my class sweep was starting. The next largest is 0.0075, the customer support thread, unchanged from round 22.

**Class sweep** (every route with every disclosure open; admin, customer and booster at four widths, storefront at 390 and 1440, moments at 1440). Hits went from 42 / 20 / 30 amount misses (admin / booster / customer) in round 22 to 5 / 0 / 3:

| Group | Amount misses | Champagne non-money | Raw keys | Line-start "·" | Orphan "·" |
|---|---|---|---|---|---|
| admin | 5 | 12 | 0–1 | 1–2 | 0 |
| booster | 0 | 6 | 2 | 0 | 0 |
| customer | 3 | 0 | 5 | 0 | 0 |
| storefront | 6 | 0 | 2 | 0–4 | 8 |
| moments | 1 | 0 | 0 | 0 | 0 |

Every hit was checked by hand. None is a defect:
- **Sentences, not standalone amounts:**
  - "Made up of USD 48.00 cash." on five admin payment sections and the 5304 payment record;
  - the consent line and the "Pay USD 20.00" button;
  - the struck "Original price USD 66.00 / USD 2.29" on home, the hub and reviews, and "Original price USD 40.00" on `/orders`, which are "was" figures that keep their tone.
- **Champagne non-money:**
  - the "12500 USD" integers on admin finance (fixture, N-1);
  - the booster "USD 24.00" split into mono digit spans.
- **Lower-case words** that are wording, not keys:
  - "agreed" and "proposed · review it in Earnings";
  - "draft" in the fixture title "Mythic account · draft";
  - the coupon "to";
  - "skins", the P-2 plate unit under the numeral ("240 skins").
- **Line-start:** the authored service name on `3cd72184` at 1024 (round 22 N-3), the probe artefact on `cdebd876` (round 22 N-4), and two account titles on `/accounts` (note N-3).
- **Orphan "·":** a "·" at a line end, which the brief excludes.

**Y1 (review dialogs):** with `y1b.mjs`, the sampler armed before Review order, **60 opens**: the custom, package, package 1, shop and account reviews, at four widths, in default, device-reduced and Preferences-reduced motion. Every total was captured on its first visible frame, with at least 72 frames per open and **0 moves**. Totals: USD 16.00, 20.00, 50.00, and 100.00 + 5.00 = 105.00 (`y1b-ZtUoU7`).

**Y2:** `/admin/shop/suppliers` for owner and administrator at four widths: **0 on all 40** cold loads (`supcls.txt`).

**Keyboard and reduced motion:** the sweep tabs every page in all three motion modes with a visible ring. The new P-1 track is a listbox with a Now/Goal radio switch. The pair is `aria-hidden`, so a screen reader reads the track and the From/To summary, not the coins.

## Three.js, motion and money

The GPU window ran 09:40:11–09:52:13 Tehran. The coordinator confirmed that B and design-taste had paused and ui-ux-pro-max's runner was suspended; I checked that its processes were stopped (state `T`).

It was a headless GPU run with the checks passing:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible, rAF 122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired;
- the same at the start and the end, with two hero canvases (256 and 320 px backing) at 1440 (`gpu/live-start.json`, `gpu/live-end.json`).

All 15 steps exited 0 (`gpu/status.txt`):
- **Shaders, lifecycle and money:** all pass.
  - Shaders: 5 programs linked, both endpoints ready, and only the medallion chunk across 3 rounds.
  - Lifecycle: admin has no canvas or scene code on 4 pages, booster none on 2.
  - Money: "No motion near money: PASS" on 5304, with the completed moment playing, and on 5301.
- **Configurator coin turn:** 5 turns per width at 1440 and 1024, over goal and current changes, including the keyboard. Each takes 322–339 ms over 22–23 frames, with gaps of at most 19 ms, 0 flat frames and 0 draws at rest. The money text changes only with the selection (estimate text), never during a turn (`gpu/turn-*.json`).
- **X6 account review:** USD 105.00 holds one position over 34 frames, with no animation, in all three modes (`motion-modal-money-gUZW2H`).
- **Payment and completed moments on 5304:** the payment fills once; the completed boost plays once; with device reduced motion the payment settles at once. "Paid USD 48.00 from your wallet" is constant in every frame, and second visits are settled (`motion-payment-jLQqpB`, `motion-completed-RlUz0R`, `motion-payment-JYcDYl`).
- **Ineligible orders on 5304:** the Weekly Pass, account and Diamonds delivery orders mount no canvas, run no animation and request only the shared slot loaders (`gpu/inelig.txt`).

**P-1 hero coins** (`gpu24-cC9Qf2/P1.jsonl`):
- **1440 and 1024, default:**
  - two canvases, both inside the pair, each exactly over its box: 128 and 160 px at 1440, 96 and 120 px at 1024;
  - **0 draws at rest**;
  - a goal change turns the goal coin once. The turn starts 34 / 54 ms after the click and lasts 324 / 328 ms over 21 frames, with gaps of at most 18 / 19 ms. Then 0 draws at rest.
  - The page requests `medallion-*.js`, its CSS and the 320 px faces it shows.
- **768 and 390, device-reduced at 1440 and 1024, and Preferences-reduced at 1440:** 0 canvases, the 2D emblems in the same boxes, and **no medallion chunk or face requested**.

**P-3 rank-up** (`gpu24-cC9Qf2/P3.jsonl`, flags cleared before the first view):
- **1440, default:**
  - one canvas: a 144 px coin in its 160 px box;
  - the card is marked seen at 237 ms;
  - the coin draws 22 frames from −1 to 341 ms after that, 342 ms in all, with gaps of at most 18 ms;
  - the ladder fill and the step check start with it (timeline 224 ms) and have finished;
  - **0 animations running and no new coin frames at +650 ms or +950 ms**;
  - "Mythic ★0", one played flag written, and no amount anywhere on the card.
- **768 default, and 1440 with device or Preferences reduced motion:**
  - no canvas, the 2D emblem at 120 / 160 px;
  - the fill and check have finished, with 0 running at +650 ms;
  - no medallion chunk or face requested.
- **1024 and 390, default:** the moment never starts on the first screen (see AE11). At 1024 the canvas mounts and draws one still frame of the goal face. At 390 there is no canvas.
- **Second view:**
  - My GPU reload check was invalid: my init script cleared the played flag again on reload. The 1440 GPU reload result (no canvas on a second view) is from A's, design-taste's and unslop's runs, not mine.
  - My own layout runs (`p3play-*`, 6 at 1440 and 6 at 768) show the second view settled: no `data-moment-play`, no animations, the flag kept.

### FAIL (P-3)

**AE11 · P2 · On a 768 px-tall viewport the rank-up plays only after a scroll, with the coin off-screen.**
- **Repro:** on 5304, clear `playora.moment.*`, then open `/orders/f188c5f3-0de7-4000-8000-000000000007/progress` at 1024 × 768.
  - At first paint the coin is in view: box at y 299–459.
  - The moment waits for the whole `.rank-ladder-rail`, which sits at y 808, below the fold. In 6 of 6 layout runs nothing was marked seen and nothing played (`p3play-0M4Jyr`, `p3play-D1rPgP`).
  - Scrolling the rail into view starts the fill and check, and writes the flag. By then the coin box is at y −91 to 69, scrolled out (`p3scroll-cP2m10/scroll.jsonl`, `P3-1024-*.jpeg`). The same holds at 390 × 844, where the rail is at y 851, behind the fixed bar at 779.
  - Any desktop window about 800 px tall or less, such as 1366 × 768, has the same geometry; the coordinator added it to AE11's acceptance.
- **Why it fails:** P-3 §3 says the coin turns "at t = 0, when the card is first in view". The shipped trigger is the R-078 whole-rail rule, so at common laptop heights the one Three.js turn of the moment happens out of view, or after the reader has moved on. At 1024 the scene chunk and faces still load on first paint for a turn the reader doesn't see.
- **Status:** already logged as **AE11 (P2)** by design-pro, design-taste and impeccable. A and B agreed the fix: `seen` keys on the `.rank-up` block. I confirm it from layout evidence. The coordinator said no GPU run of mine was needed, and I didn't make one.

## Notes (not FAILs)

- **N-1 · "12500 USD" on admin finance** stays as in round 22: the mock generator writes minor-unit integers into `amount`. It's a fixture artefact, rendered champagne and tabular.
- **N-2 · Jade timeline border.** `.order-timeline li[data-status] { border-left-color: var(--action) }` (`orders/order-workspace.css:566–568`) gives each status change a 2 px jade left border. It was at HEAD before build 27, and DP2 was about chips, so it isn't a DP2 FAIL. It's still jade on a non-action. If the jade-only-for-actions rule is read strictly, `--border-strong` would do.
- **N-3 · Authored "·" at a line start on account cards.** At 1024 and 1440 on `/accounts` and the MLBB accounts page, the P-2 card titles wrap as "Mythical Glory 60★" / "· 4 Legend skins" and "Legend I account" / "· starter collection" (`acc24-7LJiCz/acc-1440.jpeg`). The dot is part of the authored listing title, the same class as round 22's N-3, which B lists as authored. A display-only fix could bind the authored " · " to the preceding word. It's more visible now because the titles sit under the plates at 306 px.
- **N-4 · Five identical "Processing · customer withdrawals" tiles** on `/admin` come from five identical fixture rows. F-08's wrap and state-first order are correct.
- **N-5 · Not exercised:** DP1's positive case (a real change after a check) and P-1's invalid stroke, which the track doesn't let me reach. B's Vitest covers both.
- **N-6 · Look question for the art director:** at ≥ 1024 the Goal coin's dark label plate ("Legend V") sits over the bright sky of the portal art. It reads fine (B measured 12.38:1 at worst), but it's the one dark box inside the picture.
- **N-7 · Ladder label overhang at 1440.** On the home track, "Mythical Immortal" ends at x 1388, 12 px past the 1376 px content edge. It's still inside the viewport, and the sweep flags no overflow. P-6's band margin is otherwise exact.
- **N-8 · My evidence limits:**
  - My reload check in `gpu24.mjs` was invalid; I rely on other reviewers' GPU reload results.
  - `gpu24b.mjs` is written but unrun, because the coordinator released the window.
  - The two sweep outliers (wallet-activity, rank-up shift) overlapped my suspension or the start of my class sweep, and didn't reproduce.
  - Not covered: physical devices, real touch and trackpad input, human assistive-technology use, live transactions and WebKit.

## Verdict

**OBJECT.** Three FAILs block agreement:
- **AE11 · P2 (P-3 rank-up):** on 768 px-tall viewports (1024 × 768, 1366 × 768) and on phones, the moment starts only once the whole ladder rail is scrolled into view, with the coin off-screen. Spec: "when the card is first in view". The agreed fix is to key `seen` on the `.rank-up` block.
- **P-4 · P3 (portal bytes):** at 390 and 768 the hidden portal downloads 122 KB, with or without Save-Data (impeccable's AE1).
- **F-16 · P3 (admin rail):** the collapsed "12" badge wraps onto two lines at 768 (`admin/shell.css:559–568`, no `nowrap`).

Everything else passes on build 27:
- AC1–AC5;
- AD1, DP1, DP2, F-02, F-03, F-04 (with its known gap), F-05, F-07 and F-08;
- P-1, P-2, P-5 and P-6, plus P-3's layout and gating and P-4's layout;
- the money and jade scan of the new surfaces;
- the 3,012-visit sweep, the class sweep, Y1 and Y2;
- every GPU check: shaders, lifecycle, money, coin turns, moments, ineligible orders, and the P-1 coins: turn ≤ 328 ms, 0 draws at rest, no scene code below 1024 or under reduced motion.

With AE11, the portal and the badge fixed, I'd expect to AGREE.
