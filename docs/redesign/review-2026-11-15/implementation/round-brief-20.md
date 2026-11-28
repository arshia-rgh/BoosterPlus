# Round 20 · build 23: re-checks of Z1–Z3 and a closing whole-product pass

**Build 23**, verified by the coordinator on 25 November 2026 at 11:20 Tehran time. The app closed overnight, so both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-0efe02a9` | `root-DdaTfjsi` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-d7d8f851` | `root-C8M28u3l` |
| 5303 | booster, fixture 8100 | `manifest-8701ac0f` | `root-pPNf1ku7` |
| 5304 | moments storefront, fixture 8101 | `manifest-0efe02a9` | `root-DdaTfjsi` |

Each served file matches its build-23 file and B's build identity, and both fixtures answer 200. The booster app and every root stylesheet are unchanged from build 22. The moments qualify for about 24 hours from the restart.

**Round 19 on build 22:** A, impeccable, unslop, threejs and ui-ux-pro-max AGREE. design-taste-frontend OBJECTs on Z1 (P3) only.

Build 23 is build 22 plus Z1–Z3 (`round-19-fixes.md`) and the optional N-1, which changes one label: the seller request's breadcrumb now reads "Seller requests" when it leads to `?tab=requests`. B's full §4 run passed on build 23, as did the Z1, Z2 and Z3 checks: 0 of 16 supplier badges are champagne, and 24 orders were checked, 2 of them with refunds, with no line-start "·". B is rerunning two regression probes the closure interrupted (an impeccable Y1 screenshot timeout and the Y2 CLS runner); see `R20-B.md` when it lands.

## Part 1: re-check Z1–Z3 (all five reviewers)

Give PASS or FAIL for each item against its acceptance in `round-19-fixes.md`:
- **Z1:** every order on `/admin/orders`, across Request, Quote and Work, at 768, 1024 and 1440. Include `3e0d3d09…0100` and `ff94b1be…0104`.
- **Z2:** `/admin/shop/suppliers` at four widths.
- **Z3:** the Payment section of every admin order with a refund, at 390.

Also confirm N-1: the breadcrumb label matches its destination, and Y9's one return still holds.

## Part 2: closing whole-product pass

Run the coverage of `round-brief-19.md` Part 2: every storefront, customer, admin and booster surface, four viewports, keyboard, both reduced-motion settings, the money rule and the two moments on 5304. Give the surfaces Z1–Z3 and N-1 touched the most attention:
- the admin order record, every section;
- supplier settings;
- the refund headings;
- the seller request.

Keep a lighter re-check of Y1 (purchase totals still from the first frame) and Y2 (supplier CLS).

## Don't fail these

- Everything under "Don't fail" in round briefs 8–19, and the notes in the B and A reports up to `R20-B.md`.
- Fixture artefacts (`environment.md` §5), such as "6400 USD · bsc", the "mobile-legends" slug and the `/__review/signin` shortcut on Back.
- The owner items in `final-report.md`.
- Trailing "·" at a line end, which is the accepted `joinSeparators` behaviour.

## Where to write

Write `<role>/review-round-20.md`:
1. Part 1: PASS or FAIL for Z1–Z3 and N-1.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.

If you need a quiet GPU window for timing, ask the coordinator, who will confirm the pause with every session before it starts.
