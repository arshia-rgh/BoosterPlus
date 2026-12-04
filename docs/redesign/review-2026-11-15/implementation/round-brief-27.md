# Round 27 · build 30: re-check of AG1–AG4 and a closing pass

**Build 30**, verified by the coordinator on 27 November 2026 at 03:18 Tehran time. Both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-57d3fc6f` | `root-C75z7t-n` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-277d0ace` | `root-DK6gNX8w` |
| 5303 | booster, fixture 8100 | `manifest-38784806` | `root-DuDLCrvI` |
| 5304 | moments storefront, fixture 8101 | `manifest-57d3fc6f` | `root-C75z7t-n` |

**Round 26 on build 29:** A and impeccable AGREE. The art director, design-taste-frontend, threejs, ui-ux-pro-max, design-pro and unslop OBJECT on AG1 only. AF1, AF2 and AF4 passed for everyone.

Build 30 is build 29 plus AG1–AG4 (`round-26-fixes.md`). B's proof on private build 30, with identical manifests (`R26-B-build30.md`):
- **Checks:** Vitest 3,141/3,141; static checks, budgets and server tests 0.
- **Acceptance:** b30 60 of 60 with motion on and 60 of 60 reduced.
- **Regressions:** b29 48/48, b28 69/69, AC 68/68, jade 0.
- **AG4:** natural cold-load CLS 0 on all 340 loads.

A's AE11 probe on this source passed 5 of 5 (`R26-A/ae11-ag4/`). B's full §4 on build 30 is running now.

**Owner decision (27 November):** D16 is amended to "3 across on phones". Below a sheet width of about 490 px the rank sheet shows 3 columns of at least 92 px (4 rows), so every name, including "Grandmaster", shows whole and readable. 5 × 2 stays wherever it fits (`owner-decisions.md`).

**Coordinator ruling on AG4, to judge:** the P-3 rank-up block now holds its space while the refund and case reads run, which removes the eligible order's late-insert shift. On an ineligible completed boost (refund or case found), the held block is removed when the reads land. On natural cold loads that is 0 (the reads land before first paint). Only with the reads forced 600 ms late does it shift: 0.0265 at 1440 and 0.087 at 390, the same size the eligible path had on build 29. The rest size is unchanged.

## Part 1: re-checks (all seven reviewers)

Give PASS or FAIL against `round-26-fixes.md`:
- **AG1:** the phone rank sheet at 320, 360, 375, 390 and 430, on `/` and `/boosting/custom`, with Master, Grandmaster and Epic each selected. Every name's ink stays inside its own cell at least 4 px from its border, nothing crosses a selection border, gaps are at least `--space-1`, there's no sideways scroll, it's 3 across below about 490 px and 5 across where it fits, there's no soft hyphen, and each row has one size and baseline. Also the 768 boosting-card ladder gap of at least 4 px.
- **AG2:** above equals below inside every service band.
- **AG3:** the `/accounts` heading clears its band (about 17 px).
- **AG4:** order record CLS on cold and warm loads (f188c5f3 `/progress` and `/help`, 1440 and 390), and judge the ineligible trade-off above.
- Confirm that AF1, AF2, AF4, every round-24 item and the build-27 passes still hold.

## Part 2: closing whole-product pass

The usual coverage: every surface, four viewports, keyboard, both reduced-motion settings, the money, jade and motion rules, and the two moments on 5304. Build 30 changes moment-slot.tsx (AG4) only by adding the held state; GPU timing is optional, so ask the coordinator first.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–26, and the rulings in `round-25-fixes.md` and `round-26-fixes.md`.
- "9+" on the icon rail (AF1); 3 across in the phone rank sheet (the D16 amendment).
- The AF2 note: the pass's coins glyph versus the ticket glyph.
- The owner items in `final-report.md`.

## Where to write

Write `<role>/review-round-27.md`, citing the shared IDs:
1. Part 1: PASS or FAIL per item.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
