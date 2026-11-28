# X10 · Booster assignment readiness

On frozen build 20 at 390 × 844, the record content moved 78 px when Resume work appeared on the on-hold assignment and 54.20 px when Start work appeared on the queued assignment. Before the eligible response, both records displayed “Checking what this order needs.” and neither offered a work action. The original 16 held loads failed the downstream movement limit. See `frozen/rows.jsonl`.

The existing assignment-state wrapper scopes the new CSS to queued and on-hold booster records. The minimum height reserves room for the actual action, heading and reason while the read is pending. Longer reasons can still grow, and the existing eligibility logic determines the message and action.

## Responsive measurements

`node …/measure-wraps.mjs 5453` measured the two resolved records' natural strip heights with the reservation disabled in the local browser. The probe sampled the actual record width every 4 px from 320–768, plus named edge and desktop widths. Queued content measured 128.56 px at 390, 96.77 px at 600 and 60 px at 768. The on-hold reason adds text and measured 152.36, 115.59 and 63.59 px at those widths. The hold strip also measured 176.16 px at 320 and 139.39 px at 512, where the reason and action wrap to separate lines. See `private-2-unreserved.jsonl`.

The stylesheet uses mobile-first 480 and 768 px media queries. Its fluid minimums taper as lines fit, with a separate allowance for the extra line of hold text. At 390 it reserves 154 px for the hold and 130 px for queued. At 600 it reserves 116 and 98 px. At 768 the values are 64 and 60 px. At the 479 px edge the hold strip has about 30 px of headroom to accommodate nearby wraps. The CSS uses minimums and leaves text unclipped.

## Verification

- The original style prototype passed its 70 combined candidate 2 loads, but stylelint rejected its three max-width queries. `private-2/rows.jsonl`, `stylelint.log` and the earlier prototype logs retain their original scope.
- From the repository root, `node …/readiness.mjs 5453 …/css-review-1 --held-only --candidate-css --edges` applied only the replacement stylesheet to the existing candidate in Chromium. All 32 held width/state pairs passed, including 479/480/481, 512, 539, 672, 699, 767/768, 1024 and 1440. In every pair the pending heading was truthful, the start/resume action appeared only after the actual eligible response, and the record content moved 0 px. See `css-review-1/rows.jsonl`.
- From `frontend`, `node_modules/.bin/stylelint app/fulfillment/booster.css` and `node_modules/.bin/prettier --check app/fulfillment/booster.css` passed on the replacement stylesheet. See `stylelint-final.log` and `format-final.log`. The earlier 111 focused product tests are recorded in `focused.log`.

## Compiled candidate 3

From the repository root, `node docs/redesign/review-2026-11-15/implementation/R17-B/followups/readiness/readiness.mjs 5473 docs/redesign/review-2026-11-15/implementation/R17-B/followups/readiness/private-3 --edges` passed all 92 checks on the compiled candidate. The 60 ordinary loads included six per assignment at 390. The 32 held loads covered both assignment states at 320, 360, 390, 414, 479, 480, 481, 512, 539, 600, 672, 699, 767, 768, 1024 and 1440. Maximum downstream movement on resolution was 0 px. Maximum whole-page CLS across all 92 loads was 0.004804. Both eligible actions appeared only after their respective real readiness reads. The runner exited 0 and closed Chromium. Raw records and phone screenshots are in `private-3/`; the exit summary is `private-3.log`.
