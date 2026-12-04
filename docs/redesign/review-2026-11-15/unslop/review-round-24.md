# Unslop · round 24 · build 27

**Build:** I checked the served manifests at the start of the round, and all match the brief:
- Storefront and moments: `manifest-a6eb4217` / `root-BQIR2BCy`.
- Admin: `manifest-bbed0ea0` / `root-DFEm-UX0`.
- Booster: `manifest-c9762198` / `root-DnEU6Xm3`.

**Setup:**
- Host `unslop.localhost`; screenshots in `screenshots/r24/`.
- Scripts in my scratchpad:
  - `p24.mjs`: proposal acceptance, four widths × three motion modes;
  - `ov24.mjs`: plate overlap;
  - `net24.mjs`: art downloads;
  - `ab24.mjs`: the money, state and dot probe with every disclosure open, 56 routes × 4 widths;
  - `o24.mjs`, `ac45.mjs`, `ac5.mjs`: order record, AC4 and AC5;
  - `rail24*.mjs`: admin rail;
  - `kb24.mjs`, `kbv.mjs`: keyboard;
  - `p6e.mjs`: empty and error scenarios;
  - `gpu24.mjs`: GPU timing;
  - `sweep24.mjs`, `y1.mjs`, `y2.mjs`, `states19.mjs`: the closing pass.

## Part 1: re-checks

### AC1–AC5 (build 26)

| Item | Verdict | Evidence |
|---|---|---|
| AC1 wallet activity amounts | **PASS** | `ab24` with every disclosure open on `/account/wallet`, `/booster/wallet` and `/admin/finance/wallets/c0ffee00…0001` at four widths: 0 white or proportional amounts (22, 23 and 30 amounts found). |
| AC2 price breakdown lines | **PASS** | Customer `/orders/869e825c…`, `60860a64…`, `208636ff…`, `fa29eecc…`, admin `?section=quote` and `?section=history`, and booster earnings: 0 hits at four widths. |
| AC3 seller discount queue | **PASS** | `/admin/discounts?tab=requests`: 20 amounts per width, all champagne and tabular. |
| AC4 raw admin states | **PASS** | `/admin/submissions/6008cc5b…` and `e6aeee9b…` `?section=agreement`, and `/admin/orders/2beb26da…` (overview, delivery, history): no "Offer:" or "Transfer:" raw text, and 0 raw keys. |
| AC5 case checklist | **PASS** | `/admin/orders/1b7f17f9…` and `60860a64…` `?section=payment`, checklist open: "Done" and "Paid USD 36.00" status text is body `rgb(238, 243, 236)`, and every amount in the rows is champagne. No jade text. |

### Build 27 fixes

| Item | Verdict | Evidence |
|---|---|---|
| AD1 payment breakdown | **PASS** | `/orders/fa29eecc…0011/payment` at four widths. Each amount sits on its own label's row (Δtop −2 px for "Account price" and "Buyer fee (5%)"), and the amounts are champagne (`o/ad1-*.png`). "This wallet check expired" no longer shows. |
| DP1 false "Selections changed" | **PASS** | `/games/mobile-legends/packages/epic_to_legend`: no notice on a fresh load at four widths. I couldn't reproduce "edit after a check" because my check stopped on empty required fields, so that half rests on B's unit test. |
| DP2 status chips | **PASS** | "In progress" and "Completed" chips are `--text` with a neutral border. "New" is `rgb(169, 189, 177)` on `--surface-3`. No jade status text on the record. |
| F-02 tab underline | **PASS** | The selected record tab is `--text`, weight 600, with a jade `::after` underline. No filled pill. |
| F-03 one tracker | **PASS** | No purchase stepper on the order record; one tracker. |
| F-04 package composition | **PASS** (known gap) | h1 in the left column and one primary, "Review order", at four widths. The price card's Continue is secondary. The From/To rows instead of the 80 px ladder are the known gap. |
| F-05 FAQ by service | **PASS** | The FAQ is on the hub, boosting and package pages, and absent on shop, accounts and news at four widths. |
| F-07 admin rail | **PASS** | The rail is untinted, its divider runs down the content edge, and there's no stray band above the footer (`admin-overview-*.png`). |
| F-08 overview tiles | **PASS** | The state leads, and labels and sub-lines wrap to two lines. The five identical "Processing · customer withdrawals" tiles come from fixture rows that share portal and state. The label code is right. |
| F-16 rail badges | **FAIL, P3**, N4 | At 768 the discounts count "12" wraps out of its badge: "1" in the pill, "2" under it (`admin-rail-768.png`). |

### Proposals

| Item | Verdict | Evidence |
|---|---|---|
| P-1 ladder hero | **PASS** (known gap) | Acceptance 1–4 pass:<ul><li>One `[data-hero-pair]`, `aria-hidden="true"`, with boxes of 128/160 px at 1440 and 96/120 px at 1024, and none at 768 or 390.</li><li>Goal → Mythic changes the pair label in the same frame.</li><li>An invalid goal turns the stroke into the dashed amber line and leaves the Goal ring neutral (`p/home-invalid-1440.png`).</li><li>"Build this climb" ends at y = 592 at 1440 × 900.</li><li>LCP is `#home-title`, and CLS is 0 at four widths and three motion modes.</li></ul>The stroke switching instantly is the known gap. |
| P-2 tile language | **FAIL, P2**, N1 and N2 | 4:3 plates with `--surface-2` and no jade rim, no list `img` except flags and emblems, tabular numerals, no champagne on plates and CLS 0 all hold. But the shop numerals overlap their markers at 390 (N1), and text-led news cards print the headline twice with no inset (N2). Boosting at ≥ 1024 renders 3 + 1 where four fit (N5, P3). |
| P-3 rank-up | **PASS** | See the GPU section:<ul><li>Static block 160/120/96 px with a 2 px jade ring.</li><li>"Mythic ★0" from the order's target rank.</li><li>No amount and no champagne in the card.</li><li>No block on the completed shop (`54cdc1db…`), account (`2beb26da…`) and custom (`60860a64…`) orders, or on any in-progress order.</li></ul> |
| P-4 portal | **PASS** on acceptance; **N3 (P2)** on bytes | 480 × 480, 28 px radius, AVIF source and WebP `img`, absent at 768 and 390. LCP is the h1 and CLS is 0. The Now box crosses the portal's left edge (box x 848, portal x 896). Blocking the image shows `[data-failed]` at the same height with CLS 0. But the image downloads where the portal is hidden (N3). |
| P-5 hub banner | **PASS** | Ratio 2.333 at four widths, 12 px radius, and right of the h1 at ≥ 1024 (banner x 621, h1 right 597). Above the h1 at 768 and 390. No thumbnail in the header. The first service row's top is 758 at 1440 × 900. CLS ≤ 0.0003. |
| P-6 section rhythm | **PASS** | Home after the hero: sunken, canvas, sunken, canvas, sunken, canvas, with padding 48/64/96 px and full-bleed bands. With `scenario=empty` and `scenario=error`: sunken, canvas, sunken, canvas, with no two sunken bands together. On the hub, services and featured share one sunken band, then the FAQ is canvas. |

### Money, jade and motion on the new surfaces

**Champagne:** none on the hero, plates, pair, portal, banner or rank-up card. Prices under the plates stay champagne.

**Jade:** jade appears only on actions, selection, rings, the track stroke and the tab underline, and nowhere as a status.

**Motion near money:** nothing moves near money. The rank-up card has no amount.

**Rank-up:** it turns in under 360 ms, is still by 650 ms and plays once. Reduced motion shows the 2D still.

## GPU timing

**Window and liveness:** the coordinator's window opened at 09:12 Tehran. Every other session was paused, and my runs ran alone.

Liveness passed on every run:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible;
- rAF 120–122 in 2 s;
- `document.timeline` +2,000 to 2,017 ms;
- a test IntersectionObserver fired at 0 ms.

### Home pair (P-1)

**Canvases:**
- At 1440, two canvases are exactly over their 128 and 160 px boxes (Δcentre 0, 0).
- At 1024 they are over 96 and 120 px.

**Goal-change turn:**

| Run | Turn | Largest gap |
|---|---|---|
| 1440 run 1 | 326 ms | 19 ms |
| 1440 run 2 | 328 ms | 19 ms |
| 1440 run 3 | 327 ms | 18 ms |
| 1024 | 344 ms | 18 ms |

**At rest:** 0 draws over 2 s, before and after the turn.

**Canvas counts:**
- No setting: 2 canvases at 1440 and 1024, 0 at 768 and 390.
- Device reduce and the Preferences setting: 0 canvases and 0 running animations at every width.

### Rank-up (P-3) on 5304, `/orders/f188c5f3…0007/progress`

**At 1440:**
- The coin is drawn from the moment the card is marked seen.
- The turn ends 341 ms after seen (span 342 ms).
- The canvas is 144 px, centred in the 160 px box.
- At 650 and 950 ms the draw count is unchanged (22), and the only animation still running is the header's scroll-linked edge.
- One flag is written. On reload: no canvas, no `data-moment-play`, no scene request.

**At 1024:** the card is 617 px tall and ends at y = 892 on a 768 px screen, so it isn't fully in view on load and the turn waits. Scrolled into view, it plays: span 334 ms, then one flag. That matches the in-view rule; see Notes.

**Without a canvas:** at 768, at 390, and at 1440 under device reduce and the Preferences setting, there is no canvas and no face or Three.js download. The 2D emblem shows at 120, 96, 160 and 160 px.

### Moments (5304)

These are unchanged from round 22.

**Payment:**
- At 390 it holds behind the tab bar (step top 815, bar top 779), with no flag after 2.5 s.
- Mid-screen it plays and writes one flag.
- At 1440 it plays on load (`order-moment-fill` 320 ms).
- Under device reduce and the setting it lasts 0.01 ms.

**Completed:** one flag, and no rewrite on reload, at 1440 and 390.

**Ineligible** (`208636ff…0004`): no moment and no flag.

## Part 2: closing whole-product pass

**Sweep:** the round-21 route list, 132 routes × 4 widths, **528 loads**, all finished. I paused it for the GPU queue and resumed it from where it stopped.
- Zero failures in every category:
  - no status of 400 or above;
  - no CLS above 0.01;
  - no horizontal overflow;
  - no console errors;
  - no broken images;
  - exactly one h1 everywhere.
- The round-18 package-page note ("Continue" and "Review order" both jade) is gone: F-04 fixed it.
- Remaining flags:
  - the account listing's "Continue" × 2 at 768 and 390, the in-page button plus the phone bar (the round-18 note);
  - the two authored account titles that wrap to a line-start "·" at 1024 and 1440 (see Notes).

**Money probe (`ab24`):** 56 routes × 4 widths = 224 loads, with every disclosure open. There are 0 white, proportional or jade amounts and 0 raw keys. Every flag is a known false positive:
- "12500 USD" etc.: fixture crypto amounts;
- split `ui-money-*` spans;
- "Mythic account · draft": fixture title;
- the legal text's word "shop";
- "Mobile Legends account";
- "· 2 of 240 listed": an inline continuation;
- one wrapped staff-preview title in the shop history at 768.

**Y1:** 108 of 108 (36 each at 390, 768 and 1440, three motion modes). The box and amounts are fixed from the first visible frame for 1.5 s.

**Y2:** supplier settings CLS 0 on all 40 cold loads.

**States:** the empty and error states at 390 and 1440 on 19 routes are identical to round 22.

**Keyboard:** 70 stops at 390 and 1440 on 27 routes, including home, hub, shop, news, accounts, boosting, package, payment and admin overview. Every stop in main shows a ring.
- The new tile links draw it on the link's `::after` (3 px, `kb-news-1440.png`, `kb-shop-1440.png`), as the admin tables do.
- The radio track and Now/Goal switch work by keyboard.
- The pair is hidden from assistive technology.

### Findings

#### N1 (P2): shop numerals overlap their region markers on phones

- **Repro:** `/games/mobile-legends/shop` at 390 × 844.
- **Evidence:**
  - The grid renders two columns (spec P-2: one column at 390).
  - In a 171 px plate, the 40 px numeral collides with the 24 px flag or globe on 6 tiles. `ov24` measured overlaps of up to 21 × 16 px: "275", "1412", "2195", "514" and others.
  - The "1" of 1412 and the "2" of 2195 are hidden under the globe, and "Weekly Diamond…" truncates (`n1-shop-overlap-390.png`).
  - The amount is the plate's whole content, so the tile misreads.
- **Fix:** one column at 390, as P-2 specifies. If two columns are kept, reserve the marker row (start the numeral below the marker) or step the numeral down at that width.
- **Acceptance:** 0 marker or text intersections on every plate list at four widths. `ov24` reports none at 768, 1024 and 1440 today.

#### N2 (P2): text-led news cards print the headline twice, with no inset

- **Repro:** `/games/mobile-legends/news` at four widths, and "More news" on `/games/mobile-legends/news/season-38-patch-notes`.
- **Evidence:**
  - Each card shows the headline in the plate and again as the h3 directly under it (4 of 4 cards).
  - The text under the plate sits 1 px from the card's border: the old bordered `immersive-card` shell is kept, and `news-card.css` sets the copy's padding to 0.
  - At ≥ 1024 the lead card is an empty 836 × 627 slab, and the side card stretches to its height with about 330 px of empty dark area.
  - Build 26 had compact, padded cards with one title (`art-director/r23/news-390.png`), so this is a regression (`n2-news-390.png`, `n2-news-1440.png`, `n2-article-more-news-390.png`).
- **Fix:**
  - Give text-led news cards the plate-card shell the other lists use: no outer border or background, with the copy under the plate on the page ground.
  - Show the headline once. Either the plate holds only the category and glyph and the h3 stays, or the plate's headline is the link and the copy carries only the meta.
  - Let the side card `align-self: start`, or drop the lead span when the lead has no cover.
- **Acceptance:** one headline per card; the copy's left edge equals the plate's; no card has empty space below its meta.

#### N3 (P2): the portal image downloads where the portal is hidden

- **Repro:** cold load of `/` at 390 (DPR 2) and 768.
- **Evidence:**
  - At 390, `mlbb-plate-960.avif` is fetched: 122,151 B. At 768, `mlbb-plate-480.avif`: 56,604 B.
  - The portal is `display: none` at those widths, and spec P-4 says "None".
  - The cause: the `<picture>` is always rendered, with `loading="eager"` and `sizes="(min-width: 1280px) 480px, 360px"`.
  - The phone homepage pays 122 KB for an image nobody sees.
- **Fix:** render the portal only at ≥ 1024. Either add `media="(min-width: 1024px)"` to the sources, with an empty `srcset` source for smaller widths, or don't render the component below 1024.
- **Acceptance:** 0 portal requests at 390 and 768. 1024 and 1440 unchanged (56,604 B and 122,151 B).

#### N4 (P3): F-16 still fails at 768

- **Repro:** `/admin` at 768 × 1024, collapsed rail, Discounts item.
- **Evidence:** the badge is 20 × 16 px and its "12" wraps, so it reads "1" with a "2" below (`admin-rail-768.png`).
- **Fix:** `white-space: nowrap` and an auto inline size (min 16 px) on `.admin-rail-count`.

#### N5 (P3): four packages render as 3 + 1 where four fit

- **Repro:** `/games/mobile-legends/boosting` at 1440 and 1024.
- **Evidence:** the package grid is 3 columns at 1312 px, so the 4th package sits alone in a second row with two empty columns. P-2's grid is `repeat(auto-fit, minmax(17rem, 1fr))`, which fits four across at 1440. The plates at that size are 4:3 slabs about 400 px wide holding two 64 px emblems (`n5-packages-1440.png`).
- **Fix:** use P-2's shared grid on the package list.

### Notes (not FAILs)

- **Rank-up at 1024:** the status card is taller than the first screen, so the turn waits for the scroll. That follows the in-view rule and is correct. If the team wants it to play on arrival at 1024 × 768, a smaller in-view threshold for this card would do it.
- **Account tile titles:** at 1440 and 1024, the authored titles "Mythical Glory 60★ · 4 Legend skins" and "Legend I account · starter collection" now wrap to a line-start "·" in the narrower P-2 tiles. This is authored catalog text, as ruled before.
- **The coins' dark disc over the portal art:** A's §6 question for the art director. Not judged here.
- **Hub bands:** services and featured share one sunken band. Acceptance only covers `/`; I note it for the art director.
- **Fixture strings, as before:** "USD Ready" / "×Standard", 35.50 → 64.00, "12500 USD", the "Global" / "Mobile Legends" payout cells, "Mythic account · draft".

**OBJECT:** N1, N2 and N3 (P2) block agreement. N4 and N5 are P3 and can ride along.
