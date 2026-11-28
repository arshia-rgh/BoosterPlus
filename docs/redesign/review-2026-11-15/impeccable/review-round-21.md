# Impeccable · Round 21 · Build 24

**AGREE, with one P3 note.** AA1, AA2, AA3 and AA4 pass at four widths, and so does the shared wallet receipt, on the customer, booster and admin wallets. The closing pass found no regression at any severity. It found one P3 that predates this round: the Finance Refunds tab shows raw lower-case states. I reported it at once, and the coordinator logged it as **AB1**. It doesn't block agreement.

**Candidate:**
- `impeccable.localhost`, ports 5301–5304, serving build 24 since 13:51. I confirmed the manifests myself: storefront and moments `manifest-7b1bfce8`, admin `manifest-e2581c2b`, booster `manifest-de187b85`.
- Sign-ins were fresh, against fresh fixtures.

**Browser and conditions:**
- Chromium 153 headless. The frame and motion runs used the Metal GPU, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)", visible, 121 frames in 2 s, timeline +1000 ms. That makes this **headless GPU (checks passed)**.
- Viewports: 390 × 844 (Pixel 5 emulation), 768 × 1024, 1024 × 768 and 1440 × 900 at DPR 2.
- I stopped the sweep for threejs's GPU window (14:12 to 14:27). The stop came during the admin routes, so that step and everything after it ran again from the start at 14:28.
  - The first restart found the interrupted run's folder and stopped at once.
  - Both interrupted folders are kept, labelled `-interrupted-1412`, `-empty` and `-stopped`.

**Evidence:** everything is in `r21-evidence/`, with harness failures kept and labelled. My new checks are `aa.mjs` (AA1–AA4), `detail.mjs` and `receipt-money.mjs`.

## Part 1: re-checks

| Item | Verdict | Evidence |
| --- | --- | --- |
| AA1 · Supplier library amounts | **PASS** | On `/admin/shop/suppliers` at four widths, all **10 of 10** USD amounts are champagne `rgb(232, 201, 138)` with `tabular-nums`. That covers "Supplier unit cost" and "Customer preview". No badge, markup rule, percentage or status is champagne. "USD Ready" and "USD Standard" hold no number, so the check doesn't count them and they stay neutral. [Results](r21-evidence/aa/results.jsonl) · [Phone](r21-evidence/aa/390-admin-shop-suppliers.png) |
| AA2 · Finance amounts | **PASS** | I checked the seven views at four widths: 28 of 28 cells. At every width, every standalone amount is champagne and tabular: overview 10, Withdrawals 6, Deposits 5, Wallet activity 21, Seller earnings 5, Booster earnings 5 and Order payments 10. No label, state or percentage is champagne at any width. Unslop's C2 items pass too: "Cash held on this page" shows USD 0.00 in champagne. "Final pay" is champagne and tabular on both booster-earnings records that have it (USD 10.00; USD 36.00 with "agreed USD 125.00"). [Results](r21-evidence/aa/results.jsonl) · [Final pay](r21-evidence/aa/1440-final-pay.png) |
| AA3 · Sentence-case states | **PASS** | On Deposits and Seller earnings at four widths, no raw lower-case key appears as a segment. |
| AA4 · No line-start "·" at 390 | **PASS** | **11 of 11** `/admin/finance/*` views at 390 (the overview and all ten tabs) have no line starting with "·". The check covers text nodes and pseudo-elements. |
| Shared `WalletEntryReceipt` | **PASS** | I opened the receipt dialog by keyboard on the customer `/account/wallet`, the booster `/booster/wallet` and an admin person wallet (`/admin/finance/wallets/5eed86a3…`). That is four widths in both motion settings, **24 of 24 opens**. Every amount is champagne and tabular: 1 on the customer receipt, 8 on the booster and admin receipts. The labels "Cash", "Spending credit" and "Withdrawal hold", and the category text, stay neutral. Across 95 or 96 sampled frames per open, the amounts appear in the first visible frame (23–40 ms) and **never move**. Escape returns focus to the "View receipt" link. Separately, `receipt.mjs` returns focus in 24 of 24 dismissals. [Results](r21-evidence/receipt/results.jsonl) · [Booster at 390](r21-evidence/receipt/booster-390.png) |

## Findings (reported to the coordinator when they reproduced)

1. **P3 · AB1, raw lower-case states on the Finance Refunds tab.** This predates round 21 and is not a regression.
   - **Where:** `/admin/finance/cases`, at four widths.
   - **What you see:**
     - "dispute · Order 3cd72184";
     - "open · 23 Nov, 11:51";
     - under Outgoing exceptions, "Mobile Legends · standard ·", "Reviewed · active ·" and "Standard · active ·".
   - **Cause:** `payments/case-queue.tsx:112` renders `record.issue.replaceAll("_", " ")` and `record.state` without a label map. When the fixture's `checked_at` is empty, the time renders nothing, so every outgoing line ends in a "·" with nothing after it.
   - **Scope:** the same class as AA3, whose acceptance named only Deposits and Seller earnings.
   - **Fix:**
     - map the kind, issue and state through the existing label maps in sentence case;
     - join the line with the shared separator so an empty time leaves no separator.
   - [Capture](r21-evidence/aa/1440-cases.png) · [Data](r21-evidence/aa/results.jsonl) (the `lowerKeys` field)

## Part 2: closing whole-product coverage

**Public discovery and purchase.**
- **Route sweep:** 76 of 76 cells, across home, Games, the MLBB hub, boosting, configurator, package, shop and item, account market and listing, news, How it works, sign-in, rank edges, the empty shop, slow filters and the filter error.
- **Reduced motion:** 16 of 16.
- **Shop entry** passes at four widths.
- **Signed-in reviews:** 8 of 8 reached the actual Review dialog and matched their responses:
  - custom boost, USD 10.00;
  - package, USD 50.00;
  - account, 100.00 + 5.00 = USD 105.00;
  - shop, USD 2.20.

  Every run stopped before submission.
- **Y1, lighter re-check:** boost, package, shop and listing at four widths and three motion modes. **48 of 48** opens have the total in the first visible frame, and it never moves. [Frames](r21-evidence/logs/y1-frames.log)

**Customer.**
- **Sweep:** 184 of 188 cells. The 4 misses are the runner's stale "6 conversations" marker (Maya has 10), as in rounds 19 and 20.
- **Route focus:** Orders, Messages, Wallet, Selling and Overview each focus their h1 at 1440, 768 and 390. [Route focus](r21-evidence/logs/route-focus.log)
- **States:** 8 of 8.
- **Record returns:** 24 record cells, pending, error and loaded, each with one return and no overflow. This matches round 20.
- **Wallet chip:** blank until the read lands at about 500 ms. It then shows USD 65.61, which doesn't change and matches the balance.
- **Moments on 5304, headless GPU:** the paid and completed moments play at four widths and don't replay on reload. There are 20 moment cells with no errors (payment, completed, retired request, shop and account). [Motion](r21-evidence/motion-OB3q4x/events.jsonl)

**Booster.**
- **Sweep:** 124 of 128 cells. The 4 misses are the runner's `waitForURL` timeout on the work-to-finance navigation step, one per width; in round 20 the same runner had 12 misses.
- **Checked separately,** because build 24 changed the shared earnings and wallet code:
  - Orders, Calendar, Earnings, Wallet and Home each navigate and focus their h1 at three widths: "Your earnings" and "Your earnings wallet".
  - The chip shows USD 89.99 from about 500 ms and doesn't change.
  - The wallet receipt passes, as in Part 1.

**Admin.**
- **Routes:** 409 route and interaction events passed. As in round 20, one step failed: the runner pressed Enter on an order section tab and read the URL before navigation had finished. This time it was at 390, where it read "request" for "quote".
- **Section tabs, with a URL wait:** all seven tabs land on their own section with `aria-current="page"` in **16 of 16 runs** at four widths. [Section tabs](r21-evidence/logs/section-nav.log)
- **Settled modules:** 111 views (27, 27, 29 and 28), all clean.
- **Phone editor locks:** pass.
- **Z1 regression:** all 24 orders × Request, Quote and Work, at 768, 1024 and 1440: **216 of 216** have at most one jade control. Nothing was written.
- **Z2:** 8 of 8 badges muted.
- **Z3:** 24 of 24 orders at 390. `1b7f17f9` ends its wrapped line with the dot, the accepted pattern.
- **Y2, lighter re-check:** supplier cold-load CLS is **0** on 40 of 40 loads (owner and admin at four widths).

**Cross-portal and accessibility.**
- **Portal samples:** 40, each with a visible "Skip to content" on the first Tab and no page errors.
- **axe:** 16 scans, **0 violations**.
- **Sign-in:** 12 of 12 local flows.
- **Authenticator setup:** 4 of 4; Cancel returns focus to "Set up authenticator".

**Coins.** The full-tier goal coin turned once in 342 ms at 1024 and 343 ms at 1440, over 22 frames each, with the same liveness checks.

## Notes (not findings)

1. **Seller earnings cards carry a sentence such as "Accepted wallet amount: USD 48.00 · Reviewed payable: USD 12.99."** This is running text with labels, so it stays body colour under AA2's rule, and the card's standalone amounts are champagne.
2. **Credit-grant receipt.** As in rounds 19 and 20, the fixture's grant detail returns categories the client rejects. This is a fixture artefact and wasn't judged.
3. **Account listing load-failure copy.** It still says "That didn't go through. Try again." for a read failure (round 18, note 3).
4. **Not covered:** natural trackpad scrolling, physical devices and human assistive-technology use, as in earlier rounds.

**AGREE**
