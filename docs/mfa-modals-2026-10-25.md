# Authenticator setup and recovery modals — MFA195

The authenticated backend generates a private PNG QR for the exact portal and
account enrollment URI, using the existing pinned QR library and a complete
white quiet zone. The setup modal starts with scanning; the plain key appears
only after **Show setup key** and can be copied explicitly. Verification stays
inside the modal. Cancellation clears local setup material, expiry requires a
new explicit setup, and an in-flight verification cannot be dismissed or raced
with regeneration.

Successful enrollment and recovery-code replacement open **Save your recovery
codes**. Closing temporarily retains the codes only in current-page memory and
allows reopening without another request. Only acknowledgement clears them and
releases the existing sign-in return. Page departure and identity changes clear
private presentation; session-refresh errors do not discard a successful
one-time recovery result.

Portal/account binding, recent verification, ten-minute pending enrollment,
replay protection, encrypted pending secrets, session rotation and one-time
hashed recovery codes are preserved. No schema, dependency, sign-in policy or
runtime-setting change. QR images stay in authenticated no-store responses;
there is no external image service or browser persistence of setup/recovery
material. Existing enrolled-account sign-in challenges remain unchanged.

## Scoped qualification

All application checks run in the isolated server checkout under
`/srv/playora-qualification/mfa195`; local evidence is in `.cache/mfa195`.

- Backend identity race tests, integration compilation and static lint pass.
- Five isolated TiDB test functions pass, including customer/admin/booster QR
  enrollment through the real authenticated HTTP handler, private headers,
  encrypted pending state, activation/session rotation and recovery hashes;
  existing MFA controls, recovery replacement, portal isolation and owner
  verification boundaries also pass.
- 66 scoped component cases pass. The final dialog-label revision rechecks the
  affected flow and staff-account cases; normal focused hooks remain required.
- Fourteen Chromium scenarios pass: independent decoding of actual backend
  PNGs, all three portals, customer account at320/390/768/1440, manual disclosure,
  cancellation focus, Tab containment, failed-code field association, expiry,
  in-flight expiry, clipboard denial, refresh failure, long labels and enlarged
  text. Phone evidence includes viewport and scrolled-bottom captures. Automated
  accessibility checks are scoped to the changed dialogs.
- Senior designer round1 failed five actionable keyboard/responsive/style
  findings; round2 caught duplicated wrong-code feedback. Round3 passes with
  no remaining scoped findings after focused corrections and fresh captures
  in [the design record](redesign/reviews/MFA195_DESIGN.md).

Preserve initial failures: frontend optional-property typing and fixture lint,
JSDOM cleanup order, JSON test-module import, missing storefront fixture body
class; real cancellation/Tab/reflow failures; and isolated-test header casing
and cookie-attribute static findings. All are corrected without suppressed
checks. Passed unchanged backend/database scenarios were not repeated for
presentation, formatting or test-only request-attribute corrections.

The normal focused staged hook, exact CI, immutable image scans/signatures and
server preflight are next. No full gate, local application tests, live MFA/account
mutations, messages, invoices, purchases or funds tests occurred. Real-device
camera and assistive-technology acceptance are not claimed.

## Release and recovery

Current live release remains `7a738e1`, schema53. Normal signed release/preflight
precedes fresh exact owner recovery approval. Off-host recovery remains absent;
the prior supplier-automation approval is consumed and cannot authorize this
release. Checkout and Nexus purchasing remain enabled; payouts/deletion remain
off, Vendoria absent. Preserve unrelated infrastructure/proposal/prototype/cameo
and load-test work.
