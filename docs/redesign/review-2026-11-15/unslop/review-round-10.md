# Unslop: implementation review, round 10 (build 12)

Scope, from `implementation/round-brief-10.md`:

- re-checks of the round-9 fixes (G1 to G8);
- BT-10b round 1, the 3D endpoint coins.

## How it was checked

- **Browser:** Playwright Chromium, labelled **headless GPU (checks passed)**.
  - Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
  - The draw counts come from patching `WebGL2RenderingContext.drawElements/drawArrays` before page code ran.
- **Servers:** `unslop.localhost`: storefront 5301, admin 5302, booster 5303, moments 5304. The fixtures were not restarted; the review ran at 18:10 Tehran.
- **Viewports:** 1440×900 at DPR 2, 1024×768 at DPR 1, 1023, 768×1024 touch, 767, 390×844 touch, 360×740.
- **Reduced motion:** the device setting and the in-app setting.
- **Screenshots:** in `screenshots/r10/`.

## Results

| Item | Verdict |
|---|---|
| **G1 R-088 phone lock** | **FAIL 1** (the shop editor is missed) |
| G2 R-090 return to the row | PASS |
| G3 F6 leave prompt on phones | PASS |
| G4 R-091 cards | PASS (spot check) |
| G5 R-092 sticky tabs | PASS (spot check) |
| G6 one link per card | PASS |
| G7 staff banner chip | PASS (spot check) |
| G8 "Reduce motion" stops all motion | PASS |
| BT-10b coins: look | PASS (one note) |
| BT-10b coins: tier matrix | PASS |
| BT-10b coins: performance | PASS |
| BT-10b coins: money | PASS |
| BT-10b coins: keyboard and screen reader | PASS |
| B's deviations and the cost of the coins (§3) | Accepted, with one remark |

The missing coin turn is not judged, as the brief asks.

## Round-9 fixes

### G2 R-090 return: PASS

Each case below: centre the row, open it, press Back.

| Width | Row | Before (row top @ scrollY) | After Back |
|---|---|---|---|
| 1440 | 21 | 505 @ 735 | **505 @ 735**, focus on the row link |
| 1440 | 9 | 476 @ 284 | 476 @ 284, focused |
| 1024 | 21 | 410 @ 828 | 410 @ 830, focused |
| 390 | card 13 | 400 @ 1333 | 400 @ 1333, focused |
| 390 | card 21 | 400 @ 2166 | 400 @ 2166, focused |

The row comes back to the same place on screen, with a visible focus ring. This closes my round-9 FAIL 2.

### G3 F6 leave prompt on phones: PASS

Repro: `/sell/new?slug=mobile-legends`, type, then "← Selling".

| Width | Result |
|---|---|
| 390 | Bottom sheet, 201 px tall, from y = 643; buttons 44 px |
| 360 | Sheet 224 px tall, the heading wrapped to two lines; buttons 44 px |
| 768 | Compact dialog, 420 × 201 px |

The page stays visible above the sheet (`r10/g3-390.png`). This closes my round-9 FAIL 1.

## FAIL 1 (G1, R-088): the shop's "New product draft" still opens a create form on phones

- **Repro:**
  1. Sign in as owner and open `/admin/shop` at 390×844, and at 767.
  2. A jade "New product draft" link (`/admin/shop?new=1`) sits under the h1.
  3. Tapping it opens the "New product draft" form with live inputs: "Product game" (select) and "New product title". It also shows a "Create product draft" button and a jade "Cancel new product" button.
  4. No "Editing needs a larger screen" notice appears (`r10/g1-shop-390.png`, `g1-shop-new-390.png`).
- **Why it fails:** G1 says every add and create control in the admin is hidden below 768, and lists the shop editor. R-088's acceptance is "no inputs rendered".
- **What does work:** coupons (5 "View CODE" disclosures and no "New coupon"), the catalog, wanted accounts, news, accounts and staff show no create, save or delete control at 390.
- **Fix:**
  - Mark the shop create link and the `?new=1` form as `data-editor-region`, or whatever selector G1's rule uses, so both are hidden below 768.
  - Show the notice card on `/admin/shop` as on the other editors.
  - The rule should also cover `?new=1` opened directly from a link.
- **Design note:** "Cancel new product" is jade-filled next to the jade "Create product draft" and the jade "New product draft". That is three primaries on one phone screen; Cancel should be a text or secondary button.

### G8 "Reduce motion": PASS

- With the in-app setting on "Reduce motion", `/`, the configurator and the hub run 0 animations and have no element with a transition over 0.02 s.
- On `/orders` the only transitions left are `background-color` and `border-color` at 150 ms on `.order-card`. They are the same under the device setting. Colour fades aren't motion, so this is correct.
- `scroll-behavior` is `auto`.
- The coins never load under either setting (see the matrix below).

### G4, G5, G6, G7: PASS (spot checks)

- **G6:** booster and admin card lists have one link each, and the row menu is gone from the cards.
- **G5:** the record section bar sticks under the header.
- **G4:** the directory and submissions are cards.
- **G7:** the staff banner shows "Your turn" only where it names a turn.

These were raised by other reviewers. I saw nothing broken in them.

## BT-10b round 1: the 3D endpoint coins

### Tier matrix: PASS

Each run was a fresh context. "Coins" means two `canvas.rank-medallion` elements with `data-medallion="ready"`.

| Case | Home | Configurator | Package | Chunks requested |
|---|---|---|---|---|
| 1440 DPR 2, fine pointer | coins | coins once a climb is chosen | coins | slot, gate, medallion, CSS |
| 1024 DPR 1, fine pointer | coins | coins once chosen | coins | same |
| 1023 | flat, no canvas | flat | flat | slot only |
| 768 touch | flat | flat | flat | slot only |
| 390 touch | flat | flat | flat | slot only |
| Device reduced motion | flat | flat | flat | slot only |
| In-app "Reduce motion" | flat | flat | flat | slot only |
| Save-Data | flat | flat | flat | slot and 2 KB gate, no medallion |
| 1440, coarse pointer and no hover | flat | flat | flat | slot only |

- **Configurator:** a fresh visit has no endpoints, so it has no coins. After choosing Epic → Legend, both endpoints attach ("Epic" and "Legend" ready). After a goal change to Mythic they move to "Epic" and "Mythic", with 20 draws for the re-attach and no turn, as the brief says.
- **Staff apps:** no canvas, consistent with A's lifecycle run.

### Performance: PASS

- **At rest:** 0 draws over 2 s on all three routes at 1440 and 1024, after the coins drew (87 draws on the first attach on the configurator).
- **Loading:** the medallion chunk loads after load.
- **One renderer:** one shared renderer; `__playoraMedallions` exposes `memory` and `shaderReport`.
- **Context loss:** I couldn't reach the shared renderer's context from the page to force a loss, so this rests on A's `loseContext()` run (both 2D emblems returned).

### Money: PASS

- The configurator estimate's text changed only through its own values: "From Epic V to Legend V, 0 stars" → "From Epic V to Mythic, 0 stars". The coins sit in the ladder, away from the price card.
- A's money check covers the frames.

### Keyboard and screen reader: PASS

- The canvases are `aria-hidden="true"`.
- The endpoint stops keep their names (focus on Epic: `aria-label="Epic"`, role `option`).
- The coin adds no tab stop.

### Look: PASS, with one note

**Screenshots:**
- home and configurator: `r10/coins-home-coin.png` against `coins-home-flat.png`;
- package: `coins-pkg-coin.png` against `-flat.png`;
- close crops: `zoom-*.png`.

**Findings:**
- **Face colour:** equals the flat emblem. Epic's teal and Legend's gold and red are unchanged.
- **Plate:** on the hero ladder the plate sits inside the existing endpoint ring and doesn't read as a heavier disc than the eight other stops. On the package rows it shows as a darker round behind a slightly larger emblem. That is quiet, and fine.
- **Overlay:** nothing outside the endpoints changes, consistent with A's 0.072%.

**Note: at rest the coin is almost indistinguishable from the flat emblem.** On the hero, at 1440 DPR 2, the difference between `zoom-home-coin.png` and `zoom-home-flat.png` is a few pixels of edge light on the rim. Until the turn arrives, the coins add a 2 KB gate and about 118 KB of deferred three.js on desktop for a change most visitors won't see. That is the owner's call (OA-2) and the coin is honest about it. But the turn, due next build, carries the whole value, so judge the coins again then on that, not on the still frame.

## B's deviations and the cost of the coins (§3)

- **Coupons "View CODE" disclosure:** accepted. It is read-only and in place, with 5 disclosures at 390.
- **"Reload catalogs" on phones:** accepted, because it only reads.
- **G2 centring when the old place no longer fits:** accepted. It wasn't needed in my runs, which returned to the exact place.
- **Coin download:** about 118 KB deferred after LCP, desktop and tablet 1024 only, and about 2 KB more initial per route. Accepted on the terms above; phones and tablets fetch nothing extra. See the note under Look about what the still coin buys.

## Notes B left (judged as notes)

The selected tab as a jade pill, "Add availability" as the primary, the collapsed-rail badges, the booster "View assignment" `?section=` link, click-outside focus on Remove window, and the fixture artefacts (the wallet chip against the wallet page, "proposed net", agenda ids, `/admin` tiles linking to the game, random coupon values) are all unchanged and not failed.
