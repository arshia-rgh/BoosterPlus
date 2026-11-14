# Optional artwork for the PLAYORA Three.js experience

Generated 13 November 2026 with the built-in image generation tool at the owner's request, as optional material for Claude's ongoing design and later implementation. These files do not replace the current homepage artwork and are not imported into the application.

## Assets

| File | Size | Intended use |
| --- | --- | --- |
| `01-dusk-terrace.png` | 1672 × 941; 2,636,730 bytes | Original basalt terrace overlooking a forest valley at dusk. Candidate for the optional confirmation-moment painting described in `docs/redesign/threejs-experience-spec.md` §16.3. |
| `02-forest-world.png` | 1672 × 941; 2,976,241 bytes | Original forest gorge, stone bridge and distant citadel. Optional neutral alternate world plate; it does not depict an official MLBB location. |
| `03-rank-ascent-reference.png` | 1672 × 941; 1,831,994 bytes | Material/composition reference: basalt plinths, segmented jade path and blank pewter tokens. Reference only, not an implemented rank scene or a final fallback poster. |

The PNG files are source masters, not optimized production downloads. `manifest.json` records dimensions, bytes, SHA-256 and provenance. `prompts.json` preserves the exact generation prompts. No supplied image was edited. No video, depth map, normal map, mesh, rig or animation was generated.

## Instructions for the designer and implementing agent

Use any, some or none of these assets. The completed Three.js design specification governs their use. Do not change the design simply to fit these images, or replace the current game artwork merely because a new image exists.

The first two images may be sampled as flat world plates behind the procedural portal opening after visual and usage review. They contain painted perspective and lighting; they are not panoramic environments, skyboxes, PBR materials or walkable geometry. Keep camera movement appropriately bounded. A new depth-map derivative would need its own quality review and must not inherit the existing MLBB map.

The rank image is a visual reference only. Build the actual plinths, path and tokens as Three.js geometry. Use the existing catalog-backed rank sprite and exact selection state for token faces and path distance. The blank generated tokens carry no rank identity; the number of steps shown in this illustration is not application data.

Final runtime fallback posters must be rendered from the implemented scenes' actual rest-frame cameras and materials, as required by specification §16.3. These generated paintings/concepts cannot establish a pixel-matching transition into the final geometry.

Only selected and reviewed derivatives should enter `frontend/public/` or the scene asset registry. Create responsive AVIF/WebP/JPEG outputs as appropriate, measure actual dimensions and sizes, keep the originals here, and count loaded assets in the specification's tiered budgets. Do not preload the whole pack. Do not upscale these 1672-pixel masters merely to claim higher detail.

The generation prompts requested original fantasy content and excluded named game characters, logos, UI and text. This records provenance, not a guarantee of legal clearance, exclusivity or official endorsement. Final usage review remains with the designer/owner. No actual game assets or customer information were supplied to generation.

The images were visually inspected: all three have the intended subjects, no text or brand marks, and no recognizable game character. The neutral, slightly warm natural horizon in the dusk painting is environmental light, not a proposed gold/champagne UI or material treatment. Composition and final crop still require review in the actual scene.

## Handoff

The ready-to-send continuation prompt is `docs/threejs-final-handoff-with-assets-2026-11-13.md`. It points Claude to the latest design specification and its aligned implementation prompt, rather than reviving the older narrow WebGL rules or an obsolete framework recommendation.
