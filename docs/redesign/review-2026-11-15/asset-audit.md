# Picture audit

Design review of PLAYORA, audit of 19 November 2026.

This page lists every picture a PLAYORA page can show, says what happens to each one under the agreed redesign, and asks for new pictures only where one clearly improves the product within the agreed rules.

**Sources read:** `register.md` (§4, R-001, R-002, R-010, R-034, R-037, R-039, R-040, R-063, R-066, R-068, R-070, R-073, R-079, §8.12–8.13), `owner-answers.md`, `assets.md`, `asset-prompts.md` and `implementation-plan.md` (BT-02 to BT-10, §7.2).

**State audited:** the working tree on 19 November 2026, with batches BT-01 to BT-05 implemented and uncommitted. So the sign-in art (BT-02) and the home page art (BT-05) are already unimported, while the hub, boosting list, shop item and order moments (BT-06 to BT-10) still show their current art.

**How sizes were measured:** `sips -g pixelWidth -g pixelHeight` and `stat -f %z` on each file; `file` for the favicon. SVG sizes are their viewBox. No browser was opened and no file other than this one was changed.

**The agreed rules this audit applies:**
- No generated fantasy scenery, characters or backdrops anywhere (R-001, §4.7).
- Pictures show the product: rank emblems, item renders, seller screenshots and real UI.
- The game's licensed key art appears only as a thumbnail of at most 160 × 90, on `/games` rows and beside the hub title (R-001, R-039).
- No violet. No jade rim on pictures (R-002).
- Every card works without a picture (R-034, R-066, R-070, R-073).
- Retired files stay on disk, unimported (OA-4).

## 1. Inventory

### 1.1 Counts

| Status | Files | Where |
|---|---|---|
| **Kept** | 19 | brand marks, favicon set, UI icon sprite, Google sign-in mark, region flags |
| **Retired by a batch** | 650 | 63 in `public/`, 24 in `app/`, 563 in `preview-public/` |
| **Replaced by asset 1** (rank emblems) | 24 | rank PNGs and sprites, and the Boosting service pictures, whose card now shows the emblem pair |
| **Replaced by asset 2** (shop items) | 48 | the Shop service pictures and the 36 crystal posters of the shop item scene |
| **Replaced by asset 3** (key-art thumbnail) | 6 | the MLBB "key art" files, in their game-identity role |
| **Replaced by asset 7** (Accounts card) | 12 | the Accounts service pictures |
| **Needs a new asset** | 1 | the social share image (request 8) |
| **Total** | **760** | 116 in `public/`, 45 in `app/`, 599 in `preview-public/` |

Request 9 (app icons) adds missing files and replaces none, so it is not in these counts.

**Not counted:** test fixtures (`tests/fixtures/**`, which no real page shows); fonts; and pictures that are data rather than repository files. Those data pictures all stay:
- staff-uploaded shop product art and news article images;
- seller screenshots and videos on account listings;
- the payment address QR (`app/payments/deposit-instructions.tsx`, a PNG data URL from the API);
- the authenticator QR (`app/identity/mfa-setup.tsx`, a backend PNG);
- inline SVG drawn in code, such as the "Global" region globe, status dots and the ladder lines.

**Everything in `public/` and `preview-public/` ships.** `public/` is copied into the storefront and admin builds. `scripts/copy-preview-assets.mjs` copies `preview-public/` into the storefront build. So every retired file there stays reachable by URL even when no page imports it. See owner question Q2.

### 1.2 `frontend/public/`

| Path (`frontend/public/…`) | Pixels | Bytes | Where it is shown now (route · component · state) | Status |
|---|---|---|---|---|
| `favicon.ico` | 16, 32 and 48 (3 PNG icons) | 3,030 | Browser tab and search-result favicon on every storefront page (`app/root.tsx` `<link rel="icon">`) | **Kept** |
| `brand/playora-icon-96.png` | 96 × 96, alpha | 2,723 | Storefront favicon PNG (`app/root.tsx`); stable public path in `server.mjs` | **Kept** |
| `brand/playora-logo-512.png` | 512 × 512, alpha | 14,862 | schema.org Organization logo for search engines (`app/brand/identity.tsx`, on `/` when a share origin is set) | **Kept** |
| `brand/playora-symbol.svg` | 104 × 104 (vector) | 286 | Admin and booster favicon (`admin-app/root.tsx`, `booster-app/root.tsx`); the mark on all three sign-in cards (`app/identity/sign-in-layout.tsx`); the full-page loader (`app/ui/loading.tsx`) | **Kept**. Its use as a card placeholder is retired (see the `app/ui/primitives` row) |
| `brand/playora-dark.svg` | 551 × 104 (vector) | 938 | Stable public URL only; pages use the imported copy in `app/brand/logo/` | **Kept** |
| `brand/playora-light.svg` | 551 × 104 (vector) | 938 | `BrandLogo tone="light"`; no current caller | **Kept** (brand master) |
| `brand/playora-mono.svg` | 551 × 104 (vector) | 938 | `BrandLogo tone="mono"`; no current caller | **Kept** (brand master) |
| `brand/google-signin.png` | 200 × 204, alpha | 33,661 | Google "G" on "Continue with Google", shown at 20 × 20 on `/login`, `/admin/login` and `/booster/login` (`app/identity/identity.tsx`) | **Kept**. It is sharp but 33 KB for a 20 px mark; Google's official SVG would be about 1 KB. It is Google's mark, so it is not generated; the owner may supply the official SVG |
| `brand/playora-share.jpg` | 1200 × 675 | 423,850 | `og:image` for `/`: the link preview in chat and social apps (`app/brand/share.ts` via `app/routes/home.tsx`) | **Needs a new asset: request 8.** It is a generated fantasy temple with three characters (`og:image:alt` names them as Miya, Illidan and Ahri; Illidan is Blizzard's and Ahri is Riot's) and violet tones. It is not the 1.91 : 1 share ratio, and it is 424 KB |
| `region-flags/br.svg`, `id.svg`, `my.svg`, `ph.svg`, `ru.svg`, `sg.svg`, `tr.svg`, `us.svg` | 640 × 480 (vector) | 7,167 · 178 · 1,378 · 1,382 · 225 · 889 · 549 · 648 | Region badge on shop cards and the shop item page, 16–20 px (`app/shop/region-badge.tsx`); a flag that fails to load is hidden (R-030) | **Kept**. Vector, crisp at any size, MIT (`region-flags/LICENSE.txt`) |
| `artwork/mlbb-ranks/warrior.png`, `elite.png`, `master.png`, `grandmaster.png`, `honor.png`, `glory.png`, `immortal.png` | 400 × 400 each, alpha | 164,373 · 181,499 · 196,870 · 180,295 · 207,813 · 194,171 · 218,422 | Not shown by any page. These are the sources of the sprite and the route-A2 inputs of asset 1 | **Replaced by asset 1** |
| `artwork/mlbb-ranks/epic.png`, `legend.png`, `mythic.png` | 192 × 192 each, alpha | 72,621 · 64,548 · 65,592 | As above | **Replaced by asset 1** |
| `artwork/mlbb-ranks/ranks-176-v1.webp` | 1760 × 176 (ten 176 px cells), alpha | 91,318 | Every rank emblem, through `app/catalog/rank-emblem.tsx` (`rankSprite`): the configurator Goal ladder, the home hero ladder, package rank pairs, boosting list cards, purchase review, order recaps and booster cards | **Replaced by asset 1** (`ranks-128` and `ranks-256`; the one path map in `rank-emblem.tsx`, §7.2) |
| `artwork/scenes/ranks-128-tokens.webp` | 1280 × 128, alpha | 44,414 | Token atlas for the scenes (`app/scenes/assets.ts` `tokenAtlas()`): the boosting list Climb preview aside (`AscentStage`), and the payment and completed order moments | **Replaced by asset 1**. Its scenes retire in BT-06 (R-040), BT-08 (R-079) and BT-10a (R-018) |
| `artwork/mlbb-services/boost-v1-480.jpg`, `-960.jpg` | 480 × 320 · 960 × 640 | 79,007 · 268,315 | Fallback URL of the hub service card thumbnails (`app/catalog/service-scene.tsx`, `/games/mobile-legends`); pages use the `app/catalog/scenes` copy | **Replaced by asset 1**: the Boosting card shows the 2D emblem pair (R-034). The painting retires in BT-06 (R-039) |
| `artwork/mlbb-services/shop-v1-480.jpg`, `-960.jpg` | 480 × 320 · 960 × 640 | 79,888 · 257,727 | As above, Shop card | **Replaced by asset 2**: an item render on the Shop card (R-034). Retires in BT-06 (R-039) |
| `artwork/mlbb-services/accounts-v1-480.jpg`, `-960.jpg` | 480 × 320 · 960 × 640 | 84,220 · 276,665 | As above, Accounts card | **Replaced by asset 7**. Retires in BT-06 (R-039) |
| `artwork/mlbb-services/news-v1-480.jpg`, `-960.jpg` | 480 × 320 · 960 × 640 | 78,621 · 275,939 | As above, News card | **Retired by BT-06** (R-039, R-034: News is a typographic card) |
| `artwork/service-scenes/boost-v1-128/480/800/1200.webp` | 128 × 80 · 480 × 300 · 800 × 500 · 1200 × 750 | 4,548 · 48,162 · 114,366 · 217,854 | 480 w: the hub portal hover preview (`app/scenes/assets.ts`). The other widths: the former home service explorer, unimported since BT-05 | **Replaced by asset 1** (emblem pair). Retires in BT-05 (home) and BT-06 (hub, R-034) |
| `artwork/service-scenes/shop-v1-128/480/800/1200.webp` | as above | 4,650 · 44,578 · 103,022 · 193,450 | As above | **Replaced by asset 2**. Retires in BT-05 and BT-06 (R-034) |
| `artwork/service-scenes/accounts-v1-128/480/800/1200.webp` | as above | 4,424 · 48,138 · 120,294 · 233,760 | As above | **Replaced by asset 7**. Retires in BT-05 and BT-06 (R-034) |
| `artwork/service-scenes/news-v1-128/480/800/1200.webp` | as above | 4,574 · 48,534 · 110,510 · 202,748 | As above | **Retired by BT-05 and BT-06** (R-034) |
| `artwork/service-scenes/payment-v1-128/480/800/1200.webp` | as above | 3,800 · 31,554 · 64,660 · 111,936 | The former home "Crypto payment" panel; shown nowhere since BT-05 | **Retired by BT-05** (R-020, R-034) |
| `artwork/scenes/plate-mlbb-960.avif` | 960 × 640 | 51,502 | Light-tier valley plate registered for the order moments (`app/scenes/assets.ts`) | **Retired by BT-08** (R-079) and BT-10a (R-018) |
| `artwork/scenes/plate-mlbb-480.avif` | 480 × 320 | 17,335 | Registered; no scene uses it since the valley revision | **Retired by BT-10a** (R-018) |
| `artwork/ascension-1536.jpg`, `ascension-768.jpg` | 1536 × 1024 · 768 × 512 | 368,431 · 100,376 | Nowhere since BT-05. The admin site-content editor still offers "Hero artwork: PLAYORA artwork" (`app/site/content-fields.tsx`), which now has no effect | **Retired by BT-05** (R-001, R-032). The obsolete editor option belongs to BT-09 (R-084) |
| `artwork/sign-in-gate-carved-1000.jpg`, `-1672.jpg` | 1000 × 562 · 1672 × 941 | 188,260 · 454,255 | Nowhere since BT-02 (the castle gate with "PLAYORA" carved in) | **Retired by BT-02** (R-010) |
| `artwork/sign-in-journey-768.jpg`, `-1280.jpg` | 614 × 768 · 1024 × 1280 | 110,614 · 304,067 | Nowhere since BT-02 | **Retired by BT-02** (R-010) |
| `artwork/sign-in-journey-wide-1000.jpg`, `-1672.jpg` | 1000 × 562 · 1672 × 941 | 172,310 · 446,372 | Nowhere since BT-02 | **Retired by BT-02** (R-010) |
| `catalog-assets/game-mlbb-1536.{avif,jpg,webp}` | 1536 × 1024 | 135,672 · 382,748 · 156,620 | The MLBB configuration's `asset`. It shows as the hub hero aperture on every `/games/mobile-legends/*` page (`app/catalog/game-shell.tsx` via `GameArtSources`). It is also the Full-tier plate key in the scene manifest, and the fallback picture of boosting package cards (`app/catalog/public.tsx`, `pack.asset \|\| config.asset`) | **Replaced by asset 3**, as the game's identity picture. Its other uses retire in BT-06 (R-039, R-040) and BT-07 (R-070). **This is a generated painting, not Moonton key art** (`docs/redesign/design/assets/game-art-manifest.json`: "Built-in image_gen"). See Q3 |
| `catalog-assets/game-mlbb-640.{avif,jpg,webp}` | 640 × 426 | 30,135 · 78,875 · 34,556 | The games directory card (`app/catalog/game-cards.tsx`, `/games`); the 64 × 64 square thumbnail in the header "Games ▾" menu (`app/ui/site-chrome.tsx` `GameThumb`); the phone variant of the hub hero | **Replaced by asset 3**. The card retires in BT-06 (R-037); the menu thumbnail is Q5 |
| `catalog-assets/game-dota-1536.{avif,jpg,webp}` | 1536 × 908 (avif), 1536 × 909 | 46,647 · 191,751 · 64,208 | "Coming later" card on `/games` (`game-cards.tsx`); hero aperture on the unavailable placeholder page `/games/dota-2` | **Retired by BT-06** (R-037: coming games become a plain text list; R-039). Valve's art, fetched from Steam's CDN, with no recorded licence (Q2) |
| `catalog-assets/game-dota-640.{avif,jpg,webp}` | 640 × 379 | 18,013 · 50,972 · 20,196 | As above | **Retired by BT-06** (R-037) |
| `catalog-assets/game-lol-1536.{avif,jpg,webp}` | 1536 × 906 | 65,490 · 235,384 · 81,180 | As above, League of Legends (Riot's Ahri splash art) | **Retired by BT-06** (R-037). Q2 |
| `catalog-assets/game-lol-640.{avif,jpg,webp}` | 640 × 377 | 21,358 · 60,404 · 24,328 | As above | **Retired by BT-06** (R-037) |
| `catalog-assets/game-valorant-1536.{png,webp}` | 1536 × 531 | 261,411 · 19,690 | As above, VALORANT (Riot's art) | **Retired by BT-06** (R-037). Q2 |
| `catalog-assets/game-valorant-640.{png,webp}` | 640 × 221 | 61,189 · 6,388 | As above | **Retired by BT-06** (R-037) |
| `catalog-assets/game-wildrift-1536.{avif,jpg,webp}` | 1536 × 864 | 70,444 · 249,895 · 87,914 | As above, Wild Rift (Riot's art) | **Retired by BT-06** (R-037). Q2 |
| `catalog-assets/game-wildrift-640.{avif,jpg,webp}` | 640 × 360 | 27,004 · 70,392 · 30,862 | As above | **Retired by BT-06** (R-037) |
| `catalog-assets/game-wow-1536.{avif,jpg,webp}` | 1536 × 744 | 28,508 · 105,016 · 34,574 | As above, World of Warcraft (Blizzard's art) | **Retired by BT-06** (R-037). Q2 |
| `catalog-assets/game-wow-640.{avif,jpg,webp}` | 640 × 310 | 7,931 · 24,296 · 8,896 | As above | **Retired by BT-06** (R-037) |
| `catalog-assets/game-placeholder.svg` | 640 × 360 (vector) | 494 | The default `asset` of a new game configuration (`app/catalog/model.ts`, backend migrations 000005 and 000039). It shows in the admin catalog editor, and publicly only if a game is published without its own art. Its colours (lime `#c9fb62`, olive) are off-palette | **Retired by BT-06** (R-037, R-039). The thumbnail slot is hidden for any game not in the asset-3 map (§7.2), so it never reaches a public page. It stays as a data default |
| `catalog-assets/mlbb-legend-climb.webp`, `mlbb-mythic-climb.webp`, `mlbb-honor-climb.webp` | 800 × 800 each | 125,752 · 157,286 · 163,734 | Package `asset` values in the MLBB catalog (the fixture `tests/fixtures/mlbb-catalog/configuration.json` and `docs/catalog/MLBB_PREPARED_DRAFT.json`; the live catalog was not checked). They show on boosting list package cards (`app/catalog/public.tsx`) and the package page (`app/catalog/package-overview.tsx`). Generated knights on a fantasy stair | **Retired by BT-06** (R-040: package cards show 2D rank pairs) **and BT-07** (R-063). The catalog data still names them: Q6 |
| `characters/ahri-768.jpg`, `illidan-768.jpg`, `iori-768.jpg`, `miya-768.jpg` | 768 × 1152 each | 188,242 · 237,945 · 123,645 · 200,155 | Nowhere: the HF04 fighting-spirit scene (`app/home/scene-catalog.ts`) has been unimported since the 3D work. Still published | **Retired** (already unimported; the R-001 sweep in BT-10a). Riot's and Blizzard's characters: Q2 |
| `characters/ahri-tail-field.svg`, `illidan-wing-field.svg`, `miya-breath-field.svg`, `miya-hair-field.svg` | 1024 × 1536 (miya-breath 1088 × 1568), vector | 659 · 657 · 808 · 480 | Motion fields of the same retired scene | **Retired** (R-001, BT-10a) |
| `scenes/ahri.jpg`, `illidan.jpg`, `miya.jpg` | 1024 × 682 each | 104,946 · 95,128 · 121,709 | Backgrounds of the same retired scene | **Retired** (R-001, BT-10a). Q2 |

### 1.3 `frontend/app/` (bundled, content-hashed imports)

`app/build-image-copies.test.ts` pins four of these folders as byte-identical copies of their `public/` originals (20, 8, 2 and 1 files).

| Path (`frontend/app/…`) | Pixels | Bytes | Where it is shown now | Status |
|---|---|---|---|---|
| `brand/logo/playora-dark.svg` | 551 × 104 (vector) | 938 | Wordmark in the storefront header and footer (`app/ui/site-chrome.tsx` `BrandLogo`) and the admin shell (`app/admin/shell.tsx`) | **Kept** |
| `ui/primitives/playora-symbol.svg` | 104 × 104 (vector) | 286 | Header symbol (`site-chrome.tsx`). Also the 30%-opacity "P" placeholder painted by CSS in `.card-art-fallback` (shop cards with no amount, `app/ui/immersive-card.css`), `.shop-artwork-unavailable`, `.account-image-placeholder` and `.gallery-thumbnail-fallback` (`app/resale/account-direction.css`) | **Kept** as the symbol. **Its placeholder use is retired by BT-07** (R-066 "never the P logo"; R-070 typographic account card; R-073) |
| `ui/icons.svg` | sprite of 65 symbols | 22,100 | Every UI icon in the three apps (`app/ui/icon.tsx`) | **Kept** |
| `catalog/scenes/boost-v1-480.jpg`, `-960.jpg` | 480 × 320 · 960 × 640 | 79,007 · 268,315 | Hub "Choose a service" Boosting card (`app/catalog/service-scene.tsx` in `app/catalog/public.tsx`, `/games/mobile-legends`) | **Replaced by asset 1** (emblem pair). Retires in BT-06 (R-039) |
| `catalog/scenes/shop-v1-480.jpg`, `-960.jpg` | as above | 79,888 · 257,727 | Hub Shop card | **Replaced by asset 2**. Retires in BT-06 (R-039) |
| `catalog/scenes/accounts-v1-480.jpg`, `-960.jpg` | as above | 84,220 · 276,665 | Hub Accounts card | **Replaced by asset 7**. Retires in BT-06 (R-039) |
| `catalog/scenes/news-v1-480.jpg`, `-960.jpg` | as above | 78,621 · 275,939 | Hub News card | **Retired by BT-06** (R-039) |
| `home/scenes/boost-v1-{128,480,800,1200}.webp` | 128 × 80 · 480 × 300 · 800 × 500 · 1200 × 750 | 4,548 · 48,162 · 114,366 · 217,854 | Nowhere: `app/home/service-artwork.tsx` has been unimported since BT-05 | **Replaced by asset 1**. Retired by BT-05 (R-034) |
| `home/scenes/shop-v1-{128,480,800,1200}.webp` | as above | 4,650 · 44,578 · 103,022 · 193,450 | Nowhere since BT-05 | **Replaced by asset 2**. Retired by BT-05 (R-034) |
| `home/scenes/accounts-v1-{128,480,800,1200}.webp` | as above | 4,424 · 48,138 · 120,294 · 233,760 | Nowhere since BT-05 | **Replaced by asset 7**. Retired by BT-05 (R-034) |
| `home/scenes/news-v1-{128,480,800,1200}.webp` | as above | 4,574 · 48,534 · 110,510 · 202,748 | Nowhere since BT-05 | **Retired by BT-05** (R-034) |
| `home/scenes/payment-v1-{128,480,800,1200}.webp` | as above | 3,800 · 31,554 · 64,660 · 111,936 | Nowhere since BT-05 | **Retired by BT-05** (R-020, R-034) |
| `home/artwork/portal-960.{avif,jpg,webp}` | 960 × 644 | 18,038 · 84,955 · 24,182 | Nowhere: the former home portal hero | **Retired by BT-05** (R-032, R-034) |
| `home/artwork/portal-1264.{avif,jpg,webp}` | 1264 × 848 | 29,137 · 119,990 · 41,574 | Nowhere | **Retired by BT-05** (R-032, R-034) |
| `home/artwork/horizon-960.webp`, `horizon-1800.webp` | 960 × 320 · 1800 × 600 | 25,932 · 61,876 | Nowhere: the former home band | **Retired by BT-05** (R-001, R-020) |
| `catalog/artwork/moonlit-rain-480/800/1200.webp` | 480 × 270 · 800 × 450 · 1200 × 675 | 11,536 · 27,076 · 55,610 | Nowhere: the Illidan band of `catalog-snapshot.tsx`, unimported since STATS234. Blizzard's character | **Retired** (already unimported; R-001 sweep in BT-10a) |
| `ui/artwork/ascension-768.jpg`, `ascension-1536.jpg` | 768 × 512 · 1536 × 1024 | 100,376 · 368,431 | Nowhere since BT-05 | **Retired by BT-05** (R-001, R-032) |
| `home/world-depth/mlbb-depth-768.jpg` | 768 × 512 | 16,752 | Never on a public page. It is the depth map for the preserved `preview3d` and `world-depth` experiments; `vite.config.ts` stubs it out of every build (D-3D-1) | **Retired** (preview-only). `AGENTS.md` requires it to be preserved; never delete it |

### 1.4 `frontend/preview-public/artwork/scenes/` (copied into every storefront build)

The 537 poster files and 42 layer files are grouped by family. Each family has the same status, and each row gives the file count, the widths and the total bytes. All of these are generated pictures of 13–14 November 2026, approved for publication at the time (THREEJS241). The redesign retires them (R-001, R-018, R-031).

| Path or family | Files | Pixels | Bytes | Where it is shown now | Status |
|---|---|---|---|---|---|
| `preview/main-2048.avif`, `main-1280.avif` | 2 | 2048 × 1152 · 1280 × 720 | 51,605 · 56,960 | Backdrop of the hub portal stage (Full and Light tiers, `app/scenes/assets.ts` `gamePlates`), formerly also the home story | **Retired by BT-06** (R-039) and BT-10a (R-018) |
| `preview/boost-1600.avif`, `shop-1600.avif`, `accounts-1600.avif`, `news-1600.avif` | 4 | 1600 × 900 each | 50,222 · 56,076 · 54,083 · 51,054 | Hub portal hover previews; formerly the home story chapters | **Retired by BT-05** (R-020), **BT-06** (R-034) and BT-10a (R-018) |
| `preview/climb-1280.avif`, `climb-640.avif` | 2 | 1280 × 1280 · 640 × 640 | 53,901 · 33,919 | Ascent stage on the boosting list Climb preview aside (`app/catalog/ascent-stage.tsx`), and formerly the configurator stage | **Retired by BT-06** (R-040) and BT-10a (R-018) |
| `preview/handoff-1600.avif`, `handoff-960.avif` | 2 | 1600 × 900 · 960 × 540 | 57,280 · 54,177 | Order moment backdrop on the customer order record (`app/orders/moment-signals.ts`) | **Retired by BT-08** (R-079) and BT-10a (R-018) |
| `preview/*-depth.jpg` | 10 | 768 × 432 (climb: 768 × 768 and 640 × 640) | 9,280 to 23,172 each; 148,193 in all | Depth maps of the ten pictures above (Full tier) | **Retired** with their pictures (BT-05, BT-06, BT-08, BT-10a; R-018) |
| `preview/layers/{main,boost,shop,accounts,news,handoff,climb}-{size}-{far,mid,near}.avif` | 42 | 1600 × 900 and 2560 × 1440; main 1280 × 720 and 2048 × 1152; climb 1280² and 2048² | 938,081 in all | Depth layers of the same scenes (Full tier; the 2560 w cuts on Retina) | **Retired** with their pictures (R-018, BT-10a) |
| `posters/chapter-*` and `posters/story-*` ({480, 768, 1200} w × {avif, webp, jpg}) | 108 | e.g. 1200 × 628 (chapter), 1200 × 1268 (story) | 8,233,625 | Static and reduced-motion posters of the home story; shown nowhere since BT-05 | **Retired by BT-05** (R-020, R-028, R-029) |
| `posters/hero-mlbb-*` | 9 | up to 1200 × 1774 | 739,302 | Former home hero poster; nowhere since BT-05 | **Retired by BT-05** (R-032) |
| `posters/hub-mlbb-*` (480, 768, 1200, 1680) | 12 | e.g. 1680 × 722 | 600,015 | Hub hero poster (`app/catalog/game-shell.tsx` `ScenePoster`, Static tier) | **Retired by BT-06** (R-039) |
| `posters/item-crystals-{1,3,5,7}-*` | 36 | e.g. 1200 × 750 | 327,905 | Shop item page, the static poster of the grey 3D gem scene (`app/shop/detail-intro.tsx` via `item-stage`) | **Replaced by asset 2** (R-068). The scene retires in BT-07 and BT-10a |
| `posters/moment-*` (payment, completed and request; mlbb and neutral; wide and narrow; one per rank token) | 372 | 1200 × 514 (wide), 768 × 432 (narrow) | 18,969,172 | Order moment region on `/orders/:id`, Static tier (`app/scenes/moment-region.tsx`) | **Retired by BT-08** (R-079) and BT-10a (R-018, R-031) |

`posters/posters.json` (68,523 bytes) is the poster manifest, not a picture. It retires with the posters.

## 2. New asset requests

Two requests, numbered after `assets.md`. Request 8 is needed: the current file breaks three agreed rules and shows other publishers' characters. Request 9 is optional: it fills a small gap and needs no new artwork.

| # | Asset | Why | Files out |
|---|---|---|---|
| 8 | Social share image | The current `og:image` is a generated fantasy temple with Riot's and Blizzard's characters, in violet tones, 424 KB, at the wrong ratio. Every shared link to PLAYORA shows it | 1 master, 1 web file, 1 check sheet, after 2–3 drafts |
| 9 | App icon set (optional) | No `apple-touch-icon` and no manifest icons, so an iPhone home-screen bookmark shows a page screenshot instead of the P mark. The icons are exported from the existing vector; nothing is drawn | 4 PNGs and 1 check sheet |

**Considered and not requested:**
- **Empty-state and error illustrations.** The register specifies text blocks with a "Try again" action (R-017), with no assets (R-059 lists "Assets: none"). News without art is a text-led card (R-073).
- **Cards for placeholder games.** Coming games become a plain text list with "Get notified" (R-037, "Assets: none"). No card, so no picture.
- **Region flags.** These are vector SVGs from an MIT set and stay crisp at every size. Nothing to improve.
- **Twilight Pass and Starlight Member pictures.** These were offered as optional pictures in asset 2 and not requested. Those items keep the agreed typographic tile (R-066). No new request.
- **Account listings without a screenshot.** They use the typographic card with the 64 px emblem from asset 1 (R-070).
- **A thumbnail for games other than MLBB.** It belongs to asset 3 ("one per game, as each game goes live"), with the owner's licensed file. It is never generated.
- **The Google "G".** It is Google's own mark and is never generated. The official SVG is an owner-supplied optimisation, not a new picture.

**Drop folders:**

```
docs/brand/playora/redesign-assets-2026-11-15/
  08-share-image/
  09-app-icons/
```

Each subfolder holds the files listed in its section and a `HANDOVER.md`. Nothing goes into `frontend/…`: the parent checks each file, then the owning implementer (B) copies it in (`implementation-plan.md` §7.2, "Swapping in a supplied file").

---

## 8. Social share image (Open Graph)

*Paste everything from here to the next horizontal rule into your agent.*

### Goal

Make one original, wide product picture that represents PLAYORA in link previews, to replace the current share image.

### Background you need

PLAYORA is a marketplace for Mobile Legends: Bang Bang rank boosts, shop top-ups (diamonds, passes, bundles) and game accounts. When someone pastes a link to the PLAYORA homepage into WhatsApp, Telegram, Discord, Slack, iMessage, Facebook, LinkedIn or X, the app shows a preview card. The picture comes from the page's `og:image`. The app prints the title and description as text beside or under the picture, so the picture itself carries no words.

The site's agreed visual rules:
- The page colour is a dark green-black, `#06110D`.
- Jade `#5BE3A0` is the one bright accent.
- Champagne is reserved for prices.
- There is no violet anywhere.
- Pictures show the products, never fantasy scenery or characters.

The current share image breaks every one of these rules. It is a generated fantasy temple with three game characters (two of them belong to other publishers) in violet tones. It replaces a picture the owner already approved for the site's service cards and shop. The new picture belongs to the same family: the gem renders and the profile card.

Preview cards are shown at very different sizes:
- 1200 × 630 on large feeds;
- about 500 × 262 in most chat apps;
- a small square thumbnail (about 120 × 120, cropped from the centre) in some chat apps and in link lists.

The picture must read at all three sizes. Light-mode chat apps show it on white or light grey, so its edges must look intentional on a light page as well as on a dark one.

### Inputs

Style references only. PLAYORA's own approved pictures, read only and never edited:
- `docs/brand/playora/redesign-assets-2026-11-15/02-shop-items/masters/diamonds-tier4-2048.png` (the gem heap; transparent background);
- `docs/brand/playora/redesign-assets-2026-11-15/02-shop-items/masters/pass-weekly-2048.png` (the silver pass card);
- `docs/brand/playora/redesign-assets-2026-11-15/07-accounts-card/masters/accounts-card-1600x1200.png` (the profile card with a plain medallion and two counters).

Use them to match the camera, the light, the gem cut and colour, the metal and the card design, so the share image looks like the same product photography. No other reference images may be given to the generator: no game screenshots, game art, other sites' images or the current share image.

### Choose one route

- **G. Generate one coherent render (recommended).** Run the generator with the prompt below and the three files above as style references. This gives one light and one shadow for the whole frame.
- **C. Composite the approved masters.** Place the tier-4 gem heap (it has alpha) and the profile card on a rendered `#06110D` ground with one consistent contact shadow, and add nothing new. Use this only if route G cannot match the approved look after two attempts. Say in `HANDOVER.md` why route C was used.

### Outputs

All in `docs/brand/playora/redesign-assets-2026-11-15/08-share-image/`.

| File | Pixels | Format | Target size |
|---|---|---|---|
| `masters/playora-share-2400x1260.png` | 2400 × 1260 | PNG, RGB 8-bit, no alpha | no limit |
| `web/playora-share-v2.jpg` | 1200 × 630 | JPEG, baseline (not progressive), sRGB, 4:2:0, no alpha, metadata stripped | about 180 KB or less; never above 300 KB, because some chat apps drop the large preview above that |

- **Ratio:** exactly 1.91 : 1 (1200 × 630). sRGB, tagged or untagged sRGB values; never Display P3.
- **Scaling:** the web file is scaled down from the master with Lanczos3 or equivalent.
- **File name:** the web file has a new name (`-v2`), so the apps that cache previews by URL fetch it again.
- **Square-safe centre:** every important part of the subject sits inside the central 630 × 630 square (x from 285 to 915 on the 1200 file), so a centre crop to a square still shows the whole idea.
- **Edge margin:** nothing touches the outer 60 px.
- **One format only:** WebP or AVIF previews are not supported everywhere, so only the JPEG ships.

Also deliver `checks/share-preview.png`, for the review only:
- the web file at 1200 × 630, 500 × 262 and 300 × 157;
- the central square crop at 120 × 120;
- each shown once on `#06110D` and once on white `#FFFFFF`.

### Art direction

- **Subject:** a calm studio still life of what PLAYORA sells, as original objects from the approved family:
  - a generous heap of cyan-blue to blue-green brilliant-cut gems (the diamonds);
  - the minimal profile card from the Accounts picture, standing at a slight three-quarter angle, showing its plain silver medallion and two counters drawn as abstract glyphs with filled bars (the accounts);
  - for the boost, at most a short thin jade line of light rising from low left to high right behind or beside the objects, as a quiet "climb". It is a line of light, not a path through a landscape.
- **Composition:** the gems and the card are grouped in the central square, slightly overlapping in depth; the gems at the front left, the card behind and to the right. The left and right thirds of the frame stay calm, dark and empty.
- **Ground:** `#06110D`, flat or with a very soft light falloff behind the objects. A soft reflection on a glossy dark floor is allowed. The four corners and all edges sit within a few levels of `#06110D`. No vignette scenery, no horizon, no room, no fog, no particles.
- **Light:** the approved family's light: a soft warm key light from the upper left, one crisp highlight per object, and a faint jade `#5BE3A0` rim light from behind. Jade appears only as light, as the climb line and as small accents on the card.
- **Metals:** brushed silver, pewter or dark steel. No gold, brass or champagne, because on PLAYORA champagne means money.
- **Colours:** never violet, lavender, purple, magenta, pink or red, including in gem reflections.
- **Content rules:** no text, letters, numbers or logos anywhere, including on the card. The PLAYORA wordmark is not in the picture unless the owner decides otherwise (see "Owner choice" below). No characters, faces, hands or creatures. No Mobile Legends or Moonton art, icons or rank emblems: the medallion on the card is the plain original one from the Accounts picture. Nothing from any other game or site.
- **Feel:** premium product photography, crisp detail, quiet. At 300 × 157 it should read as "gems and an account card on dark green", nothing more.

**Owner choice (question Q1 in the audit):** by default the picture carries no wordmark. If the owner allows it, a second web file `web/playora-share-v2-wordmark.jpg` adds PLAYORA's own wordmark. The wordmark is never generated. It is placed from the vector file `frontend/public/brand/playora-dark.svg`, unaltered, its height about 7% of the frame (about 44 px at 1200 × 630), top left at x = 72, y = 64. Make this file only if the owner says yes.

### Generation prompt (route G)

> Premium studio product photograph, wide 1.91:1 frame, on a deep green-black background (#06110D) with a glossy dark floor and a very soft reflection. In the centre, a calm still life of two original objects grouped together: at the front left, a generous heap of about thirty brilliant-cut gems in cyan-blue to blue-green, with physically accurate refraction and subtle sparkle inside the stones; just behind and to the right, a minimal dark game-profile card standing at a slight three-quarter angle, showing one plain brushed-silver round medallion with a simple abstract mark and two small stat counters drawn as abstract glyphs with filled bars, no readable text. A single thin line of jade-green light (#5BE3A0) rises gently from low left to high right behind the objects. Soft warm key light from the upper left, one crisp highlight on each object, a faint jade-green rim light from behind, soft neutral contact shadows. Match the camera, gem cut, metal and card design of the reference images. The left and right thirds of the frame are calm, dark and empty, and the edges blend into #06110D. Crisp detail, quiet, minimal, high-end product photography, 2400 × 1260.

### Negative prompt

> text, letters, numbers, words, writing, watermark, logo, brand marks, wordmark, characters, people, faces, hands, creatures, Mobile Legends art, game rank emblems, game icons, the Mobile Legends diamond icon, fantasy scenery, castle, temple, landscape, sky, mountains, fog, smoke, particles, sparkle bursts, lens flare, bokeh, glow halos, neon, gold, brass, champagne, purple, violet, lavender, magenta, pink, red, cluttered background, busy edges, cartoon, low-poly look, cropped objects

### Variants and how to choose

1. **Draft round:** two or three drafts in `tests/`, as 2400 × 1260 PNG:
   - draft 1: gems and card with the jade climb line;
   - draft 2: gems and card without the line;
   - optional draft 3: gems, the card and the silver weekly pass card from the pass reference.
2. **Choosing:** the owner picks one, and may reject all. Choose by:
   - it reads at 300 × 157 and in the 120 × 120 centre crop;
   - it looks intentional on both white and `#06110D`;
   - nothing looks like text;
   - no violet;
   - it sits beside the approved shop and Accounts pictures as one family.
3. **Final:** the chosen draft, cleaned up if needed, as the full file set. It is used only after the owner approves the final, as for asset 7.

### Self-check before handover

List the results in `HANDOVER.md`. On macOS, `sips -g pixelWidth -g pixelHeight -g hasAlpha -g space -g profile <file>` reports the basics.

1. The files exist with the exact names. The master is 2400 × 1260; the web file is exactly 1200 × 630 (1.905 : 1).
2. There is no alpha channel in either file.
3. Both files are sRGB; there is no Display P3 or other wide-gamut profile.
4. The web file is a baseline JPEG, at most about 180 KB and never above 300 KB, with metadata stripped. Write the byte count.
5. Every important part of the subject lies inside the central 630 × 630 square, and nothing touches the outer 60 px. Write the measured subject box.
6. The four corners and edges are within about 4 levels of `#06110D` (6, 17, 13) on each channel.
7. No text, letters, numbers, logos or brand marks anywhere, including on the card. Zoom to 200% to check for fake lettering. (The wordmark variant, if made, carries only the unaltered vector wordmark.)
8. No violet, lavender, purple, magenta, pink, red, gold, brass or champagne tones; check gem reflections closely.
9. No characters, faces, hands, creatures or scenery. The medallion is original and resembles no game's rank emblem.
10. It reads at 300 × 157 and in the 120 × 120 centre crop on the check sheet.

### Handover

Send back the `08-share-image/` folder with `tests/`, `masters/`, `web/` and `checks/`, plus `HANDOVER.md` containing:
- the route used (G or C), and why if C;
- the image tool and model with version, and the settings (seed, quality setting, resolution, any upscaling step and its model);
- the exact prompt and negative prompt for each draft and for the final;
- the reference files used, each with its SHA-256, and confirmation that no other reference images or third-party art were used;
- the generator's terms for commercial use (the owner still has to confirm the Krea plan, as for assets 2 and 7);
- which draft the owner chose, and the approval of the final, in the owner's words;
- the self-check results with byte counts.

**For the implementer, after the parent's check (not part of the agent's job):**
- copy `web/playora-share-v2.jpg` to `frontend/public/brand/`;
- in `app/brand/share.ts`, change `og:image` to the new path, `og:image:height` to `630`, and `og:image:alt` to a description of the new picture (the current text names the three characters);
- add the new path to the stable brand paths in `server.mjs` (`publicBrandAsset`);
- `twitter:card` is not set today; adding `summary_large_image` is a one-line change worth doing at the same time.

The old file stays on disk (OA-4).

---

## 9. App icon set (optional)

*Paste everything from here to the next horizontal rule into your agent.*

### Goal

Export the missing app icons from PLAYORA's existing P symbol, without changing it, so phones show the PLAYORA mark when the site is saved to a home screen.

### Background you need

The site has a favicon (16, 32 and 48 px), a 96 px PNG favicon and a 512 px logo. It has no `apple-touch-icon` and no icons for a web app manifest. So:
- an iPhone or iPad "Add to Home Screen" shows a shrunken screenshot of the page;
- Android has no maskable icon to fill its round or squircle shapes.

The mark already exists as a vector file. This is an **export job: nothing is drawn, generated, recoloured or redesigned.**

The symbol is a rounded square tile in `#09110F` with the P mark in mint `#B4E8CB`. Those are the brand mark's own colours and stay exactly as they are. (The page ground `#06110D` is a separate colour; do not substitute it.)

### Inputs

- `frontend/public/brand/playora-symbol.svg` (104 × 104 viewBox: a rounded tile `rx 24` and one path), read only.
- For comparison only: `frontend/public/brand/playora-logo-512.png`, the existing 512 px export.

### Outputs

All in `docs/brand/playora/redesign-assets-2026-11-15/09-app-icons/`.

| File | Pixels | Format | What it is | Target size |
|---|---|---|---|---|
| `web/apple-touch-icon-180.png` | 180 × 180 | PNG, RGB, **no alpha** | Full-bleed square of `#09110F` (no rounded corners: iOS rounds it), with the P mark at the same relative size and position as in the SVG | about 4 KB or less |
| `web/icon-192.png` | 192 × 192 | PNG, RGBA | The symbol exactly as the SVG draws it, rounded tile and transparent corners (manifest purpose "any") | about 4 KB or less |
| `web/icon-maskable-192.png` | 192 × 192 | PNG, RGB, no alpha | Full-bleed `#09110F` square; the P mark scaled so its whole shape fits inside the central circle of 80% diameter (154 px), centred (manifest purpose "maskable") | about 4 KB or less |
| `web/icon-maskable-512.png` | 512 × 512 | PNG, RGB, no alpha | As above at 512 (safe circle 410 px) | about 12 KB or less |

- sRGB. Render with a vector renderer (resvg, librsvg or Inkscape) directly at each size. Never upscale a raster, and never run an image generator.
- `icon-512` is not needed: `playora-logo-512.png` already is that file.
- For the full-bleed files, build the square by filling `#09110F` behind the SVG's own path. Do not stretch the rounded tile.

Also deliver `checks/icon-preview.png`, for the review only:
- every file at 100%;
- the apple-touch icon under an iOS-style rounded mask at 60 px;
- the maskable icons under a circle mask and a squircle mask at 48 and 96 px;
- the existing 16, 32 and 48 px favicons beside them, for consistency.

### Art direction

- The mark and tile colours are exactly `#B4E8CB` and `#09110F`, as in the SVG. Measure them in the output.
- Nothing added: no gradient, shadow, glow, outline, text or border.
- The same mark proportions as the favicon set, so the tab icon and the home-screen icon read as one mark.

### Generation prompt and negative prompt

Not applicable: these files must not be generated. Render the existing vector only.

### The prompt for your agent

> You are exporting app icons from PLAYORA's existing vector symbol. Read only, never modify: `frontend/public/brand/playora-symbol.svg`. Do not redraw, recolour or restyle anything, and do not use any image generator. Render with a vector renderer directly at each size. Make: (1) `apple-touch-icon-180.png`, 180 × 180, RGB without alpha: a full-bleed square filled with #09110F with the SVG's P path at its original relative size and position; (2) `icon-192.png`, 192 × 192 RGBA, the SVG exactly as drawn, transparent corners; (3) `icon-maskable-192.png` and (4) `icon-maskable-512.png`, RGB without alpha: a full-bleed #09110F square with the P path scaled so its whole shape lies inside the central circle of 80% diameter, centred. Keep the colours exactly #09110F and #B4E8CB. Make a preview sheet showing each file, the apple icon under a rounded mask, the maskable icons under circle and squircle masks at 48 and 96 px, and the existing favicons for comparison. Use the file names and folders given in the spec. Run the self-check list and write HANDOVER.md.

### Variants

One set.

### Self-check before handover

1. Four files exist with the exact names and sizes: 180², 192², 192² and 512².
2. Alpha: `icon-192.png` has alpha with fully transparent corners; the other three have no alpha channel.
3. Colours: the tile is `#09110F` and the mark `#B4E8CB` (± 1 level), with no other colours except anti-aliasing between the two.
4. The maskable icons: every mark pixel lies inside the central 80% circle. Write the measured farthest distance from the centre.
5. The apple-touch icon matches the symbol's mark size relative to the tile, within 2%.
6. File sizes are within target. Write the byte counts.
7. On the preview sheet, the mark reads at 48 px under every mask, and looks the same as the existing favicon.

### Handover

Send back the `09-app-icons/` folder with `web/` and `checks/`, plus `HANDOVER.md` containing:
- the SHA-256 of the SVG used;
- the renderer and its version;
- the self-check results with byte counts and measured colours.

**For the implementer, after the parent's check (not part of the agent's job):**
- copy the four files to `frontend/public/brand/`;
- add `<link rel="apple-touch-icon" href="/brand/apple-touch-icon-180.png">` to `app/root.tsx`, and optionally a small `site.webmanifest` naming the 192, maskable and 512 icons;
- add each new path to the stable brand paths in `server.mjs`.

None of this changes a budget.

---

## 3. Owner questions

Each question is something the audit found in conflict with an agreed rule, or something only the owner can decide. A recommended answer comes first.

**Q1. Wordmark on the share image (request 8).** The asset rules say no text or logos inside any picture. A share image is the one place where the picture travels without the page, but every app already prints the site name and title beside it.
- (a) No wordmark (recommended; follows the rule).
- (b) Allow PLAYORA's own wordmark, placed from the vector file, unaltered, top left, on the share image only.

**Q2. Retired pictures are still published.** OA-4 keeps retired files on disk. But `frontend/public/` is copied into the storefront and admin builds, and `preview-public/` into the storefront build, so every retired file stays fetchable by URL: about 11.3 MB in `public/` (counting the files assets 1, 2, 3 and 7 replace) and 30.5 MB in `preview-public/`. Among them are other publishers' artwork with no recorded licence:
- Valve's Dota 2 art;
- Riot's League of Legends (the Ahri splash), VALORANT and Wild Rift art;
- Blizzard's World of Warcraft art;
- the Ahri and Illidan character pictures (`public/characters/`, `public/scenes/`, the Illidan band in `app/catalog/artwork/`, and the current share image).

Options:
- (a) Keep the files on disk but move them out of the published folders, for example to `docs/brand/playora/retired-2026-11/`, as each batch retires them (recommended; nothing is deleted, nothing unlicensed stays public).
- (b) Leave them where they are until a deletion decision.

**Q3. The source for asset 3 (the game thumbnail).** `asset-prompts.md` §3 allows the repository's `game-mlbb-1536.jpg` as the input. That file is not Moonton key art: `docs/redesign/design/assets/game-art-manifest.json` records it as made with "Built-in image_gen". Cropping it would bring a generated fantasy painting back as the game's identity, against R-001.
- (a) Asset 3 comes only from official Moonton key art; if none is supplied, there is no thumbnail and the name stands alone (recommended).
- (b) Accept the generated picture as the thumbnail anyway.

**Q4. Violet in the rank emblems.** The asset 1 masters keep Moonton's violet and lavender gems in Mythic and Mythical Immortal, unchanged, as instructed. `HANDOVER.md` measured the share of violet pixels and left the decision to the owner. The design says "no violet".
- (a) Accept it as Moonton's own art inside the emblems, the one exception (recommended; recolouring Moonton's emblems is not allowed by the re-export brief).
- (b) Commission original PLAYORA emblems (asset 1, path B) instead.

**Q5. The key-art square in the header "Games ▾" menu.** `app/ui/site-chrome.tsx` (`GameThumb`) shows each live game's art as a 64 × 64 square crop in the header menu on every storefront page. R-001 and R-039 allow the licensed key art only on `/games` rows and beside the hub title, at 16:9 within 160 × 90.
- (a) The menu shows the game name only (recommended; follows the rule, and BT-06 already touches the menu through R-038).
- (b) Allow the asset 3 thumbnail in the menu too, at 16:9 (for example 64 × 36), and record it as a third place.

**Q6. Package pictures in the MLBB catalog data.** The MLBB catalog names three generated knight pictures (`mlbb-legend-climb.webp`, `mlbb-mythic-climb.webp`, `mlbb-honor-climb.webp`) as package pictures, and the game's generated art as the fallback for every package without one. BT-06 and BT-07 replace them with 2D rank pairs on the cards and the package page, but the batches change code, not the published catalog.
- (a) The package surfaces ignore pictures bundled under `/catalog-assets/`, as the shop cards already do with `sharedGameArt()`, and staff-uploaded package art is not shown on package cards (recommended; no catalog edit needed). The owner may clear the three fields later through the normal admin editor.
- (b) Keep showing package pictures where the catalog names one; then the owner clears the three generated pictures through the admin editor, which needs the owner's sign-in.

## 4. Pictures to delete later

Nothing here is deleted now (OA-4). Each group may go once its condition is met and the owner approves deletion. Q2 asks whether the files should first move out of the published folders.

| Group | Files | Bytes | Condition before deletion | Notes |
|---|---|---|---|---|
| Sign-in art: `public/artwork/sign-in-*` | 6 | 1,675,878 | None; unimported since BT-02 | |
| Ascension: `public/artwork/ascension-*` and `app/ui/artwork/ascension-*` | 4 | 937,614 | BT-09 removes the "PLAYORA artwork" option from the site-content editor (R-084) | Deleting the `app/` copies means updating `app/build-image-copies.test.ts` (it expects 2 files there) |
| Home hero art: `app/home/artwork/*` | 8 | 405,684 | None; unimported since BT-05 | |
| Home service panels: `app/home/scenes/*` | 20 | 1,715,562 | None for news and payment. The accounts, shop and boost panels go once assets 7, 2 and 1 are live on the service rows | `build-image-copies.test.ts` expects 20 files |
| Service scenes: `public/artwork/service-scenes/*` | 20 | 1,715,562 | BT-06 removes the hub portal (R-034, R-039) | |
| Hub service thumbnails: `app/catalog/scenes/*` and `public/artwork/mlbb-services/*` | 16 | 2,800,764 | BT-06 (R-039), and assets 1, 2 and 7 live on the hub cards | `build-image-copies.test.ts` expects 8 files in `app/catalog/scenes` |
| Scene plates: `public/artwork/scenes/plate-mlbb-*` | 2 | 68,837 | BT-08 and BT-10a | |
| Rank token atlas: `public/artwork/scenes/ranks-128-tokens.webp` | 1 | 44,414 | Asset 1 live and BT-10a | |
| Rank sprite: `public/artwork/mlbb-ranks/ranks-176-v1.webp` | 1 | 91,318 | Asset 1 live, with the path map switched | |
| Rank PNGs: `public/artwork/mlbb-ranks/*.png` | 10 | 1,546,204 | Asset 1 live | These are the route-A2 sources of asset 1's masters. Move them to `01-rank-emblems/source-repo/` before deleting, so the provenance in its `HANDOVER.md` stays checkable |
| MLBB generated "key art": `public/catalog-assets/game-mlbb-*` | 6 | 818,606 | BT-06 and BT-07, Q3 answered (a), and Q6 resolved (the catalog `asset` still points at the 1536 file) | The catalog data keeps the path until staff change it; a missing file must fall back cleanly (R-030) |
| Other games' key art: `public/catalog-assets/game-{dota,lol,valorant,wildrift,wow}-*` | 28 | 1,974,341 | BT-06 (R-037), and the placeholder games' catalog `asset` values changed or tolerated as missing | Third-party art (Q2) |
| Package knights: `public/catalog-assets/mlbb-*-climb.webp` | 3 | 446,772 | BT-06 and BT-07, and Q6 resolved | |
| Fighting-spirit scene: `public/characters/*`, `public/scenes/*` | 11 | 1,074,374 | None; unimported | Third-party characters (Q2). `app/home/scene-catalog.ts` and `README.motion.md` still name them |
| Illidan band: `app/catalog/artwork/moonlit-rain-*` | 3 | 94,222 | None; unimported | Third-party character (Q2) |
| Preview pictures, depth maps and layers: `preview-public/artwork/scenes/preview/**` | 62 | 1,605,551 | BT-05, BT-06, BT-08 and BT-10a (R-018) | `scripts/copy-preview-assets.mjs` and `scripts/check-scene-budget.mjs` read this folder (OA-1 (c) retargets the budget check) |
| Scene posters: `preview-public/artwork/scenes/posters/**` and `posters.json` | 538 | 28,938,542 | BT-10a (R-018, R-031) | `scripts/render-scene-posters.mjs` regenerates them, so retire that script with them |
| Current share image: `public/brand/playora-share.jpg` | 1 | 423,850 | Request 8 live | Third-party characters (Q2) |

**Never delete:**
- `app/home/world-depth/mlbb-depth-768.jpg`, and the `preview3d` and `world-depth` experiments: `AGENTS.md` requires them to be preserved.
- The kept brand files.
- The region flags and their `LICENSE.txt`.
