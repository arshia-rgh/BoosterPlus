# ui-ux-pro-max · Review round 10 · Round-9 fixes (G1–G8) and the 3D endpoint coins (BT-10b round 1), build 12

20 November 2026, 18:10–19:30 Tehran. Servers 5301–5303 (fixture 8100) on `uxpro.localhost`. Shortcut sign-in for Maya, the owner and the booster. I started, stopped and restarted nothing, and saved nothing to the fixtures.

**Method:**
- Playwright 1.63 Chromium.
- **Coins:** headless GPU (checks passed), `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`.
  - Every coin run recorded the four checks: `visibilityState` "visible", rAF 121–122 frames in 2 s, `document.timeline` +1,000 ms in 1 s, and a test IntersectionObserver firing.
  - WebGL renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**.
  - Draw calls were counted by wrapping `drawElements`/`drawArrays`, and WebGL contexts by wrapping `getContext`.
- **Viewports:** 1440, 1024, 1023, 768, 767, 480, 479 and 390, with touch emulation at 768 and 390.
- **Keyboard:** checked. **Reduced motion:** both the device setting and the "Reduce motion" setting.

**Evidence:** `review-round-10/` (screenshots, `coins*.json`, `fixes.json`); scripts in `review-round-10/scripts/`.

## 1. Round-9 fixes

| # | Verdict | What I saw |
|---|---|---|
| G1 phone lock | **FAIL (F-1)** | **Fixed:** at 390 and 767, wanted accounts, coupons and catalog now show no edit controls, and coupons and catalog show "View …". Content, accounts, staff, boosters, news and media also show none.<br>**Still open:** Shop products keeps "New product draft", and clicking it opens the full create form at 390, with inputs and three jade buttons. Discounts keeps "New discount". See F-1. |
| G2 return to the list | **PASS** | I opened row 13, went back, and the row came back at exactly the same y (1440: 596 → 596; 1024: 530 → 530; 768: 656 → 656; 390: 561 → 561), with focus on its link. The "Orders" breadcrumb does the same at 1440, 1024 and 768.<br>`g2-return-1440.png` |
| G3 leave prompt on phones | **PASS** | At 390 and 479 it's a bottom sheet, 201 px tall and flush to the bottom, with 44 px buttons and focus on the heading. At 480 and 768 it's the centred 420 px dialog.<br>`g3-leave-390.png` |
| G4 cards | **PASS** | At 768 and 390, shop deliveries, submissions, customers, boosters and staff are card lists. Each card has one link and no buttons, and no blank lines show.<br>`g4-390-admin-shop-orders.png` |
| G5 sticky tabs | **PASS** | After scrolling 600–700 px, the record's section bar sits under the header: admin at 75 px (under a 64 px header; 67 px at 390), booster at 76 px. On phones it is one row that scrolls sideways (949/358, `overflow-x: auto`).<br>`g5-admin-390.png`, `g5-booster-390.png` |
| G6 one link per card | **PASS** | No row-menu button in the card lists at 768 or 390. |
| G7 staff banner chip | **PASS** | It shows only when it names a turn: "Booster's turn" (…0004) and "Customer's turn" (…0003). There's none on the completed …0007 ("Approved."). Same at all four widths. |
| G8 "Reduce motion" | **PASS** | **With the setting on and the device not reducing:** I loaded `/`, the hub, the configurator, shop, an order record and `/account`, hovered and scrolled. 0 elements have a transition or animation longer than 1 ms, and `document.getAnimations()` finds none running. Scroll behaviour is `auto`.<br>**Without the setting:** the same pages have the normal 140 ms transitions (51–82 elements). |

**Notes B took:**
- **"Customer ID copied.":** heard.
- **"Applies at once.":** under Motion.
- **Booster pay in mono:** seen.
- The other notes B took I didn't re-measure separately.

**Notes B left:** I accept them as notes, the fixture artefacts included. The coupon "View" disclosure shows mismatched label and value pairs, which are the random fixture values B lists.

## 2. BT-10b · 3D endpoint coins

| Check | Verdict | What I saw (headless GPU, checks passed) |
|---|---|---|
| Where they appear | **PASS** | **Home at 1440 (DPR 2) and 1024:** 2 `canvas.rank-medallion`, 72 px and 80 px, both `data-medallion="ready"`.<br>**Package page at 1440 and 1024:** 2 canvases, 56 px, in the From/To rows.<br>**Configurator:** 2 coins once a climb is chosen (Epic → Legend); none before a climb exists, which is correct. |
| Tier matrix | **PASS** | **No canvas and no medallion chunk** on home, package and configurator at 1023, 768 (touch), 390 (touch, DPR 3), 1440 with touch, device reduced motion, the "Reduce motion" setting, Save-Data, Light (4 GB, 4 cores) and Static (forced colours).<br>**At ≤ 1023, on touch, and under either reduced motion:** only the 1 KB slot chunk loads, no gate.<br>**With Save-Data, Light or Static:** the gate loads and then refuses. |
| Look at rest | **PASS** | **Face:** the same emblem, at the same size and colour, as the flat version.<br>**Plate:** a dark disc with a faint rim. In the ten-stop track it reads as one with the other stops' dark circles, not as a heavy disc. The package rows read cleanly.<br>`look-home-coin.png` and `look-home-flat.png`; `look-pkg-coin.png` and `look-pkg-flat.png` |
| Performance | **PASS** | **Draws at rest:** 0 in 2 s, on every coin route.<br>**Renderer:** one shared renderer context per page, besides the gate's probe context, which it releases.<br>**Loading:** the medallion chunk (115,310 B) starts at 103–137 ms, after `loadEventEnd` (55–70 ms). A's LCP order stands. |
| Context loss | **PASS** | After `loseContext()`, `data-medallion` drops on both endpoints and the 2D emblems show (10 on home, 2 on the package page). After `restoreContext()`, both are `ready` again. |
| Money | **PASS** | On the configurator, Epic → Legend, then the goal changed to Mythic. The estimate slot kept its position, opacity 1 and `transform: none` in all 182 frames; only its words changed.<br>In this fixture the estimate needs required preferences before showing a price, so a priced first fill came from A's money check, not mine. |
| Keyboard and screen reader | **PASS** | Each canvas is `aria-hidden="true"`. The endpoint stops keep their names ("Epic", "Legend"). Tabbing through the configurator never lands on a canvas. |
| The coin turn | not judged | Not in build 12, as the brief says. On a goal change the canvas count went 2 → 1 → 2 for a moment (the coin re-attaching at its new stop). The arrival-turn work covers that. |

## 3. B's deviations

| Deviation | Verdict |
|---|---|
| Coupons: phone "View" disclosure | Accepted. It's read-only and opens in place. |
| "Reload catalogs" on phones | Accepted. It only reads. |
| G2: centring when the old place no longer fits | Accepted. I didn't reach that case: the old place always fitted. |
| Coin download | Accepted. About 115 KB, after load, only at ≥ 1024 with a fine pointer on the Full tier. Phones and touch get only the 1 KB slot. |

## Failures

### F-1 · G1 / R-088: Shop products and Discounts still offer create actions below 768 (P2)

- **Repro:** 390×844 (also 767), signed in as owner.
  - **`/admin/shop`:** there's no notice card. "New product draft" is a jade link. Clicking it goes to `/admin/shop?new=1` and renders the full create form: "Product game" select, "New product title" input, and jade "Cancel new product" and "Create product draft" buttons. So a phone can start an edit, against "every admin editor is read-only below 768, with no inputs rendered".
  - **`/admin/discounts`:** a jade "New discount" link leads to `/admin/discounts/new`, which then shows the lock notice. That's a primary action that goes to a dead end.
- **Screenshots:** `review-round-10/g1-390-admin-shop.png`, `g1-390-admin-shop-after-click.png`, `g1-390-admin-discounts.png`.
- **Fix:**
  - Include the shop page's "New product draft" and its create form, and the discounts "New discount" link, in G1's phone-hidden rule (`[data-editor-region]` under `body[data-editor-locked]`).
  - Give `/admin/shop` the notice card below 768, like the other editors.
  - Search, filters and the lists stay.

## Notes (not failures)

- **N-1 · Coupon "View" disclosure labels.** It reads "Discount · Standard minor units USD", "Minimum subtotal (minor units)" and similar. The values are fixture noise, but "(minor units)" is engineering wording; worth the copy review.
- **N-2 · Coin re-attach on a goal change.** For one frame there's one canvas on the configurator. Check the arrival-turn build for the "no 2D flash at the new stop" promise.

## Limits

- Coins: headless GPU (checks passed), not a visible pane; no physical device.
- No screen reader; the accessibility tree was read through attributes.
- The configurator's priced estimate wasn't reachable without the required preferences.
