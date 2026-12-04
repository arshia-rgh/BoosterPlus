# Split sign-in · design-taste-frontend proposal

4 December 2026. Design only; no code was changed.

**What I looked at:**
- The three live pages at 1440, 1024, 800 and 390 (GET only).
- Today the card is 400 px wide and centred, at top 173 on the customer page. The admin card is 774 px tall, so at 1440 × 900 it already runs past the fold.
- `playora-dark.svg`. Its O is two mint halves split by a diagonal slit (the brand guide calls it the "portal O"), and its P has a play notch and a separate lower leg.

## The idea

The logo is set as type, at scale, on the same ground as the card, and lined up with the header's grid. The one motion uses something only this mark has: the portal O opens along its slit and seals again. Everything else stays still.

## Layout (≥ 1024)

- **Split:** two equal columns of the header's wrap (`1fr 1fr`, column gap `var(--space-12)`). That is the owner's "half of the page", measured on the same lines as the header.
- **Edges:** the wordmark starts on the header logo's inline-start edge. The card sits at the inline-end edge of its column, on the same line as the header's last item ("Sign in" / "Visit storefront"). Both content edges match the header's, instead of the card floating in the middle of its half.
- **The card:** unchanged in content and order, 400 px wide, with today's `padding-block-start: clamp(48px, 12vh, 120px)`. It stays top-aligned, so errors grow downward.
- **The logo column:**
  - The full `playora-dark.svg` wordmark, inlined, at `inline-size: min(100%, 560px)` (about 560 px at 1440, 430 px at 1024).
  - It keeps its own two fills: cream letters and the mint P and O.
  - It is `position: sticky` below the header, in a block of `100svh − header` with the mark centred vertically. The tall admin and booster cards can scroll while the logo stays in view. The block's size is fixed from the first paint, so there's no shift.
  - It is `aria-hidden`, has nothing focusable and adds no text, so there are no new translations and the Tab order is today's. The card comes first in the DOM, and the grid places it on the end side.
- **RTL:** the columns swap through `dir`. The wordmark and its motion are never mirrored, because a logo keeps its orientation.
- **For the art director:** at ≥ 1024 the card's own small "P PLAYORA" row repeats the big wordmark. I'd hide `.sign-in-mark` from 1024 up only, with CSS and no change to content. The brief says to keep the card unchanged, so this is your call.

## The dealt moment: the portal seals

- **When:** it plays once per page load, 400 ms after the card is shown. It never plays during the admin session-check loader, which would put two moving P marks on screen, and never when the step changes to the email code, authenticator or recovery. The layout must not remount between steps.
- **What moves:** only the O's two halves.
  - They part 6 px along the normal to their slit, in opposite directions: 300 ms, `cubic-bezier(.3, 0, .2, 1)`.
  - They hold for 150 ms.
  - They close: 450 ms, `cubic-bezier(.2, .8, .2, 1)`, with a firm stop and no overshoot or bounce.
  - The P, the letters and the ground don't move.
- **It starts and ends at rest.** The mark is painted whole and still from the first frame, so server rendering, `data-motion="reduce"` before hydration, or a cut-off run never hides or snaps it. Total 0.9 s, using `transform: translate` on two paths. It settles, so D3 needs no pause control.
- **I rejected a 180° turn** of the O: its halves aren't point-symmetric, so it would end in a snap. I also rejected any loop, breathing scale, glow or particles.
- **Off:** with `prefers-reduced-motion`, the account's "Reduce motion", "Animated scenes: Off" (read from the stored value; admin and pro must not import `scenes/`), and `forced-colors`. In forced colours the mark draws in `CanvasText`.
- **Code:** CSS and inline SVG only. No WebGL or three.js on any portal, and no image, font or extra request. About 1 KB of SVG and under 1 KB gz of CSS in `sign-in-gate.css`; the root CSS is not touched.

## The ground

- Flat `var(--canvas)`, exactly today's, under both halves.
- No panel behind the logo, no colour block, gradient, aurora, glow, noise or dividing rule. The column gap is the only separation.
- The logo is the art. Anything behind it would compete with it and pull the page toward the template look.

## Collapse

| Width | Layout |
|---|---|
| ≥ 1024 | The split above, with the dealt moment. A 1024 × 768 landscape tablet gets it too, with a 430 px wordmark. |
| 768–1023 | Today's single centred card, with no logo column. In a 240–300 px column the mark would only be a second header logo, not a half of the page, and a symbol-only variant splits the identity. The header still carries the wordmark. |
| < 768 | Today's page exactly. The card is first and nothing is added above it. |

**Safety net:** the logo column is an inline-size container. Below `20rem`, for example at 200% text or when the window is zoomed into a narrow width, the mark is hidden and the card stands alone.

## Avoiding the generic AI sign-in

What makes it generic, and isn't here:
- a brand-coloured or gradient half with the card floating in the middle of the other half (the Clerk/Auth0 template);
- a glass or shadowed card;
- glowing orbs, particles or a mesh;
- a "Welcome back" tagline, a testimonial, or three feature ticks under the logo;
- a breathing or looping logo;
- any game art.

What makes it PLAYORA's:
- the wordmark is set large as type on the page's own ground;
- both content edges sit on the header's grid lines;
- the one motion comes from the mark's own construction, the portal O, and it ends still.

## Checks for the build

- CLS 0 on all three portals at 1440, 1024, 768 and 390.
- The Tab order is unchanged, and axe is clean.
- Nothing scrolls sideways at 320.
- Arabic RTL captures.
- 200% text and 200% zoom.
- Reduced motion, forced colours and "Animated scenes: Off" show the still mark.
- The moment doesn't replay across the sign-in steps.
- The sticky mark doesn't overlap the header when the tall staff card scrolls.
