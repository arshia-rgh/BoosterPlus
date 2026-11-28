# ui-ux-pro-max · Review round 21 · AA1–AA4, the shared receipt and the closing whole-product pass (build 24)

25 November 2026, Tehran, on build 24: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), as restarted at 13:51, on `uxpro.localhost`. The served manifests match the brief: storefront and moments `7b1bfce8`, admin `e2581c2b`, booster `de187b85` (`review-round-21/candidate.mjs`, checked again after the pause). I signed in with the shortcut for Maya, the owner, the administrator and the booster. I started, stopped and restarted no server, edited no source and submitted nothing.

**Interruption:** I paused for the threejs GPU window from 14:10 to 14:27. The customer sweep it interrupted was removed and rerun from scratch.

**Method:** as in rounds 19 and 20: Playwright Chromium 153 and WebKit 26.6; 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024 and 390 × 844 with phone emulation (plus 390 plain and 767 where needed); normal motion, device reduced motion and the app setting.

**The 5304 moments:** headless GPU (checks passed). Renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**; visible, rAF 121 frames in 2,016 ms, `document.timeline` +2,017 ms, IntersectionObserver at 15 ms, no lost context.

**Evidence:** `review-round-21/`, with scripts in `focus/`, logs in `runs-log/` and screenshots in `evidence/`.

## Part 1 · AA1–AA4 and the shared receipt

| # | Verdict | What I saw |
|---|---|---|
| AA1 · supplier amounts | **PASS** | **On `/admin/shop/suppliers` at four widths** (`focus/aa.mjs`, `focus/aa.json`): every numeric USD amount in the library rows ("Supplier unit cost" and "Customer preview") is champagne `rgb(232, 201, 138)` with tabular numerals.<br>**The neutral parts stay neutral:** the markup rule "15.00% default markup" is muted with proportional numerals. The badges, statuses and the fixture strings ("USD Ready", "×Standard") are not champagne. The only champagne text without digits is the "USD" prefix inside a money span. |
| AA2 · seven Finance views | **PASS** | **At four widths, every standalone amount on the overview, withdrawals, deposits, wallet activity, seller earnings, order payments and booster earnings is champagne and tabular:** 10, 6, 5, 21, 11, 10 and 5 figures. That includes the "Cash held on this page" stat (USD 0.00), the withdrawal rows, the deposit headings ("USD 48.00 · Standard", with only the amount in champagne) and the booster earnings record (USD 24.00). No label, state or percentage is champagne.<br>The fresh fixture has no "Final pay" line on the earnings record, so unslop's C2 example couldn't be seen.<br>The seller earnings meta line "Accepted wallet amount: USD 48.00 · Reviewed payable: USD 12.99." stays body colour, as a running sentence (see N-1). |
| AA3 · sentence-case states | **PASS** | **Deposits:** "USD 48.00 · Standard", "USD 24.99 · Active", "USD 48.00 · Open".<br>**Seller earnings:** "Requested", "Sent", "Failed" and "Settlement review needed".<br>No raw lower-case key shows on either view at four widths (`focus/aa3.mjs`, `evidence/aa3-payouts-1440.png`). |
| AA4 · no line-start "·" on Finance at 390 | **PASS** | No visible "·" starts a line on any of the eight views at 390, nor at the wider widths (range-measured glyphs, `focus/aa.json`). |
| Shared `WalletEntryReceipt` | **PASS** | **Money style** (`focus/receipt.mjs`): the customer (`/account/wallet`) and booster (`/booster/wallet`) receipt dialogs, opened from the activity rows, 3 receipts per width at four widths. All 4 customer and 24 booster amounts are champagne and tabular, and no label inside the dialog is champagne.<br>**Stillness** (`x6r.json`): the dialog's money keeps one layout from its first frame in normal, device-reduced and app-reduced motion, for customer and booster. Focus is in the dialog, and Escape returns it to "View receipt". |

## Part 2 · Closing whole-product pass

**Every check on build 24:**

| Area | Result |
|---|---|
| Y1 (lighter) | **96 of 96 still:** package, custom, account and shop reviews at 390 and 768, in three motion modes, with focus in the dialog and returned on close (`focus/y1m.jsonl`). |
| Y2 | **Supplier settings:** cold-load CLS 0 in 50 of 50 loads (owner and administrator, five widths).<br>**The changed Finance views:** deposits and seller earnings also read 0 in 25 of 25 loads each. |
| Y3–Y9, N-1 | **Still pass:**<br>• Y3: 16 of 16.<br>• Y4: 16 of 16, including the changed wallet activity. A keyboard retry after a 503 lands on "View receipt: Paid for order…"; after a repeated failure, focus stays on "Refresh activity".<br>• Y5: 17 routes clean.<br>• Y6: at most one jade fill on all 39 screen checks.<br>• Y7: sentence-case labels.<br>• Y8: all seller-request amounts champagne.<br>• Y9 and N-1: one "Seller requests" return in 16 of 16. |
| Customer | **472 views, clean:** every page 200, CLS ≤ 0.01, no overflow, broken image or console error. The wallet and account balances are champagne. |
| Booster | **124 views, clean.** Standalone wallet and earnings amounts are champagne. |
| States, interactions, sign-in | **States:** 72 views and 24 recoveries.<br>**Interactions:** 112 views and 32 interactions.<br>**Sign-in:** 8 of 8.<br>All clean, and the same as round 20. |
| Admin | **Inventory:** 1,140 view checks, 0 failures.<br>**Suppliers (X2), seller discount (X8), article (X7) and roles:** pass.<br>**Wanted accounts:** 16 of 20; the other 4 can't run because the fixture has one wanted game.<br>**Phone lock:** "268 admin routes at 390 × 844 · Admin phone lock: PASS". |
| Record returns (X13) | **My direct check passes at 390 and 1440:** every family has one contextual return, and from a filtered list it keeps the filter. The runner's flags are its known selector timeouts. |
| Public | **589 observations, 0 failures, 0 exceptions, 0 axe violations.** X9 passes. |
| WebKit 26.6 | **8 of 8.** |
| Accessibility | **axe:** 24 cells, 0 violations.<br>**Skip link:** 8 of 8. |
| Layout shift | **Order records:** 382 of 385 cold loads, worst 0.<br>The 3 others (`869e825c`, Payment at 1440 twice and History at 768) timed out waiting for the network to go idle. Repeated 20 times with request logs (`focus/o869.mjs`, `runs-log/o869.log`), every load finished in about 1.8 s with CLS 0 and the h1 in place, so it didn't reproduce and I count it as a harness or load blip.<br>**Review and seller records:** 79 cold loads, worst 0. |
| Moments on 5304 (headless GPU, checks passed) | **The payment and completion moments at four widths:** each plays once and doesn't replay. "Paid USD 48.00 from your wallet" holds one position in every frame (y 1086.1 / 1115.7 / 1064.6 / 1035.2). The runner's six receipt rows time out on the closed disclosures, as before; my receipt checks above cover them. |

### Already logged, confirmed independently (P3, not blocking)

- **AB1 · Finance Refunds shows raw keys and dangling separators.** At 390 and 1440 on `/admin/finance/cases` I see "dispute · Order 3cd72184", "open · 23 Nov, 11:51", "Mobile Legends · standard ·", "Reviewed · active ·" and "Ready · standard ·" (`runs-log/ab.log`).
- **AB3 · The customer wallet rows show raw states and white titles.** At 390 and 1440 on `/account/wallet`:
  - the row states are "credited", "requested" and "sent";
  - "USD 200.00 top-up", "USD 50.00 top-up" and "USD 30.00 withdrawal" are body white, while the balance figures above are champagne (`evidence/ab3-wallet-390.png`).

  This is the same compound label I noted in round 18 (N-1).
- **AB2** (manual payout record amount) I didn't reproduce independently. It needs a payout review opened, which my probes don't do.

All three are presentation-only: values, states, access and privacy are unchanged.

## Notes (not failures)

- **N-1 · The seller earnings meta line** "Accepted wallet amount: USD 48.00 · Reviewed payable: USD 12.99." keeps its amounts in body colour. That fits the running-sentence rule, but it reads as two label-value pairs. If B touches this card for AB2, the same money span would make the line consistent.
- **N-2 · Order messages under the sweep** still show "We couldn't reach PLAYORA … Your text is still here", because my runner blocks the conversation-opening POST. That's unchanged since build 22. The copy point from round 20 stands.
- **N-3 · Runner gaps, not product faults:**
  - X13 list-link patterns;
  - the state and moments runners don't open the wallet disclosures;
  - one order load timed out.

  All were checked by hand above.
- **Fixture artefacts and owner items** (not judged): "USD Ready" and "×Standard", "6400 USD · bsc", the "mobile-legends" slug, the seller request's 35.50 → 64.00, the single wanted game, the `/__review/signin` shortcut on Back, and the device and screen-reader pass.

## Verdict

AA1–AA4 and the shared wallet receipt pass on build 24 at four widths, with the receipt's money still from its first frame in every motion mode. The closing whole-product pass finds no regression. AB1 and AB3, already logged and confirmed here, and AB2 are P3 label and money-style gaps that change no value, state, access or privacy, so they don't block agreement.

**AGREE**
