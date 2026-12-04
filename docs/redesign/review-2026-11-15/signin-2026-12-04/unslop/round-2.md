**PASS** · unslop · split sign-in · round 2 · build 2

P0: 0 · P1: 0 · P2: 0 · P3: 1 (still open from round 1, not blocking)

## What I checked

- **NOTES:** `build-2/NOTES.md`.
- **Code:** the current diff of `sign-in-layout.tsx` and `sign-in-gate.css`.
- **Captures:**
  - customer at 1440 and 390;
  - admin at 1440 and 1024;
  - Arabic at 1440;
  - the 300 ms filmstrip frame.
- **Not done:** no rendering of my own, and no WebKit.

## The five changes

| # | Change | Verdict |
|---|---|---|
| 1 | A slow session check doesn't rebuild the logo | **PASS on code.**<br>`revealed()` reads the SVG's own `brand-reveal` animation through `getAnimations()`. A CSS animation's `currentTime` counts through its delay, so ≥ 3,900 ms means the 4 s reveal has shown, or is about to show, the logo. In that case the stage goes to `still`.<br>Without `getAnimations` it falls back to `play`, which can only rebuild in a browser that old. The e2e case samples every frame from 4.1 s and covers it. |
| 2 | No extra page scroll | **PASS.**<br>`--sign-in-bar` feeds both `min-block-size` and the sticky frame, and the 78 px now lives once, as the admin value.<br>In the captures, the logo is centred below the bar on admin at 1440 and 1024 and on customer at 1440. The tall admin card still scrolls, as it should. |
| 3 | No replay when the stage is shown again | **PASS.**<br>`play` → `still` at 1,300 ms, after the assembly settles at 1,160 ms.<br>Every `play` rule ends at `opacity: 1; transform: none` with `fill-mode: both`. Dropping the animation therefore changes no pixel, so there's no jump at the switch. |
| 4 | No blank frame when a later mount has motion off | **PASS.**<br>`brandDecided` is set on any decision, so a later mount starts at `still`. The new fresh-module unit test covers this. |
| 5 | DESIGN.md §6.9 wording | **PASS.** The "about 1,039 px with classic scrollbars" note is accurate for a `64rem` container under the page's inline layout. |

## Round-1 notes (mine)

- **P3-1, three brand marks:** unchanged. It's an owner-copy choice and was never required.
- **P3-2, optical balance:** unchanged, and accepted as the spec's trade-off: an error grows downward.
- **P3-3, no no-JavaScript test: still open (P3).**
  - Change 1 relies on the reveal timing, and the slow-session case now exercises that timing with JavaScript on.
  - What's still missing is a case with `javaScriptEnabled: false`. It should load admin at 1440 and assert the logo is visible after 4 s, because admin is where the legacy `animation: none` rules live.
  - By the code it works: the reveal rule is in `@layer features`, which beats `legacy`.
- **P3-4, literals:**
  - **78 px: fixed enough.** The value is now written once, as the admin `--sign-in-bar`. A pointer comment in `admin.css` would still help, but this isn't required.
  - **`calc(2 * var(--wrap-margin))`: unchanged.** It was measured unchanged at 320–1023 in build 1, so I accept it.

## Regressions

None found.
- **1440, 1024 and 390:** the same geometry as build 1 (seam at 719–720).
- **Arabic:** the halves still swap and the wordmark is unmirrored.
- **390:** today's single card, with the small mark back.
- **Filmstrip:** the same one-shot assembly with one easing curve, and nothing outside `transform` and `opacity`.
- **Colour:** no new tokens, and the colour rules are intact (jade only for actions, no champagne).

**PASS:** 0 P0 and 0 P1. All five changes are in and nothing regressed. One P3, a missing no-JavaScript test, stays open but doesn't block.
