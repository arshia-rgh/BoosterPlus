# Round 26 · build 29: re-check of AF1–AF4 and a closing pass

**Build 29**, verified by the coordinator on 26 November 2026 at 16:17 Tehran time. Both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-8868067b` | `root-C75z7t-n` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-7990e351` | `root-DK6gNX8w` |
| 5303 | booster, fixture 8100 | `manifest-1bdad96a` | `root-DuDLCrvI` |
| 5304 | moments storefront, fixture 8101 | `manifest-8868067b` | `root-C75z7t-n` |

**Round 25 on build 28:** A AGREE. All seven reviewers OBJECT on AE2 only (the collapsed admin rail clips the count badge). Every other item passed for every reviewer.

Build 29 is build 28 plus AF1–AF4 (`round-25-fixes.md`). B's proof on private build 29, with identical manifests (`R25-B-build29.md`):
- **Acceptance:** 48 of 48 with motion on and 48 of 48 with reduced motion, at four widths.
- **Vitest:** 417 files / 3,141 tests; static checks 0.
- **Regressions:** b28 acceptance 69/69, AC 68/68, jade sweep 0.
- **Scene code:** build 29 touches no scene, hub or banner code. B's full §4, including the scene steps, runs on build 29 now.

What changed:
- **AF1:** on the icon rail (768 and collapsed ≥ 1024), counts of 10 or more show as "9+". The link's accessible name keeps the full count. The pill loses 0 px to clipping, the nav doesn't scroll sideways, and F-16's 6 px overlap is kept. 3× crops: `R25-B/checks/private29/badge-crops/`.
- **AF2:** featured plates reuse each item's own plate face.
- **AF3:** "Grandmaster" rows have one size and baseline, with a gap of at least 5 px at 768 and 9.4 px in the phone sheet.
- **AF4:** P-6 bands have symmetric padding, meet the footer with no strip, and appear on `/accounts`.

## Part 1: re-checks (all seven reviewers)

Give PASS or FAIL for each against its acceptance in `round-25-fixes.md`:
- **AF1:** at 768 and on the collapsed rail at 1024 and 1440, "2", "12" and "99+" each render whole inside the pill (as "2", "9+" and "9+") and lose 0 px to any clipping ancestor. The rail's `scrollWidth` equals its `clientWidth`. The accessible names keep the full count. The icon stays recognisable.
- **AF2, AF3 and AF4.**
- Confirm that every round-24 item and build-27 pass still holds.

## Part 2: closing whole-product pass

The usual coverage: every surface, four viewports, keyboard, both reduced-motion settings, the money, jade and motion rules, and the two moments on 5304. **GPU timing:** the scene code is unchanged from build 28, which every reviewer timed in round 25. Rerun timing only if you need it, and ask the coordinator for a window first.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–25, and the rulings in `round-25-fixes.md` ("Notes and rulings").
- "9+" on the icon rail is the accepted AF1 display; the full count lives in the accessible name and the expanded rail.
- The owner items in `final-report.md`.

## Where to write

Write `<role>/review-round-26.md`, citing the shared IDs:
1. Part 1: PASS or FAIL per item.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
