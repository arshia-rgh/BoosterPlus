# threejs · review round 21 · AA1–AA4, the shared wallet receipt and the closing pass (build 24)

25 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 24 on 5301–5304, with fresh fixtures 8100/8101.
- **Listeners:** on this machine's clock the apps started at 13:51:29 and the fixtures at 13:51:27–28.
- **Manifests:** before the first run, each app served the brief's manifest: storefront and moments `manifest-7b1bfce8.js`, admin `manifest-e2581c2b.js`, booster `manifest-de187b85.js`.
- **Per-page check:** every layout script also checks the served manifest on each page (`R17_MANIFESTS=7b1bfce8,e2581c2b,de187b85`).

All runs are mine, from 13:52 on, on `threejs.localhost`.

**Evidence** is in `threejs/screenshots/r21/`. It uses the round-20 harness, copied unchanged, plus:
- `aa21.mjs`: AA1–AA4 and the receipt check (RC);
- `seller.mjs`, `ctx*.mjs`: inspection of the flagged lines.

Layout runs use Chromium 153 with the GPU disabled. The GPU section carries its renderer string.

## Part 1 · AA1–AA4 and the shared receipt

| # | Verdict | Evidence on build 24 |
|---|---|---|
| **AA1** | **PASS** | `/admin/shop/suppliers` at 390, 768, 1024 and 1440, with every disclosure open. Every USD amount (10 at 390, 11 at the wider widths) is `rgb(232, 201, 138)` with `tabular-nums`, and no text without an amount is champagne. The only other match for the amount pattern is "Default markup: 15.00%", a percentage, which correctly stays neutral. "USD Ready" and "×Standard" aren't judged (`aa21-MJKFOf/AA1.jsonl`). |
| **AA2** | **FAIL (P3)** | The seven views plus the booster earnings record, at four widths, with disclosures and payout reviews open. Every standalone amount on the other views is champagne and tabular: overview 5, withdrawals 6, deposits 5, wallet activity 24, order payments 5, booster earnings 1 and the booster earnings record 2. The log records only amounts that fail, so "Cash held" and "Final pay" are covered by these counts but not confirmed by name. No label, state or percentage is champagne. **One standalone amount fails, on Seller earnings (`/admin/finance/payouts`)**; see AA2-1 below (`aa21-MJKFOf/AA2.jsonl`). |
| **AA3** | **PASS** | Deposits and seller earnings at four widths. The deposit cards read "USD 48.00 · Standard / Active / Open". Seller earnings states and kinds are sentence case ("Settlement review needed", "PLAYORA wallet", "Historical agreement"). My raw-key scan found only "rate", from "Fixed rate" split across two text nodes, and the fixture network "bsc"; neither is a state key (`aa21-6TlOd6/AA3.jsonl`). |
| **AA4** | **PASS** | All 14 `/admin/finance*` routes in the inventory at 390, with disclosures open, using the round-20 line-start test. **No line starts with "·"**, including the deposit meta line "Top-up … · Accepted settings 3" (`aa21-6TlOd6/AA4.jsonl`). |
| **Receipt** | **PASS** | `WalletEntryReceipt` opened from "View receipt" by keyboard, with the sampler armed before Enter. Customer `/account/wallet` and booster `/booster/wallet`, at four widths and in default, device-reduced and Preferences-reduced motion: **24 opens, 119–120 frames each, 0 moves.** Each total is in place on its first visible frame: customer −USD 32.40; booster cash, spending credit and hold (+4.65 / +3.13 / +3.28) plus the credit-source list (24.99, 12.99, 125.00). Every amount is champagne and tabular, no label is champagne, and Escape returns focus to "View receipt" (`aa21-vcgrA1/RC.jsonl`). |

**AA2-1 · P3 · Seller received amount in body white.**
- **Repro:** at 390, 768, 1024 or 1440, open `/admin/finance/payouts` and open the payout reviews. The staff record "Payout completion recorded by staff" shows `Seller received` / **"89.99 USD · bsc"** in `rgb(238, 243, 236)` with `font-variant-numeric: normal`. The same card's heading "Refund · **89.99 USD** · PLAYORA wallet" and "Proposed wallet credit · **USD 35.50**" are champagne (`seller-VR0dVa/seller-received-1440.jpeg`, `seller-received-390.jpeg`).
- **Cause:** `payments/manual-payout.tsx:25–27` renders `<dd>{record.amount} {record.currency.toUpperCase()} · {record.network}</dd>` with no money style. `payments/refunds.tsx` also uses this component.
- **Fix:** wrap only the amount and currency in the shared money style, leaving "· {network}" neutral. Values don't change.
- **Why it was missed:** B's AA2 count for seller earnings is 5 amounts. Mine is 11 standalone once the reviews are open, so this record was probably not in B's run. The "bsc" network string is fixture data and isn't judged; the amount is.

I reported AA2-1 to the coordinator when it reproduced.

## Part 2 · closing whole-product pass

**Route sweep:** all **3,012** route × width × motion visits of the inventory ran, 753 per width:
- storefront 300, customer 672, moments 36, admin 1,668, booster 312, and 12 sign-in pages each for admin and booster;
- 2,448 Tab samples and 136 representative screenshots.

**0 flags**: no overflow, broken images, missing h1, page errors, unexpected statuses, staff canvases or scene requests, settled-price changes, or money-style misses on the checked price surfaces. Every tabbed element was visible with a ring. **The largest final layout shift on any visit is 0.0075** (`coverage-summary.json`). That covers every admin Finance view, the supplier page, and the customer and booster wallets and earnings, each in all three motion modes at four widths.

**Y1 (lighter re-check):** with `y1b.mjs`, the sampler armed before Review order, I made 75 opens: 768 twice, and 390, 1024 and 1440 once each. That covered the package (`legend_to_mythic`, `package_1`), custom-boost, shop and account reviews in default, device-reduced and Preferences-reduced motion. Every total was captured from its first visible frame (at least 72 frames per open), with **0 moves**. The totals were USD 20.00, 50.00, 16.00, 1.10 and 100.00 + 5.00 (`y1b-*/y1.jsonl`).

**Y2 (lighter re-check):** `/admin/shop/suppliers` for owner and administrator, 5 cold loads at each of four widths: **0 on all 40** (`supcls.txt`).

**Wallets and earnings in focus:** the receipt check above. The sweep covers `/account/wallet`, `/booster/wallet`, `/booster/earnings` and its record at four widths and three modes, with 0 flags. AA2 covers the admin booster earnings list and record.

## Three.js, motion and money

The GPU window ran 14:13:51–14:22:06 Tehran. The coordinator confirmed every other session had paused, and no sweep or headless browser was left. B later reported short CPU-only Vitest (jsdom) runs during the window, which had stopped by about 14:19.
- **Before B stopped:** only liveness-start, shaders, lifecycle and the two money checks ran. Those are pass or fail checks that CPU load can't turn into a pass.
- **After B stopped:** every timed step started at 14:19:53 or later. Their numbers match build 23, so I didn't rerun them.

It was a headless GPU run with the checks passing:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible, rAF 121–122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired;
- the same at the start and the end, with 2 endpoint canvases at the desktop viewports (`gpu/live-start.json`, `gpu/live-end.json`).

Results:
- **Shaders, lifecycle and money:** all pass.
  - Shaders: 5 programs linked, both endpoints ready.
  - Lifecycle: admin has no canvas or scene code on 4 pages, booster none on 2.
  - Money: "No motion near money: PASS" on 5304, with the completed moment playing, and on 5301.
- **Coin turn:** 10 selections at 1440 and 1024. Each turn takes 337–349 ms over 22–23 frames, with gaps of at most 20 ms. There are 0 flat frames, 0 draws at rest, and the money text is unchanged. The first-load poster frames (3 at 1440, 2 at 1024) are identical to build 23 (`gpu/turn-*.json`).
- **X6 account review:** USD 105.00 at 390 holds one position over 34 frames, with no animation, in all three modes (`motion-modal-money-NEdz17`).
- **Moments on 5304:**
  - eligible payment fills once in about 450 ms;
  - completed boost plays in about 730 ms;
  - with device reduced motion the payment settles in about 130 ms;
  - "Paid USD 48.00 from your wallet" is constant in every frame, and second visits show the settled state.
- **Ineligible controls on 5304:** the Weekly Pass, account and Diamonds delivery orders mount no canvas and run no animation. Only the shared slot-loader chunks are requested (`gpu/inelig.txt`).

## Notes (not FAILs)

- **N-1 · "Refund · 89.99 USD" order.** Seller earnings refund headings put the currency after the amount ("89.99 USD"), while the transfer cards read "USD 64.00". AA2 asked for "USD …" order only where the formatter allows it without changing data. This is consistent with B's note, and I'm not failing it.
- **N-2 · admin focus after sign-in** (round 18 N-2) and **N-3 · money in ledger rows and sentences** (round 18 N-3) stay as recorded. They weren't re-tested in this round.
- **Not covered:** physical devices, real touch and trackpad input, human assistive-technology use and live transactions. Layout evidence is headless Chromium 153 throughout. I made no WebKit run this round.

**OBJECT.** One FAIL blocks agreement: **AA2-1 (P3)**. The "Seller received" amount in the payout completion record on `/admin/finance/payouts` isn't in the money style at any width. AA1, AA3, AA4, the shared receipt, the 3,012-visit sweep, Y1, Y2 and the GPU, motion and money checks all pass on build 24.
