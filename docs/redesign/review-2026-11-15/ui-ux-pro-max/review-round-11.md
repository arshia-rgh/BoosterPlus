# ui-ux-pro-max · Review round 11 · Round-10 re-checks and the final full pass (build 13)

20 November 2026, 19:59–21:30 Tehran. Servers 5301–5303 (fixture 8100) and 5304 (fixture 8101) on `uxpro.localhost`, both restarted at 18:54. Shortcut sign-in for Maya, the owner and the booster. I started, stopped and restarted nothing, and saved nothing to the fixtures.

**Method:**
- Playwright 1.63 Chromium.
- **Motion:** headless GPU (checks passed), `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`. The run recorded `visibilityState` "visible", rAF 122 frames in 2 s, `document.timeline` +1,000 ms, a test IntersectionObserver firing at 1 ms, and renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**.
- **Full pass:** a scripted sweep of 65 routes across the storefront (public and signed in), admin and booster, at 1440, 1024, 768 and 390: **260 page loads**. On each I recorded:
  - CLS, sideways overflow and the number of h1s;
  - broken images, console errors and leaked raw values;
  - visible jade fills, controls under 24 px, and editing verbs on admin phones.

  Every flag was then re-measured over two cold loads and checked against screenshots.
- **Also:** the keyboard, the "Reduce motion" setting and the device reduced-motion setting.

**Evidence:** `review-round-11/` (screenshots, `coins.json`, `h3.json`, `inv.json`, `sweep.json`, `phone-lock.log`); scripts in `review-round-11/scripts/`.

## Part 1 · Round-10 items

| # | Verdict | What I saw |
|---|---|---|
| H1 admin phone lock | **PASS** | **B's check:** I ran `scripts/check-admin-phone-lock.mjs` against my own host (`http://uxpro.localhost:5302`). Result: "80 admin routes at 390 × 844 · Admin phone lock: PASS" (`phone-lock.log`).<br>**My wider sweep at 390:** 25 admin routes, with more verbs: Approve, Reject, Archive, Grant, Revoke, Suspend, Invite, Release, Assign, Refund, Pause, Retry, Confirm, Cancel, Send, plus B's list. Not one visible control matched.<br>Shop products and Discounts (round 10's F-1) are clean. |
| H2 coin context loss | **PASS** (headless GPU) | **After `loseContext()`:** 0 visible coin canvases, and `data-medallion` cleared on both endpoints. The 1312×244 ladder box then differs from the flat (Light-tier) page by **0 pixels** (`loss-after.png` and `loss-flat-reference.png`).<br>**Resize:** narrowing to 900 px detaches both coins; widening back to 1440 re-attaches both as `ready`.<br>**Nothing loaded beyond the 1 KB slot:** with Save-Data, forced colours, or 2 GB of memory, no gate and no medallion. |
| H3 backend fields | **PASS** | **Customer:** titles are "Legend to Mythic · 25-star climb · account play", "514 Diamonds · Indonesia" and "Mythical Glory 60★ · 4 Legend skins". They appear in `/orders`, the "Pay for …" rows and the record h1. Custom boosts keep the "Custom rank boost" fallback.<br>**Admin orders:** names come first ("Maya Lestari", then mono `c0ffee00`). The button is named "Customer Maya Lestari, reference c0ffee00, copy full ID"; focus shows the full-ID tooltip; Enter copies it and announces "Customer ID copied."<br>**Booster:** cards, the record and earnings show "Custom rank boost" with "Mythic 0 stars → Mythical Honor 25 stars". The Today rows show the service name only, as `R10-B-notes.md` specifies.<br>No `rank_boost` anywhere. |
| The coin turn | **PASS** (headless GPU) | On the configurator (Epic → Legend), I changed the goal to Mythic. The arriving coin's draws ran **366 ms** (207 → 573 ms) with a largest frame gap of 16 ms. "Now → Legend" ran 367 ms with a largest gap of 17 ms. Both are within 360 ms plus one frame at 120 Hz.<br>**No 2D flash:** in the same frame the coin moves to the new stop, the old stop gets its emblem back, and the new stop shows the coin. There's never an `img`-only frame at the new stop.<br>**First load:** 72 draws inside 53 ms on the home page, which is not a turn.<br>`turn-frame-*.png` |

**Regression checks:**
- **Order moments on 5304:** the payment fill and the completed ladder fill still play once. "Paid USD 48.00 from your wallet" kept one position in all 182 frames.
- **G8:** "Reduce motion" still stops all motion.

## Part 2 · Final full pass: new FAILs

### F-1 · The customer order record jumps when "Latest update" loads (P2)

- **Repro:** signed in as Maya, open an order record on a cold load.
  - `/orders/a6626d9d-…0003/payment` at 768×1024: CLS **0.056 on both loads**. Also 0.032 at 1440 and 0.036 at 1024.
  - `/orders/2beb26da-…0010/delivery` at 1024×768: CLS **0.201** (one load of two).
  - `/orders/cdebd876-…0009/delivery` at 768: 0.068.
  - `…0007/progress` at 390: 0.060.
- **Cause:** a frame trace of the status card shows it paints first as h2, reason, ladder and steps. About 13 ms later, `section.latest-update` (104–133 px) is inserted above the ladder and steps. That pushes the ladder, the steps, the tab bar and the section content (including "Amount due") down by 116–145 px.
- **Why it matters:** this is on every customer record. Round 8 measured 0 here, so it's a regression in timing.
- **Screenshots:** `review-round-11/pay768-early.png` and `pay768-late.png`; `del1024-early.png` and `del1024-late.png`.
- **Fix, either of:**
  - render "Latest update" in the same pass as the card, from the record's own data, or reserve its slot (a fixed-height skeleton) until the activity read resolves;
  - move "Latest update" below the steps, so nothing above existing content grows.

### F-2 · `/admin/finance` jumps on load (P2, staff)

- **Repro:** owner, `/admin/finance` cold. CLS **0.39 at 1440, 0.29 at 1024, 0.46 at 768 and 0.39 at 390**, the same on both loads.
- **Cause:** the trace shows the first paint at 63 ms holding the "Wallet top-ups requiring attention" and "Provider records requiring attention" sections. At 85 ms those collapse to 0 and `ul.finance-rows` grows from 1 px to 2,678 px.
- **Screenshots:** `review-round-11/fin1440-early.png`, `fin1440-late.png`.
- **Fix:** paint the selected view ("Needs attention") from the start, with a list skeleton the height of the rows, instead of mounting the other view's sections and then swapping.

### F-3 · `/admin/alerts` scrolls sideways at 390 (P2, staff)

- **Repro:** owner, 390×844, `/admin/alerts`. `scrollWidth` is 455 against a 390 px viewport.
- **Cause:** each card's "Customer" value is the full 36-character UUID in mono (302 px). It can't wrap and runs past the card and the screen.
- **Screenshot:** `review-round-11/inv-390-alerts.png`.
- **Fix:** use the shared `IdentityRef` (the name when present, then the 8-character mono ref, with the tooltip and copy), as the orders list does. At minimum, add `overflow-wrap: anywhere` on the mono value.

### F-4 · Admin lists shift on phones and tablets (P3, staff)

- **`/admin/shop` at 390:** CLS 0.14. A block (the "needs attention" summary) is inserted above "Products / Needs attention" and pushes the list down 242 px.
- **`/admin/catalog` at 768:** CLS 0.096. The games list loads above the "Create a game draft" form and pushes it down 271 px.
- **Screenshots:** `review-round-11/inv-390_admin_shop.png`, `inv-768_admin_catalog.png`.
- **Fix:** reserve each list's space with its skeleton. Not blocking.

## Notes (not failures)

- **N-1 · Admin order cards on phones.**
  - The meta line wraps with "·" at the end of a line ("c0ffee00 · Account purchase ·" / "Mobile Legends"), against the Segments rule.
  - The cards show the order kind, while the table shows the product title.
  - `h3-admin-orders-390.png`
- **N-2 · Long titles at 390.** "Mythic to Honor · 25-star climb · account play" fills three lines at 32 px. A phone step to the next type token down would keep the header shorter.
- **N-3 · Completed order with a published review (`…0007`).** The banner still says "See the proof and leave a review." with "Leave a review". Lower down, "Withdraw my review" (a destructive action) and "Edit and resubmit my review" are both jade primaries. These predate the redesign batches.
- **N-4 · Several jade fills on one screen:**
  - the shop delivery record (See delivery, View my authorized recipient details, View delivery proof in Messages);
  - admin Privacy (one "Recheck holds and retention" per request);
  - the package page (Continue, then Review order further down).
  - Not blocking.
- **N-5 · Admin record title.** It is still "Order 208636ff" while customers see the product; worth the same `title` field.
- **N-6 · Alerts statuses** read in lower case ("active", "unsubscribed"). That may be the fixture's raw values.
- **N-7 · Coin turn margin.** The turn sits at 366–367 ms, inside "360 ms plus a frame" only at 120 Hz. On a 60 Hz display the margin is wider, but a stricter cap would remove the doubt.
- **Fixture artefacts** (not judged): the booster's next session spanning 18–24 November; the agenda's `order_id`; random coupon values.

**Checked and clean in the sweep:**
- no broken images;
- no leaked `rank_boost`, `undefined`, `NaN` or `[object Object]`;
- one h1 per page;
- no console errors except the expected 404 on `/does-not-exist`;
- no sideways scroll outside `/admin/alerts`;
- no canvas outside the coin routes;
- every amount static.

## Verdict

**OBJECT.** F-1 (the customer order record jumps when "Latest update" arrives), F-2 (admin finance jumps by 0.3–0.46 on every load) and F-3 (sideways scroll on admin alerts at 390) block agreement. F-4 and the notes don't block. Everything else in the redesign, including H1–H3, the coin turn, the coins and both order moments, passes.
