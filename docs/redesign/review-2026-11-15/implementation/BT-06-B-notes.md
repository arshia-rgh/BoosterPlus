# BT-06 · Implementer B · notes (source only, not built)

19 November 2026. These notes cover the games directory, the game hub and the boosting list. Following the parent's instruction, the work is in source only: nothing is built until the round-5 verdicts arrive. The next build will carry it together with the round-5 fixes and the asset swaps listed in `B-pending.md`. All checks below ran against the dev server on port 5404 (fixture on 8175). None ran against a build, so the §4 run is still to do on the next build.

## 1. R items

| R | What changed | Where |
|---|---|---|
| R-037 | Each live game is one full-width row and one link (`.game-row`, at least 120 px tall). A row holds the name, then the services in the shared order, each with a count where the published figures show 10 or more, then "Open →". Games still to come are a plain list of names under "Coming later", with no cards, art or links. There is no "Get notified": no alert feature exists. There is no key-art thumbnail either, because asset 3 has not been supplied, so the name stands alone. | `catalog/game-cards.tsx` (rewritten), `catalog/public-discovery.css` |
| R-038 | On game pages the header keeps the logo, the "Games ▾" menu, Help and the account; the game bar carries the sections, so there is one underline. Header service links remain on every other page. The 64 × 64 art in the Games menu is kept (owner A-Q5). The mobile menu sheet follows the header: on a game page it lists the games, not the sections. | `ui/site-chrome.tsx` |
| R-039 | The hub paints nothing: no stage, poster or aperture, and no art column. The header is one column on the page rail. The services are the shared whole-card rows (`ServiceRows`, also used on the home page): one link per service, the Epic → Legend emblem pair on Boosting, and a count from 10 up. There is no "Explore" or "Plan a climb". A paused service is a plain row that shows its reason. | `catalog/game-shell.tsx/.css`, `catalog/game-pages.tsx`, `catalog/service-rows.tsx/.css` (new, shared) |
| R-040 | There is no floating aside. A full-width "Custom boost" band holds the read-only `RankLadder` with no endpoints and no controls, plus "Build a custom boost" as the one primary action. Each package is one link holding: <ul><li>its rank pair;</li><li>at most three facts from the catalog: the climb with stars, then preset answers such as play mode and win rate (`package-facts.ts`, new);</li><li>the catalog price.</li></ul> Package pictures under `/catalog-assets/` are ignored (owner A-Q6), so the cards use the rank pair or the fallback. The grid has 3 columns from 1024 px, 2 from 768 px and 1 below. | `catalog/game-pages.tsx`, `catalog/boosting-list.css` |
| Lifecycle (A) | The three pages load no scene code. | see §2 |

## 2. Route split ("no 3D" on these pages)

`catalog/public.tsx` was one module for every catalog page, so the games pages also pulled in configurator and scene code. The directory, hub and boosting list now live in `catalog/game-pages.tsx`, which imports no configurator or scene module:
- `routes/games.tsx`, `game.tsx` and `game-boosting.tsx` import from `game-pages`.
- `public.tsx` keeps the service, configurator and package pages, and re-exports the moved names for older imports.
- `game-discovery.tsx` now takes `minorDisplay` from `ui/price` instead of `dynamic-form`.

The hub's legacy `?service=shop` view statically imported `shop/public`, which pulls in the shop item stage (`scenes/item-stage`, `stage` and `poster`). That view now loads the shop on demand, with `lazy` and `Suspense`, so it is unchanged when it is used.

**Requests on the dev server** (`/app/scenes/` modules):
- `/games`, `/games/mobile-legends` and `/games/mobile-legends/boosting` request only `scenes/preference.tsx`, `preference.css` and `gate.ts`. These come from the root footer's "Animated scenes" control (BT-10a), not from these pages.
- `?service=shop` still loads the shop's item stage on demand.

**A (19 November):** the footer control stays until BT-10a. `gate.ts` and `preference.tsx` import nothing from three and contain no `WebGLRenderer`, so they pass the "no 3D" check. The package page keeps its stage until BT-07. The lifecycle check moves to `STAGE_ROUTES = []` (`/`, `/games`, the hub, the boosting list and `/terms`), and A runs it on the next preview build.

**A's check on the dev server (5404, fixture 8175): PASS** (`BT-06-A.md`, evidence in `BT-06-A/`).
- **Cold loads:** none of the five routes requested scene code or showed a canvas.
- **Navigation:** three rounds of real link clicks requested no scene code and showed no canvas.
- **WebGL:** 0 contexts created.
- **Liveness:** passed before and after.
- **Footer control:** its files were not flagged.

A reruns the check on the next build.

## 3. Design-rule gap (question for the parent)

R-037 asks for the game name at 24/30. DESIGN.md §2.2 has eight type sizes and none is a fixed 24 px; `design-rules.test.ts` enforces the eight. I tried a ninth token, which failed the rule test, and then removed it. The name uses `--fs-h2` instead: 24/30 on phones, growing to 32 px on wide screens. Choosing a fixed 24 px would need a DESIGN.md decision.

## 4. Checks (source, dev server)

- **Code checks:** typecheck, ESLint, Stylelint and Prettier are clean. `npm test` (coverage gate): 375 files, 2,815 tests, all passed.
- **Tests updated:**
  - `game-cards`: rows, the plain "Coming later" list, counts from 10 up in the shared order.
  - `service-chooser`: whole-row links; no "Explore" or "Plan a climb"; a paused row has no link.
  - `game-shell`: the hub has no picture, stage or canvas.
  - `site-chrome`: no sections in the header or sheet on game pages.
  - `boost-journey`: the band holds a read-only ladder with no options or buttons; package cards are links with 1–3 facts.
  - `discovery-public` and the `catalog` route mocks.
- **Test added:** `package-facts.test.ts`.
- **Screens** at 1440, 1024, 768 and 390 (`BT-06-B/*.png`, plus `hub2-*.png` after the hub header fix):
  - All pages: no canvas, no stage, no picture over 100 px in `main`, and no sideways scroll.
  - `/games`: the row is 1312 × 120 at 1440 and 358 × 128 at 390 (the services wrap).
  - Header: on game pages the only header entry is Games, with one underline.
  - Hub: the first service row ends at 587 px (1440 × 900), 619 px (1024 × 768) and 465 px (390 × 844), all in the first screen.
  - Boosting list: package columns are 3, 3, 2 and 1.

## 5. Open

- **The band's ladder on phones.** The read-only ladder shows from 768 px; below that the band is text and "Build a custom boost". Ten stops do not fit in 358 px, and the phone ladder's rows are buttons. Should phones get a compact static rail? Asking the reviewers.
- **Header chips for a signed-in visitor on public pages** (carried from `B-pending.md`): not done yet. Before load, the page can't tell whether the visitor is signed in. I'll take it with the next build's header pass unless the parent moves it.
- **The legacy `Offerings` "Custom boosting" section** (`path` "all" or "custom") still uses the old card markup. The boosting page no longer renders it (`path="packages"`).
- **Asset 3 (key-art thumbnail):** not supplied, so no slot is rendered.
