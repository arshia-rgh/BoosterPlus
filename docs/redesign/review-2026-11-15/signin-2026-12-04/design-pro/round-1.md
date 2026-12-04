**PASS**: 0 P0, 0 P1, 0 P2, 3 P3.

# design-pro · split sign-in · round 1 · build 1

4 December 2026. A read-only review of implementer A's build 1 against `SPEC.md`.

**What I read:**
- The diff of `sign-in-layout.tsx`, `sign-in-gate.css`, `sign-in.css`, `identity.tsx` and `DESIGN.md`.
- The test titles in `tests/e2e/sign-in-split.spec.ts`.
- `build-1/NOTES.md`.
- All 20 captures in `build-1/`.

**What I checked myself:**
- The admin and pro header CSS: `.admin-topbar` is `min-height: 78px` and isn't sticky; the pro header is `.site-header`, which is sticky.
- `styles.css`: there is no global animation-delay override under reduced motion, so the 4 s reveal can't fire early.

**Not done:** I didn't render a scratch build, so the motion was judged from the filmstrip frames and the keyframes, not watched at full speed.

## What works

- **Composition.**
  - At 1440 and 1024, on all three portals, the split reads as two halves: one tone step to `--surface-sunken` plus the hairline, with no glow or gradient.
  - The wordmark sits on the vertical centre of the area below the header: about y 482 on customer and pro, 487 on admin.
  - The card is centred in its half, and its top is unchanged (173 below a 64 px header, 186 below the 78 px admin bar).
  - Hiding the small mark removes the third PLAYORA, as the spec intends.
- **Collapse.** At 900 and 390 the page is today's single card with the mark, on all three portals. At 200% text the 64rem container query collapses to the single card as intended (`customer-text200-1440.png`).
- **RTL.** In Arabic the stage is on the right and the hairline stays at the seam. The wordmark is not mirrored.
- **Motion.**
  - Only the mint parts move, and only transform and opacity change.
  - Everything settles at 1,160 ms, with no loop.
  - The filmstrip reads as the P closing up and then the ring locking: at 600 ms the logo is whole except for the last part of the ring's turn.
  - The letters never move, so the "no text motion" rule holds.
- **Gating.**
  - The entrance is inside `prefers-reduced-motion: no-preference and forced-colors: none`, and `play` is set only after hydration, from `motionReduced()`.
  - Forced colours fall through to the still `CanvasText` logo even though `data-brand` becomes `play`, because the keyframes never apply.
- **Accessibility.**
  - The card comes first in the DOM.
  - The stage is a plain `div` with `aria-hidden` and the SVG has `focusable="false"`, so nothing new is focusable or announced.
  - The authenticator step keeps its focus ring and its single primary.
- **Budget.** +768 B gz, all in the sign-in stylesheets; the root is unchanged.

## The NOTES.md deviations

There are seven bullets; I judge each.

| # | Deviation | Verdict |
|---|---|---|
| 1 | "Animated scenes: Off" isn't read (coordinator's option 3) | **Accept.** It's the coordinator's ruling. Reading the key put the `playora.scenes` marker into the staff bundles, which the scene boundary forbids, and the key can't exist on the admin or pro origins anyway. OS reduced motion, forced colours and the account's Reduce motion still stop it, and DESIGN.md §6.9 now states the narrower rule honestly. A storefront customer with only scenes Off sees one 1.16 s settle, which I find acceptable. |
| 2 | The `wait` hiding applies at every motion setting | **Accept.** With motion off, the still logo arrives with the card instead of sitting beside the loader. That's the same rhythm as with motion on, and it avoids the hide-at-hydration flash the motion guard would otherwise force. The 4 s no-JavaScript reveal is kept. See P3-2 for one gap. |
| 3 | The `play` rules are gated on `html:not([data-motion="reduce"])` | **Accept.** `play` exists only after hydration, so the gate is settled by then. |
| 4 | Longhand animation properties | **Accept.** It's a build fact, and the values match §3.1 exactly. |
| 5 | Full bleed: the page's inline padding moves to `.sign-in-split` (2 × `--wrap-margin`) | **Accept.** The 900 and 390 captures match today's layout by eye. I didn't pixel-compare them with live; A says it was measured from 320 to 1023 on all three portals. |
| 6 | The admin frame uses 78 px and sticks at 0 | **Accept the idea.** The admin bar doesn't stick, so this is right. See P3-1 for the leftover 14 px. |
| 7 | The overlay allows alpha differences of up to 10/255 | **Accept.** These are anti-aliasing seams from drawing one compound path as two. They can't be seen at 460 px, and the path data is the asset's own. |

## Findings

**P3-1 · The admin page scrolls 14 px further than it needs to** (`sign-in-gate.css`, the split rule).
- **Problem:** `.sign-in-split` takes `min-block-size: calc(100svh - var(--header-h))`, which is 64 px, but the admin bar is 78 px. The admin page is therefore always at least 14 px taller than the window. On a window tall enough for the whole admin card (about 1,100 px), that leaves 14 px of scroll with nothing below.
- **Fix:** in the existing `.admin-app` override, also set `.admin-app .sign-in-split { min-block-size: calc(100svh - 78px) }`.
- **Better fix:** define the bar height once as a custom property on `.admin-app` (for example `--sign-in-top: 78px`), and use it for both the frame and the split instead of repeating the literal.

**P3-2 · A session check over 4 s makes the ring vanish and rebuild** (`sign-in-layout.tsx`, the effect).
- **Problem:** after 4 s the no-JavaScript reveal shows the still logo. When `ready` then arrives, `play` starts the keyframes from `opacity: 0`, so the visible P and ring disappear and build again. That's the "vanish and rebuild" the spec ruled out, though only on slow connections.
- **Fix:** record the mount time in the component (no new state), and choose `still` instead of `play` when `ready` comes later than about 3.9 s after it.

**P3-3 · Under motion off, a remount blanks the logo for one frame** (`sign-in-layout.tsx`).
- **Problem:** `brandPlayed` is set only when the logo plays. With motion off, a second mount of `SignInLayout` starts at `wait` again. The effect runs after paint, so the stage is blank for one frame before it becomes `still`. A's tests show steps keep the same node, so this only matters if something does remount the layout.
- **Fix:** set the flag whenever the decision is made, played or still. Rename it to `brandDecided`.

## Not covered

- I didn't watch the motion at full speed: the filmstrip frames are paused states.
- No WebKit/Safari, real devices or screen readers.
- I didn't pixel-compare below 1024 against the live pages.
