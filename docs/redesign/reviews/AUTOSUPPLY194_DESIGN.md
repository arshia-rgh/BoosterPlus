# AUTOSUPPLY194 — scoped supplier automation design review

Base: `99ddf08` (PERFORMANCE193). Reviewer: `/root/autosupply_designer`.

Scope: admin Shop products supplier checks, automatic versus staff-required
states, product-editor supplier status, private supplier catalog/editor status,
and public hold presentation through the existing ordering-unavailable state.
No unrelated layout, artwork, purchasing or discount redesign.

Initial review: BLOCKED pending implementation and rendered evidence. Designer
D1–D15 require the broad “Supplier checks” name; separate “Needs attention” and
quiet automatic-state disclosure; truthful last-success/retry dates; separate
release/availability labels; prospective automatic-publication copy for the
approved eight drafts; explicit publication blockers; supplier holds independent
of staff pauses; requirements-review links; honest provider-error wording;
“Sync now” with an explanation that it may apply automatic updates; unchanged
manual new-offer discovery; recent automatic activity; preserved fixed-price
comparisons; and the existing public unavailable wording.

The implementation follows those decisions. The rendered rounds below record
qualification and remaining findings. Synthetic price-sync fixtures cover 320,
390, 768 and 1440px, automatic
waiting/hold/recovery/paused/review states, long titles, keyboard sync, existing
stale acknowledgement/focus behavior, catalog and editor status. Actual results,
findings, corrections and the final reviewer verdict will be recorded here.


## Rendered round 1 — FAIL

The evidence set contained 25 synthetic captures. The reviewer directly inspected
11: `automation-{320,390,768,1440}.png`, `automation-editor.png`,
`automation-catalog.png`, `conflict.png`, `state-failed.png`, `state-error.png`,
`quiet-open.png` and `state-fresh.png`, plus the related source. The supplied
21 scoped Playwright cases passed, including keyboard/a11y evidence; the reviewer
did not run application tests or access live data.

- A194-R1-01 (P2): Sync now and Reload status looked equally primary. Use
  native button variants to make Reload status visibly secondary.
- A194-R1-02 (P2): publication blockers linked to the supplier catalog despite
  asking staff to review the saved draft. Link to the product Publication section.
- A194-R1-03 (P2): quiet automatic holds disappeared from product rows. Add
  waiting/held/recovering badges while preserving staff-paused state.
- A194-R1-04 (P3): Details help incorrectly implied a mandatory manual publish
  click. Describe an approved publication.
- A194-R1-05 (P2 qualification): fix synthetic recovering availability, draft
  lifecycle and15-minute timestamps; include unknown, partial-failure and
  archived states for meaningful rendered evidence.

Corrections were submitted for round 2. The
reviewer confirmed responsive wrapping, separation of attention/automatic
states, fixed-price comparisons, staff-pause copy, publication history and
stale-acknowledgement presentation.

## Rendered round 2 — FAIL, one remaining finding (25 October 2026)

Reviewer: `/root/autosupply_designer`, continuing the independent review.
Directly inspected all 12 captures under `.cache/autosupply194/ui2/`:

- `automation-{320,390,768,1440}.png` and
  `mixed-{320,390,768,1440}.png`: narrow phone, phone, tablet and desktop widths.
- `automation-editor.png`, `automation-catalog.png`, `automation-partial.png`
  and `automation-archived.png`: 390px phone width.

Source review covered `price-alerts.tsx`, `automation-status.tsx`,
`price-format.ts`, `list.tsx`, `fields.tsx`, the existing editor/RecordShell
section handling, the staff summary/read mapping and the fixture/spec changes.
Read `.cache/autosupply194/front6-browser.log` (11 passed) and
`front6-components.log` (4 files, 25 cases passed). These are supplied server
results; no reviewer-run application tests or live browser actions occurred.
Unchanged conflict, failure, quiet and fresh states retain the round-1 evidence.

Verified fixes:

- A194-R1-01 resolved: Reload status is visibly secondary beside Sync now at
  every reviewed width, with no clipping or action overlap.
- A194-R1-02 resolved: Review publication targets the same product with
  `?section=publication`, which RecordShell recognizes; Review requirements
  retains its supplier-catalog destination. The redundant Open product action
  is absent from the publication-blocker card.
- A194-R1-03 resolved: product rows show Waiting for release, Supplier hold or
  Confirming availability independently of publication state. Paused by staff
  remains explicit. Attention badges retain their stronger visual priority.
- A194-R1-04 resolved: Details now says an approved revision is published,
  consistent with the automatic-publication notice above it.
- A194-R1-05 corrected for recovery availability, draft lifecycle, cadence,
  explicit unknown release status and partial-check failure. The archived
  capture exposed the remaining issue below.

Remaining finding **A194-R2-01 (P2)**: in the archived product editor at 390px
(`automation-archived.png`, `.price-editor .supplier-status`), the notice says
“Archived. Automatic supplier updates are stopped.” but immediately promises a
future “Next retry”. Reproduction: render an archived review with a historical
queued retry timestamp. Staff cannot tell whether the archive stopped checks.
Required outcome: suppress future retry information for archived products while
retaining the dated last successful check. Confirm the corrected archived
render; no unrelated redesign or broad rerun is required.

Evidence limits: static synthetic captures plus source and supplied server
interaction/accessibility results; no live/private data, real purchase,
publication or message action. No new motion behavior was introduced. This
review assesses presentation and affected navigation, not backend financial
correctness, deployment qualification or production behavior.

## Rendered round 3 — PASS (25 October 2026)

Final verdict: **PASS — no remaining actionable findings in this scope**.
Reviewer: `/root/autosupply_designer`. Findings A194-R1-01 through A194-R1-05
and A194-R2-01 are resolved; both earlier FAIL rounds and their evidence remain
above.

This final round was limited to A194-R2-01. Directly inspected
`.cache/autosupply194/ui3/automation-archived.png` at 390px width with original
image detail. The archived notice clearly states that automatic updates have
stopped, retains the last successful check date, and shows no future retry.
The content reflows cleanly without a gap or clipping. Source confirms both
the UI guard for archived state and the read-view omission for archived or
replaced releases. Current staff-paused releases retain check information.

Read `.cache/autosupply194/front7-browser.log`: the one targeted partial/archived
browser case passed. Read `backend8-unit.log` and the corresponding
`supplier_automation_test.go` assertion that keeps last-success history,
omits the obsolete upcoming retry, and preserves checks for a current paused
listing. The unchanged partial capture was not re-reviewed; its round-2
evidence remains applicable. The unchanged public ordering-unavailable
presentation has no new UI design in this change; its functional qualification
is handled separately by the implementing agent.

The evidence limits recorded for round 2 still apply. This is the independent
design-gate verdict, not deployment approval or a claim about live supplier
behavior. Only this review document was edited by the reviewer.
