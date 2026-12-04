# SIGNIN250: split sign-in page with the moving logo, live (4 December 2026)

## Request

"for the sign-in page i want to make it better, current sign in modal is ok, but i want those kinds of sign in pages that in the half of the page is very nice logo with some small motions and the other half is the sign in modal, please use the redesign sessions and let them decide about more beatiful sign-in page as i told you and then implement and then deploy". That deployment authority is consumed.

## What happened

1. Four redesign sessions proposed designs: the art director, design-pro, ui-ux-pro-max and design-taste-frontend. The art director decided `docs/redesign/review-2026-11-15/signin-2026-12-04/SPEC.md`.
2. Implementer A built it.
   - It deviated from the spec in seven places, recorded in `build-1/NOTES.md`. One deviation: the logo does not read "Animated scenes: Off", because doing so would put a scene marker in the staff builds. The art director signed this off.
3. Six reviewers checked the result: the art director, design-pro, ui-ux-pro-max, design-taste-frontend, impeccable and unslop.
   - Round 1: impeccable failed on a P2. A session check slower than 4 s made the revealed logo rebuild.
   - Round 1 also found a 1–14 px phantom scroll.
   - Round 2 (build-2): all six passed.
4. `DESIGN.md` §1.1, §4.5, §6.9 and §15.9 record the owner's decision. It replaces R-010's "no art" for the logo only.

## Release

| Item | Value |
|---|---|
| Live commit | `7cbc1c4cb1870e683422af2d9e1aeeb0800bddb9`, signed, schema 60 unchanged, no migration |
| Also included | `d404cfe9` (portal browser test) and `cd53d6ff` (LANG249 record) |
| Previous | `341bed3f` (LANG249), retained |
| Commit hook | Full gate passed: 470 files / 3,709 component tests, 26 server tests, backend and deployment checks |
| CI | `47361757029` passed |
| Image build and scans | `47370040271` passed |
| Steps that passed | Signatures, image pulls, preflight, first-attempt activation, release-state `deployed_verified` |
| Smoke | The shipped-title override, with the proxied name pinned to the origin |

## Live check (1440 × 900)

- Admin, pro and customer `/login` show the split.
  - The logo is in the left half and the unchanged card in the right half.
  - The logo settles to still, and the page does not scroll.
- Arabic `/ar/login` puts the logo half on the right, and the wordmark is not mirrored.
- Eight application services are healthy.

## Left open

These are minor review notes and were not fixed:
- On customer, the logo's centre sits below the short card's centre.
- On admin, the logo sits above the visible centre after scrolling.
- No end-to-end test loads the page with JavaScript off.

## Not covered

- Safari, real devices and screen readers.
- A real window resize across 64rem.
- No pre-release backup was taken, under the standing pause. Rollback is unqualified. Never migrate down.
