# Sign-in logo: the steel plate

Design proposal, 5 December 2026. Author: the design agent for
`feature/premium-metallic-playora-logo`. Status: implemented; amended in review round 1 (see `REVIEW.md`): the mint
band's two brightest stops, the body-light mix, the highlight's strength and
width, the slow-device guard, and (round 2) the tilt, now 8° / 5° under a 1000 px
perspective. The build writes the tilt as `svg.style.transform` and clears it
at rest instead of the CSS rule in §6.2; that deviation is accepted.

Owner's request: turn the sign-in logo into "a premium, physically crafted
metallic object rather than a regular flat image", with a white light
reflection that follows the pointer, in the spirit of the card on
pinkcard.cc, without copying it. The split layout and every sign-in function
stay as they are.

Files beside this one:

| File | What it shows |
|---|---|
| `prototype.html` | Reference prototype with the final values. Open it in a normal browser window. It uses inline `<style>` and `<script>` for convenience only; production must not (§6). |
| `00-before-1440.jpg` | The page today at 1440 × 900 |
| `01-proto-in-layout-1440.jpg` | The metal logo in the real page at 1440 × 900, rest pose |
| `02`–`06-…-2.7x.png` | Close views: rest, light on the Y, light on the P with left tilt, light below, light lower right with tilt |
| `07`–`10-final-…-1.8x.jpg` | The final values: rest, light on the Y, light at the centre (rim faded out), start of the intro light pass |

All captures are Chromium at device pixel ratio 2, with the prototype injected
into the running `/login` page. §9 lists what was not checked.

---

## 0. The decision in one paragraph

The wordmark becomes one machined steel plate, lit by one light. The faces are
satin-brushed, the edges are a polished chamfer, and the plate has a visible
thickness. The P mark and the O ring are the same plate with a mint lacquer on
the face, so the two-tone identity survives. The light sits upper left at rest.
On the logo half of the page it follows the pointer: a soft white highlight
travels over the brushed faces, the chamfers that face the light flash, the
reflection band in the metal slides, and the plate turns a few degrees toward
the pointer. When the pointer leaves, everything eases back and stops. It is
drawn by an SVG lighting filter inside the logo's own inline SVG: no canvas,
no WebGL, no three.js, no new dependency, no new request, and it is complete
in the server HTML without JavaScript.

## 1. Approaches considered

| | Approach | Verdict |
|---|---|---|
| A | **CSS layers**: gradient fills, a sheen gradient moved by `--px/--py` with `mix-blend-mode: screen`, `drop-shadow` for depth (PinkCard's own technique) | Rejected. Without a metal photograph underneath, it is exactly "a white logo with a gradient and a CSS shadow". The sheen is a flat band that ignores the letter edges, so nothing reads as a surface. It also needs the logo duplicated as a mask. |
| B | **SVG lighting filter** in the existing inline SVG: a height map from the silhouette, `feDiffuseLighting` and `feSpecularLighting` with a point light moved by the pointer | **Chosen**, combined with C. The light is computed per pixel from a real height map, so chamfers catch it on the side that faces it and lose it on the other, which is what makes metal believable. Declarative markup, present in server HTML, complete without JavaScript. |
| C | **Reflection gradient + small 3D tilt**: a user-space linear gradient as a studio reflection across the whole wordmark, slid by the tilt; `perspective()` on the SVG | Used as the second half of the chosen design. Lighting alone gives grey plastic; polished metal also needs something to reflect. |
| D | **Canvas 2D** normal-mapped shading in JavaScript | Rejected. Blank without JavaScript, per-pixel work on the main thread, and it duplicates what the filter does natively. |
| E | **Raw WebGL shader** (a quad with an SDF of the logo, PBR-style shading) | Rejected. Highest ceiling, but the logo would not exist in server HTML, it needs a second no-JS drawing, it risks the staff-build scene boundary (`check-scene-budget.mjs --boundary`), and context loss and GPU cost are out of proportion for one logo. |

## 2. Material

One plate of steel, finished the way a watch case is: brushed faces, polished
edges.

- **Faces.** Satin steel brushed horizontally. Fine grooves run along the
  wordmark; they are both a slight variation in tone and a real bump in the
  height map, so the highlight stretches along the grain the way it does on
  brushed metal.
- **Chamfer.** A 2.2-unit bevel (of the 551-unit drawing) inside every edge,
  including the counters of the A, the P, the R and the O ring. It is smooth,
  with no grain, so it gives clean hard glints.
- **Thickness.** A dark side wall shows 2.4 units below the face (the plate
  seen from slightly above). It shifts with the tilt.
- **Letters L A Y R A and the wordmark's P.** Neutral, slightly cool steel.
  The brightest point of the reflection is a warm white, `#fafaf5`, the
  heritage of the flat ivory `#eeeae0`.
- **P mark and O ring.** The same plate with a mint lacquer on the face,
  `#b4e8cb` at the middle of its reflection band. The chamfer and the white
  highlight behave the same as on the steel.
- **Not in the material:** gold, champagne, violet, jade, rainbow or
  iridescent tints, glow, bloom, a blurred floor shadow, a reflection under the
  logo. The ground stays flat `--surface-sunken` with the hairline seam.

### 2.1 Reflection gradients (exact stops)

Both gradients: `gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="0"
spreadMethod="repeat"`, rest `gradientTransform="translate(30 0) skewX(-30)"`.
User-space units make one continuous band across the whole wordmark instead of
one band per letter. The period is 300 units, so about two bright bands cross
the logo.

| Offset | Steel `#brand-env` | Mint `#brand-env-mint` |
|---|---|---|
| 0 | `#5f6a6a` | `#74ad90` |
| .16 | `#858f8e` | `#90c8aa` |
| .30 | `#c2cac8` | `#bfeed6` |
| .345 | `#f4f5f0` | `#cff4e0` |
| .43 | `#fafaf5` | `#d9f8e7` |
| .47 | `#cfd6d3` | `#b4e8cb` |
| .50 | `#727d7c` | `#7fbd9d` |
| .58 | `#3f4948` | `#528c70` |
| .70 | `#5d6867` | `#6ea88b` |
| .86 | `#a7b0af` | `#a2d9bc` |
| 1 | `#5f6a6a` | `#74ad90` |

The hard fall from .47 to .58 is the horizon line of a studio reflection. It is
what separates polished metal from a soft grey gradient; do not smooth it.

## 3. Lighting

Three lights, one filter.

| Light | Type | Role | Moves? |
|---|---|---|---|
| **Key** | Point light, white. Rest position (190, −40) in the logo's user space, above the gap between the P mark and the wordmark. Height 90 for the diffuse term, 46 for the specular term. | Body light across the faces, and the soft white highlight, streaked by the brushing | Follows the pointer |
| **Rim** | Distant light, white, elevation 4°, azimuth = the direction from the logo's centre (275, 52) to the key light; 227.3° at rest | Lights the polished chamfers that face the key light | Follows the pointer's direction; fades out as the key light crosses the centre (§4.3) |
| **Kicker** | Distant light, cool grey-green `#8fa5a0`, azimuth 40°, elevation 20° | A weak fill on the lower-right chamfers so edges never sink into the black ground | Never |

The white highlight is "controlled" in three ways: it is narrow (specular
exponent 60), it is clipped to the logo's own silhouette, and it never sits on
the whole logo at once; at any moment it covers roughly one to two letters.

## 4. Pointer interaction

### 4.1 Tracked area

The logo half: `.sign-in-brand`, the full height of the stage. The pointer over
the card half does nothing, so the logo is never moving while someone types.
Listeners are on the stage element only, all `passive`.

### 4.2 Mapping

With `W` the SVG's layout width in CSS px, `box` the SVG's untransformed layout
box (centred in the stage frame; compute it from the frame's rect and the
SVG's computed width, never from the tilted SVG's own `getBoundingClientRect`,
which would feed the tilt back into the light), and `frame` the stage's rect:

| Value | Formula | Range |
|---|---|---|
| Key light x | `clamp((clientX − box.left) · 551 / W, −80, 631)` | user units |
| Key light y | `clamp((clientY − box.top) · 551 / W, −110, 214)` | user units |
| `tx` | `clamp((clientX − frame.left) / frame.width · 2 − 1, −1, 1)` | −1 … 1 |
| `ty` | `clamp((clientY − frame.top) / frame.height · 2 − 1, −1, 1)` | −1 … 1 |
| Rim azimuth | `(atan2(y − 52, x − 275) in degrees + 360) % 360` | 0 … 360 |
| Rim strength (`specularConstant`) | `clamp(hypot((x − 275) / 3, y − 52) / 60, 0, 1)` | 0 … 1 |
| Reflection shift | `gradientTransform="translate(30 + tx · 90, 0) skewX(-30)"` | −60 … 120 |
| Side wall | `dx = −tx · 1.6`, `dy = 2.4 − ty · 1.2` | user units |
| Tilt | `rotateY(tx · 8deg) rotateX(ty · −5deg)` under `perspective(1000px)` | ±8°, ±5° |

So the highlight sits under the pointer, the plate leans toward the pointer
(the near edge comes forward), and the reflection band slides the way a real
reflection does when a plate turns.

### 4.3 Why the rim fades

The rim's direction flips when the key light passes over the logo's centre.
Its strength therefore falls to 0 inside an ellipse of about 180 × 60 units
around the centre and is back to full outside it. The flip is never visible
(`09-final-light-at-centre-rim-faded-1.8x.jpg`).

### 4.4 Smoothing, leave, jitter

- Pointer events only set a goal. One `requestAnimationFrame` loop moves the
  current values toward it with frame-rate-independent exponential smoothing:
  `a = 1 − exp(−dt / τ)`, `dt` capped at 64 ms.
- `τ` = **110 ms** for the light, **176 ms** for the tilt and reflection, so
  the light leads and the mass follows.
- On `pointerleave`: the goal becomes the rest pose, with `τ` = **280 ms**
  (light) and **450 ms** (tilt). No snap, no bounce.
- The loop **stops** when the light is within 0.3 units and the tilt within
  0.004 of the goal, writing the exact goal on the last frame. At rest there
  is no timer, no frame callback and no animation.
- Values are written rounded (light to 0.1 unit, tilt to 0.001), and only
  inside the frame callback, so a burst of pointer events costs one paint per
  frame and sub-pixel hand tremor does not shimmer.

## 5. Motion

### 5.1 With the 1.16 s assembly

The assembly is unchanged: same four mint parts, same keyframes, same
durations, same `data-brand="wait|play|still"` logic, same 4 s no-JavaScript
reveal, no replay on a later mount.

Added: **one light pass**, once, with the assembly.

- When `data-brand` becomes `play`, the key light is placed at (640, 20), to
  the right of the logo, before that frame paints (a layout effect, so the
  rest pose never flashes first).
- After **260 ms** (when the O ring starts to turn) it travels to the rest
  position (190, −40) over **1600 ms**, ease-in-out cubic. It crosses the O at
  about 1,120 ms, as the ring locks at 1,160 ms, and settles at 1,860 ms.
- No tilt during the pass. The rim follows the light as in §4.
- If the pointer moves on the stage during the pass, the pass ends and the
  pointer takes over; the smoothing joins the two without a jump.
- If the page starts `still` (a later mount, reduced motion, or the 4 s reveal
  already shown), there is no pass: the server-rendered rest pose is the
  picture.
- If the stage is not displayed (below 64rem), the pass is skipped.
- It is attribute changes from JavaScript, not CSS animations, so the existing
  tests that count path animations (4 while playing, 0 when still) hold.

### 5.2 Idle

Completely still. No loop, no breathing, no shimmer, no auto-sweep. The rule
"nothing in the stage loops" stays true.

### 5.3 Touch

The stage only exists from 64rem, so this is tablets in landscape and touch
laptops.

- `touch-action: pan-y` on `.sign-in-brand`: vertical drags still scroll the
  page; taps and horizontal drags reach the stage.
- `pointerdown` and `pointermove` aim the light exactly as a mouse does.
- After `pointerup`, `pointercancel` or a touch `pointerleave`, the pose
  **holds for 1,200 ms**, then returns to rest as in §4.4.
- No device-orientation input: it needs a permission prompt on iOS and adds a
  sensor for a decoration.

### 5.4 Below 64rem

Unchanged. The stage is `display: none`, the card keeps its 32 px flat mark,
and no listener fires because a hidden element receives no pointer events.
The metal treatment is not applied to the 32 px mark: a 2.2-unit chamfer does
not survive that size.

### 5.5 Reduced motion and forced colours

| Condition | Result |
|---|---|
| OS reduced motion, or the account's Reduce motion (`useMotionReduced()` / `motionReduced()`) | The metal logo at its rest pose: fully lit, still. No assembly (as today), no light pass, no pointer tracking, no tilt. Listeners are not attached; if the setting turns on mid-visit, they are removed and the pose is written back to rest in one paint. |
| Forced colours | `filter: none` on the plate and `fill: CanvasText` on the paths (the existing rule): a flat system-colour logo. No tracking. |
| No JavaScript | The server HTML carries the rest pose, so the metal logo appears lit at the 4 s reveal, as the flat one does today. |
| "Animated scenes: Off" | Not read, as decided for SIGNIN250 (reading its key would put a scene marker in the staff builds). |

### 5.6 Size

`inline-size: clamp(320px, 36vw, 560px)` (was `clamp(280px, 30vw, 460px)`).
That is 369 px at 1024, 518 px at 1440 and 560 px from 1556. Reason: the
chamfer is 2.2 units of 551; at 280 px it is 1.1 CSS px and stops reading as an
edge. At 369 px it is about 1.5 CSS px, at 518 px about 2.1. The logo still
fits the half with its `--space-8` padding at 1024 (448 px available). The
aspect ratio, the proportions and every path are unchanged.

## 6. Technical specification

### 6.1 Markup (`frontend/app/identity/sign-in-layout.tsx`, `brandLogo`)

Still one inline `<svg>`, same class, `viewBox`, `focusable="false"` and
`fillRule`. Changes:

1. **Bake the translates into the paths.** A user-space gradient is resolved
   in each path's own coordinate system, so the six letter `transform`s and
   the O group's `translate(351 20)` must go, or every letter gets its own
   band. The geometry is identical. The arc animations use `transform-box:
   fill-box`, so their origins (`22px 26px`, `18px 20px`) do not change.
2. Add `<defs>` with the two gradients and the filter.
3. Wrap both groups in `<g className="brand-metal" filter="url(#brand-steel)">`
   and change the two fills to `url(#brand-env)` and `url(#brand-env-mint)`.

In JSX use the camelCase attribute names (`gradientUnits`, `gradientTransform`,
`spreadMethod`, `stopColor`, `filterUnits`, `colorInterpolationFilters`,
`stdDeviation`, `tableValues`, `baseFrequency`, `numOctaves`, `surfaceScale`,
`diffuseConstant`, `specularConstant`, `specularExponent`, `lightingColor`,
`floodColor`). Everything is an SVG attribute, so the `style-src 'self'`
policy is not involved. The filter is applied by the `filter` attribute, not
by CSS `filter: url()`.

```html
<svg class="sign-in-brand-logo" viewBox="0 0 551 104" focusable="false" fill-rule="evenodd">
  <defs>
    <linearGradient id="brand-env" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="0"
        spreadMethod="repeat" gradientTransform="translate(30 0) skewX(-30)">
      <!-- stops: §2.1, steel column -->
    </linearGradient>
    <linearGradient id="brand-env-mint" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="0"
        spreadMethod="repeat" gradientTransform="translate(30 0) skewX(-30)">
      <!-- stops: §2.1, mint column -->
    </linearGradient>
    <filter id="brand-steel" filterUnits="userSpaceOnUse" x="-20" y="-24" width="591" height="152"
        color-interpolation-filters="sRGB">
      <!-- 1. Height map: a 2.2-unit chamfer inside the silhouette, flat plateau -->
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="soft"/>
      <feComponentTransfer in="soft" result="ramp">
        <feFuncA type="table" tableValues="0 0 0 0 0 0 .17 .35 .56 .85 1"/>
      </feComponentTransfer>
      <feGaussianBlur in="ramp" stdDeviation=".35" result="bevel"/>
      <!-- 2. Brushing: horizontal grooves cut 6% into the plateau -->
      <feTurbulence type="fractalNoise" baseFrequency=".02 .8" numOctaves="2" seed="3" result="noise"/>
      <feColorMatrix in="noise" type="matrix"
          values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="grooves"/>
      <feComposite in="bevel" in2="grooves" operator="arithmetic" k1=".06" k2=".94" k3="0" k4="0" result="height"/>
      <!-- 3. Key light (pointer): body falloff + streaked highlight -->
      <feDiffuseLighting in="height" surfaceScale="1.5" diffuseConstant="1.15" lighting-color="#ffffff" result="diff">
        <fePointLight class="brand-key" x="190" y="-40" z="90"/>
      </feDiffuseLighting>
      <feSpecularLighting in="height" surfaceScale="1.5" specularConstant=".8" specularExponent="60"
          lighting-color="#ffffff" result="spec">
        <fePointLight class="brand-key" x="190" y="-40" z="46"/>
      </feSpecularLighting>
      <!-- 4. Rim (pointer direction): the polished chamfers facing the light -->
      <feSpecularLighting class="brand-rim" in="bevel" surfaceScale="1.5" specularConstant="1"
          specularExponent="7" lighting-color="#ffffff" result="rim0">
        <feDistantLight class="brand-rim-light" azimuth="227.3" elevation="4"/>
      </feSpecularLighting>
      <feComponentTransfer in="rim0" result="rim">
        <feFuncA type="linear" slope="1.35" intercept="-.2"/>
      </feComponentTransfer>
      <!-- 5. Kicker (fixed, cool, lower right) -->
      <feSpecularLighting in="bevel" surfaceScale="1.5" specularConstant=".6" specularExponent="14"
          lighting-color="#8fa5a0" result="kick">
        <feDistantLight azimuth="40" elevation="20"/>
      </feSpecularLighting>
      <!-- 6. Face: reflection x grain x body light, plus the three lights -->
      <feColorMatrix in="noise" type="matrix"
          values=".16 0 0 0 .86  .16 0 0 0 .86  .16 0 0 0 .86  0 0 0 0 1" result="grain"/>
      <feComposite in="SourceGraphic" in2="grain" operator="arithmetic" k1="1.06" k2="0" k3="0" k4="0" result="tex"/>
      <feComposite in="tex" in2="diff" operator="arithmetic" k1=".56" k2=".36" k3="0" k4="0" result="lit"/>
      <feComposite in="kick" in2="lit" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="lit2"/>
      <feComposite in="rim" in2="lit2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="lit3"/>
      <feComposite in="spec" in2="lit3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="shine"/>
      <feComposite in="shine" in2="SourceAlpha" operator="in" result="face"/>
      <!-- 7. Plate thickness: the dark side wall under the face -->
      <feOffset class="brand-side" in="SourceAlpha" dx="0" dy="2.4" result="drop"/>
      <feFlood flood-color="#1c2624" result="wall"/>
      <feComposite in="wall" in2="drop" operator="in" result="side"/>
      <feMerge><feMergeNode in="side"/><feMergeNode in="face"/></feMerge>
    </filter>
  </defs>
  <g class="brand-metal" filter="url(#brand-steel)">
    <g class="brand-letters" fill="url(#brand-env)">
      <path d="M105 22H138Q158 22 158 40T138 58H123V82H105V47H136Q141 47 141 40T136 33H105Z"/>
      <path d="M164 22H182V66H210V82H164Z"/>
      <path d="M216 82 241 22H259L284 82H264L259 69H239L234 82ZM244 55H254L249 40Z"/>
      <path d="M284 22H305L318 43 331 22H352L327 59V82H309V59Z"/>
      <path d="M416 22H448Q469 22 469 40Q469 52 456 56L475 82H453L434 57V82H416V47H445Q451 47 451 40T445 33H416Z"/>
      <path d="M475 82 500 22H518L543 82H523L518 69H498L493 82ZM503 55H513L508 40Z"/>
    </g>
    <g class="brand-mint" fill="url(#brand-env-mint)">
      <path class="brand-p" d="M12 4H45C65 4 76 17 76 35S64 65 45 65H39V43L55 32 30 18V33L4 51V18Q4 4 12 4Z"/>
      <path class="brand-shard" d="M4 62 29 44V80L4 97Z"/>
      <path class="brand-arc-a" d="M394 24A30 30 0 0 0 358 71L370 59A14 14 0 0 1 385 38Z"/>
      <path class="brand-arc-b" d="M402 30 390 42A14 14 0 0 1 374 64L362 76A30 30 0 0 0 402 30Z"/>
    </g>
  </g>
</svg>
```

The stage `div.sign-in-brand` keeps `aria-hidden="true"` and `data-brand`; no
`tabindex`, no role, no title, no text, no new element outside the SVG.

### 6.2 CSS (`frontend/app/identity/sign-in-gate.css`, inside `@layer features`)

```css
.sign-in-brand-logo {
  inline-size: clamp(320px, 36vw, 560px); /* was clamp(280px, 30vw, 460px) */
}
.sign-in-brand {
  touch-action: pan-y;
}
@media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
  :where(html:not([data-motion="reduce"])) .sign-in-brand-logo {
    transform: perspective(1000px)
      rotateX(calc(var(--brand-tilt-y, 0) * -5deg))
      rotateY(calc(var(--brand-tilt-x, 0) * 8deg));
  }
}
@media (forced-colors: active) {
  .sign-in-brand-logo .brand-metal {
    filter: none;
  }
}
```

- `--brand-tilt-x` and `--brand-tilt-y` are set only by JavaScript through
  `svg.style.setProperty(...)` (CSSOM, allowed by the policy). With both
  absent the transform is the identity, so the logo is centred exactly as now.
- No `transition` on the transform: the frame loop is the easing. No
  `will-change`.
- Do not add any CSS animation to a `path`: the tests count them.
- The existing `path { fill: CanvasText }` forced-colours rule stays.

### 6.3 JavaScript (new module `frontend/app/identity/sign-in-light.ts`)

Name it as above. The staff-build boundary check rejects chunk names starting
with `stage-`, `motion-`, `scene-`, `gate-`, `rig-`, `host` and others; this
module is not scene code and must not look like it. No imports beyond
`../ui/reduced-motion`. About 90 lines; `prototype.html` is the reference.

Shape:

```ts
/** Aims the stage's light at the pointer. Returns the cleanup. */
export function brandLight(stage: HTMLElement, options: { pass: boolean }): () => void
```

- Called from `SignInLayout` in an effect when `brand` is `play` or `still`
  and `useMotionReduced()` is false and `matchMedia("(forced-colors: active)")`
  does not match. `pass` is true only for `play`; place the light at (640, 20)
  in a layout effect for that case (§5.1).
- Finds, once: the SVG, both `.brand-key` lights, both gradients,
  `.brand-rim`, `.brand-rim-light`, `.brand-side`.
- Listeners on `stage`, all `{ passive: true }`: `pointerenter` (measure),
  `pointermove`, `pointerdown`, `pointerleave`, `pointerup`, `pointercancel`;
  `resize` on `window` invalidates the measurement.
- State, mapping, smoothing, stop condition, hold and pass: §4 and §5, with
  the constants below.
- Cleanup: remove listeners, cancel the frame and the hold timer, write the
  rest pose (attributes back to the server values, remove both custom
  properties).

| Constant | Value |
|---|---|
| Rest | light (190, −40), `tx` 0, `ty` 0 |
| Light clamp | x −80 … 631, y −110 … 214 |
| `τ` tracking | 110 ms light, 176 ms tilt |
| `τ` returning | 280 ms light, 450 ms tilt |
| `dt` cap | 64 ms |
| Stop thresholds | 0.3 units, 0.004 tilt |
| Touch hold | 1,200 ms |
| Pass | from (640, 20), delay 260 ms, 1,600 ms, ease-in-out cubic |
| Slow-device guard | 20 tracked frames in a row longer than 40 ms and shorter than 250 ms, while the page is visible: stop tracking for this page view and write the rest pose once. A longer gap is a paused or throttled page, not a slow one, and resets the count. |

### 6.4 Browser notes

- **Chromium** (checked at DPR 2): renders as captured.
- **Safari / WebKit** (not checked; must be before sign-off): confirm (a) the
  point light lands under the pointer at DPR 2 and DPR 1, since light
  coordinates and filter resolution have differed between engines; (b) the
  filtered edges are as crisp as the unfiltered vector at DPR 2; (c) frame
  times while tracking. If (b) fails, split the plate into the unfiltered
  vector as a base and the filter output as a light overlay on top; the design
  does not change.
- **Firefox** (not checked): filters are rasterised on the CPU; check frame
  times while tracking.
- If the turbulence is the cost on any engine, `numOctaves="1"` is an
  acceptable step down; the grain gets a little coarser.
- `color-interpolation-filters="sRGB"` is required; the default (linearRGB)
  washes the mid-tones out.

## 7. Performance

- Nothing runs at rest: no timers, no frame callbacks, no animations, no
  observers.
- While tracking, one frame writes 9 attributes and 2 custom properties and
  repaints one filtered region of 591 × 152 user units: about 556 × 143 CSS px
  at 1440, which is roughly 0.32 megapixels at DPR 2 (0.37 at the 560 px
  maximum).
- No canvas, no WebGL context, no image request, no font, no dependency. The
  added HTML is about 3.5 KB before compression, on the three sign-in pages
  only. The added JavaScript is a small module in the sign-in chunk.
- The slow-device guard (§6.3) ends tracking on a device that cannot keep 25
  frames a second, leaving the still, lit logo.
- Budget for the implementer to measure in a visible window: tracking holds
  the display's frame rate on a mid-range laptop in Chromium, Firefox and
  Safari; the long-task count while tracking is 0; the sign-in page's layout
  shift stays 0 (the SVG's box does not change).
- Not measured here: the Browser pane was throttled as a background page, so
  frame timings from it were not usable (§9).

## 8. Accessibility

- The stage stays `aria-hidden="true"`, not focusable, with no content and no
  user-facing string. Nothing to localise.
- It carries no information and is not a control: no pointer cursor, no hover
  affordance, no click behaviour.
- The card comes first in the DOM and nothing about focus order, the form or
  its error handling changes.
- The motion is user-driven and stops when input stops, so WCAG 2.2.2 (pause,
  stop, hide) does not apply; the one-time pass ends within 1.9 s.
- No flashing: the highlight is a small moving area, never a full-field change.
- Reduced motion (OS and account) and forced colours: §5.5.
- RTL: the stage sits at the inline start (the right in Arabic); the SVG keeps
  `direction: ltr`; the wordmark and its rest light are never mirrored. The
  mapping uses client coordinates, so it is correct on either side.

## 9. Not checked

- Safari / WebKit and Firefox rendering and speed.
- Device pixel ratio 1.
- Frame times (the pane was throttled).
- The light pass and the tracking as live playback: poses were set by script
  and captured as stills; the motion constants are reasoned, not watched.
- A real 1024 px window with the metal logo (369 px wide).
- A touch device.

## 10. What this supersedes

Only for the sign-in logo stage. Everything else in those documents stands.

`docs/redesign/review-2026-11-15/signin-2026-12-04/SPEC.md`:

| Line | Text | Now |
|---|---|---|
| 13 (§0, Motion) | "It lasts 1.16 s, then stays still." | The assembly still lasts 1.16 s. A light pass settles at 1.86 s. After that the stage is still until the pointer is on it. |
| 76 (§2, `svg`) | `inline-size: clamp(280px, 30vw, 460px)` | `clamp(320px, 36vw, 560px)` |
| 90 (§2) | "The colours are the asset's own: mint `#b4e8cb` and ivory `#eeeae0`." | The fills are the two reflection gradients of §2.1; `#b4e8cb` is the mint band's middle and the steel's peak `#fafaf5` descends from the ivory. |
| 95–… (§2, markup) | flat fills, per-letter `transform`s | §6.1 |
| 114 (§2) and 255 (§8.2 item 11) | "at rest the drawing must match `playora-dark.svg` pixel for pixel … difference count of 0" | The **silhouette** must match: with the filter removed and both fills set flat, the overlay difference with `playora-dark.svg` is 0. The lit picture adds a 2.4-unit side wall below it. |
| 123 (§3.1) | "Only the four mint parts move, and only `transform` and `opacity` change." | Still true of the assembly's CSS. The light, the reflection and the tilt also change, from JavaScript. "Nothing in the stage loops" stays. |
| 270, 279, 281 (§9, DESIGN.md wording) | "then still"; "flat … wordmark at `clamp(280px, 30vw, 460px)`"; "transform and opacity only" | Replace with the wording below. |

`DESIGN.md`:

| Line | Text | Now |
|---|---|---|
| 223 (§1.1) | "…assembling once in 1.16 s and then still." | "…as a steel plate that assembles once and then answers the pointer with a moving light. It is still when the pointer is elsewhere." |
| 765 (§6.9, Sign-in page) | "holds the inline `playora-dark.svg` wordmark at `clamp(280px, 30vw, 460px)`"; "The motion: … (1.16 s, transform and opacity only …)" | The wordmark is the steel plate of this proposal at `clamp(320px, 36vw, 560px)`; the ground stays flat `--surface-sunken`. Motion: the assembly, one light pass, then pointer-driven light and a tilt of at most 8°; still at rest and under reduced motion, the account's Reduce motion and forced colours. |
| 954 (§10) and 1050 (§13) | "no … shimmer … motion of text … tilt of cards and UI" | One exception: the sign-in logo stage, which is `aria-hidden` decoration, not UI or text content. Cards and UI still never tilt. No ambient loop is added. |
| 1153 (§15.4) | "no carousels, card tilt, …" | Same exception. |
| 1219 (§15.9) | Owner decision: the split sign-in page | Add §15.11 recording this owner decision (5 December 2026) and pointing here. |

Unchanged rules it relies on: dark green-black ground; jade only for actions;
champagne only for money (there is none in the metal); no violet; no game art
on sign-in; no WebGL or scene code in the staff builds.

## 11. Tests the implementer must keep or update

- `frontend/app/identity/sign-in-layout.test.tsx`,
  `sign-in-layout-motion.test.tsx`: exactly one `svg` in the stage,
  `focusable="false"`, `.brand-mint path` selectors, `wait/play/still` all
  hold. Any assertion on the flat fill values or the per-letter `transform`s
  must move to the new markup.
- `frontend/tests/e2e/sign-in-split.spec.ts`: 4 path animations while playing
  and 0 when still (holds: nothing new animates in CSS); the logo centred
  within 2 px at rest (holds: rest transform is the identity); forced-colours
  fills (holds); SVG opacity 1 (holds).
- New, small: a unit test for the mapping function (pointer at the stage
  centre gives `tx = ty = 0`; clamps hold; rim strength is 0 at the centre and
  1 at rest), and one e2e case that moves the mouse over the stage and asserts
  the key light's `x` attribute changed and returns to `190` after leaving.
- `npm run` checks to run: the localization catalog check is unaffected (no
  strings); `node scripts/check-scene-budget.mjs --boundary` must still pass
  for admin and booster.

## 12. Acceptance criteria for the design review

The implementation is approved when all of these hold in the running app.

Material and identity

1. At 1440 × 900, rest pose, the logo matches `07-final-rest-1.8x.jpg` in
   character: brushed faces with visible horizontal grain, a bright chamfer on
   the upper-left edges, a dimmer cool chamfer on the lower-right edges, a dark
   side wall below, at least one hard dark horizon line crossing the letters.
2. The P mark and the O ring read as mint; the letters read as neutral steel.
   No gold, champagne, violet or jade anywhere in the stage.
3. Silhouette: with the filter removed and flat fills, the overlay difference
   with `playora-dark.svg` is 0. Not mirrored in Arabic.
4. No glow, bloom, blurred shadow or halo outside the silhouette other than
   the side wall. The ground and the seam are unchanged.
5. Edges are crisp at DPR 2 and acceptable at DPR 1 in Chromium, Firefox and
   Safari.

Light and interaction

6. Moving the pointer along the logo from the P to the last A carries a
   visible white highlight with it, covering about one to two letters, and
   streaked along the grain.
7. With the pointer above the logo the top chamfers are the bright ones; below
   it, the bottom chamfers; left and right likewise. The change through the
   centre shows no flip or pop.
8. The plate leans toward the pointer by no more than 8° / 5°, and the
   reflection band slides with it. The logo never leaves its half and never
   overlaps the seam.
9. Tracking feels damped, not attached to the cursor and not laggy: the light
   visibly trails a fast move and settles within about half a second.
10. On leaving the stage (including onto the card) everything eases back to
    the rest pose in under about 1.5 s with no snap, then nothing changes: no
    running frame callback, `getAnimations()` on the stage empty.
11. The pointer over the card half never moves the logo.

Motion, modes and constraints

12. First view: the assembly plays as before; the light arrives from the right
    and settles at the rest pose by about 1.9 s; the rest pose never flashes
    before the pass. A step change or remount does not replay either.
13. OS reduced motion, the account's Reduce motion: the lit logo at rest, no
    pass, no tracking, no tilt. Forced colours: flat system-colour logo.
14. JavaScript disabled: the lit metal logo appears at 4 s.
15. Below 64rem, and at 200% text at 1440: the page is the single card,
    unchanged.
16. Touch (tablet landscape or emulation): a tap aims the light, the pose
    holds about 1.2 s, then returns; vertical scrolling over the stage works.
17. The stage is still `aria-hidden`, has no focusable element and no text.
    All three portals render the same.
18. No inline `style` attribute in the server HTML of the stage, no inline
    `<style>`, no CSP violation in the console, no new request, no new
    dependency; `check-scene-budget.mjs --boundary` passes.
19. Tracking holds the display's frame rate on the reviewer's machine in a
    visible window, with no long tasks; the existing sign-in tests pass.
