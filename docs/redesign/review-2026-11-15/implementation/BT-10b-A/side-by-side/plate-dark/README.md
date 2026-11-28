# Medallion side-by-side, darker plate (BT-10b, for the owner)

The owner's "Try a darker plate", on B's rebuild 2 of the review build (5305, chunk `medallion-B5qTSQ4l.js`), against the flat ladder on 5301.

- **Same setup as the first captures (`../README.md`):** custom boost page, Goal step, Epic V → Legend V, 1440 × 900, DPR 2, fixture 8100.
- **Run:** 20 November 2026, headless Chromium on the GPU (Apple M4 Pro, ANGLE Metal).
- **Script:** `../capture.mjs`. Results per run: `capture.json`.
- **Endpoints:** both drew on 5305 (Epic 144 px canvas, Legend 160 px). No console or page errors.
- **Files:** `flat.png`, `medallion-room.png` and `medallion-direct.png`, each with a `*-ladder.png` crop.
- **Earlier captures:** the first set, with the steel plate, stays in `../` for comparison.

**What changed:** the coin's flat plates are now dark green metal, calibrated per look to render close to the emblem box's `--surface-2` (`#12241d`): room `#162720`, direct `#11251e`. The rim stays steel, and the face stays unlit.

**What A sees:**
- **Both looks:**
  - The endpoints no longer read as pale discs. Each emblem sits on a dark green disc close to the box behind it, so the ladder keeps its weight.
  - The rim's thin steel edge and a soft falloff across the plate give the 3D read.
- **Room look:** slightly lighter at the centre.
- **Direct look:** a little flatter.
- **Compared with the flat ladder:** the difference is now subtle: a slightly darker disc and an edge, plus the turn when the rank changes.

To switch looks in the browser, see `../README.md`.
