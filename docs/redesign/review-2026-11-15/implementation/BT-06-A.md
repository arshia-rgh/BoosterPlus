# BT-06 · A part: the lifecycle check in "no 3D anywhere" mode

Implementer A, 19 November 2026. Source only. No build was made; that is B's job.

## What changed

Implementation-plan §4 note 3 calls for "no 3D anywhere" from BT-06 on. In BT-06, B removed the stages from the game hub and the boosting list. So `check-scene-lifecycle.mjs` now has an empty `STAGE_ROUTES`.

This is a structural retarget under OA-1 (b). Every number stays the same:
- the 5000 ms cold wait;
- the 15 000 ms navigation and heading timeouts;
- the 800 ms dwell;
- three rounds;
- the 12 000 ms keep-alive wait;
- the 1440 × 900 navigation viewport;
- the default viewport for cold loads.

| File | Change |
|---|---|
| `frontend/scripts/check-scene-lifecycle.mjs` | `STAGE_ROUTES` goes from the hub and the boosting list (BT-05) to `[]`. Added one rule for that mode: no hop may create a WebGL context (`created` must be 0, not just equal to `lost`). The existing empty-list rules already cover the rest: scene code watched during navigation, and no canvas on any hop. |

**What the check covers in BT-06:** `/`, `/games`, `/games/mobile-legends`, `/games/mobile-legends/boosting` and `/terms`. Each must request no scene chunk, cold and during three rounds of real link clicks, show no canvas and create no WebGL context.

**What it does not cover yet:** the package page and the order record keep their stages until BT-07 and BT-08 (agreed with B). They are not hop routes, so they don't affect this run. I'll decide in BT-07/BT-08 whether to add them to `hops`; that only adds routes.

**What it does not flag:** the root footer's "Animated scenes" control loads `scenes/preference.tsx`, `preference.css` and `scenes/gate.ts` (BT-10a). None of them imports three or contains `WebGLRenderer`, and none is named like a scene chunk, so the check doesn't count them.

## Checks run (A's own)

| Check | Result |
|---|---|
| `npx prettier --check scripts/check-scene-lifecycle.mjs` | formatted |
| `npx eslint scripts/check-scene-lifecycle.mjs` | exit 0 |
| Liveness before the run (`/`, four viewports) | all four PASS. Renderer: ANGLE Metal, Apple M4 Pro. requestAnimationFrame fired 121–122 times in 2 s, the timeline advanced 1000 ms, the IntersectionObserver fired. No canvas was expected and none was mounted. |
| `node scripts/check-scene-lifecycle.mjs http://127.0.0.1:5404` | **PASS**, exit 0 |
| Liveness after the run | all four PASS |

No app files changed, so no Vitest or typecheck run was needed.

## Evidence

The run used B's dev server at `http://127.0.0.1:5404` with fixture 8175, BT-06 in source and no build. Headless Chromium ran with the GPU arguments, from 21:55:17 to 21:57:07 +0330. Files are in `BT-06-A/`: `lifecycle.log`, `liveness-pre.json`, `liveness-post.json`, `started`, `ended` and `lifecycle-bt06.diff`.

```
/games: no scene chunk requested
/games/mobile-legends: no scene chunk requested
/games/mobile-legends/boosting: no scene chunk requested
/terms: no scene chunk requested
/: no scene chunk requested
after keep-alive: {"canvases":0,"created":0,"lost":0,"host":null,"path":"/terms"}
no 3D anywhere: no scene chunk across 3 rounds
Scene lifecycle: PASS
```

On the dev server, scene modules are served under their source names, not hashed chunk names. Name matching therefore can't catch them there. The content check is what covers the dev server: any same-origin script containing `WebGLRenderer`, including the prebundled three dependency, fails. The run is still owed against B's next build, where name matching applies too.

## Script diff

`BT-06-A/lifecycle-bt06.diff` (BT-05 mode → BT-06 mode):

```diff
-const STAGE_ROUTES = [
-  "/games/mobile-legends",
-  "/games/mobile-legends/boosting",
-];
+const STAGE_ROUTES = [];
@@
     if (state.canvases !== 0)
       failures.push(`canvas left on ${state.path} after keep-alive`);
+    // With no stage route, no hop may create a WebGL context at all.
+    if (!STAGE_ROUTES.length && state.created !== 0)
+      failures.push(
+        `WebGL contexts created with no stage route: ${state.created}`,
+      );
```

## Round 5 fixes (threejs `review-round-5.md` §4)

The parent relayed the round-5 money-script FAIL: a JavaScript count-up during the first fill passed. It also relayed two coverage notes from the same section: hook the featured prices, and run the configurator at 1440 × 1200. Both scripts are retargeted under OA-1, with every numeric limit unchanged. Diffs, harness and logs are in `BT-06-A/round5/`.

### `check-scene-money.mjs` (`round5/check-scene-money.diff`)

| Change | Why |
|---|---|
| **Value rule on every window.** `watch()` now returns every value text it sampled, and the new `onlyValues()` checks it. **First fill** (`firstFill()`): every sampled text must be empty, "Updating…", or a value `settled()` returns after the window. **Goal change:** the old or the new value, as before. **Hero change fill:** the same rule when the hero is priced. | The count-up gap: in the first-fill window `allowed` was `null`, and in-transit frames were dropped from the comparison. Texts are sampled before each capture, so a count-up's intermediate values are now recorded even when their frame is in transit. |
| **In-transit rule.** Per slot, a failure when in-transit frames (the text changed during capture, or the capture failed) outnumber value changes between consecutive samples. | §4.2's second fix. Each real change can be caught mid-capture at most once. |
| **Configurator at 1440 × 1200.** The configurator loop runs at 1024 × 900, 1440 × 900 and 1440 × 1200. | §4.2 coverage note. The original viewport, no new number. |
| **Featured prices.** On each home viewport, after the hero part: every `.home-offer-price` must be a `[data-money-slot]`. Then the first one scrolls into view, its card is hovered, and 12 captures 70 ms apart run with the value rule. With no featured offers on the page it logs "no featured prices" and doesn't fail. | §4.2 coverage note. B puts `data-money-slot` and `data-money-card` on the price paragraph itself, so the article's border-colour transition on hover is outside the walk. |
| **Hero "priced" test.** It is now `.home-hero [data-money-slot]` present, not "any figure settled". `goalChange` takes the hero scope. | Once featured prices are slots, "any figure" would count them and run the hero goal change on the wrong premise. |

**Numeric audit.** Literal by literal against the BT-05 version, no number was added. The new literals are 0 and 1, both loop indices. Every value the plan names is unchanged:
- 14 × 70 ms through a first fill, 12 × 70 ms after a change;
- the 2,000 ms wait, the 10,000 ms settle timeout and the 600 ms settle wait;
- the 600,000 ms draft expiry;
- the 1024 × 900, 1440 × 900 and 1440 × 1200 viewports;
- zero changed frames allowed.

### `check-scene-lifecycle.mjs` (`round5/check-scene-lifecycle.diff`)

This follows threejs §4.1's BT-06 note.
- **Name list widened:** the Stage plumbing chunks `stage`, `ascent-stage`, `portal` and `moment-wiring` are added. The 8-character hash still keeps 2D names such as `rank-stage` and `climb-path` from matching.
- **Content check widened:** a same-origin script that dynamically imports the scene host (`import("…/host-` or `…/host.`) now counts as scene code, alongside `WebGLRenderer`.
- No number changed.

### Negative test: a JavaScript count-up now fails

The harness is `round5/make-negative.py`. It builds `round5/money-negative.mjs` from the script on disk and adds one init script that rewrites the figure's text node from 0.00 up to its value over 700 ms with `requestAnimationFrame`: no CSS and no WAAPI, so `getAnimations()` stays empty. Two modes:
- `INJECT=first` counts up on each slot's first settled value;
- `INJECT=change` counts up on its second.

Every price on the page is counted up, card and bottom bar alike. A first version counted only the first slot in the DOM, which at 1024 is the off-screen card, so it missed the visible bottom bar. That version was corrected and rerun; its results are not used.

All runs used B's dev server 5404 (fixture 8175, BT-06 source), headless GPU Chromium. Liveness passed before and after on all four viewports (`round5/dev-liveness-*.json`).

| Run | Result |
|---|---|
| BT-05 script + `INJECT=first` (`dev-neg-first-bt05script.log`) | **PASS, exit 0.** This reproduces threejs's proof: the count-up frames were all in transit, so only "Updating… → USD 10.00" was compared. |
| Current script + `INJECT=first` (`dev-neg-first.log`) | **FAIL, exit 1** at 1024 × 900, 1440 × 900 and 1440 × 1200. For example: `1024 × 900 configurator first fill: "USD 2.17" is neither the old nor the new value (count-up)`, with 4–5 intermediate values caught per viewport. |
| Current script + `INJECT=change` (`dev-neg-change.log`) | **FAIL, exit 1** at all three viewports, 4–6 intermediate values per viewport. |
| Current script, no injection (`dev-money.log`) | The configurator passes at all three viewports: "Updating… → USD 10.00" and "USD 10.00 → USD 16.00", 0 changed frames. **Home fails** only with "3 featured prices are not money slots", as expected until B adds the attributes. |
| Lifecycle, widened (`dev-lifecycle2.log`) | **PASS**, as before: no scene code, canvas or WebGL context. |

On these runs, the value rule caught both count-ups and the in-transit rule did not fire. The intermediate texts register as value changes, so in-transit frames never exceed changes. No negative case isolates the in-transit rule. It is a second guard, for motion that changes the figure only while a frame is being captured.

## Featured hooks and the final build (20 November 2026)

B added `data-money-slot` and `data-money-card` to `p.home-offer-price`. B's build 8 also removed the price from the hero (hero C) and read the hub's featured offers on the server. B then rebuilt it as **build 8.1**, which adds one `home.css` rule. Build 8.1 is the final repeat.

The harness was rebuilt from the current script (`dev-hooked/money-negative.mjs`). The `featured` mode counts the first featured price up from 0.00 over 700 ms with `requestAnimationFrame`, starting 300 ms after it scrolls into view.

### On the dev server with the hooks (5404, fixture 8175): `round5/dev-hooked/`

| Run | Result |
|---|---|
| Liveness, before and after | all four viewports PASS, ANGLE Metal, Apple M4 Pro |
| Money check, no injection | **PASS.** Configurator at all three viewports: "Updating… → USD 10.00", "USD 10.00 → USD 16.00", 0 changed frames. Home: no price on the hero; 3 featured slots (USD 59.40, USD 283.50, USD 1.99), 0 changed frames at each viewport. |
| `INJECT=featured` | **FAIL, exit 1** at all three viewports, 2 values each. Example: `"USD 26.53 Original price USD 66.00" is neither the old nor the new value (count-up)`. |
| `INJECT=first` | **FAIL, exit 1**: 15 intermediate values across the three viewports |
| `INJECT=change` | **FAIL, exit 1**: 14 intermediate values across the three viewports |

### On build 8.1 (`http://implb.localhost:5401`, fixture 8175): `round5/build8.1/`

The run went from 00:52:41 to 00:57:41 +0330, with nothing else running on 5401. The asset fingerprint (a SHA-1 of the sorted `/assets/*.js|css` names in `/`) was `8c27e921…` at both the start and the end, so the build did not change during the run.

| Run | Result |
|---|---|
| Liveness, before and after | all four viewports PASS. Renderer: ANGLE Metal, Apple M4 Pro. |
| `check-scene-lifecycle.mjs` | **PASS.** No scene chunk on any of the five routes, cold or across three rounds. Canvases 0, WebGL contexts created 0 and lost 0. |
| `check-scene-money.mjs` | **PASS.** Configurator first fill and goal change: 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200. Home: no price on the hero, and 3 featured slots with 0 changed frames at all three viewports. |
| `INJECT=featured` | **FAIL, exit 1**: 2 intermediate values at each viewport |
| `INJECT=first` | **FAIL, exit 1**: 4, 4 and 5 intermediate values |
| `INJECT=change` | **FAIL, exit 1**: 5 at each viewport |

So the count-up gap is closed on the final build. A JavaScript count-up fails during the first fill, during a goal change and on a featured price, while the real build passes.

### Interrupted runs, not used

- **Dev server:** a first `INJECT=first` rerun on 5404 was stopped partway through, so that B's build-8 measurement could run alone. It was then rerun in full. The table above uses the full rerun.
- **5401:** my build-7 run, and then my build-8 run, were stopped before they took any results there. Build 7 had been replaced by build 8, and build 8 was replaced by 8.1 just as my liveness probe started. No build-7 or build-8 result is claimed.

The stop notes are in `dev-hooked/progress.txt` and `progress2.txt`.
