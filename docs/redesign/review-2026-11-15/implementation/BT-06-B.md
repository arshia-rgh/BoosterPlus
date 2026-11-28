# BT-06 · Implementer B · Games directory, game hub, boosting list

19–20 November 2026, **build 7**. Build 7 also carries:
- the round-5 fixes: BT-03 `BT-03-B.md` §10, BT-04 `BT-04-B.md` §8, BT-05 `BT-05-B.md` §7;
- assets 1, 2, 7, 8 and 9 (`BT-05-B.md` §7).

What changed and why is in `BT-06-B-notes.md` §1–§3. This file holds the build-7 checks for everything in the build, and what is already in source for build 8.

## 1. What build 7 shows (BT-06)

- **R-037, `/games`.** Each live game is one full-width row and one link: the name, its services with counts from 10 up, and "Open →". Games still to come are a plain list under "Coming later".
- **R-038, header.** On game pages the header has the logo, "Games ▾", Help and the account. The game bar carries the sections, with one underline. The Games menu keeps its 64 × 64 art (A-Q5).
- **R-039, hub.** No painting or stage. The title block is one column. The services are whole-row links: Boosting carries the Epic → Legend emblems, a paused service shows its reason, and there is no "Explore".
- **R-040, boosting list.** A full-width "Custom boost" band with a read-only ladder and "Build a custom boost", then whole-card packages with their rank pair, up to three facts and the price. Packages ignore `/catalog-assets/` art (A-Q6). The grid is 3 / 2 / 1 columns.
- **No 3D on these routes.** The pages are split into `catalog/game-pages.tsx`, and the legacy `?service=shop` view loads the shop on demand.

Screens: `BT-06-B/*.png`. Hub after the header fix: `hub2-*.png`. Build-7 home and shop with the assets: `home-*`, `shop-*`.

## 2. §4 on build 7 (`BT-06-B/checks/build7/`, `exits.txt`)

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0. "admin bundle: no scene code", "booster bundle: no scene code" |
| 2–4 | Typecheck, lint (ESLint and Stylelint), format | Clean |
| 5 | Vitest with coverage | 377 files / 2,841 tests, coverage met, exit 0 |
| 6 | Server tests | **First run 25 / 26.** One stale test expected a content-hashed copy of the hub's old service scene (`boost-v1-960-*.jpg`). BT-06 removed that scene (R-039), so the build no longer has the copy. The test is fixed (test only): it now asserts the copy is gone and checks the immutable caching of a hashed binary the build still has (the Playora Sans font). Re-run against build 7: **26 / 26**. |
| 6b | `tests/seo.test.mjs` (added to the run for asset 9) | **First run 3 / 4.** The failing test still expected the canonicals from before D8 (`?service=boost&path=custom`). Those addresses now 301 to `/boosting/custom` and `/boosting`; the expectation is fixed (test only). Re-run against build 7: **4 / 4**, including the new asset 9 checks: the apple-touch-icon and manifest links, the manifest's type and its three icons, and each icon's size and public headers. |
| 7 | Budget: home | Home JS 5,169 / 12,288; home CSS 1,508 / 8,192 (build 6: 1,718); shared CSS 8,534 / 9,216; share image 111,690 / 512,000 (asset 8) |
| 8 | Budget: experience | Exit 0 |
| 9 | Budget: scenes `--boundary` | Exit 0; admin and booster have no scene code |
| 10 | Lifecycle, "no 3D anywhere" mode (A) | **PASS.** `/games`, the hub, the boosting list, `/terms` and `/` request no scene chunk. Across three navigation rounds: no canvas and no WebGL context created. |
| 11 | Money (A's script) | **One known gap, everything else passes.** The configurator goal change at 1440 × 1200 shows 0 changed frames on money. Home shows no hero price and 0 changed frames. It fails only because "3 featured prices are not money slots": A's script now needs `data-money-slot` and `data-money-card` on the featured prices, which landed in source after build 7 (§4). |
| 12 | Measurement | 40 runs, exit 0. The first run overlapped my SEO test run, so it is not used. The clean repeat is `12-measure-clean.json`, with liveness before and after (`liveness-*-clean.json`): ANGLE Metal (Apple M4 Pro), 121–122 rAF in 2 s at all four viewports. Label: **headless GPU (checks passed)**. |

**Measurement against build 6** (cold loads, clean runs):

| Profile | Route | Initial transfer | Whole page | Main-thread busy | Scene bytes | CLS |
|---|---|---|---|---|---|---|
| Desktop | `/games/mobile-legends` | 1,659,711 → **576,924** | 1,861,652 → **583,045** | 435 → 285 ms | 225,445 → **0** | 0 → **0.023** (§3) |
| Desktop | boosting list | 730,076 → **588,161** | 733,501 → 591,586 | 326 → 238 ms | 4,204 → **0** | 0 → 0 |
| Desktop | `/` | 442,594 → 438,387 | 468,651 → 452,004 | 359 → 326 ms | 0 → 0 | 0 → 0 |
| Retina | `/` | 442,594 → **515,841** | 468,651 → 529,458 | 337 → 425 ms | 0 → 0 | 0 → 0 |
| Retina | `/games/mobile-legends` | 1,671,587 → **654,378** | 1,873,528 → 660,499 | 425 → 341 ms | 237,321 → **0** | 0 → **0.023** |
| Tablet 1024 | `/games/mobile-legends` | 893,045 → **576,924** | 1,094,986 → 583,045 | 538 → 279 ms | 215,689 → **0** | 0 → 0 |
| Phone | `/games/mobile-legends` | 1,670,172 → **658,477** | 1,670,846 → 660,499 | 469 → 429 ms | 4,204 → **0** | 0 → 0 |
| All four | configurator | about −49 to −126 K | about −49 to −126 K | about the same | 4,204 → 4,044 | 0 → 0 |

- **The hub is about a third of its old weight.** It has no scene bytes on any profile.
- **Retina home grew by about 73 KB** at first load. That is asset 1's 256 px emblem sheet (133 KB AVIF), which is served only from 1.5× as threejs §3.5 asked; the old sheet was a single 91 KB file. At 1× home is 4 KB lighter. The phone profile rises the same way, since it runs at DPR 3.
- **`/terms` and the configurator** are unchanged in kind. The configurator's 4,044 scene bytes are A's (BT-10b).

## 3. The hub's layout shift on build 7, fixed in source for build 8

- **What happened.** On build 7 the hub's FAQ moves once, about 90 ms after load, at desktop and Retina (0.023). The hub is short now, so the FAQ sits in the first screen, and the featured offers above it appeared only after hydration.
- **Why the offers arrived late.** The offers were read in the browser, and their clock starts at 0 until the page mounts.
- **The fix (source, build 8):**
  - The hub's loader reads its offers on the server (`catalog/discovery-loader.server.ts`, 1.5 s cap). A failed or slow read leaves the existing browser read.
  - `GameShell` passes that seed to `GameDiscovery`.
  - The featured clock starts at the server's read time, so the offers are in the first HTML and hydration matches.
- **Checks so far.** On the dev server the hub's HTML now contains the offers. There is no hydration warning, and the FAQ's shift is gone: what remains is 0.0015 of dev-only font loading. The build-8 measurement will confirm it.
- **Tests:** `catalog/discovery-loader.test.ts`, and the server-render case in `featured-offers.test.tsx`.

## 4. Already in source for build 8 (not in build 7)

- **Hero option C** (all five reviewers). Ranks-only ladder, no steppers, no price element, no money hooks. "Build this climb" carries the rank pair (`BT-05-B.md` §1). To verify on build 8: "Build this climb" in the first screen at 1440 × 900, 1024 × 768 and 390 × 844.
- **Asset 3, the game thumbnail.** At 160 × 90 in the directory row and above the hub title, and as the 64 × 64 crop in the Games menu (`catalog/game-thumbnail.tsx`). **Build 7 still shows the old game art** in the Games menu.
- **`twitter:card` set to `summary_large_image`** (parent). No `twitter:image` tag: X uses `og:image`.
- **Featured-price hooks for A's money check** (`data-money-slot`, `data-money-card` on `p.home-offer-price`).
- **The hub layout-shift fix** (§3).
- **The two stale tests** fixed above.

## 5. Open

- **Phone ladder in the boosting band.** Below 768 px the band is text plus "Build a custom boost" (`BT-06-B-notes.md` §5).
- **Game name size.** It uses `--fs-h2`: 24/30 on phones, up to 32 px on wide screens. A fixed 24 px needs a DESIGN.md decision (notes §3).
- **Signed-in header chips on public pages.** Not done yet (carried from `B-pending.md`).

## 6. Build 8 (20 November 2026)

Build 8 carries everything in §4: hero C, asset 3, `twitter:card`, the featured-price hooks, the hub layout-shift fix and the two test fixes.

**§4 on build 8** (`BT-06-B/checks/build8/`, `exits.txt`):
- **Typecheck, lint, format and Vitest:** run on the identical source just before the build. Clean, and Vitest passed 379 files / 2,852 tests with coverage met.

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0; admin and booster have no scene code |
| 6 | Server tests / SEO | 26 / 26 and 4 / 4 |
| 7 | Budget: home | Home JS 4,680 / 12,288 (build 7: 5,169; hero C has no stepper or estimate code); home CSS 1,457 / 8,192; shared CSS 8,534 / 9,216 |
| 8–9 | Budgets: experience, scenes `--boundary` | Exit 0 |
| 10 | Lifecycle, "no 3D anywhere" | **PASS**: no scene chunk on the five routes across three rounds; no canvas or WebGL context |
| 11 | Money | **PASS.** The home featured prices are watched as 3 slots: 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200. The hero has no price. The configurator goal change shows 0 changed frames. |
| 12 | Measurement | Isolated run (nothing else running), exit 0. Liveness passed before and after: ANGLE Metal, 121–122 rAF in 2 s at all four viewports. |
| 13 | Hub CLS (`13-hub-cls.txt`) | **0**: no layout-shift entry at 1440 × 900 at 1× and 2×, two runs each |

**Measurement against build 7** (cold loads):
- **CLS:** 0 on every route and profile; the hub was 0.023 on build 7 at desktop and Retina.
- **The hub's first load:** +15–27 KB. That is the game thumbnail and the featured offers, which are now in the first HTML.
- **Home:** −2.6 KB at first load.
- **Everything else:** within ±2.2 KB.

**Hero C and asset 3 on build 8** (`b8` probe, screenshots in `BT-06-B/build8-*.png`):
- **Hero:** no steppers and no money elements in the hero at any width.
- **Asset 3:** the thumbnail is 160 × 90 on `/games` and the hub (112 × 63 on phones), and 64 × 64 in the Games menu. It is served from the 320 × 180 file at DPR 2.
- **"Build this climb" in the first screen:**

| Viewport | Build 8 | Required |
|---|---|---|
| 1440 × 900 | ends at 845, in view | yes |
| 1024 × 768 | ends at **774, 6 px below** | yes |
| 390 × 844 | ends at 610, in view | yes |
| 768 × 1024 / 360 × 740 | in view | — |
| 1280 × 800 | ends at 810, below | — |

**The fix.** `home.css` sets no top margin on the climb block from 1024 px up. With the parent's go-ahead it was rebuilt as **build 8.1** (§7).

## 7. Build 8.1 (20 November 2026): build 8 plus one `home.css` rule

Evidence: `BT-06-B/checks/build8.1/`.
- **Before the build:** format and Stylelint were clean. The full Vitest run passed 379 files / 2,852 tests, coverage met (`05-test.log`).
- **The build:** exit 0. Home CSS 1,463 / 8,192; admin and booster have no scene code (`01-build.log`).
- **Hero first screen** (`14-hero-first-screen.txt`). "Build this climb" ends in view at every width, with no steppers or money elements in the hero:

| Viewport | Ends at | Viewport height |
|---|---|---|
| 1440 × 900 | 837 | 900 |
| 1280 × 800 | 794 | 800 |
| **1024 × 768** | **758** | 768 |
| 768 × 1024 | 623 | 1024 |
| 390 × 844 | 610 | 844 |
| 360 × 740 | 610 | 740 |

- **Measurement** (`12-measure.json`). Isolated, run after A's runs finished, with liveness passing before and after (121–122 rAF in 2 s). Against build 8, every route and profile is within ±4 bytes, CLS is 0 throughout, and only the configurator carries scene bytes (4,044, A's).
- **Money** (`11-money.log`): **PASS.** 3 featured slots with 0 changed frames at three viewports, no hero price, and 0 changed frames on the configurator.
- **A's final runs on 8.1** (00:52–00:57; see A's report):
  - liveness passed before and after;
  - lifecycle PASS, no 3D anywhere, 0 WebGL contexts;
  - money PASS;
  - the three count-up negative tests FAIL as intended.

**Coordination note.** A restart of 5401 at about 00:50 crossed with A's message asking me to hold it. I stopped my own measurement at once, A ran first on 8.1, and I measured after A's "done". No run of either of us overlapped another.

The build-8 results in §6 still hold for everything except the home CSS.

## 8. Round 6 fixes (20 November 2026, build 9)

These are in `BT-07-B.md` §1, with the build-9 checks in its §3:
- `/games` set in the mono subset only (fix 2);
- the game bar on the hub (fix 3);
- one failure path for the game thumbnail, the Accounts picture and the shop item pictures (fix 4);
- the signed-in header slots on public pages (fix 6).

Held, pending the parent's follow-up: the R-037 row height and a fixed 24/30 game name, the phone rank strip, and the hub thumbnail placement.
