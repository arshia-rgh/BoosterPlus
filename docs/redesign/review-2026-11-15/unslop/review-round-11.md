# Unslop: implementation review, round 11 (build 13), the final pass

Scope, from `implementation/round-brief-11.md`:

- Part 1: re-checks of H1, H2, H3 and the coin turn;
- Part 2: a final full pass over the whole product.

## How it was checked

- **Browser:** Playwright Chromium, labelled **headless GPU (checks passed)**.
  - Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
  - Turn and draw timing came from `requestAnimationFrame` sampling of the coin canvases, with a counter on `drawElements/drawArrays`.
- **Servers:** `unslop.localhost`: storefront 5301, admin 5302, booster 5303, moments 5304. The fixtures were restarted at 18:54; the review ran from 19:58 Tehran.
- **Sign-in:** maya, owner and booster.
- **Viewports:** 1440×900, 1024×768, 768×1024 and 390×844.
- **Reduced motion:** the device setting and the in-app setting.
- **Sweep:** 40 routes at each viewport. Each was checked for sideways scroll, console errors, broken images, raw keys, `undefined` or `NaN`, the number of jade primaries, h1 count and CLS.
- **Screenshots:** in `screenshots/r11/`.

## Part 1: round-10 items

| Item | Verdict |
|---|---|
| H1 admin phone lock | PASS |
| H2 coin context loss | PASS |
| H3 backend names | PASS (two fixture notes) |
| Coin arrival turn | PASS |

### H1 admin phone lock: PASS

- **Coverage:** 33 admin routes at 390 from the sidebar and overview links, plus `?new=1` on shop, news, coupons, catalog, wanted accounts and accounts.
- **Controls:** no visible control named Add, Create, New, Save, Edit, Delete, Remove, Hide, Move, Publish or Upload.
- **Create panels:** no inputs in any of them.
- **Round-10 FAIL closed:** the shop's "New product draft" and its form are gone.
- **What remains:**
  - the "Filters" trigger (`aria-haspopup="dialog"`, allowed);
  - search and lookup inputs;
  - notification titles ("New custom boost request…"), which are messages by the parent's ruling.
- **One phone layout issue found on the way** (`/admin/alerts`): Part 2, FAIL 3.

### H2 coin context loss: PASS

- **Setup:** configurator at 1440 DPR 2, Epic V → Legend V with both coins `ready`. Then `WEBGL_lose_context.loseContext()` on the shared renderer's context.
- **On loss:**
  - both endpoints dropped `data-medallion`;
  - both copy canvases became `visibility: hidden`;
  - the endpoint emblem `<img>` was visible (`r11/coins-lost.png`).
- **On restore:** `restoreContext()` brought back `ready,ready` (`coins-restored.png`).
- **No 2D flash on a re-attach:** see the turn below.

### H3 backend names: PASS

- **Customer side:**
  - **Orders list:** "Legend to Mythic · 25-star climb · account play", "514 Diamonds · Indonesia", "Mythical Glory 60★ · 4 Legend skins".
  - **`/account`:** "Pay for …" rows and the order h1 use the same titles.
- **Admin orders:**
  - the name comes first ("Maya Lestari", "Rafi Aditya");
  - the mono ref keeps its tooltip and copy (label: "Customer Maya Lestari, reference c0ffee00, copy full ID").
- **Booster:**
  - cards, earnings and the record show `service_name` and `rank_route` ("Mythic 0 stars → Mythical Honor 25 stars", "Epic III 3 stars → Mythic 0 stars");
  - `rank_boost` appears nowhere.

**Fixture notes (not FAILs):**

1. **The booster service name is the fixture's.** It reads "Custom rank boost" for `…0004`, which the customer and admin see as the fixed package "Mythic to Honor · 25-star climb · account play". Confirm that the real `service_name` for a package order is the package's service.
2. **8100's customer `/fulfillment/…0004` sends invalid new fields.**
   - The values are `service_name: "Ready"` and `rank_route.to.units: "Standard"`, which fails the client's `^[0-9]{1,6}$`.
   - The whole `workSchema` parse fails, `work` is null, and on 5301 the customer record reads "Paid. We're choosing your booster. Once a booster is assigned, we'll ask for your MLBB User ID…". That sits directly above "In progress", "In queue → In progress · Kairo started the boost" and the 60% ladder (`r11/cust-record-1440.png`).
   - The client is right to reject the payload, and 5304 doesn't show this.
   - **Fix the fixture.**
   - **Robustness note:** `service_name` and `rank_route` are optional and only decorate staff reads. Parse them leniently (`.catch(undefined)`), so a bad decorative field can never hide a real assignment from a customer.

### The coin arrival turn: PASS

- **Setup:** configurator at 1440 DPR 2, Epic V → Legend V attached. Then the goal was changed to Mythic.

| Measure | Result | Limit |
|---|---|---|
| Duration | the goal coin's pixels changed every frame from 53 ms to 420 ms after the click: **about 367 ms** | 360 ms plus one frame (377 ms) |
| Largest frame gap | 17 ms on one run, 33 ms on the second | 50 ms |
| Draws at rest after the turn | 0 over 2 s | 0 |

- **No 2D flash:** both canvases stayed `visibility: visible`, opacity 1, `data-medallion="ready"` on every frame.
- **The other coin:** Epic, which stayed put, didn't change a pixel.
- **No turn on first load:** A's check covers it. On first attach I saw the coins draw once and then rest.

## Part 2: the final full pass

The sweep and the visual pass found these. Each is new or newly seen.

### FAIL 1 (P2): `/admin/finance` shifts by 0.29–0.39 on every load

- **Repro:** sign in as owner and open `/admin/finance` cold at 1024×768, or at 1440×900. Two loads each gave the same result.
- **Measured:**

  | Viewport | CLS | When |
  |---|---|---|
  | 1024 | 0.2931 | about 90–140 ms |
  | 1440 | 0.3927 | about 90–140 ms |

  The shift sources:
  - `finance-rows` grows from 1 px to 342 px at 1024 (496 px at 1440) and moves up 51 px;
  - the "Wallet top-ups requiring a…" section collapses from 111 px to 0;
  - the "Provider records requiring…" h3 collapses from 22 px to 0.
- **Why it matters:**
  - Above 0.25, CLS is in the "poor" band.
  - Finance is the screen staff act on; a row moving under the pointer is how a wrong payment gets opened.
  - Every other route in the sweep is under 0.02. The admin pages weren't in any CLS measurement this review, so this has never been seen until now.
- **Screenshot:** `r11/sweep-1440-5302-_admin_finance.png`.
- **Fix:** don't render the empty "requiring attention" sections before the queues have loaded. Give the payment queue a skeleton at its loaded height, as the shop and account lists do, so loading replaces in place.

### FAIL 2 (P2): a finished order asks for a review that already exists, and offers "Withdraw" as a primary

- **Repro:** on 5304, maya, `/orders/f188c5f3-0de7-4000-8000-000000000007/progress`, at any width.
- **Contradiction:**
  - The status card reads "Your order is finished. See the proof and leave a review." with a jade **"Leave a review"**.
  - Further down, "Your purchase review" shows Maya's review, PLAYORA's reply and its revision history (`r11/prim-0007-top.png`).
- **Two primaries:** the review section ends with two stacked jade primaries, **"Withdraw my review"** and **"Edit and resubmit my review"** (`r11/prim-review.png`).
  - Withdrawing is the destructive, rare choice, yet it is styled as the main action.
  - This is the same mistake round 8 fixed for the sell page's leave prompt.
- **Fix:**
  - When the order has a review, the status card's action becomes "See your review" (secondary) or goes away. "Leave a review" only shows when none exists.
  - In the review section, "Edit and resubmit my review" is the one primary (or secondary). "Withdraw my review" is a text or outline button with danger text, behind the existing confirm.

### FAIL 3 (P3): `/admin/alerts` scrolls sideways on phones

- **Repro:** owner, `/admin/alerts` at 390×844.
- **Cause:**
  - the card list prints each customer's full UUID in mono ("5eed819a-a8d2-4736-81b1-06bfdc…"), which doesn't wrap;
  - `scrollWidth` is 455 against 390, and the cards are cut off on the right (`r11/a390.png`).
- **Fix:** use `IdentityRef` there, as on orders (name, then an 8-character mono ref with tooltip and copy). That also brings the column in line with R-090's identity treatment everywhere else.

### FAIL 4 (P3): the new order titles start lines with "·" on phones

- **Repro:** maya, `/orders/a6626d9d-…0003/payment` (or any package order) at 390.
- **What shows:** the h1 "Legend to Mythic · 25-star climb · account play" wraps as "Legend to Mythic" / "· 25-star climb" / "· account play" (`r11/sweep-390-…payme.png`). The same title in "Pay for …" rows on `/account` wraps the same way.
- **Why:** round 9's `joinSeparators` (a no-break space before " · ") was applied to account titles only, and H3's longer order titles reintroduce the problem the rule exists for.
- **Fix:** run order titles (h1, list titles, "Pay for" rows) through the same `joinSeparators`.

### FAIL 5 (P3): the admin catalog and shop pages shift on load

- **`/admin/catalog` at 1440:** CLS 0.061. The "Create a game draft" panel jumps from y 397 to 668 when the games table arrives above it.
- **`/admin/shop` at 1024:** CLS 0.058. The product list and the segmented control move down 175 px when the attention summary is inserted above them.
- **Fix:** give each the same treatment as FAIL 1, reserving the table's or summary's space before it loads.

### Notes (not FAILs)

- **Shop delivery record (5304 `…0009/delivery`): three jade primaries on one page.** They are "See delivery" in the status card, then "View my authorized recipient details" and "View delivery proof in Messages" stacked in one card (`r11/prim-delivery.png`). The two in the card are views, not the page's main action; make them secondary.
- **`/admin` overview tiles:** the round-9 truncation note stands.
- **Booster header chip and wallet page:** they still disagree, which is the fixture artefact noted before.
- **The selected tab as a jade pill:** unchanged (B's note). In the sweep it is the single most common reason a page shows "two primaries".

### What held up across the product

- **Public pages:**
  - the home hero C fits the first screen at every width;
  - `/games` rows, the hub and the boosting band are right;
  - the configurator, packages, shop and items, accounts and detail, news, How it works and sign-in have no sideways scroll, no broken images, no raw keys, and one h1 each at all four widths.
- **Customer:**
  - `/account`, orders, the order record, messages, sell, wallet and preferences are consistent;
  - the payment and completed moments behave as checked in round 9.
- **Money:** prices, totals and order states always came from the API and never moved.
- **Reduced motion:** the device setting and the in-app setting both leave no motion beyond colour fades, and no coins load.
- **Staff:**
  - the admin sidebar groups, ⌘K, tables, phone cards and the phone lock;
  - booster Today, assignments, calendar, wallet and earnings.

## Verdict

**OBJECT**, on two P2 items:

- **FAIL 1:** the `/admin/finance` load shift (CLS 0.29–0.39).
- **FAIL 2:** on a finished order, "Leave a review" appears beside an existing review, and "Withdraw my review" is a primary.

FAILs 3 to 5 (P3) and the notes don't block; they can follow. With FAIL 1 and FAIL 2 fixed and confirmed, I would AGREE.
