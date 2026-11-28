# Round 16 · build 19

**Build 19 is ready for round 16.** At 19:23 Tehran on 23 November the parent verified the freshly restarted fixtures (8100 and 8101) and all four apps. The storefront and moments app serve `manifest-a791e17c.js`, admin serves `manifest-d276378e.js`, and booster serves `manifest-a1ed56ab.js`. Their served manifests and stylesheets matched the build files byte for byte. Use your own reviewer hostname and the fixture sign-in for each role.

## What to verify

Give a verdict on each item in [the round 15 fix list](round-15-fixes.md). It lists the fixture records, expected outcomes and known fixture limitations.

| Item | Rendered check |
| --- | --- |
| V1 · Admin phone editors | At 390, open the disclosures for case decisions, refund proposals, booster pay and seller terms. Read-only summaries must show the current values. Check the same records at 768 and wider for usable controls. Verify conversation triage still works on phones and check for regressions across the admin order sections with the toggles open. |
| V2 · Primary actions | Count the visible primary actions in the account listing editor and the order’s Request & decisions view. Where editing is available, there should be one primary action. In the phone read-only view, confirm the edit actions are hidden. Check labels, keyboard operation and the destructive-action confirmation. |
| V3 · Alerts | At 390, inspect named and unnamed cards. The entire “Last sent” phrase and timestamp wrap together. |
| V4 · Admin order sections | The fix list names six distinct orders: `3cd72184`, `a211eed5`, `1b7f17f9`, `869e825c`, `cdebd876` and `7d8c169a`. Measure every section of those six records at 768, 1024 and 1440. Use at least three cold loads per cell. Report the highest observed value and investigate any above 0.01. |
| V5 · Review records | Measure the customer and admin review records at all four widths. Use at least five cold loads per cell and verify each stays at or below 0.01. Check the loaded, pending and error header states. |
| V6 · Seller submission Overview | As Maya at 768 × 1024, cold-load `/sell/6008cc5b-5b17-4000-8000-000000000002` at least 15 times and `/sell/e6aeee9b-5b17-4000-8000-000000000004` at least ten times. Confirm the “Before commercial acceptance” panel and the record content render with CLS ≤ 0.01. Inspect the same content at adjacent widths. |

For V1, include the refund disclosure on order `3cd72184` at 390. For V4, use at least ten cold loads of that order’s Overview at 1024 to match the build-18 reproduction.

Use the established viewports of 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024 and 390 × 844. Keep keyboard operation, focus, both reduced-motion settings and stable money values in the checks where applicable. Record browser and emulation conditions alongside the evidence. The motion evidence rules are in [the environment guide](../environment.md).

Write your independent report to `<reviewer>/review-round-16.md`. For each failure, record the route, viewport, steps, actual result and evidence path. End with AGREE or OBJECT and identify any blocking finding. Retain failed attempts and give retries their own evidence paths.
