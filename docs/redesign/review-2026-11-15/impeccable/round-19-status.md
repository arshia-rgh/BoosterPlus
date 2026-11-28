# Impeccable · Round 19 status (build 22), paused by the usage limit

This is a working note for resuming; it is not the round 19 report.

## Part 1 (complete)

| Item | Result | Evidence in `r19-evidence/` |
|---|---|---|
| Y1 | PASS | `public-frames-*` (96 of 96 opens). The total is in the first visible frame and never moves, at four widths in three motion modes, with 15 opens per review at 768. |
| Y2 | PASS | `y2-*`: CLS 0 on all 40 cold loads (owner and admin at four widths). X2's phone check passes at 390 and 767 (`admin-X2-7YlZZo`), and the desktop editor works (`supplier-desktop/`). |
| Y3 | PASS | `y3-BhY0jG`: 16 of 16. Escape and Close return focus to "Review order". |
| Y4 | PASS | `y4-loyhns`: 12 of 12. A keyboard retry focuses the restored content. |
| Y5 | PASS | `y5-RBAIsb`: 10 routes at 390. No line starts with "·"; line-end dots are the joinSeparators pattern. |
| Y6 | FAIL (P3), reported to the coordinator | `y6-*`, `y6-3e0d-*.png`. Order 3e0d3d09's Work section has two jade buttons, "Save progress" and "Open the shared chat", at 768, 1024 and 1440. Every other screen has at most one. The Reject confirm works by keyboard (`y6c.mjs`). |
| Y7 | PASS | `y7-editor-*.png`, `y7b.mjs`. Y7's 1-of-4 `results.jsonl` is a false match on prose such as "Insert paragraph block". |
| Y8 | PASS | `y8y9-0MYWEm`: amounts are champagne and "50% off" is body text. |
| Y9 | PASS | `y8y9-0MYWEm`: one return at four widths, in the direct, filtered, error and recovered states. |

## New P3 (pre-existing, not a regression)

`suppliers.css:58` colours `.supplier-badge` with `--money`. That makes "Automatic updates on", "Sandbox delivery" and the customer shop's "Sandbox product · simulated delivery" champagne. Measured in `chk-status.mjs`. The rule has been there since d9a067d9 (13 November).

Note: the fixture values on seller request 5eed215b don't add up (the buyer price rises while the listing price falls). This comes from the fixture data and was not judged.

## Part 2 (sweep `run-full.sh`, logs in `logs/order.log`)

- storefront exit 1: the configurator press-then-read harness race at 768 (seen in round 18).
- reduced, shop-entry, purchases, assets: exit 0.
- ws-customer exit 1: four primary-navigation cells waited for "6 conversations" (Maya has 10). Still to do: recheck route focus by hand. The step recorded focus on an "A" at `/orders`, so use `scratchpad/r18-rfocus.mjs`.
- ws-booster exit 1: settle and navigation harness artefacts at 390, 768, 1024 and 1440. Still to do: recheck the chip against the wallet page (`scratchpad/r18-chip2.mjs`) and the booster navigation focus by hand.
- ws-moments: exit 0.
- admin-routes onward: running from 21:40. A guard stops the sequencer at 21:51 for threejs's GPU window (21:55–22:10, confirmed).

## To resume

1. Wait for the coordinator to end the GPU window.
2. Run any sweep steps that didn't run (see `logs/order.log`).
3. Do the manual rechecks above and the frames for the money dialogs: `node public-fixes.mjs frames 390,768,1024,1440 activity,grant,chooser`.
4. Write `review-round-19.md`. Planned verdict: AGREE if nothing else is found, with Y6 as a non-blocking P3 and the supplier-badge P3.

## Update at 21:47: the sweep finished before the GPU window

All steps after ws-moments exited 0: admin-routes, admin-settled at four widths, admin-locks, a11y, signin, authenticator, customer-return and motion. No browser runs are going. What's left: the manual rechecks (customer route focus, booster chip and navigation), the money-dialog frames after the window, and the report.
