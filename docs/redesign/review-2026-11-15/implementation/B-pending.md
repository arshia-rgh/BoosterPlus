# Implementer B · pending work for later batches

Decisions and handovers that arrived during BT-05 and belong to later builds. Each item says which build or batch takes it. Sources: the parent's messages of 19 November 2026, `asset-audit.md`, and `owner-answers.md` ("Asset 7 final" and "Picture audit questions").

## Build 7 (19 November 2026): done

Assets 1, 2, 7, 8 and 9 are in build 7 (`BT-05-B.md` §7).

## Build 8 / 8.1 (20 November 2026): done (`BT-06-B.md` §6–§7)

## Build 9 (20 November 2026): done (`BT-07-B.md`)

## Build 10.3 (20 November 2026): done (`BT-08-B.md`)

BT-08, the three settled held items and the eight round-7 fixes.

## Earlier: in source for build 10 (`BT-07-B.md` §4), now built

- The phone boosting band without a strip; the R-037 fixed 24/30 name and 120 px rows; the hub thumbnail beside the h1.
- **BT-08** (customer workspace, orders, order moments, conversation, sell), with A's I-5 parts: `BT-08-B-notes.md`. The R-081 field labels are catalog content, waiting on an owner or staff catalog edit (§4 there).

- **Asset 3, the game thumbnail** (owner: "Approve it", 19 November). The files `public/artwork/game-thumbs/mlbb-thumb-{160x90,320x180}.{avif,webp}` are copied unchanged, and the one path map is `catalog/game-thumbnail.tsx`. They show in three places:
  - the directory row, before the name;
  - the hub, above the title;
  - the header Games menu, as the 64 × 64 centre-square crop.

  A game outside the map keeps its old display. The `game-mlbb-*` files stay on disk. Build 7 still shows the old game art in the Games menu.
- **`twitter:card` set to `summary_large_image`** (parent, 19 November). X takes the image from `og:image`, so no `twitter:image` tag was added.
- **Hero option C** (all five reviewers, 19 November). The hero has the Rank Ladder with ranks only: no steppers, no price element and no money hooks. "Build this climb" carries the rank pair. Still to verify on build 8: "Build this climb" in the first screen at 1440 × 900, 1024 × 768 and 390 × 844.
- **The hub's layout shift (0.023 on build 7).** The offers are now read by the hub's loader on the server and labelled at that read time, so the FAQ never moves (`BT-06-B.md` §3). The build-8 measurement still has to confirm it.
- **Two stale tests fixed:** `tests/server.test.mjs` expected a hashed copy of the hub's retired service scene, and `tests/seo.test.mjs` expected pre-D8 canonicals.
- **OA-1 hooks on the featured prices** (A, threejs round 5 §4.2): `data-money-slot` and `data-money-card` on `p.home-offer-price`. A's home money check fails on build 7 until build 8 carries them.

## Owner decisions from the picture audit (19 November 2026)

1. **Keep the 64 × 64 game art in the header "Games" menu.** This owner decision (A-Q5) overrides R-001 and R-039 for that menu only. No batch removes it, including BT-06's header work.
2. **Package pages and cards ignore pictures bundled under `/catalog-assets/`** (A-Q6), as the shop cards already do. This covers the three generated knight pictures the live MLBB catalog names; the rank emblems show instead. It goes in BT-07, the package batch.
   - Build 6 already removed the second picture inside "What's included" (round-4 fix).
   - The top visual and the package cards still need the `/catalog-assets/` rule.
3. **Retired pictures stay where they are** in the public folders (A-Q2). Nothing is moved or deleted.
4. **Assets 8 and 9** (the social share image and the app icons) have both arrived and are queued for the next build above.

## Other carried items

- **Signed-in header on public pages (threejs round 4, not a FAIL).** On storefront pages with a signed-in customer, the header's chips still widen the action group when they arrive. Reserve the slots there as on workspace pages, in BT-06 (site header, R-038).
- **Review dialog wording (notes, not FAILs).** The configurator review dialog still lists "Region" and "Server / usual play location" as two rows; the card already uses one "Where you play" row.
- **Extra estimate request (uxpro N-1).** On arriving at Details, a second estimate request with the same answers follows the validation.
