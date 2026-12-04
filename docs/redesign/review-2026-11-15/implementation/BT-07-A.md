# BT-07 · A part: package and shop item leave the 3D path

Implementer A, 20 November 2026. Source only; no runs on the shared machine until B's BT-07 build.

## What changed

Two pages still had a stage at the start of BT-07:
- **Package page:** `app/catalog/public.tsx` `PackageDetails`, the `<AscentStage mode="fixed">` branch (the fixed-ascent scene). It also imports `tokenAtlas` from `scenes/assets`.
- **Shop item page:** `app/shop/detail-intro.tsx`, `<ItemStage>` (the diamond gem scene, R-068).

Who removes them: see "File split with B" below.

| File | Change |
|---|---|
| `frontend/scripts/check-scene-lifecycle.mjs` | The "no 3D anywhere" hops gain the package page, the shop list and one shop item: `/games/mobile-legends/packages/epic_to_legend`, `/games/mobile-legends/shop` and `/games/mobile-legends/shop/00000000-0000-4000-8000-000000000100`. Each is reached by clicking a visible link on the hop before it. |

These are the fixture's fixed package key and item id. The item is 55 Diamonds, a diamond pack: the kind that rendered the gem scene. Each new hop gets the same rules as the old ones:
- cold, in a fresh context: no scene chunk by name or content, and no canvas;
- during three rounds of link clicks: no scene code, no canvas, and no WebGL context created.

This is a structural change under OA-1 (b), and every number is unchanged:
- 5000 ms cold wait, 15 000 ms navigation and heading timeouts, 800 ms dwell, three rounds, 12 000 ms keep-alive wait;
- the 1440 × 900 navigation viewport and the default viewport for cold loads.

A literal-by-literal comparison with the BT-06 final version finds only these new digits: the fixture item id (`00000000-0000-4000-8000-000000000100`) and "BT-07" in the comment.

**Link chain.** Checked against the SSR HTML of build 8.1:
- the boosting list links to `packages/epic_to_legend`;
- the package page links to `/games/mobile-legends/shop` and `/terms`;
- the shop list links to item `…0100`;
- the item page links to `/terms`.

The chain is therefore `/` → `/games` → hub → boosting list → package → shop list → item → `/terms` → `/`.

## File split with B

Proposed to B and agreed on 20 November. Both removals sit in blocks B rewrites for R-063 and R-068, so B removes them, and A edits neither file:
- in `public.tsx`, the `AscentStage` branch and the `AscentStage` and `tokenAtlas` imports;
- in `detail-intro.tsx`, the `ItemStage` import and its use.

`climbHandoff` stays imported in `public.tsx`, because the configurator uses it.

These stay on disk, unchanged, until BT-10a retires them: `catalog/ascent-stage.tsx`, `catalog/ascent-slot.tsx`, the root `loadAscentStage` thunk and `scenes/item-stage.tsx`.

## Diff

`BT-07-A/lifecycle-bt07.diff`:

```diff
 const STAGE_ROUTES = [];
+// BT-07 adds the package page and a shop item, the last two pages that had a
+// stage (the fixed-ascent package scene and the diamond item scene), and the
+// shop list that links to the item. Each hop is reached by clicking a visible
+// link on the previous one; the fixture's package key and item id are fixed.
 const hops = [
   "/games",
   "/games/mobile-legends",
   "/games/mobile-legends/boosting",
+  "/games/mobile-legends/packages/epic_to_legend",
+  "/games/mobile-legends/shop",
+  "/games/mobile-legends/shop/00000000-0000-4000-8000-000000000100",
   "/terms",
   "/",
 ];
```

## Checks run (A's own)

| Check | Result |
|---|---|
| `npx prettier --check scripts/check-scene-lifecycle.mjs` | formatted |
| `npx eslint scripts/check-scene-lifecycle.mjs` | exit 0 |

## Source check after B's edits (20 November)

B saved both removals:
- `PackageDetails` now uses the read-only ladder (`catalog/package-ladder.tsx`);
- `detail-intro.tsx` no longer imports or renders `ItemStage`.

Search of `public.tsx`, `detail-intro.tsx`, `shop/artwork.tsx`, `catalog/package-ladder.tsx` and the two route files:
- no `AscentStage`, `ascent-stage`, `ItemStage` or `tokenAtlas` remains;
- the only `scenes/` import left is `climbHandoff` from `scenes/ascent-model.ts`.

That module is 2D. Its imports are `catalog/model`, `rank-emblem`, `rank-stage` and `rank-units`, plus type-only `./types`. None of these imports three, the scene host or anything under `scenes/`, and none contains `WebGLRenderer`. The lifecycle check therefore correctly lets it through: it is not named like a scene chunk and carries neither content marker.

`ascent-model.ts` moves out of `scenes/` when BT-10a retires that folder.

B confirmed the hop links on dev 5404 at 1440:
- the package card on the boosting list;
- the game bar on the package page;
- the 55 Diamonds card on the shop list;
- the footer `/terms` link on the item page.

Each page has a `main h1`.

## Money check: featured rows on the hub, boosting list and shop

B's build 9 puts home's featured row on three more pages: the hub, the boosting list and the shop. Each price carries `data-money-slot` and `data-money-card`. An expired sale shows "Updating price…" with `data-updating`.

The rule is "no motion on any price or amount", so `check-scene-money.mjs` now covers those rows too (`BT-07-A/money-bt07.diff`):
- **New `featuredRow()` function.** It holds the featured step from round 5, unchanged: every `.home-offer-price` must be a money slot. The first price is scrolled into view and its card hovered, then 12 captures 70 ms apart are taken with the value rule.
- **Home** calls `featuredRow()` exactly where the inline step used to be.
- **New section 3.** It calls `featuredRow()` on `/games/mobile-legends`, `/games/mobile-legends/boosting` and `/games/mobile-legends/shop`, at the same three viewports (1024 × 900, 1440 × 900, 1440 × 1200). A page with no featured offers logs and doesn't fail, as on home.

**Numeric audit.** The only new literals are the three existing viewports, repeated for the new loop; the section number "3."; and "BT-07" in a comment. No capture count, interval, timeout or tolerance changed.

An expired sale is covered by the existing value rule. "Updating price…" is an updating state, not a value. The old value, or a value the slot settles on afterwards, is allowed; nothing in between is.

The `featured` count-up mode of the harness counts up the first `.home-offer-price` on whatever page is loaded, so it now applies to these pages as well.

## Checks run (A's own), money change

| Check | Result |
|---|---|
| `npx prettier --check` and `npx eslint scripts/check-scene-money.mjs` | formatted, exit 0 |

## Done on build 9

On build 9, after B's "done":
1. liveness;
2. the lifecycle check;
3. the money check;
4. the three count-up tests (`featured`, `first` and `change`);
5. liveness again.

## Build 9 results (20 November 2026)

Run against `http://implb.localhost:5401`, build 9 on fixture 8175, after B's "done", 03:54:55–04:01:14. The headless Chromium used the real GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`. The asset fingerprint (SHA-1 of the sorted `/assets/*.js|css` names on `/`) was `5cfb8c94df4acf866681b7b2062e883b0829ada5` at both the start and the end, so the server was not rebuilt during the run. Logs are in `BT-07-A/build9/`.

| Step | Result |
|---|---|
| Liveness, before | 4/4 viewports pass; no canvas mounted |
| Lifecycle (`check-scene-lifecycle.mjs`) | **PASS**. All 8 hops, including `packages/epic_to_legend`, the shop list and item `…0100`, requested no scene chunk cold, and every hop link was followed in all 3 rounds. After the keep-alive: 0 canvases and 0 WebGL contexts created ("no 3D anywhere") |
| Money (`check-scene-money.mjs`) | **PASS**. Configurator first fill and goal change: 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200. Home featured row: 3 slots, 0 changed frames per viewport. Hub featured row: 3 slots, 0 changed frames per viewport |
| Count-up test, `featured` | **FAIL, as intended**: 12 intermediate values, 2 per viewport on home and 2 on the hub |
| Count-up test, `first` | **FAIL, as intended**: 12 intermediate values on the configurator first fill |
| Count-up test, `change` | **FAIL, as intended**: 15 intermediate values on the configurator goal change |
| Liveness, after | 4/4 viewports pass |

**Boosting list and shop: correction (20 November).** The first version of this record said neither page renders a featured row on build 9. That was wrong: it was a timing miss in my check. B confirmed that only the hub's row is in the server render. The boosting list, the shop and the accounts list read their promotions in the browser (`/catalog/games/mobile-legends/discovery?metrics=off`) and show the row after that read. After network idle, each page has one `.featured-offers` with one `.home-offer-price`. The check sampled at `load`, before the read, so it found nothing and logged "no featured prices on the page".

**These three rows are therefore not yet covered on build 9.** BT-08's version of the check waits for a featured price, up to the script's existing 10 000 ms, before deciding a page has none, and adds the accounts list to section 3. Its BT-08 run covers them. The build 9 lines for the boosting list and shop stay in `build9/b9-money.log` as recorded; they must not be read as evidence that those pages have no motion.

`make-negative.py` (`BT-07-A/make-negative.py`) now asserts at least two `newPage` calls rather than exactly two, because BT-07 adds a third browser context (section 3). The injection itself is unchanged. The generated `money-negative.mjs` is kept in `build9/`.
