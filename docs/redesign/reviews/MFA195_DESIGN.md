# MFA195 — authenticator and recovery modal design review

Date: 25 October 2026. Independent reviewer: `/root/mfa_designer`.
Preceding delivered application: `7a738e1` (AUTOSUPPLY194); current delivery
record: `867c190`. Owner request: backend-generated enrollment QR, optional
plain setup key in the same modal, and one-time recovery codes in a modal.

Scope: customer account authenticator setup; mandatory first enrollment during
customer/admin/booster sign-in; recovery results after enrollment or replacement;
the affected shared dialog, secret-disclosure, focus and responsive behavior.
Existing enrolled-account sign-in verification, MFA policy, session lifetimes,
recent verification and recovery-code replacement consent remain intact.

## Design decisions

- **D1 — One enrollment dialog.** After the authenticated enrollment response
  validates, open a native modal titled **Set up your authenticator**. Put the
  scan view, optional manual key and six-digit verification form inside it.
  The current recent-verification dialog must finish before this one opens.
  Do not render a second verification form behind the modal or nest form cards.
- **D2 — Scan first.** Show the backend-produced PNG on an uninterrupted white
  square, with black modules, full quiet zone and no logo, tint, crop or motion.
  Display at about 240 CSS px, bounded by the available width. Give it the
  accessible name **Authenticator setup QR code for your PLAYORA account**.
  Do not expose the enrollment URI as an anchor, caption, alternate text or
  external QR-service request. Account email and the portal-specific issuer
  remain visible near the QR so the user can identify the account in their app.
- **D3 — Short guidance.** Use **Scan this code with your authenticator app,
  then enter its six-digit code.** Avoid a decorative numbered eyebrow and
  repeated section titles. Preserve the actual ten-minute enrollment expiry;
  a quiet **Setup expires after 10 minutes** note is sufficient while active.
- **D4 — Explicit manual disclosure.** A quiet **Show setup key** button becomes
  **Hide setup key**, with `aria-expanded` and `aria-controls`. The plain key
  is absent from the DOM until revealed and removed when hidden. Show a
  selectable monospaced key and **Copy setup key** only in the revealed area.
  Brief fallback guidance may say **Choose Time based (6 digits, 30 seconds).**
  Never copy automatically or send the key to an external destination.
- **D5 — Enable within the dialog.** Label the input **Six-digit authenticator
  code**; retain numeric input mode, one-time-code autocomplete and six-digit
  validation. Primary action: **Enable authenticator**; busy text:
  **Verifying…**. Keep validation/network errors inside the dialog near the
  input; focus the input on a failed attempt and retain the current QR while
  it remains valid. A failed verification must not fetch a replacement key.
- **D6 — Deliberate setup cancellation.** The secondary **Cancel setup**
  action, header close control and Escape cancel the local setup presentation
  and clear QR, plain key, disclosure and entered code. Restore focus to
  **Set up authenticator**. Reopening is an explicit new enrollment. Clicking
  the backdrop does not dismiss. Cancellation never enables MFA or allows
  mandatory staff sign-in to proceed; the existing sign-in gate remains.
- **D7 — Busy and expiry are different states.** During the verification
  mutation, disable dismissal and duplicate submission; do not let a new
  enrollment race it. If the display deadline arrives during that request,
  remove QR/key and wait for its definitive result before allowing restart.
  Success still transitions to recovery codes. Otherwise keep the modal open
  with **Setup expired**, **Start setup again** and **Cancel setup**. Restart
  must be explicit; never silently regenerate a QR. A restart failure remains
  in that dialog with a retry action and no old secrets.
- **D8 — One dialog at a time after success.** Once verification succeeds,
  remove the setup dialog and all enrollment material, then open the recovery
  dialog. Focus its heading. Account/session refresh and return navigation
  must not discard the successful one-time result or navigate past the
  existing recovery acknowledgement requirement. Identity/portal changes and
  page departure must still clear sensitive presentation and volatile values.
- **D9 — Recovery result.** Title: **Save your recovery codes**. Guidance:
  **Save these before leaving this page. Each code works once, after email or
  Google verification. Keep them private.** Display the actual codes as a
  selectable monospaced semantic list, without altering their contents.
  Use one column at phone widths; two columns only where complete codes fit.
  This same presentation covers newly generated replacement codes without
  repeating or weakening the existing replacement confirmation.
- **D10 — Save and acknowledge.** Provide a secondary **Copy codes** action
  and one primary **I saved my recovery codes** action. Only explicit
  acknowledgement clears the values and permits the existing sign-in return.
  Copying alone is not acknowledgement. Show truthful, polite copy success
  feedback. If clipboard access fails, keep the selectable values and say
  **Couldn’t copy. Select the codes and copy them.** Apply the equivalent
  fallback to the setup key. No download, printing, persistence or automatic
  clipboard feature is needed for this scope.
- **D11 — Recovery dismissal does not lose codes.** Header **Close for now**
  and Escape hide the modal while retaining codes only in current-page memory.
  Behind it, show a compact **Save recovery codes** action and an honest
  reminder that they are available only on this page. Reopen without another
  API request. Restore focus to that action. Do not acknowledge, regenerate
  or release `SignInReturn` merely because the dialog was dismissed. Do not
  introduce a second confirmation modal. Acknowledged/left-page codes cannot
  be retrieved again through this interface.
- **D12 — Shared visual system.** Reuse the green/champagne native dialog
  treatment, a single frame, roughly 36rem maximum width and 0.75rem minimum
  viewport gutters. Bound height to the dynamic viewport with one internal
  scrolling region. Use ordinary readable text and 44px controls. Keep one
  primary action, quiet disclosure/cancel controls and wrapping email/key
  text. No background interaction, horizontal scrolling, hidden last code,
  or footer overlay on content at 320px or enlarged text.
- **D13 — Focus and assistive technology.** Native `showModal()` provides
  background inertness. Name each dialog from its unique heading, focus the
  heading on initial scan/recovery/expired states, and keep keyboard focus
  inside the active dialog. Do not force the mobile keyboard open before
  the QR is scanned. Associate form errors with the input and use restrained
  live announcements for copy/expiry feedback. Restore focus only to a live
  element in the same route; acknowledgement may intentionally navigate.
- **D14 — Privacy and representative coverage.** Backend generation uses the
  existing trusted library and authenticated response; the UI has no external
  image service, raw secret/URI telemetry or browser storage. Reviewer evidence
  uses synthetic data only. Cover customer account and staff sign-in contexts,
  long email addresses, hidden/revealed key, busy/error/expired setup, successful
  transition, recovery close/reopen/acknowledgement, clipboard failure, phone,
  tablet, desktop, keyboard and enlarged text. No live MFA/account mutation.

## Review status

Final verdict: **PASS — no remaining actionable UI/UX findings in the MFA195
scope.** Three rendered review rounds are recorded below. All five first-round
findings and the second-round error-presentation finding are resolved; earlier
failures remain part of the record.

## Round 1 — rendered review, 25 October 2026

The reviewer inspected all 22 synthetic captures under
`.cache/mfa195/front2/screens/`: customer/admin/booster setup and recovery at
1440×900; customer account setup, revealed key and recovery at 320×900,
390×900, 768×900 and 1440×900; verification error at 390×900; busy verification
at 320×900; expiry at 1440×900; and clipboard denial at 390×900. Captures use
full-page screenshots, so their pixel heights can exceed the browser viewport.
These are supplied server renders, not reviewer-run local application tests.

Also inspected the affected identity/dialog/setup/recovery/private-copy source,
shared form styles, admin compact-form override and the scoped browser spec and
`.cache/mfa195/front2-browser.log`. That log records 11 passing and three failing
browser scenarios. The implementer separately reports 66 passing scoped
component cases, frontend type/lint success, Go identity race checks and five
isolated persisted scenarios including three portal subcases. Those reports are
supporting evidence, not substituted for rendered review or rerun by reviewer.

The scan-first hierarchy, account/issuer identification, explicit key disclosure,
readable monochrome QR, one-time recovery list, truthful clipboard fallback and
expiry removal of setup material match the agreed direction. The reviewed
browser results support portal QR decoding and recovery close/reopen without
regeneration. The following findings prevent PASS:

| ID | Severity | Screen / selector and reproduction | Impact | Required outcome |
| --- | --- | --- | --- | --- |
| M195-R1-01 | P2 | Admin setup at 1440×900: reveal key, then press Escape. The browser focus assertion for **Set up authenticator** fails. | Keyboard users lose their place after cancelling the task. | All non-busy setup dismissal paths clear enrollment presentation and restore focus to the live setup trigger in the same route; staff enrollment remains mandatory. |
| M195-R1-02 | P2 | Active enrollment dialog at 1440×900: focus the heading and repeatedly Tab. The scoped browser case records an active element outside the dialog at a boundary. | Keyboard navigation briefly leaves the active modal. | Keep forward and reverse keyboard navigation inside the active dialog, including heading-first and busy/expired states, without enabling background interaction. |
| M195-R1-03 | P2 | Customer account at 320×900 with long email and 200% root text size: reveal the setup key. The dialog's scroll width exceeds its client width. | Enlarged-text users must pan horizontally and can lose parts of controls or content. | Reflow heading, close control, email, setup key and button labels within the dialog; preserve full content and vertical access to actions with no horizontal overflow. |
| M195-R1-04 | P2 | Recovery at 320×900: **Close for now ×** retains its full width beside the heading. | The title is squeezed into four short lines and pushes useful content and acknowledgement unnecessarily far down. | Use a compact, at least 44px close control at phone widths with the accessible name **Close recovery codes for now**. Preserve a useful heading width and the full visible label where it fits on desktop. |
| M195-R1-05 | P2 | Admin enrollment (`admin-setup.png`, `verification-error.png`) and expiry (`setup-expired.png`): `.admin-app .identity-session-action button` overrides the primary action. | **Enable authenticator** and **Start setup again** appear as muted small outlined controls resembling unavailable actions, while Cancel is visually stronger. | Restore the shared green primary button treatment specifically inside the MFA modal for verification and restart, including correct busy styling; preserve other compact admin actions. |

Qualification corrections are separate from the application findings:

- The initial customer/booster fixture omits the production `storefront-app`
  body class, producing tiny unstyled code fields in those captures. The
  implementer identified this fixture defect; corrected captures must show the
  actual shared field treatment before those contexts can pass.
- Full-page capture changes the apparent top-layer placement in several phone
  views and can crop the recovery action. Supply viewport-sized phone captures
  plus a scrolled-bottom recovery view, and verify the last code, copy control
  and acknowledgement remain reachable inside the one scrolling dialog.
- The enlarged-text assertion failed before producing its planned capture.
  A corrected rendered enlarged-text view remains required.
- Verification failure is visible and focus returns to the input, but the first
  capture shows generic service failure copy. Include the corrected
  field-associated failed-code state in the next rendered round.

Next review checks the five corrections, the representative portal styling,
phone header and bottom-of-dialog reachability, enlarged text, and any regressions
introduced by those fixes. No live MFA/account actions, local application tests,
external secret handling or unrelated-file edits were performed by the reviewer.

## Round 2 — corrected rendered review, 25 October 2026

The reviewer inspected all 25 viewport-sized captures under
`.cache/mfa195/front4/screens/`: the previous 22 states, plus scrolled-bottom
recovery views at 320×900 and 390×900 and long-account/revealed-key text at 200%
in a 320×900 viewport. Also reviewed the updated dialog, enrollment cancellation,
CSS, recovery and key-disclosure source and `.cache/mfa195/front4-browser.log`,
which records **14/14 passing** scoped scenarios. The final affected component
log records **21/21 passing** cases. Earlier front3 evidence remains retained;
the reviewer did not run application tests.

- **M195-R1-01 resolved:** cancellation explicitly returns focus through the
  live setup-trigger ref after the state update. The former Escape failure now
  passes; enrollment restarts only through the deliberate trigger.
- **M195-R1-02 resolved:** explicit Tab boundary handling supplements native
  modality, with reverse navigation from the heading/first control and a
  heading fallback when no enabled control remains. The former browser failure
  passes and backdrop clicks do not dismiss.
- **M195-R1-03 resolved:** minimum-width and wrapping rules contain the long
  email, revealed key and labels. The 320px/200% scroll-width assertion passes;
  the supplied enlarged-text viewport shows vertical reflow within the frame.
- **M195-R1-04 resolved:** the phone close control is a compact 44px target with
  the full accessible recovery label; the heading now occupies two useful lines
  at 320px. Desktop retains its visible close label. Phone bottom captures show
  the final code, Copy codes and acknowledgement reachable in the dialog.
- **M195-R1-05 resolved:** both admin verification and explicit expiry restart
  have the green primary treatment. The override is scoped to this modal's
  primary action; other compact admin controls are unaffected.

The corrected storefront fixture now shows full-size shared input fields for
customer and booster. The viewport capture correction resolves misleading
full-page placement. The supplied browser evidence also preserves hidden-key
privacy, explicit key disclosure, QR decoding, busy/expiry handling, recovery
close/reopen/acknowledgement and clipboard-failure retention.

One finding appeared in the new field-associated verification state:

| ID | Severity | Screen / selector and reproduction | Impact | Required outcome |
| --- | --- | --- | --- | --- |
| M195-R2-01 | P2 | Admin enrollment at 390×900: submit a failed code (`verification-error.png`). The single error appears beside the input, again in generic `Feedback`, and again in a linked `ValidationSummary`. | Three copies crowd the single-field dialog and create competing explanations/announcements for the same correction. | For this one-field MFA verification form, retain one associated inline field error and its focus behavior. Preserve generic feedback for failures without a field issue. Do not change unrelated forms' summary behavior. |

Two narrow fixture corrections accompany that fix: return the actual
`invalid_verification` response for the wrong-code scenario instead of the
unmapped `invalid_request` code, and render synthetic recovery values with the
current production length (26 characters). The existing 28-character samples
wrap one character at desktop; they demonstrate safe wrapping but do not prove
the expected two-column presentation with normal codes. The reviewer requests
one corrected wrong-code viewport and one desktop recovery viewport, with only
the affected checks repeated. All first-round findings are closed; this is not
a request to repeat unchanged backend/database qualification.

## Round 3 — focused final verification, 25 October 2026

Inspected only the final corrected states and their source delta:

- `.cache/mfa195/front5/screens/verification-error.png`, admin at 390×900:
  the actual invalid-verification guidance appears once directly beneath the
  focused, visibly invalid code input. The QR is retained and both primary
  verification and secondary cancellation actions remain clear and reachable.
  **M195-R2-01 is resolved.** The source suppresses duplicated feedback/summary
  only when all issues belong to the explicitly designated `failureField`;
  generic failures and other forms retain their existing feedback behavior.
- `.cache/mfa195/front6/screens/customer-recovery.png`, customer at 1440×900:
  all ten synthetic 26-character codes fit in the two-column layout without a
  broken final character. Copy and explicit acknowledgement remain distinct.
  The fixture now models the actual invalid-verification response and current
  recovery-code length. These changes do not alter real codes or production
  recovery behavior.

The supplied front5 log records **8/8 passing** MFA flow component cases and
**1/1 passing** wrong-code browser case, with field association and focus
assertions. The front6 log records **1/1 passing** customer QR/recovery lifecycle
case. The full 14-case browser suite and responsive/keyboard evidence from
round 2 remain applicable; unchanged backend/database checks were not requested
again for these narrowly scoped corrections.

Final verdict: **PASS — no remaining actionable findings in the reviewed
enrollment and recovery modal scope.** The backend QR, optional manual key,
verification states, one-time recovery handling, responsive hierarchy and
affected keyboard/focus behavior meet D1–D14 on the supplied synthetic evidence.
This verdict is a scoped design gate, not a replacement for engineering checks,
release preflight or owner recovery approval. The reviewer performed no local
application tests, real authentication/MFA mutations or live secret handling.
