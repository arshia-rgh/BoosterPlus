# Home hero rank visual: the portal plate

Design proposal, 5 December 2026. Branch `feature/interactive-floating-rank-picker`.
Scope: the visual part of the home hero's rank picker (`HeroPair` and `HomePortal`).
`RankLadder`, the selection logic, the data and the copy do not change.

## 1. Skills used

| Skill | How | What it contributed |
|---|---|---|
| design-taste-frontend | Invoked with the Skill tool; SKILL.md read in full, `references/motion.md` searched | The real product is the picture. Anything moving past 5 s needs a pause button, so nothing here does. Hover motion only for a fine pointer. The page must be complete without script and under reduced motion. Its house rule "no tilt, no card that follows the pointer" contradicts the owner's request; the request wins for this one object, and I kept the skill's restraint everywhere else (no glow at the cursor, no loop) |
| impeccable | Invoked with the Skill tool. Its `impeccable context` launcher was **not run** (it can download a binary and write project files). Read `reference/shape.md`, `reference/animate.md` and the start of `reference/overdrive.md` | The brief structure. The motion thesis (one focal moment, continuity, feedback, budget). Explore two or three directions before building. Default state visible without script. Timing table (100–150 ms feedback, 150–300 ms state, 500–800 ms authored moment) |
| design-pro | Read, not invoked: SKILL.md (searched) and `references/motion.md` (first half) | The animation contract (trigger, purpose, transformation, resolution, alternatives) used in §5.6–5.8. Three separate reviews (function, fidelity to the brief, motion as observed playback), which shape §6 |
| unslop | Read, not invoked: SKILL.md (searched) and `references/visuals.md` (searched) | "Objects look like real things with weight, light and shadow." A floating object may keep a soft neutral shadow in the ramp's darkest colour. No coloured glow: the ambient light here is tonal green, never jade |
| ui-ux-pro-max | Its `scripts/search.py` was run once (domain `ux`, query on tilt, parallax, hover, depth). Not invoked | Hover does not exist on touch, so the touch interaction is the picker itself. Parallax must stop under reduced motion. No drag-only interaction |
| threejs-interaction, threejs-lighting, threejs-materials, threejs-animation, threejs-performance, threejs-accessibility, threejs-html, threejs-shaders | Read in full (each is one page). Not invoked | Normalise the pointer from the element's real rectangle. One key light and one environment. The least costly material that does the job. Decorative scenes stay hidden from assistive technology. Reserve the canvas box in CSS. These are also the reasons WebGL is **not** the base of this design (§4, direction D) |
| ui-styling, design-system, design | Looked at by description only | Not used: they cover shadcn/Tailwind, token generation and brand assets |

Nothing was unavailable. `frontend-design` and the GSAP skills exist only as marketplace files, are not installed, and were not used; no animation library is needed.

## 2. PinkCard findings

Measured on https://pinkcard.cc/en/ in the built-in browser at 1440 × 900 and 390 × 844, by reading the DOM, the computed styles and the page's own CSS rules, and by hovering at four positions and reading the result.

- **It is CSS only.** The only canvas on the page is a full-page confetti canvas. The card is a `div` with an `img`, an SVG brand layer and one sheen `div`. No WebGL.
- **Structure:** `.ucs-stage` (perspective) holds a blurred glow, a floor shadow, `.ucs-card-float` (idle float) and inside it `.ucs-card` (tilt), plus an SVG of app tiles in front.
- **Perspective:** `perspective: 87.5rem` on the stage: 1050 px at 1440 (root font 12 px), 1400 px at 390. About 2.8 times the card's width.
- **Resting pose:** `rotate(-7deg)` about Z, no X or Y rotation. The card is never parallel to the page grid.
- **Pointer tilt:** `rotateY(calc(var(--px) * 9deg)) rotateX(calc(var(--py) * -7deg))`. `--px` and `--py` run from −1 to 1 across the stage rectangle (450 × 337 px), written on the stage's `style`. Hovering at 5% from the top-left gave `--px: -0.888; --py: -0.880`. The card turns its face **toward** the pointer. Maximum ±9° and ±7°.
- **Smoothing:** none in script. One write per pointer event, and `transition: transform 0.35s ease-out` on the card.
- **Activation area:** the stage only. Leaving it sets both values back to 0.
- **Sheen:** one layer, `linear-gradient(115deg, transparent 30%, rgb(255 255 255 / .10) 44%, rgb(255 210 225 / .16) 50%, transparent 64%)`, `background-size: 250% 100%`, `mix-blend-mode: screen`. Its `background-position` moves by `--px × 40%` with the same 0.35 s transition. It follows X only.
- **Static light:** a `::after` with `linear-gradient(155deg, rgb(255 255 255 / .13), transparent 32%)` and an inset top edge `0 1px rgb(255 255 255 / .28)`.
- **Shadow:** four layers on the card (1 px white ring at 14%; black 90% `0 40px 70px -24px`; two pink glows). They rotate with the card. A separate floor ellipse (black 70%, blur 10 px) and a pink glow (three radial gradients, blur 24 px, opacity 0.4) stay still.
- **Idle:** the card floats 4.5 px up and down, 7 s, `ease-in-out`, forever. The tiles bob 6.75 px on 5.2–6.6 s loops. There is no pause control.
- **Parallax:** the tiles move `--px × 9px`, `--py × 6.75px`, 0.4 s. They overlap the card's edge, which is the strongest "object, not box" cue on the page.
- **Reduced motion:** the float and bob stop. The tilt stays but loses its transition.
- **Touch:** synthetic `pointermove` (touch and mouse), `touchmove` and `deviceorientation` events changed nothing; a synthetic `mousemove` did. So it listens to mouse events only. At 390 the card showed the float only.

Not verified: a real touch device; the easing as rendered frame by frame (timings are read from the CSS); Safari.

What makes it feel like an object, in order: it is not parallel to the page; things cross its edge; it has an edge highlight; the ground under it is lit and shadowed; then the tilt and sheen.

## 3. Why the current visual reads as "an image placed in a box"

Looked at on http://localhost:5231/ at 1440, 1100, 768 and 390.

1. The frame is parallel to the page and aligned to its grid. It is a rectangle among rectangles.
2. Picture, rim, discs and stroke lie on one plane. Nothing casts a shadow on anything.
3. The picture has depth of its own (mist, a gateway far away) but the frame is a flat window onto it.
4. The discs are flat `--surface-2` circles with a 2 px ring: stickers on a photograph.
5. Nothing crosses or leaves the frame. The page and the object share no light.
6. Nothing answers the visitor except the emblem swap.
7. Below 1024 there is no visual at all.

## 4. Directions explored

**A. The slab.** The 480 square as one thick tablet, tilted like the PinkCard card, with the picture printed on its face, a moving sheen and a drop shadow. Cheap and certain to work. But it is the Visa card in a square format, which the owner ruled out, and the discs stay stickers on a print.

**B. The portal plate (chosen).** A thin dark plate floats above the page. Its face is a window: the picture lies behind it, the ranks hang in front of it, and the climb stroke is a ramp that rises from Now toward Goal. Depth runs both ways from the plate. The light comes from the Goal corner. It is built from the brand's own idea (the O is a portal you step through), keeps the approved frame, and needs no new art.

**C. The frameless pair.** Drop the frame. The picture fades into the page with a mask and the object is two heavy medallions joined by a rail, turning as one piece. Most distinctive, but it removes the frame the owner fixed on 4 December, needs a mask over the art (§13.1 forbids it), and without edges the picture stops reading as a portal.

**D. A WebGL scene.** The picture on a displaced plane with a depth map, PBR coins, real lights and shadows. Rejected as the base: Three.js loads after `load` plus idle and only on the Full tier, so the first paint would be flat and then snap; every other tier (touch, small desktops, reduced motion) would get nothing; and there is no depth map of the owner's picture. PinkCard itself shows this quality does not need WebGL.

B wins because every tier and every device gets the object at first paint from CSS alone, the Three.js coins sit inside it unchanged, and the parts mean something: you look through the portal, the goal is the nearest and brightest corner, and the climb really rises.

## 5. The chosen concept

### 5.1 The object

A plate of dark glass, 480 × 480 (360 × 360 at 1024–1279), 28 px corners, 14 px thick, hanging about 40 px in front of the page. Sizes below are for 480 and scale with the footprint (`--pair`).

Layers, back to front:

| # | Layer | Z | What it is |
|---|---|---|---|
| 1 | Light pool | page | Lighter ground behind the object, tonal green, still |
| 2 | Floor shadow | page | The plate's shadow on the page, down and to the start side, still |
| 3 | Edge | −14 px | The plate's back. A sliver shows at whichever two sides face the viewer: the thickness |
| 4 | Window (`.home-portal`) | 0 | The plate's face, clipped to the 28 px radius. Its children are flat inside it: |
| 4a | Picture | reads as −60 px | Scaled 1.08 and shifted against the tilt by up to 8.4 px, so it sits behind the glass |
| 4b | Disc shadows | 0 | The two discs' shadows on the picture. Still. The discs slide over them when the plate turns |
| 4c | Lip shadow | 0 | A soft inner shadow along the top and end edges: the picture is recessed |
| 4d | Glare | 0 | The key light's reflection on the glass. Moves and brightens with the tilt |
| 4e | Sweep | 0 | A band of light that crosses once when a rank is chosen |
| 4f | Rim | 0 | The existing jade rim with its gap, unchanged |
| 5 | Climb stroke | 28 → 48 px | A ramp: its Now end is at the Now disc's height, its Goal end at the Goal disc's |
| 6 | Now disc | 28 px | The existing disc, ring, emblem or coin |
| 7 | Goal disc | 48 px | The same. It is the nearest thing to the viewer |

Materials: the plate face is glass over the picture (glare, no blur, no `backdrop-filter`). The edge is unlit `--surface-sunken` turning to `--line` toward the light. The discs keep `--surface-2` and their rings (the ring colours carry meaning and do not change) and gain a still inner highlight on the light side and a soft inner shade on the other. The coins and emblems are untouched; they ride on their discs as flat faces, which is right for a coin at these angles (never more than about 12°).

Each disc is scaled down by exactly what the perspective adds (`scale(0.9767)` at 28 px, `scale(0.96)` at 48 px), so at rest the discs are the sizes the owner approved and the emblem is still not drawn above the sprite's pixels. The stroke's tips therefore stop 1.5 px short of the Now ring and 3.2 px short of the Goal ring, which matches the 6 px gaps between its pieces.

### 5.2 Floating: the resting pose

- **Pose:** `rotateX(-3deg) rotateY(-6.8deg)` (in right-to-left pages `rotateY(+6.8deg)`). The plate faces the "Build this climb" button. The Goal corner leans toward the viewer and the Now corner away. No Z rotation: the picture's horizon stays level and the plate stays on the hero's grid lines at its centre.
- It comes from the CSS defaults `--fx: -0.85; --fy: 0.5` (§5.5), so the server-rendered page already shows it.
- **Floor shadow:** a 384 px square (inset 10%), 28 px radius, colour `--surface-sunken` at 85%, `box-shadow: 0 0 53px 24px` of the same colour, moved −19 px along the inline axis and +43 px down. It shows as a dark crescent under the bottom edge and the start edge. It does not move with the pointer.
- **Light pool:** a box 22% larger than the footprint on every side, `radial-gradient(closest-side, --surface-3 at 60% alpha, --surface-3 at 38% alpha at 62%, transparent)`. Just outside the plate's edges the ground reads as about `--surface-1`; it is gone at the corners. Never jade, never brighter than `--surface-2` on screen.
- The shadow and the pool paint under every sibling (the h1, links, label and ladder) and never over them.

### 5.3 Perspective

- `perspective: calc(var(--pair) * 2.5)` (1200 px at 480, 900 at 360) on `.home-float-bob`, `perspective-origin: 50% 50%`.
- `transform-style: preserve-3d` on `.home-float` only. Its children (edge, window, stroke, two discs) are the 3D layers. The window clips, so its own children are flat, which is intended.
- The footprint box `.home-pair` is never transformed. Layout, the hook's measurements and the grid use it.

### 5.4 Lighting and reflections

One key light, above and toward the Goal corner (top-end), in front of the plate. Its colour is `--text` (#eef3ec). No blend modes: plain alpha over a dark picture gives the same result as `screen` and is safe inside a 3D context.

| Layer | Recipe | Follows the pointer |
|---|---|---|
| Glare | `radial-gradient(closest-side, --text at 20%, --text at 7% at 45%, transparent)` on a box the size of the window | `translate: calc(18% * dir - fx * 22%) calc(-18% - fy * 22%)`; `opacity: calc(0.75 + 0.25 * fx * dir - 0.25 * fy)`. At rest it sits over the Goal corner at 0.41. It is brightest (about 0.9) when the pointer is up toward the Goal, and dimmest (0.25) at the far bottom-start |
| Lip shadow | `box-shadow: inset -10px 10px 29px -7px` in `--surface-sunken` at 75% (the x offset mirrors in RTL) | No |
| Disc shadows | Two radial gradients in `--surface-sunken` at 70%, solid to 40% then to transparent: a 77 px circle centred 3% toward the start and 4% below the Now disc's centre, and a 96 px circle 4.5% toward the start and 6% below the Goal disc's centre | No. The discs move over them (up to 6.7 px for Goal, 3.9 px for Now) |
| Disc light | On each disc: `inset -1px 1px 0` in `--text` at 14% (light side), `inset 2px -3px 8px` in `--surface-sunken` at 55% (far side) | No |
| Edge | `linear-gradient(45deg, --surface-sunken 30%, --line 100%)` | By geometry: the sliver appears on the sides that face the viewer |
| Stroke shadow | `filter: drop-shadow(0 2px 3px …)` in `--surface-sunken` at 60% on the SVG | No |
| Sweep | §5.6 | No, state only |

Fresnel is the glare's opacity rule: the more the plate faces the light, the brighter the reflection.

### 5.5 Pointer interaction

- **Who:** a mouse or pen (`pointerType !== "touch"`). A touch drag is a scroll and is ignored.
- **Where:** the whole `.home-hero` section, including the ladder. The pair keeps `pointer-events: none`; the listener is on the section and is passive. Nothing about the picker's own events changes.
- **Mapping:** with `dx`, `dy` from the footprint's centre to the pointer and `w` the footprint width: `fx = dx / hypot(dx, w)`, `fy = dy / hypot(dy, 0.8 * w)`. Both stay inside −1…1 and never clamp hard, so the plate still answers at the far side of the headline.
- **Tilt:** `rotateX(calc(var(--fy) * -6deg)) rotateY(calc(var(--fx) * 8deg))`. The plate turns its face toward the pointer: at most ±8° about Y and ±6° about X. Over the ladder it looks down at the stop being picked; over the plate itself it is within ±3.6° of face-on.
- **Parallax travel at full tilt:** picture 8.4 px against the tilt; Now disc 3.9 px and Goal disc 6.7 px with it; edge sliver about 2 px. Goal against the picture: about 15 px.
- **Smoothing:** no loop. The hook writes `--fx` and `--fy` at most once per frame; CSS moves the three animated layers with `transition: … var(--dur-value) var(--ease-out)` (320 ms). They run on the compositor.
- **Enter:** the first move starts a 320 ms turn from rest. No jump.
- **Leave** (pointer leaves the hero, or the tab is hidden): the inline values are removed, the plate returns to rest over `--dur-fill` (600 ms), then breathes once (§5.7).
- **While the pointer is on the picker:** the plate keeps following. The existing preview (80 ms rest on a stop) is unchanged and independent.

### 5.6 State reactions

| State | Reaction | Timing |
|---|---|---|
| A rank is **chosen** (click, tap, key), climb valid | **Nod:** the end that changed tips toward the viewer (Goal: `--nx: -0.4; --ny: 0.4`; Now: `--nx: 0.4; --ny: -0.4`, about 3°), held 180 ms, then released. **Sweep:** the light band crosses the window once from the Now corner to the Goal corner: the light climbs. The emblem fade or coin turn and the stroke's pieces change as they do today | Nod out 320 ms, back 320 ms. Sweep 600 ms (`--dur-fill`), `--ease-out`, opacity 0 → 1 by 15%, 1 until 70%, 0 at the end |
| A rank is chosen, climb **invalid** | Nod only. No sweep: light does not climb a climb that is not one. The dashed amber stroke and ring are unchanged | As above |
| **Preview** (hover or focus on a stop) | Nothing new. The ring and stroke go neutral as today. No nod, no sweep: a preview is not a choice | — |
| **Example → chosen** | The first choice is a chosen rank like any other: nod and sweep. Nothing else | — |
| Picture **failed** | The window keeps its `--surface-2` ground, rim and all the light layers. Still an object | — |

Sweep recipe: a box at `inset: -50%`, `linear-gradient(45deg, transparent 44%, --text at 10% 48%, --text at 22% 50%, --text at 10% 52%, transparent 56%)`, `opacity: 0` at rest, animated with `element.animate` from `translate: -30% 30%` to `30% -30%`.

Neither reaction plays on first render, and neither plays under reduced motion.

### 5.7 Idle motion

One **breath**, not a loop: the plate rises 6 px and settles (`translate: 0 0` → `0 -6px` → `0 0`) over 4.2 s, `cubic-bezier(0.45, 0, 0.55, 1)`, one iteration. The floor shadow answers (`scale` 1 → 0.97 → 1, `opacity` 1 → 0.8 → 1). It runs once after hydration and once each time the plate returns to rest. A breath in flight is not restarted.

WCAG 2.2.2 applies to motion that starts by itself, lasts more than 5 seconds and runs beside other content. The breath lasts 4.2 s and stops. The tilt is driven by the pointer and stops within 0.6 s of it. The nod and sweep follow a user action and end within 0.8 s. So no pause control is needed and none is added. Nothing here is an endless float; PinkCard's 7 s loop is deliberately not copied.

### 5.8 Touch, tablet and phone

Where there is no hover, the interaction is the picker itself: each rank chosen makes the plate nod and the light climb. On arrival it breathes once. There is no drag on the object (it would fight the scroll), no device-orientation tilt (iOS asks permission, which is too much for decoration) and no scroll-linked motion (§10.2).

| Width | Footprint | Place | Notes |
|---|---|---|---|
| ≥ 1280 | 480 × 480 | Columns 8–12, rows 1–3, centred, at the end. As today | Coins on the Full tier |
| 1024–1279 | 360 × 360 | As today | A touch device this wide (iPad landscape) gets emblems, nod, sweep, breath |
| 768–1023 | 240 × 240 | New. On the actions row, at the inline end; the actions are centred vertically against it. "Build this climb" stays in the first screen at 768 × 1024 | 2D emblems only (the coin loader already refuses below 1024) |
| < 768 | `min(240px, 47vw)`: 183 px at 390, 150 px at 320 | New. Centred, after the actions, 24 px above and 32 px below | The h1, links, picker and button do not move, so "Build this climb" stays where it is in every language |

Below 1024 the corner radius is `calc(var(--pair) * 0.0583)` (14 px at 240), the same proportion as 28 at 480.

Cost on phones and tablets: the picture is now fetched there. `sizes="(min-width: 1280px) 480px, (min-width: 1024px) 360px, 160px"` makes a 3× phone and a 2× tablet take the 480 file: 12.5 KB AVIF or 9.5 KB WebP. No other bytes. LCP: at 390 the picture covers 33,500 px² against the English h1's 49,400 px² (measured: 358 × 138), so the h1 stays the largest paint in English. Where the headline is two lines the picture could be the larger; this must be measured (§6, item 31).

This reverses "no portal, no pair below 1024" (§7.4). If the owner does not want it, hide `.home-pair` below 1024 again and keep the empty `<source>`; nothing else in this design depends on it.

### 5.9 Right-to-left, reduced motion, forced colours, print, first paint

- **RTL:** the resting pose and the glare use `--inline-direction`, so the plate faces the button on its other side and the light comes from the top-left, where Goal is. The edge, disc shadows, lip shadow and sweep are mirrored with `scale: -1 1`, added to the existing rule in `locale-scripts.css` that already mirrors the picture, the stroke and the rim. Emblems and coins never flip.
- **Reduced motion** (device or account): the hook does not attach. No tilt, no nod, no sweep, no breath. The plate stands in its resting pose with its light and shadows: a still, lit object. The existing rule keeps emblems in place of coins.
- **Forced colours:** `transform: none` on `.home-float`, the stroke and the discs; the pool, floor shadow, edge and the four light layers are `display: none`. The existing `CanvasText` borders remain.
- **Print:** the same as forced colours. The portal stays hidden as today.
- **Server render and no script:** the pose, pool, shadows, edge, glare at rest, lip and disc shadows are all plain CSS with constant defaults. The first paint is the finished object. Hydration changes nothing until the breath starts. No inline styles are rendered (CSP); the hook writes through `style.setProperty` only after hydration.

### 5.10 DOM, properties and the hook

```html
<div class="home-pair" data-hero-pair data-medallion-warm aria-hidden="true"
     data-preview="…" data-float="rest">   <!-- data-float only while returning -->
  <span class="home-float-pool"></span>
  <span class="home-float-shadow"></span>
  <div class="home-float-bob">                <!-- perspective; the breath -->
    <div class="home-float">                  <!-- preserve-3d; the tilt -->
      <span class="home-float-edge"></span>
      <div class="home-portal" data-failed="…">  <!-- rendered by HomePortal -->
        <picture>…<img /></picture>
        <span class="home-float-shade"></span>
        <span class="home-float-reveal"></span>
        <span class="home-float-glare"></span>
        <span class="home-float-sweep"></span>
      </div>                                   <!-- ::after is the rim, unchanged -->
      <svg class="home-pair-stroke">…</svg>
      <span class="home-pair-end" data-pair-end="now">…</span>
      <span class="home-pair-end" data-pair-end="goal">…</span>
    </div>
  </div>
</div>
```

Custom properties on `.home-pair`:

| Property | Set by | Range |
|---|---|---|
| `--pair` | CSS, per breakpoint | 480px, 360px, 240px, `min(240px, 47vw)` |
| `--fx` | CSS default `calc(-0.85 * var(--inline-direction))`; the hook while the pointer is in the hero | −1 … 1 |
| `--fy` | CSS default `0.5`; the hook | −1 … 1 |
| `--nx`, `--ny` | The nod, for 180 ms; default 0 | −0.4, 0, 0.4 |
| `data-float="rest"` | The hook on leave; removed on the next move | Switches the three transitions to `--dur-fill` |

CSS, the parts that are not obvious:

```css
.home-hero { overflow-x: clip; }                 /* pool and shadow never widen the page */
.home-hero > .wrap { isolation: isolate; }
.home-pair {
  z-index: -1;                                    /* under the h1, label and ladder */
  --fx: calc(-0.85 * var(--inline-direction)); --fy: 0.5;
  --z-now: calc(var(--pair) * 0.0583); --z-goal: calc(var(--pair) * 0.1);
  --depth: calc(var(--pair) * 0.0175);
}
.home-float-bob { position: absolute; inset: 0; perspective: calc(var(--pair) * 2.5); }
.home-float {
  position: absolute; inset: 0; transform-style: preserve-3d;
  transform:
    rotateX(calc((var(--fy) + var(--ny, 0)) * -6deg))
    rotateY(calc((var(--fx) + var(--nx, 0) * var(--inline-direction)) * 8deg));
  transition: transform var(--dur-value) var(--ease-out);
}
.home-float-edge { transform: translateZ(calc(var(--pair) * -0.0292)); }
.home-portal img {
  transform: scale(1.08);                         /* the RTL mirror stays in `scale` */
  translate: calc(var(--fx) * -1 * var(--depth)) calc(var(--fy) * -1 * var(--depth));
  transition: translate var(--dur-value) var(--ease-out);
}
.home-float-glare {
  translate: calc(18% * var(--inline-direction) - var(--fx) * 22%) calc(-18% - var(--fy) * 22%);
  opacity: calc(0.75 + 0.25 * var(--fx) * var(--inline-direction) - 0.25 * var(--fy));
  transition: translate var(--dur-value) var(--ease-out), opacity var(--dur-value) var(--ease-out);
}
.home-pair[data-float="rest"] :is(.home-float, .home-portal img, .home-float-glare) {
  transition-duration: var(--dur-fill);
}
.home-pair-stroke {                               /* the ramp: 20 px of rise over 195.4 px */
  transform-origin: 47.1% 52.9%;
  transform: translateZ(calc((var(--z-now) + var(--z-goal)) / 2)) rotate3d(1, 1, 0, -5.84deg);
}
.home-pair-end[data-pair-end="now"]  { transform: translateZ(var(--z-now))  scale(0.9767); }
.home-pair-end[data-pair-end="goal"] { transform: translateZ(var(--z-goal)) scale(0.96); }
```

Colours come from tokens through `color-mix(in srgb, var(--token) N%, transparent)`, so no hex value leaves `tokens.css`.

The hook (about 35 lines, in the home chunk):

```ts
useEffect(() => {
  const pair = ref.current, hero = pair?.closest(".home-hero");
  if (!pair || !hero || reduced) return;          // useMotionReduced()
  let frame = 0, x = 0, y = 0;
  const write = () => {
    frame = 0;
    const r = pair.getBoundingClientRect();       // the footprint; it is never transformed
    const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
    pair.style.setProperty("--fx", (dx / Math.hypot(dx, r.width)).toFixed(3));
    pair.style.setProperty("--fy", (dy / Math.hypot(dy, r.width * 0.8)).toFixed(3));
    delete pair.dataset.float;
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    x = event.clientX; y = event.clientY;
    frame ||= requestAnimationFrame(write);
  };
  const rest = () => {
    cancelAnimationFrame(frame); frame = 0;
    pair.dataset.float = "rest";
    pair.style.removeProperty("--fx"); pair.style.removeProperty("--fy");
    breathe();                                    // element.animate, skipped if one is running
  };
  hero.addEventListener("pointermove", move, { passive: true });
  hero.addEventListener("pointerleave", rest);
  breathe();
  return () => { /* remove both listeners, cancel the frame, remove the inline values */ };
}, [reduced]);
```

The nod and sweep are a second effect keyed on the **chosen** ranks (not the previewed ones), skipping its first run and reduced motion, in the same pattern as `PairEnd`'s emblem fade. `HeroLadder.change` already knows which side changed.

Changes this forces elsewhere (for the implementer):

1. **`medallion-scene.ts` `draw()` must measure `view.box.offsetWidth` and `offsetHeight`, not `getBoundingClientRect()`.** A transformed box reports a different size on every tilt. At device pixel ratio 2 the Goal coin has 2.5% of headroom before the scene asks for the 320 px face, and that wait is the first-click delay the owner reported on 4 December.
2. `home.css` selectors that use `>` from `.home-pair` (`[data-preview] > .home-pair-stroke line`, `.home-pair[data-preview=…] > [data-pair-end=…]`) become descendant selectors.
3. `portal.tsx`: remove the empty `<source media="(max-width: 1023px)">`, change `sizes`, and add the four light spans. The e2e check "the portal fetches nothing below 1024" (AE1) and DESIGN §7.4 change with it.
4. Stylelint may refuse 3D transforms, extra shadows or gradients (§13.2). Each needs a narrow, commented exception, not a blanket one.

### 5.11 Performance budget

- Persistent composited layers: at most 10 (plate, edge, window, picture, glare, stroke, two discs, two coin canvases on the Full tier). The sweep is a layer for 600 ms and the floor shadow for 4.2 s. Estimated GPU memory at 480 px and DPR 2: about 22 MB (six full-size layers of 3.7 MB). No `will-change`.
- A pointer frame costs one rectangle read, two property writes and a style recalculation of about 16 elements. No layout, no paint: paint flashing must show nothing in the hero while the pointer moves.
- No `requestAnimationFrame` loop. One frame callback per pointer event batch; none when the pointer is still or outside the hero.
- Bytes: about +0.5 KB gzip of JS (home is 5.9 of 12 KiB) and about +1.1 KB gzip of CSS (home is 4.6 of 8 KiB). No new image, no new dependency, no Three.js change. Below 1024 the existing 480 picture is fetched (12.5 KB AVIF).
- CLS 0: the footprint is the same box as today at ≥ 1024, and a fixed square below. LCP at ≥ 1024 is unchanged (same picture, same displayed area inside the clip).

### 5.12 DESIGN.md rules this changes (for this visual only)

| Rule | Change |
|---|---|
| §1.3 item 4, §5.4, §13.1 "exactly one shadow" | The plate has its own shadows: floor, disc, lip, stroke |
| §1.3 item 5, §10.2 item 2, §13.1 "no tilt, no parallax" | The plate tilts toward the pointer and its layers shift in depth. Still no loop, no scroll link |
| §5.5 "It is static. Nothing in the picture moves", "No scrim" | The picture shifts up to 8.4 px behind the window; light layers (glare, sweep, shadows) lie over it. Still no scrim for text and no words |
| §5.5 "only on `/` at ≥ 1024", §7.4 "At 390: no portal, no pair", §12 | A compact plate at 768–1023 and below 768 |
| §5.6, §11.2 "No entrance motion" | One 4.2 s breath after hydration and after each return to rest |
| §10.3 | New rows: pointer follow (320 ms), return (600 ms), nod, sweep (600 ms), breath (4.2 s) |
| §11.3 | The portal plate's 480 file is fetched below 1024 |
| §13.1 "gradients on UI surfaces", "translucent overlays over art" | The plate's light layers are excepted |
| §13.1 "a radius above 16 px except the 28 px portal" | Unchanged at ≥ 1024; proportional below |
| AGENTS.md REDESIGN238 "no card tilt" (retained list of THREEJS239) | Excepted for this object by the owner's request of 5 December |

Unchanged: jade only for action and selection, champagne nowhere in the scene, no violet, nothing near money, the pair stays `aria-hidden` and unfocusable, staff apps carry none of this.

## 6. Acceptance criteria

Each is checked in a browser on the running page. Unless a width is given, check at 1440 × 900 and 1100 × 800.

**The picker is untouched**

1. `RankLadder` renders the same DOM as on `main`; choosing, previewing, the mode switch, the message line and "Build this climb" behave as before, by mouse, keyboard and touch.
2. The pair is `aria-hidden`, holds nothing focusable, and a click anywhere on it reaches what is under it (`pointer-events: none`).
3. Preview still turns the ring and stroke neutral; an invalid goal still gives one dashed amber line and an amber ring; the stroke still has one piece per rank climbed.

**The object at rest**

4. With JavaScript disabled, and on the first paint with it enabled, the plate is already tilted, lit and shadowed. `getComputedStyle(.home-float).transform` is a `matrix3d` equal to `rotateX(-3deg) rotateY(-6.8deg)`. Nothing snaps at hydration.
5. `.home-pair`'s rectangle is 480 × 480 at ≥ 1280 and 360 × 360 at 1024–1279, at the same position as on `main` (within 1 px). The h1, links, actions and ladder have not moved.
6. At rest the right edge of the plate is visibly taller than the left (about 28 px at 480), a lighter sliver of edge shows along the top and right, and a dark crescent of shadow shows under the bottom and left on a faintly lighter ground.
7. Each disc's rendered width is within 2% of 128 and 160 px (96 and 120 at 360), and each sits within 10 px of its position on `main`.
8. The picture's horizon is level. Nothing is rotated about Z.
9. The pool and shadow never paint over the h1, the links, the label or the ladder, and `document.documentElement.scrollWidth === clientWidth` at every width from 320 to 1920.

**Depth**

10. Moving the pointer from the far left of the hero to the right of the plate, the Goal disc, the Now disc and the picture each move a different distance: Goal furthest, the picture the opposite way. Goal against the picture changes by at least 10 px.
11. The discs slide over their own shadows as the plate turns; the shadows stay with the picture.
12. The stroke's two tips stay within 4 px of their rings at every tilt.

**Light**

13. At rest a soft highlight sits over the Goal corner. Moving the pointer up toward the Goal makes it brighter and brings it toward the middle; moving to the bottom-left dims it. It is never jade and never champagne.
14. No light layer covers a disc, an emblem or a coin.

**Pointer**

15. With a mouse anywhere in the hero (headline, links, ladder, the plate), the plate turns its face toward the pointer. Rotation never exceeds 8° about Y or 6° about X (plus the 3° nod).
16. The follow is smooth, with no steps or jumps, including on entering the hero and when crossing from the ladder to the plate. It settles within 0.4 s of the pointer stopping.
17. When the pointer leaves the hero the plate returns to the resting pose in about 0.6 s, then rises and settles once.
18. `document.getAnimations()` is empty 5 s after the last interaction, and no `requestAnimationFrame` callback runs while the pointer is still.

**State**

19. Choosing a valid rank by click, tap or key makes the changed end tip toward the viewer and one band of light cross from the Now corner to the Goal corner, finished within 0.8 s.
20. Choosing a goal that is not above Now gives the nod and no band.
21. A preview gives neither. Neither plays on page load.

**Idle**

22. After load the plate rises about 6 px and settles once in about 4 s, then is still. Nothing on the page moves by itself for longer than 5 s.

**Touch and small screens**

23. With touch emulation at 1180 × 820, dragging on the hero scrolls the page and does not tilt the plate; tapping a stop gives the nod and the band.
24. At 768 × 1024 a 240 px plate stands at the end of the actions row and "Build this climb" is in the first screen.
25. At 390 × 844 a 183 px plate stands centred after the actions; the h1, links, picker and actions are exactly where they are on `main`; choosing From or To gives the nod and the band.
26. At 320 × 568 nothing overflows sideways.

**Right-to-left**

27. With `dir="rtl"` the plate faces the button on the other side (`rotateY` positive), Goal is the upper-left and nearest corner, the highlight sits over it, and the band climbs from the lower right to the upper left. Emblems and coins are not mirrored.

**Reduced motion, forced colours, print**

28. With the OS setting or the account's Reduce motion: the resting plate with its light and shadows, and no movement from the pointer, a rank change or time. Emblems, not coins.
29. With forced colours and in print: no transform, no light layers, the `CanvasText` borders as today.

**Performance and regressions**

30. With paint flashing on, moving the pointer over the hero paints nothing. A performance recording of 5 s of pointer movement shows no layout and no frame over 16 ms from this code at 4× CPU slowdown.
31. The largest contentful paint element in English is the h1 at 1280 × 800, 1440 × 900 and 390 × 844, and CLS is 0. The six other languages are measured and reported; if the picture is the larger paint at 390 in any of them, reduce the phone size (not below 144 px) until it is not.
32. On the Full tier both coins draw, a rank change turns them, and choosing a rank for the first time requests no `…-320` face file at DPR 2 or less (the 4 December fix still holds).
33. `check-home-budget.mjs`, `check-scene-budget.mjs --boundary` and the home tests pass; the admin and booster builds contain none of the new code.
34. Chrome and Safari both clip the picture to the rounded corners while the plate is tilted.

## 7. Not checked in this round

- The six other languages: the development server answers 404 for `/ru`, `/fr` and the rest, so headline heights and LCP there are unmeasured.
- Safari, Firefox and real touch devices. Safari is known to drop rounded clipping on transformed children inside a 3D context; if it does here, replace `overflow: hidden` on `.home-portal` with `clip-path: inset(0 round …)`.
- The sign of the ramp's `rotate3d` angle is derived by hand; criterion 12 catches it if it is wrong (flip the sign).
- PinkCard on a real phone, and its motion frame by frame.
