# Round 22 · build 25: re-checks of AB1–AB3, the class-sweep fixes and a closing pass

**Build 25**, verified by the coordinator on 25 November 2026 at 17:12 Tehran time. Both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-951cc688` | `root-DdaTfjsi` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-7bb04da6` | `root-C8M28u3l` |
| 5303 | booster, fixture 8100 | `manifest-560127d0` | `root-pPNf1ku7` |
| 5304 | moments storefront, fixture 8101 | `manifest-951cc688` | `root-DdaTfjsi` |

Each served file matches its build-25 file, and both fixtures answer 200. Root stylesheets are unchanged from build 24. The moments qualify for about 24 hours from the restart.

**Round 21 on build 24:** A, impeccable, design-taste-frontend, unslop and ui-ux-pro-max AGREE. threejs OBJECTs on AB2 (P3) only.

Build 25 is build 24 plus AB1–AB3 (`round-21-fixes.md`) and the fixes from two whole-product class sweeps. B's full §4 run passed on build 25 on the first run, including Vitest at 415 files / 3,124 tests. See `R22-B.md` for every result.

The sweeps opened every disclosure on every route (1,628 pages and dialogs). Build 24 → build 25:

| App | Amounts not in the money style | Champagne on non-money | Raw keys | Line-start "·" | Raw status |
|---|---|---|---|---|---|
| Admin | 264 → 0 | 80 → 0 | 6 → 0 | 10 → 0 | 65 → 5 |
| Booster | — | — | — | — | 18 → 6 |
| Storefront | 160 → 0 | — | — | — | 6 → 0 |

The remaining status hits are authored copy (X3 wording and the coupon "to"). No money value changed: the per-page money values are identical between builds 24 and 25. The fixture's payout cells hold the words "Global" and "Mobile Legends", which are no longer styled as money, so Y8 counts two fewer champagne figures per width; their text is unchanged. Network codes now read as names ("bsc" is "BNB Smart Chain (BEP20)").

## Part 1: re-checks (all five reviewers)

Give PASS or FAIL for each against its acceptance in `round-21-fixes.md`:
- **AB1:** `/admin/finance/cases` at four widths: no raw keys and no line-start "·".
- **AB2:** "Seller received" on the manual payout and refund views: the amount is champagne and tabular, the network is named, and the label is not money.
- **AB3:** `/account/wallet` withdrawal and top-up rows show sentence-case states and champagne amounts; the receipt dialog shows money in its first visible frame and does not move.

Then spot-check the sweep fixes in `R22-B.md` §7, especially:
- order quote comparisons and revision summaries (only the amount is money);
- resale offers, inventory "Buyer pays" and seller discount requests;
- payment evidence and transfer history (named networks, worded states);
- the shop delivery, wallet refund and checkout `<dd>` amounts;
- "View receipt" and "Up to 40%" are no longer champagne, and the seller offer price is no longer jade;
- the admin directory roles, media badges, shop queue states and booster bookings.

## Part 2: closing whole-product pass

Run the coverage of `round-brief-20.md` Part 2: every surface, four viewports, keyboard, both reduced-motion settings, the money rule and the two moments on 5304. Keep the lighter re-check of Y1 and Y2.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–21, and the notes in the B and A reports up to `R22-B.md`.
- Fixture artefacts (`environment.md` §5), such as "USD Ready" and "USD Standard", the "mobile-legends" slug, the seller request's 35.50 → 64.00 figures, the "Global" and "Mobile Legends" payout cells and the `/__review/signin` shortcut on Back.
- Credit-grant receipts with no amount (a fixture gap).
- The owner items in `final-report.md`.
- A trailing "·" at a line end.

## Where to write

Write `<role>/review-round-22.md`:
1. Part 1: PASS or FAIL for AB1–AB3, plus the sweep spot-checks.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.

If you need a quiet GPU window for timing, ask the coordinator, who will confirm the pause with every session before it starts.
