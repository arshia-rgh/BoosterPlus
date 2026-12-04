# ui-ux-pro-max · Review round 22 · AB1–AB3, the class-sweep fixes and the closing pass (build 25)

25 November 2026, Tehran, on build 25: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), as restarted at 17:12, on `uxpro.localhost`. The served manifests match the brief: storefront and moments `951cc688`, admin `7bb04da6`, booster `560127d0` (`review-round-22/candidate.mjs`). I signed in again with the shortcut for Maya, the owner, the administrator and the booster. I started, stopped and restarted no server, edited no source and submitted nothing. No GPU window was needed.

**Method:** as in rounds 19–21. Playwright Chromium 153 and WebKit 26.6. Viewports: 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024 and 390 × 844 with phone emulation, plus 390 plain where needed. Motion: normal, device reduced motion and the app setting. Every check that reads money or state opens every `<details>` and every `aria-expanded="false"` toggle first.

**The 5304 moments:** headless GPU (checks passed). Renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**; visible, rAF 121 frames in 2,015 ms, `document.timeline` +2,017 ms, IntersectionObserver at 15 ms, no lost context.

**Evidence:** `review-round-22/`, with scripts in `focus/`, logs in `runs-log/` and screenshots in `evidence/`.

## Part 1 · AB1–AB3 and the sweep spot-checks

| # | Verdict | What I saw |
|---|---|---|
| AB1 · Finance Refunds | **PASS** | `/admin/finance/cases` at four widths (`focus/ab22.mjs`, `runs-log/ab22.log`, `runs-log/act22.log`). No raw lower-case key, no line-start "·" and no dangling "·" anywhere.<br>The lines now read "The work isn't right · Order 3cd72184", "Reply needed · 23 Nov, 15:12", "Mobile Legends · Standard", "Reviewed · Active", "Ready · Standard" and "Standard · Active". "Mobile Legends" and "Standard" are fixture strings. |
| AB2 · "Seller received" | **PASS** | `/admin/finance/payouts` with every payout review open, at four widths:<br>• **"Seller received":** reads "89.99 USD · BNB Smart Chain (BEP20)" and "12.99 USD · BNB Smart Chain (BEP20)". Only "89.99 USD" / "12.99 USD" is champagne `rgb(232, 201, 138)` and tabular; the network is named, in body colour with proportional numerals.<br>• **The page as a whole:** 22 amounts per width, all champagne and tabular.<br>• **The refund views:** the five linked order Payment sections show no "Seller received" record in this fixture, so I couldn't see one there. |
| AB3 · customer and booster wallets | **PASS for the two lists and the receipt** | **States:** the `/account/wallet` withdrawal and top-up rows read "Credited to wallet", "Requested" and "Sent" at four widths, and their amounts are champagne and tabular. The booster withdrawal rows read "Standard", "Active" and "Open" (fixture strings).<br>**Receipt money style** (`focus/receipt.mjs`): 4 customer and 24 booster receipt amounts per width are champagne and tabular, and no label is champagne.<br>**Receipt stillness** (`x6r.json`): one money layout across 69 frames in normal, device-reduced and app-reduced motion, for customer and booster. Focus is in the dialog, and Escape returns it to "View receipt".<br>**The same wallet's "Recent balance activity" list still fails AC1 below.** That list is outside AB3's two named lists. |
| Sweep · quote and revision summaries | **PASS for what B changed; the line items fail as AC2** | **Passes:** the quote price heading and the revision summaries put only the amount in the money style.<br>**Fails:** the price line items under the same card stay white (AC2). |
| Sweep · resale, inventory, seller requests | **PASS** | **Seller offer price** (`focus/offer22c.mjs`): reads "12.99 USD · BNB Smart Chain (BEP20)". The line is body `rgb(238, 243, 236)`, not jade, and only its money span is champagne.<br>**Inventory "Buyer pays" and the seller request amounts** (Y8): 11 per width (16 at 1440), all champagne, and "% off" stays body colour.<br>**The admin offer's status line** is still raw (AC3). |
| Sweep · payment evidence, transfer history | **PASS** | Networks are named everywhere I looked ("BNB Smart Chain (BEP20)"), and states are worded. My sweep found no `bsc`, `usdtbsc` or lower-case state on any Finance or order Payment view. |
| Sweep · shop delivery, wallet refund, checkout `<dd>` | **PASS** | Every `<dd>` amount my sweep reached is champagne and tabular. |
| Sweep · "View receipt", "Up to 40%" | **PASS** | **Wallet record links:** "View withdrawal" and "View receipt" are body colour, not champagne (`runs-log/spot22.log`).<br>**Discount percentages:** "Up to 40%", "Up to 80%" and "50%" are body colour on `/admin/discounts` and on the requests tab, at 390 and 1440. |
| Sweep · directory roles, media badges, shop queue, bookings | **PASS** | My sweep found no raw role, media, queue or booking key on 182 crawled admin routes and 31 booster routes, at 1440 and 390 (`focus/sweep22.jsonl`). The lower-case words it did match are running copy ("Ask the owner to add your email…"). |

### My own class sweep (`focus/sweep22.mjs`)

**What it covered:** 182 admin routes (crawled, at most two records per family), 118 customer routes and 31 booster routes, at 1440 and 390, with every disclosure open.

**What it measured:**
- amounts not in the money style;
- champagne on text without digits;
- jade on non-action figures;
- raw keys;
- line-start and dangling "·".

**Result:**
- No champagne on non-money, no jade figure, no line-start "·" and no dangling "·". The champagne "− USD" prefix sits inside a money span, and the jade digits are the stepper's node numbers.
- Most amount flags are amounts inside running sentences, which follow the running-sentence rule (N-1).
- Three groups remain. All are the label-and-amount pattern that B's definition doesn't catch: B only checks "a '·' segment that is only an amount" (`R21-B-notes.md` §48).

### AC1 · Wallet activity amounts are white in the customer, booster and per-person lists (P3, D1, customer-facing)

- **Repro:** open "Recent balance activity" at any width on:
  - `/account/wallet` (Maya);
  - `/booster/wallet` (booster);
  - `/admin/finance/wallets/:id` (owner, for example `c0ffee00-…0001`).
- **Seen:** each row's movement reads like "−USD 32.40 cash", "+USD 30.00 withdrawal hold" or "+USD 3.95 spending credit". The amounts are body `rgb(238, 243, 236)` with tabular numerals: 11 per width for the customer and 15 for the booster.
- **Contrast:** on `/admin/finance/wallet-activity` the same deltas are `.money` champagne (`runs-log/act22.log`, `evidence/activity-row-maya-1440.png`, `evidence/activity-admin-1440.png`). The receipt that opens from each row is already champagne.
- **Source:** `wallet/activity.tsx:274–286`. In `.wallet-row-amounts`, each `<span>` holds `signedUSD(...)` followed by the label.
- **Fix:** wrap only `signedUSD(...)` in the money style; "cash", "spending credit" and "withdrawal hold" stay neutral. Values don't change.

### AC2 · Price line items stay white on order price cards (P3, D1)

- **Repro:** at 390 and 1440:
  - customer `/orders/:id`, for example `869e825c`, `a6626d9d`, `2beb26da`, `fa29eecc`, `54cdc1db` and `cdebd876`;
  - admin `/admin/orders/:id?section=quote`, for example `869e825c` and `cd9df5bd`.
- **Seen:** under the champagne price heading, the line list reads "Rank climb: USD 62.50", "Account price: USD 105.00", "Buyer fee (5%): USD 5.00", "Weekly Diamond Pass · Global: USD 12.99" and "514 Diamonds · Indonesia: USD 1.99". These are bare `<li>` elements in body colour with proportional numerals (`evidence/rankclimb-1440.png`).
- **Source:** `orders/parts.tsx:120–124`. Round 22 sends the label through `pillText`, but the amount isn't money-styled.
- **Fix:** put `{price.currency} {minorDisplay(line.amount_minor)}` in a `.money` span and leave the label neutral, as item 1 of `R22-B.md` §7 already does for revision summaries.

### AC3 · Raw offer state on the admin seller agreement (P3, raw key, staff only)

- **Repro:** owner, `/admin/submissions/6008cc5b-…0002?section=agreement` (also `7d68d2d8-…0003`), at 390 and 1440. Open "Previous offers".
- **Seen:** each offer card's status line reads "Offer: published", "Offer: draft", "Offer: reserved" or "Offer: sold" (`evidence/offer-state-admin-390.png`, `runs-log/offer22c.log`). The values are fixture states, but the line prints the key raw.
- **Source:** `resale/offers.tsx:493`, `` admin ? `Offer: ${offer.state}` : currentOfferStatus ``.
- **Fix:** pass the state through `pillText` or the offer label map, as the customer side already does.

None of the three changes a value, state, access rule or privacy rule. AC1 is customer-facing.

## Part 2 · Closing whole-product pass

**Every check on build 25:**

| Area | Result |
|---|---|
| Y1 (lighter) | **96 of 96 still:** package, custom, account listing and shop reviews at 390 and 768, in three motion modes. The dialog top is fixed from its first frame, the total moves 0 px, focus starts in the dialog and returns on close (`focus/y1m.jsonl`, `focus/y1m-listing.jsonl`). |
| Y2 | **Cold-load CLS 0 in 100 of 100 loads:** supplier settings (owner and administrator), deposits and seller earnings, at five widths. |
| Y3–Y9 | **Still pass:**<br>• Y3: 16 of 16.<br>• Y4: 4 of 4 on wallet activity at 390 and 1440. A keyboard retry after a 503 lands on "View receipt: Paid for order…"; after a repeated failure, focus stays on "Refresh activity".<br>• Y5: 17 routes clean.<br>• Y6: at most one jade fill on all 39 screen checks, with destructive actions danger-secondary.<br>• Y7: sentence-case labels, the same as before.<br>• Y8: every seller-request amount champagne.<br>• Y9: one "Seller requests" return, 16 of 16. |
| Customer | **472 views, clean:** every page 200, CLS ≤ 0.01, no overflow, broken image or console error. The only text flags are the known ones:<br>• the blocked conversation POST (N-2);<br>• "Deletion requests are currently unavailable" (owner retention rule);<br>• the fixture's delivery-unavailable states. |
| Booster | **124 views, clean.** |
| States, interactions, sign-in | **States:** 72 views, 24 pending and 24 recoveries.<br>**Interactions:** 112 views and 32 interactions.<br>**Sign-in:** 8 of 8. All clean. |
| Admin | **Inventory:** 1,148 rows, 0 failures.<br>**Suppliers (X2), seller discount (X8), article (X7) and roles:** 0 failures.<br>**Wanted accounts:** 4 failures, the 4 that can't run on the fixture's single wanted game.<br>**Phone lock:** "268 admin routes at 390 × 844 · Admin phone lock: PASS". |
| Record returns (X13) | **My direct and filtered checks pass at 390 and 1440:**<br>• every family has one contextual return ("Booster earnings", "News", "Shop products", "Discounts", "Seller requests", "Submissions", "Messages");<br>• from a filtered list it keeps the filter.<br>The runner's 24 flags are its known `locator.focus` timeouts on old list-link patterns. The affected cells shift between runs (21 last round). |
| Public | **589 observations, 0 failures, 0 axe violations.** X9 passes. |
| WebKit 26.6 | **8 of 8.** |
| Accessibility | **axe:** 25 cells, 0 violations.<br>**Skip link:** the next Tab lands in the content on 8 of 8. |
| Layout shift | **Order records:** 379 of 385 cold loads, worst 0.<br>The other 6 timed out in the runner waiting for the order region: `a211eed5` Overview at 1024 (×2) and 1440, and `cdebd876` Fulfillment at 1024 (×2) and 1440. I repeated them 20 times (`focus/o25.mjs`, `runs-log/o25.log`). Every load finished in about 1.8 s with CLS 0, the h1 and the order region in place, and no API error (`runs-log/cde.log`).<br>The "Checking…" text on `cdebd876` is standing helper copy ("Checking supplier status only reads delivery evidence…"), not a stuck state. It didn't reproduce, so as in round 21 it's a harness or load blip.<br>**Review and seller records:** 79 cold loads, worst 0. |
| Moments on 5304 (headless GPU, checks passed) | **Payment and completion at four widths:** each plays once and doesn't replay on the second visit. "Paid USD 48.00 from your wallet" holds one position in every frame (y 1086.1 / 1115.7 / 1064.6 / 1035.2), the same as rounds 20 and 21.<br>The runner's six wallet-receipt rows time out on the closed disclosures, as before; my receipt checks above cover them. |

**The money rule:** every amount I read comes from the record or the fixture, and none moves after it first shows. The style gaps are AC1 and AC2.

## Notes (not failures)

- **N-1 · Amounts inside running sentences** stay body colour under the running-sentence rule:
  - "Paid USD 15.00 from their wallet", "Made up of USD 15.00 cash." on the order Payment sections;
  - the booster's "USD 24.00 agreed net for this assignment share";
  - notification lines such as "Withdrawal request USD 30.00 waiting".

  If B fixes AC1 and AC2, the booster pay-agreement line is the next candidate, because it is the card's headline figure.
- **N-2 · Order messages under the sweep** still show "We couldn't reach PLAYORA … Your text is still here", because my runner blocks the conversation-opening POST. That's unchanged since build 22; the round-20 copy point stands.
- **N-3 · Admin overview figures** read "Customer withdrawals · processing" and "… · awaiting" in lower case. This is authored copy (`operations/overview.tsx:37`), not a raw key, but "Processing" would match the rest of the build's sentence-case states.
- **N-4 · Runner gaps, not product faults:**
  - X13 list-link patterns;
  - the moments runner doesn't open the wallet disclosures;
  - six order loads timed out.

  All were checked by hand above.
- **Fixture artefacts and owner items** (not judged):
  - "USD Ready" and "USD Standard";
  - the "Global" and "Mobile Legends" payout cells;
  - the "mobile-legends" slug;
  - the seller request's 35.50 → 64.00;
  - the single wanted game;
  - the `/__review/signin` shortcut on Back;
  - the device and screen-reader pass.

## Verdict

AB1, AB2 and AB3 pass on build 25 at four widths, and the receipt's money is still from its first frame in every motion mode. The sweep fixes I spot-checked hold, and the closing pass finds no regression on any surface, width, input or motion setting. The moments behave on the GPU.

Three P3 leftovers of the same classes remain, all outside B's segment-only definition:
- **AC1:** wallet activity deltas in the customer, booster and per-person lists;
- **AC2:** price line items on order cards;
- **AC3:** the admin offer's raw status line.

They change no value, state, access or privacy, so as with AA1 and AB1–AB3 they don't block agreement. They should be fixed with the same small changes.

**AGREE**
