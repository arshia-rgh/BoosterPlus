# World depth (3D) design gate — 13 November 2026

Scope: the new World depth WebGL effect on the homepage hero aperture ([06-3d-plan.md](../06-3d-plan.md) §3), its gate, depth map, canvas styles and budget check. Base commit `d9a067d9`; changes uncommitted. Reviewer: an independent senior UI/UX designer agent spawned for this change, which reviewed and reported only (no file edits). The same reviewer ran all three rounds.

Evidence: production build at `http://localhost:5201/?world-depth=preview` (from round 2, a `VITE_WORLD_DEPTH_PREVIEW=1` build) and the dev server at `:5196`, against the local mock API, Chromium in the built-in pane, at 1440 × 900 and 375 × 812. Frames were read back with `readPixels` at chosen times using a stepped clock and compared with a cover-drawn copy of the still image.

## Round 1 — FAIL

| ID     | Severity | Finding                                                                                                                                                                  | Fix                                                                                                                                                                                                                                                                                                                                                                              |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W3D-01 | Major    | At peak, hair strands smeared and doubled into the castle and sky, and the bowstring kinked at the mask edge. The archer slid as one flat cutout (10–15 CSS px at 1440). | Focus plane moved onto the subject (0.93), so the archer stays still and only the world behind her moves. Mask closed (dilate 20 / erode 13 px at 768 wide) to fill the gaps between bow, string and body; wider soft edge (sigma 5); near-depth patch over the gap between the upper bow limb and the hair. Amplitude 0.014 → 0.010 UV; dolly is now +2 % growth of far layers. |
| W3D-02 | Medium   | The effect could start while the hero entrance (aperture clip, text rise) was still running.                                                                             | The gate waits for `getAnimations().finished` on `.home-hero-art` and `.home-hero-text`, bounded at 1.5 s; the island still downloads in parallel.                                                                                                                                                                                                                               |
| W3D-03 | Minor    | `?world-depth=preview` worked in production builds, exposing the unreviewed depth map to anyone with the URL.                                                            | The parameter is honoured only in the dev server or a build made with `VITE_WORLD_DEPTH_PREVIEW=1`. Verified: a normal production build with the parameter requests neither the island nor the depth map.                                                                                                                                                                        |

Optional ideas adopted: previews replay on every load; the settle curve was reshaped (peak at t ≈ 0.35, no static tail).

## Round 2 — FAIL

W3D-01, W3D-02 and W3D-03 resolved. One new finding:

| ID     | Severity | Finding                                                                                       | Fix                                                                        |
| ------ | -------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| W3D-04 | Minor    | The lower bowstring bent at peak where it crosses the bow–torso gap (about 8 CSS px at 1440). | Second near-depth patch over the bow–torso gap. Map regenerated (16.7 KB). |

## Round 3 — PASS frame by frame and in the code; BLOCKED for real-speed viewing

- **W3D-04:** the traced string stays within 1 device px of its still position at t = 0.2, 0.35 and 0.5 (it drifted about 16 px in round 2). The crop at 375 is also straight.
- **No regressions:** the face and hair crop is intact.
- **Seams:** start and end frames match the still within filtering noise (mean 0.59/255 at 1440, 0.65 at 375).
- **Peak:** mean difference 14.3 at 1440 and 11.5 at 375.

| Finding | Status   | Basis                                                                                                                           |
| ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| W3D-01  | Resolved | Readback frames, rounds 2–3                                                                                                     |
| W3D-02  | Resolved | Code review; the implementer's real-time log (entrance done at 1,398 ms, canvas in at 1,579 ms). Not seen live by the reviewer. |
| W3D-03  | Resolved | Code review and the preview build; the negative production check was run by the implementer                                     |
| W3D-04  | Resolved | String trace and crops                                                                                                          |

**Verdict:** no remaining actionable findings in this scope from frame-by-frame and code review. **The gate is not recorded as passed for motion at real speed.** The reviewer could not watch a fresh load play because the browser pane was hidden in every round, and under DESIGN_CHANGE_GATE rule 6 missing access is a limit, not a pass. Close this with one viewing of a fresh load in a visible browser (owner or reviewer) before activation.

## Limits

- Chromium only; no WebKit, Firefox or physical device.
- Reduced motion, forced colours, Save-Data and low device memory checked by code reading and unit tests only.
- Frames were compared against a 2D-canvas draw of the still, not the composited `<img>`.
- Owner decision DESIGN §15.2 item 5 (depth-map source and rights) remains open; the effect stays off in normal production builds until then.
