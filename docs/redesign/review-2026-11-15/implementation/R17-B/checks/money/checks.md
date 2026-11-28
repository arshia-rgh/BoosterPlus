# W2 · Standalone pay and refund amounts

## Build 19 reproduction

The admin booster-pay fact displayed USD 24.00. The fixture’s agreement had 2400 minor units. The Payment & cases headings displayed 12.00 USD for `1b7f17f9` and 8.00 USD for `60860a64`. The corresponding transfer responses contained `12.00` and `8.00`. All three amounts were body white (`#EEF3EC`) with normal numerals. Their text and bounds held steady for 16 animation frames while their disclosures opened.

The matrix covered 390, 768, 1024 and 1440 px. At 390 it also exercised device reduced motion and the application’s saved Reduce motion preference. The probe checked the shared earnings fact on the booster’s own record and the shared transfer heading inside the admin payout queue. The isolated Chromium contexts used the local owner or booster fixture identity. [30 observations](build19-verified.log) · [Frame samples and screenshots](build19-verified/)

The **Set final pay** panel also showed a standalone “Agreed pay” label and amount. The four live fixture assignment details did not qualify for that panel. A separate browser-local test supplied `order_state: "cancelled"` in the otherwise original `5eed1405` GET response. The exact USD 24.00 remained unchanged. Its amount rendered white at 768, 1024 and 1440 px. The fixture server received no change. [Controlled-state observations](build19-final-controlled.log)

The first harness attempt incorrectly expected the nested accepted-agreement fixture’s state literal to be `accepted`. The fixture supplied `standard`. It also looked for “Seller proceeds” in a payout queue row whose fixture kind was `standard`, rendered “Refund” by the existing UI. The corrected probe uses each response’s actual value and transfer kind. All baseline attempts retain their exit 1 results. [First attempt](build19.log)

## Source checks

All four new assertions failed against the original source. The corrected code styles the numeric value and currency with the existing money class on the earnings fact, the desktop final-pay summary and both branches of the transfer heading. The tests cover an earlier accepted pay when a lower offer is pending, the desktop agreed-pay summary, exact historical token precision and the prefix-currency compact wallet heading. [Original test failures](vitest-before.log) · [34 passing tests](vitest-after.log) · [Format](format.log) · [ESLint](eslint.log)

## Scratch preview

All 33 samples passed on local ports 5412 and 5413. Across 528 sampled frames the tested amounts and their bounds stayed still, with no playing animation on the amount or its ancestors. The money text was champagne with tabular numerals and its neighboring labels kept their original text colour and numeral style. Three samples used the controlled final-pay scenario. [Results](scratch1.log) · [Screenshots and frame records](scratch1/)

## Official build 20

**W2 passed.** All 39 cases passed across 624 frames on the refreshed local fixture. The three reported values matched their fixture responses. They used the money colour and tabular numerals while their adjacent labels kept their original styling. Their bounds stayed fixed when pay or refund terms opened. The three desktop Set final pay checks used the controlled cancelled-order scenario described above. [Per-case results](build20.log) · [Frame samples and screenshots](build20/)

The storefront seller payout view on `/sell/003b7fd3…?section=payout` supplied an additional shared heading. Its source record contained amount `1299`, currency `USD`, network `bsc` and state `published`. The heading retained its existing `1299 USD` text at all four widths and under both phone reduced-motion choices. Its fixture kind renders the existing “Refund” label. The admin payout queue and booster earnings consumers also passed. [Seller heading](build20/390-normal-seller.png) · [Desktop agreed pay summary](build20/768-normal-final-controlled.png)

## Commands

From the repository root, let `e=docs/redesign/review-2026-11-15/implementation/R17-B/checks/money`.

```sh
node "$e/money.mjs" "$e/build19" 5302 5303 > "$e/build19.log" 2>&1
node "$e/money.mjs" "$e/build19-verified" 5302 5303 > "$e/build19-verified.log" 2>&1
node "$e/money.mjs" "$e/build19-final-controlled" 5302 5303 --final-only > "$e/build19-final-controlled.log" 2>&1
node "$e/money.mjs" "$e/scratch1" 5412 5413 > "$e/scratch1.log" 2>&1
node "$e/money.mjs" "$e/build20" 5402 5403 5401 > "$e/build20.log" 2>&1
```

The first two commands ran before adding the separately requested controlled desktop state to the probe. Run a candidate with fresh output and its own admin and booster ports. Omit the booster port for an admin-only preview. The frame samples use viewport emulation and include the loaded manifest path, fixture amount, ink colour, numeral style, document-relative coordinates and running animations.

From `frontend/`:

```sh
./node_modules/.bin/vitest run app/earnings/history.test.tsx app/earnings/final-pay.test.tsx app/payments/refunds.test.tsx --reporter=verbose
./node_modules/.bin/vitest run app/earnings/history.test.tsx app/earnings/final-pay.test.tsx app/earnings/decline.test.ts app/payments/refunds.test.tsx app/payments/refunds-refresh.test.tsx app/resale/security.test.tsx --reporter=verbose
./node_modules/.bin/eslint app/earnings/{history.test.tsx,final-pay.test.tsx,page.tsx,final-pay.tsx} app/payments/{refunds.tsx,refunds.test.tsx}
./node_modules/.bin/prettier --check app/earnings/{history.test.tsx,final-pay.test.tsx,page.tsx,final-pay.tsx} app/payments/{refunds.tsx,refunds.test.tsx}
```
