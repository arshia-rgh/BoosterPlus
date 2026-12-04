# Round 25 · build 28: re-checks of the round-24 fixes and a closing pass

**Build 28**, verified by the coordinator on 26 November 2026 at 13:19 Tehran time. Both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-c3375c88` | `root-C75z7t-n` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-48ca3fbf` | `root-BcWdNxpA` |
| 5303 | booster, fixture 8100 | `manifest-d84aac8b` | `root-DuDLCrvI` |
| 5304 | moments storefront, fixture 8101 | `manifest-c3375c88` | `root-C75z7t-n` |

**Round 24 on build 27:** A AGREE. impeccable, threejs, design-taste-frontend, unslop, ui-ux-pro-max, art director and design-pro OBJECT, all on items in `round-24-fixes.md`.

Build 28 is build 27 plus AE1–AE13 and F-12 (`round-24-fixes.md`). Proof is on B's private build 28, whose manifests are identical to these (`R24-B-build28.md`):
- **Checks:** Vitest 416 files / 3,140 tests; typecheck, lint, format, `test:server` and budgets all 0.
- **Acceptance:** 69 of 69 with motion on and 69 of 69 with reduced motion, at four widths; AC1–AC5 68 of 68.
- **AE1:** no portal request at 390 or 768.
- **AE13:** phone hub cold LCP 5,820 ms and warm 748 ms, against build 26's 5,468 and 732.
- **AE7 sweep:** 58 → 0 jade-on-state hits.

A's AE11 proof (`R25-A.md`) passed 5 of 5: at 1024×768 the coin turns in view at scroll 0 with one flag, the rows are at their final state on scroll and reload with no replay, and 1366, 1280, 1440 and reduced motion pass. The P-3/P-1 regression passed 7 of 7. B's full §4 on build 28 is running on its previews now, including the scene steps on the final hash.

## Part 1: re-checks (all seven reviewers)

Give PASS or FAIL for each against its acceptance in `round-24-fixes.md`:
- **P2:** AE1 (portal bytes), AE2 (rail badges "12" and "99+"), AE3 (coverless news cards and "More news"), AE10 (shop at 390), AE11 (rank-up at 1024×768 and 1366×768) and AE13 (phone hub LCP, no 1920 request below 1024).
- **P3:** AE4 (one primary on the package page at 390 and 768), AE5 (no line-start "·" in tile titles), AE6 and AE7 (no jade on state elements anywhere), AE8 (featured headline once), AE9 (auto-fit plate grid, no 3 + 1), AE12 (P-6 bands on service pages) and F-12 ("Grandmaster" whole, no soft hyphen).
- Also confirm the build-27 passes still hold: AC1–AC5, AD1, DP1, DP2, F-02 to F-08 and P-1 to P-6.

## Part 2: closing whole-product pass

The usual coverage: every surface, four viewports, keyboard, both reduced-motion settings, the money, jade and motion rules, and the two moments on 5304. Ask the coordinator for a GPU window before any timing.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–24, and the notes in the B and A reports up to `R24-B-build28.md` and `R25-A.md`.
- The fixture artefacts in `environment.md` §5, plus the five identical "Processing · customer withdrawals" tiles (fixture states).
- Coordinator rulings from round 24:
  - G-06: "Mythic ★0" stays as the data value.
  - G-07: the package page keeps one primary, "Review order".
  - DP7: the P-2 auto-fit grid supersedes R-040's 3 columns for plate tiles.
- Known gaps, to judge rather than discover: F-04's climb uses the From/To rows, not the 80 px ladder object; the P-1 stroke switches instantly with no redraw; P-4 has no no-climb variant.
- B's note: on one-band service pages, about 64 px of canvas (page bottom padding) sits between the sunken band and the footer. Judge it.
- The owner items in `final-report.md`.

## Where to write

Write `<role>/review-round-25.md`, citing the shared AE IDs:
1. Part 1: PASS or FAIL per item.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
