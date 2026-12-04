# BT-05 · Implementer B · Home page

19 November 2026, **build 6**. BT-05 shipped in the same build as BT-03 round 3 (`BT-03-B.md` §9), BT-04 round 2 (`BT-04-B.md` §7) and the "Preparing your form…" fix from `BT-03-B.md` §8.2. §5 holds the build-6 checks and the §4 run for all of them.

## 1. The hero price: decided C (19 November 2026)

**Decision.** All five reviewers agree on **C**; threejs moved from A in an addendum to `threejs/review-round-5.md`.
- The home hero keeps the Rank Ladder *without* the division and stars steppers, and has no price element.
- "Build this climb" carries the visitor's rank pair. The configurator asks for the stars (PR-3) and prices the climb.
- "Build this climb" must sit in the first screen at 1440 × 900, 1024 × 768 and 390 × 844.

C is in source for build 8 (`home/hero-ladder.tsx`; the hero estimate CSS is removed). The ladder is ranks only and its check never asks for stars. The hero sends no request and has no `data-money-slot` or `data-money-card`, so A's money check sees no hero price. Builds 6 and 7 still show A. The text below is the original question, kept as the record.

**Original question.** Built as option A, on the parent's instruction ("A is what the already-settled rules produce": Q1, a price only from a real estimate and hidden otherwise; D5, no "from" line). The five reviewers confirm it or choose otherwise in the BT-05 review. If they split, it goes to the owner.

- **Why MLBB never prices in the hero.** The estimate endpoint validates every required estimate-stage field before it prices (`backend/internal/catalog/answers.go`, `ValidateAnswers`; `pricing.go` returns the issues and no amount). For the MLBB custom boost those are:
  - the rank pair;
  - current stars (PR-3: empty and required);
  - play mode;
  - region and server;
  - earliest and latest completion hours.

  Region, server and the two hour fields have no catalog default. The plan's rule is "no request until every input the estimate requires holds a valid value", and the hero doesn't ask for those fields, so it never sends a request for MLBB.
- **What the hero shows instead (A).**
  - The Goal step's own ladder, with its division and stars steppers.
  - The example climb, Epic V → Legend V, labelled "Example climb. Pick your own ranks.".
  - "Build this climb" (primary) and "Browse packages".
  - No price row, no "from" line and no estimate request. "Build this climb" carries the climb, with the visitor's stars, to the configurator, which prices it once the remaining fields are filled.
  - The code is generic: `heroClimbFor()` marks a catalog `priced` when every other required estimate field has a default. Such a game shows its API price in the hero, in a fixed-height slot, after the visitor's own change (400 ms rest).
- **Alternatives.**
  - **B:** put "Where you play" and the two completion-hour fields in the hero, so MLBB can price there. That makes the hero a second Goal step, with three more inputs above the fold.
  - **C:** the ladder with no steppers and no price element. The outcome for MLBB is the same as A, but the hero would check climbs differently from Goal (no stars).

## 2. Summary

The home page follows R-020 with no story, stage, painting or canvas: a ladder-led hero (D4, D6), text-led service rows, How buying works, featured offers without badges, a text-only sell section, reviews, Questions with an honest 24/7 line, and the coming-games line.

## 3. What changed

- **Order (R-020).** Hero → `{game} services` rows → How buying works (four steps, plus the payment card) → featured offers → sell your account → reviews → Questions → "More games coming: …" (only when the catalog lists coming games). Natural heights. Nothing is pinned or scroll-linked.
- **No story, stage or painting (R-001, R-020 to R-028).**
  - `home/page.tsx` no longer imports `HomeStory`, `Stage`, `ScenePoster`, the portal and service-view models, `Aperture`, the game art sources or the sell scene. On `/` there is no canvas, no `.home-story` and no request for `home/scenes`, `home/artwork`, `catalog/scenes` or a scene chunk (dev network log at 390, 768, 1024 and 1440).
  - `story.tsx` and `story.css` stay on disk, unimported, as the plan says.
  - The customer-activity band (the Illidan painting) and the hero's "N+ products · 24/7 support" figure line are also gone from home. The spec's hero has no fact line, the activity band is a painting, and the service rows now carry the real counts.
- **Hero (R-032, D4, D6, R-033).**
  - **h1:** "Rank boosts, diamonds and accounts for {game}.", with the game name from the catalog. No entrance animation, so it is the first paint.
  - **h1 size:** `--fs-h1` below 1024: 32 px and 4 lines at 390, about 40 px and 2 lines at 768. `--fs-display` from 1024: 3 lines at 1024 and 1440.
  - **D4:** a quiet row of the service links (muted, underlined, never buttons).
  - **Ladder:** the interactive `RankLadder`, across the full content width at every size. It is not beside the h1 at ≥ 1200, because D2's 84 px pitch needs about 850 px of track, as BT-03 showed. Pitch: 135 px at 1440, 100 px at 1024, 72 px at 768 (the tablet sizes); the From/To rows at 390.
  - **Actions:** the primary "Build this climb" and a "Browse packages" text link.
  - **Height:** the hero is at least one screen tall from 1024 (DESIGN §15.1 item 3).
- **Start state (taste C-1).**
  - **Example:** the ladder starts on Epic V → Legend V, labelled "Example climb. Pick your own ranks."; after the first change it reads "Your climb".
  - **Fill:** A's first-view fill runs once.
  - **No request:** none is sent for the example (and with this catalog, none at all).
- **Hand-off.** "Build this climb" carries `{ climbChoice: { answers, example } }`. The configurator (`catalog/climb-choice.ts`, called in `catalog/public.tsx` before A's family hand-off) applies it only when:
  - there is no saved draft;
  - both keys are this service's rank options;
  - the goal is above the current rank.

  The state is cleared at once, like the older hand-off. Notice: "We filled in the example climb, Epic V to Legend V. Change anything below." or "We filled in Epic V to Mythic. Change anything below." Checked on the dev server both ways.
- **Hero steppers (option A).** The hero uses the Goal step's own `RankGoalFields`: the same ladder, the division steppers and the stars steppers, with the same checks and messages. Current stars start empty and goal stars at a visible 0 (PR-3). "Build this climb" carries the stars the visitor entered too; the configurator checks their range. The primary sits under the steppers, so at 1440 × 900 it is just below the first screen.
- **Hero data.** The home loader (`routes/home.tsx`) loads the lead game's release on the server and cuts it to the climb with `heroClimbFor()` (`home/hero-climb.ts`): the four rank fields, the progression rule and the `ranks` option list. This adds a few KB to the HTML, not the whole catalog. The hero component is `home/hero-ladder.tsx`; `rank-goal-fields` now loads on home as a chunk shared with the configurator (the home budget counts only `home-*.js`; the transfer change is measured at the build).
- **Service rows (R-034, D7, P-4).**
  - **Links:** whole-card links, text-led.
  - **Boosting:** the 2D emblem pair (Epic → Legend) from the existing sprite.
  - **Counts:** one real figure each, `service_floors` from the site figures, shown only from 10 ("12+ options", "30+ accounts"); News has no count.
  - **No pictures yet:** none on Shop or Accounts until the owner approves their files (assets 2 and 7). News is a text card.
  - **Hover:** the border goes to jade 40 % over `--dur-hover` (140 ms). No swap and no lift.
  - **Phones:** the emblem pair sits on its own line above the text.
- **Featured (R-035).** No badge. The "Not reserved" note once under the row. `repeat(auto-fill, minmax(min(280px, 100%), 1fr))`. "N remaining" and "Ends in" in Geist Mono with tabular figures, from the API.
- **Sell.** Text and "Start selling" (secondary) only; the accounts painting is gone (R-001).
- **Questions (R-036).** "Support answers 24/7" appears only when the published site content's support hours say 24/7. The bare label is gone.
- **For A (OA-1 hooks, H-BT05-1).** `data-step-track` on `ol.home-steps` and `div.purchase-stepper`. `data-money-slot` on `.configuration-price-status` and `.selection-bar-figure` (with `data-updating` while a request runs), `data-money-card` on `aside.selection-summary` and `.selection-bar`. The hero's slot and card render only when the hero can price, so they are absent with the MLBB catalog. The conditional `data-money` stays as it was. `/` has no stage; the hub and the boosting list keep theirs until BT-06. Details in `handoffs.md` H-BT05-1.
- **For A's lifecycle route.** A plain "All games" link (`/games`) in the head of the service-rows section, visible at every width; the header's Games is a menu button.
- **LCP.** The h1 is the largest paint. The rank sprite carries `fetchpriority="low"` (one shared file).

## 4. Files (B)

- **New:** `app/home/hero-climb.ts` (+ test), `app/home/hero-ladder.tsx`, `app/home/live-games.ts`, `app/catalog/climb-choice.ts`.
- **Changed:** `app/home/page.tsx`, `home.css`, `featured.tsx`, `page.test.tsx`; `app/routes/home.tsx`; `app/catalog/public.tsx`, `price-estimate.tsx`, `rank-emblem.tsx` (`fetchPriority`), `dynamic-form.tsx` (+ test: "Preparing your form…" is `sr-only`); `app/experience/selection-summary.tsx` (`data-money-slot` / `data-money-card`); `app/orders/purchase-steps.tsx` (`data-step-track`); `tests/server.test.mjs` (the immutable-asset check no longer expects the home sell picture).
- **Kept on disk, now unimported by home:** `story.tsx`, `story.css`, `home/scenes/*`, `service-artwork.tsx`, `service-symbol.tsx`, `introductions.ts`.

## 5. Checks (build 6)

Evidence: `BT-05-B/` (home), `BT-04-B/round2/` (configurator) and `BT-05-B/checks/build6/` (§4).

**Home on build 6** (`home.txt`, `home-cls-lcp.txt`, `handoff.txt`, `links.txt`, `top-*.png`):

| Check | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Sections in R-020 order | yes | yes | yes | yes |
| `<canvas>`, `.home-story`, scene/painting requests | none | none | none | none |
| Estimate POSTs on load | 0 | 0 | 0 | 0 |
| h1 | 88 px, 3 lines | 73 px, 3 lines | 41 px, 2 lines | 32 px, 4 lines |
| Ladder pitch | 135 px | 100 px | 72 px | From/To rows |
| CLS / LCP element | 0 / h1 | 0 / h1 | 0 / h1 | 0 / h1 |
| Sideways scroll | none | none | none | none |

- **Hand-off.** "Build this climb" opens the configurator with "We filled in the example climb, Epic V to Legend V. Change anything below." (ends "Epic V", "Legend V ★0"). After a change it reads "We filled in Epic V to Mythic. …".
- **Links.** `/games` is visible on `/` as "All games" in the services head at every width (plus "See all games" and the footer link at 1440).

**A's OA-1 runs on build 6:** the retargeted money check and the BT-05-mode lifecycle check both pass (`BT-05-A/final-build6/`). My §4 run below repeats both.

**Configurator load CLS** (`BT-04-B/round2/configurator-cls.txt`): no layout-shift entry at all at 1440, 1024, 768 and 390, two runs each (build 5: 0.019–0.025).

**§4 on build 6** (`checks/build6/`, `exits.txt`):

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0. "admin bundle: no scene code", "booster bundle: no scene code" |
| 2–4 | Typecheck, lint (ESLint and Stylelint), format | Clean |
| 5 | Vitest with coverage | First run: 373 files / 2,810 tests passed, but exit 1 on the route-coverage threshold (`routes/home.tsx` 85.7 % lines; its new loader branch was untested; `05-test.log`). Fixed test-only with `routes/home-loader.test.ts`. Re-run: 374 files / 2,812 tests, coverage met, exit 0 (`05-test-rerun.log`). Build 6's output is unchanged by a test file. |
| 6 | Server tests | 26 / 26 |
| 7 | Budget: home | Home JS 5,124 / 12,288 (build 5: 9,619); home CSS 1,718 / 8,192 (build 5: 4,249); shared CSS 8,534 / 9,216 (unchanged). The ladder and field modules load as chunks shared with the configurator; the home budget counts only `home-*.js`, as the plan says. |
| 8 | Budget: experience | Exit 0 |
| 9 | Budget: scenes `--boundary` | Exit 0; admin and booster have no scene code |
| 10 | Lifecycle (A's BT-05 retarget) | PASS: `/` loads no scene chunk and leaves no canvas; the hub and the boosting list keep their checks |
| 11 | Money (A's OA-1 retarget) | PASS: the configurator's first fill and a goal change at 1024 and 1440 show only "Updating…" then the new value, 0 changed frames on money. Home at 1024 × 900, 1440 × 900 and 1440 × 1200: 0 changed frames, and no price on the hero (option A, §1) |
| 12 | Measurement | All 40 runs, exit 0. The first run (`12-measure.json`) overlapped A's OA-1 runs on 5401 and my coverage run, so it isn't used. The clean repeat is `12-measure-clean.json`, with liveness before and after (`liveness-pre-clean.json`, `liveness-post-clean.json`): ANGLE Metal (Apple M4 Pro), 122 rAF in 2 s at all four viewports. Label: **headless GPU (checks passed)**. Against build 5, see below. |

**Measurement against build 5** (cold loads; `12-measure-clean.json` against `BT-03-B/checks/build5/12-measure.json`):

| Profile | Route | Initial transfer | Whole page (initial + deferred + interaction + scroll) | Main-thread busy | Scene bytes | CLS |
|---|---|---|---|---|---|---|
| Desktop | `/` | 381,032 → 442,594 | 1,123,379 → **468,651** | 2,009 → **359 ms** | 608,873 → **0** | 0 → 0 |
| Retina | `/` | 401,178 → 442,594 | 1,385,000 → **468,651** | 2,470 → **337 ms** | 870,494 → **0** | 0 → 0 |
| Tablet 1024 | `/` | 369,142 → 442,594 | 1,111,489 → **468,651** | 1,968 → **297 ms** | 596,983 → **0** | 0 → 0 |
| Phone | `/` | 407,461 → 466,617 | 709,150 → **468,651** | 845 → **440 ms** | 223,620 → **0** | 0 → 0 |
| All four | configurator | +5,029 | +5,029 | about the same (841–1,756 → 855–1,704 ms) | unchanged | 0.019–0.025 → **0** |

- **Home's initial transfer** is 41–73 KB higher: the hero ladder loads up front, as its code (shared with the configurator) and the rank sprite. In exchange, everything else the old story loaded later is gone, so the whole page is about 60 % smaller on desktop and Retina, and a third smaller on phones. Home LCP is the h1, at 44–56 ms in the desktop runs (64–68 ms on build 5).
- **Other routes:** the hub and the boosting list are +4.2–4.3 KB initial (the shared configurator chunk, BT-06), and `/terms` is unchanged. CLS is 0 on every route and profile.

## 6. Not done yet

- **Asset 1, the rank emblems (next build, not build 6).** Passed the parent's spec check on 19 November: `docs/brand/playora/redesign-assets-2026-11-15/01-rank-emblems/` (`web/ranks-128.*`, `web/ranks-256.*`, `masters/`, `HANDOVER.md`). Swap in at the next build after this round's verdicts, using the plan's procedure:
  - copy the files in unchanged;
  - change the one path map in `rank-emblem.tsx`;
  - use the 256 sheet for DPR ≥ 1.5 if the plan says so;
  - run the checks.

  Known limits to report: Epic, Legend and Mythic are softer, and the sprite baseline sits 1 px above the spec's edge position.
- **Asset 2, the shop item pictures (next build).** Passed the parent's spec check: `docs/brand/playora/redesign-assets-2026-11-15/02-shop-items/`.
  - **Files:** six keys (`diamonds-tier1` to `tier4`, `pass-weekly`, `bundle`), each at 480 and 960, AVIF and WebP, with alpha. The mapping is in its `HANDOVER.md`.
  - **Mapping:** diamond tiers by `diamondTier()`, plus the weekly pass and the bundles. Every other item keeps the typographic fallback, and staff-uploaded product artwork still wins.
  - **Documented exception:** `diamonds-tier2-960.webp` is 84 KB, over its target of about 70 KB.
- **Asset 7, the Accounts service card (next build).** The owner approved it ("Approve it"): `docs/brand/playora/redesign-assets-2026-11-15/07-accounts-card/` (`web/accounts-card-800.*` and `-1600.*`, 4:3, no alpha). It goes on the home Accounts service card. The card keeps its text-only fallback when the picture fails to load.

- **Signed-in header on public pages (threejs round-4 observation, not a FAIL).** On storefront pages with a signed-in customer, the header's chips still widen the action group when they arrive; the BT-02 reservation applies to workspace pages only. Planned for BT-06, where the site header (R-038) is next touched.
- **A correction to my 19 November note.** It said the dev server measured the configurator at CLS 0. That run used a broken dev launcher that served the page without its CSS, so it proved nothing. The build-6 figures above are the real ones.
- **Known e2e drift:** `tests/e2e/home.spec.ts` and the other persisted-backend specs still describe the old hero and story. They need the TiDB stack and are not in §4; release-readiness review §10 already lists them as outdated.
- **Footer:** it still has the "Animated scenes" control. That is BT-10a, not home.

## 7. Round 2 (19 November 2026, build 7)

**Round 5 verdicts on BT-05.** No FAIL from impeccable, unslop or ui-ux-pro-max. threejs failed one point (R-035, §3.3), fixed here. The hero price (§1) is unchanged in build 7, pending the parent's answer: four reviewers chose C and threejs chose A.

**R-035: home loaded the full Geist Mono ASCII file.**
- **Cause.** `.home-offer-meta` set the whole "7 remaining" and "Ends in 2 days" line in Geist Mono. Its letters fall outside the hex/digit subset, so the 12 KB printable-ASCII file loaded on `/`, against DESIGN §15.1 item 4.
- **Fix (`home/featured.tsx`, `home/home.css`).** Only the figures are set in Geist Mono (`<span class="mono">7</span> remaining`, `Ends in <span class="mono">2</span> days`). The line itself uses the text face with tabular figures.
- **Check.** On build 7 at 1440 and 390, `/` requests only `geist-mono-subset` (and Playora Sans). The `page.test.tsx` featured test checks that the only mono parts are "3" and "2".

**Asset swaps in build 7.** Each was copied in byte for byte (checked with `cmp`), and nothing was moved or deleted.

| Asset | Where | What changed | Known limits |
|---|---|---|---|
| 1 · Rank emblems | `public/artwork/mlbb-ranks/ranks-{128,256}-v2.{avif,webp}` | The one path map in `catalog/rank-emblem.tsx`. `RankEmblem` is a `<picture>`: AVIF, then WebP, with the 128 px sheet at 1× and the 256 px sheet from 1.5× (threejs §3.5). The preload in `rank-goal-fields.tsx` names the AVIF set. `ranks-176-v1.webp` stays on disk, and A's scene files still use it. | Epic, Legend and Mythic are softer, from 192 px sources. The baseline sits 1 px above the spec's edge position. |
| 2 · Shop items | `public/artwork/shop-items/` (24 files) | `shop/artwork.tsx`: `itemPicture()` maps the weekly pass, the bundles and four diamond tiers (under 100, under 500, under 2,000, 2,000 and over) by title. It applies only when an item has no art of its own, so staff-uploaded artwork still wins. Cards show the pass and bundle pictures; diamond-pack cards keep the typed amount (R-066). Pictures are decorative (`alt=""`); a failed file falls back as before. The shop item page's diamond view is BT-07's. | `diamonds-tier2-960.webp` is 84 KB, over about 70 KB; browsers with AVIF never load it. |
| 7 · Accounts card | `public/artwork/service-cards/accounts-card-{800,1600}.{avif,webp}` | A 96 × 72 picture slot in the shared `ServiceRows` (`service-row-picture`), used by the home Accounts row. It is decorative and fixed in size, and the row stays text-only if the file fails. | The hub's Accounts row doesn't use it yet; the plan names the home card only. |
| 8 · Share image | `public/brand/playora-share-v2.jpg` | `brand/share.ts`: `og:image` points to v2, width 1200 and height 630. New alt text: "A heap of cyan-blue gems beside a dark game account card, with a thin line of jade light, on a dark green background". The server's public-asset list and the home budget's share-image check point to v2. `playora-share.jpg` stays. | The site has no `twitter:image` tag; X reads `og:image`. Adding `twitter:card` would change how links look on X, so I asked the parent. |
| 9 · App icons | `public/brand/{apple-touch-icon-180,icon-192,icon-maskable-192,icon-maskable-512}.png`, `public/site.webmanifest` | `root.tsx`: `<link rel="apple-touch-icon">` and `<link rel="manifest">`. The manifest lists `icon-192` with purpose `any` and both maskable icons with purpose `maskable`; `display` is `browser`, so no install prompt is implied. The favicons are unchanged. `server.mjs` serves the five files without `noindex`. `tests/seo.test.mjs` checks the head links, the manifest's type and icons, and each icon's size. | — |

The owner still has to confirm the commercial-use check of the Krea plan for assets 2, 7 and 8 (`owner-answers.md`).

**For review: build 8.1** (20 November 2026). Build 7 never went to review. Build 8.1 carries this fix unchanged, together with hero C, asset 3, `twitter:card`, the featured-price hooks and the hub layout-shift fix. Its checks are in `BT-06-B.md` §6–§7.

## 8. Round 6 fixes (20 November 2026, build 9)

R-035 on the hub, boosting list and shop, the hero hand-off (D1 on an invalid climb, goal stars 0) and the mono subset in the service-row counts are in `BT-07-B.md` §1 (fixes 1, 2 and 5). The hero price stays C.
