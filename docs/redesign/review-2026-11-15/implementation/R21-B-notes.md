# Round 21 · Implementer B · AB1–AB3 and the raw-key/money class sweep

25 November 2026.
- Source only, proven on private builds: storefront `951cc688` (5431), admin `7bb04da6` (5432), booster `560127d0` (5433). Each was built in a scratch copy from the current source, so `frontend/build` is still build 24.
- No backend, API, schema, budget or threshold change. Values are unchanged. Nothing is committed.

## AB1 · Raw keys on /admin/finance/cases

- **Cause** (`payments/case-queue.tsx`): the case kind and state, and the outgoing issue and state, were printed raw ("dispute", "open", "standard"). Plain spaces sat around "·", and an empty or unreadable check time still left its separator, giving "Reviewed · active ·".
- **Fix:**
  - Case kinds use the existing `caseKindLabel`; states use `staffCaseChip`.
  - Outgoing lines are a small `OutgoingLine` component: issue and state go through `pillText` and `joinSeparators`.
  - The check time and its separator appear only when it parses as a date.
- **Tests:** `payments/case-queue.test.tsx` (4 cases): sentence case, an empty issue, both parts empty, and an unreadable time.

## AB2 · Unstyled amounts behind reviews and disclosures

- **Cause** (`payments/manual-payout.tsx`): "Seller received" was `{amount} {currency} · {network}` in one plain `<dd>`.
- **Fix:** only "89.99 USD" sits in `.money`. The network reads as its name through a new `networkLabel` in `payments/routes.ts`, using the registry's `network_label` ("bsc" → "BNB Smart Chain (BEP20)", "wallet" → "PLAYORA wallet", an unknown code upper-cased).
- **Test:** `payments/manual-payout.test.tsx`.

## AB3 · Customer wallet states and titles

- **Cause:**
  - In `wallet/page.tsx`, states missing from the label maps fell back to the raw key ("requested", "sent", "credited").
  - Row titles ("USD 30.00 withdrawal", "USD 10.00 remaining of USD 12.00") were body white.
- **Fix:**
  - The maps gain `requested`, `claimed`, `sent` and `credited`, and any unmapped state falls back to `pillText`. The booster wallet shares `withdrawalStatus`.
  - A new `moneyText` (`ui/money-text.tsx`) wraps each "USD n" in a title in `.money` and leaves the words and the `aria-label` unchanged. It's used by the shared `WalletRecordLink` (customer, booster, admin person wallet, activity), the top-up and withdrawal rows, the grant receipt, and the customer overview's "Pay for … · USD n" row.
  - "Failed · funds returned" now has a no-break space before its "·".
- **Tests:**
  - new `wallet/money-text.test.tsx`;
  - `wallet/grant-receipt.test.tsx`;
  - `account/overview.test.tsx` checks that only the total is `.money`.
- **Optional receipt loading height:** not done. Receipts vary in height with their entries, so a fixed minimum would be a guess, not "the receipt's height".

## The class sweep

### What it checks

`R21-B/scripts/sweep-all.mjs` covers admin and booster; `sweep-customer.mjs` covers the storefront with the same scan.
- **Routes:**
  - Admin: every route on the phone-lock list, 268, found the same way as `check-admin-phone-lock.mjs`, including every order and each record's sections.
  - Booster: every route in `booster-app/routes.ts`, 29, with each order's sections.
  - Customer: every `/account/*`, `/orders` (and each order's section tabs), `/support`, `/sell/*` and `/reviews/*` route in threejs's r19 `routes.json`, 110.
- **Toggles:** on each route and width the sweep scans, then opens every closed toggle one at a time and scans again: `.disclosure-trigger`, `aria-expanded="false"`, and `aria-haspopup="dialog"` buttons (whose dialog is scanned, then closed with Escape). 1,334 toggles were opened on admin and booster, 488 on the customer side.
- **Hit types:**
  - **amount:** an element whose own text has a "·" segment that is only an amount ("USD 48.00", "89.99 USD", "−USD 1.90"), which must be champagne with `tabular-nums`. A struck "was" price is exempt (Y8).
  - **hot:** a champagne element whose text is not an amount, such as a label, state or percentage.
  - **key:** a snake_case token.
  - **orphan:** a block starting or ending with "·", or containing "· ·".
  - **status:** a short all-lower-case block.
  - **lower:** a lower-case "·" segment.
- **Widths:** amounts at 390, 768, 1024 and 1440; keys and separators at 1440 and 390.

### Counts (hit instances; `before` = build 24 on 5401–5403, `after` = private builds)

| App | Page visits | Errors | Amounts not money | Amounts money | Hot | Keys | Orphan "·" | Status |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Admin, before | 1,072 | 4 | 262 | 537 | 80 | 6 | 10 | 65 |
| Admin, **after** | 1,072 | **0** | **0** | 777 | **0** | **0** | **0** | 5 |
| Booster, before | 116 | 0 | 0 | 36 | 0 | 0 | 0 | 18 |
| Booster, **after** | 116 | **0** | **0** | 44 | **0** | **0** | **0** | 6 |
| Storefront, before | 440 | 1 | 161 | 363 | 0 | 0 | 0 | 6 |
| Storefront, **after** | 440 | **0** | **0** | 472 | **0** | **0** | **0** | **0** |

**About the counts:**
- Each before-run's errors are page loads that timed out while twelve sweeps ran in parallel; they aren't app errors. The private build's own timeouts (4) were rerun on their own, and all four were clean (`ab1/sweep-private-reruns.jsonl`). The final private run had none.
- The storefront "before" count includes one struck "Original price" per width, from before the struck exemption was added.

**What remains, all checked by hand:**
- **Status:**
  - "agreed net", "proposed net" and "agreed": the X3 wording after an amount.
  - "to": the coupon validity range.
- **Lower** (24 distinct texts on the storefront, 71 on admin and booster): none is a key. They are:
  - catalog-authored order titles: "· account play", "· starter collection";
  - IDs and versions: `a211eed5`, `retention-2026-11-01`;
  - fixture listing titles: "Mythic account · draft";
  - lower-case copy phrases: "revision 1", "until 27 Nov.", "can't be sent again", "agreement pending", "processing".

**Probe limit:** a title such as "USD 30.00 withdrawal" doesn't count as a standalone amount under impeccable's rule. So the sweep can't show AB3's title fix; the unit tests cover it.

### Fixes made from the sweep

**Money style (D1):** only the amount; labels, states and networks stay neutral.
- `orders/parts.tsx`: the quote price, revision summaries ("Revision 1 · Accepted · USD 54.00"), and the scope and line labels through `pillText`.
- `orders/customer-workspace.tsx`: the quote comparison cells, except "Manual review required".
- `orders/admin-workspace.tsx`: the original price breakdown.
- `resale/offers.tsx`: the offer price and the offer table amount. Its network goes through `networkLabel`, and its state and history through `pillText`.
- `payments/incoming-evidence.tsx`: provider amounts; the network and state are also named.
- `payments/transfer-history.tsx`: snapshot amounts; the network, state and actions are also named.
- `shop/delivery.tsx` and `shop/supplier-delivery.tsx`: the delivery total.
- `shop/wallet-refund.tsx`, `orders/shop-outcome.tsx`, `wallet/request.tsx`, `wallet/balance.tsx` and `payments/checkout.tsx`: amount `<dd>`s.
- `resale/inventory.tsx` and `ownership.css`: "Buyer pays" now neutral, only the amount champagne.

**Champagne on non-money:**
- `wallet/wallet.css`: the record link ("View receipt").
- `discounts/discounts.css`: `.discount-percent` ("Up to 40%") is now `--text`.
- `resale/marketplace.css`: the seller offer price line is body text; it was `--accent`, which is jade. Only its `.money` span is champagne.

**Non-numeric values in money slots** (fixture "Ready", "Global", "Standard USD"): a shared `isAmount` in `ui/money.ts` gates the money style.
- AA1's supplier library uses it.
- So do the seller-request net amounts and the offer, evidence and "Exact crypto you receive" values. That last one uses `dd[data-unpriced]`.

**Raw keys, now through `pillText` and the existing label maps:**
- team roles (table cell and phone card line, plus `user-controls.tsx`);
- media file statuses;
- the shop editor state;
- shop queue resolution and delivery states;
- withdrawal request states;
- earnings agreement states;
- supplier purchase-attempt states;
- support delivery states;
- submission history actor roles;
- booking states and their history;
- booster wallet withdrawal states;
- the seller-request network hint.

**Separators:** every line changed above uses the shared `separator` or `joinSeparators`.

### Checks on the changed source

All exit 0: typecheck (three apps); ESLint and Stylelint with 0 warnings; Prettier; and the full Vitest suite, 415 files / 3,124 tests.

Tests whose expectations changed because the visible text changed:
- `refunds-refresh.test.tsx` ("Review updated");
- `ownership.test.tsx` ("Buyer pays" with only the amount as money);
- `history.test.tsx` (a sentence-case state in the disclosure name);
- `grant-receipt.test.tsx`.

New tests: `case-queue`, `manual-payout`, `network-label` (covering `networkLabel` and `isAmount`), `money-text`, and the AB3 assertion in `overview.test.tsx`.

**Evidence:**
- `R21-B/checks/ab1/`: admin and booster, before and after, with summaries. The earlier stopped or interrupted runs are kept in `build24-1/` and `private-1` to `private-3`.
- `R21-B/checks/ab3/`: customer, before and after, plus the final typecheck, lint, format and Vitest logs.

### Corrections to my own process during this work

- **Vitest during the GPU window:** I ran short Vitest runs during threejs's GPU window after saying "paused". I reported it at the time.
- **Sweep dedupe:** the first versions of the sweep deduped hits by kind and text, so a styled and an unstyled copy of the same amount counted once. Both before and after runs were redone with the dedupe keyed on style and element too. The superseded runs are kept.
