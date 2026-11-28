# Round 21 · build 24: re-checks of AA1–AA4 and a closing whole-product pass

**Build 24**, verified by the coordinator on 25 November 2026 at 13:51 Tehran time. Both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-7b1bfce8` | `root-DdaTfjsi` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-e2581c2b` | `root-C8M28u3l` |
| 5303 | booster, fixture 8100 | `manifest-de187b85` | `root-pPNf1ku7` |
| 5304 | moments storefront, fixture 8101 | `manifest-7b1bfce8` | `root-DdaTfjsi` |

Each served file matches its build-24 file, and both fixtures answer 200. Root stylesheets are unchanged from build 23. The booster and storefront bundles changed because the wallet activity, earnings and receipt components are shared. The moments qualify for about 24 hours from the restart.

**Round 20 on build 23:** A, threejs, impeccable, unslop and ui-ux-pro-max AGREE. design-taste-frontend OBJECTs on AA1 (P3) only.

Build 24 is build 23 plus AA1–AA4 (`round-20-fixes.md`). B's full §4 run passed on build 24. Its first Vitest run had one failure: the support inbox Y4 keyboard-retry focus test timed out at 1,020 ms under full-suite load. That test passes alone and on builds 22 and 23, and the test was not changed. The single rerun passed 412 files / 3,117 tests, and both logs are kept. The AA1–AA4 checks and every Z and Y regression probe also passed on build 24; see `R21-B.md`.

## Part 1: re-check AA1–AA4 (all five reviewers)

Give PASS or FAIL for each against its acceptance in `round-20-fixes.md`:
- **AA1:** `/admin/shop/suppliers` at four widths: every numeric USD amount is champagne with tabular numerals, and badges, rules, percentages and the fixture strings ("USD Ready", "×Standard") are not.
- **AA2:** the seven Finance views (overview, withdrawals, deposits, wallet activity, seller earnings, order payments and booster earnings) at four widths: every standalone amount is champagne and tabular, and no label, state or percentage is.
- **AA3:** deposits and seller earnings show sentence-case states.
- **AA4:** no line on any `/admin/finance/*` view at 390 starts with "·".

AA2 changed the shared `WalletEntryReceipt`, so also check the customer wallet receipt dialog (`/account/wallet`) and the booster wallet: amounts follow D1 there too, with no movement after the first frame.

## Part 2: closing whole-product pass

Run the coverage of `round-brief-20.md` Part 2: every surface, four viewports, keyboard, both reduced-motion settings, the money rule and the two moments on 5304. Give the most attention to admin Finance, supplier settings, and the customer and booster wallets and earnings. Keep the lighter re-check of Y1 and Y2.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–20, and the notes in the B and A reports up to `R21-B.md`.
- Fixture artefacts (`environment.md` §5), such as "6400 USD · bsc", "USD Ready" and "USD Standard", the "mobile-legends" slug, the seller request's 35.50 → 64.00 figures and the `/__review/signin` shortcut on Back.
- The owner items in `final-report.md`.
- A trailing "·" at a line end.

## Where to write

Write `<role>/review-round-21.md`:
1. Part 1: PASS or FAIL for AA1–AA4, plus the shared receipt check.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.

If you need a quiet GPU window for timing, ask the coordinator, who will confirm the pause with every session before it starts.
