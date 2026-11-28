# Unslop · round 25 · build 28

**Build:** I checked the served manifests at the start of the round, and all match the brief:
- Storefront and moments: `manifest-c3375c88` / `root-C75z7t-n`.
- Admin: `manifest-48ca3fbf` / `root-BcWdNxpA`.
- Booster: `manifest-d84aac8b` / `root-DuDLCrvI`.

**Setup:**
- Host `unslop.localhost`; screenshots in `screenshots/r25/`.
- Scripts in my scratchpad:
  - `ae25.mjs`: AE1/AE13 network, AE2 badges, F-12 and AE4;
  - `ae2b.mjs`, `ae2c.mjs`: the rail's clipping;
  - `ae58.mjs`: AE5 and AE8;
  - `jade25.mjs`: the AE6/AE7 class sweep;
  - `ov24.mjs`: AE10 overlap;
  - `p25.mjs`: proposal acceptance;
  - `gpu25.mjs`, `done7.mjs`, `rmm.mjs`, `l519.mjs`: GPU timing and the moments;
  - `sweep25.mjs`, `ab25.mjs`, `kb24.mjs`, `kbv25*.mjs`, `y1.mjs`, `y2.mjs`, `states19.mjs`, `cls25.mjs`: the closing pass.

## Part 1: re-checks

### Blocking items (P2)

| ID | Verdict | Evidence |
|---|---|---|
| AE1 portal on phones | **PASS** | Cold loads of `/` at 390 and 768, with and without `Save-Data: on`: 0 `/artwork/portal/` requests. At 1024 the 480 AVIF loads and at 1440 the 960 AVIF, at once. LCP is `#home-title` and CLS is 0 at both. |
| AE2 rail badges | **FAIL, P2**, finding U1 | The wrap is fixed: at 768, "2" (18×16), "12" (26×16) and an injected "99+" (33×16) are one line each. But the pill now outgrows the collapsed rail, which clips it. See U1. |
| AE3 coverless news cards | **PASS** | `/games/mobile-legends/news` and "More news" on `season-38-patch-notes` at four widths: each headline appears once. The copy's left edge equals the plate's, as on the shop and account tiles, and no card has an empty band below its meta. |
| AE10 shop at 390 | **PASS** | One column at 390. `ov24` finds 0 marker–numeral overlaps at 390, 768, 1024 and 1440. "Weekly Diamond Pass" wraps and isn't clipped. |
| AE11 rank-up at 1024×768 | **PASS** | GPU run, below. At 1024×768, 1366×768 and 1280×800 the coin is in view at scroll 0 and turns on load. One flag is written, and the rows show their final state on scroll with no replay. Reload and reduced motion are unchanged. |
| AE13 hub banner on phones | **PASS** | Hub banner requests: 640 w at 390, 960 w at 768 and 1024, and 1920 w only at 1440, so there's no 1920 request below 1024. For LCP I rely on B's measurement: cold 5,820 ms against 5,468 ms on build 26 (+6.4%, within ±10%), and warm 748 ms against 732 ms. |

### Also fix (P3)

| ID | Verdict | Evidence |
|---|---|---|
| AE4 one primary on packages | **PASS** | On `/packages/epic_to_legend` at 390 and 768 I scrolled the page in 120 px steps. At every position exactly one jade-filled action is on screen; the bar's "Continue" hides while "Review order" is in view. |
| AE5 line-start "·" on tiles | **PASS** | Account and listing tile titles at four widths: no line starts with "·". The separator is glued (`title-glue`). |
| AE6 / AE7 jade on status | **PASS** | `jade25`, an independent probe with every disclosure open: 52 routes × 2 widths (104 loads) across all three apps. It finds 0 jade colours, borders, outlines, shadows or pseudo-elements on non-interactive elements. A sanity run without the allowlist does flag links and buttons, so the probe can see jade. The order timeline rule and the wanted chip are neutral. |
| AE8 featured title once | **PASS** | Three featured offers on home and hub. The plate holds only the kind word, and the title appears once, under the plate. See note 1. |
| AE9 auto-fit grid | **PASS** | Boosting has four packages in one row at 1440 and 3 + 1 at 1024 (auto-fit gives three columns at that width, so this is expected). Accounts at 1440 is 4 + 1. |
| AE12 service-page bands | **PASS** | Shop, accounts and news each have one sunken `game-local-content` band. On boosting the sunken band is followed by `boost-custom-band`, then the FAQ on canvas. See note 3. |
| F-12 "Grandmaster" | **PASS** (owner decision) | No soft hyphen anywhere, one line, 13 px, on `/`, boosting, the configurator and the rank-up page at four widths. See note 2 for a spacing issue at 768. |

### Build-27 passes still hold

| Item | Verdict | Evidence |
|---|---|---|
| AC1–AC5 | **PASS** | `ab25`, below: the wallet, price breakdown, discount queue and case checklist amounts are all champagne and tabular. No "Offer:" or "Transfer:" raw text, and no jade status text. |
| AD1, DP1, DP2 | **PASS** | Each payment breakdown amount is on its own label's row, in champagne. No "Selections changed" on a fresh load. Status chips are neutral. |
| F-02 to F-08 | **PASS** | Tab underline, one tracker, package composition (From/To rows are the known gap), FAQ by service, the rail with no tint, and overview tiles: unchanged since round 24. |
| P-1 ladder hero | **PASS** (known gap) | Pair boxes are 128/160 px at 1440 and 96/120 px at 1024, with none at 768 or 390. "Build this climb" ends at y = 592 at 1440 and y = 530 at 1024. LCP is the h1 and CLS is 0. |
| P-2 tile language | **PASS** | The round-24 N1, N2 and N5 failures are fixed by AE10, AE3 and AE9. |
| P-3 rank-up | **PASS** | GPU run, below. |
| P-4 portal | **PASS** | 480/360 px; the failure fallback keeps its height, CLS 0; AE1 fixed the bytes. |
| P-5 hub banner | **PASS** | Ratio 2.333 at four widths. The first service row's top is at 758 / 724 / 878 / 528. |
| P-6 section rhythm | **PASS** | Home alternates sunken and canvas, with 48/64/96 px padding. The empty and error scenarios still have no two sunken bands together. |

## GPU timing

**Window and liveness:** the coordinator opened my window after ui-ux-pro-max's, with every other session paused. The coordinator confirmed the one threejs process I saw was suspended (state T, 0% CPU). Liveness passed on every run:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible;
- rAF 120–122 in 2 s;
- `document.timeline` +2,017 to 2,033 ms;
- a test IntersectionObserver fired within 1 ms.

### Home pair (P-1)

| Run | Turn (goal coin) | Draws | Largest gap |
|---|---|---|---|
| 1440 run 1 | 324 ms | 21 | 17 ms |
| 1440 run 2 | 327 ms | 21 | 18 ms |
| 1440 run 3 | 326 ms | 21 | 18 ms |
| 1024 | 345 ms | 22 | 18 ms |

- The canvases sit exactly over their boxes (Δcentre 0, 0): 128/160 px at 1440 and 96/120 px at 1024.
- At rest: 0 draws over 2 s, both before and after the turn.
- With no motion setting: 2 canvases at 1440 and 1024, 0 at 768 and 390. Under device reduce and under the Preferences setting: 0 canvases and 0 running animations at every width.

### Rank-up (P-3, AE11) on 5304, `/orders/f188c5f3…0007/progress`

| Viewport | Scroll at seen | Coin in view | Turn | Flags | After scrolling to the bottom | CLS |
|---|---|---|---|---|---|---|
| 1440 × 900 | 0 | yes | 343 ms | 1 | 22 draws, no replay | 0 |
| 1024 × 768 | 0 | yes | 343 ms | 1 | 22 draws, no replay | 0 |
| 1366 × 768 | 0 | yes | 342 ms | 1 | 22 draws, no replay | 0 |
| 1280 × 800 | 0 | yes | 342 ms | 1 | 22 draws, no replay | 0 |

- The canvas is 144 px, centred in the 160 px box.
- At 650 ms and 950 ms after seen the draw count stays at 22. The one animation still running is the header's scroll-linked edge.
- On reload: no canvas, no `data-moment-play`, no scene request, and still one flag.
- At 768 and 390, and at 1440 under device reduce and under the Preferences setting: no canvas and no face or Three.js download. The 2D emblem shows at 120, 96, 160 and 160 px.
- The 0.0265 CLS that `sweep25` recorded once at 1440 came while other sessions were loading the machine. On the GPU it measured 0 at four viewports, and `cls25` measured 0 in 9 quiet loads. I don't count it.

### Moments (5304)

Unchanged from round 24:
- **Payment:**
  - At 390 it holds behind the tab bar (step top 815, bar top 779), with no flag after 2.5 s.
  - Scrolled to mid-screen it plays and writes one flag.
  - Under device reduce and the setting it lasts 0.01 s.
- **Completed:** one flag at 1440 and 390, and no rewrite on reload.
- **Ineligible** (in progress): no moment and no flag.

## Part 2: closing whole-product pass

**Sweep:** `sweep25`, the round-21 route list, 132 routes × 4 widths = **528 loads**, all finished. I paused it for the GPU block and resumed it from 460.
- **Zero failures** in every category:
  - no status of 400 or above;
  - no horizontal page overflow;
  - no console errors;
  - no broken images;
  - exactly one h1 everywhere;
  - no line-start dots;
  - no raw keys.
- **CLS:** the single 0.0265 on the rank-up page was under load; see above.
- **Remaining flag:** the account listing's "Continue" × 2 at 768 and 390, the in-page button plus the phone bar. This is the round-18 note.

**Money probe:** `ab25`, 56 routes × 4 widths = 224 loads with every disclosure open, 1,689 amounts in total. There are 0 white, proportional or jade standalone amounts and 0 raw keys. Every flag is identical to round 24 and is a known pass or false positive:
- the "12500 USD" fixture crypto amounts;
- split `ui-money-*` spans;
- amounts inside sentences and action labels ("You need USD 207.89 more.", "Top up USD 207.89", "Pay USD 20.00", the payout "Accepted wallet amount" line, and the seller discount proposals);
- "Mythic account · draft";
- the legal text's word "shop";
- "Mobile Legends account";
- "· 2 of 240 listed" and the glued title separators;
- one wrapped staff-preview title in the shop history at 768.

**Y1:** 0 failures at 390, 768 and 1440 across the three motion modes. **Y2:** supplier settings CLS 0 on all 40 cold loads.

**States:** the empty and error states at 390 and 1440 on 19 routes are identical to round 24.

**Keyboard:** `kb24` checked 54 route-width pairs at 390 and 1440, with 0 stops in main missing a ring.
- 16 flags are the known pattern: the tile links (featured, shop "View details", news and accounts) and the admin rows draw the ring on their card or row, not on the link itself.
- I checked those by tabbing (`kbv25*`): a 3 px pale ring surrounds the whole card (`kb-shop-390.png`, `kb-home-1440.png`), and the admin tables show a 2 px outline.

**Jade, champagne and motion:**
- Champagne appears only on money; none on the plates, pair, portal, banner or rank-up card.
- Jade appears only on actions, selection, rings, the track stroke and the tab underline (`jade25`: 0 non-interactive hits).
- Nothing moves near money.

### Findings

#### U1 (P2): AE2, the badge now outgrows the collapsed rail and is cut off

- **Repro:** `/admin` at 768 × 1024, owner, collapsed rail. Discounts shows "12"; to test the largest case, put "99+" into any `.admin-rail-count`.
- **Evidence:**
  - `.admin-rail-nav` has `overflow: auto` and is 48 px wide (scrollWidth 54), so it clips at x = 56.
  - The badge starts at x = 36 and grows to the right: "12" spans 36–62 and "99+" spans 36–69.
  - The pill's right end is cut on "12", and "99+" loses its "+", so it reads "99" (`ae2-12-768.png`, `ae2-99plus-768.png`, `ae2-rail-768.png`).
  - The rail now scrolls sideways by 6 px.
  - The no-wrap half of AE2 is fixed, but a clipped count is still a wrong count.
- **Fix:** anchor the badge to the icon's end (`inset-inline-end`) so a wider pill grows leftward over the icon, or set `overflow-x: visible` (or `clip` with room for the badge) on the collapsed rail.
- **Acceptance:** at 768, "2", "12" and "99+" are fully visible inside an unclipped pill, and the rail's scrollWidth equals its clientWidth.

### Notes (not FAILs)

1. **Kind-word plates (P3, art direction).** Coverless news plates and featured plates are large dark slabs that hold only a kind word: "Patch notes", "Guides", "In-game item", "Account" or "Boost package" (`kb-home-1440.png`, `ae8-featured-*.png`). This is consistent with P-2's typographic tile and AE3/AE8 now pass, but on home and the hub three such slabs in a row carry little information. That's for the art director.
2. **"MasterGrandmaster" (P3).** On `/games/mobile-legends/boosting` at 768 the ladder labels "Master" (x 198–243) and "Grandmaster" (x 245–327) sit 2 px apart and read as one word (`f12-ladder-768.png`). At 820 and 900 they separate. A minimum gap between labels, or a smaller label size at that width, would fix it.
3. **Bands.** `/accounts` (all games) has no sunken band. A 64 px canvas strip sits between the last band and the footer on the service pages. Both are acceptable under P-6 as written.
4. **Fixture strings, as before:** "USD Ready" / "×Standard", 35.50 → 64.00, "12500 USD", the "Global" / "Mobile Legends" payout cells, "Mythic account · draft". The five identical "Processing · customer withdrawals" tiles also remain.

**OBJECT:** U1 (AE2, P2) blocks agreement. All other AE items, F-12 and the build-27 passes hold. Notes 1–3 can ride along.
