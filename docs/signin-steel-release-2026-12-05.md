# STEEL255: the steel sign-in logo, live (5 December 2026)

## Request

"Transform the Playora Sign-in Logo into a Premium Interactive Metallic Experience": keep the split sign-in page and every sign-in function, and make the logo feel like "a premium, physically crafted metallic object rather than a regular flat image", with a white light that follows the pointer, inspired by the card on pinkcard.cc without copying it. The work was to be done on its own branch, decided and reviewed by a design agent until it approved.

Then, in order: "show me a preview first", "yes go ahead" (commit on the branch), "yes do it and push" (the branch commit skipped the hook, which refuses any branch but `main`), and "ok merge and deploy it". That deployment authority is consumed.

## What changed

Frontend only, for the logo half of the three sign-in pages (customer, admin, pro) from 64rem of page width:

- The wordmark is one brushed-steel plate with a polished chamfer and a dark side wall. The letters are neutral steel; the P mark and the O ring keep the brand mint. The silhouette is `playora-dark.svg` exactly.
- The light is an SVG lighting filter inside the inline logo. No canvas, WebGL, image or dependency, and the lit logo is complete in the server HTML.
- Over the logo half the key light follows the pointer, the reflection slides and the plate tilts by at most 8° / 5°. It eases back on leave and nothing runs at rest. A tap or drag aims it on touch.
- One light pass crosses the plate with the existing 1.16 s assembly, once.
- Under OS reduced motion, the account's Reduce motion or forced colours the plate is still (a flat system-colour logo in forced colours).
- The logo is `clamp(320px, 36vw, 560px)` wide. The card, the form, the layout and the page below 64rem are unchanged. No string was added.

Files: `frontend/app/identity/sign-in-layout.tsx`, `sign-in-light.ts` (new, with `sign-in-light.test.ts`), `sign-in-gate.css`, `frontend/tests/e2e/sign-in-split.spec.ts`, `DESIGN.md` §1.1, §6.9 and §15.11.

## Design review

The design agent used the ui-ux-pro-max, design-taste-frontend, impeccable and design-pro skills, inspected the live sign-in page and pinkcard.cc, and wrote `docs/redesign/review-2026-11-15/signin-metal-2026-12-05/PROPOSAL.md` with a working prototype. Its review of the implementation is `REVIEW.md` in the same folder:

- Round 1: changes requested. The mint washed out to white under the light, and a slow device needed a guard.
- Round 2: changes requested. The tilt was too small to read; raised to 8° / 5°.
- Round 3: approved.

## Release

| Item | Value |
|---|---|
| Live commit | `ef2a462c946ef37fad7ca60af529f56d1762e24c`, signed, schema 60 unchanged, no migration |
| Contains | `19ad84f3` (branch `feature/premium-metallic-playora-logo`) and docs-only `36ec8d1e` |
| Previous | `398dde19` (PERF254), retained |
| Commit hook | The branch commit skipped it on the owner's word. The normal full hook passed on the merge: 471 files / 3,713 component tests, 26 server tests, Go and deployment checks, and the staff-build boundary ("admin bundle: no scene code", "booster bundle: no scene code") |
| CI | `47497447593` attempt 2 passed |
| Image build and scans | `47504062896` passed |
| Steps that passed | Signatures, image pulls, preflight, dry smoke against live, first-attempt activation (09:36:42 to 09:37:56 UTC, 13:06 to 13:07 Tehran), release-state `deployed_verified` |
| Smoke | The shipped-title override, with the proxied name pinned to the origin |

## Failures kept

- **CI attempt 1** failed one component test this change does not touch: `app/scenes/moment-region.test.tsx`, "a hidden tab ends a playing moment on its final frame". The same commit passed it in the local hook and three more times locally, and attempt 2 passed. The cause is not established; it looks like a timing race in the test under load. The log is `.cache/steel255-release/ci-attempt1-failed.log`. Nothing was built from attempt 1.
- **The first CI watch of attempt 2** stopped on a network timeout to GitHub; the run itself was not affected.

## Live check (1440 × 900, Chromium)

- Customer, admin and pro `/login` serve the steel logo, with no canvas.
- With a real pointer over the logo half the key light moves and the plate tilts; it starts at rest with no transform.
- The customer page does not scroll. The form, the consent box and "Continue with Google" are present.
- Arabic `/ar/login` puts the logo half on the right.
- At 375 px the logo half is not shown and the form is.
- Eight application services are healthy.
- The one console error is a blocked third-party request (`ERR_BLOCKED_BY_CLIENT`), not from this release.

## Left open

- The admin sign-in page scrolls by 56 px at 1440 × 900: its card is 722 px tall under the 78 px header. The logo does not set that height (it is 98 px tall in a sticky frame), so this release did not cause it; it was not compared with the previous release.
- The flaky `moment-region` test.

## Not covered

- Firefox (Playwright could not launch it here), real Safari, real touch devices and screen readers. WebKit ran in Playwright only.
- Widths between 1024 and 1440 on the live site, and the motion watched at full frame rate.
- Signed-in live journeys. No one signed in.
- No pre-release backup was taken, under the standing pause. The scheduled backup of `398dde19` finished at 08:42 UTC, 54 minutes before activation; its restore is untested. Rollback is unqualified. Never migrate down.
