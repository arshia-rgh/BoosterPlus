# Split sign-in page: art director's proposal

4 December 2026. This answers `BRIEF.md`. It is design only: no application code was changed.

Mockups are in `art-director/`:
- `mock-1440.png`, `mock-1024.png` and `mock-1440-rtl.png` show the proposal;
- `motion-filmstrip.png` shows the motion from 0 to 1.2 s;
- `live-*.png` show today's three pages;
- `mockup.html` is the working mockup. It uses the real wordmark paths and the live card, cropped in unchanged.

## The idea in one line

The logo builds itself once. The two mint parts of the PLAYORA wordmark, the P and the ring in the O, swing in and lock into place around letters that are already there. It is done in about 1.2 s and then stays perfectly still. A sign-in is a lock, so the ring locking shut is the one gesture worth making. Nothing loops, so no pause control is needed (D3).

## 1. Logo treatment

- **Asset:** the vector wordmark `frontend/public/brand/playora-dark.svg`, drawn inline: the P mark, the six letters and the split-ring O, about 1 KB.
  - Not the PNG masters (they're soft at this size and can't be animated part by part).
  - Not the square symbol alone (it reads as an app icon, not a brand).
  - Inlining it lets CSS animate its parts. It needs two edits: split the P path into its two shapes (upper P and lower shard), and split the O path into its two arcs.
- **Colours:** keep the asset's own: mint `#b4e8cb` for the P and the ring, ivory `#eeeae0` for the letters. There is no jade (jade is for actions) and no champagne (champagne is for money).
- **Size:** `inline-size: clamp(280px, 30vw, 460px)`, height in proportion (104:551). That gives about 307 px at 1024, 432 px at 1440, and caps at 460 px.
- **Placement:** centred horizontally in the brand half. Vertically, it is centred in the brand half's visible area below the header, so it doesn't depend on how tall the card is at each step.
- **Text:** none. No tagline and no portal caption beside the logo, so there's nothing to translate.
- **Header and card mark:**
  - The site header stays as it is, including its small wordmark, because it carries navigation and the language switch.
  - The card's own 32 px mark (`.sign-in-mark`, which is in `SignInLayout`, not the card content) is hidden at ≥ 1024, where the big logo is beside it. That avoids three logos on one screen.
  - Below 1024 the mark stays exactly as today.
  - Everything else in the card is unchanged in content and order, as the owner asked.

## 2. Motion

Only the mint glyphs move. The letters are painted from the first frame and never move, because the redesign keeps "no text motion".

| Part | From | To | Duration | Delay | Easing |
| --- | --- | --- | --- | --- | --- |
| Upper P | opacity 0, scale 0.96 | 1, 1 | 480 ms | 0 | `cubic-bezier(0.16, 1, 0.3, 1)` (`--ease-out`) |
| Lower shard of the P | opacity 0, translateY 14 px | 0 | 480 ms | 120 ms | same |
| Ring arc A | opacity 0, rotate −120° | 0° | 900 ms | 260 ms | same (opacity reaches 1 at 45%) |
| Ring arc B | opacity 0, rotate +120° | 0° | 900 ms | 260 ms | same |

- The arcs rotate around the ring's own centre: (29, 30) in the ring's local coordinates. With `transform-box: fill-box`, that is `22px 26px` for arc A and `18px 20px` for arc B.
- Everything settles at 1,160 ms and stays still. There is no idle loop, no hover effect and no parallax.
- **It plays once per page load.** Moving between steps (email code, authenticator, recovery, the "Lost access" dialog) must not replay it. The brand half must stay mounted while the steps change inside the card. If a step change remounts `SignInLayout`, keep the aside outside the remounting part.
- **Only `transform` and `opacity` change**, on SVG parts, so there is no layout shift and nothing near money.

**Turning it off.** In every one of these cases the final, assembled logo is drawn with no motion:
- **`prefers-reduced-motion: reduce`:** CSS.
- **Forced colours:** CSS. The fills become `CanvasText`, so the logo stays visible.
- **"Animated scenes: Off":** a small read of the existing `playora.scenes` key in `localStorage` after hydration, which calls `finish()` on the aside's animations. Do not import `scenes/gate.ts`: that module is scene code, and admin and pro must stay free of it (invariant 21). At worst this setting shows a fraction of a second of motion before it snaps to the end. That is acceptable because it never plays backwards.

**Implementation trap.** Do not use the `--dur-*` tokens and do not key the motion off `html[data-motion]`.
- The server sends `html[data-motion="reduce"]` until hydration, and those tokens drop to 0.01 ms under it. The entrance would finish before anyone sees it, and switching after hydration would make the mint parts vanish and rebuild.
- Instead, put literal durations inside `@media (prefers-reduced-motion: no-preference) and (forced-colors: none)`. That is known at first paint and works without JavaScript.

## 3. Ground behind the logo

- The brand half is the P-6 sunken colour, `#030a07` (`--green-1000`), flat. The card half stays on `--canvas` `#06110d`, with the card on `--surface-1` as today.
- The two grounds differ by only a step, which is enough to read as two halves without a hard block of colour.
- There is no gradient (UNSLOP08 rules out gradients on UI surfaces), no glow, no texture, no game art and no characters. The owner asked for the logo only; R-010 is released only for the brand logo.

## 4. Split ratio and divider

- **Ratio:** halves, `grid-template-columns: 1fr 1fr`, full bleed under the header. The owner said "half", and at 1024 each half is 512 px, which holds the 400 px card with its 32 px gutters.
- **Divider:** one hairline, `border-inline-end: 1px solid var(--line)` on the brand half. That is the redesign's single divider language: no shadow and no gap.
- **Heights:** the brand half fills from the header to the bottom of the screen at least (`min-block-size: calc(100svh - header height)`). Its contents are sticky, so on the tall admin and pro cards (about 760–775 px) the logo stays in view while the card scrolls.
- **The card side:** the card keeps its column rules, centred in its half and top-aligned at `clamp(48px, 12vh, 120px)` from the top. Errors still grow downward and nothing above them moves.

## 5. Collapse

| Width | Layout |
| --- | --- |
| **≥ 1024** | The split as above. The card's 32 px mark is hidden. |
| **768–1023** | **Unchanged from today:** one centred card with its own mark. Halves would be 384–511 px, which squeezes the card against a cramped logo, and portrait tablets read better with the card alone. |
| **< 768** | **Unchanged from today:** the card first and full width. The header already carries the wordmark. |

The brand half is in the server HTML at every width, shown or hidden only by CSS, so nothing appears late and nothing shifts. Below 1024 it is `display: none`, and its animation doesn't run because it isn't rendered.

## 6. RTL

- The grid follows the writing direction, so in Arabic the brand half sits on the right and the card on the left (`mock-1440-rtl.png`). The divider uses `border-inline-end`, so it follows.
- The wordmark is a Latin brand mark. It keeps `direction: ltr` and is never mirrored.
- The motion is vertical (the shard) and rotational (the arcs), so nothing needs flipping.
- The card already handles RTL and is unchanged.

## 7. Admin and pro compared with customer

**They are identical.** All three portals get the same brand half: same asset, same ground, same motion.
- The card already names the portal ("Sign in to PLAYORA Admin" / "PLAYORA Pro" in the h1, plus the staff portal label). A caption under the logo would only repeat it. I tried one; centred under a left-heavy wordmark it looked like an afterthought.
- It needs no new strings in seven catalogs.
- The motion is pure CSS on inline SVG, with no three.js and no WebGL, so invariant 21 holds on admin and pro.

## 8. Accessibility and budget

- The brand half is `<aside aria-hidden="true">` with no focusable content. The page's h1 stays the card's h1. Tab order and screen-reader output are unchanged.
- Contrast: ivory and mint on `#030a07` are far above 3:1 for non-text graphics.
- All new CSS goes in `identity/sign-in-gate.css`, not the root stylesheet (the root is at 9,210 of 9,216 bytes). I estimate about 1 KB uncompressed plus the inline SVG paths, with no new requests.

## 9. Checks for the implementation round

These are for whoever implements it, not for me:
- `mock-1440.png` matches at 1440, 1280 and 1024. At 1023, 768 and 390 the page is pixel-identical to today's live page.
- RTL in Arabic at 1440.
- The motion runs only on first load. Moving between steps doesn't replay it. It is still under reduced motion, under forced colours (with the logo still visible) and with "Animated scenes: Off".
- CLS 0 on cold load at all widths.
- No three.js in the admin and booster bundles (`check-scene-budget.mjs --boundary`).
- The card's content is unchanged at every step on all three portals.

Not covered by me: real devices, Safari and screen readers.
