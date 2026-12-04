# Split sign-in page — design brief (4 December 2026)

## Owner request (verbatim)

"for the sign-in page i want to make it better, current sign in modal is ok, but i want those kinds of sign in pages that in the half of the page is very nice logo with some small motions and the other half is the sign in modal, please use the redesign sessions and let them decide about more beatiful sign-in page as i told you and then implement and then deploy"

## What this changes

- One half of the page: the PLAYORA logo, done beautifully, with small motion. The other half: the existing sign-in card, unchanged in content and order (the owner says it is OK).
- This is an explicit owner decision that supersedes DESIGN.md R-010 ("Sign-in carries no art in any portal") for the brand logo only. Game art, characters and scenes are still not asked for.
- The shared component is `frontend/app/identity/sign-in-layout.tsx` (CSS in `sign-in.css` and `sign-in-gate.css`), used by all three portals: customer (`playoragames.com/account` sign-in), admin (`admin.playoragames.com/login`) and booster (`pro.playoragames.com/login`), including their email-code, authenticator and recovery steps.

## Constraints that still hold

- Staff panels stay free of 3D code (audit invariant 21): no WebGL or three.js on admin or pro. Prefer CSS or SVG motion for all three portals.
- Motion: none under `prefers-reduced-motion`, forced colours or the "Animated scenes: Off" setting. Anything that keeps moving for more than 5 seconds needs a visible pause control (D3). Prefer motion that settles, or is very slow and subtle.
- Colour: deep green-black ground; jade only for actions or selection; champagne only for money (so not for the logo motion); no violet.
- Phone and tablet: the card must stay first and usable; decide how the logo half collapses.
- Arabic RTL and seven languages; any new text needs translations in all seven catalogs.
- No layout shift; the card stays top-aligned so errors grow downward.
- Budget: the shared root CSS is at 9,210 of 9,216 gz bytes, so new CSS goes in the sign-in stylesheet, not the root.
- Brand assets: `frontend/public/brand/` (`playora-symbol.svg`, `playora-dark.svg`, `playora-mono.svg`, `playora-logo-512.png`) and the masters in `docs/brand/playora/` (for example `playora-logo-v2-dark.png`).
