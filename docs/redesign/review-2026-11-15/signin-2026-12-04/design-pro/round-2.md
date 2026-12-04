**PASS**: 0 P0, 0 P1, 0 P2, 0 P3.

# design-pro · split sign-in · round 2 · build 2

4 December 2026. A read-only review of the five build-2 changes in `build-2/NOTES.md`.

**What I did:**
- Read the changed code: the effect in `sign-in-layout.tsx`, `--sign-in-bar` in `sign-in-gate.css`, and DESIGN.md §6.9.
- Diffed every build-2 capture against build 1 with ffmpeg, as a difference blend thresholded at 8/255.

**Not done:** I didn't render the build myself, and I didn't watch the motion at full speed.

## My round-1 findings

| Round 1 | Build 2 | Result |
|---|---|---|
| **P3-1:** the admin page scrolled 14 px further than needed | `--sign-in-bar` is set once: `calc(var(--header-h) + 1px)` for the storefront header with its border, and 78 px on `.admin-app`. Both the split's `min-block-size` and the frame use it. | **Fixed.** The literal 78 px now appears once. As a side effect, the customer and pro pages also no longer scroll 1 px (64 against 65). |
| **P3-2:** a session check over 4 s made the ring vanish and rebuild | When `ready` arrives, `revealed()` reads the reveal animation's `currentTime` on the SVG and chooses `still` from 3,900 ms. | **Fixed.** This is better than my suggested clock: it reads the actual animation, so it's also right after a client-side navigation. Below 64rem the stage is `display: none`, so it has no animation and the check returns false; the logo then plays unseen and becomes `still` after 1.3 s, which is harmless. |
| **P3-3:** with motion off, a remount blanked the logo for a frame | `brandDecided` is set on every decision, so a later mount starts at `still`. | **Fixed**, with a fresh-module unit test. |

**Also in this build:**
- **`play` becomes `still` after 1,300 ms** (the art director's finding), so showing the stage again (a resize across 64rem or a rotation) doesn't replay it.
  - The timer starts in the effect, after the commit that starts the CSS animations, so it can't fire before the 1,160 ms settle. The margin is 140 ms.
  - Switching to `still` drops the animations at their resting values, so nothing changes on screen.
- **DESIGN.md §6.9** now states the window width honestly (about 1,039 px with classic scrollbars), and covers both "shown again" and the slow-check case.

## Regressions

I found none.

| Capture | Against build 1 |
|---|---|
| `admin-1024`, `admin-1440`, `admin-390`, `admin-900`, `pro-390`, `pro-900`, `customer-text200-1440` | Byte-identical. |
| `customer-390`, `customer-900` | No pixel differs by more than 8/255. |
| Every split capture: customer, pro and Arabic at 1440 and 1024, and the admin authenticator | Only the anti-aliased edges of the mint P and the O ring differ. That's the settled `still` logo, drawn without the finished animation's identity transform, against build 1's settled `play`. The card and the layout are unchanged. |
| Filmstrip 0–1,200 ms | The same assembly by eye: the P and shard are in at 300 ms, the ring is locking, and the logo is whole by 1,200 ms. |

**One visible change, not a defect.** On customer and pro, the header's bottom hairline now shows at scroll 0: y 64 is `#2a4237`, where build 1 had `#06110d`.
- **Why:** the page no longer scrolls. With no scroll range, the header's scroll-driven "edge after 8 px" animation has no timeline, and `site-chrome.css` then shows the edge, as on any page that doesn't scroll.
- **Effect:** it now meets the stage's vertical hairline in a clean T, which suits the split.

## Not covered

- I didn't watch the motion at full speed.
- No WebKit/Safari, real devices, screen readers, or an actual resize or rotation.
