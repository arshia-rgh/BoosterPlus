# design-taste-frontend · Implementation plan review (15 November 2026)

Read against `register.md` (final agreed specs), `owner-answers.md` and `environment.md` §1. Owner answers are taken as final.

## 1. The plan as a whole: AGREE, with the two required changes in §3

**Batch order.** The order is sound.
- The P0 interim fix ships first, as the pre-step.
- Foundations (tokens, status, dates) come before every page that consumes them.
- The ladder (BT-03) comes before its reuse on home, the hub, the boosting list, products and orders.
- Retirement and the optional 3D come last. That way no page depends on a scene while it is rebuilt, and the side-by-side compares against a finished flat ladder, as asset 5 requires.

**File ownership.** Clear, with exactly one owner per file. The interfaces I-1 to I-6 keep motion with A and layout with B, and they enforce the agreed rule that a medallion never changes layout (`data-medallion="ready"` only after the first frame). Frozen paths protect the experiments and untracked files (`environment.md` §1). Retired files stay on disk (OA-4).

**Acceptance criteria.** Concrete and testable: measured sizes, DOM and network checks, payload byte-compatibility, CLS, the reduced-motion state and money from the API. Two items need their criteria corrected (§3).

**Review loop.** Faithful to the rounds' rules: five reviewers, PASS or FAIL per R item with evidence, three rounds and then the owner, and motion evidence only under `environment.md` §9–§10. "Asset pending: passes on its placeholder and is re-checked on swap-in" is the right handling.

**OA-1 retargeting.** Keeping every number, viewport and tolerance while retargeting, with the script diff attached, is the right safeguard.

## 2. Plan questions P-1 to P-7

| Q | Response | Position or exact change | Reason |
|---|---|---|---|
| P-1 | AMEND | Between 1024 and 1199 px the configurator is **one column**, and the ladder takes the full content width at D2's desktop sizes. **The summary does not become a full-width sticky card at the top.** In that range the estimate uses the **R-061 bottom bar** pattern: 64 px, sticky at the bottom, champagne tabular estimate on the left, the D1 Continue on the right, `scroll-margin-bottom` on the goal card. The full summary card sits in the flow after the Goal fields. The 8/4 split with the sticky summary at `top: 88px` returns from 1200 px. The home hero stacks the ladder under the h1 below 1200 px, as proposed. D2's sizes are unchanged. | A full-width summary card stuck at `top: 88px` on a 1024×768 screen covers about 150–200 px below the header. That leaves roughly half the height for the ladder and fields the buyer is working in. The bottom bar keeps the estimate and Continue always visible (R-046's purpose) in 64 px, and reuses a pattern already specified and tested for phones. |
| P-2 | AGREE | As proposed: R-004 governs every list row and card (word plus 8 px dot, 14 px icons only on amber and rose); the pill only in the order-record header; status words never truncate. | R-004 is the later, cross-cutting closure, and the "pill" wording in R-089/R-090/R-091/R-093 predates it. |
| P-3 | AGREE | As proposed: "Refresh availability & terms" stays as a text button (R-072), read as a purchase-precondition action, not a data-staleness control. | It re-reads terms the buyer is about to accept, which automatic refresh-on-focus does not guarantee at the moment of commitment. |
| P-4 | AGREE | 140 ms (`--dur-hover`) with `--ease-out` for every hover, including the R-034 card border and the 1.03 art scale. | One hover duration product-wide. The 60 ms difference is below what anyone would notice as a different "feel", and one token removes a special case. |
| P-5 | AMEND | The proposed 42 px offset **does not prevent overlap**: at D2's sizes the current (72 px) and goal (80 px) emblems need ≥ 76 px between centres (36 + 40), plus a gap, and a full pitch would sit on the next family's stop.<br>**Exact change: one emblem, with a division sub-track.**<br>(1) On a same-family climb the stop shows **one** emblem at the goal size (80 px, jade goal ring) with a two-line label: "Epic V ★0 → Epic I ★3" and "Same rank, higher division".<br>(2) Under that stop sits a division sub-track: one 6 px tick per division of the family, 12 px apart, centred under the stop and fitting inside the 84 px pitch. Ticks from the current division to the goal division are jade; the current tick has a `--text-2` ring.<br>(3) A stars-only climb (Mythic tiers) has no sub-track; the label reads "Mythic ★10 → ★25" and the stars delta "+15★" sits in the goal label.<br>(4) The accessible names of both endpoints stay distinct ("Current: Epic V, 0 stars", "Goal: Epic I, 3 stars").<br>(5) Nothing overlaps at 1440, 1024, 768 or in the phone sheet. | It is the only drawing that holds at every D2 size without moving the neighbouring family stops. The sub-track shows the actual distance (divisions), which an offset does not. |
| P-6 | AMEND | Range visible in the label from the catalog ("Stars (0–5)"); hint hidden while an error shows; invalid values excluded from summary and estimate (as proposed). **Defaults differ by side:**<br>- **goal stars default to a visible 0** (reaching the division is the natural goal);<br>- **current stars start empty and required**, and the live estimate waits for them.<br>The phone From row and the "Now" step name the missing field ("Add your current stars") as the first missing group, so the wait is never silent. | Current stars are a fact only the buyer knows. A default 0 enters the price without a deliberate choice, and for anyone above 0 it overstates the climb and the estimate. Goal stars at 0 is the common intent, so defaulting it costs no accuracy. |
| P-7 | AGREE | As proposed: "Follow device" (default) and "Reduce motion"; the setting can only reduce motion and never overrides a device reduce request. | Accessibility (`environment.md` §1). No surface left needs "more motion". |

## 3. Things an agreed item or owner answer requires that the plan drops or misstates

**C-1 · R-020 / R-032 / D5: the hero ladder's initial state is unspecified, and the acceptance would show a price for a climb the visitor didn't choose.**
- **Where:** BT-05.
- **The problem:** the settled moment is "the ladder fills once on first view" (600 ms), which needs a climb to fill. The plan never states the hero's starting climb. Its acceptance says "a price appears only when the estimate API answered for the current pair". With an illustrative preset (for example threejs's Epic V → Legend V), that check would allow a price for a pair the visitor never chose. D5 says "only the visitor's own estimate".
- **Exact correction (add to BT-05's items and acceptance):**
  - "The hero ladder starts with an illustrative climb, Epic V → Legend V, labelled as an example, and fills once on first view."
  - "No estimate request is sent and no price is shown for the illustrative climb. The first estimate is requested only after the visitor sets or changes an endpoint. From then on the price follows R-045 (400 ms debounce, API value, hidden if the API does not answer)."
  - Acceptance: "On first load, the network panel shows zero `POST …/estimate` and the hero shows no price. After choosing a current rank and a goal, one estimate request fires and its figure appears."
  - "Build this climb" carries the visitor's chosen pair, or the illustrative pair if untouched, labelled as such in the configurator's restored-choices notice.

**C-2 · P-5 as proposed fails R-050's agreed requirement ("never overlap").**
- **Where:** BT-03.
- **The problem:** the "Same family" acceptance line ("never overlaps … the drawing follows P-5") cannot pass with the proposed 42 px offset at D2's 72/80 px sizes (see P-5 above).
- **Exact correction:** BT-03's "Same family" acceptance follows my P-5 amendment and adds a measurable check: "the bounding boxes of the two endpoint labels and the emblem do not intersect at 1440, 1024 and 768 (DOM rects), and the sub-track's jade ticks run from the current division to the goal division."

**Minor clarifications, not blocking:**
- **BT-03 Motion line.** "The first view fills over 600 ms once" applies to the configurator only when a climb is restored (draft or hand-off). An empty Goal step has nothing to fill. Suggested wording: "When the Goal step opens with a restored climb, it fills once over 600 ms."
- **§4, step 12 baseline.** Also record the 1024×768 viewport, since P-1 changes that range most.

## Verdict

AGREE to the plan with two required changes:
- **C-1:** specify the hero ladder's illustrative start state, with no estimate or price until the visitor chooses.
- **C-2, with P-5:** replace the 42 px offset with one emblem and a division sub-track, so same-family climbs never overlap.

Two plan-question amendments go with them:
- **P-1:** a bottom estimate bar at 1024–1199 instead of a full-width sticky top card.
- **P-6:** current stars empty and required; goal stars default to 0.

P-2, P-3, P-4 and P-7 are AGREE.
