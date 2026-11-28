# BT-09 · Implementer B · Staff apps, with the round-8 fixes

20 November 2026, **build 11** (`frontend/build`; A's fingerprint `39a4199c…`).

**Build 11 carries:**
- BT-09, the staff apps: R-019 and R-082 to R-096;
- the eight round-8 fixes, F1–F8, plus threejs's F7 addition;
- A's handoffs:
  - H-BT10a-1 (footer and root slots, the motion setting);
  - H-BT08-3 (the done check held while the moment is undecided);
  - H-BT08-4, A's A2 (replaying a partly watched moment);
  - H-BT10b-1 (medallion review build wiring, behind the flag only; the normal build is unchanged).

The item-by-item detail, measurements and deviations are in `BT-09-B-notes.md`; this file is the build report.

**Servers:**
- previews: 5401 storefront, 5402 admin (`/admin/`) and 5403 booster, on fixture 8175;
- 5407: the same storefront build on my `MOCK_MOMENTS=1` fixture copy (8176).

## 1. What changed

- **BT-09:** `BT-09-B-notes.md` §1.
- **Round-8 fixes:** `BT-09-B-notes.md` §2, with the F1 and F7 measurements, since both were on their third round.
  - **F1:** every account action starts at the card's edge, with 0 px padding, weight 500, 44 px height and a 24 px gap. The group wraps (`f1-measure.txt`).
  - **F7:** the first HTML has no stale count, and a stale count shows nothing on the client. Every service label is `nowrap`, and "Open →" is hidden under 480 px.
  - **F5:** no client change. The fixture's `assigned` event has version 3 while its order is at version 2, which the backend can't produce. The client's revision guard is right. Evidence is in the notes.
- **A's handoffs:** `BT-09-B-notes.md` §3 and §3a.
  - **H-BT10b-1:** the prune is loaded with a typed top-level `await import()`, only for the flagged storefront build, because A removed the `.d.mts`. Checked with `loadConfigFromFile` in three cases: no flag, flag + storefront, flag + admin.

**Optional notes I took:**
1. Orders list: the kind is dropped from the meta line when the title is the kind.
2. "Latest update" chips: now 13 px pills.
3. Next session: no "All orders" link.
4. Account h1 (uxpro N-8): reproduced at 1024 and 1100, and fixed. The "·" is now joined to the word before it with a no-break space, and measured never to start a line.

**Optional notes I left, with reasons in the notes:**
1. The selected record tab weight: a shared tab change, better done by itself.
2. The package mini track: kept under D2.
3. The sell form's two error styles: as R-081 agreed.

**ESLint ignore pattern:** gone. The first source gate briefly linted with `--ignore-pattern scripts/three-shader-prune.d.mts` while A's file crashed ESLint. A then removed the file, and every later run, including build 11's, used plain `npm run lint` with no pattern.

## 2. Gate and §4 on build 11

Evidence is in `BT-09-B/checks/build11/` (`pre-exits.txt`, `exits.txt`).

**Before §4:**
- build, typecheck, lint (ESLint and Stylelint) and Prettier: all exit 0;
- `npm test` with coverage: **397 files / 2,965 tests**, with the route-coverage gate.

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0. "admin bundle: no scene code", "booster bundle: no scene code". The normal build has no Three.js or medallion chunk (no `medallion`/`three` asset, and no `WebGLRenderer` or `MeshStandardMaterial` in any client chunk). |
| 6 | Server tests / SEO | Exit 0 / exit 0 |
| 7 | Budget: home | Exit 0 |
| 8–9 | Budgets: experience, scenes `--boundary` | Exit 0 |
| 10 | Lifecycle (A's script) | **PASS.** No scene chunk across 3 rounds; 0 canvases. |
| 11 | Money (A's script) | **PASS.** "No motion near money: PASS". On 8175, `…0007` has no completed moment (24-hour window), so A checked the moment fills on 5407. |
| 12 | Measurement | **First run:** exit 0, with liveness passing before and after, but it overlapped A's GPU run (12:52–13:31), so I reran it alone (`12-measure-r2.*`; result below).<br>**Scene transfer:** 0 on every route and profile, with 0 canvases.<br>**CLS:** 0 on cold loads. Warm loads show 0.001 (desktop, retina, tablet) and 0.004 (phone), identical in build 10.3's run, so not new. |
| 13 | Hub CLS | 0 at 1440 × 900, at 1× and 2× (two runs each) |
| 14 | CLS on the reviewers' routes | **0 at 1440, 1280, 1024, 768 and 390, two loads each**, on all 12 routes |

**Measure rerun:** see §4.

## 3. A's runs on build 11

Fixture 8176, on 5407. ANGLE Metal M4 Pro, with the same fingerprint at the start and the end. Details are in `BT-08-A.md`, "Build 11 results".

- **Liveness:** 4/4 before and after.
- **Budget (normal mode):** no Three.js chunk; admin and booster have no scene code. The posters still ship, as ruled.
- **Lifecycle: PASS.** 15 cold routes and 3 rounds with the order hops; 0 canvases and 0 WebGL contexts.
- **Money: PASS** with A's new clip capture: 30 capture sets, 0 changed frames.
- **Count-up negatives:** all fail as intended. The order count-up is now caught 42 times. A new "nudge" negative (opacity changed by script) fails as intended.
- **A1 (uxpro N-1):** the done check is never shown and then hidden. A checked 1024 × 768, 1280 × 800, 1440 × 360, 1440 × 900 and reduced motion. The order is `pending` → `completed, play`, at opacity 0 until the fill's end.
- **A2 (threejs F-2):** a moment seen in part and then scrolled away is not marked played. On return the fill restarts from 0, and the flag is written only after a full fill.
- **BT-10a:**
  - no hero video and no video requests;
  - no "Animated scenes" text;
  - "Reduce motion" sets `data-motion=reduce` and persists across a reload;
  - "Follow device" clears it;
  - a device that asks for reduced motion stays reduced.

## 4. Measure rerun (alone)

**When:** 13:41–14:20, after A's run had finished. The parent's 13:42 restart was of 8100/8101 only, not 8175.

**Result:**
- liveness passed before and after (`liveness-pre-r2`, `liveness-post-r2`);
- `measure-scenes` exited 0, 40 rows (`12-measure-r2.json`);
- the same as the overlapping first run: scene transfer 0 and 0 canvases on every route and profile;
- CLS 0 on cold loads, and 0.001 (desktop, retina, tablet) or 0.004 (phone) on warm loads, as in build 10.3.

## 5. Fixture note (F5)

The parent confirmed the fixture cause and fixed it in `env/mock-api/private.mjs`: an order's version is now at least its event count. The review fixtures 8100 and 8101 were restarted at 13:42. My copies 8175 and 8176 still run the old code, so on them `…0004` still shows the older update; on 8100 and 8101 it shows the newest. No client change.
