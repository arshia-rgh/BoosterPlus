# Unslop · round 22 · build 25

**Build:** I checked the served manifests at the start of the round. All match the brief:
- Storefront and moments: `manifest-951cc688` / `root-DdaTfjsi`.
- Admin: `manifest-7bb04da6` / `root-C8M28u3l`.
- Booster: `manifest-560127d0` / `root-pPNf1ku7`.

**Setup:** host `unslop.localhost`; screenshots in `screenshots/r22/`; scripts in my scratchpad (`ab22.mjs`, `abt.mjs`, `insp.mjs` / `insp2.mjs`, `rc2.mjs` / `rc2a.mjs` / `rcl.mjs`, `sweep22.mjs`, `y1.mjs`, `y2.mjs`, `states19.mjs`, `kb.mjs` / `kbi.mjs`, `coin.mjs`, `l519.mjs`, `done7.mjs`, `rmm.mjs`).

**My own probe for this round (`ab22.mjs`):** independent of B's sweep. On 46 routes across the three apps (every route AB1–AB3 and the §7 spot-checks name), at 390, 768, 1024 and 1440, it opens every closed disclosure in `<main>` (up to three passes), then checks:
- every standalone amount for champagne and `tabular-nums`;
- champagne on anything without an amount;
- amounts in jade;
- raw lower-case keys;
- elements that start or end with "·", and line-start "·".

That's 184 loads.

## Part 1: AB1–AB3 and the sweep spot-checks

| Item | Verdict | Evidence |
|---|---|---|
| AB1 Finance Refunds | **PASS** | `/admin/finance/cases` at all four widths. The lines now read:<ul><li>"The work isn't right · Order 3cd72184" and "Reply needed · 23 Nov, 15:12";</li><li>"Mobile Legends · Standard", "Reviewed · Active", "Mobile Legends · Open", "Ready · Standard" and "Standard · Active".</li></ul>No raw key, no line ending in an empty "·", and no line-start "·" (`ab1-cases-1440.png`, `ab1-cases-390.png`). |
| AB2 "Seller received" | **PASS** | `/admin/finance/payouts` with every review open, at 390 and 1440 (and in `ab22` at all four). The `<dd>` reads "89.99 USD · BNB Smart Chain (BEP20)":<ul><li>only "89.99 USD" is `.money`, champagne `rgb(232, 201, 138)` and `tabular-nums`;</li><li>the network, the rest of the `<dd>` and the "Seller received" `<dt>` are body `rgb(238, 243, 236)` (`ab2-seller-received-1440.png`).</li></ul> |
| AB3 customer wallet lists | **PASS** | `/account/wallet`, all four widths:<ul><li>**States:** "Credited to wallet", "Requested" and "Sent", in body colour.</li><li>**Row titles:** in "USD 200.00 top-up", "USD 50.00 top-up", "USD 30.00 withdrawal", "USD 45.00 withdrawal" and "USD 10.00 remaining of USD 12.00", only the amounts are champagne (`ab3-wallet-390.png`).</li><li>The booster wallet's withdrawal rows have no raw state and their titles' amounts are champagne.</li></ul> |
| AB3 receipt dialog | **PASS** | `rc2` / `rc2a` on build 25. That's 31 customer, 27 booster and 85 admin opens, across 4 widths and the three motion modes. Every amount is champagne and tabular, focus goes to the "Wallet receipt" h2 and back to the link on Escape, and once money is shown nothing moves.<br>**One exception:** 1 of the 31 customer opens (1440, `playora.motion=reduce`) showed "Loading this wallet receipt…" for one frame, at 192 px tall, before the 403 px receipt. That run had my disclosure sweep going at the same time. On a quiet machine I repeated it 24 times at 1440 (8 each in the three motion modes) and saw **0** loading frames. This is the same one-frame flash I noted on the admin path in round 21. It's a load-dependent race, not a regression of AB3; see Notes. |

**Spot-checks of `R22-B.md` §7, with every disclosure open:**

| Fix | Result |
|---|---|
| Order quote comparisons and revision summaries | The comparison cells ("Price · Manual review required / USD 62.50") have only the amount in champagne. "Revision 1 · Accepted · USD 54.00" has only the amount as money. **But see N1:** the quote's breakdown bullets are still white. |
| Resale offers, inventory "Buyer pays", seller discount requests | `/admin/accounts`: "Buyer pays" is neutral, and only the amount is money. On `/admin/discounts/requests/…`, all real amounts are champagne, and "Global" / "Mobile Legends" in the payout cells are body text (fixture). |
| Payment evidence and transfer history | Networks read "BNB Smart Chain (BEP20)", and states are worded on `/sell/…?section=payout` and `/admin/submissions/…?section=payout`. No raw key. |
| Shop delivery, wallet refund, checkout `<dd>` | Shop delivery "Regional upgrade · Quantity 1 · USD 64.00" has only the amount as money. The wallet refund and checkout `<dd>` amounts are champagne. |
| "View receipt", "Up to 40%", seller offer price | "View receipt" is body white, "Up to 40%" is `var(--text)`, and the seller offer price "35.50 USD" is champagne, not jade (`insp-_admin_submissions_…png`). |
| Directory roles, media badges, shop queue states, booster bookings | Staff roles, media badges ("Ready", "Processing", "Failed"), shop queue states and booster calendar bookings are all in sentence case. No hits on `/admin/team/staff`, `/admin/customers`, `/admin/media`, `/admin/shop/orders` or `/booster/calendar` at any width. |

The sweep fixes hold. Three hits of the same classes remain on surfaces outside B's probe; they're N1–N3 below.

## Part 2: closing whole-product pass

**Sweep:** the round-21 route list (storefront, customer, moments, admin and booster), 132 routes × 4 widths, **528 loads**, all finished.

Flags:
- `/games/mobile-legends/packages/epic_to_legend`: "Continue" and "Review order" are both jade. This is the round-18 note.
- Account listing at 768 and 390: "Continue" ×2, the in-page button plus the phone bar. This is the round-18 note.

Nothing else was flagged: no overflow, no CLS above 0.01, no line-start "·", no broken images, no console errors, no 4xx, and one h1 everywhere.

**Y1, lighter re-check (my sampler):** 36 opens at 390, 768 and 1440, covering package, custom boost, account and shop in all three motion modes. All pass with money captured: the box and every amount stay fixed from the first visible frame for 1.5 s.

**Y2:** supplier settings show CLS 0 on all 40 cold loads (owner and administrator, four widths, five loads each).

**Keyboard:** I tabbed 70 stops at 390 and 1440 through these:
- the seven Finance views, Refunds and supplier settings;
- the customer wallet, and the booster wallet, earnings and calendar;
- an admin order quote and a customer order;
- staff, media and accounts inventory.

Every stop inside main shows a visible ring. On the staff, media and inventory tables the ring is drawn on the row link's `::after` (2 px solid `rgb(184, 245, 211)`), which my first probe didn't read. I confirmed it in `kb-_admin_team_staff.png`.

**States:** the empty and error states at 390 and 1440 on 19 routes are identical to round 21. Reports still needs Apply before it shows its error; that's a known item.

**GPU window:** I paused every run for the coordinator's window and confirmed nothing of mine was running. My coin and moment timing then ran alone from 18:52:09 to 18:55:00 Tehran time.

**Coins (headless GPU, checks passed):**
- Liveness: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 121 in 2 s, `document.timeline` +2,017 ms, and a test IntersectionObserver fired in 0–1 ms.
- Three goal turns took 337, 336 and 335 ms by drawImage span, all within 360. The largest gap was 18 ms. The current coin was drawn 0 times, and nothing was drawn at rest over 2 s.
- Home shows 2 canvases at 1440 and 1024 and none at 768 or 390. Device reduce and the Preferences setting give 0 canvases and 0 running animations at every width.

**Moments (5304, headless GPU, same liveness):**
- **Payment:**
  - At 390, it holds behind the tab bar (step top 815, bar top 779) for 2.5 s with no flag. Mid-screen, it plays and writes one flag.
  - At 1440, it plays on load (320 ms).
  - Under both reduce settings it runs 0.01 ms, so no visible motion, and writes one flag.
- **Completed:** one flag, and no rewrite after reload, at 1440 and 390.
- **Ineligible** (`…0004`): no moment and no flag.

### New findings (P3, not blocking)

All three are the D1 and raw-key classes on surfaces B's sweep didn't count: label-and-amount lines, multi-amount spans and a "label: state" pair.

#### N1 (P3): the quote's price-breakdown bullets are white

- **Repro:** at every width, in the quote card's breakdown list:
  - customer `/orders/869e825c…0002` and `/orders/60860a64…0016`: "Rank climb: USD 62.50" and "Rank climb: USD 54.00";
  - admin `/admin/orders/869e825c…0002?section=quote`, `…60860a64…0016?section=history` and `…fa29eecc…0011?section=quote`: also "Account price: USD 270.00" and "Buyer fee (5%): USD 13.50".
- **Evidence:** each is a bare `<li>Rank climb: USD 62.50</li>` in body `rgb(238, 243, 236)`. The card's headline "USD 62.50" above it and the comparison table below it are champagne (`insp2-1440-_orders_869e825c_…png`).
- **Why it matters:** these are line items, not running sentences, so by D1 the amount alone is money. On the customer page it's the one white amount on a card whose other amounts are champagne.
- **Fix:** wrap only the amount in each breakdown item in `.money` (the `MoneyText` B used for AB3). Leave the label neutral.

#### N2 (P3): wallet activity amounts are white on all three wallets

- **Repro:** at every width, open "Recent balance activity" on `/account/wallet`, `/booster/wallet` or an admin person wallet (`/admin/finance/wallets/c0ffee00…0001`). Each row's `.wallet-row-amounts` spans read "−USD 32.40 cash", "−USD 30.00 cash  +USD 30.00 withdrawal hold", "+USD 4.37 cash", "+USD 1.97 spending credit", … in body `rgb(238, 243, 236)` (`insp2-390-_account_wallet.png`).
- **Why it matters:** these are standalone amounts, and the same entries are champagne in the receipt dialog one click away. On the customer page, the rows directly above and below (withdrawals and top-ups, after AB3) are champagne.
- **Fix:** in `wallet/presentation.tsx`, wrap the signed amount in each bucket span in the money style and leave the bucket word ("cash", "spending credit", "withdrawal hold") neutral. That's the same treatment AB3 gave the row titles.

#### N3 (P3): "Offer: published" / "Offer: draft" show the raw state

- **Repro:** `/admin/submissions/6008cc5b…0002?section=agreement`, every width. Each seller-offer card reads "Offer: published" or "Offer: draft" (`<p role="status">`), next to sentence-case copy such as "This offer is no longer open for acceptance." (`insp-_admin_submissions_…png`).
- **Fix:** put the offer state through the existing label map ("Published", "Draft"), as Y7, AA3 and AB1 did.

### Notes (not FAILs)

- **Customer receipt loading frame:** 1 of 31 opens under concurrent load, and 0 of 24 on a quiet machine. Like the admin path in round 21, the dialog can open for one frame before its entry has loaded. No amount shows in that frame and nothing moves once money is shown. If the team wants it gone, open the dialog when the entry is ready or hold the loading state at the receipt's height.
- **My probe's false positives**, all checked by hand and none counted:
  - "12500 USD" in `.money` on `/admin/finance/payments`: the fixture's crypto amounts.
  - "Pay USD 20.00" and "Top up USD 207.89": amounts on a jade button, as accepted before.
  - "You need USD 207.89 more.": a running sentence (L7).
  - "Mythic account · draft": a fixture title.
  - "· 2 of 240 listed": an inline continuation, not a line start.
- **Harness:** my disclosure probe crashed once at `/booster/calendar` 390 when the page closed mid-click. The resumed run of every booster route at four widths found nothing.
- **Fixture strings:** supplier "USD Ready" / "×Standard", the seller-request 35.50 → 64.00 figures and the "Global" / "Mobile Legends" payout cells are fixture artefacts, as before.

AB1–AB3 pass and the §7 sweep fixes hold. Y1 and Y2 still hold, and the closing pass found no regression. N1–N3 are P3 polish of the same classes and don't block.

**AGREE**
