# RANK251: the home hero's new picture and pair, live (4 December 2026)

## Request

"i dont like this image and also the rank images for first time click not load properly and have delay. please using ui-ux-pro-max and design-taste-frontend skill decide about the image and how align with that interactive rank picker … the rank picker interactive is good so keep it … for new images just give me the prompt and i will bring you the image … create a branch from main and do your works there and dont merge until i tell you". Later: "i want the position and size of like the old one", and "ok merge and deploy". That deployment authority is consumed.

## What happened

1. Two designers decided independently (ui-ux-pro-max and design-taste-frontend). Where they differed the implementer chose, with reasons recorded in the session.
2. The owner generated the picture from the designers' prompt: `docs/brand/playora/battleground-2026-12-04/battleground-v3-1920x2400.png`.
3. Review round 1 failed: the picture took the largest contentful paint from the headline. Round 2 passed with a colour grade (hue −35°, each channel's excess above 72 halved).
4. The owner rejected the 4:5 frame, so the frame went back to 480 × 480 (360 × 360 at 1024–1279), centred beside the headline. The picture is the top square of the source. Round 3 passed from both designers.
5. `DESIGN.md` §15.10 records the decision.

## What changed on the page

- The portal shows the climb picture: misted steps under Now, a gateway behind Goal.
- Each end of the pair is the ladder's endpoint mark, enlarged: a disc with a ring (Goal jade). No labels and no scrim.
- The stroke is cut into one piece per rank climbed.
- Resting the mouse on a stop, or focusing it, previews that rank in the pair without choosing it.
- A rank change no longer waits for a face file. The picker is unchanged.

## Release

| Item | Value |
|---|---|
| Live commit | `fbf62c64ae9404fc893ff52e8d121df7bb0209fb`, signed, schema 60 unchanged, no migration |
| Contains | `1f87ffb7`, `671032a4` (branch `feat/rank-stage-image`) and docs-only `9e93499e` |
| Previous | `7cbc1c4c` (SIGNIN250), retained |
| Commit hook | Full gate passed on the merge: 470 files / 3,710 component tests, 26 server tests, budgets, backend and deployment checks |
| CI | `47374936383` passed |
| Image build and scans | `47382981202` passed |
| Steps that passed | Signatures, image pulls, preflight, first-attempt activation, release-state `deployed_verified` |
| Smoke | The shipped-title override, with the proxied name pinned to the origin; dry-run against live before activation |

The two branch commits were made without the hook, on the owner's approval, because the hook refuses any branch but `main`; the frontend gate was run by hand then, and the normal full hook ran on the merge.

## Live check (1440 × 900, Chromium)

- `/` loads `mlbb-climb-960.avif`; the pair is 480 × 480 with discs of 128 and 160 px and two coins.
- Choosing a rank requested no face file.
- `/ar` mirrors the picture and the pair; no sideways scroll.
- The old `mlbb-plate` files answer 404; nothing references them.
- Thirteen services are running; the eight application services are healthy.

## Left open

- The owner's word on two provisional rules: the coins turning on a hover preview, and the pair without rank names.
- With the square frame the picture can be the largest contentful paint in some languages (zh-Hans at 1280, and with a cached web font), as it could on main.
- Reviewers' minor notes, not fixed: the preview stroke is faint over the mist; the Now ring is under 3:1 on about 12% of its edge.

## Not covered

- Safari, Firefox, real devices and screen readers.
- Live languages other than English and Arabic.
- No pre-release backup was taken, under the standing pause. Rollback is unqualified. Never migrate down.
