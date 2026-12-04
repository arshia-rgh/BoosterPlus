# BT-10a · A part: scene retirement, motion setting, scene-budget retarget

Implementer A, 20 November 2026. Source only. No build or browser run; the budget check was dry-run on the existing 10.3 output, which is a file read only. Handoff to B: H-BT10a-1.

## What changed

| File (A) | Change |
|---|---|
| `app/scenes/stage.tsx` | The story, portal (hero and hub), item and moment entries are removed from `loaders`, which is now `Partial<Record<StageKind, …>>` with only the ascent kinds. A stage whose kind has no loader returns before the host import, so it keeps its poster and never loads Three.js. |
| `app/ui/reduced-motion.ts` (new) | `useMotionSetting()`, `setMotionSetting()`, `motionSetting()`, `onMotionSetting()` and `motionReduced()`. The options are `"device"` (default) and `"reduce"` (P-7). It can only reduce motion. It is stored in `localStorage` as `playora.motion`: not a boundary marker, and its module name can't produce a `motion-*` chunk. A refused write still applies for the page view, an unreadable store counts as `"device"`, and another tab's change applies live. |
| `app/ui/foundation.tsx` | `MotionRoot` sets `html[data-motion="reduce"]` when the device asks for reduced motion **or** the setting is "reduce". Both apply live. |
| `app/ui/motion.ts` | `useMotionPreference()` returns `"system-reduced"`, then `"setting-reduced"`, then `"system-full"`, and re-exports the setting (I-4 names this module). The only live user is the `home/motion.ts` re-export; tests mock it. |
| `scripts/check-scene-budget.mjs` | Retargeted under OA-1 (c); see below. |
| `app/ui/reduced-motion.test.tsx` (new) | 9 cases: the default; "Reduce motion" applies at once and is saved; it never overrides a device reduce; it follows the device live; a saved setting applies from the first effect; another tab's change applies; a refused write still applies; an unreadable store counts as "device"; and `useMotionPreference` order. |
| `app/scenes/stage-startup.test.tsx`, `stage.test.tsx` | The stage mechanics cases (registration, Strict Mode, updates, cancellation, Static tier) use the live `ascent` kind instead of the retired `item` and `hero`. New case: every retired kind (hero, hub, story, item, moment) keeps its poster, never imports the host and registers nothing. |

**Retired, kept on disk.** Unimported once B's root change (H-BT10a-1 item 1) lands: `scenes/poster.tsx`, `scenes/preference.tsx`, `scenes/item-stage.tsx`, `scenes/moment-region.tsx`, `catalog/ascent-stage.tsx` and `catalog/ascent-slot.tsx`. Their tests stay and still pass, because the files compile in place.

**Still live under `scenes/`, and 2D.** `ascent-model.ts` (`climbHandoff`, imported by `catalog/public.tsx`), `moment-state.ts` (the order-moment gates and flag key) and `types.ts` (`RankFamily`, type-only). None imports Three.js. The owner's deletion list must keep them until they move (optional; see the handoff).

## Scene budget retarget (`BT-10a-A/budget-bt10a.diff`)

- **Normal builds (no `VITE_REVIEW_MEDALLIONS`).** No storefront chunk may carry Three.js. That means no `three.module` or `three.core` chunk, and no chunk containing `WebGLRenderer` or `__THREE__`, strings that survive minification. Any retired scene chunk still emitted is logged.
- **With `VITE_REVIEW_MEDALLIONS=1` (BT-10b's review build):**
  - at least one `medallion-*` chunk;
  - Three.js only inside the medallion chunks' import graph, and never in the initial (entry and root) graph;
  - the existing shared-runtime limit (150 KB gz), now Three.js plus the medallion chunks;
  - R-018's Three.js cap (130 KB gz).

  The D10 asset caps (60 KB per medallion, 600 KB in total, first view 130 KB) apply to glTF files that don't exist yet, so they are added in BT-10b. So is "the prototype adds no other route chunk", which needs a normal-build chunk list to compare against.
- **Earlier limits, all unchanged, now applied only to what a build still emits or ships:**
  - each `scene-*` chunk: 20 KB gz;
  - the world family: 25 KB gz;
  - the gate: 2 KiB gz;
  - the poster and preview-picture sizes, checked only while the storefront build ships `artwork/scenes/preview` or `posters`.

  The public plates and token atlas are checked as before, so a missing file still fails. The `--boundary` check of the admin and booster builds is unchanged, as is the staff-build "no scene pictures" assertion.
- **Removed expectations (the plan's "stops expecting"):** exactly one `three` chunk and one `host`; exactly five scene chunks; and "storefront build is missing artwork/scenes/preview|posters".
- **Numeric audit, limit expressions only:** before and after are identical, except the added `130 * 1000` (R-018, flag mode only) and the `{8}` hash anchor in the logged-leftover pattern, which the lifecycle check already uses.

**Dry-run on the existing 10.3 output.** These runs read files only; nothing was built.
- **Normal mode** fails as expected: `storefront carries Three.js without the medallion review flag: three.core-N4jIbRba.js, three.module-BW09O6bz.js`. The root's `loadAscentStage` still emits them, though no route requests them; B's H-BT10a-1 item 1 removes it. Every retained limit passes, and `--boundary` passes. Log: `BT-10a-A/budget-on-10.3-normal.log`.
- **Flag mode** reports no medallion chunk, as expected before BT-10b. It also measures Three.js as built today at **135,951 B gz, above R-018's 130 KB cap**. So if the medallions are approved, BT-10b must ship a smaller Three.js build (tree-shaken imports) to meet R-018. Log: `BT-10a-A/budget-on-10.3-flag.log`.

## Checks run (A's own)

| Check | Result |
|---|---|
| `npm run typecheck` (three apps) | pass |
| ESLint on the changed files, both tests and the script | exit 0 (after removing two unused helpers by keeping the earlier limits conditional) |
| Prettier | clean |
| `npx vitest run app/scenes` plus the motion, first-view, home motion and order-moment tests | 18 files, 171 tests pass |

There were two failures on the way:
- My first motion test run failed one case on module state carried between tests. The fix: hold a page-view value only when storage refuses the write.
- The stage tests then failed 3 cases that registered the now-retired `hero` and `item` kinds. They were moved to `ascent`, and a retired-kind case was added.

## Still to do

- **B:** H-BT10a-1, the root and footer slot removal, the motion setting control, and optionally the poster copy. Then B's build and §4.
- **On B's build, A runs:**
  - liveness;
  - lifecycle (still "no 3D anywhere");
  - money;
  - budget normal mode, which must now pass with no Three.js chunk;
  - a check that `/account/preferences` "Reduce motion" sets `html[data-motion="reduce"]` and that a device reduce can't be overridden;
  - no `<video>` in the hero, and no video request on `/`;
  - liveness again.

**Addendum (20 November): `--build=<dir>`.** The medallion review build gets its own output folder (parent's ruling), so `check-scene-budget.mjs` now takes `--build=<dir>`; it defaults to `frontend/build` as before. The flagged run is `VITE_REVIEW_MEDALLIONS=1 node scripts/check-scene-budget.mjs --build=<that folder> --boundary`. Structural only: the limit expressions are unchanged apart from BT-10a's `130 * 1000`. `BT-10a-A/budget-bt10a.diff` is regenerated. Tested: `--build=build` gives the same result as the default, and a missing folder fails.
