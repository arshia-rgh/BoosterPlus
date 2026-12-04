# 3D hero and story: skill decisions — 13 November 2026

Before work continued, the owner asked the ui-ux-pro-max, design-taste-frontend and Three.js skills to confirm the 3D and storyline direction and decide it. Three independent reviewers each loaded one skill and rendered the live preview. All three decided **ACCEPT WITH CHANGES**. Their evidence (screenshots and scripts) is in the session scratchpad under `decide/`.

Where the three disagreed, the majority decides, and the minority's constraint is kept wherever it is compatible.

## Agreed by all three

- **Kept.** The owner's seven pictures. The single shared renderer. The sticky stage beside static HTML text, with native scroll mapped to the camera. Holds while text is read, and the camera holding before the payment text. Pause, reduced-motion posters, and the cache and lifecycle discipline.
- **It is not yet 3D.** One plate re-fits each picture and dissolves, which reads as a slideshow. The muddy double exposures, the lingering tokens and the overlaps all come from routes being laid out through the shared plate rectangle.
- **Climb.**
  - Full emblems for the current and target ranks only; ranks in between become small ticks on the stair centreline.
  - The trail stays on the painted steps, as per-step jade dashes (DESIGN §15.1), never a straight or gradient bar.
  - Nothing overlaps; there will be an automated check at 1024 and 1440 px.
  - The selects stay the source of truth and the keyboard path. A polite live line announces changes.
- **Boosting.** Smaller emblems (about 56–64 px at 1440 px): current at the foot of the painted stairs, target at the throne step. A dashed trail follows the treads.
- **Handoff.** Current emblem fully in frame at the bridge start, target at the lit gate. The scene is fully still once the payment text can be seen.
- **Sync.** The picture changes with the reading position: it commits when the next chapter heading crosses about 40–60% of the viewport, with hysteresis for backward scrolling only. Emblems fade out in the first 30% of a transition and back in during the last 30%.
- **Phones (under 1024 px).** No live WebGL on the home story; a poster of each chapter. The Climb poster gets its two emblems and trail as HTML, placed on the same path points and updated by the selects. This also removes three.js from the phone home, which fixes the +461 KB budget miss.
- **Boosting list.** Static posters or 2D emblem pairs per package. No live WebGL per card.
- **Configurator (desktop).** The C2 stairway diorama with the same emblem rules, selectable and draggable, synced with the rank cards. Motion only on a change. No ambient loop, no lightning. Price stays outside the stage.
- **Order moments.** The ledge and box objects go. The moment uses the H1 picture, and the ordered object arrives at the lit gate. Short, skippable, then held; server-confirmed state only; nothing moves near amounts.
- **No added object without a painted counterpart.** The paintings are never tinted green.

## Decided by two of three

- **Depth.** One continuous camera flight through layered dioramas placed in world space (Three.js, design-taste), not one plate that dissolves. Each picture becomes 3–4 cut-out layers made offline from its depth map: alpha feathered and the background behind each cut-out inpainted. Layers sit at their own depths, so the rest frame reproduces the painting exactly. Vertex displacement across silhouettes is dropped; the reviewers measured comb tears at visible strengths.
- **Framing.** Each diorama is seen through a hard-edged Direction C aperture (28 px radius, fine jade rim), never a feathered box (design-taste). The next aperture is faintly visible ahead along the path.
- **Story layout.**
  - Each chapter is one screen, with a display-size heading (about 48–56 px) beside its picture (design-taste). *Superseded 14 November 2026: the owner chose 60svh chapters (DESIGN §12, spec §6.3) after the 07 design review; the display-size heading stays.*
  - A chapter progress indicator and a "Skip the story" link (ui-ux).
  - The story closes on the featured offers, falling back to the four service links (ui-ux).
- **Hero.**
  - M6 in a hero aperture that fills the hero's height.
  - Pointer moves the camera sideways (about ±12 px of subject parallax) rather than rotating it.
  - Service rows get a visible hover and focus state.
  - The heading stays within 4 lines at 1440 px.
  - Hover dissolves keep a 120 ms intent delay and also respond to keyboard focus.
- **Tokens.** Lit pewter emblems with a soft contact shadow, depth-tested against a front occluder layer, so they belong to their picture rather than float on it.

## The effects

| Effect | ui-ux | design-taste | Three.js | Decision |
|---|---|---|---|---|
| Shop diamonds lifting from the chest | approve, 3–5, once | reject (added object) → glint | approve, 8–12 instanced | **Approve, constrained.** 5–8 gems rise from behind the painted chest lip (occluder layer), once per hover or arrival, in the painting's blue, plus the glint sweep across the painted gems |
| Climb: drag the target up the stairway | approve as an addition | approve | approve with limits | **Approve.** Fine pointers only, snaps to rank slots, the selects mirror it, tap only on touch |
| Climb: storm lightning | feedback only | arrival accent only | masked, rate-limited | **Approve as feedback.** One masked glow when a target is set, at most once every 8 s, never full-frame, off under Pause and reduced motion |
| Handoff: falling snow | reject as a loop | approve, ≤400, stopped by Pause | approve, ≤1,500 | **Approve during the approach only.** Snow in three depth bands while the camera travels into the Handoff; it stops and clears before the payment text can be seen; never during the hold |
| Handoff: gate light | approve, once | approve, once | approve, settle-driven | **Approve.** Driven by the camera settle, finished before the payment text |
| Boosting: embers | approve, ≤3 s burst | reject (busy plate) | approve, ≤200 | **Approve as a finite burst.** At most 3 s on arrival, rising between the hero layers, warm colours from the painting (never champagne), no loop |

## Budgets until measured on devices

- Desktop: ≤ 60 draw calls, GPU ≤ 4 ms.
- Phones: no live WebGL on the home story.
- Only the current chapter's textures ±1 stay resident, uploaded ahead with `initTexture` while the browser is idle.

## Impact on the image briefs

The layered dioramas work best with layered source art. `docs/brand/playora/scenes/IMAGE_BRIEFS_2026-11-13.md` now asks the image agent for each subject as a transparent PNG plus the background with that subject removed, as a strong preference rather than an option. Until the generated images arrive, layers are cut from the current pictures' depth maps.
