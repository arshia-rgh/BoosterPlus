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
  affected flow and staff-account cases; the normal focused hook also passed.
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
server preflight passed; deployment and live verification are recorded below. No full gate, local application tests, live MFA/account
mutations, messages, invoices, purchases or funds tests occurred. Real-device
camera and assistive-technology acceptance are not claimed.

## Delivered — 26 October 2026

Signed `721772aec6b7d06acc8a8f0a7d952a4fd4e37379` is deployed and verified at unchanged schema 53 after the
owner's exact approval “Deploy 721772a 2FA modals with this recovery risk”. This one-release recovery
exception is consumed. The normal release lock, checksum verification,
dependency readiness and HTTPS startup procedure completed successfully.
All 53 migrations remain applied with no pending plan or schema change.

The normal server focused staged-change hook passed: backend static/security,
race and build checks, frontend contracts/types/lint/build, 239 component files
with 1,184 cases, and repository checks. Seven distinct persisted scenarios in
five TiDB test functions, 66 scoped component cases and 14 distinct fixture
browser scenarios passed; final affected error/label/code-length corrections
were checked without repeating unrelated passed scenarios. Senior designer
round 3 passed with no remaining scoped findings. Exact CI 40230437295,
image build/scans 40231447919, signatures and server preflight passed.

Eight services are healthy on their expected images. Ten live GET/HEAD-only
browser cases passed: desktop/mobile sign-in for all three portals, protected
security-page redirects, no enrollment/recovery material on signed-out pages,
and authentication required for the private session list. These checks do not
enroll, regenerate or change MFA on a real account. Public policies, portal
isolation, HTTPS security headers and private webmail also verified unchanged.
No full gate, local application tests, live account/MFA mutation, purchase,
invoice, funds or message test occurred. Real-device camera and assistive-
technology acceptance are not claimed.

The initial final-image download stopped at the unchanged storage reserve
before activation. The original failed attempt is retained. After qualification,
only this task's generated build outputs and compiler mount, reproducible Go
dependency cache, and one verified unused official Go builder image were
removed. The two cleanup operations reclaimed approximately 2.33 GB combined.
All source, data, screenshots/test receipts and signed release images remain.
Four successful image downloads were retained; only the final image download
and the still-unexecuted preflight continued. No passed application test was
repeated for cleanup. The 20% free-storage floor was never relaxed.

Manifest `/srv/playora/releases/721772a/deployment.env`; private evidence
`.cache/mfa195/` and `/srv/playora-qualification/mfa195/`. Signed `7a738e1` remains
retained. Off-host recovery is absent, application rollback remains unqualified,
and recovery may require a forward fix despite the unchanged schema. Checkout
and Nexus purchasing remain enabled; payouts/deletion remain disabled and
Vendoria is absent. Existing enrolled-account sign-in challenges are unchanged.
Unrelated infrastructure, monitoring/security proposals, prototype, cameo and
load-test work are preserved.
