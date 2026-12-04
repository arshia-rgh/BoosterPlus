# Three.js reference study — 13 November 2026

Reference notes only; nothing here changes the spec or owner decisions.

Method: the built-in browser (about 800–1009 px wide) with scrolling, clicks, drags, wheel and hover, plus inspection of the DOM, CSS and runtime. No sign-ins, forms or consent. Background tabs still ran WebGL and rAF (121/s on Ink).

## 1. Konk Electrical — konkelectrical.com (primary benchmark)

**Observed:** the full homepage flight at desktop width, forward and back, and the stylesheet that drives it. Project-rail images did not load in the pane. Mobile and reduced motion were read from the CSS, not tested live.

**Finding:** there is no WebGL here. The flight is pure CSS 3D:
- A sticky stage (`height: 100svh; perspective: 1150px; perspective-origin: 50% 48%`) sits inside a section about 9 viewports tall.
- A `preserve-3d` world translates along Z by `--cam: 32800px`. The translation is linear and runs on a native `view-timeline`, with no scroll library.
- 15 photo planes alternate left and right, configured as `--x:±38–42vw --z:-2600…-6400px+ --ry:±24–27deg --rx:±3–4deg --s:1.06–1.3`.
- Each plane has its own `--from/--to` window on the timeline: opacity 0 → 1 by 30%, then back to 0 from 84%.
- Atmosphere comes from three layers: a 13%-opacity ground photo drifting over 44 s, a pointer "torch", and a vignette. The torch is an 82 vmax radial gradient in `screen` blend, lerped 0.11 per frame, only on fine pointers, and paused off-screen by an IntersectionObserver.
- Titles sit at their own depth over a dark radial halo. A 1 px progress rail fills as the flight advances.
- Under reduced motion the flight is `display: none` and a static hero replaces it.

**Techniques to transfer**
1. **One continuous dolly.** Chapters are depth windows on a single camera path, so continuity comes from the space itself rather than from transitions.
2. **Off-axis planes.** Planes alternate at ±40 vw, yawed toward the camera, which leaves a clear central corridor for type.
3. **Fade out before clipping.** Planes fade in from black and dissolve before they pass the camera. This avoids near-plane pops without fog or extra shader passes.
4. **Restraint.** Darkness is the ground: dimmed plates (brightness .8), huge soft black shadows and a 1 px accent outline.
5. **A damped pointer light** is the only idle interaction.

**Do not borrow:** copy that animates with scroll (`appear-text`, and `valhold` moving ±22–26 px); the horizontal rail that vertical scroll drives sideways; the brass accent logic.

**Role:** the spatial grammar for the homepage — one dolly, depth-windowed chapters, a dark readable centre corridor.

## 2. INK Games — inkgames.com, and the Toyfight case study

**Observed:** the full homepage forward and back, plus card hover.
- Runtime: three r174 through React Three Fiber, rendering into **one fixed full-viewport canvas** behind DOM text, with `html.lenis` smooth scrolling.
- Toyfight confirms the shared canvas, R3F with GSAP, and DOM/WebGL "portal cards" that react to scroll and cursor. It gives no asset or performance figures.
- Choreography:
  - Giant static headline type with coins, gems, dice and characters scattered at several depths. They drift apart as you scroll.
  - Video and image plates enter tilted and flatten as they arrive.
  - Sections change as stacked panels: a rounded dark card scrolls off to reveal the next coloured panel.
  - Feature cards have 3D characters breaking out above the card frame. The hover response was barely visible.

**Techniques to transfer**
1. **A shared renderer with DOM-tracked stages.** One context; each stage is a scissor viewport that follows a DOM rectangle, while text and accessibility stay in HTML.
2. **Objects that break the frame.** A subject overflowing its card or aperture edge gives depth at almost no geometry cost.
3. **Props orbit fixed type.** Props move around immovable headlines, never through them.
4. **Plates settle on arrival.** Tilt eases to flat when content reaches reading position.
5. **Depth bands.** Three to four depth bands, separated by scale and softness.

**Do not borrow:** Lenis (it intercepts native scroll); the violet panel; candy props; dense confetti competing with commerce.

**Role:** the gaming-presentation register — one renderer, apertures that objects break out of, props orbiting static type.

## 3. Map of Runeterra — map.leagueoflegends.com, and the Airtight case study

**Observed:** the intro, "Begin exploring", region hover, clicking Ionia (with an intermediate frame at about 0.6 s), drag and wheel zoom. Runtime: one WebGL canvas.

Airtight only states React, WebGL, image tiling, dynamic height maps and custom shaders. It gives no camera details.

**Behaviour:**
- **Intro.** "Begin exploring" fades the title, clears a cloud veil and staggers in the region crests.
- **Hover.** Shows a compact card with the region's name, epithet and champions, and the camera does not move.
- **Click.** One eased pan-and-zoom places Ionia left of centre, which makes room for a right-hand fact panel. Unrelated labels drop out and sub-locations appear at the new zoom level.

**Techniques to transfer**
1. **Frame for the facts.** The camera target is offset so the subject and its information panel share the frame.
2. **Semantic level of detail.** Labels are tied to zoom bands, so each band answers one question.
3. **Hover previews, click commits.** Only an explicit choice moves the camera.
4. **An atmospheric veil as the loading and arrival device.** The reveal hides streaming.
5. **One easing family.** Every move is short (about 1 s) and eased in and out.

**Do not borrow:** free pan/zoom exploration, fantasy typography, audio.

**Role:** selection moves the camera to explain content. This informs Shape the climb and the service hover rules.

## 4. CS.MONEY 3D Skin Viewer — 3d.cs.money

**Observed:**
- First load took about 25 s on this connection. The viewer parses Source 2 game assets directly (`.vtex_c` textures and a `brdf_lut`); one texture alone took 11 s.
- Drag-orbit and wheel-dolly worked down to the grip texture. "Switch view" reloaded into a blank spinner (not cleared after 5 s).
- **The FAQ guide was blocked** by a Cloudflare verification challenge (HTTP 403). I did not try to bypass it, so I make no claims about builder controls such as stickers or placement.

**Presentation:** the first frame is a true side profile that fills the width, on a neutral warm-grey studio backdrop with soft, even light. Name and wear sit in the top bar. Orbit is unbounded.

**Techniques to transfer**
1. **Show the canonical silhouette first.** The default frame is the most informative one, before any interaction.
2. **Use neutral inspection lighting.** It keeps the material honest rather than dramatic.
3. **Pin facts outside the canvas,** and keep them still.
4. **Get detail by dollying the camera,** not through post-processing.

**Do not borrow:** blocking loaders, game-file asset weight, unbounded orbit.

**Role:** a cautionary inspection model.

## 5. Skinport — skinport.com/3d and the blog

**Observed:** nothing. Both pages returned HTTP 403: a VPN-block page in the browser, and 403 from the fetch tool. Search found only third-party inspectors that rebuild a skin from its inspect link (float, pattern seed, sticker slots). I make **no Skinport-specific claims**.

**Role (category principle):** scene state must derive from the same real data as the listed facts.

---

## Principles for PLAYORA's "Your next rank, made tangible" homepage

Constraints throughout: green-black ground, jade only for action and selection, never champagne or violet in scenes, native scroll, no scroll-animated text, Pause and reduced-motion fallbacks, a ~150 KB gz runtime, procedural geometry and no post-processing.

**(1) Arrival hero** (Konk + Runeterra)
- Open on a dim portal behind layered transparent haze planes, not fog or a post-process pass. The haze clears once on load, which hides shader compile and texture decode.
- During the first viewport, scroll dollies the camera a few hundred units toward the portal.
- Headline and service links are static DOM in a central corridor, with a dark radial halo behind the type.
- A damped pointer light is the only idle interaction: lerp about 0.1, fine pointers only, paused off-screen. Any bounded ambient loop gets a visible Pause.
- Reduced motion, Save-Data or no WebGL get a static poster of the same composition.

**(2) Choose services** (Ink + Konk + Runeterra)
- One context with DOM-tracked scissor stages.
- Each service has one procedural object under a shared lighting rig: a rank emblem for Boosting, a crystal (green or neutral) for Shop, a profile frame for Accounts, a folded panel for News.
- Objects may break the aperture's top edge.
- Hover previews only: raise the object, tighten the jade rim, give it a small rotation, and keep the camera still. Click navigates.
- Alternate the stages ±X so the section reads as one corridor.

**(3) Shape the climb** (Runeterra + CS.MONEY)
- The rank route is the "map". Choosing the current and target ranks triggers one interruptible camera move of about 0.9 s, eased in and out (instant under reduced motion).
- The move frames both emblems and offsets the target to leave room for the DOM summary.
- Steps in range light as a solid jade dashed stroke; steps out of range fade to about 30%.
- Intermediate divisions appear only when the span is short enough to read, which is level of detail by span.
- Rank names, stars and estimates stay as large static DOM. The scene never shows numbers or prices.
- The default frame already shows current → target. Any orbit is limited to about ±20° yaw.

**(4) Handoff** (Ink's settle + Konk's windows)
- As the buying explanation arrives, yaw and tilt ease to zero, the haze thins, ambient motion stops and the target emblem rests front-on.
- Decorative props fade out on depth windows before the steps begin. The steps sit on a plain ground with no motion near money.

**(5) Offers**
- Featured offers use 2D apertures with the standard jade rim and a neutral "Featured" badge. Champagne appears only on the DOM price.
- Art appears only through portals, with at most 2–4 px of pointer parallax and no card tilt.

**Confirmation moments** (MLBB-lobby arrival)
- They run only after a server-confirmed state.
- A veil clears, then one skippable dolly of 3 s or less passes through a portal ring onto a lobby-like plinth where the service emblem settles. Show the target rank only where existing data, including refunds, establishes completion.
- Order state and the next step are static DOM from real data, shown immediately (the CS.MONEY rule). Reduced motion gets a static poster, and the record is never blocked by a loader.

**Cross-cutting rules**
- Space beats transitions: chapters are places on one camera path.
- Facts live in the DOM, and the scene derives its state from the same data.
- Darkness, one key light and rim accents create quality; saturation and particle density reduce it.
- Konk proves the corridor can be done in CSS 3D. WebGL must earn its cost on what CSS cannot do: lit procedural emblems, routes and portal openings.
