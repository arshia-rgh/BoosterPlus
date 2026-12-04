# Impeccable: review round 10 (round-9 fixes G1–G8, BT-10b round 1)

20 November 2026, build 12.

**Servers on `impeccable.localhost`:**
- 5301 storefront (fixture 8100);
- 5302 admin as `owner`;
- 5303 booster as `booster`;
- 5304 moments (fixture 8101).

**Browser:** headless Chromium.
- **Coin runs and the G8 check:** `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, labelled **headless GPU (checks passed)** per `environment.md` §10.
- **Renderer:** `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
- **Liveness:** visible; 121 rAF in 2 s; `document.timeline` advanced 2,017 ms; test IntersectionObserver fired in 4 ms; context not lost.

**Viewports:**
- 1440×900 (DPR 2), 1024×768 and 1023×768 (DPR 1), 1000×800 (resize);
- 768×1024 and 390×844 with touch (DPR 3), 479×844;
- 1440 with touch;
- reduced motion through the device and through the setting (`playora.motion=reduce`);
- Save-Data, the Light tier (4 cores, 4 GB) and the Static tier (forced colours).

**Inputs:** real clicks, key presses (Tab, Escape) and history navigation.

**Evidence:**
- screenshots in `screenshots/r10/`;
- scripts in my scratchpad (`r10a–e.mjs`), with outputs quoted below.

**Result:**
- G1 FAILs on one leftover create form.
- G2–G8 PASS.
- BT-10b PASSES on every check, with notes on what the coins cost and what they currently show.

| Item | Verdict |
|---|---|
| G1 R-088 phone lock | **FAIL**: Shop products' "New product draft" opens a create form at 390 |
| G2 R-090 return | **PASS** |
| G3 leave prompt on phones | **PASS** |
| G4 R-091 cards | **PASS** |
| G5 R-092 sticky tabs | **PASS** |
| G6 one link per card | **PASS** |
| G7 staff banner chip | **PASS** |
| G8 "Reduce motion" stops all motion | **PASS** |
| B's notes taken / left | Judged as notes |
| BT-10b look | **PASS**, with one note |
| BT-10b tier matrix | **PASS** |
| BT-10b performance (rest, renderer, context loss, LCP order) | **PASS** |
| BT-10b money | **PASS** |
| BT-10b keyboard and screen reader | **PASS** |
| B's deviations and the coin cost | Accepted, with one condition on the cost (§3) |

---

## 1. Round-9 fixes

### G1 R-088 phone lock: FAIL
**What now works at 390:**
- **Catalog:** the notice card, search and "Reload catalogs" only. The create form is gone.
- **Coupons:** the notice and a "View CODE" disclosure per coupon. No Edit and no "New coupon".
- **Wanted accounts:** the notice, the Game filter and "View on site". No Add, Move, Edit, Hide or Delete.
- **Accounts:** no "Add a PLAYORA account", including on `?new=1`.
- **Staff:** no "Add staff access".
- **News:** no "New article draft".
- **Shop product editor, discount editor, content and payment policy:** the notice and no inputs.
- **At 1024:** every control is back (coupons' Edit/New, wanted accounts' Add/Move/Edit/Hide/Delete, the catalog create form).

**What still fails:**
- **Repro:** `/admin/shop` at 390×844, as owner (`g1-New-product-draft-390.png`).
- **Problem:** the jade **"New product draft"** link (`/admin/shop?new=1`, no `data-edit-entry`) is still the page's primary. Tapping it opens the "New product draft" panel with "Cancel new product", a **Product game** select, a **New product title** input and **"Create product draft"**. That is a working create form on a phone, with no notice card.
- **Fix:**
  - mark "New product draft" and its `?new=1` panel with `data-edit-entry`, as was done for accounts' `?new=1`;
  - also mark the "New discount" link on `/admin/discounts`. Its destination is locked (notice, no inputs), but the entry still shows, unlike every other list.

**Notes (not part of the FAIL):**
- **Coupon "View" list markers:** the "View CODE" items render with the list's disc marker ("• View PLAYORA10"; `g1-coupon-view-390.png`). Remove the `list-style`.
- **Coupon facts wording:** the facts use code wording: "Minimum subtotal (minor units)", "Maximum discount (minor units)", "Standard minor units USD". Show the amounts in USD as the 1024 editor does.
- **Fixture:** the values themselves are random, e.g. "View PLAYORA10" opens Name "SEASON38" and a minimum of "Mobile Legends". That's the fixture, per B.

### G2 R-090 return: PASS
| Width | Row | Before | After Back | After breadcrumb or sidebar |
|---|---|---|---|---|
| 1440 | 15, "Order d4fccc3d" | top 256 | 256 | 256 |
| 1024 | 15 | 256 | 256 | 256 |
| 390 | card 7 | 339 | 339 | 339 |

- **Focus:** on the row's link ("Order …") every time.
- **Screenshots:** `g2-return-*.png`.
- **Focus ring:** after a pointer-driven return, no ring shows. That's correct `:focus-visible` behaviour.

### G3 leave prompt on phones: PASS
| Width | Shape | Size and position | Corners |
|---|---|---|---|
| 390, 479 | auto-height bottom sheet | 0,643, 390×201 or 479×201, flush to the bottom | 16 px top radius |
| 768, 1440 | centred dialog | 420×201 | 16 px |

- **Buttons:** "Stay" 77×44 and "Leave without saving" 201×44.
- **Focus:** on the heading.
- **Escape:** closes and stays on `/sell/new`.
- **Page:** visible above the sheet.
- **Screenshots:** `g3-leave-*.png`.

### G4 R-091 cards: PASS
At 768 and 390: no `<table>`, one link per card and no sideways scroll.

| List | Card at 768 / 390 | Content |
|---|---|---|
| Shop deliveries | 102 / 125 px (was 269) | "Order cdebd876 · Delivery processing · Mobile Legends · Staff delivering · Supplier delivery · USD 7.99 · Updated 20 Nov" |
| Submissions | 76 / 98 px | |
| Customers | 76 px | name and email only; the empty "Account" line is gone |
| Boosters | 76 px | |
| Staff | 76 / 98 px | |

Screenshots: `g4-*.png`.

### G5 R-092 sticky tabs: PASS
**Admin `…0004`:**
- 1440: the section bar moves from y 389 to y 64 (header bottom 64) after scrolling.
- 390: it moves to y 56 (header bottom 56). It is one row that scrolls sideways (949 / 358 px).

**Booster `…0004`:**
- 64 at 1440 and 56 at 390.
- The bar is 69 px and one line (360 / 358 px of tabs).

**Short records** (`…0011`, `…0015` at 1440): the page is too short to reach the sticky point (max scroll 141), so there was nothing to stick there.

Screenshots: `g5-*.png`.

### G6 one link per card: PASS
- **Orders cards:** one link each. The only other control is the customer reference's copy button ("Customer c0ffee00, copy full ID"), which isn't a destination.
- **Other card lists:** no row menu in shop deliveries, submissions, customers, boosters or staff.

### G7 staff banner chip: PASS
| Record | Chip |
|---|---|
| Admin `…0004` | "Booster's turn" |
| Admin `…0011` | "Customer's turn" |
| Admin `…0015`, `…0016` | none |
| Booster `…0004` | "Your turn" |

This holds at 1440 and 390.

### G8 "Reduce motion" stops all motion: PASS
Checked with the device at no-preference and `playora.motion=reduce`, on headless GPU.

**Storefront routes:** `/`, the hub, the configurator, shop, an account detail, `/account` and a support thread.
- **With the setting on:** `data-motion="reduce"` is set. No running animation, either early (150 ms after DOMContentLoaded) or after scrolling. `header-edge` doesn't run, and hover transitions are 0 s or 1e-5 s.
- **With the setting off:** `header-edge` runs, the home ladder's 600 ms first fill runs, and card hover is 0.14 s. So the comparison is live.

| Case | Setting on | Setting off |
|---|---|---|
| Account media viewer | no animation | `translate` 280 ms and two `media-viewer-fade` 140 ms |
| "Wanted accounts" jump | 2 distinct `scrollY` values (a jump) | 37 (smooth) |
| 5304 `…0005/payment` "Paid" fill | jumps `inset(0 100% 0 0)` → `inset(0)` with no frames between | — |
| `/booster`, `/booster/calendar` | no running animation | — |

### B's notes
- **Taken:** confirmed where I passed them: the coupon facts, the mono booster pay and the reports intro.
- **Left:** judged as notes, per the brief, and not repeated here.
- **Carried from rounds 8–9 (still a note):** "Mythical Honor" and "Mythical Glory" read as one phrase on the 1440 ladders. The home hero shows it too (`coin-full-home.png`).

---

## 2. BT-10b round 1: the 3D endpoint coins

### Look: PASS, with one note
I compared, pixel by pixel at DPR 2, the Full tier (`coin-home-ladder-1440.png`, `coin-pkg-1440.png`) against the same pages with "Reduce motion" (`flat-home-ladder-1440.png`, `flat-pkg-1440.png`). All difference (channel delta > 12) is inside the two endpoint boxes; nothing outside them changes.

**Face colour:** the coin's mean colour over each endpoint band is within 3–6 levels per channel of the flat emblem.

| Endpoint | Coin (RGB) | Flat (RGB) |
|---|---|---|
| Home, Epic | 53,71,62 | 48,67,58 |
| Home, Legend | 86,87,66 | 83,84,62 |
| Package, both rows | 50,61,54 | 44,55,48 |

The room light lifts the face slightly; hue and saturation match. The face is the approved emblem.

**Plate:**
- At rest, `#07110d` with the steel rim reads as the same dark disc the other eight stops sit on.
- It doesn't look like a heavy puck next to them (`coin-full-home.png`, crops in my scratchpad).
- The only visible cue is a faint edge and a little depth on the emblem's bevels.

**Note:** at rest on build 12 the coin is very close to the flat emblem; I had to diff the pixels to be sure which was which. That is what OA-2 asked for ("no heavy disc"). It also means the visible payoff depends on the arrival turn coming in the next build. See §3.

### Tier matrix: PASS
"Coins" means 2 `canvas.rank-medallion`, both `data-medallion="ready"`.

| Case | Home | Package | Gate chunk | Medallion chunk |
|---|---|---|---|---|
| 1440 DPR 2, fine pointer | coins | coins | yes | yes |
| 1024×768, fine | coins | coins | yes | yes |
| 1023×768, fine | flat | flat | no | no |
| 768×1024 touch | flat | flat | no | no |
| 390×844 touch, DPR 3 | flat | flat | no | no |
| 1440 with touch | flat | flat | no | no |
| Device reduced motion | flat | flat | no | no |
| "Reduce motion" setting | flat | flat | no | no |
| Save-Data | flat | flat | yes, then refuses | no |
| Light (4 cores, 4 GB) | flat | flat | yes, then refuses | no |
| Static (forced colours) | flat | flat | yes, then refuses | no |
| Admin and booster order records | no canvas | — | no | no |

**Configurator:** a cold load has no endpoints yet, so no coins and no gate request. After choosing Epic → Legend there, both endpoints are coins (72 and 80 px boxes; `coin-config-ladder-1440.png`).

**No medallion files:** no image or model file is requested by the coins.

**Resizing:** from 1440 to 1000 px after load, the coins stay attached. The tier is decided once per document, and a desktop pointer is still fine at that width. I accept that; the rule is about what loads, and nothing more loads.

### Performance: PASS
- **No draws at rest:** 72 draw calls by 2 s after load, then 0 in the next 2 s on home.
- **One renderer:** one live WebGL2 context, on an offscreen canvas. The gate's capability probe made a second one, already lost and released. The two endpoint canvases are 2D copies.
- **LCP order:**

| Page | Medallion chunk starts | `loadEventEnd` | Last LCP |
|---|---|---|---|
| Home | 79 ms | 42 ms | 36 ms |
| Package | 101 ms | 59 ms | 52 ms |

  On 1024 home the chunk starts at 78 ms.
- **Context loss:** `WEBGL_lose_context.loseContext()` → `data-medallion` drops to 0 ready and both 2D emblems become visible. `restoreContext()` → 2 ready again within 1.5 s (`coin-home-after-restore-1440.png`).
- **Note:** the face texture reuses the emblem sheet the page already loaded, but loading it again sends one conditional request: `ranks-256-v2.avif`, 300 B transferred, a 304. It doesn't re-download 133 KB. If you want literally no request, build the texture from the `<img>` element itself (`createImageBitmap(img)`) rather than its `currentSrc`.

### Money: PASS
- **Configurator, goal change Legend → Mythic:** 20 coin draws ran.
- **Estimate area:** across 14 captures 70 ms apart it read "From Epic V to Mythic, 0 stars." at the same rect, with `transform: none` and opacity 1. That's 1 distinct frame.
- **Fixture limit:** the estimate needs details before it shows an amount here.
- **Amounts in motion:** A's money check covers the first fill and goal change with amounts present (PASS in `BT-10b-A.md`). I saw nothing that contradicts it.

### Keyboard and screen reader: PASS
- **Canvases:** both `canvas.rank-medallion` have `aria-hidden="true"`, no `tabindex`, no role and `pointer-events: none`.
- **Names:** the ladder stops keep their names (Warrior … Mythical Immortal), the same as the flat build.
- **Focus:** Tab reaches the Epic endpoint with its 2 px focus ring drawn around the stop, visible over the coin (`coin-home-focus-crop.png`).

### Not in build 12
The arrival turn isn't in this build. As A found, a goal change re-attaches the coin at the new stop and draws it at once (20 draws, no turn). Not judged, per the brief.

---

## 3. B's deviations and the coin cost
- **Coupons' in-place "View":** accepted. Remove the list marker and the minor-units wording (see G1 notes).
- **"Reload catalogs" on phones:** accepted; it only reads.
- **G2's centring fallback:** accepted. I didn't see it trigger, because each row's old place still fitted.
- **The coin cost:**
  - **What it costs:** about 115 KB of medallion JS plus the gate, loaded after LCP, only on fine-pointer screens of 1024 px and up on the Full tier. Phones and tablets pay nothing extra, and initial transfer is unchanged apart from the 777 B slot chunk.
  - **The trade:** acceptable, because it doesn't touch first render or interaction. But on build 12 those bytes buy a nearly invisible difference at rest (3–6 RGB levels).
  - **Condition:** I accept the cost on the condition that the arrival turn lands in the next build as ruled. If it is dropped, the coins should be reconsidered.
