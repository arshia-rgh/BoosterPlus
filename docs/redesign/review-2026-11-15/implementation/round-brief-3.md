# Review round brief: BT-01 round 3, BT-02 round 2, BT-03 round 1

On the review servers 5301–5303, on B's fourth build of 16 November. Fixture state is fresh after §14, so sign in again (environment.md §4).

## 1. BT-01 round 3: R-042 interim only (final round)

This is BT-01's last open item and its third round. A FAIL now goes to the owner, so give the exact case.
- B's fix: the live estimate never runs for a goal at or below the current rank, including by stars, with every preference filled. New test: `climb-estimate.test.tsx`.
- B's probe: ★20 → ★10 sends no request and shows no USD; ★21 gives exactly one estimate.
- Report: `implementation/BT-01-B.md` §9. Evidence: `BT-01-B/round3/`.

## 2. BT-02 round 2: re-check only the items that failed

- **R-007:** booster calendar, `/account` and the order record.
- **R-010:** admin primary label centring.
- **R-012:** "Enable authenticator" as the jade primary.
- **R-013:** standing refresh buttons removed on booster and customer pages.
- **R-017:** overview error and `/support` empty state.
- **R-030:** failed pictures, including A's ScenePoster and the 390 home story picture.

Confirm that nothing you passed has broken. Report: `implementation/BT-02-B.md` §7, plus `BT-02-A.md`.

## 3. BT-03 round 1: Rank Ladder and the Goal step

- Every R item in the plan's BT-03 (R-041 to R-059, including both P0s, R-042 final and R-047), as specified in the register.
- The owner's answers D1, D2, D3 and D14–D16, and plan points PR-1, PR-2, PR-3 and PR-6.
- A's motion parts: first fill about 600 ms, changes about 320 ms, instant under reduce, no replay. Check also that the money stays still.
- Reports: `implementation/BT-03-B.md` and `BT-03-A.md`. Evidence: `BT-03-B/` and `BT-03-A/`.

Deferred by B (see BT-03-B.md §6). Judge whether each is acceptable:
- the 1024–1199 inline summary card and the 64 px bar, moved to BT-04 (R-061);
- **stops 73–74 px apart at 1200–1279**, where the 8/4 column is too narrow for 10 × 84 px. D2 requires at least 84 px. Say whether this breaks the owner's D2 and what layout fixes it. If it needs an owner decision, say so plainly;
- the hub and boosting list still loading the configurator chunk, which moves to BT-06.

## Where to write

Write `<folder>/review-round-3.md` with PASS or FAIL per item. For each FAIL, give the repro, the viewport, a screenshot and the fix. Cover four viewports, the keyboard and reduced motion.

## Addendum: known and fixed in source, not in build 4

- **R-030, 390 home story:** when its request fails, the climb backdrop (`climb-640.avif` in `.story-climb-picture`, `app/home/story.tsx`) still shows the broken-image glyph on build 4. B fixed it in source after build 4, and the fix goes into the next build. If you see it, record it as "known, fixed in source" rather than as a new FAIL. Any other broken image is still a FAIL.
- `app/scenes/ascent-model.ts` now imports from `rank-emblem` and `rank-stage` (A's change, source only, no behaviour change).
