# Design Taste · round 22 · build 25

**OBJECT on AC1, AC2 and AC3 (all P3, D1).**
- **Part 1:** AB1, AB2 and AB3's withdrawal and top-up rows pass, as does the receipt. The class-sweep fixes I spot-checked are in place.
- **Why OBJECT:** my own sweep, with every disclosure open, found three groups of standalone amounts still in body white that the build-25 sweep missed:
  - the wallet "Recent balance activity" deltas;
  - the quote price-breakdown lines;
  - the seller-requests queue table.
- **Logged:** the coordinator has logged all three as AC1–AC3.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost` and fixtures 8100/8101 (`/healthz` 200). Served manifests match the brief:
  - storefront and moments `manifest-951cc688` / `root-DdaTfjsi`;
  - admin `manifest-7bb04da6` / `root-C8M28u3l`;
  - booster `manifest-560127d0` / `root-pPNf1ku7`.
- **Sessions:** fresh sign-ins as Maya, owner and Kairo.
- **Browser:** headless Chromium 153 with `--disable-gpu`.
- **Fixture safety:** every check aborted non-GET requests.
- **Evidence:** drivers in `measurements/r22-*.mjs`; outputs in `r22/`. The AB checks and the sweep are in [r22-ab.mjs](measurements/r22-ab.mjs).
- **Sweep method:**
  - It opens every `<details>` and every in-page `aria-expanded="false"` toggle, twice for nested ones.
  - It then checks standalone amounts (champagne and tabular), champagne or jade on non-money, raw state keys, and "·" at a line start or end.
  - It covers 117 routes at 390 and 1440: the customer, admin and booster lists from my cold-load set, every rail link and the brief's spot routes.

## Part 1 · AB1–AB3

| Item | Verdict | Build-25 observation |
| --- | --- | --- |
| AB1 · Finance Refunds keys and dots | **PASS** | On `/admin/finance/cases` at 390, 768, 1024 and 1440, with everything open: 0 raw keys, 0 line-start "·" and 0 orphan "·". [ab.jsonl](r22/ab.jsonl) · [1440](r22/ab1-cases-1440.png) |
| AB2 · "Seller received" | **PASS** | I checked the payouts, cases and payments views plus all 24 admin order Payment sections, with every "Review payout" opened: **4 rows per width**, at four widths. In each, only the amount is champagne and tabular. The `<dt>` and the rest of the `<dd>` are neutral, and the network is named (no "bsc"). |
| AB3 · Wallet lists | **PASS** for the rows it names | The `/account/wallet` withdrawal and top-up states read "Credited to wallet", "Requested" and "Sent", in sentence case at four widths. The row-title amounts are champagne. The booster wallet's withdrawal states read "Standard", "Active" and "Open" (fixture strings, now in sentence case). The wallet's third list, "Recent balance activity", still has white deltas: **AC1** below. |
| AB3 · Receipt | **PASS** | 72 opens (customer and booster × 3 entries × 4 widths × normal, device-reduced and in-app reduce). Money is champagne and tabular in the first visible frame and every frame after. 0 moved, 0 animations, and Escape returns focus to "View receipt". [aa-receipt.jsonl](r22/aa-receipt.jsonl) |

**Sweep spot-checks (R22-B §7), all in place:**
- **Quotes and revisions:** quote comparisons are money; in revision summaries ("Revision 1 · Accepted · USD 48.00") only the amount is money.
- **Payments:** payment evidence and transfer history name the network.
- **`<dd>` amounts:** the shop delivery, wallet refund and checkout amounts are champagne.
- **Champagne and jade removed:** "View receipt" and "Up to 40%" are neutral, and the seller offer price is not jade.
- **Admin:** directory roles and shop queue states are worded.

## Findings (all reported early and logged by the coordinator)

### AC1 (P3) · Wallet activity deltas are body white

- **Repro:** open "Recent balance activity" on `/account/wallet` (Maya) or `/booster/wallet` (Kairo) at any width. The deltas "−USD 32.40 cash", "+USD 30.00 withdrawal hold" and "+USD 2.67 cash" are `rgb(238, 243, 236)`. They are tabular but not champagne: 11 per width on the customer wallet and 15 on the booster wallet.
- **Contrast:** the admin wallet-activity view and the receipt already show these deltas in champagne.
- **Fix:** in `wallet/activity.tsx:273–286`, wrap only `signedUSD(...)` in `.money`. "cash", "spending credit" and "withdrawal hold" stay neutral.
- **Evidence:** [customer](r22/ac1-maya-activity-1440.png) · [booster](r22/ac1-booster-activity-1440.png). Threejs reported the same finding.

### AC2 (P3) · Quote breakdown lines are body white

- **Repro, customer:** on order records `208636ff`, `fa29eecc` and `2beb26da` (price disclosure open), "Rank climb: USD 36.00", "Account price: USD 270.00" and "Buyer fee (5%): USD 13.50" are white with proportional numerals, under a champagne price.
- **Repro, admin:** the same lines are white in the order Quote and History sections (`3cd72184`, `a211eed5`, `1b7f17f9`, `869e825c` and `cdebd876` "514 Diamonds · Indonesia: USD 7.99").
- **Contrast:** the admin "View original price breakdown" already uses `.money`.
- **Fix:** in `orders/parts.tsx:118–125`, wrap `{price.currency} {minorDisplay(...)}` in `.money`.

### AC3 (P3) · Seller-requests queue amounts are body white

- **Repro:** on `/admin/discounts?tab=requests` at 390 and 1440, the "Buyer price" column ("USD 89.99 → …") and the net cells are white. That is about 10 amounts per width. The single request record (Y8) is champagne.
- **Cause:** `.account-money` (`ui/price.css:183`) only sets `nowrap`, and the queue table has none of the record view's container colour rules.
- **Fix:** give the spans in `discounts/seller-requests.tsx` (`Change`, and about `:410`) the shared `.money` style.
- **Evidence:** [capture](r22/disc-requests-1440.png).

## Part 2 · Closing pass (completed parts)

- **Public:** sweep, flows and states passed at four widths with exit 0. Regressions passed at 1024 and 1440. At 390 and 768 the only stop is `rank-error-edits`, my driver's X14 timing artefact (round 21 note 2; the product moves focus within 9–40 ms).
- **Customer:**
  - W1 and workspace: 0 failures at four widths.
  - W3: the same 4 known Maya mismatches per width, the same cases as round 21.
  - Identity: passes.
- **Staff groups:** the admin and booster groups raised exactly the same exceptions as round 21.
- **Class sweep, other hits:** none are findings.
  - **Running text:** "Paid USD 36.00 from your wallet", "Made up of USD 36.00 cash.", "USD 12.00 credit added to your wallet", "Withdrawal request USD 30.00 waiting" and similar sentences.
  - **Fixture strings:** "Mythic account · draft" is the fixture's submission title; "12500 USD" and similar are the "6400 USD · bsc" class.
  - **Authored wording:** "Customer withdrawals · processing" on `/admin` (round 9).
  - **Success status:** the case checklist's "Done" and "Paid USD 36.00" in success jade, which DESIGN.md allows ("success status … with icon and word").
  - **Muted struck price:** "USD 40.00" on `/orders` is the struck "was" price, deliberately muted.
  - **My checker:** the "·" hits beside flex or inline-flex children (the identity references in `/admin/orders` and `/admin/alerts`, revision summaries, discount request dates). I verified one visually: the revision summary is a flex row, so its money span counts as a separate block, and it renders correctly.
  - **No overflow** on any of the 234 visits.

## Notes

1. **Minimum on the top-up form:** "Minimum USD 10.00" on `/account/wallet?action=topup` is white help text with an amount. It is a hint, not a figure, so I don't fail it. It could take `.money` for consistency with AC1–AC3.
2. **Unchanged from round 21:** the support "All conversations" link and the discount editor's "Cancel" are still second links.

## Not covered this round

The coordinator asked for the file once the AC findings were logged, so I stopped these runs. They will run on the build that fixes AC1–AC3:
- the staff race and returns groups;
- the admin and booster sweeps at four widths;
- the 400 cold loads;
- the Y1 and Y2 lighter re-checks;
- the 109-route line-start "·" pass (my class sweep covered line-start "·" on its 117 routes at 390 and 1440, with 0 hits);
- the motion pass on 5304.

Owner device and screen-reader checks remain open, as before.

**OBJECT**: AC1, AC2 and AC3 (P3, D1). Standalone amounts in the customer and booster wallet activity, the order quote breakdown lines and the seller-requests queue table are not in the money style.
