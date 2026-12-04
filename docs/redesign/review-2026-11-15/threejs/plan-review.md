# threejs: review of the implementation plan (15 November 2026)

Reviewed `implementation-plan.md` (draft of 15 November, with the owner's answers applied) against `register.md`, `owner-answers.md` and `environment.md` §1, through the `threejs-*` skills (scene, html, interaction, accessibility, performance, testing, deployment). Owner answers are taken as final.

**Verdict: AGREE with required changes.** The plan is faithful to the register and the owner's answers in structure, batch order, ownership and review loop. Seven changes are required before the batches they touch start (§3 below): two in BT-10b (the review switch is not buildable as written, and the scene budget would fail the review build), one in the money check (it would fail by design on a correct goal change), P-5 (the proposed offset overlaps), the pre-step's acceptance (wrong order of steps), BT-10's dependency list, and I-1's motion gate.

## 1. The plan as a whole

| Area | Verdict | Notes |
|---|---|---|
| Batch order | AGREE | Foundations → patterns → Ladder (P0/P1) → configurator → home → hub → product pages → workspace → staff → retirement is right: the two P0 items (R-042, R-047) land in BT-03, before any page reuses the ladder, and retirement waits until every `Stage` user is gone. One dependency is missing (correction C-6). |
| File ownership | AGREE | A owns scenes, motion and the scripts; B owns pages and tokens; shared files have a single owner; I-1 to I-6 are well defined. One handoff is missing for BT-10b: the review build flag needs `vite.config.ts` (B) and `check-scene-budget.mjs` (A) to agree (C-1, C-2). |
| Acceptance criteria | AGREE with corrections | Measurable and mostly correct. Corrections in C-3 (money check), C-4 (P-5 geometry), C-5 (pre-step order). Add a tolerance to the pixel-for-pixel overlay (C-7). |
| Review loop | AGREE | Five reviewers per batch, PASS/FAIL per R item with evidence, three rounds, then the owner. Motion evidence rules follow `environment.md` §9–§10. Keep the requirement that a medallion pass is judged only with the four §6 checks recorded and the renderer string. |
| Owner answers | AGREE | D1–D13, assets 1–8 and OA-1 to OA-4 are applied where they belong (§7.1 table matches `owner-answers.md`). D11 and D12 correctly apply to nothing. |
| §6.1 needs-backend | AGREE | The four items match the owner's backend authorisation; fallbacks never invent product names. |

## 2. Plan questions P-1 to P-7

| P | Answer | Position or change | Reason |
|---|---|---|---|
| P-1 | AMEND | Keep the proposed one-column layout at 1024–1199 with D2's desktop sizes on the full-width track, but make the sticky estimate there a **compact summary row**, not the full card: one line, ≤ 72 px tall, estimate (champagne, tabular) + "Continue" (D1 behaviour), full content width, `position: sticky; top: 88px`. The full summary card and the 8/4 split return from 1200. The home hero stacks the ladder under the h1 below 1200, as proposed. | At 1024×768 a full summary card (≈ 180–220 px) stuck under an 88 px header leaves under 470 px for the ladder and the steppers below it; the compact row keeps R-046's rule (the estimate summary is the one sticky element at ≥ 1024) and D2's sizes without eating a third of the viewport. |
| P-2 | AGREE | R-004 governs every list row and card: word + 8 px dot, 14 px icons only on amber and rose; one pill only in record headers; status words never truncate. | R-004 is the cross-cutting closure and is later than those items. |
| P-3 | AGREE | Keep "Refresh availability & terms" (R-072) as a purchase-precondition action. | It re-reads terms before a commitment; it is not a staleness control. |
| P-4 | AGREE | 140 ms `--dur-hover` with `--ease-out` for every hover, including the R-034 border and 1.03 art scale. | One hover timing product-wide, within the 120–160 ms identity rule. |
| P-5 | AMEND | **The proposed 42 px offset overlaps.** With current 72 px and goal 80 px, two centres need ≥ (72 + 80) / 2 + 8 = 84 px apart, and a full-pitch offset would collide with the next family's stop (56 px at the next station). Replace with: for a same-family or stars-only climb, draw **one endpoint emblem at goal size (80 px) on the family stop**, ringed jade, with the two-part label "Epic V ★0 → Epic I ★2" (or "Mythic ★3 → Mythic ★10, +7★") and a **division mini-track** under the label: one 4 px tick per division of that family (none for star-only families), filled jade from the current to the goal division. Both values remain readable as text; nothing overlaps at any D2 size. At 768 the same rule with 64 px. | Geometry: at the D2 pitch there is no horizontal room for two endpoints on one stop. One emblem plus an explicit label and a division tick row says the same thing without overlap. This matches the intent of taste's merged drawing without the diagonal split, which is hard to read at 64 px. |
| P-6 | AGREE | Range visible in the label from the catalog rule ("Stars (0–5)"), visible default 0, hint hidden while an error shows, invalid values excluded from summary and estimate. | A visible 0 is a deliberate, readable value the buyer sees in the label, the field and the summary ("★0"); waiting for an untouched field is the reason R-045 users saw no estimate. |
| P-7 | AGREE | Two options, "Follow device" (default) and "Reduce motion"; the setting can only reduce; it never overrides a device `prefers-reduced-motion: reduce`. | Accessibility rule in `environment.md` §1. |

## 3. Required corrections (item, exact change)

**C-1 · BT-10b, the review-only switch is not buildable as written (OA-2, R-018).**
`import.meta.env.DEV` is false in every production build, and the review servers run production builds (`frontend/server.mjs`, `NODE_ENV=production`), so a DEV-gated prototype could never be shown there; a runtime query switch (for example `?medallions=1`) would ship prototype code in production. Replace the example with:
- a **build-time** flag `VITE_REVIEW_MEDALLIONS=1`, read once as `const reviewMedallions = import.meta.env.VITE_REVIEW_MEDALLIONS === "1"` in `app/catalog/medallion-slot.tsx`, guarding the only dynamic `import()` of the prototype module, so Vite removes the prototype and three.js from builds without the flag;
- the review build is made **in a separate copy of `frontend/`** (a git worktree or a copied folder), never in the main checkout, because React Router writes to the fixed `build/storefront` directory and would overwrite the build the other reviewers are using;
- the parent serves that review build on its own port (for example 5305) with `NODE_ENV=production`; implementers do not start servers;
- inside the review build, a **runtime** toggle (`localStorage["playora.review.medallions"] = "off"|"on"`) switches the medallions off and on, so the flat and 3D halves of each pair come from the same build, same fixture state and same layout;
- handoff entry: `vite.config.ts` (B) passes the flag through unchanged; no other config change.

**C-2 · BT-10a / BT-10b, the retargeted scene budget would fail the review build.**
After BT-10a the scene budget asserts "no storefront route chunk contains three.js". The C-1 review build contains three.js by design and would fail `npm run build`. Add to BT-10a's OA-1 (c) work: `check-scene-budget.mjs` reads `VITE_REVIEW_MEDALLIONS`; without it, it asserts no three.js anywhere (unchanged); with it, it asserts three.js ≤ 130 KB gz, that three.js appears only in the medallion chunk, and that the prototype adds no other route chunk. `--boundary` (admin and booster) is unchanged in both modes. Add to BT-10b step 1 acceptance: "`npm run build` without the flag passes the no-three.js assertion, and a byte-identical comparison of `build/storefront/client/assets` file names shows no prototype or three.js chunk."

**C-3 · §4 note 3, money check, "fails on any changed frame" would fail a correct goal change (OA-1 (a), R-042, R-079).**
After a goal change the estimate legitimately changes value (a new API response). A zero-changed-frame rule across a goal change fails by design. Replace the rule with: (a) during the first-view fill, a change fill and a step-track fill, the money element is pixel-identical across frames (unchanged tolerance); (b) after a goal change the money element shows only the old value, the "Updating…" skeleton at the same height, or the new API value, with **no intermediate rendered value** (no count-up) and no transition or transform on it (assert `getAnimations()` is empty on the money element and its ancestors up to the card); (c) viewports, cadence and tolerance unchanged.

**C-4 · P-5 / BT-03 acceptance "Same family".** As P-5 above: replace "offset by one pitch-half (42 px)" with the single-emblem drawing, and change the acceptance line to: "Epic V → Epic I shows one 80 px emblem on the Epic stop, the label 'Epic V ★0 → Epic I ★0', and a five-tick division track filled from V to I; nothing overlaps (bounding boxes of all emblems and labels disjoint)."

**C-5 · Pre-step acceptance has the steps in the wrong order (R-042).**
"Choose current Mythical Glory, then target Mythic" cannot reproduce the bug: with Mythical Glory current, Mythic is already disabled. The bug needs the target first. Replace with: "Choose current Epic, target Mythic, then change current to Mythical Glory. The Mythic target card is now disabled (it is no longer exempt because it is checked), the summary does not read 'From Mythical Glory to Mythic', and pressing Continue does not advance."

**C-6 · BT-10 dependencies omit BT-06.**
BT-06 removes the `Stage` imports from `app/catalog/game-shell.tsx` (hub portal) and the boosting list. BT-10a retires the portal scene. Change "Depends on: BT-03, BT-05, BT-07 and BT-08" to "Depends on: BT-03, BT-05, BT-06, BT-07 and BT-08".

**C-7 · I-1 and BT-10b acceptance details.**
- I-1: the slot also renders nothing when the Preferences motion setting is "Reduce motion" (`html[data-motion="reduce"]`), not only under the device setting, so P-7's setting governs the medallions like every other motion. Add "or `html[data-motion="reduce"]`" to the I-1 condition list.
- BT-10b step 1 acceptance "matches the 2D layout pixel for pixel outside the two endpoint boxes": add the tolerance "≤ 0.1% of pixels differ, none by more than ΔE 2", because text antialiasing differs between captures even with identical layout.
- BT-10b "Recording": the built-in browser has no screen recorder. Specify: Playwright `recordVideo` in headless Chromium on the real GPU (the `environment.md` §10 checks recorded), 1440×900 DPR 2, one clip per surface for flat and 3D, plus a frame-time trace of the ≤ 360 ms turn (`requestAnimationFrame` deltas and canvas draw count), with the no-WebGL flat version as the control, as done in this review's motion pass.

## 4. BT-10b: is the prototype sound and buildable?

**Sound: yes**, with C-1 and C-2.
- A procedural coin (cylinder, radius 0.5, depth 0.16, bevelled rim) faced with the licensed sprite cell (176 px source; the 80 px endpoint at DPR 2 needs 160 px, so the source is sufficient until asset 1's re-export arrives) and lit by `RoomEnvironment` through `PMREMGenerator` is a fair stand-in for the owner's decision. It shows what 3D adds (a lit rim, a 180° turn on change) without commissioning anything, and nothing is generated or downloaded.
- Required implementation details for an honest comparison: transparent canvas (`alpha: true`) inside the endpoint box, `toneMapping` and `outputColorSpace` matching the sprite's sRGB look so the face colour is identical to the flat emblem at rest; orthographic or narrow-FOV (≤ 20°) camera so the coin face is not distorted; render on demand only (no idle loop); DPR capped at 2; one shared renderer for both endpoints (two scissor viewports or one canvas spanning both boxes), not two contexts.
- The side-by-side states listed (home Epic V → Legend V; configurator valid, long and invalid; package `epic_to_legend`) are the right ones: the long climb and the invalid state show whether the medallions stay legible next to the amber ring and hatch.

**Buildable on the review servers: yes, but only as specified in C-1**: a flag-built copy served by the parent on its own port. As written (`import.meta.env.DEV`), it is not buildable there, and a runtime switch in the shared production build would ship prototype code. The `--boundary` check keeps admin and booster clean in both builds.

## 5. Final line

AGREE, subject to C-1 to C-7 and the P-1 and P-5 amendments above. Required changes: C-1 (BT-10b build flag in a separate copy, served on its own port, runtime toggle inside), C-2 (scene budget flag-aware), C-3 (money check rule for legitimate estimate changes), C-4 / P-5 (single-emblem same-family drawing), C-5 (pre-step order), C-6 (BT-10 depends on BT-06), C-7 (I-1 reduce-motion gate, overlay tolerance, recording method), P-1 (compact sticky summary row at 1024–1199).
