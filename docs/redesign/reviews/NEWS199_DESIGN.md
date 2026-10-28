# NEWS199 article publishing defaults and validation

26 October 2026. Independent reviewer: `/root/senior_designer`.

## Scope

Owner requested title-derived default slugs, the default author credit `PLAYORA Editorial Team`, and understandable article publication errors. Review is limited to new article creation, the article editor, its error summary, cover metadata and saved-preview/publication transitions. Existing authored credits, supplied slugs, immutable revisions, publication approval, upload checking and media-rights review remain authoritative. No article is automatically published and no rights statement is invented.

Base observed for the initial review: `b68705b`. Other tasks' supplier, rank-release, prototype and cameo work is outside this review.

## Round 0 — interaction decisions

Source inspection confirmed that the author field starts blank, no slug is generated, error copy omits field-specific limits, cover errors combine path/description/rights, and preview findings remain attached to edited fields. The current summary also refocuses on every issue-list fingerprint change, so merely clearing an error on typing could steal focus unless its navigation trigger is separated from corrections.

- Fill blank/new slugs from the title and keep the result editable. Preserve an explicitly supplied slug and established published URL. Explain generation and preserve same-game redirect behavior for deliberate changes.
- Default blank/new author credits to `PLAYORA Editorial Team`, retaining existing nonblank credits. Explain that this is the public byline, with the 120-character limit.
- Explain Sources and rights as the article's information sources and reuse permission, with the 1,000-character limit. Keep this distinct from image credit and leave the truthful statement to the editor.
- Put cover-description and cover-rights errors on their exact fields, including their 300-/1,000-character limits. A path/preparation error belongs to the image chooser and should explain the required next action.
- Corrected field feedback should update without suppressing other unresolved errors or moving focus away from a field while typing. A new failed save or explicit issue link may move focus; ordinary corrections may not.
- Use human-readable labels in the error summary. Preserve input through errors. Save and review the exact revision before publication; correcting local text must not grant publication approval.
- Explain empty, overlength and unsupported-character errors specifically rather than using “bounded plain text”. Ordinary Unicode author/source text must remain accepted.

Initial verdict: **BLOCKED — implementation and rendered evidence pending**. This is a design handoff, not a completed review or a product-test pass.

## Round 1 — implementation source review

The implementation adds matching bounded slug/default-author behavior to saved revisions and the editor, preserves supplied values, invalidates review for generated changes, separates cover-description/credit errors and adds field-specific guidance. Error summary labels now match the form. Ordinary error correction no longer intentionally drives the focus effect.

**NEWS199-01 · P2 · Article editor save-error focus.** `mutate` advances the validation attempt and clears corrected fields before the save response arrives. This exposes old saved-preview findings; the summary can consume the new attempt by focusing the old first field. If the response then reports a different invalid field, the attempt is already handled and focus does not move to that actionable response field. Reproduce with a saved preview missing Sources and rights, correct that source, enter a 121-character author, then save with a delayed author-validation response. Required outcome: no obsolete source error/focus flash and focus moves to Author attribution after the failed save. Associate the focus event with the newly received findings and verify this delayed-response transition.

Round 1 source verdict: **FAIL — NEWS199-01; rendered review pending**. Other reviewed source decisions match the agreed scope. No application test was run by this reviewer.

## Round 2 — corrected implementation and rendered review

NEWS199-01 is resolved. The editor now tracks corrected preview and response findings separately, preserves them during the request and advances the focus attempt only when an actual rejected response arrives. The server browser regression delays that response, verifies the corrected Sources and rights field stays clear and verifies the newly rejected Author attribution field receives focus. The resulting `delayed-error-focus-1280.png` shows the focused author with its exact length error and the corrected source intact.

Reviewed final product diffs in `frontend/app/news/editor.tsx`, `model.ts` and `validation.tsx`, matching default/validation backend changes, and the server's fixture checks. Visually inspected these actual final captures under `.cache/news199/front2/screens/`:

- `defaults-320.png`, `defaults-768.png`, `defaults-1280.png`: generated slug and default public credit are filled, editable and shown as an unsaved draft; instructions fit the narrow, tablet and desktop layouts. The 320-pixel tab row wraps without losing a control.
- `errors-320.png`, `errors-390.png`: readable error-summary labels and specific source/author guidance; each error appears with its corresponding field and focus is visibly on the actionable source field.
- `corrected-320.png`, `corrected-768.png`, `corrected-1280.png`: corrected findings disappear, author focus remains visible, edited text remains intact and the review checkbox is reset.
- `cover-errors-390.png`: the prepared image is visibly retained while description, image credit and accuracy review receive distinct actionable errors. Article source credit is separate and preserved.
- `cover-preview-390.png`: revision 3 has a clean saved preview with the separate image credit and article-source section, without remaining publication findings.
- `save-failure-1280.png`: service failure is honest, the author edit remains visible and the form does not claim a new saved revision.
- `delayed-error-focus-1280.png`: the resolved NEWS199-01 transition described above.

The inspected `front2-browser.log` records all 11 server Chromium scenarios passing, including defaults/correction at 320, 390, 768 and 1280 pixels; exact-save/preview/publication gating; uploaded cover errors; failed save; and delayed-response focus. The scenarios verify no publication request is made during the defaults/preview checks and include automated accessibility checks for the publication-ready state. `front2-components.log` records all ten editor scenarios passing, including explicit issue-link focus and preservation of unrelated errors. These logs are supporting evidence, not reviewer-executed runtime tests. The primary agent's later test-only async/lint callback correction does not alter the captured product implementation and remains subject to its own check result.

Final scoped verdict: **PASS — no remaining actionable findings in this scope**. Preserve the original Round 1 finding and failed/intermediate qualification evidence. No production publication, live account/financial/message action or local application test was performed for this design review. Real-device and assistive-technology acceptance remain untested; this verdict does not replace release checks or authorize recovery-risk exceptions.

## Required rendered evidence

New draft with generated slug/default author; explicit slug and author preserved; correction of multiple preview errors without focus theft; separate cover-description and cover-rights errors after an accepted image; successful save/new-preview/publication-ready transition; failed save preserving input; desktop and narrow form/summary layout. Keyboard access and error-link focus must be checked in the changed flow. Use synthetic fixtures on the server, never production content or live publication.
