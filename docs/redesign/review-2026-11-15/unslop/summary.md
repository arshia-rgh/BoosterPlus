# Unslop review: summary

Full detail: `findings.md` (44 findings, direction, coverage). Assets: `assets.md`. Evidence: `screenshots/` (695 files, 143 MB; contact sheets in `screenshots/sheets/`, video measurements in `screenshots/video-test/`, capture index in `capture-log.txt`).

**Method note.** My built-in browser pane stayed hidden, so pane screenshots and frame timing were invalid. All evidence comes from Playwright Chromium (new headless) on the real GPU (`ANGLE Metal, Apple M4 Pro`). That passes the app's gate: Full tier at 1440 and 1024, Light at 768 and 390, a live canvas confirmed on every scene page. Static posters were reviewed with scenes Off and with reduced motion. All motion evidence is labelled **"headless GPU (checks passed)"**. The four environment.md §6 checks and the renderer string are recorded in findings §0. The pane pass (15 November) was invalid, because rAF was throttled to 15 and then 2 frames in 2 s. Natural trackpad scrolling is therefore not observed.

## Counts

| Priority | Count |
|---|---|
| P0 broken | 0 |
| P1 major | 15 (001, 002, 003, 007, 008, 009, 010, 012, 014, 015, 018, 029, 032, 036, 043) |
| P2 polish | 29 |

IDs 006 and 023 are unused: the scroll-video recommendation is in findings §4, and the hub hover issue is merged into 016.

## Visual identity: evolve

- **Keep:** the green-black ground, jade as the single action accent, champagne only for money, the wordmark, Playora Sans, and the app shells.
- **Remove:** about 17 unrelated AI fantasy paintings (some violet/magenta neon), the jade rim around every picture, and four of the five WebGL scenes.
- **Direction:** the ranked ladder. One night-mountain hero scene with ten lanterns as the only painting. The "climb line" (jade segments between two rank emblems) is the signature, used only where a climb is real.

## Top ten decisions

1. **UNSLOP-001.** Replace the scroll story with one composed hero: a wide scene, a two-action headline, and a live Climb preview rising from the bottom edge. Real offers, shop items and listings follow below.
2. **UNSLOP-014.** Rebuild the configurator Climb as a code-built rank ladder: sticky beside the pickers on desktop, a sticky bar on phone, emblems that are the real radio inputs, and the live estimate in view.
3. **UNSLOP-012.** Continue with no rank chosen must not skip Goal or show "Estimate USD 5.20". Validate, focus the first missing group, and sync `?step=`.
4. **UNSLOP-032.** Workspace pages shift by CLS 0.23–0.95 at 1440 and 1024 and show "Sign in" while signed in. Render the shell first and skeleton only the content.
5. **UNSLOP-043.** The phone wallet chip shows cash plus non-withdrawable credit as one number (USD 75.61 instead of 65.61). Show cash only.
6. **UNSLOP-015 / 017.** Retire the fantasy paintings and the jade picture rims. The files stay in the repository.
7. **UNSLOP-036.** Booster pages show the raw key "rank_boost". Use the public service name.
8. **UNSLOP-029.** The staff authenticator step makes "Sign out" the jade primary button. "Verify" must be the only primary.
9. **UNSLOP-025 / 026.** Remove the shop crystal scene and the order "moment" paintings (all three states use the same castle-bridge picture). A typographic amount and real progress replace them.
10. **UNSLOP-034 / 035 / 040.** Quiet the workspaces: status as text with a dot, rows as links, no per-page Refresh buttons.

## Storyline and 3D (owner finding 1)

**What's wrong**
- The story repeats the four hero links over 3,848 px.
- It uses generic fantasy art.
- The "3D" reads as a zooming picture; the Static posters look nearly the same.
- The picture lags the text by up to a chapter.
- Stopping between chapters leaves a 50/50 double exposure.
- It costs 853 KB more on desktop, and fast scroll hitches up to 117 ms (267 ms on End).

**Replacement:** UNSLOP-001.

## Scroll video (owner finding 2)

**Measured** with real story frames, VideoToolbox H.264/HEVC at 1280×1344, 30 fps:
- Good quality needs a keyframe every ≤ 8 frames and about 4 Mbps; that is 4.9 MB per 9.6 s.
- Near-source quality needs about 8 Mbps: 9.7 MB.
- Long keyframe gaps make each seek 57–80 ms instead of about 14 ms.
- Scaled to a 12 s full-bleed story: about 6–7 MB (good) to 12–14 MB (near source) on desktop, 3–4 MB on phones.
- An AVIF image sequence costs 11–22 MB.
- Today's WebGL story costs about 0.85 MB.

**Recommendation:** no scroll-driven story.
- Ship a still hero scene (about 0.25 MB) and make the Climb the interactive moment.
- Optional: a 4 s one-shot lantern clip (≤ 1.2 MB, desktop only).
- A scroll-scrub spec is in A-03b in case the owner overrides.

## Configurator Climb (owner finding 3)

All bugs reproduced in Chromium on hardware GPU:
- **007:** the stage is off-screen while picking the target, at all four sizes (216–594 px above the viewport).
- **008:** the dashes leave the winding painted stair.
- **009:** emblems are about 20–30 px, unlabelled and blurry.
- **010:** clicking or dragging the stage changes nothing unless the pointer hits an emblem directly. Ranks outside the framed stretch can't be clicked, it is mouse-only, and nothing is keyboard-focusable.
- **011:** the live and Static stages are different designs.
- **012:** Continue without a goal shows a price.
- **013:** same current and target rank gives no message.

**Fix:** replace it with the code-built ladder specified in UNSLOP-014.

## Asset requests

| ID | What | Status |
|---|---|---|
| A-01 | Night-mountain hero scene, 3200×1400 master (≤ 180 KB AVIF at 2880 w) | required |
| A-02 | Phone recomposition, 4:5 | required |
| A-03 | 4 s one-shot lantern clip | optional |
| A-03b | Scroll-scrub spec | only if the recommendation is overridden |
| A-04 | Ten rank emblems as SVG | required, or confirm rights to the current sprite |
| A-05 | Original diamond-pile objects, four tiers | optional |

## Not covered

- Most mutation dialogs: payments, top-up and withdrawal, reservation, review, MFA completion, admin publishes and grants.
- Finance's other nine views and admin detail section tabs.
- Safari, Firefox, physical phones and screen readers.
- At 1024 and 768, the signed-in pages were checked at first screen only.
