# Split sign-in page: final specification

4 December 2026. The art director (the lead) wrote this from the four proposals in this folder: `art-director-proposal.md`, `design-pro-proposal.md`, `ui-ux-pro-max-proposal.md` and `design-taste-proposal.md`.

It answers the owner's request in `BRIEF.md`: half of the page is the logo with a small motion, and the other half is today's sign-in card.

This is design only. No application code was changed. It is ready to implement as written; where a value is given, use that value.

## 0. Decisions in brief

| Question | Decision |
| --- | --- |
| Motion | **The logo assembles once.** The two mint parts of the PLAYORA wordmark, the P and the O ring, move into place around letters that are already painted. It lasts 1.16 s, then stays still. |
| When it plays | **Once per page load, when the card first appears.** It never plays while the session-check loader shows, and it never replays between steps. |
| Ground | **The logo half is flat `--surface-sunken` (`#030a07`)**, with a 1 px `--line` hairline at the seam. The card half stays on `--canvas`. |
| ≥ 1024 | **Halves, `1fr 1fr`.** The logo is on the inline-start side and the card on the inline-end side. The card's small mark is hidden. |
| 768–1023 | **Today's single card, unchanged.** |
| < 768 | **Today's page, unchanged.** The card comes first. |
| Small mark | **Hidden only while the split shows.** |
| Admin and pro | **Identical to customer.** No caption and no new strings. |
| DOM | **The card comes first in the DOM.** The logo stage is a `div` with `aria-hidden="true"`, and its SVG has `focusable="false"`. |
| 200% text and zoom | **The split is a container query in `rem`**, so larger text or zoom collapses it to today's single card. |

## 1. Layout

### 1.1 Markup (`SignInLayout`, when `enabled`)

```
div.sign-in-layout[data-layout="split"][data-portal]     ← container "sign-in"
  div.sign-in-split                                       ← the grid
    div.sign-in-panel[data-register="ledger"]             ← FIRST in the DOM: today's card, unchanged
      p.sign-in-mark (32 px symbol + "PLAYORA")
      {children}
    div.sign-in-brand[aria-hidden="true"][data-brand]     ← SECOND in the DOM: the logo stage
      div.sign-in-brand-frame
        svg (§2)
```

- **No landmark.** The stage is a plain `div`: no `aside`, `section`, `figure` or role. Screen readers hear nothing new, and the tab order is exactly today's.
- **Always in the server HTML.** The stage is server-rendered at every width and only shown or hidden by CSS, so nothing appears late.
- **Content only.** The stage has no text, no images and no links.

### 1.2 Grid and breakpoints

The split is a **container query on `.sign-in-layout`**, not a media query:

```
.sign-in-layout { container: sign-in / inline-size; }
@container sign-in (min-width: 64rem) { … split … }
```

At the default 16 px root, `64rem` is exactly 1024 px. Two things collapse it to today's single card, with no extra rule:
- **Browser zoom:** at 200% zoom a 1440 window is 720 CSS px wide.
- **Larger root text:** browser text size or the site's own text-size setting raises the root font size, so `64rem` grows. At 200% text it is 2048 px.

This replaces the separate container-query hide that ui-ux-pro-max (`12rem`) and design-taste (`20rem`) proposed. Each half is then always at least 32rem.

**Below the split (every width under 64rem)**, the page is today's, byte for byte in layout:
- `.sign-in-brand { display: none; }`, so its animation never starts.
- `.sign-in-split` takes today's `.sign-in-layout[data-layout="card"]` rules:
  - `display: grid`;
  - `justify-items: center`;
  - padding `clamp(48px, 12vh, 120px) var(--wrap-margin) var(--space-12)`;
  - the panel at `inline-size: min(100%, 400px)`;
  - `padding: var(--space-6)`, or `var(--space-8)` from 768 px. Keep that rule as a 768 px media query, as today.
- The small mark shows.

**At the split (≥ 64rem):**

| Element | Rules |
| --- | --- |
| `.sign-in-split` | `grid-template-columns: 1fr 1fr`<br>`padding: 0`<br>`min-block-size: calc(100svh - var(--header-h))` |
| `.sign-in-panel` | `grid-column: 2; grid-row: 1`<br>`justify-self: center; align-self: start`<br>`margin-block: clamp(48px, 12vh, 120px) var(--space-12)`<br>Width and padding unchanged (400 px, `--space-8`). |
| `.sign-in-brand` | `display: block`<br>`grid-column: 1; grid-row: 1`<br>`align-self: stretch`<br>`background: var(--surface-sunken)`<br>`border-inline-end: 1px solid var(--line)` |
| `.sign-in-brand-frame` | `position: sticky`<br>`inset-block-start: var(--header-h)`<br>`block-size: calc(100svh - var(--header-h))`<br>`display: grid; place-items: center`<br>`padding-inline: var(--space-8)` |
| `svg` | `inline-size: clamp(280px, 30vw, 460px)`<br>`block-size: auto`<br>`aspect-ratio: 551 / 104`<br>`display: block`<br>`overflow: visible` |
| `.sign-in-mark` | `display: none` |

- **Column placement:** the explicit `grid-column` values put the stage first in visual order and the card second, while the DOM order stays card first.
- **Logo size:** about 307 px wide at 1024 px, 384 px at 1280 px and 432 px at 1440 px. It caps at 460 px.
- **Logo position:** the logo is centred in the visible area below the header. The sticky frame keeps it centred while the tall admin and pro cards (about 725–775 px) scroll.
- **Full bleed:** the page is already full width at sign-in (`.page.portal-sign-in` and `.admin-entry .identity-page.portal-sign-in` set `max-width: none; padding: 0` in `sign-in.css`). Confirm that the split reaches both viewport edges on all three portals. In particular, `account.css`'s `.portal-sign-in { max-width: 60rem }` must keep losing to that rule.
- **The card:** the panel keeps its top alignment, so an error grows downward and nothing above it moves. Its content and order are unchanged at every step.
- **The divider:** the hairline is the only divider: no shadow, gap, gradient or glow.

## 2. The SVG

The SVG is inlined in `sign-in-layout.tsx` from `frontend/public/brand/playora-dark.svg`, with two paths split so CSS can move their parts. It is a static constant, the same on the server and the client, so hydration can't mismatch and remount it.

- The colours are the asset's own: mint `#b4e8cb` and ivory `#eeeae0`.
- It uses **no jade** (jade is for actions) and **no champagne** (champagne is for money).

```html
<svg viewBox="0 0 551 104" focusable="false" fill-rule="evenodd" class="sign-in-brand-logo">
  <g class="brand-letters" fill="#eeeae0">
    <path transform="translate(105 22)" d="M0 0H33Q53 0 53 18T33 36H18V60H0V25H31Q36 25 36 18T31 11H0Z"/>
    <path transform="translate(164 22)" d="M0 0H18V44H46V60H0Z"/>
    <path transform="translate(216 22)" d="M0 60 25 0H43L68 60H48L43 47H23L18 60ZM28 33H38L33 18Z"/>
    <path transform="translate(284 22)" d="M0 0H21L34 21 47 0H68L43 37V60H25V37Z"/>
    <path transform="translate(416 22)" d="M0 0H32Q53 0 53 18Q53 30 40 34L59 60H37L18 35V60H0V25H29Q35 25 35 18T29 11H0Z"/>
    <path transform="translate(475 22)" d="M0 60 25 0H43L68 60H48L43 47H23L18 60ZM28 33H38L33 18Z"/>
  </g>
  <g class="brand-mint" fill="#b4e8cb">
    <path class="brand-p"     d="M12 4H45C65 4 76 17 76 35S64 65 45 65H39V43L55 32 30 18V33L4 51V18Q4 4 12 4Z"/>
    <path class="brand-shard" d="M4 62 29 44V80L4 97Z"/>
    <g transform="translate(351 20)">
      <path class="brand-arc-a" d="M43 4A30 30 0 0 0 7 51L19 39A14 14 0 0 1 34 18Z"/>
      <path class="brand-arc-b" d="M51 10 39 22A14 14 0 0 1 23 44L11 56A30 30 0 0 0 51 10Z"/>
    </g>
  </g>
</svg>
```

- **Check the paths:** at rest the drawing must match `playora-dark.svg` pixel for pixel. Overlay the two at 460 px; a difference count of 0 is the acceptance.
- **Size:** about 1.1 KB inline, plus about 1.2 KB of CSS (§3), both in the sign-in route. There are no new requests and no image file.
- **`direction: ltr`** is set on the SVG. The wordmark is never mirrored in RTL.
- **`aria-hidden`** sits on the stage, so it covers the SVG.

## 3. Motion

### 3.1 Keyframes

Only the four mint parts move, and only `transform` and `opacity` change. The letters never move or fade, because the redesign keeps "no text motion". Nothing in the stage loops.

| Part | Selector | From | To | Duration | Delay | Easing | Origin (`transform-box: fill-box`) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Upper P | `.brand-p` | `opacity: 0; transform: scale(0.96)` | `opacity: 1; transform: none` | 480 ms | 0 | `cubic-bezier(0.16, 1, 0.3, 1)` | `center` |
| Lower shard | `.brand-shard` | `opacity: 0; transform: translateY(14px)` | `opacity: 1; transform: none` | 480 ms | 120 ms | same | `center` |
| Ring arc A | `.brand-arc-a` | `opacity: 0; transform: rotate(-120deg)` | `opacity: 1; transform: none`, with opacity reaching 1 at 45% | 900 ms | 260 ms | same | `22px 26px` |
| Ring arc B | `.brand-arc-b` | `opacity: 0; transform: rotate(120deg)` | `opacity: 1; transform: none`, with opacity reaching 1 at 45% | 900 ms | 260 ms | same | `18px 20px` |

- **Shape of the keyframes:** the arcs use `@keyframes brand-arc-a { from { opacity: 0; transform: rotate(-120deg) } 45% { opacity: 1 } to { opacity: 1; transform: none } }`, and the same for `brand-arc-b` with `+120deg`.
- **Fill mode:** `animation-fill-mode: both` on all four.
- **Settling:** everything settles at 1,160 ms, from 260 + 900.
- **The arc origins** are the ring's centre, (29, 30) in the ring's local coordinates, expressed against each arc's fill box. They were verified in `art-director/motion-filmstrip.png`. Keep `fill-box`: `view-box` inside the translated group is ambiguous.
- **SVG units:** the shard's `14px` is in SVG user units, which is about 12 CSS px at 460 px.
- **No pause control:** it settles in under 5 s and never loops, so D3 doesn't apply.

### 3.2 The trap: literal durations, never the motion tokens

- The server sends `html[data-motion="reduce"]` until hydration, and the `--dur-*` tokens become 0.01 ms under it.
- Keying the motion off `--dur-*` or `html[data-motion]` would finish the entrance before anyone sees it. Switching it after hydration would make the parts vanish and rebuild.
- **So the keyframes use the literal values above.** They live inside `@media (prefers-reduced-motion: no-preference) and (forced-colors: none)`, which the browser knows at first paint without JavaScript.
- **Do not use the `--ease-*` tokens either.** Write the cubic-bezier literally, so the motion can't drift if a token is retuned.

### 3.3 When it plays: `data-brand`

The stage carries `data-brand`, which takes one of three values:

| Value | Set by | Meaning | CSS |
| --- | --- | --- | --- |
| `wait` | Server HTML, and the client's first render | The session check is still running; the card shows the loader. | **Inside the motion media query only:** `.sign-in-brand[data-brand="wait"] svg { opacity: 0 }`. A failsafe reveal `animation: brand-reveal 0s 4s forwards`, where `brand-reveal` sets `opacity: 1`, shows the still logo if JavaScript never arrives. Outside the media query, `wait` shows the complete still logo. |
| `play` | `SignInLayout`, the first time `ready` becomes true in this page view | The card has appeared. | **Inside the motion media query only:** the svg is at `opacity: 1` and the four animations in §3.1 run. |
| `still` | `SignInLayout`, instead of `play`, when a JavaScript-read setting is off (§4), or on any later mount in the same page view | The complete logo, with no motion. | No animation and no hidden parts. |

**`ready`.** `SignInLayout` gets a new prop, `ready: boolean`. `identity.tsx` passes `ready={shown || Boolean(failure)}`: the moment the `<Loading>` state inside the card is gone, whether the card or its error panel replaced it.
- **No motion during the loader.** The stage is still during the session check on all three portals, so two moving P marks (the loader's orbiting P and the logo) never share the screen.
- **No broken logo during the loader.** The stage is empty during the loader, not a part-built "PLAY RA", and the brand arrives with the card.

**No replay.**
- The value only ever moves forward: `wait` → `play` or `still`. It never returns to `wait`.
- A module-level `let brandPlayed = false` is set to true when `play` is first applied. Any later mount of `SignInLayout` in the same page view starts at `still`.
- Moving between the email code, authenticator and recovery steps, or opening the "Lost access to your email?" dialog, therefore never replays it. This holds even if a step change remounts the layout.
- The flag is set only inside the effect, so server rendering never shares it between requests.

**Layout shift:** none. Every change is `opacity` or `transform` on SVG parts inside a frame whose size is fixed at first paint.

## 4. Motion off: the conditions and how each is read

In every case below, the complete, assembled logo is drawn and nothing moves.

| Condition | How it is read | Result |
| --- | --- | --- |
| `prefers-reduced-motion: reduce` | CSS: the keyframes and the `wait` hiding exist only inside `@media (prefers-reduced-motion: no-preference) and (forced-colors: none)`. | Still from first paint, at every `data-brand` value. |
| `forced-colors: active` | CSS: the same media query, plus `@media (forced-colors: active) { .sign-in-brand-logo path { fill: CanvasText } .sign-in-brand { border-inline-end-color: CanvasText } }`. | Still and visible. The ground follows the system Canvas. |
| The account's "Reduce motion" (`playora.motion` = `reduce`) | JavaScript, in the `ready` effect: `motionReduced()` from `ui/reduced-motion`, which also folds in the device setting. That module is already used by the booster build and is safe for admin and pro. | `still` instead of `play`. |
| "Animated scenes: Off" (`playora.scenes` = `off`) | JavaScript, in the same effect: a direct `localStorage.getItem("playora.scenes") === "off"` inside `try`/`catch`, where a storage error counts as not off. **Do not import `scenes/gate.ts`.** That is scene code, and the admin and booster builds must stay free of it (invariant 21; `check-scene-budget.mjs --boundary`). | `still` instead of `play`. |
| Below the split (< 64rem: phones, tablets, 200% zoom, 200% text) | CSS: `.sign-in-brand { display: none }`. | Not rendered, so it never animates. |

- **The two JavaScript-read settings never flash motion.** They are decided before `play` is ever set, because the stage waits at `wait` (empty under motion, still otherwise) until `ready`.
- **Save-Data and low device memory don't turn it off.** Those gates are for WebGL scenes. This is about 2 KB of CSS and SVG and needs no network or GPU budget.

## 5. RTL

- **The columns swap through `dir`.** `grid-column: 1` is the inline-start column, so in Arabic the logo half is on the right and the card on the left. The hairline uses `border-inline-end`, so it stays at the seam (`art-director/mock-1440-rtl.png`).
- **The wordmark is never mirrored.** It is a Latin brand mark, with `direction: ltr` on the SVG and no `scaleX(-1)`.
- **The motion doesn't flip.** It is vertical (the shard) and rotational (the arcs), all in the SVG's own coordinates.
- **The card is unchanged.** It already handles RTL.

## 6. Admin, pro and customer

- **All three portals are identical:** the same SVG, ground, motion, breakpoints and hidden mark.
- **No portal caption under the logo.** The card's h1 already says "Sign in to PLAYORA Admin" or "PLAYORA Pro", and the staff label sits under it.
- **No new strings**, so no catalog changes in any of the seven languages.
- **Invariant 21 holds:** this is CSS on inline SVG, with no three.js, no WebGL and no import from `scenes/`.

## 7. Files to touch

| File | Change |
| --- | --- |
| `frontend/app/identity/sign-in-layout.tsx` | • Add the `ready` prop.<br>• Render the markup in §1.1: the container, `.sign-in-split`, the panel first and the stage second, with the SVG in §2 as a constant.<br>• Set `data-layout="split"`.<br>• Keep `data-brand` in state (`"wait"` at first), set in one `useEffect` on `ready` (§3.3, §4), with the module-level `brandPlayed` flag.<br>• Replace the doc comment's R-010 line with the owner's 4 December decision. |
| `frontend/app/identity/identity.tsx` | Pass `ready={shown \|\| Boolean(failure)}` to `<SignInLayout>` at its one call site, about line 2048. No other change. |
| `frontend/app/identity/sign-in-gate.css` | • Move today's `.sign-in-layout[data-layout="card"]` rules to `.sign-in-split`, below the split.<br>• Add the container declaration, the `@container sign-in (min-width: 64rem)` split rules, the stage, frame and SVG rules, the keyframes and `data-brand` rules inside the motion media query, and the forced-colours rules.<br>• Keep it in `@layer features`.<br>• Nothing goes in the root stylesheet, which is at 9,210 of 9,216 gz bytes. |
| `frontend/app/identity/sign-in.css` | Add `@container sign-in (min-width: 64rem) { .sign-in-mark { display: none; } }` next to the existing `.sign-in-mark` rules. |
| `frontend/app/identity/sign-in-layout.test.tsx` | Update and extend (§8.1). |
| `frontend/tests/portals/browser.test.mjs` | `healthySignInScene`: expect `data-layout="split"`. Expect `.sign-in-mark` to be visible below 1024 px and hidden at 1024 px and up. The "brand marks only, never artwork" image check stays. |
| `frontend/tests/server.test.mjs` | Around line 884: expect `data-layout="split"`, one `.sign-in-brand` with `aria-hidden="true"` and `data-brand="wait"`, and still no `sign-in-story` and no `sign-in-gate-carved`. |
| New: `frontend/tests/e2e/sign-in-split.spec.ts` | The browser cases in §8.2. |
| `DESIGN.md` | §9. |

## 8. Tests

### 8.1 Component (`sign-in-layout.test.tsx`)

- **DOM order:** the first element child of `.sign-in-split` is `.sign-in-panel`, and the second is `.sign-in-brand`.
- **Hidden from assistive technology:**
  - `.sign-in-brand` has `aria-hidden="true"` and no role, and it contains no focusable element;
  - the SVG has `focusable="false"`;
  - there is no `aside`, `section` or `figure`;
  - `getAllByRole("heading", { level: 1 })` still returns one heading.
- **Assets:** still exactly one `img` (the card mark) and exactly one `svg` in the stage. Still no `.aperture`, `picture` or `.sign-in-gate`.
- **`data-brand`:**
  - it is `wait` while `ready` is false;
  - it becomes `play` when `ready` turns true;
  - with `playora.scenes` = `off` in localStorage it becomes `still`;
  - with `playora.motion` = `reduce` it becomes `still`;
  - a second mount in the same module instance starts at `still`;
  - with `ready` flipping true → false → true it never returns to `wait` and never re-enters `play`.
- **Layout off:** with `enabled={false}` it still renders only its children.

### 8.2 Browser (Chromium; WebKit where the harness has it)

Run on the customer, admin and pro portals:

1. **Split at 1440, 1280 and 1024 px:**
   - The stage is visible on the inline-start side, and its inline-end edge equals the panel cell's start.
   - The logo is centred in the visible area below the header (±2 px).
   - `.sign-in-mark` is hidden.
   - It matches `art-director/mock-1440.png` and `mock-1024.png` in layout.
2. **Today's page at 1023, 768 and 390 px:** the stage is not rendered (`display: none`) and the mark is visible. Panel geometry matches today's live page to the pixel.
3. **RTL:** in Arabic at 1440 px, the stage is on the right and the card on the left. The SVG's computed `direction` is `ltr` and it has no mirror transform.
4. **Tab order:** the first five focus stops are identical to today's at 1440 and 390 px. Nothing in the stage is focusable.
5. **The loader:** delay the session response by 1.5 s. During the delay `data-brand` is `wait` and `document.getAnimations()` on the stage's paths is empty. After it, `data-brand` is `play`, and all four animations finish within 1,300 ms.
6. **No replay:**
   - Go from the email step to the code step, and on staff to the authenticator step, and open and close "Lost access to your email?".
   - The stage element is the same node (keep a reference), `data-brand` never returns to `wait` or `play`, and no new animation starts.
7. **Motion off:** each of these shows the complete logo with no running animation:
   - `prefers-reduced-motion: reduce` (emulated): `data-brand` may be `play`, but `getAnimations()` is empty;
   - `forced-colors: active` (emulated): fills compute to the system colour and the logo is visible;
   - `playora.scenes` = `off`: `data-brand` is `still`;
   - `playora.motion` = `reduce`: `data-brand` is `still`.
8. **Layout shift:** CLS is 0 on a cold load at 1440, 1024, 768 and 390 px, including while the logo assembles.
9. **200% text:** at a 1440 px viewport with the root font size at 200%, the split collapses to today's single card and the mark shows. **200% zoom** gives the same result (a 720 px viewport).
10. **Sticky:** on the tall admin card at 1440 × 800, scroll to the bottom. The logo stays in view, below the header, and never overlaps it.
11. **At rest:** the settled logo matches `playora-dark.svg` at 460 px (overlay difference 0).

### 8.3 Repository checks

- `check-scene-budget.mjs --boundary` passes: there is no scene code in the admin or booster builds.
- `check-home-budget.mjs` passes, and the root CSS stays at or below 9,216 gz bytes.
- The localization catalog check passes, with no new keys.
- `sign-in-gate.css` and `sign-in.css` together grow by less than 1.5 KB gz.

## 9. DESIGN.md change

R-010 is released **for the brand wordmark on the sign-in page only**, by the owner's decision of 4 December 2026. Replace these three lines.

**§1.1, line 223.** Replace "Sign-in carries no art in any portal (R-010)." with:

> Sign-in carries no art in any portal (R-010), with one exception the owner decided on 4 December 2026. From 1024 px, half of the sign-in page shows the PLAYORA wordmark on the sunken ground, assembling once in 1.16 s and then still. It is the brand mark only: no game art, characters, scenes or WebGL.

**§4.5 table, line 493.** Replace the row with:

> | Sign-in card | about 400 px | All three sign-in portals (R-010, as amended 4 December 2026). From 1024 px the card sits in the inline-end half beside the wordmark stage. |

**§6.9 table, line 768.** Replace the "Sign-in card" row's first sentences with:

> **Sign-in page** (R-010, as amended 4 December 2026, owner decision). Below 1024 px, or at large text or zoom, the page is one card of about 400 px on `--canvas`, as before. From 1024 px (`64rem`, a container query) the page splits into halves:
> - **The inline-start half** is the logo stage: flat `--surface-sunken`, with a 1 px `--line` hairline at the seam. It holds the inline `playora-dark.svg` wordmark at `clamp(280px, 30vw, 460px)`, sticky and centred below the header, `aria-hidden`.
> - **The inline-end half** is the card, which hides its small mark.
> - **The motion:** the P and the O ring assemble once when the card first appears (1.16 s, transform and opacity only, literal durations under `prefers-reduced-motion: no-preference`). It never plays during the session-check loader and never replays between steps. It is still under reduced motion, forced colours, the account's Reduce motion and "Animated scenes: Off".
> - **The portals:** identical on customer, admin and pro. No game art, no WebGL and no text beside the logo.
>
> The card is centred in its half and top-aligned with `padding-block-start: clamp(48px, 12vh, 120px)`, so an error grows downward.

Then continue with today's text from "Order: wordmark, h1, …", adding "(the wordmark row is hidden from 1024 px)" after "wordmark".

Also add a new subsection after the last one in §15, "Owner decision: the split sign-in page (4 December 2026)", quoting the owner's request from `BRIEF.md` and pointing to this spec. Update `sign-in-layout.tsx`'s comment as well (§7).

## 10. Why not the other options

| Option | From | Why not |
| --- | --- | --- |
| **Outline trace** (a 0.4-opacity mint stroke draws the P and the arcs with `stroke-dashoffset`, then fades) | ui-ux-pro-max | It adds a second, fainter drawing on top of a finished logo. At 430–460 px a thin translucent stroke reads as a ghost or glow, and a dash-trace reveal is the most familiar stock logo animation. It decorates the mark instead of coming from its construction, and it runs longer: about 1.4 s plus the fade. |
| **O halves part and seal** (the arcs move 6 px apart along their slit, hold, then close) | design-taste | Right instinct: it comes from the mark itself and keeps the logo whole from the first paint. But 6 SVG units is about 5 CSS px at this size, which reads as a jitter, not a gesture. A small open-and-shut is also weaker than a lock turning into place, for a page whose job is unlocking an account. Its "painted whole" safety is kept differently here: the stage waits empty or still until the card is ready, so nothing is ever cut or snapped. |
| **Letters fade in first** | design-pro | The redesign keeps "no text motion". The letters are painted in one go with the card; only the mint parts move. design-pro's rotation and timing otherwise match this spec; −120° was kept over −90° because the filmstrip reads the lock more clearly. |
| **Flat `--canvas` under both halves, separated only by the gap** | ui-ux-pro-max, design-taste | The owner asked for the logo on "half of the page". On one flat ground a centred wordmark reads as a very large header logo floating beside a card, not as a half. One tone step to the existing sunken colour (already in the section rhythm, P-6) plus the redesign's hairline states the split with no gradient, glow or block of loud colour. |
| **Wordmark on the header logo's start edge, card on the header's end edge** | design-taste | Good alignment logic, but at 1440 px it pins the card to the far edge, away from where today's users find it. It also leaves both halves visibly off-centre. Centring each in its own half keeps the card where the eye expects it and keeps the brief's "card unchanged". |
| **768–1023: a 120 px logo band above the card** | design-pro | It pushes the card down 121 px on portrait tablets, and it puts a third PLAYORA (header, band, card mark) on one screen. The motion would also play exactly where the eye goes to fill in the form. |
| **768–1023: a `2fr`/`3fr` split with the symbol only** | ui-ux-pro-max | A 290 px column holds only the square symbol, which reads as an app icon and splits the brand identity. It squeezes the card to its 27rem minimum, and it is a second layout to build, review and test. |
| **A separate container-query hide on the stage (`12rem`/`20rem`)** | ui-ux-pro-max, design-taste | Covered more simply: the split itself is a `64rem` container query, so 200% text or zoom collapses the whole page to today's card. Each half is then never narrower than 32rem. |
| **Starting the motion at first paint with pure CSS** | (my own proposal) | On the login route the server HTML shows the session-check loader inside the card, so the logo would assemble beside the loader's orbiting P. The `ready` gate fixes that, and it costs one prop. |
| **A portal caption under the logo ("Admin", "Pro")** | considered | The h1 already names the portal. Centred under a left-heavy wordmark it looked like an afterthought, and it would need seven translations. |

## 11. Not covered

- Real devices, Safari on iOS, and screen readers, as in every round.
- The implementer's review round should check items 1–11 in §8.2 on the review servers.
