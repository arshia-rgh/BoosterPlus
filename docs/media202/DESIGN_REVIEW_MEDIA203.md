# MEDIA203 — sell dialog inline required-field errors: senior UI/UX design review (source level)

Reviewer: independent senior UI/UX designer (MEDIA202 UX author and reviewer). Date: 29 October 2026.
Gate: `docs/redesign/DESIGN_CHANGE_GATE.md`.

## Scope

- **Owner request:** when a required answer is empty or wrong in “Sell your account”, show a small, clear red note right at the field and move focus to that field.
- **Changed files:**
  - `frontend/app/submissions/sell-dialog.tsx` (`validateAccount`): adds a “This field is required.” issue for every visible required or `required_when` intake field that has no answer.
  - `frontend/app/submissions/sell.css`: dialog-scoped `.field-error` styling and an invalid-control border and ring.
- **Evidence:** the source diff only. Rendered captures will follow from the server run and are listed below.

## Current verdict (round 2): **PASS — no remaining actionable findings in this scope** (see “Round 2” below)

## Round 1 verdict: **FAIL — findings** (one medium, one low)

The approach is right:
- It reuses the shared `FieldValidation` context, the existing `.field-error` note with `aria-describedby`/`aria-invalid`, first-invalid focus and the top summary.
- It does not save and stays on Account.

The required change is narrow and is in the CSS selector.

## Decisions on the questions asked

| Question | Decision |
|---|---|
| Copy “This field is required.” | **Accepted.** It is short, plain, and identical to the server message, so client and server feedback read the same. The label already shows “(required)”, but the note is the actionable state, so the repetition is acceptable. Optional, not required: “Choose an option.” for select/radio fields. |
| Placement | **Accepted.** The note sits under the control, after any help line. This follows the site-wide FORMS172 order (label → control → help → error, S-02) used by every other form, and the dialog’s help lines are one short sentence, so the note stays visually attached. Do not move it above the control for this dialog only. |
| Colour and size | **Accepted.** `#ffb7b1` at 0.875 rem with line-height 1.4 matches the design-system `--danger` token, the MEDIA202 slot errors (R1-07) and `.ui-field .field-error`. Contrast on the `#10281f` dialog surface is well above 4.5:1. The 0.3 rem top margin is acceptable if the rendered gap to the help line or control is no more than about 0.8 rem (see the rendered states). |
| Red outline on invalid text inputs, selects and textareas | **Accepted.** A danger border plus a 1 px danger ring is distinct from the green focus outline (2 px, offset 3 px), so a focused invalid field shows both without ambiguity. |

## Findings

### M203-01 (M) — The red ring also lands on every radio and checkbox option
- **Where:** `sell.css`, the new rule `.sell-dialog .sell-step-panel :is(input, select, textarea)[aria-invalid="true"]`.
- **Cause:** `catalog/choice-input.tsx` sets `aria-invalid` on every option `<input type="radio|checkbox">` (and on the choice search box). The new rule therefore paints a 1 px danger box-shadow, and a border colour that is ignored, on each native radio and checkbox. In Chromium that renders as a red square around each round radio and a doubled edge on each checkbox. A missing 6-option radio question would show six red boxes.
- **Convention broken:** the site styles field controls with `input:not([type="radio"]):not([type="checkbox"])` everywhere (`ui/forms.css`, `ui/workspace.css`, `styles.css`, `experience.css`).
- **Required outcome:**
  - Limit the ring and border to text-like controls: `:is(input:not([type="radio"]):not([type="checkbox"]):not([type="file"]), select, textarea)[aria-invalid="true"]`.
  - Choice groups rely on the red note under the group. Do not add per-option rings.
  - The choice search input may keep the ring.

### M203-02 (L) — Issues for fields that become hidden are not cleared
- **Where:** `validateAccount` adds issues only for visible fields. After a failed Continue, changing a parent answer can hide a dependent field (`visible_when`), or make it no longer required (`required_when`). Its issue then stays in the top summary, pointing at a field that is no longer rendered, until the next Continue.
- **Required outcome:** when answers change, drop issues whose field is no longer visible, or no longer required with no answer. Re-running the same visibility and required checks against the current issues is enough. The summary must never list a problem the user cannot see or fix.

## Rendered states needed (round 2 for MEDIA203)

Step 1 Account, after pressing Continue with problems, at **320 × 800** and **1280 × 800**:
1. A missing required **select** (for example Region): note under the control, red border and ring, focus on the select.
2. A missing required **radio** group: note under the group, **no** per-option red boxes, focus on the first radio.
3. A missing required **short text** field with a help line: show the note’s spacing relative to the help line.
4. A missing required **multiselect / checkbox** group, if the MLBB intake has one; otherwise a fixture.
5. Several problems at once (title plus two intake fields): the top summary lists all of them, focus is on the first in DOM order, and the body is scrolled so that field is visible below the sticky header.
6. After fixing one field: its note and red outline disappear immediately and the summary updates.
7. A `required_when` dependent field that becomes hidden after its parent changes: no orphan summary item (M203-02).
8. One 200% text capture at 1280 of state 1 or 5.

PASS follows once M203-01 and M203-02 are fixed and the rendered states confirm placement, spacing and focus.

---

## Round 2 — rendered review (29 October 2026)

### Evidence

- Captures: `.cache/media202/hotfix3/captures/m203-1…7-{320,1280}.png` and `m203-8-several-problems-zoom200-1280.png` (Chromium; 1280 × 800 desktop, 320 × 800).
- Results reported for server run hotfix3, all passing:
  - 86 component cases;
  - 185 browser cases (selling-flow, account-skins, media202-review);
  - static checks, the build and the server tests.
- Spec assertions reported:
  - first-invalid focus lands below the sticky header;
  - no red ring on radios or checkboxes;
  - the note-to-help gap is at most about 0.8 rem;
  - summary counts update after a fix or a hidden field;
  - axe finds no violations;
  - no horizontal overflow.
- Code changes since round 1:
  - The outline selector now excludes radio, checkbox and file inputs.
  - `stillApplies()` drops issues for hidden fields, fields that are no longer required, and fields that are now answered. A component test covers this.

### Verification

| Item | Result |
|---|---|
| M203-01 (red ring on radio/checkbox options) | **Resolved.** `m203-2` and `m203-4` at 320 and 1280: the Platform radios and the “Modes you play” checkboxes show no per-option ring. The red note appears under each group. Text inputs and selects keep the danger border and ring (`m203-1`, `m203-3`, `m203-5`). |
| M203-02 (orphan summary items) | **Resolved.** `m203-6`: after Region is chosen, its note, outline and summary item disappear, and the remaining three items stay. `m203-7`: the hidden dependent field leaves no summary item; this is also asserted by the spec and the component test. |
| Note placement and colour | Accepted as decided. The note sits under the control, after any help line (`m203-3`: “Shown under your profile name in the game.” then the note), in `#ffb7b1`, small and legible at both widths. The gap to the help line looks like a single rhythm step. |
| Focus | `m203-1` focuses the select (Region); `m203-5` focuses the first invalid field (Account title) when there are several problems. The focused field is visible below the sticky header at 320 and 1280. The green focus outline and the red invalid border read as two distinct states. |
| Summary | The top summary lists each problem as “Label: This field is required.” and updates as problems are fixed. |
| 200% text (`m203-8`) | Usable. The focused invalid title and the Region note are visible, and the header and Continue stay reachable. The footer keeps some spare height under Continue at 200%, as in the earlier MEDIA202 zoom capture. This is non-blocking and outside this hotfix. |

### Non-blocking observations

- The choice-group legends render “(required)” in the legend’s bold weight, while text and select labels use the lighter flag style. This is pre-existing `choice-input.tsx` presentation, outside this hotfix.
- As decided in round 1, “Choose an option.” for select and radio fields would be slightly friendlier than “This field is required.”. It remains optional.

### Limits

- Chromium only; WebKit is not installed on the server.
- The 200% check is root font-size emulation, not page zoom.
- The fixtures are synthetic intake questions, not the live MLBB form.

**Verdict: PASS.** The owner’s request is met: a small red note sits right at each wrong or empty field, and the browser moves focus to the first one.
