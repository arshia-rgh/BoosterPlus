# Impeccable: review round 11 (round-10 re-checks, final full pass)

20 November 2026, 20:00–21:30 Tehran, build 13.

**Servers on `impeccable.localhost`:**
- 5301 storefront and 5304 moments (fixtures 8100 and 8101, restarted 18:54);
- 5302 admin;
- 5303 booster.

**Sign-in:** through `/api/v1/__review/signin` as maya, owner and booster.

**Browser:** headless Chromium.
- **Coin and motion runs:** `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, labelled **headless GPU (checks passed)** per `environment.md` §10.
- **Renderer:** `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
- **Liveness:** visible; 120 rAF in 2 s; `document.timeline` advanced 2,017 ms; IntersectionObserver fired in 1 ms.

**Full pass:**
- 60 routes across the four apps, at 1440, 1024, 768 and 390: 240 page loads, measuring sideways overflow, console and HTTP errors, broken images, raw keys, "undefined"/"NaN", h1 count, small targets and CLS.
- Full-page screenshots at 1440 and 390 in `screenshots/r11/sweep/`.
- Keyboard: first Tabs in all three apps.
- Reduced motion: the device setting and the Preferences setting.

**Evidence:**
- screenshots in `screenshots/r11/`;
- scripts in my scratchpad (`r11a–y.mjs`, `r11s.json`).

**Result:**
- **Part 1:** H1, H2, H3 and the coin turn all PASS.
- **Part 2:** one P1, two P2 and seven P3 findings. The P1 and the two P2s block agreement.

---

## Part 1: round-10 items

| Item | Verdict |
|---|---|
| H1 admin phone lock | **PASS** |
| H2 coin context loss | **PASS** |
| H3 backend fields | **PASS** (one naming note, P2-8 below) |
| Coin arrival turn | **PASS** |

### H1: PASS
**B's check:** I ran `node scripts/check-admin-phone-lock.mjs http://impeccable.localhost:5302` myself: "80 admin routes at 390 × 844 · Admin phone lock: PASS", exit 0.

**My own sweep:** the same 80 routes, with a wider verb list (Approve, Reject, Archive, Pause, Assign, Send, Refund, Grant, Cancel and others). It found only the controls the parent ruled may stay:
- search and filter fields;
- "Refresh …" buttons;
- message composers;
- "Mark all read".

Every round-10 gap is closed: "New product draft" and its `?new=1` panel, "New discount", the row menus, `/admin/accounts/:id`, review "Publish", the privacy hold form, and calendar editing. The four editor pages show the notice card with no inputs.

**For the parent (not a FAIL), two workflow controls still work at 390:**
- **Submission decisions:** "Request account information", "Reject account submission" and "Approve review pending terms", with a textarea.
- **Wallet:** "Grant spending credit" on `/admin/finance/wallets/:id`.

They aren't editors, so R-088 doesn't name them, and B flagged the submission case. Granting credit from a phone is a money action, though. Please confirm the ruling covers it.

### H2: PASS
Home at 1440×900, DPR 2. I called `loseContext()` on the renderer's live context:
- `data-medallion="ready"` dropped to 0, and both copies went to `visibility: hidden` with **0 opaque pixels**;
- both 2D emblems became visible;
- the ladder screenshot during the loss differs from the flat ("Reduce motion") page in **0 of 1,285,760 pixels** (`h2-lost-ladder.png` vs `h2-flat-ladder.png`);
- `restoreContext()` brought both coins back within 1.5 s.

**N-2:** narrowing to 1000 px detaches both coins (0 canvases), and widening to 1440 re-attaches both.

### H3: PASS
**Customer** (`/orders`, `/account`, record h1s):
- "Mythic to Honor · 25-star climb · account play", "514 Diamonds · Indonesia" and "Mythical Glory 60★ · 4 Legend skins" are product titles;
- "Pay for Legend to Mythic · 25-star climb · account play · USD 20.00".

**Admin orders table:**
- names first ("Maya Lestari / c0ffee00", "Vexa / 5eed9f53");
- the button is named "Customer Maya Lestari, reference c0ffee00, copy full ID", and its tooltip "Customer ID c0ffee00-…0001" is reachable by keyboard;
- the Product column uses the titles (`h3-admin-orders-1440.png`).

**Booster:**
- cards, Today, the record and earnings carry routes such as "Mythic 0 stars → Mythical Honor 25 stars" and "Epic III 3 stars → Mythic 0 stars";
- titles use `service_name` (`h3-booster-*.png`).

### Coin arrival turn: PASS (headless GPU)
On the configurator at 1440×900, Epic → Legend, then goal → Mythic, two runs:

| Run | Goal draws | First draw after click | Span | Max frame gap |
|---|---|---|---|---|
| 1 | 24 | 55 ms | 365 ms | 19 ms |
| 2 | 24 | 61 ms | 357 ms | 18 ms |

The 365 ms span is within 360 ms plus one frame.

- **Fill at the new stop:** across 88–89 painted frames there, the 2D emblem never showed without the coin (0 flash frames).
- **First load:** 1 draw per endpoint, so no turn.
- **At rest:** 0 draws.
- **The turn itself:** the plate foreshortens with a bright rim edge, then settles face-on (`turn-120.png`, `turn-400.png`). It reads as one coin turning.
- **Note:** the current endpoint also redrew 23 times during the goal's turn. Nothing visible changes; A has fixed it in source for the next build.

---

## Part 2: final full pass

### P1-1 · A customer boost order can claim "We're choosing your booster" while the booster is working (BLOCKS)
**Repro:** 5301 or 5304, as maya, `/orders/208636ff-0de7-4000-8000-000000000004`, at any width (`sweep/5301-1440-_orders_208636ff-….png`, `sweep/5301-390-…`).

**What the customer sees:**
- the status card says "**Paid. We're choosing your booster.** Once a booster is assigned, we'll ask for your MLBB User ID…";
- on the same screen: the pill "In progress", "Latest update: In queue → In progress · Kairo started the boost", the ladder, and a filled "In progress" step;
- admin sees the same order as "Kairo is working: 60%".

**Cause, found by intercepting the response:**
- `/api/v1/fulfillment/:id` now carries the new optional fields;
- on the customer read the fixture fills them with filler: `service_name: "Ready"`, and a `rank_route` whose `to` has `units` where `units_display` belongs;
- the client's work schema rejects the **whole** work read, `useOrderWork` keeps `work = null`, and `orderClarity` falls through to the "no work yet" branch;
- with `service_name` and `rank_route` removed from the response, the same page says "**Kairo is working on your order: 60%.**"

**Why P1 and not a fixture artefact:** the fixture's values are wrong, but the client turns one malformed *optional* field into a false order state on the customer's own order. That breaks the money and status rule: the state shown must come from real data. Any backend drift in one optional field would do the same on every paid boost.

**Fix:**
1. Make the optional fields tolerant in the customer work schema: `rankRouteSchema.optional().catch(undefined)` and `service_name` `.optional().catch(undefined)`. A bad optional field is then dropped, not fatal.
2. When the work read fails on a paid boost (parse or network), don't render "We're choosing your booster". Keep the last good work, or show a neutral line ("Progress can't load right now · Refresh").
3. Separately, the customer fulfillment fixture shouldn't carry staff-shaped filler in these fields.

### P2-1 · `/admin/alerts` scrolls sideways on phones (BLOCKS)
- **Repro:** 5302 as owner, `/admin/alerts` at 390×844 (`alerts-390-top.png`).
- **Problem:** the page is 65 px wider than the screen. The alerts table is still the old label/value stack, not the R-091 card list. Its "Customer" value is a full mono UUID ("5eed819a-a8d2-4736-81b1-06bf…") that runs past the card and the screen edge.
- **Also:** statuses read "active" and "unsubscribed" in lower case.
- **At 768 and 1023:** no overflow; it is a table there.
- **Fix:**
  - give the alerts `DataTable` a `card` (title, status pill, customer as `IdentityRef` with name, last sent);
  - at minimum, add `overflow-wrap: anywhere` to the mono value;
  - capitalise the status labels as the other admin pills do.
  - R-091 covers every wide admin table, and G4 missed this one.

### P2-2 · The shop item price is white; every other price is champagne (BLOCKS)
- **Repro:** `/games/mobile-legends/shop/00000000-0000-4000-8000-000000000101` at 1440 and 390 (`sweep/5301-1440-_games_mobile-legends_shop_0000….png`).
- **Problem:** "USD 5.20" is `rgb(238,243,236)` (text white).
  - The same item's card on the shop list shows "USD 5.20" in champagne.
  - The package page's "USD 50.00" and the account detail's "USD 105.00" are champagne `rgb(232,201,138)`.
  - A buyer moving from list to item sees the price change colour. D1 makes champagne the money colour.
- **Fix:** give the shop item's price the same money class and token as the package and account summaries.

### P3 findings (fix when convenient; not blocking)
1. **Admin phone order cards show the kind, not the product title.**
   - **Repro:** `/admin/orders` at 390 (`h3-admin-orders-390.png`): "Maya Lestari c0ffee00 · Account purchase · Mobile Legends".
   - **Inconsistency:** the 1440 Product column shows "Mythical Glory 60★ · 4 Legend skins". R-089's second line is "customer · product".
   - **Fix:** use `productName` (the title first) in the card's second line.
2. **Customer record h1 on phones starts lines with "·".**
   - **Repro:** `…0004` at 390 (`sweep/5301-390-_orders_208636ff…`): "Mythic to Honor / · 25-star climb / · account play".
   - **Cause:** B's `joinSeparators` (N-8) covers account titles but not `OrderSummary.title`.
   - **Fix:** apply it to order titles too: the record h1, list cards and overview rows.
3. **Customer record tabs wrap to two rows on phones** ("Overview Messages / Progress & sessions Payment Help"). G5 made the staff record tabs one scrolling row; the customer record should match.
4. **Shop delivery section.**
   - **Repro:** `…0009/delivery` at 1440 (`sweep/5301-1440-_orders_cdebd876…_delivery.png`).
   - **Problems:**
     - three jade primaries on one screen: "See delivery" in the status card, then "View my authorized recipient details" and "View delivery proof in Messages";
     - two tiles repeat the status in lower case ("Order · in progress", "Delivery · processing") right under the one pill.
   - **Fix:** make the two section buttons secondary, and drop or capitalise the status tiles.
5. **Staff app layout shift on load:**

| Page | CLS | What moves |
|---|---|---|
| `/admin/finance` | 0.39 at 1440, 0.46 at 768 | "Loading payment queue…" collapses and the rows push in |
| Admin order record | 0.12–0.24 | the actions bar disappears and the content grows |
| `/admin/catalog` | 0.06–0.10 | the create form drops 270 px when the list arrives |
| `/admin/shop` | 0.05–0.09 | the content moves when the list arrives |

   Not customer-facing, but staff click into moving targets. Reserve the loading height, as the storefront lists now do.
6. **Customer delivery record shifts at 768:** CLS 0.068 on `…0009/delivery`.
7. **Booster titles call fixed packages "Custom rank boost".**
   - **Where:** booster cards, Today and the record title `…0004` "Custom rank boost", while the customer bought "Fixed package · Mythic to Honor". Admin shows "Service: Custom rank boost · Type: Fixed package".
   - **Why it happens:** `service_name` is the catalog service's name, as `backend-fields.md` says, so the code follows the spec.
   - **Why it matters:** a booster could read a fixed-scope package as a negotiable custom boost.
   - **Fix:** use the order's title for package orders. That needs the title in the assignment payload (needs backend).

### Notes (not FAILs)
- **Carried since round 8:** "Mythical Honor" and "Mythical Glory" read as one phrase on the 1440 ladders (8 px apart).
- **Fixture artefacts seen, not judged:**
  - `…0009` (a shop order) shows "Kairo started the boost";
  - its delivery shows "USD 64.00" against a 7.99 total;
  - the shop item reads "For quantity 0.5" and "Sandbox product · simulated delivery";
  - the booster header chip (125.00) disagrees with the wallet;
  - the shared fields on `…0005` don't match its route (B noted these).
- **`/admin/discounts`:** tab count badges are 11.5 px. That's acceptable for a badge.
- **Checked clean across all 240 loads:**
  - no raw snake_case keys;
  - no "undefined" or "NaN";
  - no broken images;
  - one h1 per page;
  - no console errors besides my own guessed URLs (`/help`, `/account/notifications`, which are not routes).
- **Keyboard:** the first Tab lands on "Skip to content" in all three apps. Every focus ring checked is visible; the admin module finder draws its ring on the field wrapper.
- **Reduced motion:** with the device set to reduce, nothing runs on the storefront, customer or booster pages; without it, only the header's scroll edge runs. The Preferences setting was confirmed last round (G8).
- **Shared UI:** type, buttons, pills, cards, empty states and the green and champagne system are consistent across the public site, the customer area and both staff apps, apart from the items above.

---

**OBJECT**: blocking on P1-1 (false "choosing your booster" status from one malformed optional field), P2-1 (`/admin/alerts` sideways scroll on phones) and P2-2 (shop item price not in the money colour). Everything else is P3 or a note.
