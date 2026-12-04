# Round 19 fixes · Implementer B · notes (Z1, Z2)

24 November 2026. A source fix for the next build (`round-19-fixes.md`). **`frontend/build` was not touched; build 22 stays served.** Each fix was proved on a private admin build compiled in a scratch copy of `frontend`, served on 5432 against the shared fixture 8100: `manifest-0d7603a5` (Z1), then `manifest-c2d621c2` (Z1 and Z2).

There is no backend, API, schema or budget change, and nothing is committed.

## Z1 · "Open the shared chat" was a second jade primary on the Work section

- **Cause** (`fulfillment/coordination.tsx`): the existing chat's link had no class of its own, so it took the jade fill from the action row. The "open a new chat" button used the default `Action` (jade). Either one sits beside the section's own primary ("Save progress", "Start work").
- **Fix:** both are secondary (`button compact secondary`, and `variant="secondary"`). They are navigation, not the section's decision.
- **Test** (`fulfillment/coordination.test.tsx`): both forms render as secondary. It fails without the fix.
- **Probe:** `R19-B/scripts/y6-jade.mjs` now opens every order on `/admin/orders`, and each of its Request, Quote and Work sections that exists. The round-18 version is kept as `y6-jade.round18.mjs`.

| Build | Views (768, 1024, 1440) | More than one jade |
|---|---:|---|
| Build 22 (5402) | 240 | 6: Work on `3e0d3d09` ("Save progress" + "Open the shared chat") and `ff94b1be` ("Start work" + "Open the shared chat") at each width |
| Private (5432) | 240 | **none.** Those two show only "Save progress" and "Start work". |

Evidence: `R19-B/checks/z1/y6-build22.jsonl` and `y6-private.jsonl`.

The second order, `ff94b1be`, wasn't in the original finding; the extended probe found it, and design-taste confirmed it. Both come from the same "Shared chat and proof" card, so the one fix covers every order with a shared chat.

Design-taste's check list (`design-taste-frontend/r19/yfix.jsonl`) has 72 Y6 rows over 18 order/section pairs. All 18 pairs are among the probe's 240 views, and each has at most one jade primary on the private build. On build 22, their failing rows are `3e0d3d09` Work at 768, 1024 and 1440, the same as mine.

## Z2 · Supplier status badges were champagne

- **Cause** (`suppliers/suppliers.css`): `.supplier-badge` shared a rule with `.supplier-price-rule`, which set `color: var(--money)`. Neither shows an amount:
  - the badge is a status ("Production catalog · Private", "Automatic updates on", "Sandbox delivery");
  - the price rule is "Fixed price" or a markup percentage.
- **Fix:** both use `--text-muted`. Champagne stays on actual amounts only (D1).
  - The badge class is also used on the storefront's sandbox product intro and sandbox delivery note, and the same fix covers them.
  - The shop's real prices are unaffected; they use their own money styles.
- **Check** (`R19-B/scripts/z2-badge.mjs`, `/admin/shop/suppliers` at 768 and 1440):

| Build | Badges and rules checked | Champagne |
|---|---:|---:|
| Build 22 (5402) | 16 per width | 16 |
| Private (5432, `c2d621c2`) | 16 per width | **0**, all rgb(169, 189, 177) |

Evidence: `R19-B/checks/z1/z2-build22.jsonl` and `z2-private.jsonl`.

## Z3 · A refund heading wrapped to a line starting with "·"

- **Cause** (`payments/refunds.tsx`): both refund headings ("Refund · 12.00 USD · PLAYORA wallet" and the compact "Refund · USD n") were written with plain spaces around "·", so at 390 the line could break before the dot.
- **Fix:** both use the shared `separator` from `ui/separators.ts` (a no-break space before "·"), so each dot stays with the word before it. The amount keeps its `.money` span.
- **Test:** `payments/refunds.test.tsx` asserts the heading has no plain space before "·". The two existing heading lookups now include the no-break space, because accessible names keep it.
- **Check** (`R20-B/scripts/z3-dots.mjs`): it opens every order on `/admin/orders` at `?section=payment` at 390 × 844 and runs y5's line-start test over `<main>`. On build 22 (5402), 24 orders were checked and 2 have a refund record. `1b7f17f9…0014` fails (its heading wraps onto two lines, the second starting "·"), and `60860a64…0016` passes on one line. Evidence: `R20-B/checks/z3-build22.jsonl`. The build-23 result is in `R20-B.md`.

## N-1 (optional) · Seller request breadcrumb label

- **Before:** on a seller request, the parent breadcrumb read "Discounts" but led to `/admin/discounts?tab=requests`.
- **Change** (`admin/shell.tsx`, `recordBreadcrumbs`): when the parent crumb's destination has `tab=requests`, its label is "Seller requests". Only the label changes; the destination is the same, so the seller-request probe (which checks destinations) is unaffected.
- **Test:** `admin/shell.test.tsx`, on both direct and filtered visits.

## AA1 · Supplier library amounts were not in the money style

- **Cause** (`suppliers/library.tsx`): each library offer row writes "Supplier unit cost" and "Customer preview" as plain text inside `.supplier-offers dd`. That rule sets only weight, so the amounts were body white with proportional numerals. This predates Z2.
- **Fix:** when the `dd` holds a USD amount, that amount goes in the shared `.money` span (champagne, `tabular-nums`). The fallbacks "Unavailable" and "Needs review" stay plain text, the markup rule stays muted (Z2), and the values are unchanged.
- **Test:** `suppliers/library.test.tsx`, "gives supplier amounts the money style and keeps fallbacks and rules neutral (AA1)". It checks USD 10 and USD 11.50 in `.money`, both fallbacks without it, and no `.money` inside a markup rule.
- **Check** (`R20-B/scripts/z2-amounts.mjs`, which extends `z2-badge.mjs`): on `/admin/shop/suppliers` at 390, 768, 1024 and 1440, every visible USD amount in `<main>` must be champagne with tabular numerals. No badge, markup rule, percentage or neutral fallback may be champagne. An amount is the innermost element whose text contains "USD" and a digit.

| Build | Amounts per width | Amounts in money style | Neutral elements per width | Neutral but champagne |
|---|---:|---:|---:|---:|
| Build 23 (5402, `d7d8f851`) | 10 | **0**: rgb(238, 243, 236), proportional | 22 | 0 |
| Private admin (5432, `0785614b`) | 10 | **10**: rgb(232, 201, 138), `tabular-nums` | 22 | **0** |

The private build is build 23's source plus AA1, built in a scratch copy, so `frontend/build` is unchanged. Evidence: `R20-B/checks/aa1/z2-amounts-build23.jsonl` and `z2-amounts-private.jsonl`.

## AA2 · Standalone amounts on six admin Finance views were body white

**Cause.** Six components wrote each amount as plain text, so it took the body colour and proportional numerals. This predates round 20; booster earnings (X3) was already right.

| View | Component | Amount |
|---|---|---|
| Overview and Order payments | `wallet/finance.tsx`, `TopupExceptions` | the `<strong>` "USD 48.00 · Payment review" |
| Withdrawals | `wallet/finance.tsx` | row `<strong>` amounts and the "Cash held on this page" `<dd>` |
| Deposits | `wallet/staff-history.tsx` | the `<h3>` "USD 48.00 · standard" |
| Wallet activity | `wallet/activity.tsx`, `WalletEntryReceipt` | the Cash, Spending credit and Withdrawal hold `<dd>`s, the balance-after `<dd>`s and the source-grant `<strong>`s |
| Seller earnings | `resale/payout-queue.tsx` | the card `<h3>`; one off-wallet USD transfer read "64.00 USD" |

**Fix.** Only the amount takes the shared `.money` style (champagne, `tabular-nums`), and every value is unchanged.
- Where a state follows the amount ("USD 48.00 · Payment review"), the amount is wrapped in its own span and the state stays neutral. The "·" now uses the shared `separator`, so no line starts with it.
- An off-wallet transfer in USD now reads "USD 64.00" through `walletAmount`, the formatter the wallet transfers already use. It shows exact cents only and never rounds: "64.123456" stays as it is. Other currencies keep "1.5 USDTTRC20".
- `WalletEntryReceipt` is shared with the customer's wallet receipt dialog, so the customer's receipt amounts are champagne too. D1 covers that.

**Tests.**
- `wallet/finance-money.test.tsx` (new): the deposit heading, the top-up exception and the withdrawal held-cash summary. In each, the amount is `.money` and the state or count beside it is not.
- `wallet/activity.test.tsx`: the deltas and the balance after are `.money`; the "Cash" label is not.
- `resale/payout-queue.test.tsx`: USD 64.00, USD 64.123456 (unrounded) and 1.5 USDTTRC20, each as a `.money` heading.
- Related suites: 87 files / 551 tests pass. Typecheck and ESLint (0 warnings on the new test) pass.

**Check** (`R20-B/scripts/finance-amounts.mjs`, which extends `z2-amounts.mjs`): the seven Finance views (the six plus booster earnings) at 390, 768, 1024 and 1440. A standalone amount follows impeccable's rule: an element whose own text is only an amount. Each must be champagne and tabular, and no visible champagne element may hold text that isn't an amount.

| View | Amounts per width | Build 23 (5402) | Private (5432, `1ff07ebe`) |
|---|---:|---|---|
| Overview | 5 | fail, 0 champagne | pass |
| Withdrawals | 6 | fail | pass |
| Deposits | 5 | fail | pass |
| Wallet activity | 21 | fail | pass |
| Seller earnings | 5 | fail | pass |
| Booster earnings | 4 | pass | pass |
| Order payments | 5 | fail | pass |

- Private build: **28 of 28 view × width cells pass, with no label, state or percentage in champagne.**
- Build 23: 24 of 28 fail; only booster earnings passes, at all four widths.
- The per-view counts match impeccable's `finance-tabs.log`.
- Seller earnings headings (`checks/aa2/payout-headings.txt`): build 23 shows "64.00 USD"; the private build shows "USD 64.00", with the other four unchanged.
- AA1's `z2-amounts.mjs` still passes on this private build.

The private admin `1ff07ebe` is build 23's source plus AA1 and AA2. Evidence: `R20-B/checks/aa2/`.

## AA3 · Raw lower-case states on Deposits and Seller earnings

- **Cause:** an unmapped deposit state fell back to the raw value (`wallet/staff-history.tsx`), and the payout card always showed the raw state (`resale/payout-queue.tsx`). So headings read "USD 48.00 · standard / active / open", and cards read "requested", "sent" and "failed".
- **Fix:** both use the shared `pillText` (`ui/list-rows.tsx`), which turns a state into sentence case ("recipient_pending" becomes "Recipient pending"). Deposits still use their own label map first. Saved values are unchanged.
- **Tests:**
  - `wallet/finance-money.test.tsx`: an unmapped "standard" reads "Standard".
  - `resale/payout-queue.test.tsx`: "recipient_pending" reads "Recipient pending".

## AA4 · "· Accepted settings" started a line at 390

- **Cause:** the deposit footnote "Top-up … · Accepted settings 3" and the line above it, "Fixed rate · Customer pays…", had plain spaces around "·".
- **Fix:** both use the shared `separator`.
- **Test:** `wallet/finance-money.test.tsx` checks the exact text, with a no-break space before "·".

## Further AA2 and AA1 checks

- **Booster earnings list line** (`earnings/page.tsx`): "Final pay · USD 10.00" now puts only the amount in `.money`, using the same `usd()` value as before. Test: `earnings/history.test.tsx`.
- **Withdrawals "Cash held on this page"** was already `.money` under AA2. The private build reads rgb(232, 201, 138).
- **AA1 non-numeric values:** the money span applies only to numeric values (`usdFigure` in `suppliers/library.tsx`). The fixture's "USD Ready" and "USD Standard" stay plain body text, and "×Standard" stays a neutral label. Test: `suppliers/library.test.tsx`.

## AA1–AA4 on private admin `e2581c2b` (5432)

This build is build 23's source plus AA1–AA4, built in a scratch copy; `frontend/build` is unchanged.

| Check | Build 23 (5402) | Private `e2581c2b` |
|---|---|---|
| AA3/AA4, `finance-dots.mjs`: every `/admin/finance/*` view at 390 (overview plus the 10 tabs) | 2 of 11 fail. Deposits has a line starting "· Accepted settings" and states "standard", "active", "open"; payouts has "requested", "sent", "failed". | **11 of 11 pass.** States read "Standard", "Active", "Open" and "Requested", "Settlement review needed", "Sent", "Failed". |
| AA2, `finance-amounts.mjs`: seven Finance views × 4 widths | 24 of 28 fail | **28 of 28 pass** |
| AA1, `z2-amounts.mjs`: suppliers × 4 widths | fail at all 4 | **pass at all 4** |
| Final pay, Cash held and non-numeric values (`aa-extra.jsonl`, 1440) | "Final pay · USD 10.00" and "USD 0.00" are body white | both amounts champagne; "USD Ready" and "USD Standard" stay body white with no money span |

**Checks on the changed source:**
- ESLint with `--max-warnings 0` on every changed file; typecheck; Prettier.
- Related suites (earnings, wallet, resale, suppliers, payments, admin, account): 87 files / 554 tests.

Evidence: `R20-B/checks/aa3-aa4/`.

## Checks

- ESLint, Prettier, Stylelint and `tsc --noEmit` pass on the changed files.
- The new test passes.
- The full suite and §4 run with the next build.

## Servers

- **Mine:** previews 5401–5403 on build 23, and private admin 5432 (`e2581c2b`, build 23 plus AA1–AA4).
- **Not touched:** 5301–5305 and 8100/8101.
