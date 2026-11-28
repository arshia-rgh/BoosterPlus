# design-taste-frontend · Review round 11, build 13: re-checks and the final full pass (20 November 2026)

**What I checked:** build 13 against `implementation/round-brief-11.md`, `round-10-fixes.md`, `R10-B-notes.md`, `BT-10b-A.md`, `register.md`, the owner answers and `DESIGN.md` §15.

**Servers:** `taste.localhost` 5301–5304 after the 18:54 fixture restart:
- storefront 5301 as Maya;
- admin 5302 as owner;
- booster 5303 as Kairo;
- moments storefront 5304 as Maya.

**Viewports:** 1440×900, 1024×768, 768×1024 and 390×844.

**Motion and 3D evidence (headless GPU, checks passed, per §10):**
- `visibilityState` visible;
- rAF 122 in 2 s;
- `document.timeline` advanced 1,000 ms in 1 s;
- a test IntersectionObserver fired;
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.

**Everything else:** headless Chromium DOM, computed-style and PerformanceObserver measurements.

**Evidence:**
- scripts in `measurements/r11-*.mjs`;
- raw output in `r11/*.json`;
- screenshots in `r11/`.

**Full-pass coverage:**
- 50 routes × 4 viewports (200 page loads) across the public, customer, moments, admin and booster apps (`r11/sweep.json`);
- a 65-route admin phone sweep (`r11/h1.json`).

For each page I checked:
- the h1;
- sideways scroll;
- broken images;
- console errors;
- 4xx and 5xx responses;
- cold-load CLS;
- raw tokens (`option_N`, `rank_boost`, `undefined`, `NaN`);
- jade-filled buttons;
- money colour;
- canvases.

Keyboard and reduced motion were spot-checked on the changed controls.

**Not failed, per the brief:**
- the "Don't fail" lists of briefs 8–10;
- the notes B left (`R9-B-notes.md`, `R10-B-notes.md`);
- fixture artefacts.

## Part 1 · Round-10 re-checks

| # | Verdict | Summary |
|---|---|---|
| **H1** admin phone lock | **FAIL** (P2, narrow) | Create links, `?new=1` panels, row menus, Publish and calendar editing are gone at 390 on 65 routes. **Two decision forms are still live on phones:** the submission review and the audit recovery decisions. B's check misses them because its verb list has no Approve, Reject, Resolve or Request. |
| **H2** coin context loss | **PASS** | After `WEBGL_lose_context` the endpoints show the emblem, with no blank or black disc (`r11/coin-loss-1440.png`). Coins detach at 900 px (0 canvases, slots cleared) and re-attach at 1440 (2 canvases). Save-Data, forced colours and low memory are covered by A's tests; I didn't observe them. |
| **H3** backend names | **PASS** (note) | Customer order titles come from `title` ("Mythic to Honor · 25-star climb · account play", "514 Diamonds · Indonesia", "Mythical Glory 60★ · 4 Legend skins"). Admin identity columns show the name first, with the mono ref under it. Booster cards show the route ("Mythic 0 stars → Mythical Honor 25 stars"). See note 1 on `service_name`. |
| **Coin turn** | **PASS** | On home (goal → Mythic) and on the configurator (goal → Mythical Glory) the arriving coin draws for **363 ms** (24 frames), starting 23–30 ms after the click. The largest frame gap is 17–18 ms, inside the 360 ms + one frame and 50 ms limits. First load draws 8 frames over 66 ms to settle, which is not a turn. 0 draws at rest afterwards. 0 animations on the money slots during the turn. |

### H1 FAIL detail

- **Repro:** sign in as owner on 5302 at 390×844 and open:
  1. `/admin/submissions/6008cc5b-5b17-4000-8000-000000000002?section=overview`. It shows an editable "Seller-visible review reason" textarea, then **Request account information**, **Reject account submission** and **Approve review pending terms**, all jade-filled. Above them sits a jade **Prepare sale proposal** (`r11/h1_admin_submissions_6008cc5b_5b17_4000_80-390.png`).
  2. `/admin?view=audit`. It shows five **Resolve recovery** forms, each with a Decision choice (Reject / Approve after independent review) and an "I reviewed ownership evidence" checkbox (`r11/h1_admin_view_audit-390.png`).
- **Why it fails:** R-088 is "no half lock": below 768, no admin editor or decision is rendered. A review decision or a recovery approval is exactly the kind of irreversible staff action the lock exists for. Neither page shows the notice card.
- **Fix:**
  - Put both forms behind the same lock as the editors: below 768, render the notice card and a read-only summary (status, the reason if one was given).
  - Add Approve, Reject, Resolve, Request, Prepare, Accept, Decline, Suspend and Grant to `check-admin-phone-lock.mjs`, so the check fails on decision controls as well as create and edit ones.
- **Acceptance:** at 390, both pages show the notice card and no decision control, no textarea and no checkbox. The extended check passes on all routes and fails on build 13.

## Part 2 · The final full pass

What held up across the product:
- no raw tokens anywhere;
- no broken images;
- no console errors and no 4xx or 5xx;
- no canvas outside the coin routes, and none in the staff apps;
- one h1 on every page.

Sideways scroll appears on one page only (P2-1). Every page that animates money slots shows 0 animations on them. The customer journeys I re-walked (home → configurator → hand-off, package, shop item, account detail, orders, record, moments, sell, wallet, preferences) read as one product.

### New FAILs

| # | Prio | Where | What |
|---|---|---|---|
| P2-1 | P2 | `/admin/alerts`, 390 | The page scrolls **65 px sideways**. |
| P2-2 | P2 | `/admin/finance`, all widths | **CLS 0.39** on every cold load (0.29 at 1024, 0.46 at 768). |
| P2-3 | P2 | customer order record, 390 | **CLS 0.06**: the H3 title breaks R-077's "changes in place with no shift". |
| P3-1 | P3 | customer shop order record, 1440 and 1024 | **CLS 0.038–0.042**. |
| P3-2 | P3 | `/admin/shop` (0.05–0.14) and `/admin/catalog` (0.08–0.10) | Layout shift on cold load. |
| P3-3 | P3 | completed boost record, "Your purchase review" | Two stacked jade primaries, one of them destructive. |

**P2-1 · `/admin/alerts` overflows on phones.**
- **Repro:** owner, 390×844, `/admin/alerts` (`r11/h1_admin_alerts-390.png`).
- **Cause:** each card's "Customer" row prints the full 36-character UUID in mono (`5eed819a-a8d2-4736-81b1-06bfdc29d800`), which runs past the card and the viewport. This is the one identity column H3 didn't convert.
- **Fix:** use the same `IdentityRef` as `/admin/orders`: the name first, an 8-character mono ref, and a keyboard-reachable tooltip and copy. Or at minimum add `overflow-wrap: anywhere`.
- **Acceptance:** `scrollWidth === innerWidth` at 390, and the customer is shown by name.

**P2-2 · `/admin/finance` jumps on load.**
- **Repro:** owner, 1440×900, cold load of `/admin/finance`. Reproduced twice with an identical value.
- **Measured:** one shift of 0.3927 at about 100 ms. Its sources:
  - `ul.finance-rows` moves from y 455 to 404;
  - an unnamed `section` collapses from y 471 to 0;
  - an `h3` collapses from y 580 to 0.

  A placeholder section is rendered on the server and then removed on the client.
- **Fix:** render the same structure on the server and the client (the queue state comes from the loader). Or give the placeholder the final height, so swapping it in place moves nothing.
- **Acceptance:** cold-load CLS ≤ 0.01 at all four widths.

**P2-3 · The customer record's h1 shifts the header on phones.**
- **Repro:** Maya, 390×844, cold load of `/orders/208636ff-0de7-4000-8000-000000000004`.
- **Measured:** CLS 0.0602. `div.page-heading-after` moves from y 186 to 259 at about 120 ms. The h1 renders as "Order details" (one line), then swaps to the new title "Mythic to Honor · 25-star climb · account play", which wraps to two lines at 390.
- **Why it fails:** round 8 passed R-077 because the swap was the same height. H3's longer titles broke that on phones. The same applies to every long title at 390.
- **Fix:** render the real title on the server from the loader's order summary, so there is no placeholder title. If that isn't possible, reserve two lines (`min-block-size: 2lh`) at phone widths.
- **Acceptance:** cold-load CLS ≤ 0.01 on `…0004`, `…0003` and `…0011` at 390 and 768.

**P3-1 · The customer shop order record pushes its card down by 145 px.**
- **Repro:** Maya, 1440×900, cold load of `/orders/cdebd876-0de7-4000-8000-000000000009`.
- **Measured:** CLS 0.0379. `ol.order-steps` moves from y 398 to 543 and `div.record-content` from y 571 to 716. Something above the steps arrives after first paint.
- **Fix:** reserve its space, or render it on the server.

**P3-2 · Admin shop and catalog jump on load.**
- **Repro:** owner, `/admin/shop` at 1440.
- **Measured:** CLS 0.053. `div.segmented-control.shop-product…` is pushed from y 314 to 489 by a block inserted above it. The catalog page's 0.08–0.10 has the same shape.
- **Fix:** as P3-1.

**P3-3 · Review actions: two jade primaries, one destructive.**
- **Repro:** Maya on 5304, `/orders/f188c5f3-0de7-4000-8000-000000000007/progress`, scroll to "Your purchase review" (`r11/review-actions-1440.png`).
- **Observed:** **Withdraw my review** and **Edit and resubmit my review** are stacked jade-filled buttons. The status card at the top still offers a jade "Leave a review" although the review is published (possibly fixture state).
- **Fix:**
  - Make "Edit and resubmit" a secondary button.
  - Make "Withdraw my review" a secondary with danger text, behind the same confirm pattern as F6.
  - Once a review exists, the status card's action should read "See your review", not "Leave a review".

### Notes (not failures)

1. **`service_name` on booster surfaces.** Booster cards, Today and earnings call the fixed package `208636ff` "Custom rank boost", while the customer and admin views call it "Mythic to Honor · 25-star climb · account play" / "Fixed package". If the backend sends `service_name` per service rather than per kind, a booster reads every package as a custom boost. Probably a fixture value, but worth checking against `backend-fields.md` before release.
2. **Money colour across surfaces** (my rounds 7–9 notes, consolidated):
   - **Champagne:** totals in the admin orders table and on booster cards.
   - **Body white:**
     - the customer orders list "Accepted total";
     - the customer record;
     - the shop item price;
     - "Pay for … · USD 20.00";
     - the wallet's secondary figures.

   The rule is "champagne only for money", not "all money in champagne", so this isn't a FAIL. But the same amount (USD 20.00 for `a6626d9d`) is champagne in admin and white for the customer. One rule (champagne for every primary amount; body white only inside running sentences) would make the product read as one system.
3. **Percent badges in champagne** ("10% off" on the orders list, "Up to 40%" on discounts). A percentage isn't an amount, so muted or neutral would keep champagne meaningful.
4. **The booster header chip still shows USD 125.00** (awaiting release) next to a wallet with USD 89.99 available. B recorded this as a fixture artefact; please confirm against real data before release, because a booster will read the chip as spendable money.
5. **Keyboard and reduced motion** held on everything changed since round 8:
   - the dialogs and sheets trap and return focus;
   - the list return restores focus;
   - "Reduce motion" removes coins, fills, the header edge and transitions.

   I didn't re-walk every control of every admin module by keyboard in this pass.

## Verdict

The redesign is close: one product, consistent type, pills, links, ladders and money handling, with the 3D coins working as the owner approved. Four P2 items still block agreement:
- **H1**: the submission review and recovery decisions are live on phones;
- **P2-1**: `/admin/alerts` scrolls sideways at 390;
- **P2-2**: `/admin/finance` has CLS 0.39;
- **P2-3**: the customer record title shifts at 390.

Each is a narrow fix with a measurable acceptance above. The P3 items and the notes can follow.

**OBJECT**: H1 (decision forms unlocked on phones), P2-1 (alerts sideways scroll), P2-2 (finance CLS 0.39), P2-3 (record title shift at 390).
