# Three.js implementation reviews — 13 November 2026

Independent reviewers of the local implementation (`THREEJS_IMPL_2026-11-13.md`). Each reviewer reported only; the implementer (main session and two implementation forks) fixed; the same reviewer re-verified until an explicit scoped PASS. Failed rounds are kept. A review of the specification (`THREEJS_SPEC_2026-11-13.md`) is not a pass for this implementation.

## Senior software engineer — commerce boundaries, state derivation, CSP, lifecycle

| Round | Verdict | Findings |
|---|---|---|
| 1 | **FAIL** | Majors: (1) Skip removal dropped focus to `<body>` (status callback ran before the commit removing the button); (2) hub-to-hub client navigation kept the previous game's plates (unkeyed hub stage) and released depth by the wrong key; (3) a scene build error left a blank stage over a hidden poster (errors resolved `ready`); (4) Pause/Off/downgrade failed open when Web Storage throws. 10 Minors (host activation races and re-entrancy, post-dispose builds, context restore without PMREM rebuild, downgrade staging, long-task watch scope, moment edge cases, duplicate GETs, home Climb plinth clicks, budget-script false passes, non-preview visible changes, small items). Confirmed correct: §14.6 imports, no pricing in scenes, exact §10.2 table, played-flag hashing/fail-closed, Climb handoff, SSR/hydration, CSP, aria-hidden structure, one renderer per document. |
| 2 | **FAIL** | Majors 2–4 and the changed Minors verified fixed. New Major: the Skip handoff effect depended on an unmemoized `focusTarget`, so later re-renders could steal focus. New Minors: context restore replayed moments/entrances; a disposed early return left `ready` unsettled; moment/ascent builds lacked the disposed guard. |
| 3 | **PASS** | Focus handoff consumed once through refs; restore forces moments final and entrances off; `ready` settles on dispose; guards in all four scenes. Remaining notes (Minor, fail-safe): a restore during an in-flight activation leaves that stage as poster for the host's life; double dispose on host disposal (cleared afterwards). |

Not changed by decision (recorded): moment flag claimed at mount, revision-bump removal (fail-safe), duplicate refund/case GETs, posters visible in non-preview builds (no deployment authorized), shared halo opacity, `:disabled` matching.

## Senior UI/UX designer — rendered design gate (`DESIGN_CHANGE_GATE.md`)

| Round | Verdict | Findings |
|---|---|---|
| 1 | **FAIL** | Blocker B1: the story stage was not sticky in the production CSS order. Majors: M1 K1 plate stayed dark; M2 foreground objects clipped by the stage rectangle; M3 Ascent camera framed the whole stair, not the span; M4 phone/tablet posters upscaled and cropped; M5 poster ↔ canvas jumps (story/handoff aspect, hero composition swap — owner decision); M6 hub and hero showed too little of the game; M7 crystals overexposed; M8 footer control and Climb selects unstyled (contrast). 9 Minors incl. Pause before its content in tab order, select overflow at 1024, silent inspect clamp, ascent token overlap/floating marker, small moment payoff, large K6 O, terrace edge, steps squeezed at 1024; observation: violet light in the existing Accounts service art. |
| 2 | **FAIL** | B1, M1–M8 and the touched Minors resolved. Remaining Major M3b: the home story's K5 did not re-frame to the selected span at ≥ 1024. New Minor: hero order flipped at 768–1023 after the DOM-order fix. |
| 3 | **PASS** | K5 fits current + target with a 12% margin on every selection; scrolled through-pass routes through the opening's centre; static K5 poster matches; 768 hero order restored. Left open as recorded: small phone chapter posters, lock hairline (deviation 2), violet in existing Accounts art, hero poster owner decision. |

## Performance and accessibility (WCAG 2.2 AA)

| Round | Verdict | Findings |
|---|---|---|
| 1 | **FAIL** | Majors: footer SegmentedControl unstyled in the storefront (axe colour-contrast ×3, 2.69:1, no visible selected state); shop inspect buttons unmounted when the stage left the live election, dropping focus. Minors: Pause before content, ambient ~22 fps with rAF every vsync, extra rAF downgrade rule from Full, software GL chose Full before falling back, uncounted ~2.6 KB gz on every storefront route (+~3.6 KB on game-shell routes), measurement gaps, startup variance, phone LCP (pre-existing), moments not exercised live, atlas at 98.7% of budget. Passed: all bundle budgets, per-route scene bytes, frames, demand rendering, lifecycle, fallbacks, context loss, no-JS posters, focus not obscured, 320 px / 200% zoom, no flashing, axe clean with scenes off. |
| 2 | **PASS** | Both Majors fixed (axe 0 violations in 30 runs; focus kept while scrolling). Ambient renders 30–31 fps then stops after ~19 s (rAF still wakes ~53/s while ambient runs — Minor); Full→Light uses cost only; SwiftShader → Static with no Three.js bytes; INP for 20 rank-card taps ≤ 136 ms (scenes off: up to 400 ms). Startup yielding unverified under heavy machine load (phone emulation 294–706 ms vs 350 ms target) — open. |

## Implementation forks

Fork A (Rank Ascent: configurator, boosting-list preview, package stage, climb geometry, Climb handoff) and Fork B (shop item stage, confirmation moments, moment/item posters) implemented their parts and each fix round for their surfaces; their checks are summarized in the implementation record.

## Revision reviews ("Your next rank, made tangible" and the owner's art selection)

The rounds above reviewed the first, portal design. The revision was reviewed again by the same three reviewers. Each round is kept as the reviewer reported it.

### Round 1 (valley design, MLBB key art) — all three FAIL

**Senior UI/UX designer: FAIL, 9 Majors.**
- M1: the depth cut-out dropped the marksman's ponytail and cape, so she changed when the canvas faded in.
- M2: the near-band fill read as a smeared ghost.
- M3: the Handoff repeated the Boosting composition, with small dark rank objects.
- M4: the camera moved while the payment text was on screen.
- M5: the token floor was missed on long climbs.
- M6: the boosting list's default whole-stair preview was too small.
- M7: the moments clipped the character, and the completed route read as floating dashes.
- M8: the phone hub crop regressed against S0.
- M9: the 3D objects (rock, frames, slab, monoliths) fell short of the art.
- Minors: a T1 double exposure, transitions grazing the monoliths, marker placement, floor streaks, configurator clipping, and an imperceptible hero ambient.

**Senior software engineer: FAIL, 1 Major.**
- M1: families arriving during the story build were dropped, so the route never built.
- Minors: a flaky moment test, stale pick state after leaving the Climb, hub edge margin, context restore during a build, a document-lifetime "shown once" map, root-bundle growth from `ascent-slot` importing the catalog model, boundary evidence older than the last edits, and lifecycle coverage gaps.
- Verified correct: every commerce gate, the cancellation-before-host-import order, `ready` settling, cache release, CSP (0 violations), and the DFG exception.

**Performance and accessibility: FAIL, 1 Major.**
- MAJOR-1: phone home LCP was +1.1 s, because chapter posters, new route JS and the catalog read competed with the LCP image.
- Minors: the rank sprite loaded where it was hidden; the 1536 px Full plate; ambient rAF waking twice per drawn frame.
- Passed: all budgets, frames, demand rendering, Pause, axe (0 violations in 16 runs), keyboard paths, inspect buttons, reduced motion, forced colours, and 320 px / 200% zoom.

**Fixes.**
- The engineering Major and Minors 1, 2 and 6, verified with the reviewer's own race probe.
- The phone LCP deferrals.
- The phone hub framing.
- The Handoff reworked into a distinct frame.
- No camera motion during the payment text.
- The token floor.
- Before round 2, the owner replaced the art and the frame objects (spec §R, "Owner art selection"). That supersedes M1, M2, M3, M5, M7 and M9 by design, and they are re-checked in round 2.

## Skill decisions, generated pictures and upscale — round 1 (14 November 2026)

Three independent reviewers against `THREEJS_SKILL_DECISIONS_2026-11-13.md`, DESIGN Direction C and spec §13/§15. All three: **FAIL**. Kept as evidence; probes and screenshots in the session scratchpad (`rv/`, `probe/`, `rev-pa/`).

- **Rendered design — FAIL** (4 major, 7 minor). Major: flights read as muddy double exposures with nested layer panels, stair-stepped cut-outs and a mist wash; the phone/Static Climb poster overlapped the two emblems on one-rank climbs; the configurator letterboxed the picture and showed its edges; no automated overlap check. Minor: Climb/Buying headings not display size; Boosting emblems ≈ 85 px against ≈ 56–64 px; coin/face inconsistency on the foot emblem; gems rising from behind the lid, flat; chapter commit before the picture moves; progress bar wrapping at 1024; boosting-list caption detached. Passes recorded: colour rules, text never moving, hero heading and rows, reduced motion, phone home, list, Handoff approach, moments, story layout.
- **Engineering — FAIL** (2 blockers, 2 major, 5 minor). Blockers: an 88-unit camera flight with the payment text on screen after a jump; the reduced-motion story gliding 8 s onto a blank stage. Major: the configurator dropping a rank change made while it loads; mist planes painted under the pictures (and the portal rim at order 0). Minor: route face materials leaking on unload, no window hysteresis, minimum width checked once, gem halos z-fighting the far layer, soft portal cap. Passes: types, lint, 763 tests, lifecycle, boundary, no backend change, CSP, resource release order.
- **Performance/accessibility — FAIL** (4 major, 5 minor). Major: Full GPU memory 131–134 MB with the hero's views held while the story runs; Light keeping two service views (60.8 MB); about 0.9 s of motion after the payment text appears; the home full scroll over 635 KB with a hidden poster loading the 92 KB rank sprite. Minor: the measurement regex missing three.core and world chunks; ImageBitmaps held twice; "Skip the story" landing on an unnamed element; current chapter shown by colour only; 19 px progress links. Passes: keyboard path, focus rings, focus not obscured, Climb selects with a polite live line, phone without WebGL, reduced motion, Pause, aria-hidden canvases and posters, frame times.

Every finding was addressed (`THREEJS_IMPL_2026-11-13.md`, "Review round 1 fixes"); round 2 follows.

## Skill decisions — round 2 (14 November 2026)

- **Performance/accessibility — PASS.** All nine round 1 findings verified fixed: Full GPU peak 87.9 MB (hero + story), Light 37.8 MB; zero changed frames once the payment text appears in five wheel runs at 1440 and 1024; home desktop scene bytes 599,887–607,087 (≤ 635 K); measurement regex corrected; ImageBitmaps closed; skip target named; current chapter underlined and bold; 24 px targets. Notes (non-blocking): Light briefly holds two service views during a fast crossfade; warm hover frames rose (CPU p95 up to 8.6 ms, single frames 24 ms, no long animation frames); no Pause control on the home page since nothing loops; the Boosting ember burst seemed shorter.
- **Rendered design — FAIL** (2 major, 1 minor). Eight round 1 findings fixed, the double exposure gone. Major: each chapter reached rest only when its heading was past ≈ 25% of the viewport (the heading-based commit plus a flight over 35% of the chapter span); nearer layers still showed their own edges inside the frame on the approach (stencil clipping keeps them inside the frame but not flush with it). Minor: progress labels lost the space after the number ("01Boosting").
- **Engineering — FAIL** (2 major). All nine round 1 findings verified fixed. Major: the hero/hub crossfade lost the guardian (both pictures shared paint orders, so the second far layer overwrote the stencil before the first picture's mid/near drew); changing the Climb target with the payment text on screen animated the Handoff emblems.

Fixed (`THREEJS_IMPL_2026-11-13.md`, "Review round 2 fixes"); round 3 follows.

## Skill decisions — round 3 (14 November 2026): all PASS

- **Rendered design — PASS.** Pictures at rest by the time the heading is at 43–48%; approaching pictures arrive flat and clean in their own frame; "01 Boosting" restored; no major regression. Three minor items (progress bar wrapping at 1024 after the label gap, the underline split under number and label; torn cut-out fragments in a ~2% band as the camera left the first picture at 1024; emblems sliding in just before rest) were then fixed and checked on screen: the bar is one line at 1024 with the underline on the label only; a picture being left now fades as a whole once the camera passes its rest point; emblems fade in only as the picture settles.
- **Engineering — PASS.** Crossfade keeps the guardian (stencil and no-stencil frames match at 0.02× clock); a Climb target change with the payment text visible swaps once and holds; types, lint, 766 targeted tests, lifecycle, money check, budget boundary, no backend changes. Caveat noted: two files were reformatted (Prettier only) seconds after a build started.
- **Performance/accessibility — PASS.** Story-scroll CPU+GPU p95 0.6–1.8 ms with no long animation frames; Full 87.9 MB / Light 37.8 MB; zero changed frames after the payment text appears, and one in-place swap on a target change; home scene bytes 600,037; the Boosting ember burst now plays while the chapter is read; keyboard, reduced motion and phone unchanged.

Final verification after the minor fixes (same day): Prettier, typecheck (three apps), ESLint, Stylelint, 361 Vitest files / 2,494 tests, 26 server tests, normal and preview builds, scene budgets and the admin/booster boundary, `check-scene-lifecycle.mjs` and `check-scene-money.mjs` on the preview build — all passed. Not covered: physical devices, WebKit, Firefox, forced colours.
