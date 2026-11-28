# BT-02 · A part: the scene poster failure path (R-030 FAIL fix)

Implementer A, 16 November 2026. Source only; B's next BT-02 build carries it.

## The FAIL

The BT-02 review round (taste F-5, impeccable R-030 and uxpro F-4, in `<reviewer>/review-BT-01-r2-BT-02.md`), relayed by B, found that `ScenePoster` (`app/scenes/poster.tsx`, A's file) shows the browser's broken-image glyph when its picture fails. With image requests aborted, this appeared on the home hero (`hero-mlbb-768.avif`) and the hub hero (`hub-mlbb-1200.avif`), on every tier including Static.

The reviewers asked for three things:
- the same failure path as `LoadingImage`;
- hiding the stage frame, so no empty bordered box is left (impeccable);
- catching an error that happens before hydration.

## Files changed

| File | Change |
|---|---|
| `frontend/app/scenes/poster.tsx` | **Failure state:** `ScenePoster` sets `data-poster-failed="true"` on its `<img>` and `<picture>` when it fails, either from `onError` or from a mount-time `ref` check through the new exported `posterFailed(image)`: `complete && naturalWidth === 0` with a source. The mount check catches an error that fired before hydration, when React's `onError` was not yet attached.<br>**Deferred posters:** a poster still waiting for its sources (no `src` yet) is not treated as failed.<br>**Reset:** the state is keyed by poster name, so a different poster starts fresh. |
| `frontend/app/scenes/stage.css` | Four rules in `@layer features`, all within the 0,3,0 specificity cap:<ul><li>`img[data-poster-failed="true"]` is `visibility: hidden`. This covers posters outside a stage, such as the story chapter posters below 1024.</li><li>`.stage-poster:has([data-poster-failed="true"])` is hidden, so the poster's aperture goes too.</li><li>The stage drops its `--surface-2` ground (`background: none`).</li><li>The stage's `::after` hairline frame is removed (`content: none`).</li></ul>A live canvas still draws over the stage. Every page that uses `ScenePoster` also loads `stage.css` through `Stage`. |
| `frontend/app/scenes/poster-failure.test.tsx` | **New**, 4 tests: an error marks the poster failed; a pre-hydration failure (finished with no pixels) is caught on mount; a loaded poster and a deferred one without sources are left alone; a different poster starts fresh. |

## Checks run (A's own)

| Check | Result |
|---|---|
| `npx eslint app/scenes/poster.tsx app/scenes/poster-failure.test.tsx` | exit 0 |
| `npx stylelint app/scenes/stage.css` | exit 0. The first run failed on the `::after` rule's specificity (0,3,1); `:where(.stage-poster)` inside `:has()` fixed it. |
| `npx prettier --check` | formatted |
| `npx vitest run app/scenes app/ui/first-view.test.tsx` | 12 files, 127 tests passed |
| `npm run typecheck` | exit 0 |

## Evidence

All runs used B's dev server (5404, fixture 8175), headless Chromium with the GPU arguments, and every image request aborted (`route.abort()` for resource type `image`). The criterion is that no visible `<img>` has `naturalWidth === 0` and a source. Scripts and output: `BT-02-A/poster-fail.mjs` / `poster-fail.json`.

| Viewport | `/` | `/games/mobile-legends` | `/games/mobile-legends/boosting` | `/games/mobile-legends/accounts` |
|---|---|---|---|---|
| 1440 (Full) | none broken; hero and story stage frames removed | none; hub frame removed | none | none |
| 1440, reduced motion (Static) | none; hero and story frames removed | none; hub frame removed | none | none |
| 390 (Light) | **`climb-640.avif` (`.story-climb-picture`)**: a plain `<img>` in `app/home/story.tsx` (B's file), not `ScenePoster`. The story is removed in BT-05. Reported to B. | none | none | none |

On the first run of the probe, the boosting list also showed the rank sprite `ranks-176-v1.webp` broken in `.rank-goal-emblem`, which is B's `RankEmblem`. It was clean on the second run after B's HMR fix.

**Regression check** (`BT-02-A/poster-ok.mjs` / `poster-ok.txt`), with images allowed at 1440 under reduced motion:
- the hero poster loads (`naturalWidth` 662), visible, with the stage ground `rgb(18, 36, 29)` kept;
- the first story keyframe poster loads (680), visible;
- the hub poster loads (835), visible.

## Script diffs

None.
