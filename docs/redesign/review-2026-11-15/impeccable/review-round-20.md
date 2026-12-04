# Impeccable · Round 20 · Build 23

**AGREE, with two P3 notes.** All four re-checks pass: Z1, Z2, Z3 and N-1. The closing pass found no regression at any severity and nothing at P2 or above. It did find one older gap in the money style on admin money views, which I reported at once. The coordinator split it into **AA1** (the supplier library) and **AA2** (six Finance views). Both are P3, and neither blocks agreement.

**Candidate:**
- `impeccable.localhost`, ports 5301–5304, serving build 23 since 11:20. I confirmed the manifests myself: storefront and moments `manifest-0efe02a9`, admin `manifest-d7d8f851`, booster `manifest-8701ac0f`.
- Sign-ins were fresh, against fresh fixtures.

**Browser and conditions:**
- Chromium 153 headless. The frame and motion runs used the Metal GPU, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)", visible, 121 frames in 2 s, timeline +1000 ms. That makes this **headless GPU (checks passed)**.
- Viewports: 390 × 844 (Pixel 5 emulation), 768 × 1024, 1024 × 768 and 1440 × 900 at DPR 2.
- I stopped the sweep for threejs's GPU window. The stop came during the booster runner, so the booster runner started again from the beginning at 12:05, after the window closed at 12:04.

**Evidence:** everything is in `r20-evidence/`, including every attempt, with harness failures kept and labelled. My item checks are in `z-items.mjs`.

## Part 1: re-checks

| Item | Verdict | Evidence |
| --- | --- | --- |
| Z1 · One jade primary on every order section | **PASS** | I checked all 24 orders on `/admin/orders`, Request, Quote and Work each, at 768, 1024 and 1440. **216 of 216 views have at most one jade control.** `3e0d3d09…0100` Work now has only "Save progress", and `ff94b1be…0104` Work has only "Start work". "Open the shared chat" is no longer jade on any order. Nothing was written. [Results](r20-evidence/z1-*/results.jsonl) |
| Z2 · Supplier badges | **PASS** | On `/admin/shop/suppliers` at four widths, owner and admin (8 of 8), every `.supplier-badge` and `.supplier-price-rule` uses the muted colour `rgb(169, 189, 177)`. That covers "Production catalog · Private", "Automatic updates on", "Fixed price" and the rest. No text without an amount is champagne. The diff changes only this rule. Its second clause ("every amount still follows D1") holds as far as Z2 is concerned: the library amounts were never champagne, which is AA1 below. [Results](r20-evidence/z2-*/results.jsonl) |
| Z3 · Refund heading "·" | **PASS** | At 390, I scanned the Payment section of all 24 orders across text nodes, and 18 of them have a refund. **No line starts with "·"**, including `1b7f17f9`. Its one wrapped line ends with the dot, which is the accepted `joinSeparators` behaviour. [Results](r20-evidence/z3-*/results.jsonl) |
| N-1 · Seller request breadcrumb | **PASS** | It reads "Seller requests" and leads to `/admin/discounts?tab=requests`. Y9 still holds: there is one return at four widths, by direct entry, filtered entry, the 503 error state and after a keyboard retry. That is 16 of 16. The Y8 amounts are still champagne in every loaded state. [Results](r20-evidence/y8y9-*/results.jsonl) |

## Findings (reported to the coordinator when they reproduced)

1. **P3 · AA2, standalone money on six admin Finance views is body white.**
   - **Where:** at 1440 and 390, none of these amounts is champagne:
     - the `/admin/finance` overview (5);
     - Withdrawals, with the USD 0.00 summary and the row amounts;
     - Deposits (5 h3 titles);
     - Wallet activity (21 entries);
     - Seller earnings (5);
     - Order payments (5).
   - **For comparison:** Booster earnings (fixed under X3) and the Orders list (20 of 20) are champagne.
   - **Status:** this predates the round. It is the X3 and Y8 class.
   - **Fix:** give the amount elements the existing money style; labels and running text stay neutral.
   - [Scan](r20-evidence/logs/finance-tabs.log) · [Withdrawals capture](r20-evidence/admin-money-1440-admin-finance-withdrawals.png)
2. **P3 · AA1, supplier library amounts are not in the money style.**
   - **Where:** the "Supplier unit cost" and "Customer preview" values (`dd`: USD 125.00, 24.99, 12.99…) are white and use proportional numerals, at four widths.
   - **Status:** Z2's diff didn't touch them. The values "USD Ready" and "USD Standard" are fixture strings and weren't judged.
   - [Capture](r20-evidence/z2-library-1440.png)

## Part 2: closing whole-product coverage

**Public discovery and purchase.**
- **Route sweep:** **76 of 76** cells. That covers home, Games, the MLBB hub, boosting, configurator, package, shop and item, account market and listing, news, How it works, sign-in, rank edges, the empty shop, slow filters and the filter error.
- **Reduced motion:** 16 of 16. The signed-out shop link keeps the item's return path at four widths.
- **Signed-in reviews:** 8 of 8 reached the actual Review dialog and matched their responses:
  - custom boost, USD 10.00;
  - package, USD 50.00;
  - account, 100.00 + 5.00 = USD 105.00;
  - shop, USD 2.20.

  Every run stopped before submission.
- **Y1, lighter re-check:** boost, package, shop and listing at four widths and three motion modes. **48 of 48** opens have the total in the first visible frame, and it never moves. [Frames](r20-evidence/logs/y1-frames.log)

**Customer.**
- **Sweep:** 185 of 189 cells. The 4 misses are the runner's stale "6 conversations" marker; Maya has 10.
- **Route focus, checked by hand:** Orders, Messages, Wallet, Selling and Overview each focus their h1 at 1440, 768 and 390.
- **States:** 9 of 9.
- **Record returns:** 32 of 32.
- **Wallet receipt dismissal:** focus returns to its link in 24 of 24.
- **Wallet chip:** USD 65.61 once loaded, unchanged after, and matching the balance response.
- **Moments on 5304, headless GPU:** the paid `a211eed5` and completed `f188c5f3` moments play at four widths. Neither replays on reload, and 21 of 21 eligibility cells pass.

**Booster.**
- **Sweep:** 117 of 129 cells. The 12 misses are the runner's "reads did not settle" wait and two navigation timeouts, unchanged since round 18.
- **Checked by hand:**
  - the chip shows USD 89.99 at 390 and 1024, steady after loading and matching `available_minor` 8999;
  - Orders, Calendar, Earnings, Wallet and Home each focus their h1 at three widths.

**Admin.**
- **Routes:** 409 route and interaction events passed. One step failed at 768: the runner pressed Enter on the Work section tab and read the URL on `networkidle`, before navigation had finished. That run stopped there, which is why the count is 409 rather than 412.
- **Section tabs, rechecked with a URL wait:** all seven, by Enter, land on their own section with `aria-current="page"`. That is **16 of 16 runs** across four widths. [Section tabs](r20-evidence/logs/section-nav.log)
- **Settled modules:** 111 views, all clean.
- **Phone editor locks:** pass.
- **Y2, lighter re-check:** supplier cold-load CLS is **0** on 40 of 40 loads (owner and admin at four widths).

**Cross-portal and accessibility.**
- **Portal samples:** 40, each with a visible "Skip to content" on the first Tab and no page errors.
- **axe:** 16 scans, **0 violations**.
- **Sign-in:** 12 of 12 local flows.
- **Authenticator setup:** Cancel returns focus to "Set up authenticator" straight away at four widths.

**Coins.** The full-tier goal coin turned once in 341 ms at 1024 and 343 ms at 1440, over 22 frames each, with the same liveness checks. [Motion](r20-evidence/motion-k8SSi4/events.jsonl)

## Notes (not findings)

1. **Credit-grant receipt.** As in round 19, the fixture's grant detail returns categories the client rejects ("Reviewed", "Ready"). The receipt shows its error state with a working retry. This is a fixture artefact; I didn't frame-test it this round.
2. **Account listing load-failure copy.** It still says "That didn't go through. Try again." for a read failure (round 18, note 3).
3. **Not covered:** natural trackpad scrolling, physical devices and human assistive-technology use, as in earlier rounds.

**AGREE**
