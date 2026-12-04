# threejs · review round 22 · AB1–AB3, the R22-B §7 sweep fixes and the closing pass (build 25)

25 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 25 on 5301–5304, with fresh fixtures 8100/8101.
- **Listeners:** on this machine's clock the apps started at 17:12:39 and the fixtures at 17:12:38.
- **Manifests:** each app served the brief's manifest: storefront and moments `manifest-951cc688.js`, admin `manifest-7bb04da6.js`, booster `manifest-560127d0.js`.
- **Per-page check:** every layout script also checks the served manifest on each page (`R17_MANIFESTS=951cc688,7bb04da6,560127d0`).

All runs are mine, from 17:14 on, on `threejs.localhost`. I paused during unslop's window (≈18:45–18:55) and ran no browser during it.

**Evidence** is in `threejs/screenshots/r22/`. It uses the round-21 harness plus:
- `class.mjs` / `classlanes.sh`: a new class sweep. Every route × four widths (storefront 390/1440, moments 1440), with every disclosure open. It scans `main` and open dialogs for:
  - standalone amounts that aren't champagne and tabular;
  - champagne text without an amount;
  - raw lower-case keys between "·";
  - line-start "·" (the round-20 Z3 test);
  - orphan trailing "·".
- `ab22.mjs` (AB2), `ab3dom.mjs` (AB3), `aa21.mjs` (the receipt check, RC), `rows.mjs` (AC1), `spot.mjs` / `spot2.mjs` (§7 spot-checks), `insp22.mjs`, `proc.mjs` and `epic.mjs` (inspection of class hits).

Layout runs use Chromium 153 with the GPU disabled. The GPU section carries its renderer string.

## Part 1 · AB1–AB3, the receipt and the §7 sweep fixes

| # | Verdict | Evidence on build 25 |
|---|---|---|
| **AB1** | **PASS** | `/admin/finance/cases` at 390, 768, 1024 and 1440, with every disclosure open. There are no raw keys, no line-start "·" and no orphan "·". The meta lines read "The work isn't right · Order 3cd72184", "Reply needed · 23 Nov, 15:12", "Reviewed · Active" and "Mobile Legends · Open". "Ready · Standard" and "Standard · Active" are fixture values and aren't judged. The class sweep also has no hit on this route at any width (`insp22-q4Iooz/AB1.jsonl`, `AB1-cases-*.jpeg`). |
| **AB2** | **PASS** | `/admin/finance/payouts` at four widths, with payout reviews open. Both "Seller received" records read "89.99 USD · BNB Smart Chain (BEP20)" and "12.99 USD · BNB Smart Chain (BEP20)". In each:<ul><li>the amount and currency are one `.money` span, `rgb(232, 201, 138)` with `tabular-nums`;</li><li>"· BNB Smart Chain (BEP20)" is body colour and names the network (no "bsc");</li><li>the `dt` label is body colour.</li></ul>"Seller received" doesn't appear on `/admin/finance/cases` (`ab22-RyXpbK/AB2.jsonl`, `AB2-payouts-*.jpeg`). |
| **AB3** | **PASS** | `/account/wallet` at four widths, with Withdrawal requests and Recent top-ups open. Every row state is sentence case and not champagne ("Credited to wallet", "Requested", "Sent"). Every amount is champagne and tabular: USD 200.00, 50.00, 30.00 and 45.00 (`ab3dom-S3vOiw`, `ab3dom.txt`). |
| **Receipt** | **PASS** | The receipt opened from "View receipt" by keyboard, with the sampler armed before Enter. Customer `/account/wallet` and booster `/booster/wallet`, at four widths, in default, device-reduced and Preferences-reduced motion: **24 opens, 119–120 frames each, 0 moves.** Each total is in place on its first visible frame (customer −USD 32.40; booster +4.65 / +3.13 / +3.28 plus the credit sources). Every amount is champagne and tabular, no label is champagne, and Escape returns focus to "View receipt" (`aa21-NnRF6J/RC.jsonl`). |

**§7 spot-checks (R22-B.md), at 390 and 1440** (`spot-DN1gRB`, `spot2-zVFhKt`):
- **Quote comparison and revision summaries:** pass. On the customer order quote, "Price · Manual review required · USD 62.50" has a champagne amount and a neutral label, and "Revision 1 · Issued · USD 62.50" has only the amount in champagne.
- **Resale offers:** pass. On seller payout sections, "48.00 USD · BNB Smart Chain (BEP20)" has the amount in champagne and the network named; "Refund · 125.00 USD · Historical agreement" has only the amount in champagne.
- **Inventory "Buyer pays" and seller discount requests:** pass. On `/admin/accounts`, "Buyer pays" is body colour with the amount in champagne. On the discount request, the amounts are champagne and "15% off" is body colour.
- **Payment evidence and transfer history:** pass. On `/admin/finance/payments`, the amounts are champagne and labels and states are neutral. The "12500 USD"-style values are a fixture artefact (see notes).
- **Shop delivery, wallet refund and checkout `<dd>`:** pass.
  - "Regional upgrade · Quantity 1 · USD 64.00": only the amount is champagne.
  - "Accepted total": muted label, champagne amount.
  - Checkout: USD 20.00, and "USD 65.61 cash · USD 2.00 credit" is champagne.
- **"View receipt" and "Up to 40%":** pass. "View receipt" is body colour. On `/admin/discounts`, "Up to 40/80/100%" are all body colour.
- **Seller offer price not jade:** **source only.** No fixture state renders `.seller-offer`. `resale/marketplace.css:645` sets `.seller-offer > .package-price { color: var(--text) }`, and `offers.tsx` wraps the amount as money.
- **Admin directory roles, media badges, shop queue states and booster bookings:** pass.
  - Team and customer directories: the class sweep found no raw role keys.
  - Media badges: "Ready", "Processing", "Failed".
  - Shop queue: "Delivery processing", "Completed", "Expired", with the amounts in champagne.
  - Booster calendar: "Response needed", "Confirmed".

## Part 2 · closing whole-product pass

**Route sweep:** all **3,012** route × width × motion visits of the inventory ran, 753 per width:
- storefront 300, customer 672, moments 36, admin 1,668, booster 312, and 12 sign-in pages each for admin and booster;
- 2,448 Tab samples and 136 representative screenshots.

**0 flags**: no overflow, broken images, missing h1, page errors, unexpected statuses, staff canvases or scene requests, settled-price changes, or money-style misses on the checked price surfaces. Every tabbed element was visible with a ring. **The largest final layout shift on any visit is 0.0075** (`coverage-summary.json`).

**Class sweep** (4 widths, every disclosure open; storefront 390/1440, moments 1440):

| Group | Amount misses | Champagne non-money | Raw keys | Line-start "·" | Orphan "·" |
|---|---|---|---|---|---|
| admin (139 pages) | 42 | 12 | 1–2 | 1–2 | 0 |
| booster (26) | 20 | 6 | 2 | 0 | 0 |
| customer (56) | 30 | 0 | 5 | 0 | 0 |
| storefront (25) | 10 | 0 | 0 | 0 | 8 |
| moments (3) | 2 | 0 | 0 | 0 | 0 |

Each row was checked by hand:
- **AC1 (customer and booster):** "Recent balance activity" rows. Two FAILs below come from this table.
- **AC1 (admin) and AC2:** the admin per-person wallet rows and the quote line items.
- **Sentences, not standalone amounts:**
  - "Paid USD 48.00 from their wallet …", "Made up of USD 48.00 cash.";
  - the consent line and the "Pay USD 20.00" button;
  - notifications;
  - booster "USD 24.00 agreed net for this assignment share";
  - the struck original price on `/orders`.
- **Probe artefacts:**
  - the integer "12500 USD" values on admin finance render champagne (see notes);
  - the booster "USD 24.00" is split into mono digit spans, and is champagne.
- **Lower-case words** that are wording, not keys:
  - "agreed", and "proposed · review it in Earnings" (B's X3 wording);
  - the coupon "to";
  - the fixture title "Mythic account · draft";
  - "Customer withdrawals · processing" (see notes).
- **Line-start:** see notes. The fulfillment hit is a probe artefact; the 1024 service name is authored.
- **Storefront orphan "·":** a trailing "·" at line end, which the brief excludes.

**Y1 (lighter re-check):** with `y1b.mjs`, the sampler armed before Review order, I made **75 opens**: 768 twice, and 390, 1024 and 1440 once each.
- Coverage: the package, custom-boost, shop and account reviews, in default, device-reduced and Preferences-reduced motion.
- Result: every total was captured from its first visible frame (at least 72 frames per open), with **0 moves**. The totals were USD 20.00, 50.00, 16.00, 1.10 and 100.00 + 5.00 = 105.00 (`y1b-YW1cEm`, `y1b-wtnBfJ`).

**Y2 (lighter re-check):** `/admin/shop/suppliers` for owner and administrator, at four widths: **0 on all 40** (`supcls.txt`).

### FAILs

**AC1 · P3 · Wallet activity row amounts in body white.**
- **Repro:** at 390, 768, 1024 or 1440, open Recent balance activity on any of:
  - `/account/wallet`: 11 rows, e.g. "−USD 32.40 cash", "+USD 30.00 withdrawal hold";
  - `/booster/wallet`: 15 rows;
  - admin `/admin/finance/wallets/c0ffee00-…`: 15 rows, e.g. "+USD 4.37 cash".

  Each amount is `rgb(238, 243, 236)`: tabular, but not champagne. On the same pages, the balances, top-ups, withdrawals and the receipt dialog are champagne (`rows-D7CkjX/rows.jsonl`, `insp22-q4Iooz/pp-wallet-*.jpeg`, `insp-D9IIAe/booster-wallet-1440.jpeg`).
- **Cause:** `wallet/activity.tsx:273–286` renders `{signedUSD(delta)} cash` with no money style. One component, `WalletActivity`, serves `wallet/page.tsx`, `wallet/booster.tsx` and `wallet/person.tsx`.
- **Fix:** wrap only `signedUSD(...)` in the money style, leaving "cash", "spending credit" and "withdrawal hold" neutral. Values don't change.
- **Status:** I recorded these rows as N-3 in round 18, as an owner/design call. Build 25's D1 sweep now styles every other standalone wallet amount, so these rows are the remaining inconsistency. The coordinator logged it as AC1.

**AC2 · P3 · Quote line item amounts in body white.**
- **Repro:** at four widths, open the Quote section of a customer order record, for example `/orders/869e825c…`, `2beb26da…` or `cdebd876…` (14 orders), or admin `/admin/orders/<id>?section=quote` or `?section=history`.
  - `<li>` rows "Rank climb: USD 62.50", "Account price: USD 100.00" and "Buyer fee (5%): USD 5.00" are `rgb(238, 243, 236)` and not tabular.
  - The same card's total "USD 62.50", the comparison cell and "Revision 1 · Issued · USD 62.50" are champagne (`insp22-q4Iooz/quote-line-*.jpeg`).
- **Cause:** `orders/parts.tsx:121–122` renders `{pillText(line.label)}: {price.currency} {minorDisplay(line.amount_minor)}`. §7 item 1 styled the total, not the lines.
- **Fix:** wrap `{currency} {amount}` in `<span className="money">`. Values don't change.

I reported both to the coordinator when they reproduced.

## Three.js, motion and money

The GPU window ran 19:13:45–19:22:02 Tehran. The coordinator confirmed every other session had paused, with no review, Playwright or headless Chrome process. Only background IDE processes were running (GoLand jcef, Postman).

It was a headless GPU run with the checks passing:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible, rAF 121 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired;
- the same at the start and the end, with 2 endpoint canvases at the desktop viewports (`gpu/live-start.json`, `gpu/live-end.json`).

All 14 steps exited 0 (`gpu/status.txt`):
- **Shaders, lifecycle and money:** all pass.
  - Shaders: 5 programs linked, both endpoints ready.
  - Lifecycle: admin has no canvas or scene code on 4 pages, booster none on 2.
  - Money: "No motion near money: PASS" on 5304, with the completed moment playing, and on 5301.
- **Coin turn:** 12 turns over 5 selections each at 1440 and 1024. Each turn takes 335–351 ms over 22–23 frames, with gaps of at most 19 ms. There are 0 flat frames, 0 draws at rest, and two distinct money strings per selection (estimate text, unchanged by the turn). The first-load poster frames (3 at 1440, 2 at 1024) are identical to builds 23–24 (`gpu/turn-*.json`).
- **X6 account review:** USD 105.00 holds one position over 34 frames, with no animation, in all three modes (`motion-modal-money-olL5YQ`).
- **Moments on 5304:**
  - eligible payment fills once in about 450 ms;
  - completed boost plays in about 730 ms;
  - with device reduced motion the payment settles in about 150 ms;
  - "Paid USD 48.00 from your wallet" is constant in every frame, and second visits show the settled state (`motion-payment-5XYICp`, `motion-completed-UmepdD`, `motion-payment-64pjii`).
- **Ineligible controls on 5304:** the Weekly Pass, account and Diamonds delivery orders mount no canvas and run no animation. Only the shared slot-loader chunks are requested. The completed order is the positive control (`gpu/inelig.txt`).

## Notes (not FAILs)

- **N-1 · "12500 USD" on admin finance.** Transfer-history snapshot amounts on `/admin/finance` and `/admin/finance/payments` read "12500 USD", "8999 USD" and so on.
  - Cause: the mock generator (`env/mock-api/gen.mjs:318`) writes minor-unit integers into every `amount` string. The real `TransferSnapshot.Amount` (`payments/transfer_history.go`) is the transfer's decimal amount.
  - This is a fixture artefact. They render champagne and tabular, which is correct for an amount.
- **N-2 · "Customer withdrawals · processing"** on `/admin`. This is deliberate wording from `operations/overview.tsx:37` (round 9), not a raw key. Five identical cards come from the fixture.
- **N-3 · authored "·" at a line start.** At 1024 only, the Service `<dd>` on `/admin/orders/3cd72184…?section=overview` wraps as "Epic to Legend · 25-star climb" / "· account play". The dot comes from the catalog-authored name "25-star climb · account play". B lists catalog-authored titles in R22-B.md §3, and the coordinator has recorded it. A display-only fix could bind the authored " · " to the preceding word (`epic-3rDU7B/epic.jsonl`).
- **N-4 · fulfillment line-start probe hit.** "5eed22e9-… · Standard" on the `cdebd876` Work section isn't at a line start (`fulfil-dot-1440.jpeg`). The UUID's monospace `<code>` box sits more than 3 px off the dot's line box, so the probe misread it.
- **N-5 · admin order payment phrases** ("USD 48.00 waiting for approval", "Set to USD 10.00, waiting for refund", "Paid USD 36.00") stay body text. They are short status sentences, as in round 18 N-3. Whether they take the money style is a design call; with AC1 and AC2 fixed they would be the last body-text amounts.
- **N-6 · admin focus after sign-in** (round 18 N-2) stays as recorded. It wasn't re-tested.
- **Not covered:** physical devices, real touch and trackpad input, human assistive-technology use and live transactions. Layout evidence is headless Chromium 153 throughout; I made no WebKit run this round. The seller offer price was checked from source only.

**OBJECT.** Two FAILs block agreement, both P3 and in the D1 money-style class:
- **AC1:** wallet activity row amounts on the customer, booster and admin per-person wallets (`wallet/activity.tsx:273–286`).
- **AC2:** quote line item amounts on customer and admin order records (`orders/parts.tsx:121–122`).

AB1, AB2, AB3, the shared receipt, the §7 spot-checks, the 3,012-visit sweep, Y1, Y2 and the GPU, motion and money checks all pass on build 25.
