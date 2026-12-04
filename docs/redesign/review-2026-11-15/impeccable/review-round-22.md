# Impeccable · Round 22 · Build 25

**AGREE, with five P3 notes.** AB1, AB2 and AB3 pass at four widths. The R22-B §7 spot-checks pass, and the closing pass found no regression at any severity.

My new class sweep opens every disclosure on 258 routes and order sections at 390 and 1440. It found five P3s that predate build 25, all in the same classes as AA2 and AA3, plus one jade status. I reported each as soon as it reproduced, and the coordinator logged them as **AC1–AC5**. None blocks agreement.

**Candidate:**
- `impeccable.localhost`, ports 5301–5304, serving build 25. I confirmed the manifests myself: storefront and moments `manifest-951cc688`, admin `manifest-7bb04da6`, booster `manifest-560127d0`.
- Sign-ins were fresh, against fresh fixtures.

**Browser and conditions:**
- Chromium 153 headless. The frame and motion runs used the Metal GPU, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)", visible, 121 frames in 2 s, timeline +1000 ms. That makes this **headless GPU (checks passed)**.
- Viewports: 390 × 844 (Pixel 5 emulation), 768 × 1024, 1024 × 768 and 1440 × 900 at DPR 2.
- I stopped twice for GPU windows:
  - **unslop, 17:28 to 18:55.** This came during the admin order-section sweep, so that sweep ran again from the start. The interrupted run (93 of 96 cells failing on "browser closed") is kept as `sweep-admin-orders-stopped-1727`.
  - **threejs, 19:12 to 19:22.** This came during the booster workspaces, which ran again from the start with everything after them. The interrupted folder is kept as `workspaces-booster-…-stopped-threejs`.

**Evidence:** everything is in `r22-evidence/`, with harness failures kept and labelled. My new scripts:
- `sweep.mjs`, the class sweep;
- `ab2.mjs` and `wallet-rows.mjs`;
- `confirm.mjs`, `confirm2.mjs` and `confirm3.mjs`, the visual and real line-position checks.

## Part 1: re-checks

| Item | Verdict | Evidence |
| --- | --- | --- |
| AB1 · Finance Refunds tab | **PASS** | On `/admin/finance/cases` at four widths, with every disclosure open: **0** raw keys, **0** line-start "·" and **0** "·" with nothing after it. [Results](r22-evidence/sweep-ab-admin/results.jsonl) |
| AB2 · "Seller received" | **PASS** | On `/admin/finance/payouts` at four widths, after opening the 9 reviews: "Seller received" reads "89.99 USD · BNB Smart Chain (BEP20)". Only "89.99 USD" is champagne and tabular. The label and the network name are neutral, and the network is named, not "bsc". All 16 standalone amounts on the page are money, and nothing else is champagne.<br>The refund view uses the same `manual-payout.tsx` record. The order-section sweep opened all 24 orders' payment sections at 390 and 1440 and found **0** raw network codes and **0** non-money standalone amounts. [Phone](r22-evidence/ab2-seller-received-390.png) · [Desktop](r22-evidence/ab2-seller-received-1440.png) |
| AB3 · Wallet lists and receipt | **PASS** | **Lists:** at four widths, `/account/wallet` shows "USD 30.00 withdrawal" and "USD 50.00 top-up" with only the amount champagne and tabular. The states read "Requested", "Sent" and "Credited to wallet". The customer page has 11 standalone amounts and the booster wallet 8, every one money, with **0** raw keys. [Customer at 390](r22-evidence/ab3-maya-390.png) · [Booster at 390](r22-evidence/ab3-booster-390.png)<br>**Receipt:** `receipt-money.mjs` on the customer, booster and admin person wallets, at four widths in both motion settings: **24 of 24** opens. Every amount is in the first visible frame (26–49 ms) and **never moves** across 95–96 frames. The labels stay neutral, and Escape returns focus to "View receipt". [Results](r22-evidence/receipt/results.jsonl)<br>**Class-sweep clause:** this found the leftovers AC1–AC5, below. The coordinator logged them as their own items. |

**R22-B §7 spot-checks.** The class sweep ran with every disclosure and review open, at 390 and 1440:

| Surface | Cells |
| --- | --- |
| Customer | 40 routes × 2 = 80 |
| Booster | 23 routes × 2 = 46 |
| Admin | 99 routes × 2 = 198 |
| Admin order sections (24 orders × request, quote, fulfillment and payment) | 96 × 2 = 192 |

That is 516 cells with 0 harness errors. [Customer](r22-evidence/sweep-customer/results.jsonl) · [Booster](r22-evidence/sweep-booster/results.jsonl) · [Admin](r22-evidence/sweep-admin/results.jsonl) · [Order sections](r22-evidence/sweep-admin-orders/results.jsonl)

- **Quote comparisons and revision summaries: PASS.**
  - "Revision 1 · Accepted · USD 48.00" carries only the amount as money, and so does the booster's "Revision 1 · USD 32.00 net · Proposed".
  - The sweep's "dangling" hits there come from the inline-block `.ui-money` span. A real per-character check (`confirm2.mjs`, 20 views) finds **0** line-start "·" on any of them.
- **Resale offers, inventory "Buyer pays" and seller discount requests: PASS, except AC3 and AC4.**
  - No offer price is jade, and "Buyer pays" is neutral.
  - The seller request record is champagne. The queue rows aren't (AC3).
- **Payment evidence and transfer history: PASS.** The sweep found **0** raw network codes on all 516 cells. States are in words, apart from the admin "Transfer: standard" (part of AC4).
- **Shop delivery, wallet refund and checkout `<dd>` amounts: PASS.** No standalone amount in a `<dd>` is non-money.
- **"View receipt", "Up to 40%" and the seller offer price: PASS.** No champagne appears on non-money text anywhere in the sweep. The only champagne hits are the fixture's minor-unit strings, such as "12500 USD" on `/admin/finance` and `/admin/finance/payments` ("don't fail"), and the booster work card's split "USD 24.00" spans, which are real money. The only jade text is the stepper's done ✓ and AC5.
- **Admin directory roles, media badges, shop queue states and booster bookings: PASS.** The only remaining lower-case hits are below.

**Raw-key hits I traced to source and did not count:**
- "Mythic account · draft" is the fixture sale's own title (`/api/v1/submissions`).
- "Customer withdrawals · processing" is authored copy (`operations/overview.tsx:37`).
- "Merchant configuration: pending" is authored prose (`payments/policy-editor.tsx`).
- "proposed · review it in Earnings" is authored copy.

## Findings (reported to the coordinator when they reproduced)

All five predate build 25. None is a regression, and none blocks agreement.

1. **P3 · AC1, wallet activity rows put the amount and its label in one white run.**
   - **Where:** customer `/account/wallet`, booster `/booster/wallet` and admin person wallets, at four widths.
   - **What you see:** "−USD 32.40 cash", "+USD 30.00 withdrawal hold" and "+USD 2.67 spending credit" are body white `rgb(238, 243, 236)`.
   - **Cause:** `wallet/activity.tsx` renders `.wallet-row-amounts` with the amount and its label in one span.
   - **Fix:** wrap only the signed amount in `.money`, as AB3 did.
2. **P3 · AC2, labelled amounts in price breakdowns are white.**
   - **Where:** customer order records, every admin order section, and the booster order card.
   - **What you see:**
     - "Rank climb: USD 12.00", "Account price: USD 100.00", "Buyer fee (5%): USD 5.00" and "1412 Diamonds · Global: USD 21.99" on customer and admin orders;
     - "USD 24.00 agreed net for this assignment share" on the booster order card.
   - **Fix:** the amount alone in `.money`.
   - **Not part of it:** running sentences such as "Paid USD 36.00 from their wallet" and "Made up of USD 15.00 cash." stay neutral, which is correct.
3. **P3 · AC3, the seller discount queue amounts aren't money.**
   - **Where:** `/admin/discounts?tab=requests`, at 390 and 1440.
   - **What you see:** "USD 89.99 → USD 12.99" and "USD 89.99 → USD 125.00" are body white.
   - **Cause:** `.account-money` is champagne only under `.seller-review` (`discounts/discounts.css:877`), and the queue's `Change` cells use the same class outside it. The figures themselves are fixture data; the finding is the colour.
   - [Capture](r22-evidence/confirm/discount-request-admin-1440.png)
4. **P3 · AC4, raw states shown to admin.**
   - **Where:**
     - `resale/offers.tsx:494` renders `Offer: ${offer.state}`, which shows "Offer: draft" and "Offer: published" on `/admin/submissions/6008cc5b…` and `/admin/submissions/e6aeee9b…`;
     - `resale/delivery.tsx:309` renders `Transfer: ${row.state}`, which shows "Transfer: standard" on every section of `/admin/orders/2beb26da…`.
   - **Fix:** use the same label map (`pillText`) as the customer branch.
5. **P3 · AC5, the done-status text in the case checklist is jade.**
   - **Where:** 4 order-section views at 390 and 1440.
   - **What you see:** "Done", "Paid USD 36.00" and similar.
   - **Cause:** `payments/cases.css:175` gives `.case-checklist-row[data-done] .case-checklist-status` the `--action` colour. That puts jade on non-action text, and the amount in it isn't money.
   - **Fix:** per DESIGN.md, the Done status uses `--success` with its check icon and word, and the amount follows D1.

## Part 2: closing whole-product coverage

**Public discovery and purchase.**
- **Route sweep:** 76 of 76 cells. **Reduced motion:** 16 of 16. **Shop entry:** passes at four widths. **Assets:** match round 21.
- **Signed-in reviews:** 8 of 8 reached the actual Review dialog and matched their responses:
  - custom boost, USD 10.00;
  - package, USD 50.00;
  - account, 100.00 + 5.00 = USD 105.00;
  - shop, USD 2.20.

  Every run stopped before submission.
- **Y1, lighter re-check:** boost, package, shop and listing at four widths and three motion modes. **48 of 48** opens have the total in the first visible frame, and it never moves.

**Customer.**
- **Sweep:** 185 of 189 cells. The 4 misses are the runner's stale "6 conversations" marker, as in rounds 19–21.
- **Route focus:** Orders, Messages, Wallet, Selling and Overview each focus their h1 at 1440, 768 and 390.
- **States:** 9 of 9.
- **Record returns:** 24 record cells, pending, error and loaded, each with one return and no overflow.
- **Wallet chip:** blank until the read lands at about 495 ms. It then shows USD 65.61 and doesn't change.
- **Moments on 5304, headless GPU:** 21 cells with no errors. At four widths, the paid moment (fill and check, 0.32 s) and the completed moment (ladder fill 0.6 s and check) play once, with **0** animation events on reload.

**Booster.**
- **Sweep:** 125 of 129 cells. The 4 misses are the runner's `waitForURL` timeout on the work-to-finance navigation step, one per width, as in round 21.
- **Checked separately:** the chip shows USD 89.99 from about 495 ms and doesn't change. The wallet receipt passes, as in Part 1.

**Admin.**
- **Routes:** 406 route and interaction events passed. Two steps failed in the runner, where it read the URL before an order section's navigation had finished: at 1440 it read "messages" for "payment", and at 1024 "fulfillment" for "messages". Round 21 had one such failure.
- **Section tabs, with a URL wait:** all seven tabs land on their own section with `aria-current="page"` in **16 of 16 runs** at four widths.
- **Settled modules:** 111 views (27, 27, 29 and 28), all clean.
- **Phone editor locks:** 32 of 32 pass.
- **Z1 regression:** 216 of 216, with nothing written.
- **Z2:** 8 of 8 badges muted.
- **Z3:** 24 of 24 orders at 390.
- **Y2, lighter re-check:** supplier cold-load CLS is **0** on 40 of 40 loads.
- **Separators:** the real per-character check at 390 and 1440 finds **0** line-start "·" across the order list, alerts, discounts, review and shop histories, and earnings. The sweep's 23 line-start hits on `/admin/orders` and `/admin/alerts` came from flex children counting as blocks. The line-end "·" at 1440 on discounts ("Nadia Petrova · / 24 Nov") and orders ("Weekly Diamond Pass · / Global") ends a wrapped line, the accepted pattern. [Captures](r22-evidence/confirm2/)

**Cross-portal and accessibility.**
- **Portal samples:** 40, each with "Skip to content" on the first Tab and no page errors.
- **axe:** 16 scans, **0 violations**.
- **Sign-in:** 12 of 12 local flows.
- **Authenticator setup:** 4 of 4.

**Coins.** The full-tier goal coin turned once in 341 ms at 1024 and 339 ms at 1440, over 22 frames each, with a longest gap of 17.7 ms.

## Notes (not findings)

1. **The struck original price on `/orders` ("USD 40.00", under "USD 36.00" with "10% off") is muted on purpose** (`--price-was`). The sweep counts it as a non-money amount, but I didn't.
2. **AB3's acceptance asks for zero class-sweep hits.** My sweep found the leftovers AC1–AC5. The coordinator logged them as their own P3 items, so AB3 passes on its own row and receipt changes.
3. **Not covered,** as in earlier rounds:
   - credit-grant receipts, a fixture gap;
   - natural trackpad scrolling;
   - physical devices;
   - human assistive-technology use.

**AGREE**
