# PLAYORA Three.js experience specification — "Through the Portal"

13 November 2026 · Implementation-ready design for the owner's expanded 3D direction. Direction C "Portal" stays the identity; this document revises the specific visual and motion rules that prevented a dimensional experience, and specifies that experience completely.

**This is a design specification.** It authorizes nothing by itself: no application code, dependency installation, commit, push, publication or deployment. The owner reviews it, then sends the aligned implementation prompt (`docs/threejs-implementation-prompt-2026-11-13.md`). The first deliverable after that is a rendered local preview under the senior design gate.

## R. Revision of 13 November 2026 — "Your next rank, made tangible"

After the first implementation (`reviews/THREEJS_IMPL_2026-11-13.md`) the owner sent a revised creative brief: keep the Direction C identity but replace the dominant portal composition, and fix its weaknesses (oversized dark rings, clipped characters, repetitive compositions, small dark rank objects in empty space, decorative endings). The design source for the revised scenes is [`threejs-storyboard-2026-11-13.md`](threejs-storyboard-2026-11-13.md); the reference roles are in [`reviews/REFERENCES_2026-11-13.md`](reviews/REFERENCES_2026-11-13.md). Where this section and the storyboard disagree with the sections below, they prevail. Everything else below stands.

| Section | Superseded rule | Rule now in force |
|---|---|---|
| §5 (portal rig, terrace, stencil opening) | The portal O ring, its stencil opening and the terrace frame every hero, hub, story and moment scene | No ring, opening or terrace. The game's key art is a layered 2.5D **valley plate** built from its own approved depth map (`world/valley.ts`): far layer (valley, citadel; near band flattened and filled with a defocused, misted sample), near layer (the character, cut out by the depth map's near band, same UVs so the layers stay registered). The plate's border is never displaced, so its outline is always straight. The O stays in the wordmark and as a small mark on rank-marker bases |
| §6.1–§6.3 (K0–K6) | Portal keyframes, the climb seen through the opening, handoff flattening back to the portal | Storyboard F0–F6: the ridge (hero frame) → each service as its own place along the valley path (Boosting: the route; Shop: a crystal cluster on a rock below the crystal tower; Accounts: evidence frames by the banners; News: a slab beside a banner) → the Climb framed on current + target → the Handoff, a calm valley view with the route at rest |
| §6.4 (camera) | Hold 40%, travel 60%; moves pass a gate point at the opening | The camera reaches each keyframe in the first half of the chapter's scroll and holds; between places it follows a quadratic path that steps back toward the ridge and in again, so it never travels through objects. Every keyframe is **contained**: its four corner rays land inside the plate, so the stage is always filled by the valley, never a picture floating in the page ground |
| §6.4 (objects) | Objects stand on the terrace in front of the portal | Places stand on a valley floor that **continues the painted ground**: each floor point samples the art's lower band projected forward and darkens into the page ground toward the camera. Places stand close to the plate (18–24% of the way to the ridge), so close framings still see only valley behind them. The route recedes up-valley (turned 0.5 rad), low ranks near the path's foot |
| §6.4 (near layer) | — | The character never slides as an image: she stays registered with the plate and dissolves (opacity) while the camera steps down off the ridge, before the camera could pass through her |
| §6.6 / §7 (service views) | Hovering a service row swaps the opening's plate to that service's view | Hover previews, click commits (Runeterra reference): the camera stays; a jade marker and halo light the service's place in the valley |
| §7 (hub) | Portal stage with the opening at ~55% of the stage height | The same valley plate, framed to show the art's full width on the hub's wide stage so the character is never cut at the edge |
| §8.2 (rank markers) | Plinths of one height with a destination ring | Basalt monoliths, one per family, each 0.10 taller than the last; tokens ×1.3 on the front face (≥ 15% of the stage height at rest); no end ring |
| §10.3 (moments) | Arcs lock, the opening dissolves to the game's world, the object settles beyond | A still camera on the game's valley (a quiet green-black ground for a game without a plate). Payment: the valley lightens from dusk and its mist clears (200–1,200 ms), then the ordered object rises on a basalt ledge in front (1,200–1,600 ms); route segments stay unlit. Request: the valley stays at dusk and the ledge's top edge draws on; no object. Completed: route segments light in climb order up to the target token; shop shows the crystals or an empty lit ledge. Durations, eligibility, the played flag, Skip and the server-confirmed gate are unchanged (§10.2) |

**Owner art selection (same evening).** After seeing the valley design the owner rejected the MLBB key art and the objects added to the frames ("very bad and not aligned with those pictures") and chose seven pictures from Pinterest (`docs/brand/playora/scenes/PINTEREST_CANDIDATES_2026-11-13.md`; "it is ok to not be green like art"). This supersedes the valley rows above for the hero, hub, story and moments:

| Area | Rule now in force |
|---|---|
| Pictures | Main picture M6 (hero, hub); one picture per story chapter (Boosting B1, Shop S1, Accounts A2, News N1, Climb C2, Handoff H1); moments arrive at H1. Not green; jade/champagne/violet rules still apply to everything PLAYORA adds |
| Plate | `world/backdrop.ts`: one plate showing two pictures, each cover-fitted (around a per-picture focus) to the rectangle the camera frames *now*; between keyframes the picture being left grows past the camera and the one reached settles in (dissolve). The stage is always full; no picture edge, no stretched pixels |
| Depth | The new pictures have no depth maps (the MLBB map is never paired with other art), so depth comes from drifting mist planes in front of the plate and the camera's travel |
| Hero / hub | Hover or focus on a service dissolves the stage to that service's picture; leaving returns to the main picture |
| Story objects | No stone stair, floor, rock, frames or slab. Ranks are laid onto paths the pictures paint (`world/painted-route.ts`): the throne stairs (Boosting, current at the foot, target at the top), the stairway into the storm (Climb, every rank on its steps, sized by the painted width), the bridge to the lit gate (Handoff, target at the gate); the stretch between current and target lights as jade points. Marker clicks select a target in the Climb as before |
| Rights | Every selected picture is an unlicensed repost: registered "local preview only, never publish" and served from `preview-public/artwork/scenes/preview/` (preview builds only). Before any release each needs written permission or a licensed/commissioned replacement (owner decision) |

Retained without change: dark green-black ground; jade only for actions, selection and the lit route; champagne only for money and never in a scene; no violet light added by PLAYORA; text and controls never move with scroll; native scrolling; Pause for ambient; reduced motion → finished posters; no motion near prices or payment; one renderer; tiers; budgets (§15); asset rights rules (§16).

**Skill decisions and generated pictures (13–14 November 2026).** Before work continued the owner had the ui-ux-pro-max, design-taste-frontend and Three.js skills decide the direction (`reviews/THREEJS_SKILL_DECISIONS_2026-11-13.md`; all three accepted with changes), then replaced the Pinterest pictures with original generated images (`docs/brand/playora/scenes/generated-2026-11-13/`). These supersede the "Owner art selection" rows above where they differ:

| Area | Rule now in force |
|---|---|
| Pictures | The generated set: main (hero, hub), Boosting, Shop, Accounts, News, Climb, Handoff (also the moments). Approved for publication by the owner (14 November 2026); they ship with the 3D experience, whose release is still a separate owner decision |
| Depth | Each picture is a diorama of three layers cut from its own depth map (`world/diorama.ts`); the rest view reproduces the painting exactly; the story is one continuous camera flight between dioramas, each seen through a hard-edged aperture |
| Story | One screen per chapter with a display heading; chapter progress and "Skip the story"; closes on featured offers, falling back to the four service links. Phones (< 1024 px): no live WebGL in the story; the Climb is a poster with HTML/SVG emblems on the painted points |
| Ranks | Full emblems for current and target only, ticks between, per-step jade dashes on the painted path; no overlap; drag the target up the stairs on fine pointers |
| Effects | Shop gems from behind the painted chest plus glint; Boosting ember burst ≤ 3 s; Handoff snow during the approach only and the gate's light, both done before the payment text; Climb lightning glow on a new target, ≥ 8 s apart. Full tier, stopped by Pause and reduced motion |
| Boosting list | A static 2D emblem pair; no live scene |
| Configurator, package | The Climb stairway diorama; motion only on a change; no ambient, no lightning; price outside the stage |
| Moments | The Handoff diorama; the ordered object travels the bridge to the lit gate; no ledge or box objects |

---

## 0. Authority, scope and how this relates to other documents

### 0.1 Authority

1. The owner's instruction of 13 November 2026 (recorded in `AGENTS.md`, THREEJS239): expand Direction C into a coherent Three.js experience and revise the earlier visual restrictions that prevent it. The permission covers **visual presentation and interaction only**.
2. Unchanged and above this document: the audit's 21 invariants (`00-audit.md` §5), and every business, financial, security, privacy, authentication, backend/schema/API and delivery rule in `AGENTS.md`.
3. This document governs everything 3D, scene-related and motion-related on the storefront. `DESIGN.md` §10–§11 and §15.4 summarize it and point here. Where `DESIGN.md` or 01–04 still disagree with this file on a 3D or motion point, this file wins; on any other point, `DESIGN.md` wins.

### 0.2 Related documents and their status

| Document | Status after this specification |
|---|---|
| `DESIGN.md` | Updated: §1.1, §1.3, §3.5, §5.6 (new), §7.4, §10, §11, §12, §13.1, §15.4 (new). Everything else unchanged. |
| `01-visual-directions.md` | Dated revision notes in §4.5, §4.6 and §6.1 (D3, D4). Historical text kept. |
| `02-design-system.md`, `03-ux-architecture.md`, `04-page-specifications.md` | Affected sections updated to agree (motion rules, registers, home, hub, boosting, shop item, payment success, order detail). |
| `06-3d-plan.md` and `reviews/WORLDDEPTH_3D_2026-11-13.md` | **Historical evidence.** Their results stand for their own scope. §17 explains which of their decisions this document reverses and what is reused. |
| `docs/threejs-experience-context-2026-11-13.md` | **Research input.** Its facts are used; where its proposals differ, §17.3 records the decision taken here. |
| `docs/threejs-implementation-prompt-2026-11-13.md` | Rewritten to implement this specification. |
| `frontend/app/home/world-depth/`, `frontend/app/preview3d/` | **Experiments, not approved implementation.** Preserved; §17 says what is reused and what is dropped. (Briefly removed by other work on 13 November and restored by the owner the same day.) |

### 0.3 Review status of this document

This specification received an independent senior UI/UX review of the **document** (§19), ending in a PASS after five rounds. A document review is not a review of a working implementation: no scene described here has been built, rendered or measured. Every number in §15 is a target until measured.

---

## 1. Experience thesis

**The PLAYORA O is a portal you look through, step through, and return through.**

The logo's O is two arcs with a diagonal gap. In this experience it becomes real geometry: a portal of dark stone with a fine jade inner edge, standing on a quiet terrace that dissolves into the page's green-black ground. Through it you see the game. Each service is a different view through the same portal. Boosting is a climb you can see before you build it. Buying steps you back out of the world into the calm ledger. When a payment is truly confirmed, the portal opens on the journey ahead.

Four rules make it coherent rather than decorative:

1. **One world, one object family.** Every scene uses the same portal, terrace, plinths, emblem tokens and light. No unrelated floating objects, no generic particles, no second visual language.
2. **The scene shows the state the HTML states.** Scenes illustrate what the page already says in text. They never hold data, prices or decisions of their own.
3. **World to choose, Ledger to pay.** Scenes live on discovery and configuration surfaces. Review, consent, payment, wallet, workspaces, booster and admin stay art-free, with one narrow exception: the confirmation moments of §10, which play only after the server has confirmed the real outcome.
4. **Still is a finished state.** Every scene has a composed still (the poster) that is complete on its own. Motion is a bonus on top of a page that already works.

---

## 2. Rules changed and rules retained

The owner explicitly authorized revising earlier visual restrictions. Each change below is deliberate; each retained rule is retained deliberately.

### 2.1 Superseded

| Earlier rule (source) | Replaced by |
|---|---|
| WebGL only for the one-shot home World depth effect (D4; DESIGN §11.2) | Three.js on the stage surfaces listed in §3, through one shared renderer (§14). |
| Rank stage is CSS 3D only (DESIGN §11.2; 04 §5.2) | The Rank Ascent scene (§8). The CSS rank stage stays as the static and fallback tier. |
| One dealt effect per page; none elsewhere (DESIGN §10.2 rule 6, §11.1) | One live renderer per document and one live stage at a time; a page may have several stage hosts sharing it (§4.3). |
| No pointer tilt anywhere; no pointer-driven objects (DESIGN §11.1) | Bounded camera look inside stages and explicit inspect/select input (§12.2). Tilt on cards and UI stays banned. |
| No idle loops, no ambient drift (DESIGN §1.3 rule 5, §10.2 rule 2, §13.1) | Stage-bound ambient motion in the full tier only, capped, pausable, never full-page (§12.3). |
| No scroll-driven animation (DESIGN §10.2 rule 4, as applied to 3D; 06 §2 item 6) | Native-scroll-driven **scene** progress on the home story (§6.4). Content and text are never scroll-driven. |
| Art lives only in apertures (DESIGN §1.3 rule 3, §5.5) | Game art is seen only **through a portal**: a 2D aperture (unchanged component) or the 3D portal's opening. Original procedural objects may stand outside the ring on the stage terrace (§5.1). |
| Ledger pages contain no art (DESIGN §1.1, §5.5; 02 §2.4) | Unchanged, except the confirmation moment regions of §10. |
| World depth island budget 60–90 KB gz (D4; DESIGN §11.3) | The budget categories of §15. |
| Home transfer under 1 MiB (DESIGN §11.3) | Session totals per tier (§15.2). The old figure was already exceeded (~1.59 MB desktop) and did not distinguish deferred bytes. |
| Home sections: only the hero is ≥ 100svh; nothing else has a height rule (DESIGN §15.1 item 3) | Still true for heights. Home story chapters at ≥ 1024 get a **minimum** block size so the scene has scroll distance (§6.3). No fixed heights on text. |

### 2.2 Retained without change

- Dark only; the green-black surface ladder; Mona Sans and Geist Mono; eight type sizes; spacing scale.
- **Jade means "you can act" or "selected"; champagne means money.** In scenes jade appears only on the portal's inner edge (the aperture rim's 3D equivalent), selected elements and the lit climb path. Champagne never appears in a scene, and no gold or brass material is used.
- Violet and lavender are banned, including in lights, dispersion and shader effects.
- No glass, no `backdrop-filter`, no scrims behind text, no words on art (the NewsCard overlay, D5, excepted).
- No carousels, no auto-advancing galleries, no card tilt, no text parallax, no scroll-reveal of content, no scroll-jacking, no shimmer skeletons, no confetti, no flashing.
- No full-page ambient backgrounds. Scenes live inside bounded stages.
- No motion near money: nothing moves in review, consent, payment, wallet or price figures. "Money settles" (300 ms count) and button feedback remain the only motion near a figure.
- Staff panels (admin, booster) keep the plain ground (PANEL224, invariant 21) and never load 3D code.
- Every audit §5 invariant, unchanged.

---

## 3. Route coverage

| Route | Stage surface | Scene | Live tiers | Notes |
|---|---|---|---|---|
| `/` home | Hero stage; Story stage (Paths, Climb, Handoff chapters) | Portal (§5), Story (§6) | Hero: Full, Light (≥ 768). Story at ≥ 1024: one sticky stage in every tier (Full scrubbed, Light triggered, Static poster swap). Below 1024: chapter posters; Climb chapter live (Light) | Phones: hero poster |
| `/games` | none | — | — | GameCards stay 2D apertures; Portal passage on click |
| `/games/:slug` hub | Hub header stage | Portal (§7) | full, light (≥ 768) | Phones: poster |
| `/games/:slug/boosting` | Climb preview stage (≥ 1024 only) | Ascent, preview mode (§9.1) | full, light | Below 1024: cards keep their emblem pairs |
| `/games/:slug/boosting/custom` | Ascent stage (Goal and Details steps) | Ascent (§8) | full, light | Static tier: the existing CSS RankStage |
| `/games/:slug/packages/:pack` | Package stage (media column) | Ascent, fixed mode (§9.2) | full, light | Still after framing; no inspect |
| `/games/:slug/shop` | none | — | — | Cards stay images |
| `/games/:slug/shop/:id` | Item stage, **only** for shared-art diamond items (§9.3) | Item | full, light | Every other item keeps its 2D art or amount tile |
| `/games/:slug/accounts`, `/accounts/:id` | none | — | — | Real screenshots and video are the evidence (§9.4) |
| News, reviews, information pages, sign-in | none | — | — | Unchanged |
| Purchase review (dialog or page), `/orders/:id/payment` before success | none | — | — | Ledger |
| `/orders/:id/payment` success block | Moment region | Moment: payment confirmed (§10) | full, light; static poster otherwise | First observation only |
| `/orders/:id` custom request confirmation | Moment region | Moment: request received (§10) | full, light | First observation only |
| `/orders/:id/delivery` completion block (shop); `/orders/:id/progress` (boost, conditional, §10.2) | Moment region | Moment: completed (§10) | full, light | Never for accounts |
| Wallet, messages, selling, settings, notifications | none | — | — | Ledger |
| `pro.` booster portal, `admin.` | none, and the 3D modules are not in those builds | — | — | Invariant 21 |

A stage host is a DOM container with a poster. A page may render several hosts; only one is live at a time (§4.3).

---

## 4. The stage system

### 4.1 What a stage is

A **stage** is the only place a scene may render. It is a bounded rectangle in the layout, always with:

- an SSR-rendered **poster** (`<picture>`, AVIF → WebP → JPEG) composed from the scene's rest frame, which is the complete static experience and, on the home and hub, the LCP image;
- reserved dimensions (`aspect-ratio` or `block-size` from tokens) so the canvas never shifts layout;
- no text on top of the scene; the only overlaid element is the stage control (§4.4), on a solid surface;
- `aria-hidden="true"` on the canvas and the poster only, never on a wrapper that contains the stage control (the control is their sibling, positioned over the stage);
- an **edge-less ground**: the scene fogs into `--canvas`, and the canvas is transparent where nothing is drawn, so the stage reads as depth in the page rather than a framed box. The poster is exported with the same edge treatment (§16.3).

The 2D `.aperture` component (DESIGN §5.5) is unchanged and remains the treatment for cards, thumbnails, the game bar, sign-in and product media.

### 4.2 Tiers

The gate picks one tier per document and re-evaluates it when a preference changes.

| Tier | Chosen when | What renders |
|---|---|---|
| **Static** | JavaScript off; reduced motion (OS or `html[data-motion="reduce"]`) unless the visitor turned scenes on (§4.4); "Animated scenes: Off"; `Save-Data`; forced colours; WebGL 2 unavailable or `failIfMajorPerformanceCaveat`; `navigator.deviceMemory < 4`; runtime downgrade from Light | Posters; CSS RankStage on the configurator; static final frames for moments. No Three.js bytes requested. |
| **Light** | Default for viewports < 1024 or coarse primary pointer; desktop with unknown or 4 GB device memory and fewer than 8 logical cores; runtime downgrade from Full | Live stages with DPR ≤ 1.25, reduced geometry, flat world plate (no depth displacement), **no ambient**, no camera look. |
| **Full** | Viewport ≥ 1024, fine pointer, and no Light or Static condition | DPR ≤ 1.5, depth-displaced world plate, stage-bound ambient (§12.3), camera look, scrubbed story camera. |

Unknown `deviceMemory` (Safari, Firefox) is not evidence of a capable device: on a coarse pointer it selects Light; on a fine pointer it selects Light unless `hardwareConcurrency ≥ 8`.

**Runtime downgrade.** Because rendering is on demand, idle rAF gaps are not frame cost. The host measures during the first continuous animation of a live stage (the entrance, or the first triggered transition): CPU frame duration (scene update + `renderer.render`) for every frame, plus GPU time via `EXT_disjoint_timer_query_webgl2` where available, over at least 30 consecutive frames. Full → Light when the p90 of the larger of CPU and GPU time exceeds 12 ms; Light → Static when it exceeds 24 ms, or when consecutive rAF deltas during that continuous animation have a p90 above 40 ms; any tier → Static on a long task over 250 ms during scene startup after the first frame, or on context loss that does not restore within 3 s. A downgrade crossfades to the poster (200 ms) and holds for the rest of the session.

### 4.3 One renderer, many hosts

- One `WebGLRenderer` and one `<canvas>` per document, owned by the scene host (§14.2).
- Stage hosts register with the host. The live stage is the highest-priority host that is ≥ 25% in view, in priority order: moment > configurator/product > story/hero/hub > preview. Ties are broken by the larger visible area, then by DOM order. To avoid flapping at a seam, a challenger replaces the live stage only when its visible area exceeds the live stage's by 15% of the viewport height for 150 ms. All other hosts show their posters.
- When the live stage changes, the canvas is re-parented into the new host on the next frame after its first valid render; the outgoing host's poster is already visible underneath, so there is no flash.
- Scene modules are lazy chunks; their resources are owned by the scene, and shared resources (emblem sprite texture, basalt material, environment, noise textures) are reference-counted by the host's cache.

### 4.4 Controls

**Stage control (per live stage).** One button, a sibling of the canvas and poster (outside anything `aria-hidden`), positioned over the stage's bottom-right corner, on a solid `--surface-1` chip (`btn` secondary, 44 px), always reachable by keyboard after the stage's related content:

- "Pause scene" / "Play scene" (`aria-pressed`) whenever ambient motion is enabled (Full tier, hero and hub only) — WCAG 2.2.2;
- "Skip animation" during a moment (§10.4);
- absent on stages that never move longer than 5 s on their own (configurator, product, story chapters at rest), because those settle and stop.

Pausing persists for the browser session and applies to every stage.

**Site preference.** Footer, PLAYORA column: a SegmentedControl "Animated scenes" with three options — **Auto** (follows the OS reduced-motion setting; default), **On**, **Off** — applied immediately and stored in `localStorage` (`playora.scenes`; a per-viewer convenience, wrapped in try/catch; the page renders correctly without it). "Off" forces the Static tier. "On" overrides OS reduced motion **for scenes only**, in a minimal-motion mode: scene code uses its own duration constants (the CSS motion tokens stay at 0.01 ms for the rest of the page); every scene change is a 200 ms crossfade between rest frames — the camera cuts between keyframes instead of travelling, the story is not scrubbed, entrances do not play, ambient stays off, and moments crossfade straight to their final frame.

### 4.5 Where stages never appear

Review steps and dialogs, consent, payment before success, wallet, top-up and withdrawal, messages and protected fields, selling, settings, notifications, sign-in and verification dialogs, error pages, booster and admin portals, print. The scene modules are not part of the booster and admin builds (verified by a build check, §15.5).

---

## 5. The shared world

### 5.1 Composition vocabulary

All scenes are built from this family and nothing else.

| Element | Geometry | Purpose |
|---|---|---|
| **Portal** | The logo O: the two-arc path at `translate(351 20)` in `frontend/public/brand/playora-dark.svg` (outer radius 30, inner 14, two arcs with diagonal gaps at top-right and bottom-left), scaled to outer radius 1.0 unit, extruded to depth 0.18, 2-segment bevel | The signature object. Game art is visible only inside its opening: the world plate is masked to the inner circle, so the diagonal gaps show the fogged terrace beyond, never art. |
| **Inner edge** | A thin tube following the inner contour of both arcs | The 3D equivalent of the aperture rim; jade emissive |
| **World plate** | A plane behind the portal opening, sized with 8% overscan so no edge shows at any camera position | Carries the game's hero art or a service scene; depth-displaced in the Full tier |
| **Terrace** | A shallow stepped platform under the portal, edges fogging into the canvas | Grounds the objects; no visible horizon line |
| **Plinth** | Chamfered box, 0.42 × 0.16 × 0.42, top face lighter | Stands for one rank family present in the catalog, or holds an object |
| **Emblem token** | Coin: cylinder 0.34 diameter, rim bevel, emblem texture on the front face from the existing rank sprite | A rank (never a medal, never gold) |
| **Path** | One segment (rounded box) for each gap between adjacent plinths (n plinths → n − 1 segments), plus one short intra-plinth segment used only for a climb within one family | The climb; solid jade when lit, stone when unlit (DESIGN §15.1 item 2: never a gradient) |
| **Item objects** | Faceted crystal (procedural brilliant-cut, 57 facets, flat shaded); pass token (thick rounded card with an embossed PLAYORA O); evidence frame (thin picture frame with an embossed image or play icon); news slab (standing slab with three ruled grooves) | Service illustrations on the home (§6.2); the crystal is also the shop item stage's object (§9.3). Illustrations only. |

Nothing else floats, orbits or drifts. No particles, fireflies, sparkles, bokeh or volumetric beams.

### 5.2 Scene palette and materials

All colours come from the token primitives in `ui/tokens.css`. The scene code reads them through one `scenePalette` module whose values a unit test checks against the token file. No new hex values.

| Material | Base | Properties |
|---|---|---|
| **Night basalt** (portal, terrace, plinths) | `--green-850` faces, `--green-800` top faces, `--green-700` bevels | `MeshStandardMaterial`, roughness 0.85, metalness 0; a 256 px tiling noise normal map (procedural, generated at build) at strength 0.35 |
| **Inner edge / lit path / selection** | `--jade-400` | `MeshBasicMaterial` (unlit) at full value plus a 2-sample additive halo card; no bloom pass |
| **Pewter** (emblem token rim, pass token) | `--green-300` | `MeshStandardMaterial`, metalness 1, roughness 0.42, lit by the environment |
| **Emblem face** | Rank sprite cell | Unlit (`MeshBasicMaterial`) so the emblem keeps its exact colours |
| **Crystal** | `--green-50` | Custom shader: flat facets, Fresnel edge lift, environment reflection, an internal "fire" term limited to a cyan-to-white band (no violet); no transmission or refraction pass |
| **Frame / slab** | Basalt with a `--green-200` embossed glyph | As basalt |
| **Flat O** (Handoff end state) | `--green-50` | Unlit; the ring's material interpolates to this (§6.2 K6) |

Lighting (identical in every scene):

- One key directional light, neutral white, from upper left, intensity 2.2.
- One hemisphere light, sky `--green-200` at 0.25, ground `--green-1000`.
- One portal light: a point light at the opening's centre, **fixed colour `--green-50`** (it never samples the art, so it can never turn violet), intensity 0.6 at rest and 0 → 1.2 when a moment opens the portal.
- A small prefiltered environment generated in code (gradient room, PMREM, 128 px), no HDR download.
- No real-time shadows. Contact shadows are a baked radial texture under each object.
- Tone mapping `NeutralToneMapping`, exposure 1.0, output sRGB. Fog: linear, colour `--canvas`, so distant geometry dissolves into the page ground.

### 5.3 Shaders

Exactly these custom shader effects exist. Each has a still state and a reduced-motion equivalent.

| Shader | Where | Behaviour | Static / reduced equivalent |
|---|---|---|---|
| **Portal view dissolve** | World plate | Crossfade from plate A to B through a noise mask that grows outward from the O's diagonal gaps; 420 ms (`--dur-world`), `--ease-enter` | Instant swap |
| **Depth plate** | World plate, Full tier | Vertex displacement of a 160 × 100 plane by the game's depth map, focus plane on the subject (from 06 §3.2: subject stays still, the world behind parallaxes) | Flat plate |
| **Mist** | World plate, Full tier | Two octaves of slowly scrolling value noise added in screen space at ≤ 6% luminance, only on far depth values | Off |
| **Path light** | Path segments | Emissive mix 0 → 1 per segment, staggered 40 ms in climb order | Instant |
| **Draw-on** | Portal arcs (request moment) | Angular clip that reveals the arcs over 900 ms | Fully drawn |
| **Flatten** | Portal (Handoff) | Interpolates lit basalt → unlit Flat O and depth scale 1 → 0.02 | Flat O poster |
| **Crystal** | Item objects | §5.2 | Same shader, still |

No post-processing composer, bloom, depth of field, film grain, chromatic aberration or full-screen pass in any tier.

### 5.4 Camera conventions

- Perspective camera; FOV 30° on the portal scene, 35° on the ascent, 28° on items and moments.
- Rest frames are defined per scene as position + target; posters are rendered from rest frames.
- All camera moves are damped (critically damped spring, response ~350 ms) toward a target; there is no free orbit except the bounded inspect of §9.
- The camera never rolls and never moves on its own beyond the scripted, time-bounded entrance and transitions. **Time-based** moves (triggered transitions, re-framing) never exceed 1.5 units per second. **Scrubbed** moves (home story) have no speed cap: the camera is a direct function of scroll progress, smoothed by a 120 ms exponential damping, so it never trails the page by more than about a third of a second.

---

## 6. Homepage storyboard

### 6.1 Narrative

"Look through the portal, see what PLAYORA can do there, shape a climb, step back out to buy." The page explains PLAYORA's services with one continuous scene, while every service stays one tap away from the first screen.

### 6.2 Sections, chapters and scene keyframes

Home sections in order. Sections 2–4 form the **story** (one shared stage). Sections that are not shown follow existing conditions (04 §2.1); an absent service removes its sub-chapter.

| # | Section (h2) | Shown when | Purpose |
|---|---|---|---|
| 1 | Hero (h1) | Always | Arrival: what PLAYORA is, for which game; the four services; Sell |
| 2 | **Paths** — "What PLAYORA does for Mobile Legends players" | At least one service live | One sub-chapter (h3) per live service, in fixed order: Boosting, Shop, Accounts, News |
| 3 | **Climb** — "See a climb before you build it" | Boosting live and the game has rank art | Try a current → target climb; link into the real configurator |
| 4 | **How buying works** (Handoff) | Always | Choose → Details → Review → Pay; payment panel; the scene steps back out of the world |
| 5 | Featured offers | ≥ 1 active featured offer | Real offers, now that the visitor understands the services |
| 6 | Sell your account | Account sales open | Unchanged (04 §2.5) |
| 7 | Reviews | ≥ 3 published reviews | Unchanged |
| 8 | Questions and more games | FAQ exists | Unchanged |

Featured offers move from second to fifth position. Reason: the hero already gives direct access to every service; the offers become the story's payoff instead of interrupting it. The owner confirmed this placement on 13 November 2026 (§20.1 D-3D-2); it changes only if the rendered review shows a clear usability problem.

**Keyframes** (Full tier, desktop story stage). Units are scene units; the portal is at the origin facing +Z.

| Key | When | Camera (position → target) | Through the portal | Foreground | Triggered changes |
|---|---|---|---|---|---|
| **K0 Arrival** | Hero | (0, 0.15, 4.2) → (0, 0, 0) | Game hero art (depth plate) | Empty terrace | Entrance (§6.5) |
| **K1 Boosting** | Paths › Boosting active | (−0.35, 0.12, 3.1) → (−0.1, 0, 0) | Boost service scene | Three plinths rising to the left of the portal with the Epic, Legend and Mythic tokens and three lit path segments | Dissolve; objects rise 0.2 units and scale 0.92 → 1, 420 ms, 60 ms stagger |
| **K2 Shop** | Paths › Shop active | (0.35, 0.12, 3.1) → (0.1, 0, 0) | Shop service scene | One plinth right of the portal holding a three-crystal cluster and a pass token | as above |
| **K3 Accounts** | Paths › Accounts active | (−0.2, 0.2, 3.0) → (0, 0.05, 0) | Accounts service scene | Three evidence frames fanned on the terrace: an image glyph, a play glyph, an image glyph | as above |
| **K4 News** | Paths › News active | (0.2, 0.2, 3.0) → (0, 0.05, 0) | News service scene | One news slab | as above |
| **K5 Climb** | Climb section | Camera passes through the opening: (0, 0.1, 3.0) → (0, 0.4, −1.2), looking at the ascent | Behind the camera; the ascent world is in front | One plinth per catalog rank family (ten for MLBB) rising along a gentle right-hand curve toward a small distant portal; tokens on the selected current and target plinths | Through-pass is scrubbed by scroll; selection changes are triggered (§6.6) |
| **K6 Handoff** | How buying works | Camera returns through the opening to (0, 0, 3.6); the portal turns to face the camera fully | The world plate dissolves to the canvas colour | None | **Flatten**: the portal becomes the flat PLAYORA O over the first 40% of the section; the stage then holds the flat O still |

The sticky story stage ends with How buying works (§6.3). Its last frame is the flat O, so the world is visibly left behind before the payment panel and the real offers.

### 6.3 Layout per width

Layout is chosen **by width in CSS only**, never by tier, so the server-rendered layout is the final layout and a tier change or downgrade never shifts it. The tier only decides what renders inside a stage.

**≥ 1024, every tier.** Sections 2–4 share one two-column wrapper inside `.wrap`: text in columns 1–6, the **story stage** in columns 7–12, `position: sticky` at `top: calc(var(--header-h) + 24px)`, `block-size: min(680px, calc(100svh - var(--header-h) - 48px))`. Each Paths sub-chapter and the Climb section have `min-block-size: 60svh` (a scroll distance for the scene, never a fixed height; text centred in the chapter). Owner decision of 14 November 2026 (07 design review): this replaces the one-screen chapters of the skill decisions. How buying works keeps its natural height plus `min-block-size: 50svh`. When the wrapper ends, the stage scrolls away with it. What the stage shows:

| Tier | Story stage behaviour |
|---|---|
| Full | Live; camera scrubbed by scroll; triggered dissolves and entrances (§6.4) |
| Light (e.g. a tablet in landscape with a coarse pointer, or after a Full → Light downgrade) | Live; no scrubbing — on each active-chapter change the camera re-frames to the chapter's keyframe as a time-based 420 ms move; no ambient |
| Static (no WebGL, reduced motion, Off, or downgrade) | The SSR stage contains one `<picture>` per chapter keyframe, but **only the first Paths poster has real `src`/`srcset`**; the others carry their sources in `data-` attributes, so no tier downloads them by default. In the Static tier only, a small script (no Three.js) assigns a chapter poster's sources when its chapter comes within one viewport and shows the active chapter's poster with a 200 ms crossfade (instant under reduced motion). Without JavaScript the first Paths poster stays visible. The Climb section's controls drive the CSS RankStage in the text column. |

Every sub-chapter's text carries real content so its scroll distance earns its place: one or two plain sentences about what the service does and the service's real primary link ("Build a custom boost", "Open the shop", "Browse accounts", "Read the news"). **No counts**: audit invariant 7 allows a per-service count only on that service's card.

**768–1023, every tier.** No sticky stage. Each sub-chapter shows its **chapter poster** (the keyframe still) in a 16:9 stage host above its text, whose `srcset` below 1024 lists only the 480 w and 768 w files (so a high-density phone or tablet never picks the 1200 w file); the Climb section has a stage host that is live in Light and Full (CSS RankStage in Static); How buying works shows the flat-O poster. Only the Climb host is ever live in the story.

**< 768.** As 768–1023, single column, posters at 16:10, and the hero is a poster (no live hero on phones; §6.5).

**200% zoom and 320 px.** At 200% zoom a 1440 px window is 720 CSS px wide, so the < 768 pattern applies: no sticky positioning, no trapped stage.

### 6.4 How scroll drives the scene

- Native scrolling only: passive listeners, no `preventDefault`, no `scroll-snap`, no smooth-scroll override, no wheel or touch interception.
- The host reads the story wrapper's sub-chapter rectangles in its own frame callback, only while the story stage is live. The **active chapter** is the one whose heading has crossed 60% of the viewport (hysteresis: 8% of viewport height); at 60svh chapters the previous chapter's text has just left the top at that line (07 design review, 14 November 2026).
- **Scrubbed** (Full tier only): camera position is a direct function of scroll progress between the active chapter's keyframe and the next, including the K5 through-pass and the K6 return, smoothed by 120 ms exponential damping with no speed cap (§5.4).
- **Triggered** (time-based, 420 ms, interruptible): plate dissolves, object entrances, the flatten. Triggered on active-chapter change; scrolling back reverses them.
- Rendering stops when scroll, damping and triggered transitions have all settled (§14.4). A visitor who stops scrolling sees a still scene within 0.5 s (damping settles in under 0.4 s; a triggered transition finishes within its 420 ms).
- Text, headings, links and images in the text column are **never** animated by scroll, never hidden until scrolled to, and never move relative to the page.

### 6.5 Hero (Arrival)

Layout follows DESIGN §7.4 and §15.2 item 12 (provisional 6/6): text box in columns 1–6 (h1, fact line, actions, four service rows), **hero stage** in columns 7–12, `block-size: clamp(480px, 72svh, 760px)`. At 768–1023 the stage is 50% width beside the text. Below 768 the stage poster sits first at 46svh (as the current aperture) and is static.

- **Poster.** The K0 rest frame, rendered per game. Until the poster asset exists (§16.4), the hero keeps today's key-art aperture unchanged.
- **Entrance (Full and Light, once per session).** Starts after hydration and after the first valid frame: the two arcs rotate from ±10° into place and the inner edge lights, 900 ms, `--ease-enter`; the world plate is already visible. The text box keeps its existing CSS entrance. The canvas fades in over the poster in 200 ms on a frame identical to the poster, so there is no jump.
- **Service rows → portal view.** Hovering (after a 120 ms intent delay) or focusing a service row dissolves the portal's view to that service's scene (boost, shop, accounts, news). Leaving the row returns to the hero art after 600 ms. This is the scene's keyboard-reachable response. On touch, rows simply navigate.
- **Camera look (Full only).** While a fine pointer is over the stage (not the whole page), the camera yaws up to ±2.5° and pitches up to ±1.5° toward it, damped; it returns to rest 400 ms after the pointer leaves. Nothing tilts but the camera.
- **Ambient (Full only).** §12.3.
- **Links.** The canvas is never a link and never focusable. Navigation stays in the HTML rows.

### 6.6 Climb section (interactive demo)

Content (working copy, owner copy review pending, DESIGN §15.2 item 9):

- h2 "See a climb before you build it", one sentence: "Pick where you are and where you want to be. The real price comes from the custom boost form."
- Controls (rendered after hydration only; SSR shows the poster, the sentence and the link): two native `<select>` elements, "Current rank" and "Target rank", listing the rank families present in the live game's published boosting catalog (derived with the same `rankFamilyGroups` grouping the configurator uses, mapped to rank art through the existing `rankArtwork`; families without art are omitted). The "Current rank" select omits the highest family (there is nothing above it to climb to). Target options at or below the current family are disabled with the suffix "(below current)". When the current family is moved to or above the target, the target moves to the next family above and the output says so ("Target moved to Legend.").
- `<output aria-live="polite">`: "Epic to Legend: 2 rank levels." where levels = the difference of the two families' positions in that list (the home demo works in whole families; the configurator's `stageDistance` works on options and is not reused here). **No price, no estimate, no time.**
- Link (primary): "Build this climb" → `/games/:slug/boosting/custom` through the portal-aware `Link` from `portal-router.tsx` (invariant 13), passing `{ climbPreview: { from, to } }` as navigation **state**, not in the URL. The configurator applies it **only** when (a) no saved draft exists, (b) each family resolves, through the same family-choosing function the rank cards use (§8.5), to a valid catalog option, and (c) applying it does not itself write a draft — the values are shown as unsaved initial choices and the draft is written only after the customer's first change; if the draft mechanism cannot make that distinction, the state is ignored. Once read, the state is cleared with a `replace` navigation so refresh and Back never re-apply it. It then shows the quiet notice "We started from Epic V to Legend V. Change anything below." Anything that fails to resolve is ignored silently.
- Scene: K5. Selecting in either control moves the tokens to their plinths, lights one path segment per family gap crossed, and re-frames the camera to the span (§8.3 rules). Clicking a plinth with a pointer sets the target (the same handler as the select); plinths at or below the current family do nothing and show `cursor: not-allowed`.
- Implementation note: the artwork family list in `rank-goal-fields.tsx` is module-private today; expose what the demo needs from that module rather than duplicating it.

### 6.7 How buying works (Handoff)

Content unchanged from 04 §2.4 (four steps, payment panel with real marks). The scene performs K6: back out through the portal, world dissolves, portal flattens into the O, and **stops** before the payment panel reaches the viewport. From that point on the home has no moving scene.

### 6.8 No JavaScript, failure and unavailability

- **No JavaScript:** hero poster (or today's aperture), every chapter's text, the Climb section's sentence and link, all sections and links; chapter posters — at ≥ 1024 the first Paths poster in the story stage, below 1024 every chapter's poster. The page is complete.
- **Graphics fail** (WebGL unavailable, shader compile error, asset 404, context loss, slow start): the posters stay; nothing says "3D unavailable". The Climb section falls back to the CSS RankStage with working controls.
- **A service is off:** its sub-chapter, its foreground keyframe and its hover view are absent; keyframes renumber.
- **No live game** (all placeholders): no Paths or Climb sections; the hero shows the portal with no world plate (inner surface `--surface-2`), and the "More games coming" line.
- **Several live games:** the hero and Paths use the first live game (§15.3 item 11); Climb uses the first live game whose boosting is on.

---

## 7. Game hub and discovery

- **Hub header** (`/games/:slug`): the header aperture becomes a portal stage of the same composition at hub proportions (DESIGN §7.4: 7 cols, ≈ 40% of the first screen). Poster first; same entrance (once per session per game), same ambient and camera look in Full, same service-view dissolve when a ServiceCard is hovered or focused.
- **Portal passage** (GameCard → hub; ListingCard → listing): unchanged View Transition. The hub stage container carries the `view-transition-name`; the transition snapshots the poster (the live canvas is attached only after the transition finishes).
- **Phones:** the hub header is a poster at 40svh, as today's aperture.
- **Placeholder games:** a portal with an empty `--surface-2` opening and no world plate; the existing "Nothing is available … yet" state below.

---

## 8. Custom boosting: the Rank Ascent

The configurator (`/games/:slug/boosting/custom`) is the experience's most important interactive scene. It visualizes the form's real, catalog-backed state.

### 8.1 Data contract (read-only view model)

The scene receives one plain object, derived from the existing form state on every change; it never writes form state except through §8.5.

```ts
type AscentModel = {
  game: string; // slug; only games with rank art get the scene
  families: RankFamily[]; // families present in the catalog's rank options,
  // grouped by rankFamilyGroups, in catalog option order,
  // keeping only those with rank art
  current?: {
    family: RankFamily;
    option: string;
    division?: string;
    units?: number;
    unitsMax?: number;
  };
  target?: {
    family: RankFamily;
    option: string;
    division?: string;
    units?: number;
    unitsMax?: number;
  };
  levels: number; // stageDistance(slug, from, to) — the existing rule
  valid: boolean; // target strictly above current per existing validation
  loadout: {
    // only options the catalog defines and the customer chose
    heroes?: number; // count of selected heroes, capped at 5 for display
    together?: boolean; // a play-together mode is selected
  };
  step: "goal" | "details"; // the stage is absent on review
};
```

Option keys, bounds, linked hero/lane rules, drafts, validation and the server estimate are untouched. The model is a projection; if the projection cannot be built (unknown game, missing art), the CSS RankStage renders instead.

### 8.2 Composition

- One plinth per family in `families` (ten for MLBB), along a rising curve, left to right and away from the camera, ending at a small portal beyond the highest plinth (the destination). Each plinth's front face carries **division notches**: one notch per division the catalog defines for that family (from `rankFamilyGroups`), unlit stone.
- **Current token** on the current family's plinth; the current division's notch is lit jade.
- **Target token** on the target family's plinth; its division notch lit jade. Without a target, a ghost token (basalt, 40% opacity) sits on the next plinth.
- **Climb within one family** (e.g. Epic V → Epic II): both tokens stand on the same plinth, current at the back-left, target at the front-right; every notch from the current division to the target division is lit; the single intra-plinth path segment between the two tokens is lit. No inter-plinth segment is lit.
- **Stars or points** (families with units): a ring of pips around the token's rim. Up to 25 pips; the selected count is lit. When the bound is above 25, the ring shows 25 pips and lights `round(25 × units / unitsMax)`; when the bound is open-ended, the ring is fully lit for any value ≥ 25 and a second thin outer ring appears. The exact number is always in the HTML stepper.
- **Path:** one segment per gap between adjacent plinths; the segments from the current plinth to the target plinth are lit solid jade, the rest stay stone. The number lit therefore equals the family gaps crossed, which is what the existing `stageDistance` reports for climbs across families with art; a climb within one family lights the intra-plinth segment instead.
- **Loadout tray:** a low stone tray in front of the current plinth, showing small embossed markers only for choices the customer made: one small coin per selected hero (up to 5), and a second smaller token beside the current token for a play-together mode. Markers are basalt with a jade edge (they are selections). There is deliberately **no** visual for the win-rate preference or for delivery premiums: a picture of a win rate or of speed would read as a guarantee or a promise. Lanes have no marker (no reviewed glyph set exists).
- **Never shown:** prices, estimates, times, booster identities, a completed climb, any progress beyond the selection.

### 8.3 Camera and transitions

- Rest frame: fit the bounding box of (current plinth, target plinth, loadout tray) with 12% margin; without a target, fit the current plinth and the next three; within one family, fit that plinth, its neighbours and the tray.
- On any change: camera damps to the new fit; tokens move along a 0.3-unit arc to their new plinths (420 ms, `--ease-enter`); newly lit path segments light in climb order with a 40 ms stagger; unlit segments fade out in 140 ms.
- Rapid changes cancel in-flight tweens and set the final state explicitly (DESIGN §10.2 rule 3). The scene never queues animations.
- Moving from Goal to Details: the stage stays at the top of the step at every width and **is never sticky** — it scrolls away with the content, so it can never cover a focused field; below 1024 it shrinks to a 120 px strip (tokens and path only). It is removed on Review.
- Review step: the stage is removed (fade 140 ms). Review is Ledger.

### 8.4 Layout

- **≥ 1024:** left 8 columns: h1, stepper, stage (`block-size: 300px`, in normal flow), rank inputs. Right 4 columns: the existing sticky Summary with the estimate. The stage never overlaps the summary or any input.
- **768–1023:** single column; stage 260 px above the rank inputs.
- **< 768:** stage 200 px above the inputs (the CSS stage's 180 px plus 20 for the tray); the mobile action bar with the estimate stays fixed below. The stage is never inside the action bar's reserved space.

### 8.5 Input

- Native radio cards, division steppers and star steppers remain the primary controls and the only keyboard path.
- **Pointer select:** the rank card's existing "choose this family" logic (which division of the family it selects, and which entries are allowed above the current rank) is extracted into one shared function that both the radio card and the plinth call; the scene never re-implements it. Clicking a plinth sets the **target** through that function. A family is clickable exactly when its rank card is enabled — `RankPicker` disables a family only when all its entries are at or below the current rank, so **the current family's plinth is clickable** when a higher division of it exists. Disabled families do nothing. There is no drag.
- **Hover (fine pointer):** the hovered plinth's top edge lightens to `--green-300`; no tooltip in the canvas. The rank card for that family gets the same hover style as if hovered, so the link between picture and control is visible.
- Touch: tap = click. `touch-action: pan-y` on the stage so vertical scrolling is never captured.

### 8.6 Accessibility and states

- The stage is `aria-hidden="true"`. The climb is announced once by the estimate's existing live region ("From Mythic III, 2 stars to Mythic Glory. Estimate USD 23.75."); the scene adds nothing to announce.
- **Loading:** the CSS RankStage renders first (it is the SSR and static tier); the canvas replaces it only after a valid frame of the same selection.
- **Invalid target:** ghost target, no path, plinths whose rank card is disabled dimmed to 60%; the HTML error says why.
- **Unsupported game or missing emblem art:** CSS stage with its neutral fallback (existing).
- **Estimate failure:** irrelevant to the scene; the existing summary state applies.
- **Draft restored:** the scene renders the restored state directly, with no entrance animation.
- **Static tier:** the existing CSS RankStage, unchanged.

---

## 9. Packages and products

### 9.1 Boosting list — Climb preview (≥ 1024)

Layout at ≥ 1024: left 8 columns hold h1, the Custom boost panel (text and "Build a custom boost", no stage inside it any more) and the Packages grid at 2 columns; the right 4 columns hold a sticky **Climb preview** stage (`block-size: 360px`) with a visible text line under it: "Preview: Epic V to Legend V" (an `<p>` that updates; it is the stage's text equivalent, not a caption of art).

- Default: the representative custom climb (`previewClimb`, existing).
- Hovering (120 ms intent) or focusing a PackageCard shows that package's published endpoints on the Ascent (fixed mode: no loadout, no ghost). Leaving returns to the default after 600 ms.
- Below 1024 there is no preview stage. Every PackageCard keeps its emblem pair (04 §5.1) in all tiers.

### 9.2 Package detail — the fixed climb

The media column's aperture becomes a **package stage** showing the Ascent in fixed mode: exactly the package's published current and target endpoints, the path lit, no loadout. It frames once (the §8.3 re-frame, 420 ms) and is then still. There is no inspect control: turning a fixed climb adds no information. The meaningful package interaction is the comparison on the boosting list (§9.1).

- If a variant changes the endpoints, the scene re-frames as in §8.3. A variant that changes only price or time changes nothing in the scene.
- "What's included" and the price block stay HTML in the buy panel. The scene never shows inclusions, prices or times.

### 9.3 Shop item — shared-art diamond items only

The item stage replaces exactly the case where the item has no art of its own today. The rule reuses the card's existing data path, so the scene and the visible amount can never disagree:

- **Eligible** when `sharedGameArt(definition.asset)` is true (or the asset is not valid artwork) — the same test `ShopArtwork` uses to show the amount tile — **and** the existing title-amount parser in `shop/artwork.tsx` returns an amount whose unit is "Diamonds" (case-insensitive, exact word). That parser already produces the amount the card displays; the scene adds no new parsing and reads no other field.
- **Everything else** — items with their own art, passes, bundles, vouchers, or any title the parser does not resolve — keeps today's 2D art or amount tile and gets **no stage**. No item is guessed into a 3D object.
- **Object:** a crystal cluster on a plinth, sized by a fixed tier of that parsed amount: under 100 → 1 crystal; 100–499 → 3; 500–1,999 → 5; 2,000 and more → 7. It is a scale cue, not a count; the amount is the HTML h1 and the cluster carries no number.
- **Inspect** (the experience's product-viewer interaction): buttons below the stage, "Turn left", "Turn right", "Reset view" (44 px, `btn` secondary), rotating the plinth ±30° in 15° steps; arrow keys do the same while focus is in that button group; horizontal pointer drag with an 8 px threshold does the same on fine pointers; touch keeps native scrolling (`touch-action: pan-y`). Rotation is clamped; Reset returns to rest.
- The tier comes from the item **title only** (the same parser as the card), so options and quantity never change the cluster. Prices, regions, restrictions and delivery category stay HTML in the buy panel; the scene never shows a flag or a price.

### 9.4 Accounts — no 3D, deliberately

Account listings sell a specific account; its screenshots and video **are** the evidence. A dimensional object would compete with or be mistaken for that evidence. Listings keep the MediaGallery and the Portal passage only. The home Accounts sub-chapter's frames carry only embossed glyphs, never pictures.

### 9.5 News — no 3D

Articles and NewsCards are unchanged (D5 overlay kept).

---

## 10. Confirmation moments

### 10.1 Principles

- A moment is **presentation of a state the server already confirmed**. It never causes, delays or decides anything.
- The confirmation text, receipt and next action render first and are complete without the moment.
- A click, a resolved request, a URL flag, elapsed time or an animation callback can never start a success moment or change an order.
- Moments are short, skippable, never replayed by polling, remounting, refresh or Back, and have no sound.

### 10.2 State mapping

Data sources are the existing ones: `detail.order.state`, `detail.order.kind`, `detail.contract.payment_state`, `order.shop_resolution`, `order.shop_refund`, receipt states (`receiptPaid`: `allocated`, `settled`, `confirmed`) and order events (`action: "assigned"`).

| Real state | Exact condition | Where | Visual treatment | Text (existing or working) |
|---|---|---|---|---|
| A button was pressed | Client busy | The button | Button busy state only (DESIGN §6.1) | "Requesting…" / "Confirming…" |
| **Quote request submitted** | `kind === "custom"`, no `contract`, `state === "submitted"` | `RequestConfirmation` block on the order record | **Request received:** the portal's arcs draw on (900 ms); the opening stays **closed and dark** — nothing has started | Existing: "No payment is due for this request. You choose whether to accept the final quote before paying." |
| Request needs information / rejected | `state` `needs_information` / `rejected` | Existing block | None | Existing |
| Quote accepted, order awaiting payment | `contract` present, `payment_state` not `settled`, `state === "awaiting_payment"` | Payment section | None (Ledger) | "Pay USD 22.92 to start" |
| **Order created** (package, shop, account) | `state === "awaiting_payment"`, `payment_state` `unissued` / `invoice_pending` / `awaiting_payment` | Payment section | None | Existing |
| **Payment being checked** | `payment_state === "funds_detected"`, or receipts present but none `receiptPaid`, or a wallet entry with no receipt ("Checking your wallet…") | Payment section | None. Status pill "Payment received, being checked"; no motion | Existing |
| **Payment confirmed** | All of: `contract.payment_state === "settled"`; `order.state === "queued"` (the immediate post-payment state); no order event with `action` `assigned` or `reassigned`; for shop also `shop_resolution` is `""` or `"processing"` and `shop_refund.status === "none"`. A kind whose paid orders do not pass through `queued` (to be verified per kind in the code at S6) gets **no** payment moment | Payment section success block (04 §9.2) | **Portal opens** (§10.3) | "Paid USD 22.92 from your wallet." + next step: boost "Your order is in the queue. We'll tell you when a booster is assigned."; shop "Delivery is processing."; account "Account handover starts in Messages." |
| **Booster assigned** | An order event with `action === "assigned"` (or `reassigned`) | Timeline | None. Timeline row "Booster assigned" (existing) | Existing |
| In progress / on hold | `state` `in_progress` / `on_hold` | Progress section | None | Existing |
| **Fulfilment completed** | **Shop:** `state === "completed"`, `shop_resolution === "completed"` and `shop_refund.status === "none"`. **Boost:** `state === "completed"` **and** a customer-visible refund indicator from the existing order payload shows no refund and no open or decided refund case; the customer detail schema has no such field for boosts today (`shop_refund` is shop-only and there is no `refunded` state), so the boost completed moment ships **only if** S6 finds that indicator in the existing Help/case data; otherwise boosts get no completed moment. **Accounts:** never | Delivery (shop) or Progress (boost) section, completion block | **Completed** (§10.3) | "Order completed." + existing Help link |
| Failed, cancelled, expired, rejected, refunded | `orderStep(detail) === null`, `shop_resolution === "failed"`, `shop_refund.status !== "none"`, or the boost refund indicator above | — | None. A moment in flight is removed at once (no "failure" animation) | Existing honest state |

Custom orders reach payment through the same "Payment confirmed" row once their quote is accepted and paid.

**One moment per page view.** If several rows qualify at once (for example, a shop order first opened on a second device after instant delivery), only the most advanced state's moment may play — completed over payment confirmed over request received — and only if its own conditions hold. **State moves on.** If the order's state advances or ends while a moment is playing or holding its final frame (assignment, delivery, refund, cancellation), the moment region is removed and the page shows only the new honest state.

### 10.3 The moments

**Payment confirmed — "Portal opens" (MLBB variant: lobby entry).** 1,600 ms total, then still.

| Time | What happens |
|---|---|
| 0–200 ms | The stage fades in from its poster (the closed portal on the terrace). |
| 200–700 ms | The two arcs turn 12° toward each other and lock, closing the diagonal gaps. |
| 700–1,200 ms | The opening dissolves from dark to the game's world (the game's hero art); the portal light rises 0 → 1.2. |
| 1,200–1,600 ms | The view beyond settles into focus; **the camera does not move** (moving toward the opening would read as entering a match). Beyond, on a far plinth: the ordered **target token** for a boost (path segments outlined, **none lit**: nothing has been played); for shop, the crystal cluster when the item meets §9.3's diamond rule, otherwise an **empty plinth**; an evidence frame for an account. |
| After | The final frame holds still for the rest of this page view. |

The MLBB variant gives the terrace a three-path motif of stone lanes converging on the opening, evoking the threshold of a lobby; the portal light keeps its fixed colour (§5.2). It never shows: "match found", a countdown, a ready or accept button, hero portraits, game client UI shapes, game fonts, logos without confirmed rights, a booster's identity, or any audio. Other games (when live) use the **neutral variant**: the same choreography on the plain terrace with that game's hero art; a game with no art uses the light alone.

**Request received.** 900 ms: the arcs draw on, the opening stays dark, the portal light stays off. Still afterwards. It reads as "sealed and received", not "started".

**Completed.** 900 ms: boost — the path segments light in climb order up to the target token, which settles on its plinth; shop — the portal opens on the crystal cluster (diamond items, §9.3) or on an empty lit plinth (every other item). Still afterwards.

### 10.4 Behaviour rules

- **Mount point.** The storefront customer order route mounts the moment next to the existing block; it is never placed inside shared components that the admin also renders (for example `PaidCard` in `payments/checkout.tsx`, which takes an `admin` prop). Booster and admin builds contain no moment code.
- **Region.** Inside the named block (payment success block, request confirmation block, completion block), after the text and actions, as the block's last child; 16:9 below 768 (max 220 px tall), 21:9 from 768 (max 280 px). It is the only art on a Ledger page and is absent in all other states.
- **Once.** Play only on the **first observation** of the state in this browser, within 24 h of the triggering record time (latest paid receipt's `created_at`; the order's `created_at` for a request; the latest `to_state: completed` event time for completion). The played flag is written **before** playback (`localStorage`, key = SHA-256 of order id + moment kind, truncated; no order id in clear, no personal data). Strict Mode double mounts, polling updates, refresh and Back find the flag and render nothing. If storage is unavailable or throws on read or write, the moment does **not** play (fail closed): the page shows only its text.
- **Skip.** A visible "Skip animation" button (a sibling of the `aria-hidden` canvas and poster, before them in DOM order, 44 px) jumps to the final frame; Escape does the same while focus is inside the block. After the moment ends the button is removed; if it had focus, focus first moves to the block's confirmation text (made focusable with `tabindex="-1"`), so focus is never dropped to the document. Focus is never moved to the button or the stage otherwise.
- **Independence.** No transaction, request, navigation or state write is started from any moment callback. The moment module has no access to order-mutating functions (enforced by import boundaries, §14.6).
- **Interruption.** If the state changes while playing (refund, cancellation), the region is removed. Navigation, hidden tab or context loss ends the moment without replay.
- **Static tier / reduced motion.** The final frame as a still poster per variant (§16.4), no Skip button.
- **Announcements.** Only the existing text is announced (the success block's existing polite announcement). The moment announces nothing.
- **Never:** in purchase review, on a toast, as an overlay, in the booster or admin portals, for wallet top-ups or withdrawals, for quote acceptance, or for assignment.

---

## 11. Transitions

| Transition | Treatment |
|---|---|
| Between home chapters | Scene keyframes (§6.2): scrubbed camera, triggered dissolves and object entrances |
| Story → Handoff | Back out through the portal and flatten into the O (K6); the world is visibly left before payment content |
| GameCard → hub, ListingCard → listing | Portal passage (existing View Transition) on the poster; canvas attaches afterwards |
| Hub service views | Portal view dissolve on ServiceCard hover/focus |
| Configurator Goal → Details → Review | Stage stays (≥ 1024) or collapses to a strip (< 1024) → removed on Review (140 ms fade) |
| Any World page → Review | No scene transition: review opens as the normal Dialog or page |
| Route change away from a stage | Canvas detaches immediately; poster remains; no exit animation blocks navigation |
| Other same-register navigation | None (DESIGN §10.3, unchanged) |

No cube, flip, warp or full-screen shader transitions between pages.

---

## 12. Motion rules for scenes

### 12.1 Allowed motion

| Kind | Where | Bound |
|---|---|---|
| Entrance | Hero, hub | Once per session per surface, 900 ms |
| Triggered transitions | All live stages | 420 ms (`--dur-world`); 140 ms fades |
| Scrubbed camera | Home story (Full) | Direct function of native scroll progress, 120 ms damping, no speed cap (§5.4) |
| Camera look | Hero, hub (Full) | ±2.5° yaw, ±1.5° pitch, only while the pointer is over the stage |
| Re-framing | Light story, Ascent, previews | Time-based, 420 ms, ≤ 1.5 units/s |
| Inspect | Shop item stage | Clamped rotation, user-driven only |
| Ambient | Hero and hub, Full tier only | §12.3 |
| Moments | §10 | 900–1,600 ms, once |

### 12.2 Input rules

- Every scene input has an HTML equivalent that does the same thing (service rows, rank controls, inspect buttons, selects). Dragging is never required (WCAG 2.5.7); pointer-only effects (camera look, hover highlight) are enhancements with no information of their own.
- Pointer listeners are attached to the stage element only, never to `window` or `document`.
- Touch gestures never capture vertical scroll (`touch-action: pan-y`), and no multi-touch gesture is used.

### 12.3 Ambient motion

Allowed only on the **hero and hub stages**, **Full tier only**:

- **What moves:** the world plate's mist (§5.3) and a ±3% breathing of the portal light's intensity on a 6 s period. Nothing else: no object, camera or text moves on its own.
- **Bounds:** starts after the entrance; stops after 20 s without interaction, when the stage is less than 25% in view, when the tab is hidden, or when the visitor pauses; resumes when the pointer enters the stage or a service row is focused, unless paused.
- **Rate:** ambient frames are rendered at 30 fps.
- **Control:** "Pause scene" is visible the whole time ambient is enabled (WCAG 2.2.2), and the pause persists for the session.
- **Never** on the configurator, product, moment or story stages, and never in the Light tier.

### 12.4 Prohibited, precisely

Motion that obscures reading, consent, prices or payment actions; any scene within review, payment, wallet or consent; anything that fails WCAG 2.3.1's general flash threshold — no more than three flashes in any one-second period, where a flash is a pair of opposing changes in relative luminance of 10% or more of the brighter value with the darker below 0.80, over a combined area larger than the threshold area for the viewing size — and, as a stricter house rule, no stage-wide change between different frames faster than 200 ms (the shortest crossfade in this spec; the canvas fade-in over an identical poster frame and single, non-repeating instant swaps under reduced motion (§5.3, §6.3) are exempt, being one state change rather than a flash); forced camera travel not driven by the visitor's own scroll or input (moments excepted, which stop in front of the portal); scroll interception; motion of text; animation queued behind other animation; motion that continues off-screen or in a hidden tab.

---

## 13. Accessibility (WCAG 2.2 AA)

| Criterion | Requirement for scenes |
|---|---|
| 1.1.1 Non-text content | Canvases and posters are `aria-hidden="true"` (never a wrapper that contains the stage control). Every fact a scene shows is already in nearby HTML (service rows, chapter text, climb output, rank controls, estimate live region, buy panel, confirmation text). Posters use `alt=""` because the adjacent HTML carries the meaning. |
| 1.3.1, 1.3.2 | Chapters are real `section`s with headings in reading order; the sticky stage comes after its chapter text in DOM order. |
| 1.4.1 | Lit path and selected tokens are mirrored by text; colour is never the only signal. |
| 1.4.3, 1.4.11 | No text in scenes. Stage controls use existing button tokens on `--surface-1` (measured pairs in DESIGN §3.4). Jade scene elements are decorative and need no contrast; selection meaning lives in the HTML controls. |
| 1.4.4, 1.4.10 | At 200% zoom and 320 px the < 768 pattern applies: no sticky stage, no horizontal scroll. |
| 1.4.12 | No fixed-height text containers; stages hold no text. Chapter `min-block-size` only. |
| 2.1.1 | Everything a scene does is reachable from HTML controls; inspect has buttons and arrow keys. |
| 2.2.2 | Ambient (> 5 s) has a visible Pause; moments have Skip; everything stops off-screen and in hidden tabs. |
| 2.3.1 | No flashing (§12.4). |
| 2.4.3 | Stage controls follow their content in tab order; canvases are never focusable. |
| 2.4.7, 2.4.11 | Focus rings unchanged. The sticky story stage sits beside, not over, the text column, and only at ≥ 1024; `scroll-padding` already clears header, game bar and action bar. The configurator stage is never sticky, so it cannot cover a focused field. A focus-visibility test tabs through the story and the configurator at 1024 × 768 and 1440 × 900 and asserts every focused element is fully inside the unobscured viewport. |
| 2.5.1, 2.5.7 | No path-based or multi-point gestures; drag is optional with button equivalents. |
| 2.5.8 | Stage controls and inspect buttons 44 × 44 px with 8 px spacing. Plinth click is an enhancement; the 44 px radio cards are the target. |
| 3.2.1, 3.2.2 | Hover or focus changes the scene only, never context or navigation. |
| 4.1.3 | Status messages: climb `output` (polite), the estimate live region (existing), confirmation text (existing). Scenes never announce. |
| Reduced motion, forced colours | Static tier (§4.2). In forced colours, posters remain (they are content-free decoration beside text) and stage controls use system colours. |

---

## 14. Technical architecture

### 14.1 Decisions

| Decision | Choice | Reason |
|---|---|---|
| Runtime | **Three.js r187** (`three` 0.187.0, already in `frontend/package.json` from the concurrent preview), imperative, ES modules | Matches the existing preview; one host shared across routes with a re-parented canvas is simpler imperatively |
| React Three Fiber / Drei | **Not used** | Adds reconciler weight and per-route canvases; the scenes are few, data-driven and demand-rendered |
| Renderer | `WebGLRenderer` (WebGL 2), `antialias: true`, `powerPreference: "default"`, `failIfMajorPerformanceCaveat: true`, `alpha: true` | Transparent ground for the edge-less stage; WebGPU, XR, physics and audio are out of scope |
| Geometry | Procedural, **precomputed at build time**: the extruded O, plinths and path segments are generated by a build script into compact typed-array modules, so the runtime needs no `Shape`/`ExtrudeGeometry` code; no glTF, Draco or Meshopt | Keeps the shared runtime near the measured 133.6 KB gz minimum; no model assets exist or are needed; avoids decoders |
| Textures | AVIF/WebP via `ImageBitmapLoader` from the same origin; no KTX2/Basis | Avoids WASM decoders and worker CSP questions in the first release |
| Post-processing | None | §5.3 |

### 14.2 Modules (responsibilities, proposed names)

| Module | Responsibility | Loaded |
|---|---|---|
| `app/scenes/gate.ts` | SSR-safe tier selection (§4.2), preference reading, `matchMedia` listeners | In route chunks; ≤ 2 KiB gz |
| `app/scenes/stage.tsx` | `<Stage kind poster priority>`: SSR poster, reserved size, control button, registration with the host, model updates via `useEffect` (no per-frame React state) | In route chunks |
| `app/scenes/host.ts` | The single renderer, canvas, frame scheduler (§14.4), live-stage election, re-parenting, resize, DPR cap, context loss, runtime downgrade, shared resource cache | Lazy, first live stage |
| `app/scenes/world/*.ts` | Portal, terrace, plinth, token, path, item objects, materials, `scenePalette`, shaders | Lazy, with the first scene that needs them |
| `app/scenes/portal.ts`, `story.ts`, `ascent.ts`, `item.ts`, `moment.ts` | One scene each, consuming a view model | Lazy per route |
| `app/scenes/assets.ts` | Asset manifest: path, size, rights status, fallback (§16) | Bundled with scenes |

The storefront build includes these; the booster and admin builds do not.

### 14.3 SSR and progressive enhancement

- SSR renders all HTML, every poster and every control that works without scripts. Controls that need JavaScript (climb selects, inspect buttons, stage control) render after hydration.
- No browser globals at module top level in anything imported by the server.
- The host is requested only when (a) the tier is Light or Full, (b) a stage is within one viewport of being visible, and (c) the page has fired `load` and an idle callback has run (`requestIdleCallback`, 2 s timeout). The hero waits for its existing CSS entrance to finish (06 §3.3 rule, bounded at 1.5 s).
- Materials are compiled with `renderer.compileAsync()` and warmed by one render to an off-screen target before the canvas is shown.
- The canvas becomes visible only after the scene's first frame has rendered successfully; until then, and forever on failure, the poster is what the visitor sees.

### 14.4 Rendering and lifecycle

- **Demand rendering.** The host renders a frame only when something is invalid: a model update, an active tween, damping above threshold, scrubbed scroll change, pointer look, or ambient (30 fps). When nothing is invalid, the loop stops entirely.
- Stops on: `visibilitychange` hidden, stage < 25% in view (IntersectionObserver), context loss, route unmount.
- **Resize:** ResizeObserver on the live host; `renderer.setSize(w, h, false)` with sizes applied through the stylesheet; DPR cap per tier; frames re-rendered once.
- **Context loss:** `preventDefault`; posters shown; on restore within 3 s, rebuild GPU resources if the stage is still live; otherwise Static for the session.
- **Route changes:** stages unregister; scene-owned geometry, materials and textures are disposed; shared cached resources are released by reference count; the host keeps the renderer 10 s for Back navigation, then calls `renderer.dispose()` and `forceContextLoss()` and removes the canvas.
- **Strict Mode:** registration is idempotent; double mount/unmount leaves exactly one registration and no leaked listeners.

### 14.5 CSP

Production CSP (`style-src 'self'`, nonce scripts, same-origin assets) is unchanged and must not be weakened. Canvas size and opacity are set through CSSOM properties after hydration or through stylesheet classes; never through SSR `style` attributes or `setAttribute("style", …)`. Shaders are strings compiled by WebGL (no `eval`). No workers, WASM or blob URLs in the first release. Verified on the built server with real headers (§15.4).

### 14.6 Commerce boundaries

- Scene modules import no order, payment, wallet, identity or API modules. They receive view models and emit only the selection callbacks defined in §6.6 and §8.5, which call existing handlers. A lint import rule enforces it.
- The configurator scene never computes a price; the estimate stays server-sourced.
- Moments receive `{ kind, game, targetFamily?, diamondTier? }` only; `diamondTier` is computed by the same §9.3 rule and is absent for any non-diamond item.
- No order ids, names, emails or MLBB IDs in textures, shader uniforms, logs or analytics.

---

## 15. Performance budgets and verification

### 15.1 Categories (all are **targets until measured**)

| Category | Target | Notes |
|---|---|---|
| **Initial route JS** (home, hub, configurator) | Home ≤ 12 KiB gz (unchanged; scene gate ≤ 2 KiB of it); other routes unchanged from current budgets | `scripts/check-home-budget.mjs` and the experience budget script |
| **Initial CSS** | Home CSS ≤ 8 KiB gz; root ≤ 9 KiB (D7) | Unchanged |
| **Hero poster** | ≤ 110 KB AVIF at 1680 w; ≤ 45 KB at 768 w | Replaces the old hero image ceiling of 180 KB |
| **Chapter and moment posters** | ≤ 35 KB AVIF each at 768 w; ≤ 60 KB at 1200 w | Only the first Paths poster has a real source on the server; the rest load only where §6.3 says |
| **Emblem atlas for tokens** | New derived file `ranks-128-tokens.webp` (ten 128 px cells, 1280 × 128) **≤ 45 KB**, made from the existing rank sprite under its recorded rights scope | The existing 1760 × 176 sprite (91 KB) is used only where the page already loads it (configurator) |
| **Shared runtime** | `three` (tree-shaken) + host ≤ 150 KB gz | The 06 §5 measurement of a minimal r187 quad is 133.6 KB gz; precomputed geometry (§14.1) keeps the host inside the remainder. Counted once per session |
| **World family** (geometry data, materials, palette, shaders) | ≤ 25 KB gz | Shared by every scene |
| **Each scene module** (portal, story, ascent, item, moment) | ≤ 20 KB gz |  |
| **Plate widths by tier** | Full: game hero-art plate 960 w AVIF (≤ 60 KB); service-scene plates 480 w WebP (existing, 44.6–48.5 KB each; 189.4 KB for the four). Light: hero-art plate 480 w (≤ 30 KB); service plates 480 w. Depth map (16.7 KB) Full only. Service plates for the **hero's hover views** load on the first row hover or focus, not automatically | The existing 800 w service plates (103–120 KB each) are not used |
| **Automatic deferred bytes per route and tier** | The table below | Every transitive dynamic chunk counts; a route's total may not exceed the sum of its parts |
| **Decoded GPU memory** (estimated from texture dimensions and render targets) | Full ≤ 96 MB; Light ≤ 48 MB | An estimate, not a measurement |
| **Session transfer** | Each route's measured **S0 baseline** plus at most its row in the table below, with no interaction; interaction-only bytes (hover plates, inspect) are reported separately | Reducing the existing baseline (about 1.59 MB on the desktop home) toward the old 1 MiB aim is separate work, not claimed here |
| **Frames** | Full: p95 CPU+GPU frame time ≤ 12 ms and rAF p95 ≤ 16.7 ms on the desktop reference during continuous animation; Light: rAF p95 ≤ 33 ms on the phone reference; no long animation frame > 100 ms after the first frame | Measured during scripted continuous animation, not idle demand rendering |
| **Startup** | Module evaluation + material/shader compilation + first frame: ≤ 350 ms of main-thread work on the phone reference, split by yielding between steps; shaders compiled with `renderer.compileAsync()` (uses `KHR_parallel_shader_compile` where available) and warmed with one off-screen render while the poster is still shown | CPU throttling does not emulate GPU driver compile time; record physical-device results separately |
| **Web vitals** | LCP ≤ 2.5 s (poster) on the phone reference; CLS < 0.1; INP ≤ 200 ms for stage-related input |  |

**Automatic deferred bytes per route and tier** (code = runtime + world + the route's live scenes; textures from the file sizes above; posters per §6.3):

| Route and tier | Code (KB gz) | Textures (KB) | Posters added (KB) | Total over the S0 baseline (KB) |
|---|---|---|---|---|
| Home, Full ≥ 1024 (hero, story, Climb live) | 150 + 25 + 20 + 20 + 20 = **235** | hero plate 60 + service plates 190 + depth 17 + noise 20 + shadow 4 + atlas 45 = **336** | first Paths poster 60 | **≤ 635** |
| Home, Light ≥ 1024 (same scenes, no depth) | **235** | 30 + 190 + 20 + 4 + 45 = **289** | 60 | **≤ 585** |
| Home, Light 768–1023 (hero and Climb live) | 150 + 25 + 20 + 20 = **215** | 30 + 20 + 4 + 45 = **99** | five chapter posters × 35 = 175 | **≤ 490** |
| Home, phone < 768 (Climb live) | 150 + 25 + 20 = **195** | 20 + 4 + 45 = **69** | 175 | **≤ 440** |
| Home, Static ≥ 1024 | 0 | 0 | six keyframe posters × 60 = 360 | **≤ 360** |
| Home, Static < 1024 | 0 | 0 | 175 | **≤ 180** |
| Configurator, Full or Light | **195** | noise 20 + shadow 4 = **24** (sprite already loaded) | 0 | **≤ 220** |
| Hub, Full | **195** | 60 + 17 + 20 + 4 = **101** (service plates on first hover or focus) | 0 | **≤ 300** |
| Package detail, Full or Light | **195** | 24 + atlas 45 = **69** | 0 | **≤ 265** |
| Shop item, Full or Light | **195** | **24** | 0 | **≤ 220** |
| Moment, Full or Light | **195** | hero-art plate ≤ 60 + 24 + atlas 45 = **≤ 129** | 0 | **≤ 325** |

The hero and hub posters replace images those pages load today, so they count as neutral against the baseline; S0 confirms that.

### 15.2 Rules

- Deferred bytes are not free: reports show **initial**, **automatic deferred**, **full-scroll session** and **interaction session** separately, desktop and phone tier, cold and warm cache.
- Hidden or shared chunks are attributed: the report lists every chunk and asset requested, with transfer and decoded size.
- Localhost desktop numbers are labelled "desktop reference, localhost" and never stated as phone performance.

### 15.3 Measurement protocol for the first complete slice (hero + host)

1. Measure the **current** home baseline first (production build, `server.mjs`, real CSP), cold and warm, desktop and phone emulation.
2. Build the slice. Measure with the production build served by `server.mjs` with production headers:
   - Transfer per category from Resource Timing (`transferSize`, `decodedBodySize`) with the cache disabled, then warm.
   - Desktop reference: the development Mac, Chrome stable, 1440 × 900.
   - Phone reference: Chrome DevTools mobile emulation (Moto G Power profile, 4× CPU slowdown, Slow 4G) **and** at least one physical mid-range Android phone and one iPhone in Safari when available. If physical devices are unavailable, record that as an open limit; emulation alone is not a phone pass.
   - Frames: CPU frame time (scene update + render) and GPU time (`EXT_disjoint_timer_query_webgl2` where available) per frame, plus rAF deltas, during a scripted 10 s continuous scroll of the story and 20 scripted selection changes; Long Animation Frames API entries; shader compile and first-frame times.
   - LCP/CLS/INP via PerformanceObserver in the same runs.
   - GPU memory estimate from the asset manifest dimensions.
3. Record results in a dated measurement file under `docs/redesign/reviews/`.

### 15.4 If a target is missed

Simplify in this order and re-measure after each step; stop when targets pass:

1. Lower texture resolution (hero-art plate 960 → 640 w, service plates 480 → 320 w, depth map 768 → 512 w).
2. Drop the mist shader and ambient.
3. Drop the depth plate (flat plate) in Full.
4. Move tablet (768–1023) to posters only.
5. Make the home story stage opt-in ("Show the scene" button in the Paths chapter) instead of automatic, keeping the hero live.
6. Replace the hero live stage by its poster on all widths.

If the shared runtime alone exceeds its target, report the exact figure and the tree-shaken import list; do not change the target or the check to make it pass. Any target still missed after step 6 is an **open owner decision**, reported with the exact numbers, not a pass.

### 15.5 Checks to add

- Budget script entries for every category in §15.1 that a build can measure (chunks, posters, textures).
- A build check that the booster and admin bundles contain no `three` module and no `app/scenes/` module.
- A browser check that routes without stages request no scene chunk.
- Existing checks stay as they are.

---

## 16. Assets

### 16.1 Inventory (what exists)

| Asset | Kind | Location | Rights / status | Use here |
|---|---|---|---|---|
| MLBB hero art | Raster | `frontend/public/catalog-assets/…` (via `catalog/artwork.ts`) | Accepted atlas derivative; publication-rights review is a final-launch checkpoint | World plate (hero, hub, moments) |
| MLBB depth map | Depth map | `frontend/app/home/world-depth/mlbb-depth-768.jpg` (16.7 KB) + generator `docs/brand/playora/world-depth/` | In-house; **approved for the local implementation and preview only** (§20.1 D-3D-1); publication rights still open. SHA-256 `8f07e0fc930ced1c…` (§20.1) | Depth plate (Full) only after review; flat plate until then |
| Service scenes (boost, shop, accounts, news, payment) | Raster | `frontend/public/artwork/service-scenes/` (128–1200 w WebP) and `artwork/mlbb-services/` | PLAYORA-generated (`docs/brand/playora/service-scenes-2026-10-23.md`, `mlbb-service-scenes-2026-10-24.md`), already published | Portal views (§6.5, §7), keyframe plates |
| Rank emblems | Raster sprite | `frontend/public/artwork/mlbb-ranks/ranks-176-v1.webp` + per-rank PNGs | Recorded in `docs/brand/playora/mlbb-rank-artwork-2026-10-26.json`; used live today | Emblem token faces |
| PLAYORA O | Vector | The two-arc path at `translate(351 20)` in `frontend/public/brand/playora-dark.svg` (`playora-symbol.svg` is the P monogram, not the O) | PLAYORA's own | Portal geometry |
| Portal hero (owner-supplied generation) | Raster | `docs/brand/playora/playora-portal-hero.jpg`, `app/home/artwork/portal-*` | Owner accepted "Use it now" | Not used by scenes; stays the "PLAYORA artwork" option |
| Characters, sign-in art, social art | Raster (2D, not rigged) | `public/characters/`, `public/artwork/`, `docs/brand/playora/` | Generated interpretations; not official assets | **Not used** |
| 3D models, rigs, game UI, music, voice | — | none | — | Not used; not to be sourced from game clients |

### 16.2 What is procedural (built in code)

Portal, inner edge, terrace, plinths, tokens, path (the O, plinths and path precomputed into typed arrays at build time, §14.1), crystal, pass token, evidence frames, news slab, environment, noise normal map (generated at build time from a seeded function, committed as a 256 px PNG/WebP under 20 KB), contact-shadow texture (generated, under 4 KB).

### 16.3 What must be created

| Asset | How | Owner of the decision | Blocking? |
|---|---|---|---|
| **Posters** for every stage rest frame and every moment's final frame, per game, at 480/768/1200/1680 w (AVIF/WebP/JPEG) | Rendered from the scenes by a script using the repository's Playwright in headless Chromium, encoded with the existing toolchain (05 notes: `sips` for AVIF, Chromium canvas for WebP) | Implementation | Hero and hub keep today's aperture until their posters exist; chapters without posters fall back to their service scene image |
| **Depth map** | Approved for the preview (§20.1 D-3D-1), bound to the restored file's hash | Owner | No |
| **Token emblem atlas** `ranks-128-tokens.webp` (ten 128 px cells, ≤ 45 KB) | Derived by script from the existing `ranks-176-v1.webp`, same recorded rights scope (`mlbb-rank-artwork-2026-10-26.json`) | Implementation | No; tokens fall back to the 176 px sprite (91 KB) where the budget allows |
| **Precomputed geometry modules** (O, plinths, path) | Build script → typed arrays | Implementation | No |
| **MLBB lobby-entry terrace motif** | Procedural stone lanes (geometry), no new raster | Implementation | No |
| Optional: an original dusk-terrace environment painting for moments | Generated or commissioned, rights-reviewed, recorded in the manifest | Owner | No; moments use the hero art meanwhile |
| Optional later: original rigged characters | Commissioned original designs with clear rights, glTF + Meshopt, a CSP review for decoders | Owner | Not in scope of this specification |

### 16.4 Asset manifest

`app/scenes/assets.ts` plus `docs/brand/playora/scenes/MANIFEST.md` list for every asset: path, kind (raster, depth map, procedural texture, poster), dimensions, bytes per format, source and rights status, the scene that uses it, and its fallback. An asset without a recorded rights status is not loaded.

---

## 17. Relationship to existing work

### 17.1 World depth (`frontend/app/home/world-depth/`, 06 §3–§6)

- **Superseded as the hero technique** by the portal stage. Its raw-WebGL island is not extended.
- **Reused:** its eligibility checks (reduced motion, Save-Data, device memory, `failIfMajorPerformanceCaveat`, once per session, waiting for the hero entrance), its poster-identical start and end frame principle, its subject-focused depth approach and the depth map and generator scripts (still subject to §15.2 item 5).
- **Kept as evidence:** 06 §5 measurements (2,816 B island; 133,612 B gz minimal Three.js quad; 14,212 B gz OGL) and the three-round design review. Those numbers describe that experiment, not this design.
- The implementation unhooks `useWorldDepth` from the hero when the portal stage replaces it, and does **not** delete the files (they are untracked concurrent work).

### 17.2 Three.js preview (`frontend/app/preview3d/`, 06 §7)

| Preview feature | Decision |
|---|---|
| Depth-displaced key-art mesh with camera framing to match `object-fit: cover` | **Reused** as the basis of the world plate |
| Rank coins from sprite cells with per-coin UV offsets; DOM-rect alignment | Coin texturing **reused**; DOM-rect alignment dropped (the Ascent owns its own composition) |
| `?3d=preview` / `VITE_3D_PREVIEW=1` session flag | **Reused** to gate the implementation preview until the owner accepts the rendered design; then replaced by the tier gate |
| Fireflies, additive particles, pointer light, intro dolly, idle drift, touch auto-orbit, coin bobbing, flowing path particles, pulsing glow | **Dropped** (§5.1, §12) |
| Card tilt with sheen (`tilt.ts`) | **Dropped**; card tilt stays banned |
| `Preview3dRoot` badge in `root.tsx`; `Hero3d` in home and game shell; `RankStage3d` in `rank-goal-fields.tsx` | Replaced by `<Stage>` integrations; the implementation removes these hooks from the shared files it edits, and keeps the preview files themselves |

### 17.3 Context document decisions

| Context proposal | Decision here |
|---|---|
| Evaluate Fiber vs imperative | Imperative Three.js, no Fiber or Drei (§14.1) |
| "No perpetual full-page particles, fog or drifting background" | Kept for full page; stage-bound ambient allowed with Pause (§12.3); no particles anywhere |
| "One coordinated composition per route" | One renderer per document, one live stage at a time, several hosts (§4.3) |
| Skip 3D under reduced motion | Static tier by default, with a visitor-controlled "On" override that keeps motion minimal (§4.4) |
| Art in apertures | Game art only through a portal opening (2D or 3D); original objects may stand on the edge-less stage (§4.1, §5.1) |
| A single deferred-3D cap delegated to implementation | Explicit categories and targets (§15) |
| Confirmation for a "paid receipt" | Moment gated on `contract.payment_state === "settled"`; receipt view semantics untouched (§10.2) |

### 17.4 06 §2 rejections, re-decided

| 06 item | 06 decision | Now |
|---|---|---|
| #4 WebGL rank emblems | Rejected (CSS only) | Adopted as Ascent tokens (no spinning) |
| #5 3D product viewers | Rejected | Adopted only for shared-art diamond items (inspectable) and as a still fixed climb on package detail; rejected for accounts |
| #6 Scroll-driven 3D story | Rejected | Adopted for the home story (scene only) |
| #7 Ambient scene / particles | Rejected | Stage-bound ambient on hero and hub; particles still rejected |
| #8 Pointer tilt | Rejected | Card tilt still rejected; bounded camera look adopted |
| #9 Cube/flip page transitions | Rejected | Still rejected |
| #10 Dimensional illustrations on Ledger/sign-in | Rejected | Still rejected, except §10 moments |
| #11 Depth on the hub header | Rejected | Adopted (hub portal stage) |

---

## 18. Implementation sequence

Each step ends with focused checks and, for rendered work, the senior design gate (`docs/redesign/DESIGN_CHANGE_GATE.md`) until explicit scoped PASS. The owner reviews the rendered preview at the end.

| Step | Scope | Done when |
|---|---|---|
| **S0 Reconcile** | Fresh status/diff; read 06, the review, preview3d and world-depth; record current baseline measurements (§15.3 step 1) | Baseline file written; no concurrent work lost |
| **S1 Host + hero slice** | Gate, `<Stage>`, host, scene palette, portal + terrace + world plate, hero poster pipeline, service-view dissolve, camera look, ambient + Pause, site preference, CSP check | Hero works in all tiers; budgets of §15 measured; slice design gate PASS. **Do not continue past S1 if a shared-runtime or startup target is missed; apply §15.4 and report.** |
| **S2 Configurator Ascent** | Ascent scene, view model from existing form state, plinth select, loadout tray, layout changes, CSS fallback | Existing rank/estimate/draft/validation tests pass unchanged; new projection tests; design gate PASS |
| **S3 Home story** | Paths, Climb (with navigation-state handoff), Handoff flatten, chapter posters, layouts per width | Native-scroll verified; no text animation; full-scroll session budget measured |
| **S4 Hub and boosting** | Hub stage, Climb preview on the boosting list, still package stage |  |
| **S5 Shop item stage** | Shared-art diamond items only, with inspect |  |
| **S6 Moments** | Request received, payment confirmed (MLBB + neutral), completed; played-flag; Skip; static finals | Gating tests for every row of §10.2, including polling, remount, refresh, Back, ended orders and refunds |
| **S7 Qualification** | §15 measurements on all routes; widths 320/390/768/1024/1440; 200% zoom; keyboard and screen reader passes; Chromium, Firefox, WebKit; physical phones where available | Measurement file; review records; limits stated honestly |

---

## 19. Specification review record

An independent senior UI/UX and web-graphics reviewer reviewed this document (not an implementation) on 13 November 2026 over five rounds: rounds 1–4 FAIL (31 findings, including one Blocker on payment-moment gating and seven Majors), round 5 **PASS** with all findings resolved. The record is `docs/redesign/reviews/THREEJS_SPEC_2026-11-13.md`. A specification PASS does not replace the rendered design gate for S1–S7.

---

## 20. Owner decisions and remaining dependencies

### 20.1 Owner decisions (13 November 2026)

The owner answered the open decisions on 13 November 2026, then instructed that they be recorded only: **implementation has not started and is not authorized by these decisions.**

| # | Decision | Rule now in force |
|---|---|---|
| D-3D-1 | **Depth map: option (a).** Use the existing in-house MLBB depth map for the local implementation and preview. | Approved for visual use in the local implementation and preview only. The underlying key art's publication-rights check stays open and recorded (DESIGN §15.2 item 5 is resolved for the preview, not for publication). This does not authorize publication. **Bound file:** `frontend/app/home/world-depth/mlbb-depth-768.jpg`, 16,752 bytes, SHA-256 `8f07e0fc930ced1c68a6624560adb093f59727e4598d5e24fc442c3c206f705a`, with its generator scripts in `docs/brand/playora/world-depth/`. These, the two experiments, `06-3d-plan.md` and its review were briefly missing from the working tree and were restored by the owner the same day; the size matches 06 §5's recorded 16,752 B. The approval covers this exact file; a regenerated or edited map is a new asset needing its own review. |
| D-3D-2 | **Featured offers: option (a).** After the story (§6.2). | Fifth position, with every service link in the first screen. Keep it unless the rendered review shows a clear usability problem. |
| D-3D-3 | **Copy: option (a).** Working copy for the preview; the owner reviews it on screen. | Amounts, order states, queue wording and notification promises come from real application data and supported behaviour: never hard-code example figures (such as "USD 22.92"), and never say or imply an assignment, queue position or notification that the data does not establish. The §10.2 texts are templates filled from the order, not fixed strings. |
| D-3D-4 | **Boost completion moment: option (a).** Inspect existing data for a reliable signal. | Enable it for boosts only when existing information reliably establishes eligibility, including refund handling; if the signal is missing or uncertain, boosts get no completion moment. No backend or API change. |
| D-3D-5 | Posters, emblem atlas, baseline (former dependencies 5–7) | Proceed as specified: render posters from the finished scenes' rest frames (§16.3), derive the token emblem atlas from the existing rank artwork (§15.1), and measure the current baseline before evaluating the new experience (§15.3). |
| D-3D-6 | Device testing | Do not assume access to the owner's devices. Use available tools; label emulation separately from physical-device results; record unavailable real-device testing as a limitation. |
| D-3D-7 | Optional generated assets (`docs/brand/playora/threejs-optional-assets-2026-11-13/`) | Use only where they improve this design, after review, as optimized derivatives counted in §15; the rank-ascent image is a reference only. |

### 20.2 Remaining dependencies

| # | Dependency | Effect until resolved |
|---|---|---|
| 1 | Owner instruction to start implementation (the aligned prompt) | Nothing is implemented |
| 2 | Hero-art publication rights (existing final-launch checkpoint) | Unchanged; preview only |
| 3 | Posters rendered (§16.3) | Today's aperture and service images stand in |
| 4 | Physical-device measurements | Performance claims limited to emulation and the desktop reference |
| 5 | Owner copy review on screen (D-3D-3) | Working copy in the preview |
| 6 | A reliable boost refund/eligibility signal in existing data (D-3D-4) | No boost completion moment |
