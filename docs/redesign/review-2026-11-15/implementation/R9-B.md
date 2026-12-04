# Round 9 · Implementer B · build 12 (G1–G8 and BT-10b step 2)

20 November 2026, **build 12** (`frontend/build`).

**Build 12 carries:**
- `round-9-fixes.md` G1–G8;
- the owner's OA-2 "Ship 3D coins": BT-10b step 2, through A's H-BT10b-3. The procedural darker-plate coins are in the normal build, on the Full tier only, on the home hero, the configurator and the package page.

The detail, the measurements and the notes taken or left are in `R9-B-notes.md`.

**Servers:**
- previews: 5401 storefront, 5402 admin (`/admin/`) and 5403 booster, on fixture 8175;
- 5407: the storefront on my moments fixture copy 8176.

`frontend/build-review-medallions/` is kept, as the parent asked.

## 1. What changed

- **G1–G8:** `R9-B-notes.md` §1.
- **H-BT10b-3, applied as written:**
  - **`vite.config.ts`:** the shader prune runs in every storefront build. It is loaded with a typed top-level `import()`, so the admin and booster builds never read it.
  - **`root.tsx`:** provides A's `loadMedallion`; the staff roots have no provider.
  - **`RankLadder`:** takes `medallions` (default false). Its read-only From and To rows have endpoint boxes (`span.rank-ladder-row-emblem`, with the emblem as its direct child, `position: relative`, round, and sized by the emblem, so the layout doesn't change). It is on for `hero-ladder`, `rank-goal-fields` and `PackageLadder` → `ClimbLadder`, and off for the order record, the hub and staff.
  - **New test:** `rank-ladder.test.tsx` checks the box contract, and that the loader is reached only when the ladder opts in.
- **Tooling:** `eslint.config.js` ignores `build-review-medallions/**`, beside `build/**`. ESLint had linted that folder's minified files; Prettier's `build` pattern already skipped it.
- **Optional notes taken and left:** `R9-B-notes.md` §2.

## 2. Gate and §4 on build 12

Evidence is in `R9-B/checks/build12/` (`pre-exits.txt`, `exits.txt`).

**Before §4:**
- build, typecheck, lint (ESLint and Stylelint) and Prettier: exit 0;
- `npm test` with coverage: **402 files / 2,987 tests**, with the route-coverage gate.

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0. The prune ran on the storefront ("kept 67 shader chunks, emptied 74"). Admin and booster: "no scene code". |
| 6 | Server tests / SEO | Exit 0 / exit 0 |
| 7–8 | Budgets: home, experience | Exit 0 |
| 9 | Scenes `--boundary` (normal mode, retargeted by A) | Exit 0. "Three.js (gzip, R-018): 127298/130000"; "Shared runtime: three + medallion (gzip): 128145/150000"; "D10: the medallions ship no file of their own"; admin and booster have no scene code. |
| 10 | Lifecycle with `--admin` and `--booster` (A's retarget) | **PASS.**<ul><li>`/`: a medallion route, with 2 endpoint canvases, both drawn.</li><li>The package page, the configurator and `/`: flat memory across 3 rounds (4 geometries, 3 textures, 5 programs, holding epic and legend).</li><li>After keep-alive: 0 canvases, 11 created and 11 lost, host disposed.</li><li>Only medallion chunks across 3 rounds.</li><li>Admin: no canvas or scene code on 4 pages. Booster: none on 2.</li></ul> |
| 11–14 | Liveness, measure, money, hub CLS, route CLS | See §4. They ran after A's GPU checks, so the GPU wasn't shared. |

**Order of runs:** the first §4 run was stopped after the budgets, before liveness, so that A could have the GPU, and lifecycle then ran alone. The interrupted step had copied the temporary liveness script, and that copy was removed.

## 3. A's checks on build 12

Details are in `BT-10b-A.md`, "Build 12 results".

- **Shader check:** PASS.
- **Acceptance:** PASS.
  - The home page on the Full tier has 2 canvases, and the medallion chunk loads after the load event and the LCP.
  - Context loss is handled.
  - Overlay difference: 0.072%, max ΔE 1.49.
  - The package rows draw.
  - Tier matrix: no canvas and no medallion chunk at 768, at 390 (touch), under the device's or the setting's reduced motion, with Save-Data, or on the Light and Static tiers.
- **Money:** PASS at 3 viewports.
- **Open item, for the parent:** the coin doesn't turn on a value change. The goal moves to another stop, so the coin re-attaches there with no motion.

## 4. Liveness, measure, money and CLS

These ran after A's "done", so nothing else was using the GPU.

| # | Check | Result |
|---|---|---|
| 11 | Money (A's script) | **PASS:** "No motion near money: PASS". On 8175 no moment qualifies (the 24-hour window), and A checked money at 3 viewports. |
| 12 | Measurement | Exit 0, with liveness passing before and after; 40 rows. Details below the table. |
| 13 | Hub CLS | 0 at 1440 × 900, at 1× and 2× (two runs each) |
| 14 | CLS on the reviewers' routes | **0 at 1440, 1280, 1024, 768 and 390, two loads each**, on all 12 routes, the package page included |

**Measurement (row 12):**
- **Canvases:** only on `/` (2) and the configurator (1), on desktop, Retina and tablet-1024. Phones have none.
- **CLS:** 0 on cold loads. Warm loads show 0.001 (desktop, Retina, tablet) and 0.004 (phone), as in builds 10.3 and 11.
- **Against build 11** (its alone rerun):
  - initial transfer up about 2 KB on every route (the root's loader and the slot);
  - on `/`, deferred transfer goes from 12,939 to 130,639 B on desktop, Retina and tablet-1024: `gate` 1,671, `medallion` 115,310 and its CSS 419, all after load and LCP;
  - phones: nothing extra;
  - LCP within run-to-run noise (desktop `/` 116 → 56 ms, tablet-1024 boosting 56 → 132 ms; there is no pattern).
- **`sceneTransfer`:** still 0, because that counter covers the retired scene files. The medallion chunk is accounted above and by the budget check.

**Leftovers:** none; the temporary liveness copy was removed.
