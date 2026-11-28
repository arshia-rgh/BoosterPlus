# Implementation plan review: unslop

Reviewed `implementation-plan.md` (draft of 15 November 2026) against `register.md` (final agreed specs, §5) and `owner-answers.md`. Owner answers are treated as final; none are re-argued here (D4 overrides my round-3 objection on R-032.1, and I apply it).

## 1. The plan as a whole

**Verdict: AGREE, subject to the four required changes in §3 and the two plan-question amendments in §2 (P-1, P-5).**

- **Batch order.** Foundations → shared patterns → Climb → configurator → home → hub → product pages → workspace → staff → retirement is the right order. Tokens and the status/date formatters land before any page consumes them. The P0 Climb defects get their interim fix in the pre-step and their full fix in BT-03, before the home hero reuses the ladder. Retirement comes last, so no batch breaks a scene that another page still uses.
- **File ownership.** Clean. A owns motion, scenes and the three check scripts; B owns everything else; shared files have one owner and a handoff route. The I-1 rule that a medallion never changes layout (the 2D emblem is hidden only after the first drawn frame) is exactly what keeps the flat ladder the real design.
- **Acceptance criteria.**
  - Concrete and measurable (sizes, CLS < 0.05, network-panel checks, payload byte-compatibility, no `<canvas>`, no motion on money).
  - Money and status always from API data.
  - Accessibility in every batch.
  - They faithfully carry the register in all but the places listed in §3.
- **Review loop.**
  - All five reviewers per batch, PASS/FAIL per R item with evidence, and three fix rounds before escalation to the owner.
  - Assets pass on placeholders and are re-checked when swapped in.
  - Motion evidence follows the environment rules.
  - This matches how the register was built.
- **Scope discipline.**
  - No generated assets.
  - Retired files kept on disk.
  - Budgets frozen.
  - Backend items isolated to the separate session, each with an honest frontend fallback.

## 2. Plan questions

| P | Response | Position or change | Reason |
|---|---|---|---|
| P-1 | AMEND | Between 1024 and 1199 px, keep the proposal's one-column layout (summary above a full-width ladder at D2's desktop sizes; the 8/4 split returns at 1200), with one change: at these widths the sticky summary becomes a **compact strip of at most 96 px**: the recap "Epic V ★0 → Mythic ★2" left, the champagne estimate and Continue right, "How pricing works" behind its link. It stays sticky at `top: 88px`. The full summary card returns at ≥ 1200. Home hero: stack the ladder under the h1 below 1200, as proposed. | A full summary card stuck above the content at 1024×768 would pin roughly a third of the viewport (header plus card) over the ladder that the visitor is using. A ≤ 96 px strip keeps R-046's rule (estimate and Continue always in view) and D2's sizes without covering the picker. |
| P-2 | AGREE | R-004 governs every list row and card: word plus 8 px dot, 14 px icons on amber and rose only, the pill only in the order-record header (customer, admin, booster). "Status pill" in R-076, R-089, R-090, R-091 and R-093 reads as R-004's word plus dot; words never truncate. | R-004 is the later, cross-cutting closure, and this is the reading every reviewer converged on in round 3. |
| P-3 | AGREE | Keep "Refresh availability & terms" as R-072 specifies; R-013 applies to data-staleness controls. | It re-reads purchase terms before the buyer commits, which is a purchase precondition, not chrome about fetching. |
| P-4 | AGREE | 140 ms with `--ease-out` for every hover, including the R-034 card border and art scale. | One duration family for feedback is the identity rule. 200 ms on a hover reads as lag next to 140 ms everywhere else. |
| P-5 | AMEND | Replace the half-pitch offset. Two emblems 42 px apart at D2 sizes (72 and 80 px) still overlap by about 34 px, so the proposal breaks the requirement it is meant to meet. Instead: for a same-family climb (including Mythic stars-only climbs), the shared family stop shows **one** emblem at goal size (80 px; 64 px at 768). Directly beneath it, a short **sub-track** shows that family's divisions (or the star range for Mythic tiers, in up to 10 equal steps) with two markers, "Now" and "Goal", joined by the jade stretch. Labels under the emblem: "Now: Epic V ★0" and "Goal: Epic I ★4". Each marker has a ≥ 44 px hit area and the same keyboard behaviour as the main stops. No split or diagonal emblem. | It never overlaps at any size, and it shows the real size of a small climb instead of hiding it inside one stop. It uses the same jade-stretch language as the main track, so no new visual idea is needed. |
| P-6 | AGREE | Range in the visible label from the catalog rule ("Stars (0–5)"); the field starts at a visible 0; hint hidden while an error shows; invalid values excluded from the summary and estimate. | A visible 0 lets the live estimate run (R-045). The recap ("Epic V ★0 → Mythic ★2", R-065) states the star count in both the summary and the review dialog, so the default is never silent. |
| P-7 | AGREE | Two options, "Follow device" (default) and "Reduce motion". The setting can only reduce motion and never overrides a device reduce request. | With the scenes retired there is no motion worth forcing on, and the accessibility rule forbids overriding the device. |

## 3. Required corrections (dropped or misstated)

1. **R-079 (payment fill for every order kind).**
   - **What the plan says.** I-5 (§2.5) says "Shop and account orders get a plain status change with a still check mark and no fill". That reads as removing the payment fill for those kinds too.
   - **What is agreed.** The register's final spec says "payment fills the 'Paid' step-track segment over 320 ms **for every order kind**". D9 removes only the *completion* fill.
   - **Correction:**
     - In I-5, change the sentence to "On **completion**, shop and account orders get a plain status change with a still check mark and no fill (D9). The payment fill (320 ms, amount static) applies to every order kind."
     - In BT-08, add an acceptance line: a shop order on its payment view fills its "Paid" segment over 320 ms once, the amount never moves, and its completion shows a still check with no fill.

2. **R-062 (which fields sit on Goal).**
   - **What the plan says.** BT-04 acceptance says "Every field marked `stage: "estimate"` in the catalog is on Goal, and no other field is."
   - **What is agreed.** The rule is that Goal holds every field the estimate **requires** (or that the catalog's price rules require).
   - **Why it matters.** In the MLBB catalog, `stage: "estimate"` also covers optional price modifiers: role, hero, requested win rate, and delivery min/max hours. Moving all of them onto Goal rebuilds the overloaded Goal step that R-062 set out to fix.
   - **Correction to BT-04's field-placement acceptance.** Goal holds:
     - ranks, divisions and stars;
     - play mode;
     - every field that is both `stage: "estimate"` and `required: true` (in MLBB: region and server, as D13's "Where you play").
     Optional estimate-stage preferences (lane and heroes, win rate, completion hours) go on Details. When the visitor changes one, the estimate updates there in the same summary. The Goal estimate is the base for the choices made so far.
     Verification: B lists, per game, which fields land on Goal and why (required flag or price rule), in the batch report.

3. **R-013 against R-006 (the staff "Updated" line).**
   - **The tension.** R-013's final spec specifies a muted 13 px "Updated 2 min ago", which is relative, beside the staff-queue refresh icon. R-006's final spec says relative time appears only in activity and notification feeds and the "Latest update" line, and is absolute "everywhere else, including list 'Updated …' meta". The plan carries both without resolving them.
   - **Correction.** Add a plan question **P-8** with the proposed resolution: R-013's staff-queue staleness line is the single named exception to R-006. It is relative under 1 h ("Updated 2 min ago"), absolute after that ("Updated 09:12"), with the absolute time in `title` and `aria-label`. Also add an acceptance line to BT-02 (it is listed under R-013 but never checked): `/admin/orders`, `/admin/support` and the finance queues show the 16 px refresh icon with the line beside it, and no customer page shows either.

4. **R-073 (an article's own image).**
   - **What the plan says.** BT-07 acceptance checks only that no-image cards are text-led and that "Artwork unavailable" never appears.
   - **What is agreed.** The final spec also requires that "an article supplied with its own image shows it at the card aspect", and that the article-page caption is removed.
   - **Correction.** Add to BT-07's News acceptance:
     - "An article with its own image shows it on its card at the card aspect, with a reserved ratio and no layout shift. The article page shows no image caption."
     - Because the fixture serves no article images, B adds a fixture or test case with one supplied image.

## 4. Smaller notes (no change required)

- BT-03's 390 acceptance could state the From/To row height and the sheet's emblem size (D2 covers only ≥ 768). Suggest 56 px rows and 48 px emblems in a 5×2 sheet grid, with 44 px hit areas.
- BT-05's LCP line ("the h1 or the ladder, not an image") is right. Note that a ladder built from 2D emblem images could itself become an image LCP candidate. The emblems should load with the sprite already cached from the configurator, or carry `fetchpriority="low"`, so the h1 stays the LCP element.
- I confirm my findings are traced correctly. UNSLOP-046's staff wording and doubled status are carried by R-077, which BT-08 lists.
