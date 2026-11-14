# PLAYORA homepage storyboard — "Your next rank, made tangible"

13 November 2026 · Revision of the Three.js experience after the owner's revised creative brief (the portal composition is replaced). This storyboard is the design source for the revised scenes; `threejs-experience-spec.md` §R (revision notes) records which earlier rules it supersedes. Reference roles: `reviews/REFERENCES_2026-11-13.md`.

## Idea

The MLBB key art already holds the story: a marksman on a ridge looking down a valley whose path climbs past banners and a crystal tower to a citadel on the horizon. PLAYORA turns that valley into the visitor's climb. The page starts on the ridge, steps down into the valley, shows each service as a different place along the same path, raises the visitor's actual current → target ranks as stone markers along it, and ends at the gate where buying begins. One world, one path, many viewpoints. The PLAYORA O appears as a small jade mark on the rank markers' bases and as the wordmark in the interface, never as a frame around the art.

Rules carried over: green-black ground; jade only for actions, selection and the lit route; champagne only for money and never in a scene; no violet light added by PLAYORA; no text on art; text and controls never move with scroll; native scrolling; Pause for ambient; reduced motion → finished still posters; no motion near prices or payment.

## Shared world (all frames)

- **Valley plate**: the key art as a layered 2.5D plate built from its own approved depth map (`mlbb-depth-768.jpg`, bound hash): a far layer (valley, citadel, sky; depth-displaced, mist on far depths) and a foreground layer (marksman and near foliage, cut out by the depth map's near band and drawn as a separate plane in front). Parallax comes from real camera movement between the layers, not from sliding images.
- **Ground**: a dark basalt path that continues the art's path into 3D space in front of the plate, fogging into the page ground (`--canvas`). No terrace disc, no rings.
- **Rank markers**: tall basalt monoliths, one per catalog rank family, rising in height along the path toward the citadel; the selected current and target carry large emblem tokens (≥ 15% of stage height at rest); the route between them lights jade segment by segment.
- **Light**: cool key from the citadel side (upper left of the art), soft hemisphere, a low jade route light only on selection. Exposure set so basalt keeps edge separation from the ground (rim light on monolith edges).

## Frames

| # | Chapter | Focal point | Camera at rest | Interaction | Transition into the next | Assets |
|---|---|---|---|---|---|---|
| F0 | **Arrival** (hero) | The marksman's face and drawn arrow (upper right third) with the valley path leading the eye to the citadel | Three-quarter view from behind the ridge; the whole character inside the frame on desktop; mobile crop centres the face and arrow (portrait crop of the same plate) | Pointer look ±2.5°/±1.5° (Full); service rows preview their place along the path by shifting the focus point (camera re-aims at that place, 420 ms) | — | key art + depth map (have) |
| T1 | Arrival → Choose | — | Scroll: camera steps forward and down off the ridge; the marksman layer slides past the right edge (fast parallax) while the valley approaches (slow) | Scrubbed by native scroll (Full); 420 ms re-frame (Light) | Foreground exits right, mist rises, path appears under the camera | — |
| F1 | Choose › Boosting | The first two rank markers standing on the path, citadel beyond | Low, on the path looking up-valley | Rows/cards as before (HTML) | Track along the path | — |
| F2 | Choose › Shop | A crystal cluster on a rock at the path's edge, close and large, the crystal tower of the art behind it, defocused by mist | Macro, low and close | Hover lifts the cluster's light | Lateral track | — |
| F3 | Choose › Accounts | A row of standing evidence frames (image and video glyphs) along the path like the art's banners | Side-on tracking shot | — | Rise slightly | — |
| F4 | Choose › News | A single standing slab with ruled grooves beside a banner | Three-quarter, slightly above | — | Pull up the path toward the ridge of markers | — |
| F5 | **Shape the climb** | The visitor's current and target markers, large, with the lit route between them; the next markers and the citadel beyond | Fitted to current + target with 12% margin, from the path looking up-valley; re-fits (420 ms) on every selection; never smaller than the readable token floor | Native selects + plinth click on a marker above the current one = target; hover lightens a marker's edge; tray shows nothing (home demo has no add-ons) | Settle: the camera rises and the valley dims | catalog ranks (have), rank sprite (have) |
| F6 | **Handoff** | The target marker at rest in front of the citadel, one jade line to the page's buying steps; the stage then holds still while Choose → Details → Review → Pay are read | Pulled back and slightly above, symmetrical, calm; no motion while the payment text is in view | None (still) | Stage scrolls away with the story | — |
| F7 | Offers (HTML) | Real featured offers | — | — | — | — |

## Confirmation moments

The same valley, seen from the citadel gate (the MLBB lobby feeling of standing at the start of a match, without match-making cues): the ordered target marker rises at the gate (boost), the crystal cluster or an empty plinth (shop), an evidence frame (account); the route is outlined, never lit as progress. 1.6 s, Skip, once, server-confirmed states only.

## Hub

The game's own plate in the same layered treatment (no ring): the marksman and valley, framed for the hub's wide stage; ServiceCards re-aim the camera at their place along the path.

## Desktop and mobile crops

- Desktop hero stage (6 columns, about 0.9:1): camera framing keeps the marksman from crown to hip and the drawn arrow tip inside the frame; the citadel stays visible above the path.
- Mobile hero (poster, 390 × 46svh ≈ 1:1): a separate poster crop centred on the face, bow and arrow; the valley path enters from the lower left.
- Story stage (≥ 1024, about 0.95:1) and chapter posters (16:9 below 1024): each frame is composed for its own aspect; nothing important within 8% of an edge.

## As implemented (local preview, 13 November 2026)

Rendered and inspected at 1440 × 900 and 1100 × 800 (live story stage), 16:9 chapter posters (< 1024) and 390 × 844 (posters); forward, backward and fast scroll sweeps in 24 and 12 steps. Differences from the frames above, each made because the rendered frame was better:

- **No frame shows the plate's edge.** Every keyframe is contained inside the plate (corner rays tested against the plate plane), the plate is large (scale 5) and far (z −11), and its border is never depth-displaced, so its outline is straight even in transitions.
- **T1:** the marksman does not slide out as an image (that read as a sliding sticker, and revealed her flattened copy). She stays registered with the valley and dissolves while the camera steps down off the ridge.
- **Places stand close to the valley** (18–24% of the way from the place to the ridge) on a floor that continues the painted ground (the art's lower band projected forward), so close framings see only valley behind the object and there is no flat floor slab.
- **F1–F5:** the route recedes up-valley (turned 0.5 rad), low ranks near the path's foot. F2 shop: crystals on a rock with the crystal tower behind. F3 accounts: frames in front of the banner road. F4 news: the slab beside a lit banner on the path (the first placement in the dark left forest read as an empty dark frame).
- **Transitions** step back toward the ridge and in again (quadratic path), and the route appears only once the camera has left the previous place; the earlier straight path passed through the markers.
- **F6 handoff:** the valley at rest with the route below the crystal tower, from the path, never from above (an overhead view showed the plate's top edge).
- **Hub:** the wide stage shows the art's full width so the marksman's face is inside the frame (the first valley-view crop cut her at the right edge).
- **Moments:** a still camera on the valley with the ordered object on a basalt ledge in the lower third; dusk → clear for payment, dusk with the ledge edge drawn for request, lit route for a completed boost.

## Owner art selection (supersedes the valley frames above)

The owner replaced the MLBB key art and the added objects with seven chosen pictures (spec §R, "Owner art selection"). Frames now:

| Frame | Picture | What PLAYORA adds |
|---|---|---|
| F0 Arrival / hero / hub | M6, winged guardian over a cloud sea | Mist planes (parallax); hover dissolves to the service's picture |
| F1 Boosting | B1, heroes charging up the throne stairs | Current rank at the foot of the painted stairs, target at the top, jade trail between |
| F2 Shop | S1, chest of diamonds | Nothing: the picture is the place |
| F3 Accounts | A2, hero/skin collage | Nothing |
| F4 News | N1, Land of Dawn world map | Nothing |
| F5 Climb | C2, stairway into a storm | Every rank on the painted steps, smaller with the painting's perspective; current and target larger; jade trail between; clicking a higher rank sets the target |
| F6 Handoff | H1, snow citadel with a lit gate | Current rank at the bridge's start, the ordered rank waiting at the lit gate; still while the payment text is read |
| Moments | H1 | The ordered object on a ledge in front of the citadel |

Between frames both pictures follow the camera's actual frame; the one being left zooms past, the next settles in.

## Dioramas with the generated pictures (supersedes the two sections above)

The skill decisions (`reviews/THREEJS_SKILL_DECISIONS_2026-11-13.md`) and the owner's generated pictures (`docs/brand/playora/scenes/generated-2026-11-13/`, approved for publication, upscaled ×2) set the frames:

| Frame | Picture | What PLAYORA adds |
|---|---|---|
| F0 Arrival / hero / hub | Winged guardian over a cloud sea | Three depth layers; the pointer slides the camera (parallax); hover or focus crossfades to the service's own diorama; the Shop view glints |
| F1 Boosting | Champions charging up the throne stairs | Current rank at the foot, target at the throne step, per-step jade dashes; one ember burst on arrival |
| F2 Shop | Open chest of glowing gems in a vault | Gems lift from behind the painted chest once on arrival, plus a glint |
| F3 Accounts | Five heroes on a dais | Nothing: the picture is the place |
| F4 News | Relief map of a continent | Nothing |
| F5 Climb | Stairway to a storm-lit gate | Current and target emblems on the painted steps, ticks between, jade dashes; click or drag the target; one lightning glow on a new target (≥ 8 s apart) |
| F6 Handoff | Snow citadel, bridge to a jade gate | Current rank at the bridge's foot, the ordered rank at the gate; snow during the approach and the gate's light, both done before the payment text; then still |
| Moments | Handoff | The ordered object travels the bridge to the lit gate; a completed boost lights the trail |

One continuous camera flight runs between the dioramas; each sits in a hard-edged aperture, and the next is faintly visible ahead. Phones get posters (no live story), with the Climb's emblems drawn as SVG on the painted points.

## Missing or improvable assets (owner)

See `docs/brand/playora/scenes/ASSET_SOURCING_2026-11-13.md`. The design works with the current key art; a higher-resolution source (≥ 2400 px wide) and a layered/cutout version of the same art would sharpen large desktop frames and remove depth-cutout halos.
