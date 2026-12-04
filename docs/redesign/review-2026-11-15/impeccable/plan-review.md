# Impeccable: implementation plan review (15 November 2026)

Reviewed: `implementation-plan.md` against `register.md` §5 (final agreed specs) and `owner-answers.md`. I do not re-argue owner answers.

**Verdict: AGREE, conditional on five changes** (C1–C5 below). Two are corrections (C1, C3). Three resolve plan questions where the proposed resolution doesn't meet an agreed spec or leaves a money risk (C2 = P-5, C4 = P-1, C5 = P-6).

## 1. The plan as a whole

**Batch order: AGREE.**
- Foundations, shared patterns, the P0/P1 Climb, then the surfaces that reuse the ladder, then staff apps, then scene retirement. That puts the owner's three questions and the only P0 early.
- The pre-step ships the R-042 interim fix before any redesign, which is right for a P0.
- BT-10 last is correct, because every `Stage` user is gone by then.
- The BT-10b side-by-side gate matches asset 5 and OA-2 exactly.

**File ownership: AGREE.**
- One owner per file, interfaces I-1 to I-6 fixed at batch start, and a handoff log. That is enough to stop the two implementers overwriting each other.
- I-1's rule matters most and is right: the medallion "never changes layout", and the 2D emblem hides only after the first frame.
- One small oddity, not a change request: `app/ui/foundation.tsx` (font preload) is A-owned because it shares a file with `MotionRoot`. The handoff path covers it.

**Acceptance criteria: AGREE.**
- They are concrete and measurable: px sizes, network panel, `aria-*` attributes, CLS, focus targets.
- They test the actual failures we reproduced: the Mythical Glory → Mythic case, the long climb, the below-the-fold played flag, the empty-goal Continue.
- Money rules (API only, champagne, never animated) and reduced motion are in every batch.

**Review loop: AGREE.**
- Five-reviewer PASS per R item, three rounds before escalation, and placeholder assets re-checked on swap-in.
- Motion evidence follows `environment.md` §9–§10, so a frozen pane can't produce false passes.

## 2. Plan questions P-1 to P-7

| Item | Response | Position or change | Reason |
|---|---|---|---|
| P-1 | AMEND | Between 1024 and 1199 px, the estimate summary renders as the **64 px bottom estimate bar** (the R-061 component: estimate in champagne tabular figures, Continue, safe-area padding), and the ladder takes the full content width (≈ 960 px) at D2's desktop sizes. From 1200 px the 8/4 split with the sticky summary card at `top: 88px` returns. The home hero stacks the ladder under the h1 below 1200 px, as proposed. D2's sizes are unchanged at every width. | A sticky full-width summary card above the ladder (the proposed resolution) pins roughly 120–160 px at the top of a 768 px-tall window for the whole step, which is the "picture off-screen" problem in a new form. The bottom bar is the summary already specified for narrower widths, is 64 px, and keeps R-046's rule that only the estimate is sticky. |
| P-2 | AGREE | R-004 governs every list row and card: word plus 8 px dot, 14 px icons only on amber and rose, and the pill only in record headers. "Status pill" in R-089, R-090, R-091 and R-093 reads as word plus dot. Status words never truncate. | R-004 is the later, cross-cutting closure, and all five agreed it in round 3. |
| P-3 | AGREE | Keep "Refresh availability & terms" as a text button. | It re-reads the reservation terms before a purchase, which is a purchase precondition, not a staleness control. R-013's rule is about data freshness. |
| P-4 | AGREE | Every hover uses `--dur-hover: 140ms` with `--ease-out`, including R-034's border change and the 1.03 art scale. | One hover timing product-wide; the identity closure supersedes the 200 ms detail. |
| P-5 | AMEND | **Same-family climbs (including stars-only Mythic climbs) draw one emblem at that family's stop**, sized as the goal (80 px desktop, 64 px at 768), with **two rings**: an inner neutral ring for current and an outer 2 px jade ring for goal. One label under it reads "Epic V ★0 → Epic I ★3" (Mythic: "Mythic ★5 → Mythic ★20"). Under the label, a row of the family's divisions (V IV III II I) is drawn as small ticks, with the climbed divisions filled jade (Mythic tiers: a 4 px bar filled in proportion to the star range). Nothing is offset along the track. | The proposed 42 px offset **overlaps at D2 sizes**: the current emblem's half-width (36 px) plus the goal's (40 px) is 76 px, more than 42. Offsetting by the 84 px needed to clear would land the goal on the next family's stop and misstate the rank. One emblem with two rings and an explicit text label meets R-050's "never overlap" at every size and keeps the next stop free. |
| P-6 | AMEND | Range visible in the label from the catalog rule ("Stars (0–5)"), never a placeholder alone. Hint hidden while an error shows. Summary and estimate exclude invalid values. **Current stars start empty and required**; the estimate runs as soon as it is filled. **Goal stars default to a visible 0.** | Current stars change the price. Defaulting them to 0 prices a climb from a position the buyer never stated, and for someone at Epic V ★3 that overstates the work. Goal stars of 0 is the normal "reach this rank" goal and is visible in the label. This keeps the R-045 live estimate while never pricing on an assumption about where the buyer is now. |
| P-7 | AGREE | Two options, "Follow device" (default) and "Reduce motion". The setting can only reduce motion, never override a device reduce request. | Accessibility requirement in `environment.md` §1. With the 3D scenes gone there is nothing to opt into. |

## 3. Things the plan drops or misstates

| ID | Where in the plan | Correction |
|---|---|---|
| **C1 · R-006** | BT-01 acceptance: "a weekday only on session times" | Change it to **"a weekday only on session and schedule times ('Sat 15 Nov, 19:00')"**. The final R-006 spec names both; the booster calendar windows and availability schedules need it. |
| **C2 · R-050 / P-5** | BT-03 acceptance, "Same family … The drawing follows P-5" | Apply my P-5 amendment. The proposed offset breaks R-050's "never overlap" at D2 sizes (76 px of emblem in a 42 px offset). Acceptance becomes: "Epic V → Epic I shows one 80 px emblem at the Epic stop with an inner neutral and outer jade ring, the label 'Epic V ★0 → Epic I ★3', and the division ticks V–I with IV–I filled; no element overlaps another at 1440, 1024 or 768 (bounding-box check)." |
| **C3 · §7.2, swap step 4** | "The owner copies the checked file unchanged into the path" | Change it to **"The owning implementer copies the checked file unchanged into the path"**. Steps 3 and 6 make the implementer the one who swaps files in. As written, step 4 assigns the work to the owner. |
| **C4 · R-046 / D2 / P-1** | BT-03 "Sticky" acceptance and P-1 | Apply my P-1 amendment. Acceptance at 1024–1199 becomes: "the ladder spans the full content width at 56 / 72 / 80 px with stops ≥ 84 px apart; the estimate is the 64 px bottom bar; no other sticky element". From 1200: "only the summary card is sticky at `top: 88px`". |
| **C5 · R-055 / P-6** | BT-03 "Stars" acceptance | Apply my P-6 amendment. Acceptance adds: "Current stars starts empty and required; no estimate request fires until it holds a valid value (network panel); goal stars shows 0 by default." |

**Checked and correct** (no change needed):
- **R-010:** top-aligned card, no art anywhere, consent above the button. Matches the round-1 closure.
- **R-042:** keep the goal, amber 45° hatch plus ring, the message and one-tap fix, D1 Continue.
- **R-061:** bar from first paint.
- **R-062 and D13:** the catalog `stage: "estimate"` rule, the per-game `single_parent` fallback, and the parent's live-catalog check. I verified the fixture's region → server `single_parent` link in round 3.
- **R-071:** `GET /api/v1/catalog/games` exists in the contract.
- **R-078:** played only after ≥ 50% visibility for the full duration.
- **R-079, D8 and D9:** check mark just appears; only boosts fill.
- **R-020:** order and the "More games coming" line from catalog data.
- **R-032:** D4–D6.
- **R-034:** D7, with text until an approved file arrives.
- **R-018, D10 and OA-1 to OA-4.**
- **Declined assets 4 and 8:** not built, and confirmed absent in BT-10a.
- **§6.1 needs-backend list:** matches the owner's backend authorisation.

## Summary for the parent

**AGREE, with required changes C1–C5:**
- **C1:** weekday on session **and schedule** times (BT-01).
- **C2 / P-5:** the same-family offset overlaps at D2 sizes. Use one goal-sized emblem with a current and a goal ring, a "Epic V ★0 → Epic I ★3" label and division ticks.
- **C3:** §7.2 step 4 says "the owner copies"; it should be "the owning implementer copies".
- **C4 / P-1:** at 1024–1199, use the 64 px bottom estimate bar with a full-width ladder, not a sticky summary card above it.
- **C5 / P-6:** current stars start empty and required; goal stars default to 0.

P-2, P-3, P-4 and P-7: AGREE as proposed.
