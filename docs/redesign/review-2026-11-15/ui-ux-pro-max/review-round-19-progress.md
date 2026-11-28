# ui-ux-pro-max · Round 19 progress note (build 22, not the final report)

24 November 2026, Tehran. This is a record of an interrupted round, not a verdict. The usage limit was reached during the whole-product pass. The chain was also stopped at about 21:41 for the 21:55–22:10 threejs GPU window.

**Build:** the served manifests match the brief: storefront and moments `e4dd8120`, admin `38b1cd6f`, booster `8701ac0f` (`review-round-19/candidate.mjs`).

## Part 1 · Y1–Y9: all PASS on build 22

| # | Verdict | Evidence |
|---|---|---|
| Y1 | **PASS** (headless GPU, Metal) | `focus/y1m.mjs` with the sampler armed before the click, 168 of 168 opens.<br>Package USD 18.00, custom USD 16.30, account USD 105.00 and shop USD 3.30, at 390, 768, 1024 and 1440, in normal motion, device-reduced and app-reduced. That's 5 opens per cell at 768 (including my round-18 package device-reduced cell) and 3 elsewhere.<br>The dialog top is fixed (32 px, or 0 at 390) from its first visible frame, and the money moves 0 px on every open. Focus starts in the dialog, and Escape returns it to the opener (`focus/y1m.jsonl`). |
| Y2 | **PASS** | Cold-load CLS on `/admin/shop/suppliers` is 0 in 50 of 50 loads (owner and administrator, 1440 / 1024 / 768 / 390 phone / 390 plain, 5 each; `runs-log/y2.log`). The X2 phone and 767 checks pass for both roles (`admin/supplier-b22/`). |
| Y3 | **PASS** | 16 of 16: at 4 widths, opened by pointer or keyboard, Escape and Close both return focus to "Review order" (`runs-log/y3.log`). |
| Y4 | **PASS** | 16 of 16: orders, support, wallet balance and wallet activity (retry "Refresh activity", inside its disclosure), at 390 and 1440.<br>After one failure, focus is visible on the first restored item. After two, it stays on the retry and then moves to the restored item. It never falls to `<body>` (`runs-log/y4.log`, `focus/y4b.mjs`). |
| Y5 | **PASS** | No line starts with "·" on 17 routes at 390 (booster and admin earnings lists and records, both sessions pages, calendar, notifications, suppliers, orders, wallet, support and account; `focus/ycheck.json`). |
| Y6 | **PASS** | At most one jade fill on every screen at 768, 1024 and 1440: the article editor, suppliers, admin privacy, admin review, order request, quote and work, payment policy, listing editor, seller request, availability, customer privacy and the quoted order.<br>"Remove block", "Reject customer review", "Reject request" and "Remove skin group" are transparent with danger text.<br>**The review's Reject confirm by keyboard:** with an empty reason, the field errors show and focus moves to the first field. With a reason, it opens "Reject this review? It won't be published." with focus on its title. Tab goes to "Keep reviewing", Escape returns focus to Reject, and nothing was sent. |
| Y7 | **PASS** | "Draft · Saved revision 1", "Block 1 · Paragraph" and "Block 2 · Heading", with the select options in sentence case. No raw keys at 4 widths. |
| Y8 | **PASS** | 12 amounts (17 at 1440) are all champagne `rgb(232, 201, 138)`, and "% off" is body colour, at 4 widths. |
| Y9 | **PASS** | 16 of 16: one return ("Discounts" → `?tab=requests`) at 4 widths, on direct and filtered entry and in the error and recovered states (`runs-log/y9.log`). Note: its label could read "Seller requests". |

**Also re-checked:** P-1 from round 15 (the customer review record's CLS) is now 0 at five widths (`runs-log/p1.log`), and the X8 pending discount passes (`admin/discount-b22/`).

## Part 2 · Not finished

The whole-product pass was cut off. `chain.sh` runs each step from the repository root. Not yet run on build 22:
- workspaces: customer, booster, states, interactions and auth;
- admin: returns, wanted, roles and inventory (article passed on its first run but needs re-running);
- public journeys and X9;
- WebKit, accessibility and skip link;
- the order and review/seller CLS checks;
- phone lock;
- the 5304 moments.

To resume after the GPU window: remove any partial `workspaces/b22-*` and `admin/*-b22` output for steps that didn't finish, delete the completed steps from `chain.sh`, then run `./chain.sh`.

No verdict yet. The final `review-round-19.md` with AGREE or OBJECT needs Part 2 finished.
