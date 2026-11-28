# Round 14 fixes (build 18)

**Round 14 verdicts on build 17:**

| Reviewer | Verdict | Blocking item |
|---|---|---|
| ui-ux-pro-max | AGREE | none |
| unslop | AGREE | none |
| impeccable | OBJECT | P1 F1 (S1) |
| design-taste-frontend | OBJECT | P2 Q1 (S2) |
| threejs | AGREE | none (new P3 S8, below) |

All five passed M1–M6. Both blockers are older than build 17: the code has been unchanged since the 13 November redesign, and earlier sweeps missed them. Repros and screenshots are in `<folder>/review-round-14.md`.

The rules are unchanged:
- no backend, schema or API change;
- no commit, push, deploy or live test;
- no budget change;
- money always from real data, and it never moves.

B owns every item and fixes it in source, with tests. **Don't write into `frontend/build` until the parent says threejs has finished its build-17 sweep.** Then build 18 and run all of §4.

| # | Item | Fix and acceptance | Found by |
|---|---|---|---|
| S1 | **P1, blocks. Clicking an admin finance view lands back on Order payments**, at `/admin/finance?_routes=…`. This hits every view tab and the rail's Money links: Refunds, Deposits, Withdrawals, Seller and booster earnings and the rest. Direct loads work. | **Cause:** `routes/finance-admin.tsx` passes the single-fetch path (`cases.data`) to `financeRedirect` (`payments/finance-views.ts`). That treats it as an unknown view and redirects to `/admin/finance`, keeping `_routes`. Fix it once, where the redirect is decided: ignore the `.data` suffix and `_routes`, or redirect only when the path has no view segment.<br>**Acceptance:**<ul><li>Clicking each finance view tab, and each rail finance link, shows that view at its clean `/admin/finance/<view>` URL. Back and forward work.</li><li>The legacy `/admin/finance?view=x` still redirects.</li><li>A loader test uses a `.data` request URL.</li><li>Grep for other loaders that redirect on the path in the same way, and fix them the same way.</li></ul> | impeccable F1 |
| S2 | **P2, blocks. The admin phone lock misses the order record's decision sections.** Below 768, three sections are still live. **Quote:** the "Issue final quote" and replacement-quote form. **Request & decisions:** the explanation, "Request clarification", "Reject request" and "Cancel this unpaid order". **Fulfillment:** "Save progress", "Resume work" and "Mark order failed" with its refund dialog. | Mark these forms and actions as `data-edit-entry`. Below 768, show the notice card with a read-only summary: the quote amount and expiry, the request state and reason, the progress % and booster, and the failure state.<br>Extend `check-admin-phone-lock.mjs` so it:<ul><li>opens at least one record of each order kind and state, not just the first list row;</li><li>adds the verbs Issue, Preview, Cancel, Mark, Resume and Save progress.</li></ul>**Acceptance:**<ul><li>At 390, every section of `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876` has no editable field and no decision button.</li><li>The extended check fails on build 17 and passes on build 18.</li><li>768 and wider are unchanged.</li></ul> | taste Q1 |
| S3 | **P3. Destructive actions are jade primaries.** "Reject request" on the admin order's "Request & decisions" (1440), and "Remove skin group …" and "Remove characteristic …" on the account listing editor. | "Reject request" becomes secondary with danger text, behind the same confirm as L8's submission Reject. "Request clarification" stays the primary. The Remove buttons become quiet or secondary-danger.<br>**Acceptance:** one jade primary per view on both screens, and the reject confirm works by keyboard. | taste Q2 |
| S4 | **P3. The review record's header is out of order** (admin and customer `/reviews/730280b5…`). "Refresh review" sits above the back link and the title. At 390 the admin page has two back links. | Use the same header as the other `RecordShell` records: one back link, then the eyebrow and the h1, with Refresh quiet in the meta row. M3's h1 and title stay.<br>**Acceptance:** one way back at every width, and route focus still lands on the h1. | unslop N1 |
| S5 | **P3. "Proposed wallet credit · USD 35.50" on the seller payout section is grey.** | Show the amount in champagne (D1). The value is unchanged. | ui-ux-pro-max N-2 |
| S6 | **P3. Alerts cards at 390 wrap the date** ("Last sent 8 / Nov, 19:33"), and an unnamed row's reference starts with a small gap. | Keep the date on one line with a non-breaking space, and remove the leading gap when there is no name. | ui-ux-pro-max N-3 |

| S7 | **P3. Seller payout total is near-white.** On `/sell/e2953f19-…0006`, Overview, "Price and discount" card (`seller-discount.tsx`): "Your payout USD 89.99" is `rgb(238,243,236)`, while "Buyer price USD 125.00" next to it is champagne. The commission figure in the same component is also plain. | Show the payout total (`.seller-discount-facts [data-kind=total]` / `.seller-money`) in `var(--money)`. The values are unchanged. Check the commission figure against D1 as well.<br>**Acceptance:** every money value on that card follows D1 at all four widths. | threejs |

| S8 | **P3. `/account` (customer) at 1440 × 900 DPR 2 sometimes shifts 0.0147 on cold load**, about 1 load in 10. At about 94 ms a block about 158 px tall arrives above the account panels: account-panel y441 → 599, wallet-actions y320 → 478. | Reserve that block's space from first paint, as L3 did.<br>**Acceptance:** add `/account` at 1440 to the CLS table with at least 5 cold loads, each ≤ 0.01. Check the other three widths too. | threejs |

**Fixture (parent, done 23 November):** `POST /auth/portals/{portal}/logout` returned 200 plus session JSON instead of the contract's 204. Because of that, Sign out showed "The service is unavailable" in all three apps. `env/mock-api/world.mjs` now returns 204 with no body. It takes effect at the next fixture restart, before round 15. Round 15 should check sign-out in all three apps.

**Not in this build:** the seller offer amount "6400 USD · bsc" is fixture data (impeccable note, ui-ux-pro-max N-1). Add anything threejs reports before building.

## Re-check (round 15)

All five reviewers give PASS or FAIL for S1–S6 on build 18. They also check for regressions on:
- admin finance: every view, the rail and the tabs;
- the admin order record at every width and in every section;
- the review records;
- the account listing editor;
- seller payout;
- admin alerts.
