# Impeccable: review round 14 (M1–M6, build 17)

23 November 2026, build 17. The servers were restarted together at 04:27 Tehran and not again during this run.

**Servers on `impeccable.localhost`:**
- 5301 storefront, 5302 admin and 5303 booster, on fixture 8100;
- 5304 moments, on fixture 8101.

All answered (5302 `/` is a 404 by design).

**Sign-in:** `/api/v1/__review/signin` as maya, owner and booster, in a fresh browser context per case.

**Browser:** Playwright Chromium 1.63, headless.
- **Motion runs:** `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 122 in 2 s, so headless GPU (checks passed).
- **Phone:** emulation at 390 × 844.

**Coverage:**
- **M1:** 49 focus cases:
  - nine admin record types, by click and by Enter, at 1440 and 390;
  - four list-to-list moves at each width, through the menu sheet at 390;
  - booster and customer controls.
- **Sign-out boundary:** checked, and a booster session on the admin portal too.
- **M2–M6:** targeted probes.
- **Part 2 sweep:** 47 routes at 1440 × 900 (DPR 2), 1024 × 768, 768 × 1024 and 390 × 844, two cold loads each (376 loads). It measured CLS, h1 count and visibility, document title, overflow and errors.
- **Reduced motion:** the device setting, and Preferences (`playora.motion = reduce`).

**Evidence:**
- Screenshots: `screenshots/r14/`.
- Scripts and data: `r14-evidence/` (`r14-focus.mjs`, `r14-items.mjs`, `r14-m4.mjs`, `r14-fin.mjs`, `r14-ref.mjs`, `r14-sweep.mjs`, `sweep.json`, `r14-sweep.log`).

**Result:**
- **Part 1:** M1–M6 all PASS.
- **Part 2:** I found one new defect, **P1**. Client-side navigation to any admin finance view (Withdrawals, Deposits, Refunds, Seller earnings and the rest) doesn't work: every click lands on Order payments with `?_routes=…` in the address. It isn't a build-17 regression; the code is unchanged since the 13 November redesign commit. But it breaks the staff money queues, so I can't agree.

---

## Part 1: M1–M6

| # | Item | Verdict |
|---|---|---|
| M1 | Admin route focus | **PASS** |
| M2 | Account listing and shop product CLS | **PASS** |
| M3 | Review records named "Review 730280b5" | **PASS** |
| M4 | Champagne quote headline and seller offers | **PASS** |
| M5 | Package names, not "Custom rank boost" | **PASS** |
| M6 | Customer name on admin alerts | **PASS** |

### M1: PASS
- **Records:** after opening each type from its list, by click and by Enter, at 1440 and 390, `document.activeElement` is the record's single visible h1. That's 36 of 36:
  - order "Mythical Glory 60★ · 4 Legend skins"; account listing; shop product; news article; submission; review;
  - discount; **seller discount request** "Legend V to Mythic boost", reached from `/admin/discounts?tab=requests`; support conversation.
- **List-to-list from the sidebar** (1440) **and the menu sheet** (390): Orders → Messages, Orders → Calendar and Calendar → Orders each focus the new page's h1 (6 of 6).
- **Booster and customer:** unchanged. The booster assignment, customer order and customer review focus their h1.
- **Signed out mid-session:** I cleared cookies on `/admin/orders`, then navigated to Calendar. The tab ended on `/admin/login` ("Sign in to PLAYORA Admin") with no `.admin-shell` and no sidebar (`m1-after-signout-1440.png`). The only data rows sampled were the old Orders page's own, in the frames before the click committed. No data for the new page rendered.
- **A booster session on the admin portal:** sent to `/admin/login` with no staff chrome (`m1-booster-on-admin-1440.png`).
- **B's notes:** I agree with both. With the remount gone, no hand-off from `<body>` is needed, and adding one would steal focus after a click on empty space.
- **The two misses in my 49 cases:** both were the "Refunds" step, and they aren't route-focus failures. That navigation never happens because of F1 below. Focus correctly stays on the link when the path doesn't change.

### M2: PASS
- **Account listing** `/admin/accounts/5eed3820…?section=details` (round-13 F2): cold-load CLS 0 at all four widths, both loads.
- **Shop product editor** `/admin/shop/5eed7dc7…`: also 0.
- **Catalog package editor:** I couldn't open a package editor link from `/admin/catalog` on the fixture, so I didn't measure that strip separately. B's unit test covers the shared `DiscountRow` shape.

### M3: PASS
On admin and customer `/reviews/730280b5…` at 1440 and 390:
- the h1 reads "Review 730280b5";
- the accessible name and the meta line keep the full ID `730280b5-4e7a-4000-8000-000000000001` in mono;
- the document title is "Review 730280b5 — PLAYORA";
- no overflow at 390.

### M4: PASS
- **`…0002` quote headline "USD 62.50"** is `rgb(232, 201, 138)`:
  - customer overview (`m4-0002-1440.png`);
  - admin `?section=quote` (`m4-admin-quote-1440.png`).
- **Seller offer amounts** are `rgb(232, 201, 138)`. They sit in closed disclosures:
  - customer `/sell/6008cc5b…?section=agreement`;
  - admin submission agreement section.
- **Values:** unchanged.

### M5: PASS
Package order `208636ff` reads "Mythic to Honor · 25-star climb · account play" on all five surfaces at 1440 and 390:
- booster Today (`m5-booster-today-*.png`);
- the booster assignment record;
- booster earnings;
- admin `/admin/finance/booster-earnings`, opened by direct load (see F1);
- the admin order's Service row (`m5-admin-order-0004-1440.png`).

Custom order `a211eed5` still reads "Custom rank boost" in its Service row and on its booster record. The remaining "Custom rank boost" entries on Today and the earnings lists belong to custom orders.

### M6: PASS
- **Names:** the alerts table (1440) and cards (390) show the customer's name ("Nadia Petrova", "Tom Becker") with the 8-character reference beside it. The reference keeps its tooltip and full ID.
- **Fallback:** unnamed rows show the reference alone.
- **Overflow:** none at 390 (`m6-alerts-*.png`).

---

## Part 2: regressions and anything new

### F1 · P1 (BLOCKS): admin finance views can't be opened by clicking; every click lands back on Order payments

**Repro:**
- 5302 as owner, at any width.
- On `/admin/finance`, click any tab in the view row ("Refunds", "Deposits", "Withdrawals", "Seller earnings"…).
- Or, from any admin page, click the rail's Money → Refunds link (`/admin/finance/cases`).

**Observed** (`finance-refunds-click-1440.png`, `r14-fin.mjs`):
- **Address bar:** becomes `/admin/finance?_routes=..%2Fapp%2Froutes%2Ffinance-admin`.
- **View:** stays "Order payments".
- **Focus:** stays on the clicked tab.
- **Back button:** returns to the same junk URL.
- **Network:** each click sends `GET /admin/finance/cases.data?_routes=…`, which answers **202**, React Router's single-fetch redirect. Then `GET /admin/finance.data?_routes=…` follows.
- **Scope:** every finance sub-view tried fails the same way: cases, deposits, withdrawals and payouts.
- **Direct loads work:** `/admin/finance/cases` typed or reloaded renders "Refunds". That's why the earlier sweeps, mine included, never caught it.

**Cause:**
- `routes/finance-admin.tsx` `loader` calls `financeRedirect(url.pathname, url.search)` (`payments/finance-views.ts`).
- On a client navigation the loader runs for the single-fetch URL, so the path segment is `cases.data`.
- `isFinanceView("cases.data")` is false, so the helper treats it as an unknown view and redirects to `/admin/finance`. It keeps every other query parameter, `_routes` included.

**History:** both files are unchanged since `d9a067d9` (13 November). This isn't a build-17 regression.

**Why it blocks:**
- Withdrawals, deposits, refunds, seller and booster earnings, wallet settings and reconciliation are staff money queues.
- They're unreachable through the product's own navigation: the rail, the view tabs, and probably the M5 earnings link too.
- Staff can only reach them by typing or reloading the URL.

**Fix:**
- In the loader, strip a trailing `.data` from the path and drop `_routes` before calling `financeRedirect`, or
- only apply the legacy `?view=` redirect when the path has no view segment.

**Acceptance:**
- Clicking each finance view tab and the rail's finance links shows that view at its clean `/admin/finance/<view>` URL.
- The legacy `/admin/finance?view=x` still redirects.
- A test runs the loader with a `.data` request URL.

### Re-checked with no issue
- **Admin navigation:** shell, sidebar, menu sheet, lists and records hold focus and render one h1 (Part 1). The sign-in and sign-out boundary shows no staff chrome.
- **Cold-load CLS across the sweep:** 47 routes × 4 widths × 2 loads, all ≤ 0.01. Worst values:
  - 0.0088 on customer `/support/:id` at 1440, one load (0.0013 on the other);
  - 0.0079 on the booster record `a211eed5` at 768;
  - 0.0053 on the admin support thread at 1440.
- **Sweep-wide:** no sideways overflow, no console or HTTP errors, and exactly one visible h1 on every route.
- **Surfaces covered by the sweep:**
  - customer and admin `…0002` with its quote;
  - the submission agreement section;
  - admin alerts and booster earnings;
  - booster Today, booster records and booster earnings;
  - all L3 and L4 routes from round 13.
- **Reduced motion:**
  - device setting and Preferences: the moment tokens resolve to `.01ms`, so the moments are instant;
  - no canvas on the moment pages;
  - without reduce, the same moment runs 320 ms, as designed.
- **Money rule:** every amount checked is static and from the order or offer read.

### Notes (not FAILs)
- **Seller offer amounts** are printed as "6400 USD · bsc", which differs from "USD 64.00" elsewhere. They come from contract-generated fixture data, so I'm not judging the value. If the real offer API returns the same shape, the order of "USD" and the decimals should match the shared `money()` format.
- **Carried owner items:** the device, screen-reader and trackpad pass.

---

**OBJECT**: blocking on F1 (P1). Client navigation to every admin finance view is redirected back to Order payments with `?_routes=…` in the URL, so staff can't open Withdrawals, Deposits, Refunds or the earnings queues from the rail or the view tabs. It predates build 17 (unchanged since 13 November). M1–M6 all PASS.
