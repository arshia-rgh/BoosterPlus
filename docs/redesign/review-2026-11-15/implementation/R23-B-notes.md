# Round 22 fixes (AC1–AC5 and the widened money sweep) · Implementer B

26 November 2026. These changes are in source and were checked on private builds only. `frontend/build` is still build 25, and nothing is committed.

The private builds are:
- storefront `manifest-6f16cea4` on 5431;
- admin `df2453aa` on 5432;
- booster `1f5fafa8` on 5433.

All three were built from a scratch copy of the current `frontend` and run against fixture 8100. I didn't touch 5301–5305 or 8100/8101. My previews 5401–5403 still serve build 25.

All changes are display-only. No value, label text or behaviour changed: every amount keeps its text, and only the element around it changes.

## 1. The widened sweep

The scripts are `R23-B/scripts/sweep-all.mjs` and `sweep-customer.mjs`. They are copies of round 21's with one new kind, `inline`:

- **What it flags:** any amount (`[+−-]?USD n…` or `n… USD`) anywhere in an element's own text, including inside a label run such as "−USD 32.40 cash" or "Rank climb: USD 36.00". The amount must be champagne with tabular figures.
- **Exempt:**
  - struck "was" figures;
  - running prose, meaning a `<p>` or a checkbox `<label>` whose text ends a sentence (. ! ?);
  - the label of a button (`button`, `.button`, `[role=button]`), counted separately as "control".
- **Not exempt:** card links, such as wallet rows and notification rows.
- **Every disclosure** is opened, as before.
- **New in this round:** the admin sweep also visits `?tab=` views. Round 22 never visited `/admin/discounts?tab=requests`, so it couldn't see AC3. That view was run on its own on both builds (`checks/tabs/`).

**Before** is build 25 on 5401–5403 (`checks/before/`). That is a rerun with the final rules; the first run, `checks/before-1/`, is kept. **After** is the private builds (`checks/after/`). Each run covered all four widths and 1,628 pages: 1,072 admin, 116 booster and 440 storefront. Neither run had errors.

| App | Inline amounts not money | Inline amounts in money | Prose (exempt) | Control (exempt) |
| --- | --- | --- | --- | --- |
| Admin | 294 → **0** | 773 → 971 | 67 → 67 | 4 → 4 |
| Booster | 96 → **0** | 40 → 140 | 4 → 4 | 4 → 4 |
| Storefront | 144 → **0** | 468 → 564 | 56 → 56 | 8 → 8 |
| Admin `?tab=requests` (4 pages) | 28 → **0** | 0 → 28 | 0 | 0 |

**The exempt controls:**
- "Pay USD 20.00" (button) and "Top up USD 207.89" (`a.button`), both on the storefront payment section;
- one admin and one booster button that already holds a `.money` "USD 24.00".

These keep the action colour; a champagne figure on a jade button would fail contrast. If you want them changed, say so.

**The 45 groups of hits on build 25** are in `checks/before/groups.txt`. Every group now reads 0 on the private builds.

**Money values unchanged:** for every app, route and width, the set of money values in `<main>` and every open dialog is identical on build 25 and the private builds. `money-diff.log` covers 1,628 pages and `tabs` covers 4 pages, with 0 pages differing.

## 2. AC1–AC5 acceptance (`R23-B/scripts/ac-accept.mjs`)

The probe runs at 390, 768, 1024 and 1440 and only sends GET requests. In each checked container:
- every text node with an amount sits in a champagne, tabular element;
- no other word is champagne;
- no non-link text is jade.

On the private builds, 68 of 68 pass (`checks/private/ac-accept.jsonl`):

| Item | Where | Pass |
| --- | --- | --- |
| AC1 | `/account/wallet`, `/booster/wallet` and `/admin/finance/wallets/<id>`, with "Recent balance activity" open | 12 / 12 |
| AC2 | 4 customer orders; admin quote on `2beb26da`; booster `208636ff` (agreed net) and `a211eed5` (proposed net); `/booster/earnings` | 32 / 32 |
| AC3 | `/admin/discounts?tab=requests`: 30 amount cells champagne and tabular; "50%" stays text | 4 / 4 |
| AC4 | "Offer: Published / Draft / Reserved / Sold" under "Previous offers" on `6008cc5b` and `e6aeee9b`; "Transfer: Standard" on `2beb26da?section=fulfillment` | 12 / 12 |
| AC5 | `1b7f17f9` and `60860a64` payment sections: done rows show the icon and the word; "Paid USD 36.00" is in money; no jade text | 8 / 8 |

The same probe on build 25 (`checks/build25/ac-accept.jsonl`) passes 4 of 68. The 4 are `/booster/earnings` at each width, which already had `.money`. Every other cell fails, which confirms that the probe catches each item.

**My failed probe runs are kept**: `ac-accept-1` and `ac-accept-2`. Both failures were my own probe mistakes, and no app code changed between the runs:
- "words champagne" on React's separate "USD" text node;
- disclosures that close their siblings, so the wallet activity list was never opened;
- wrong sections: the "Transfer:" line is in the fulfillment section, and the admin order history has no breakdown lines.

**AC2 history:** the admin `?section=history` view has no breakdown `<li>` lines. Its "View original price breakdown" `<dl>` was already money. The sweep covers that section, with 0 hits.

## 3. Fixes by file

| File | Change | Item |
| --- | --- | --- |
| `wallet/activity.tsx` | Only `signedUSD(…)` gets `.money`; "cash", "spending credit" and "withdrawal hold" stay neutral. This is shared by the customer, booster and admin wallet pages. | AC1 |
| `orders/parts.tsx` | Breakdown lines: only `{currency} {amount}` gets `.money`, and the label stays neutral. Covers customer and admin quote lines, including the shop item lines ("514 Diamonds · Indonesia: USD 7.99"). | AC2 |
| `fulfillment/booster-workspace.tsx` | "USD n agreed net / proposed net for this assignment share": the amount gets `.money`. (`earnings/page.tsx` already had it.) | AC2 |
| `discounts/discounts.css` | The Y8 rule now covers the queue too: `:is(.seller-review, .discount-requests) .account-money` is champagne and tabular. Struck figures keep `--price-was`, and "50%" stays `--text`. | AC3 |
| `resale/offers.tsx`, `resale/delivery.tsx` | Admin `Offer:` and `Transfer:` states go through `pillText`. | AC4 |
| `fulfillment/secrets.tsx` | "Status: {state}" goes through `pillText`. This was the only other match from the requested `…: ${….state}` grep. | AC4 class |
| `payments/after-cancellation.tsx`, `payments/cases.css` | Done rows show a `check-circle` icon and the word in text colour. The amount goes through `moneyText`, so it's champagne. The `--action` colour is removed. | AC5 |
| `ui/detail-dialog.tsx` | A workspace dialog title runs through `moneyText`, as AB3 did for wallet titles. This fixes "Review USD 64.00 withdrawal" and any later dialog title with an amount. | sweep |
| `wallet/request.tsx` | "Minimum USD 10.00 · Available USD 65.61" (customer and booster): the amounts get `.money`. | sweep |
| `payments/checkout.tsx` | "Paid USD 54.00 from your / their wallet": the amount gets `.money` (see §4). | sweep |
| `shop/preview.tsx` | Admin shop history variant lines ("USD 64.00 indicative total…", "USD 35.50 per item…"): the amount gets `.money`. | sweep |
| `support/notifications.tsx` | Notification labels ("Withdrawal request USD 30.00 waiting") run through `moneyText`. | sweep |
| `catalog/price-estimate.tsx`, `catalog/pricing-preview.tsx` | The same `label: USD n` line pattern as AC2, in the configurator breakdown and the admin pricing preview. Neither is on a swept route, so the sweep couldn't reach them. They were fixed as the same class; `data-money-slot` text is unchanged. | AC2 class |
| `payments/checkout.test.tsx` | Two `getByText` matchers now match the whole paid line, because the amount is its own span. The assertions are unchanged. | test |

## 4. Decisions for you

1. **AC5 icon colour.** The fix document suggests `--success` with the icon. However, `ui/design-rules.test.ts` (register R-004) fails if any file outside the status-dot CSS uses `--success`, because "green is never … a text colour, icon". So I used the other allowed option: a neutral icon (`--text-muted`, the same as the paid card's `check-circle`) plus the word "Done", with the amount in money. If you want green, R-004 needs an owner decision first.
2. **"Paid USD … from their wallet".** The fix document names this as exempt prose. It isn't a sentence, though: it's the paid card's status line, followed by a date. The widened sweep flagged it 84 times, so I styled only the amount, the same as AC5's "Paid USD 36.00". The text is unchanged. If you'd rather keep it exempt, I'll revert `payments/checkout.tsx` and the two test matchers.
3. **Button labels** with an amount ("Pay USD 20.00", "Top up USD 207.89") are left in the action colour, as described in §1.

## 5. Checks on the current source

All of these exited 0:
- typecheck;
- ESLint, Prettier and Stylelint on the changed files;
- Vitest: 415 files and 3,124 tests.

`npm run build` into `frontend/build` has not been run. That waits for your release.

## 6. Leftovers

- **Private servers 5431–5433** are still running, for your checks. I'll stop them before writing build 26.
- **The customer sweep's route list** comes from threejs's r19 `routes.json`. It doesn't discover `?tab=` views. I found none on customer routes, but I haven't proven that.
