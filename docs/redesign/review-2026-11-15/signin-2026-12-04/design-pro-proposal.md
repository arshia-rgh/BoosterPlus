# Split sign-in · design-pro proposal

4 December 2026. This is a design proposal only; no code was changed.

**What I looked at:**
- The three live pages at 800 × 600: `playoragames.com/login`, `admin.playoragames.com/login` and `pro.playoragames.com/login`.
- `sign-in-layout.tsx`, `sign-in.css` and `sign-in-gate.css`.
- `public/brand/playora-dark.svg`.
- The motion tokens in `ui/tokens.css`.

**Today:** one 400 px card sits top-aligned on an empty canvas. The name PLAYORA appears twice above the fold: in the header wordmark and in the card's mark.

## The idea: the logo assembles once, then rests

The lockup already contains two pieces that can move without changing what the logo is:
- the **rising stroke**, which is the lower parallelogram of the P;
- the **segmented O**, which is two green arcs, the "portal" of Direction C.

On load, these pieces move into place, then the logo stays still. Nothing loops, so no pause control is needed (D3). There is no text motion: the letters only fade in.

| Step | What moves | Duration | Delay | Easing |
|---|---|---|---|---|
| 1 | The letters (P L A Y R A, one group) fade in from opacity 0 | 280 ms (`--dur-slow`) | 0 | `--ease-standard` |
| 2 | The rising stroke slides up its own diagonal by 14 SVG units (about 10 px on screen), from opacity 0 to 1 | 600 ms | 120 ms | `--ease-out` |
| 3 | The two O arcs turn into place, from −90° to 0° about the O's centre, from opacity 0 to 1 | 900 ms | 240 ms | `--ease-out` |

- **Total:** about 1.14 s, then the logo is completely still.
- **Properties:** `transform` and `opacity` only.
- **Fill mode:** `both`, so the animation finishes in CSS even if JavaScript fails.
- **When it plays:** once per page load. The logo half stays mounted while the card moves through the email-code, authenticator and recovery steps, so the steps don't replay it.
- **No hover or pointer effects.**

## Logo treatment and ground

- **The logo:** inline the `playora-dark.svg` paths in the layout, about 1 KB, with no new request, and group the stroke and the O so CSS can target them.
  - Size: `inline-size: clamp(280px, 28vw, 440px)`.
  - Colours: the existing brand fills, sage `#b4e8cb` and off-white `#eeeae0`. That keeps jade for actions and champagne for money.
  - No glow, gradient, blob or caption.
- **The ground:** the logo half sits on `--surface-sunken`, a flat fill, and the card half keeps `--canvas`.
- **The divider:** a single 1 px `--line` rule at the seam, running from under the header to the bottom of the viewport.
- **Sticky:** the logo half is `position: sticky`, centred in `100svh` minus the header height. When an error makes the card longer and the page scrolls, the logo stays centred.

## Split, divider and collapse

| Width | Layout |
|---|---|
| **≥ 1024** | Two equal columns, `1fr 1fr`, with the logo half in column 1 and the divider between them. The card is centred in its half and keeps today's top padding, `clamp(48px, 12vh, 120px)`. The card's own small mark is hidden here, because the large logo sits beside it. This is my one change to the card; the art director can keep the mark instead. |
| **768–1023** | No split, because 384 px halves can't hold the 400 px card. Above the card, a **120 px** band on `--surface-sunken` holds the lockup at 240 px wide and plays the same assembly. Under it is a 1 px `--line` bottom rule, then the card exactly as today. |
| **< 768** | No logo band at all: the card comes first, as it does today, and keeps its small mark. No motion. |

- **Source order:** the card comes **first** in the DOM and the logo half **second**. On wide screens a grid column placement (`grid-column: 1`) moves the logo half to the start side. Tab order and screen readers reach the form first, and phones need no reordering.
- **Accessibility:** the logo half is `aria-hidden="true"`. The card's heading already names PLAYORA, so the half adds no new text and no new translations.
- **Layout shift:** none. The grid and the 120 px band are fixed at first paint.

## RTL

Logical grid columns mirror automatically: in Arabic the logo half sits on the right, the card on the left, and the divider stays at the seam.

The logo itself is never mirrored. It's a Latin wordmark, and its motion directions (the stroke's diagonal, the O's rotation) stay in the SVG's own coordinates.

## Motion off

The motion is off in four cases. In each one the logo is drawn in its settled state from the first frame:
- **Reduced motion:** the keyframes sit inside `@media (prefers-reduced-motion: no-preference)`, so a reduced-motion device never gets them.
- **The site's motion setting:** when `useMotionReduced()` (from `ui/reduced-motion`) is true, the layout sets `data-motion="off"`, which applies `animation: none`.
- **"Animated scenes: Off":** the layout also sets `data-motion="off"` when the stored `playora.scenes` value is Off. It reads that `localStorage` key directly rather than importing `scenes/gate`, so the admin and pro builds stay free of scene code (invariant 21).
- **Forced colours:** no motion, and the fills become `CanvasText`.

If one of the last two settings switches on just after hydration, the pieces snap to rest. They never jump away from rest.

## Portals

The customer, admin and pro portals get the same logo, the same motion and the same ground.
- It's one component and one CSS block in `sign-in-gate.css`, an estimated 0.6 KB gz, with nothing added to the 9 KiB root.
- It's pure CSS and SVG, with no WebGL and no three.js.
- The staff portals already say "Admin" or "Pro" in the card heading and the header, so the logo half adds no portal label.

**I recommend against** giving staff a quieter variant: a single 1.1 s assembly that settles doesn't make a work panel less plain, and two variants would double what has to be reviewed.

**Not covered:** I didn't prototype this or measure it in a browser. The −90° turn of the O should be checked at full speed, because the art director may prefer −45°.
