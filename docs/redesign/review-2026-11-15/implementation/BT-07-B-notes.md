# BT-07 · Implementer B · notes (source only, not built)

20 November 2026. Following the parent's instruction, the product pages are in source only; nothing is built until the round-6 verdicts on build 8.1 arrive. All checks below ran against the dev server on 5404 (fixture 8175), not a build.

## 1. R items

| R | What changed | Where |
|---|---|---|
| R-063 package page | **Climb packages:** the stage (`AscentStage`, token atlas, poster and endpoints caption) is replaced by the read-only Rank Ladder at the package's two published endpoints. It spans the left column with no frame or caption, and "What's included" follows directly.<br>**Phones:** the read-only ladder now shows the two endpoints as plain From and To rows with the mini track, so phones keep the picture. The interactive ladder is unchanged. | `catalog/package-ladder.tsx/.css` (new), `public.tsx`, `rank-ladder.tsx/.css`, `package-detail.css` (stage rules removed) |
| A-Q6 package art | `packageArt()` ignores pictures under `/catalog-assets/`. It is used by the package cards (BT-06), `PackageVisual` (non-climb packages) and the unavailable-variant branch. | `catalog/package-overview.tsx`, `game-pages.tsx`, `public.tsx` |
| R-066 shop cards | **No "P" mark:** an item with no amount and no picture shows its name in type. The name is drawn from a data attribute, so it isn't repeated as page text.<br>**Cards:** diamond packs stay typographic, passes and bundles show their asset-2 picture, and there is no "For quantity" on cards (the item page keeps it).<br>**Item page:** a "Packs" stepper (the shared `NumberStepper`, moved to `ui/number-stepper.tsx`) appears only when the quantity can change. When it can't, nothing is shown and the total stands. | `shop/artwork.tsx`, `published-price.tsx`, `public.tsx`, `shop-direction.css`, `ui/number-stepper.tsx/.css` |
| R-067 filter options | A failed filter-options read is a quiet note above the filters: "Filters didn't load." with a "Try again" text button. The icon alone is in `--danger`, and the support code is behind a closed "Details". The jade "Retry filter options" primary and the alert are gone. | `shop/public.tsx`, `shop-direction.css` |
| R-068 shop item | **No 3D gem scene and no inspect controls.** The item page shows the item's own art, else its asset-2 picture (the diamond tier, pass or bundle), else the typed amount. The picture fills the 16:10 card aperture with `contain`. `detail-intro.tsx` no longer imports `scenes/item-stage`. | `shop/detail-intro.tsx`, `shop-direction.css` |
| R-069 region notice | The amber caution style (`--warning-bg`, amber hairline) with the icon in amber; champagne is gone from the notice. **Gap:** the spec asks for a 16 px *info* icon, but the Phosphor sprite has no "info" icon, and adding one means downloading the Phosphor source, which needs approval. It keeps `warning-circle` at 16 px. | `shop-direction.css`, `shop.css` |
| R-070 accounts | **Shared art:** the game's shared key art never counts as a listing's screenshot (`ownScreenshots`).<br>**Typographic card:** a listing without its own screenshot gets a typographic card on `surface-2`: the rank emblem at 64 px, taken from the listed rank (so "Mythical Glory 60★" gives Glory), plus tabular hero and skin counts. The counts are drawn from data attributes, so they aren't page text twice, and an accepted record keeps the counts its buyer saw.<br>**Detail page:** without own screenshots or video, it shows the card at 16:10 instead of a gallery, so there is never a "Reviewed screenshot" caption on stand-in art. | `resale/account-type-card.tsx/.css` (new), `account-presentation.tsx` |
| R-071 alert endpoint | The account availability alert reads `GET /api/v1/catalog/games`, not the missing `/api/v1/games`. | `availability/accounts.tsx` |
| R-072 account detail | The purchase summary is kept. "Refresh availability & terms" and "Save to favorites" are text buttons in one row under the primary, with "Ask about this account" (P-3). `FavoriteButton` has a `text` option for this. | `resale/market.tsx`, `orders/favorites.tsx`, `marketplace.css` |
| R-073 news | **Card:** never "Artwork unavailable" and never shared key art. An article with its own image shows it; otherwise, or if the image fails, it is a text-led card: kicker, title, then the date and "N min read" (about 200 words a minute). The figures are mono subset only (`ui/mono-figures.tsx`, shared with home). A text-led lead card keeps the wide column without the empty second row.<br>**Article page:** the caption under the cover is removed. The cover's credit (`asset_source`, a rights field) moves to "Sources & attribution" as "Cover image: …", so the attribution is kept. An article picture that fails leaves nothing behind. | `news/news-card.tsx/.css`, `news/content.tsx`, `ui/mono-figures.tsx` |
| R-074 How it works | **Layout:** the page opens with the same four-step track as home: the shared `site/buying-steps.tsx`, which keeps the `home-steps` classes and A's `data-step-track` hook. Then come two-column rows with 1 px rules and plain paragraphs, no bullets.<br>**Rows:** Paying, Safety, Refunds, Selling. The Refunds row is new; its two sentences are the existing "refunds follow the accepted terms" line moved out of Safety, plus "To ask about a refund, use Help on the order." **Selling** is kept as a fourth row (the spec names three); copy review is open. | `site/how-it-works.tsx`, `public-info.css`, `site/buying-steps.tsx/.css` (from `home/page.tsx`, `home.css`) |

## 2. Retiring the stages (with A)

A agreed on 20 November: both removals are mine, and A touches neither file. A's lifecycle check now also visits the package page and a shop item, and its four hops were checked on the dev server: each page has a `main h1` and a visible link with the right path (boosting → `epic_to_legend` → shop → 55 Diamonds `…0100` → `/terms`).
- **Mine, done in source.** The package page no longer imports `./ascent-stage` or `../scenes/assets`, and the shop item no longer imports `../scenes/item-stage`. On the dev server, neither renders a canvas.
- **Left for A (BT-10).** The scene modules themselves (`scenes/item-stage`, `ascent-stage.tsx`, `ascent-slot.tsx`, `ascent-ends.ts`, the root loader). Also the configurator's `climbHandoff` import from `scenes/ascent-model`, which is why the package page (sharing `public.tsx`) still requests `scenes/ascent-model.ts` in dev. It holds no renderer; whether it counts as scene code is A's call.

## 3. Checks (source, dev server)

- **Code checks:** typecheck, ESLint, Stylelint and Prettier are clean. `npm test` (coverage gate): 381 files, 2,863 tests, all passed.
- **New tests:**
  - `account-type-card.test.tsx`: stand-in art isn't a screenshot; the card and detail show the typographic card with the emblem and counts.
  - `news-card.test.tsx`: the text-led card, image failure, read time.
  - `boost-journey`: the package ladder at fixed endpoints, no stage, phone rows.
  - `browse.test`: the quiet filter error.
  - `public-information.test`: the track, then four rows, no bullets.
- **Tests updated:**
  - `artwork.test`: the name tile and the fallback after a failed picture.
  - `purchase.test`: "Packs" only when choosable; with stock 1 there's no control.
  - `published-price.test`: no "For quantity" on cards.
  - `account-presentation.test`: the typographic card.
  - `rank-goal-fields.test`: unchanged.
- **Dev server, 1440 and 390** (screens in `BT-07-B/`; `v2-*` after the news and shop-item fixes): package, shop list, pass and 275 Diamonds items, accounts, account detail, news, article and How it works. None scrolls sideways, has a canvas, shows "Artwork unavailable" or a "P" mark, or shows "For quantity" on a card. The package ladder fills the left column, and phones show the From and To rows.

## 4. Open

- **R-069:** the 16 px info icon needs Phosphor's "info" added to the sprite, which means downloading the Phosphor source (approval needed); `warning-circle` stays for now.
- **R-074 copy:** the new Refunds row's wording, and whether Selling stays as a fourth row.
- **R-066 "Packs" label:** the stepper's guidance reads "1–2 packs · N in stock". Supplier items whose minimum is fractional (fixture 0.5) are priced as published, and their item page still shows "For quantity 0.5".
- **The account fixture** serves one painting for every listing's own images; per the register, that is fixture data.
