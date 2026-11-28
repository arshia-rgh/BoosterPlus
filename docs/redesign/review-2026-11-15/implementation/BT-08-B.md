# BT-08 · Implementer B · Customer workspace, orders, order moments, conversation and sell, with the round-7 fixes

20 November 2026, **build 10.3**. Build 10 was replaced twice before review: 10.1 fixed a broken order link and 10.2–10.3 fixed the shop's layout shift (both in §4).

**Build 10 carries:**
- BT-08 (`BT-08-B-notes.md` §1; the I-5 split with A is in its §2);
- the three held items settled after round 6 (`BT-07-B.md` §4);
- A's money-check fix;
- the eight round-7 fixes below.

**Servers:**
- previews: 5401 storefront, 5402 admin and 5403 booster, on fixture 8175;
- 5407: the same storefront build on my `MOCK_MOMENTS=1` fixture copy (8176), so the order moments play.

## 1. Round-7 fixes

| # | Finding (round 7) | Fix | Where |
|---|---|---|---|
| 1 | **BT-06 featured card rhythm** (impeccable): in the game shell, cards were 354 px tall against home's 165 px, because of user-agent `h3` and `p` margins and the shell's 1.7 paragraph leading. | The card owns its rhythm. `.home-offer > :is(h3, p)` has no margins, and its paragraphs use 1.55 leading. The note sits 16 px under the row everywhere, home included.<br>Measured at 1440: home 165 px, hub 217 px. The 52 px difference is the hub's extra detail line plus one 8 px gap, so the rhythm is the same. At 390: 131 and 161 px. | `catalog/featured-row.css` |
| 2 | **BT-06 game bar, first Tab** (impeccable): `scrollIntoView` on the current bar item moved the sequential focus start, so the first Tab skipped the skip link and the header. | The bar scrolls its own scroller, and only when it overflows, centring the current item with `scrollTo`. A test checks that `scrollIntoView` is never called. | `catalog/game-shell.tsx` |
| 3 | **BT-06 `/games` Shop count arrives late** (unslop). | The `/games` loader reads each listed game's figures on the server (`loadFigureSeeds`, with a 1.5 s limit). "10+ items" is in the first HTML; a slow or failed read keeps the client read. | `routes/games.tsx`, `catalog/discovery-loader.server.ts`, `game-pages.tsx`, `game-cards.tsx` |
| 4 | **BT-07 stray "· PLAYORA" caption** (taste, uxpro, impeccable, threejs). | An article picture is now one figure, and only when the picture is there. A missing or failed picture removes the whole figure, caption included, with the failure caught before hydration too (`useImageFailureRef`). A caption is "text · source", with the separator only when both exist. The gallery and video branches follow the same rule, and a gallery with no picture renders nothing. The credit stays in "Sources & attribution". | `news/content.tsx` |
| 5 | **BT-07 shop and accounts lists shift on load** (uxpro, impeccable, threejs). | **Featured offers:** every game list page now gets them in the first HTML. The game layout's loader reads them; the hub keeps its own read, detail pages read none, and the shop and accounts routes, which reuse the hub's loader, read them only once.<br>**Accounts list:** its first page is read on the server for `/accounts` and `/games/:slug/accounts` (`loadListingsSeed`). It uses the same query as the client (`resale/market-query.ts`), so the seed is taken.<br>**Shop list (10.2–10.3):**<ul><li>The first products are waited for up to 1.5 s (a slower read still streams behind the skeleton).</li><li>Products already read render outside the Suspense boundary. Inside it, React 19's server renderer outlined the roughly 15 KB grid behind its one-row skeleton even when it was ready, then swapped it in after first paint.</li></ul> | `routes/game-shell.tsx`, `routes/game.tsx`, `routes/accounts.tsx`, `routes/game-accounts.tsx`, `routes/game-shop.tsx`, `shop/public.tsx`, `resale/market.tsx`, `listings-loader.server.ts` |
| 6 | **BT-07 package ladder at 1024–1280** (taste, impeccable): stops 58–69 px apart, colliding names. | The read-only ladder is a size container. Under 792 px it shows the From and To rows with the mini track (the phone parts) instead of the ten-stop track.<br>**Why 792 px:** D2's 84 px pitch needs that width, since the pitch is about (width − 36) / 9.<br>**What this means:** the package column is 747 px at every desktop width, so the package page now shows the rows at all widths. The track at 79 px, as before, would break D2. In that column the rows use 56 px emblems in 72 px rows. The order record's status card shows the track only when it is wide enough (about 1200 and up).<br>**Also, from unslop's notes:** read-only rows have no field stroke, and an endpoint label never breaks between rank and stars. | `catalog/package-ladder.css`, `rank-ladder.css` |
| 7 | **BT-07 failed account screenshot shows the "P" tile** (taste, uxpro). | A screenshot that fails, before or after hydration, counts as no screenshot.<br>**Card:** shows the typographic card.<br>**Detail gallery:** drops a failed screenshot: its frame, its "Reviewed screenshot N of M" label, its thumbnail and its viewer item. The rest are renumbered, and with none left the typographic card takes its place.<br>**Staff preview:** keeps its own placeholder. | `resale/gallery.tsx`, `account-presentation.tsx` |
| 8 | **BT-07 account-detail secondary actions** (unslop, impeccable). | Refresh, Save and Ask are one group of the same text button: 16 px jade, 44 px tall, no inline padding, a 24 px gap. "Ask" comes last and wraps first. In a column too narrow for all three (under 430 px: phones and the 1024–1150 desktop column) the group stacks, left-aligned, so no action is left alone on a second line. Measured: one row at 768; Refresh and Save on one row, then Ask, at 1440; stacked at 1024 and 390. | `resale/marketplace.css`, `market.tsx` |

## 2. Content item for staff or the owner: sell form labels (R-081)

The R-081 labels and help text are authored in the MLBB catalog's intake, not in code, so they change through the catalog editor with a new catalog version. We don't edit the catalog.

| Intake field | Now | Agreed |
|---|---|---|
| `attribute_1` | "Hero", help "How many heroes you have" | "Heroes owned" |
| `attribute_2` | help "what is your account highest rank" | help "What is your account's highest rank?" (sentence case) |
| `attribute_3` | "Skin " (trailing space), help "How many skins you have" | "Skins owned" |
| `attribute_5` | "Matches", help "All your rank matches" | "Ranked matches played" |

**Already in code:**
- the "· 1" after these labels is gone: an authored unit that is only a number isn't shown;
- numeric inputs are 12ch wide;
- validation focuses the first wrong field, with one message per field and a count only at four or more.

## 3. Tests

**New for round 7:**
- the game bar never calls `scrollIntoView`;
- the `/games` count is there from the first render, with no request;
- the loaders read featured offers once, where each page shows them;
- the market loader reads the first page;
- an image block with no picture leaves nothing, and a caption has no leading "·";
- a failed account card screenshot shows the typographic card;
- the gallery drops failed screenshots (also before hydration), renumbers the rest and shows the fallback.

**Updated:**
- `product-loader`: the layout reads no offers on detail pages;
- `catalog` routes;
- `resale` routes: the market renders in a data router.

**BT-08 tests:** see `BT-08-B-notes.md` §3.

**Before the build:**
- typecheck, ESLint (with Stylelint) and Prettier are clean;
- Vitest with coverage: 385 files / 2,909 tests. The first run missed the route-coverage gate; the new route-loader cases fixed it.

## 4. Builds 10 to 10.3, and §4 on 10.3

**Build 10 → 10.1: a broken order link (found by A's lifecycle order hops).**
- **What happened:** clicking an order card in the browser landed on `/orders/:id.data/progress` with an error.
- **Cause:** the card linked to `?section=progress`. The order loader's redirect built its target from React Router's data path (`/orders/:id.data`). A cold load was fine.
- **Fix:**
  - order links use the section path (`/orders/:id/progress`; Overview is `/orders/:id`);
  - the loader strips a trailing `.data` before redirecting, so old `?section=` links work too (new route test).

**10.1 → 10.3: the shop list still shifted** (0.086 at 1440, 0.037 at 1280). See row 5. On 10.3 it is 0 at every width.

**Gate on 10.3:** typecheck, ESLint (with Stylelint) and Prettier clean; Vitest with coverage 385 files / 2,911 tests. Evidence is in `BT-08-B/checks/build10.3/` (`pre-exits.txt`, `exits.txt`). Builds 10 and 10.1 have their own folders, plus the stopped build-10 §4 run.

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0; admin and booster have no scene code |
| 6 | Server tests / SEO | Exit 0 / exit 0 |
| 7 | Budget: home | Home JS 4,548 / 12,288; home CSS 1,023 / 8,192; shared CSS 8,670 / 9,216 |
| 8–9 | Budgets: experience, scenes `--boundary` | Exit 0. `playora.moment.` appears in no admin or booster file (grep, 0 files). |
| 10 | Lifecycle (A's script, with the signed-in order hops) | **PASS.** No scene chunk across 3 rounds; 0 canvases. |
| 11 | Money (A's script, featured rows including accounts, and the order amounts) | **PASS.** "Paid USD 48.00 from your wallet" shows 0 changed frames. On the 8175 fixture no moment qualifies (24-hour window), so the fills were checked by A on 5407. |
| 12 | Measurement | Exit 0; liveness passed before and after. Scene transfer is 0 on every route and profile. **CLS:** 0 on cold loads. Warm loads show 0.001 (0.004 on phones) on every route, identical in build 9's run, so it is not new. |
| 13 | Hub CLS | 0 at 1440 × 900, at 1× and 2× (two runs each) |
| 14 | CLS on the reviewers' routes (new) | **0 at 1440, 1280, 1024, 768 and 390, two loads each,** on `/`, `/games`, the hub, the boosting list, shop, both accounts lists, the package, news, the article, the account detail and How it works |

**A's runs on 10.3** (`BT-08-A.md`, "Build 10.3"; on 5407 with the moments fixture):
- liveness 4/4 before and after, with the same build fingerprint;
- lifecycle PASS: 15 cold routes and 3 rounds of click hops, 8 public and 7 signed-in;
- money PASS: the payment fill plays with its amount in view and 0 changed frames, and every featured row, including the shop and accounts, shows 0 changed frames;
- count-up tests: all fail as intended, including the new order and `featured0` tests.
