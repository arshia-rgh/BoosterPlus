# Custom boost rank imagery — RANK198

Date: 26 October 2026. Independent reviewer: `/root/senior_designer`.
Base source: `22571f1`. Scope: custom-boost rank selection, its progression
grouping, rank imagery and representative affected dynamic-form contexts.
The user requested the rank-image treatment of the BoostMLBB calculator and
repeated senior UI/UX review until the changed experience passes.

This review preserves PLAYORA's green/champagne theme, the existing game shell,
catalog answer keys and option values, conditional fields, estimates, quotes,
packages, financial behavior and customer submission flow. It does not approve
new business promises, publication, supplier changes or deployment recovery.

## Design direction — round 0

Reviewed the existing dynamic form, rank-unit helper, selection summary,
responsive styles and current MLBB fixture. Independently inspected the public
custom-rank page at a 1280 × 720 viewport without submitting a request. The
current goal group places rank and stars in adjacent columns, then repeats
that row for the target; rank artwork is absent. The primary agent inspected
the supplied reference calculator, which uses current/target rank crests,
controls and a central direction indicator.

Use two coherent progression cards: current position and target position.
Each card owns its rank and linked star input, with a real selected-rank crest,
an unambiguous textual rank/division recap and the existing native select.
Native controls preserve predictable keyboard and mobile selection. Do not
split catalog divisions into a new answer model, infer prices from artwork or
make a crest the only readable rank label.

Recommended presentation:

- Side-by-side cards when the form's actual available width accommodates both;
  stack current above target on narrow widths. A small decorative direction
  connector follows the layout rather than suggesting horizontal interaction
  on phones.
- Give the target a restrained champagne accent and the current position a
  quiet green accent. Keep surfaces dark, text high contrast and inputs at
  least 44 CSS pixels tall. Use a compact crest/header arrangement rather than
  an oversized decorative panel that pushes the controls far below the fold.
- Preserve full field labels, units, help, errors, required states and native
  focus indicators. The current star help explains a real below-Mythic versus
  Mythic distinction and must remain discoverable at the relevant controls.
- Reserve image dimensions, contain the complete crest without cropping and
  avoid motion. Empty selections use an honest neutral placeholder; missing,
  failed or unknown artwork keeps the rank text and input fully usable.
- MLBB artwork is selected only for qualified MLBB rank labels. Other games,
  renamed/unrecognized ranks, conditional partial groups and package fields
  retain a generic readable treatment. Group by progression-rule relationships
  rather than fixed field names or incidental source order.

## Required rendered acceptance

Review evidence must include the finished application, not only a mockup:

| State/context | Required result |
| --- | --- |
| 1440/1280 desktop; 768 tablet; 390 and 320 phone | Clear current → target sequence, complete crests, no horizontal overflow, clipped controls, overlapping estimate or focus occlusion |
| Empty, partially selected and complete selections | Stable frames, no false rank/price, clear labels and usable choices |
| Low ranks and Mythic/Honor/Glory/Immortal | Correct crest-family mapping, division text intact, correct existing star bounds and help |
| Keyboard and invalid star/progression state | Logical order through each card, visible focus, associated errors, no unexpected scrolling or value reset |
| Long label and enlarged text | Controls and labels remain readable without forced truncation or overlap |
| Image request failure and unknown/non-MLBB rank | Text/select fallback remains complete; no broken-image indicator or invented rank |
| Estimate pending/error/manual review and restored choices | Existing estimate state and customer choices remain truthful and stable |
| Review/edit step, unavailable service and fixed package | No accidental duplicate rank inputs, missing hidden field, or altered selection/submission behavior |

Round 0 verdict: **BLOCKED — implementation and rendered evidence pending.**
The design direction is ready for implementation; this is not a rendered
acceptance pass. Subsequent findings and explicit verdicts will be appended.

## Round 1 — source inspection before rendered evidence

Inspected `rank-goal-fields.tsx`, its stylesheet, the narrow `dynamic-form.tsx`
integration, component cases, browser-scenario source and the artwork
provenance record. The component groups visible rank/star fields through the
existing progression rule, renders the existing Input component and leaves
non-enhanced contexts in the ordinary layout. The rank caption is text;
images are decorative and a failed image falls back without removing the
selection. A changed image source resets the failure state.

Directly inspected Warrior, Honor and Immortal source images. Their full crest
silhouettes are present and visibly distinct. This inspection does not establish
licensing or certify every rank mapping. The primary implementation keeps all
ten source PNGs and a provenance/hash manifest.

Two review targets sent to the implementer, pending rendering rather than
recorded as confirmed defects: inspect 640/760/1051-pixel widths where the
viewport-based pair breakpoint changes, and assess overall card height with
the full authored star help. Requested additional empty/partial,
pending/error/manual and review/edit/unavailable evidence where the isolated
fixture supports it. No rendered pass is claimed at this checkpoint.

### Rendered round 1 — FAIL

Inspected the server-produced viewport and goal-region captures under
`.cache/rank198/front1/screens/`: 1440, 768, 390 and 320 widths, Warrior keyboard
focus, Immortal with an invalid star count, failed images and 390-pixel enlarged
text. The images are recognizable, complete and consistent with the dark
green/champagne card treatment. Fallback symbols leave visible rank names and
controls intact. Four actionable findings remain:

| ID | Severity / reproduction | Observed impact and required outcome |
| --- | --- | --- |
| R198-01 | P2 · `.rank-goal-controls` at 1280/1440; choose Mythical Glory or Immortal | The actual inner field grid remains two columns. Rank selects truncate the chosen name and star help/error becomes a tall narrow text column. The global storefront field-grid rule overrides the intended component rule. Make each card's rank and stars controls full width with stable scoped specificity; preserve labels, help and error associations. Evidence: `ranks-1440.png`, `immortal-goal.png`, `keyboard.png`. |
| R198-02 | P2 · `.rank-goal-card` at 390/768, scroll through current to target | Cards inherit the global catalog-section block margins, producing roughly 120 pixels between the cards around the arrow and excessive top spacing. Reset the component's section margins and keep a compact visual connector, without altering other catalog sections. Evidence: `ranks-390.png`, `ranks-768.png`. |
| R198-03 | P2 · `.rank-goal-heading` at 390 with 200% root text; select Mythical Immortal | The crest and caption stay on one line although too little caption width remains; the name breaks into fragments such as “Mythi / cal / Immo / rtal”. Let the header wrap/stack when its real available width is insufficient, retaining complete readable words and the whole crest. Evidence: `large-text-error-goal.png`. |
| R198-04 | P2 · live estimate at 390 × 900 with 200% root text | The sticky estimate occupies about 550 pixels, most of the viewport. The captured focused target-stars control is visible below it while its label is obscured. The capture helper changes scrolling after focus, so a keyboard-focus failure is not yet independently established; the oversized sticky obstruction is visible. Provide non-sticky behavior when this summary is too tall and verify focused labels/controls without capture-induced scrolling. Evidence: `large-text-error.png`. |

The ordinary mobile full-goal captures also place the sticky estimate over the
current-rank header. Those captures alone do not prove ordinary scrolling is
broken; the group is taller than the viewport and the capture helper centers it.
Next review requires deliberate current-header/target-header captures and real
focus visibility checks rather than classifying this capture placement as a
separate application defect.

The fixture imports the main styles but omits the root's `ui/champagne.css`.
Final visual acceptance needs the runtime-equivalent theme imports, plus the
requested intermediate widths and remaining states. The implementer agrees on
the two confirmed cascade defects and proposes actual-container-width stacking
to remove the viewport breakpoint reversal. No changed source is accepted by
this round until fresh affected renders resolve the findings.

### Rendered round 2 — FAIL, two findings resolved

Inspected `.cache/rank198/front2/screens/ranks-390.png`, `ranks-760.png` and
`ranks-1051.png` against the previous findings. These are actual server fixture
captures at the named widths and 900-pixel height.

- **R198-01 resolved in the reviewed renders.** Each card now gives the rank
  select and star field their own full-width row. Mythical Glory is fully
  readable; the star explanation occupies a readable line length rather than
  the earlier thin column.
- **R198-02 resolved in the reviewed renders.** Inherited card section margins
  are removed. The down arrow sits in a compact gap on 390 and 1051 layouts,
  while 760 fits two cards with a horizontal connector. Stacking follows the
  real goal-container width, so the narrow desktop form can stack even when a
  wider tablet form fits two cards. This is the intended responsive behavior.
- **R198-03 and R198-04 remain open pending round 3 rendered verification.**
  Inspected the pending source changes: the crest header can wrap with a useful
  caption basis, and compact summaries measure their height against the visual
  viewport and become static above 40% of that height. These are appropriate
  targeted remedies, but source inspection is not evidence of their final
  rendered outcome.

Round 2 verdict: **FAIL — R198-03/R198-04 and final state/theme evidence remain.**
No new actionable visual finding was identified in these three captures.

### Rendered round 3 and final keyboard check — PASS

Inspected the final themed captures in `.cache/rank198/front3/screens/`:
`ranks-1440.png`, `ranks-390.png`, `ranks-320.png`, `large-text-error.png`,
`large-text-error-target.png`, `error-390.png`, `manual-390.png`,
`review-step.png`, `edit-restored.png` and `unavailable.png`. Also inspected
`.cache/rank198/front4/screens/keyboard-large-unscrolled.png` after the additional
native-Tab check. The fixture now includes the root champagne stylesheet.

- **R198-03 resolved.** At 390 pixels and 200% root text, the crest sits above
  its caption when needed. “Mythical Immortal” uses complete readable words;
  rank labels, required markers and controls reflow without horizontal
  overflow. The native select may shorten its visible selected value at this
  extreme text size, but the complete selection remains visible immediately
  above it in the caption and available in the native options.
- **R198-04 resolved.** The oversized estimate becomes static, leaving the
  current/target cards unobstructed. The final native-Tab capture shows the
  focused target-stars control and its full label together in the viewport,
  without the capture helper scrolling first. The added browser case asserts
  that the label top and control bottom fit the viewport after Tab to both
  target rank and target stars. Normal-size compact estimates remain readable
  above the cards.
- **R198-01/R198-02 remain resolved.** Desktop and both phone widths retain
  full-width inner controls, complete crest silhouettes, readable help and
  compact direction indicators. Current/target identity is communicated by
  text as well as the restrained green/champagne accents.
- Error, manual-review and unavailable summaries retain the rank selections
  and show plain status copy. The review step does not duplicate rank inputs;
  returning to edit restores the same ranks. Disabled service controls remain
  visibly available for reading but cannot be changed. Earlier failed-image
  renders and the unchanged fallback source retain the complete text controls.

The implementation's server evidence reports 21 distinct browser cases across
320/390/640/760/768/1051/1280/1440-pixel widths and 50 distinct affected component
cases with the corrected failed case and affected reruns passing. The reviewed
round-3 state receipt confirms formatting, types, lint, components and browser
checks completed successfully. This designer review did not run local
application tests, financial actions or production mutations.

Final verdict: **PASS — no remaining actionable findings in this changed
custom-boost rank presentation and affected compact-summary behavior.** All
four round-1 findings are resolved after two implementation/rendered revisions
and a separate final keyboard check. The pass is scoped to the reviewed source,
synthetic application renders and stated checks, not a claim of exhaustive
device coverage or approval of financial/release recovery behavior.

Limits: no physical mobile device, screen-reader session or native mobile
select sheet was manually reviewed. The final synthetic fixture is signed out;
authenticated account creation, customer orders, invoices, payments and
messages were not exercised. Generic/unknown-rank and fixed-package fallbacks
were checked in component/source evidence rather than a separate final manual
browser journey. Rank artwork provenance is recorded separately; this UX
verdict is not a licensing opinion. Existing application and release gates,
including live read-only verification, remain the primary agent's responsibility.

### Shared admin preview follow-up — pending rendered verification

The primary agent identified one additional affected context after the customer
review passed. Source inspection confirms that the catalog's private `Preview`
renders `DynamicForm` at the estimate stage with `previewPath`; the rank-card
enhancement does not exclude that context. The one-column inner control rule,
however, is restricted to `body.storefront-app`, leaving the generic
`.configuration-fields` two-column layout in the administrator portal.

**R198-05 · P2 · admin saved-draft estimate preview / `.rank-goal-controls`:**
Select a service with a rank progression in the private saved-draft preview at
a desktop width above 750 pixels. The source cascade fails to apply the
intended full-width inner rank/star rows. This can recreate the narrow controls
and long help columns corrected for customers. Apply the same bounded control
layout in the admin context and verify the real staff workspace styling in a
server-rendered synthetic preview. No publication or authenticated production
mutation is needed.

The preceding customer-surface PASS remains valid evidence. Overall shared-
component review is **BLOCKED — R198-05 rendered verification pending** until
the administrator preview is reproduced and the narrow correction reviewed.

### Rendered round 4 — shared admin preview PASS

Inspected the final selector, the synthetic fixture using the real `AdminShell`
and `DynamicForm` with a private-preview path, the root/admin/catalog style
imports, the geometry assertions and the successful `front6-state.json` receipt.
The correction applies the same full-width inner rows to storefront and admin
bodies without changing fields, values or preview request behavior.

Visually reviewed `.cache/rank198/front6/screens/staff-ranks-760.png`,
`staff-ranks-1051.png`, `staff-ranks-1440.png` and `ranks-1051.png`. In all three
staff widths the rank selects and star inputs occupy separate full-width rows;
“Mythical Immortal” is fully visible, help has a readable line length, and the
crest/caption/control hierarchy remains clear within the real staff sidebar
and content layout. The 760-pixel layout uses its normal compact staff shell.
The customer 1051-pixel render retains the previously approved stacked cards
and unaffected estimate column. No new scoped visual regression was observed.

**R198-05 resolved.** Four focused browser cases passed: three additional staff
contexts and the affected customer 1051-pixel regression. The implementation's
distinct browser total is now 24; the repeated customer case is not counted as
a new scenario. Format, types and lint passed in the same final server round.
Retain the initial `front5` fixture session/capability failures and the
premature `front5b` run stopped before correction as non-passing attempts.
They are not product qualification evidence and do not replace the final
`front6` receipt.

Final overall verdict: **PASS — no remaining actionable findings in the
custom-boost rank redesign, affected compact-summary behavior and shared admin
saved-draft preview.** R198-01 through R198-05 are resolved. The preceding
physical-device, assistive-technology, synthetic-authentication and financial
testing limits remain unchanged; this is a scoped design approval, not a
production activation or recovery exception.
