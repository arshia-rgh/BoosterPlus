# BT-05 · Implementer B · working notes (source only, not built)

> Superseded by `BT-05-B.md`. Kept as the first working record (before option A was confirmed and the hero steppers were added).

16 November 2026. BT-05 (home page) is in source and checked on my dev server (5404) and in Vitest. It is not built: the parent asked for no build until the round's verdicts. This file becomes `BT-05-B.md` after the next build and the §4 run. The same build also carries the "Preparing your form…" fix from `BT-03-B.md` §8.2.

## Open: one question to the parent

The hero price (D5 and the C-1 start state) hits a hard constraint. The estimate endpoint validates every required estimate-stage field (`backend/internal/catalog/answers.go`, `ValidateAnswers`). For the MLBB custom boost those include:
- current stars (PR-3: empty and required);
- region and server;
- earliest and latest completion hours, none of which has a default.

Under the plan's rule ("no request until every input the estimate requires holds a valid value"), a hero showing only the ladder can never get a price for MLBB. I asked the parent to choose:
- **A**, recommended and built: a price only when the hero can satisfy every required input from catalog defaults; otherwise no price row at all.
- **B**: add "Where you play" and the hours to the hero.
- **C**: drop the price element altogether.

The code is generic. `heroClimbFor()` sets `priced` per catalog, so a game whose other required inputs all have defaults does get a price in the hero after the visitor's own change (400 ms rest, the API figure, `[data-money]`). With the fixture catalog the hero shows no price and sends no estimate request.

## What changed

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
- **Hero data.** The home loader (`routes/home.tsx`) loads the lead game's release on the server and cuts it to the climb with `heroClimbFor()` (`home/hero-climb.ts`): the four rank fields, the progression rule and the `ranks` option list. This adds a few KB to the HTML, not the whole catalog. The hero component (`home/hero-ladder.tsx`) reads the climb itself, so home doesn't load the configurator's field module.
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
- **For A (OA-1 hooks).**
  - Hero money: `.home-hero-estimate [data-money]`, present only once the API answered for the visitor's pair.
  - Configurator money: `[data-money]` on the summary card figure (`price-estimate.tsx`) and on the sale price block, as well as the bar.
  - `/` has no stage; the hub and the boosting list keep theirs until BT-06.
- **LCP.** The h1 is the largest paint. The rank sprite carries `fetchpriority="low"` (one shared file).

## Files (B)

- **New:** `app/home/hero-climb.ts` (+ test), `app/home/hero-ladder.tsx`, `app/home/live-games.ts`, `app/catalog/climb-choice.ts`.
- **Changed:** `app/home/page.tsx`, `home.css`, `featured.tsx`, `page.test.tsx`; `app/routes/home.tsx`; `app/catalog/public.tsx`, `price-estimate.tsx`, `rank-emblem.tsx` (`fetchPriority`), `dynamic-form.tsx` (+ test: "Preparing your form…" is `sr-only`); `tests/server.test.mjs` (the immutable-asset check no longer expects the home sell picture).
- **Kept on disk, now unimported by home:** `story.tsx`, `story.css`, `home/scenes/*`, `service-artwork.tsx`, `service-symbol.tsx`, `introductions.ts`.

## Checks so far (source)

- Typecheck, ESLint and Stylelint are clean on the changed files.
- Vitest `app/home` passes (8 files, 59 tests). New tests: the hero model, the hand-off, the example start with no request, the section order, the service rows and counts, the 24/7 line, and the text-only sell section.
- Dev server, at 1440, 1024, 768 and 390:
  - the sections are in order;
  - no canvas, story or scene requests;
  - no sideways scroll;
  - zero estimate POSTs on load;
  - the hand-off works for the example and for a changed goal.

## Not done yet

- The parent's answer on the hero price (A / B / C).
- A's money and lifecycle retargets (asked; A was mid-turn).
- The build, §4 and the server tests: `server.test.mjs` needs a build.
- **Known e2e drift:** `tests/e2e/home.spec.ts` and the other persisted-backend specs still describe the old hero and story. They need the TiDB stack and are not in §4; release-readiness review §10 already lists them as outdated.
- **Footer:** it still has the "Animated scenes" control. That is BT-10a, not home.
