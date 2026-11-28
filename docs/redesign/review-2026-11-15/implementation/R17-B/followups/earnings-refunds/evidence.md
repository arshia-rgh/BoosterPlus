# X3 · Earnings and customer refunds

On the frozen build, both portals rendered the USD 24.00, 32.00, 10.00 and 36.00 earnings list figures in body text colour and normal numerals. Maya’s USD 12.00 and USD 8.00 refund rows had the same problem. Expanding the details also exposed missing money styling in earnings history, new-offer headings and paid-out figures. The desktop probe checked 70 elements across 13 routes and recorded 63 style issues. Agreed-pay values covered by W2 already had the money styling. [Phone baseline](baseline20/observations.jsonl) · [Desktop baseline with disclosures open](baseline20-expanded/observations.jsonl)

The updated components apply the established money class to the amount in each standalone fact, including the customer decision summary. Net amount selection, case totals, currency, original precision and all adjacent wording use their existing data and formatters. The existing final-pay headline already has the wallet figure style. Running sentences and action labels retain their text styling.

Five test files passed 54 cases. Coverage includes active-case decision totals, exact refund figures, original high-precision historical transfer text, earnings list amounts, authoritative whole-order totals, history and final pay. The isolated fixture has no active decided case with a refund. The browser probe includes a labelled read-only check of that state using the actual completed case and refund. [Focused tests](focused-1.log)

```sh
D=docs/redesign/review-2026-11-15/implementation/R17-B/followups/earnings-refunds
node "$D/check.mjs" fresh-baseline 5401 baseline 390
cd frontend
./node_modules/.bin/vitest run app/earnings/{history,final-pay}.test.tsx app/payments/{checkout,cases,refunds}.test.tsx
./node_modules/.bin/eslint app/earnings/{history,final-pay,page}.tsx app/earnings/{history,final-pay}.test.tsx app/payments/{cases,refund-rows}.tsx app/payments/{checkout,cases}.test.tsx
```

## Combined private candidate on 5451–5453

All four widths passed. Per width, the probe checked 73 visible elements across 15 route and state observations. All 292 elements kept the expected amount treatment and neutral adjacent text. The normal fixture supplied the four USD earnings amounts, released pay, terms, history and customer USD 12.00 and USD 8.00 refunds. Its order-filtered admin response omitted the optional aggregate totals. The authoritative totals branch is covered by the component test. [390 px](scratch5451-final-390/observations.jsonl) · [768 px](scratch5451-final-768-repeat/observations.jsonl) · [1024 px](scratch5451-final-1024/observations.jsonl) · [1440 px](scratch5451-final-1440/observations.jsonl)

The closed seed’s transfer has a different case ID from its case summary. For the two decided-case displays the probe temporarily associated that transfer with the case and set both summary and detail responses to decided. The USD amount came from the actual transfer. The original case IDs and state are recorded in the observations. The first controlled attempts omitted the association, then omitted the detail URL’s pagination query. Their timeouts remain recorded. A later 768 px attempt stopped after the dialog without a terminal result. The independent 768 px repeat covered all three roles and exited 0. [Missing association](scratch5451-390/errors.log) · [Detail matcher timeout](scratch5451-390-checked/errors.log) · [Incomplete 768 px attempt](scratch5451-final-768/observations.jsonl) · [Complete repeat](768-repeat.log)

```sh
D=docs/redesign/review-2026-11-15/implementation/R17-B/followups/earnings-refunds
for w in 390 768 1024 1440
do
  node "$D/check.mjs" "fresh-candidate-$w" 5451 candidate "$w" || exit 1
done
```
