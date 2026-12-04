# Split sign-in · ui-ux-pro-max proposal

4 December 2026. Weighted for usability, accessibility and responsiveness. This is a design proposal only; no code was changed.

**What I looked at:**
- The live pages at 800 and 1440 px wide.
- At 1440 the customer card is 400 × 565 at top 173, under a 65 px header.
- On admin, the session check briefly shows the P symbol with an orbiting ring before the card appears.
- `sign-in-layout.tsx`, `sign-in.css` and `sign-in-gate.css`.
- The motion rules in DESIGN §11. Note that `<html data-motion="reduce">` is the server default until hydration.

## 1. Layout and split (≥ 1024)

- **Columns:** `grid-template-columns: minmax(0, 1fr) minmax(min(100%, 30rem), 1fr)`. That gives an even split at 1440. At 1024 it is about 544 / 480.
- **Logo position:** the logo goes on the inline-start side and the card on the inline-end side. In RTL both swap with no extra rule, because CSS grid follows `dir`.
- **The card:**
  - It is unchanged: about 400 px wide, centred in its column, the same content and order.
  - It keeps today's `padding-block-start: clamp(48px, 12vh, 120px)`, so errors grow downward.
- **The logo stage:**
  - A fixed box of `block-size: min(560px, 100svh − header − 48px)`, aligned to the same top as the card.
  - It is sized from first paint, so it never moves, and an error or step change in the card never moves it.
- **Ground:** plain `--canvas`, with no panel, no gradient, no glow and no divider. The column gap is the only separation.
- **Mark:**
  - The existing `playora-dark.svg` wordmark, inlined so its paths can animate.
  - Width `clamp(240px, 28vw, 420px)`.
  - It keeps its own colours: cream letters and the brand mint on the P and the O.
  - Never mirror it in RTL; logos keep their orientation.
- **Not added:** no tagline and no new text, so nothing needs translating in the seven catalogs.

## 2. Focus order and landmarks

- **DOM order:** the card comes first and the logo stage second; grid placement puts the logo on the start side. The logo half has nothing focusable, so focus order and reading order are exactly today's: header, then the card's fields.
- **Markup:** the logo stage is a `div aria-hidden="true"`. The SVG inside it has `focusable="false"`, no `<title>` and no role.
- **No new landmark:** no `aside`, `section` or `figure`. The route's existing `main` still holds the card, and screen readers hear nothing new.
- **Skip link:** "Skip to content" lands where it does today.

## 3. Collapse

| Width | Layout |
|---|---|
| ≥ 1024 | The split in §1, with the wordmark and its motion. |
| 768–1023 | Still split, with columns `2fr` (logo) and `minmax(min(100%, 27rem), 3fr)` (card). The logo stage shows the **symbol only** (`playora-symbol.svg` paths, 120–160 px), static or with the same one-shot motion. At 768 the logo column is about 290 px. |
| < 768 | The logo stage is `display: none`, and the page is today's single card. The card's own mark and the header carry the brand, so the card stays first and nothing pushes it down on a phone. |

**Safety net:**
- The stage is an inline-size container, and `@container (inline-size < 12rem)` hides the mark. The layout then falls back to the card alone whenever the logo column gets too narrow.
- This is the one container query; there are no new media widths, only 768 and 1024 from the allowed set.

## 4. 200% text and zoom

- **200% zoom:** a 1440 window becomes 720 CSS px, so the < 768 rule applies and only the card shows.
- **Text-only enlargement:** the card column's minimum is in `rem` (30rem), so it grows with the user's font size. The logo column shrinks first and is then hidden by the container query, and the card never drops below its text.
- **Short windows** (1280 × 720, 1024 × 600): the stage height is capped by `svh`. The page scrolls with the card, and there's no inner scroll.

## 5. Motion

**The mark is painted complete and still from the first frame.** The motion is an extra layer on top of it, so starting it, cutting it at hydration or skipping it never snaps, hides or moves the logo.

**The sequence:**
- About 200 ms after the card shows, a thin outline in the logo's own mint (stroke opacity 0.4) traces the P symbol once (`stroke-dashoffset`, 900 ms, `--ease-out`).
- Overlapping it, the outline traces the two arcs of the mint O until they meet (700 ms): the portal closing.
- The outline then fades over 300 ms.
- **Everything is still by about 1.6 s.**
- It uses only `stroke-dashoffset` and `opacity`, with no layout properties.

**When it plays:**
- **Once per page load.** Moving between the email-code, authenticator and recovery steps must not replay it, so the layout must not remount between steps; check this in the build.
- Only once the card is shown, never during the session-check loader. That keeps two moving P marks off the screen at the same time.

**Why a one-shot:** it ends well within 5 s, so D3 needs **no pause control**, with no button, no new focus stop and no translations. I recommend against a looping ambient effect. It would need a visible Pause in all seven languages, an extra Tab stop beside the sign-in form, and it would compete with the one task on the page.

**Colour:** mint is the logo's own fill, already shown in every header. The motion adds no jade action colour, no champagne, no violet and no blur.

## 6. When the motion is off

The logo is static and complete in each of these cases:
- **`prefers-reduced-motion: reduce`:** the trace is never rendered.
- **The account's "Reduce motion" setting** (`data-motion="reduce"` after hydration): the outline layer is removed.
- **"Animated scenes: Off":** the layout reads the stored `playora.scenes` value with a two-line check. Admin and pro must not import `scenes/`, because of invariant 21.
- **`forced-colors: active`:** the outline is hidden, and the mark draws in `CanvasText`.

Admin and pro get CSS and inline SVG only, with no WebGL and no three.js.

## 7. Cost and checks

**Cost:**
- About 1.2 KB gz of CSS, added to `sign-in-gate.css`; the root CSS is not touched.
- About 0.9 KB of inline SVG in the shared layout.
- No JavaScript beyond the scenes check, no images and no fonts.

**Checks for the build:**
- CLS 0 on all three portals at 1440, 1024, 768 and 390.
- The Tab sequence is identical to today's.
- axe is clean.
- Nothing scrolls sideways at 320 px.
- RTL captures in Arabic.
- The page works at 200% zoom and at 200% text size.
- Reduced motion, forced colours and "Animated scenes: Off" all show the static mark.
- The motion does not replay across the sign-in steps.
