# threejs: review round 7 (BT-05 r3, BT-06 r2, BT-07 r1), 20 November 2026

Reviewer: threejs. Build 9 on `threejs.localhost:5301`: asset fingerprint `5cfb8c94…`, the same as B's 5401.

Judged against:
- `register.md` §5 and `owner-answers.md` (D1, A-Q6);
- the plan's BT-07 acceptance;
- `round-brief-7.md`;
- my round-6 report and addendum.

Not failed, as the brief says: the three held BT-06 items (phone strip and gap, 24/30 name with 120 px rows, hub thumbnail beside the h1).

**Method.**
- Probes are my own Playwright scripts in `screenshots/r7/`; every output (`*.json`, `*.log`, `*.txt`) and screenshot is in that folder.
- Viewports: 1440 × 900 (1× and 2×), 1280 × 800, 1024 × 768, 768 × 1024 and 390 × 844 (3×). Signed in as Maya and signed out, with fresh contexts throughout.
- A's checks ran in headless Chromium with the GPU arguments, against `http://threejs.localhost:5301`.

## Summary

| Batch | Result |
|---|---|
| BT-05 r3 hero hand-off | **PASS** |
| BT-06 r2 | **PASS:** R-035 rows, mono subset, hub game bar, image failure path, signed-in header slots (notes in §2) |
| BT-07 r1 | **PASS:** R-063, A-Q6, R-066 cards, R-067, R-068, R-069, R-071, R-072, R-074, no 3D, A's BT-07 lifecycle check.<br>**FAIL:**<ul><li>list-page CLS on the shop and accounts lists (§3.2);</li><li>the money check does not actually watch the boosting-list and shop featured rows (§3.3);</li><li>a stray "· PLAYORA" caption on an article (§3.4, minor).</li></ul>R-070 and the R-066 "Packs" stepper can't be exercised on the fixture data. |

## 1. BT-05 round 3: hero hand-off, PASS

Probe: `heroinv.mjs` at 1440 (keyboard Enter) and 390 (tap). Data in `heroinv-1440.json` and `heroinv-390.json`; screens `heroinv-*-pressed.png` and `-handoff.png`.

| Case | 1440 and 390 |
|---|---|
| Invalid climb (Now = Mythic, goal Legend) and same rank (Legend → Legend) | <ul><li>"Build this climb" is `aria-disabled="true"` and focusable, at 0.45 opacity, and described by the ladder message (D1).</li><li>Pressing it keeps the page on `/`, keeps both ranks and moves focus to the message ("Your goal must be above Mythic" plus "Set goal to Mythical Honor").</li><li>2 px ring on keyboard focus.</li></ul> |
| The same climb made valid (goal → Mythical Glory) | <ul><li>`aria-disabled` is gone, and the configurator opens with "We filled in Mythic to Mythical Glory. Change anything below.", which names ranks only.</li><li>Current stars are empty, labelled "(required)", with "Add your current stars".</li><li>Goal stars are set to the goal rank's minimum (50 for Mythical Glory; 0 for Legend in round 6).</li><li>"No estimate yet" until the stars are filled.</li></ul> |

Note: the dimmed link has `cursor: not-allowed`, though D1 says it "still works". A default pointer would match its behaviour. Not a FAIL.

## 2. BT-06 round 2

| Item | Result | Evidence |
|---|---|---|
| **R-035 featured rows** (hub, boosting list, shop) | **PASS** | `bt06.mjs` at four widths:<ul><li>0 "Featured" badges;</li><li>"Not reserved…" once per page;</li><li>one link per card;</li><li>only the figures ("7", "2") in mono;</li><li>every `.home-offer-price` carries `data-money-slot` and `data-money-card`;</li><li>a 140 ms border-colour transition on hover, with no motion on the price.</li></ul>**Note:** with three offers at 1440 the `auto-fill` grid keeps an empty fourth track: the cards end at 1044 of 1376 px. This was part of R-035's original complaint. Home behaves the same and passed in round 5, so it is not a FAIL here; `auto-fit` would let three offers fill the row. |
| **Mono subset** on `/games`, hub, list | **PASS** | `menu-out.json`: only `playora-sans-latin` and `geist-mono-subset`, at 1×, 2× and 3×. The ASCII file is gone from `/games`. |
| **Hub game bar** | **PASS** | On the hub, "Mobile Legends" in the game bar is `aria-current="page"` and "Games" in the header is not, so there is one underline. Sub-pages mark Boosting or Shop. |
| **Image failure path** (assets 2, 3 and 7, Games menu thumbnail) | **PASS** | `fail.mjs`, with `game-thumbs`, `shop-items` and `service-cards` aborted on `/`, `/games`, the hub, the shop list and an item, at 1440 and 390:<ul><li>0 visible broken images;</li><li>shop tiles fall back to the typed amount or name (`fail-shop-1440.png`);</li><li>the Games menu leaves its plain 64 × 64 tile;</li><li>no sideways scroll.</li></ul> |
| **Signed-in header slots** | **PASS** | `hint.mjs`: header action-group width per frame from first paint:<ul><li>**Signed in:** 297 / 254 / 174 px at 1440 / 1024 / 390 from the first frame, with no jump (was 194 → 297).</li><li>**Fresh visitor, no cookie:** no hint, no shift.</li></ul>Notes:<ul><li>A **stale** `bp-customer-session` cookie gives the reverse jump (297 → 194 at about 83 ms, CLS 0.0007–0.0014). That is acceptable once, but please confirm the API expires the cookie when the session is invalid; otherwise it repeats on every load.</li><li>In the fixture, `__review/signout` leaves `playora_review`, so a signed-out reviewer sees that jump on every load. That is fixture behaviour.</li><li>A residual 0.0003–0.0006 `wallet-chip` shift remains inside the reserved slot when the real chip replaces its outline.</li></ul> |

## 3. BT-07 round 1

### 3.1 R items

Probes: `prod.mjs` at 1440, 1024, 768 and 390 (`prod-*.json`, `prod-*.png`), plus `qty.mjs`, `shoperr.mjs`, `focus.mjs`, `rmkb.mjs` and `pkgshot.mjs`.

| R | Result | Evidence |
|---|---|---|
| **R-063** package | **PASS** | `package-top-1440.png`:<ul><li>a read-only ladder (`role=group`, 0 options, 0 buttons) at Epic V ★0 → Legend V ★0;</li><li>no frame, background or caption; it spans the left column (747 px at 1440, 358 px at 390 with From/To rows);</li><li>"What's included" follows it, and the price card is beside it.</li></ul>0 WebGL and no scene chunk. The ladder is out of the Tab order. |
| **A-Q6** | **PASS** | No `/catalog-assets/` request on any page probed. Emblems are `ranks-128-v2` at 1× and the 256 sheet at 2× and 3×. |
| **R-066** cards | **PASS** | <ul><li>No "P" mark.</li><li>55, 275 and 50 Diamonds are typographic.</li><li>The weekly pass and Elite Bundle use their asset-2 pictures.</li><li>No "For quantity" on any card.</li></ul> |
| **R-066** "Packs" stepper | **Not testable on the fixture** | All five fixture items are supplier products. Their delivery form has a free-text "Quantity" field of 0.5 and the price meta "For quantity 0.5" (`qty.mjs`); R-066 calls the 0.5 value fixture data. The "Packs" stepper (`shop/public.tsx` l. 950) belongs to the manual-shop path and never appears here. **Please confirm** whether any live supplier product has `quantity.kind !== "one"`. If so, its free-text field should become the same "Packs" stepper, with the total from the quote. |
| **R-067** filter error | **PASS** | `shoperr.mjs` with `/games/mobile-legends/shop/filters` returning 500, at 1440 and 390:<ul><li>"Filters didn't load." with a "Try again" text button, `role=status`, not an alert;</li><li>the icon is in `--danger`; "Details" is closed;</li><li>the grid (6 cards) stays primary (`shoperr-1440.png`).</li></ul>Note: "Details" spans the full width with its own rule, which is heavier than the one-line note. Consider keeping it inline. |
| **R-068** shop item | **PASS** | Items 0100–0104 at four widths:<ul><li>0 canvases, 0 WebGL calls, no scene chunk;</li><li>no Turn left / Turn right / Reset view;</li><li>art is the tier, pass or bundle picture with `object-fit: contain` (`prod-item-0100-1440.png`).</li></ul> |
| **R-069** region notice | **PASS** | <ul><li>Background `rgba(242,185,90,.14)` with an amber hairline.</li><li>A 16 px amber icon.</li><li>No champagne.</li></ul>The icon is `warning-circle`, not "info", pending the sprite approval B asked for. |
| **R-070** accounts | **Not testable on the fixture** | Every fixture listing has its own media (the same picture), so no typographic card appears, and the detail's "Reviewed screenshot" belongs to a listing image. B's `account-type-card.test.tsx` covers it. |
| **R-071** alert endpoint | **PASS** | No 4xx API response and no console error on the accounts pages at any width |
| **R-072** account detail | **PASS** | <ul><li>The jade primary is unchanged.</li><li>"Refresh availability & terms" and "Save to favorites" are `list-text-button`s on one row at 1440 and 768; they wrap in the narrower column at 1024 and 390.</li><li>"Ask about this account" follows them.</li></ul> |
| **R-073** news cards | **PASS** | <ul><li>Text-led cards: kicker, title, date and "N min read", with only the digits in mono.</li><li>No "Artwork unavailable".</li><li>The cover caption is gone.</li></ul>Article: see §3.4. |
| **R-074** How it works | **PASS** | <ul><li>"How buying works" with the four-step `[data-step-track]` comes first.</li><li>Then Paying, Safety, Refunds and Selling as two-column rows (heading at x 64, text at x 360, the same top).</li><li>No bullets.</li></ul> |
| No 3D | **PASS** | 0 WebGL calls and 0 canvases on every product page at every width |
| Reduced motion, keyboard | **PASS** | <ul><li>Under `reduce`, 0 running animations on the package page, shop, item, news, How it works and the hub.</li><li>Card links show focus on the card (`:focus-within` outline of 2–3 px, `focus-*.png`).</li><li>Tab order is logical.</li></ul> |

### 3.2 FAIL (P2): layout shift on the shop and accounts lists

`listcls.mjs`; the same result signed in and signed out.

| Page | CLS | Shift |
|---|---|---|
| `/games/mobile-legends/shop`, 1440 × 900 | **0.038** | the FAQ, in the first screen at y 796, is pushed below the fold about 40 ms after first paint |
| the same, 1280 × 800 | **0.014** | the same |
| `/games/mobile-legends/accounts`, 768 × 1024 | **0.098** | the FAQ (y 956) and the alerts disclosure (y 867) are pushed below the fold at about 85–117 ms |
| other widths | 0 | the content still jumps, but below the first screen |

- **Cause** (`grow.mjs`): the featured row (`game-discovery`, about 400 px) is absent at first paint on both pages and arrives after hydration. The shop's list area also grows from 531 to 1553 px, and the accounts list is not in the server HTML at all (0 listing links).
- This is the hub's build-7 problem, which build 8 fixed by reading the offers on the server.
- B's "CLS 0 on every route and profile" did not include these two routes.
- **Fix:** seed the featured offers, and the accounts list or a reserved skeleton, through the route loader, as `catalog/discovery-loader.server.ts` does for the hub. That also fixes §3.3.

### 3.3 FAIL (P2): the money check does not watch the boosting-list and shop featured rows

- Section 3 of `check-scene-money.mjs` (BT-07 version) loads each page with `waitUntil: "load"` and counts `.home-offer-price` immediately.
- On `/boosting` and `/shop` the row has not arrived yet (§3.2), so every run logs "**no featured prices on the page**" and moves on. That covers B's `build9/11-money.log` and my re-run (`money-bt07-5301.log`).
- Yet both pages show a featured price as soon as they settle (`bt06-out.json`: one `.home-offer-price` with both hooks on each).
- My `INJECT=featured` run (`neg-featured-5301.log`, exit 1) catches count-ups on **home and the hub only**; nothing is caught on the boosting list or the shop.
- So the round-7 claim "every featured price on the hub, the boosting list and the shop is a slot with 0 changed frames" holds for the hub only.
- **Fix (OA-1, no new number):** before deciding a page has no featured prices, wait for `.home-offer-price` with the script's existing 10 000 ms settle timeout. Fixing §3.2 removes the race anyway; keep the wait either way.

### 3.4 FAIL (minor): orphan caption on an article

- `/games/mobile-legends/news/season-38-patch-notes` at every width shows a lone "· PLAYORA" line under the bullet list (`prod-article-1440.png`).
- The server HTML contains `<figure><figcaption> · PLAYORA</figcaption></figure>`.
- **Cause:** `news/content.tsx`, the `"image"` case, always renders the `figcaption`. When `ArticleImage` renders nothing (no or unusable picture), the caption remains, and with no `text` it starts with " · ". This contradicts B's "an article picture that fails leaves nothing behind".
- **Fix:** render the `figure` only when the image renders (or hide it on failure, as the shared failure path does), and join text and source as the `"video"` case does.

### 3.5 A's checks on build 9

**Lifecycle, BT-07 version: PASS.**
- I rebuilt the exact script A ran for BT-07 (`HEAD` + BT-05, BT-06, round-5 and BT-07 diffs: `check-scene-lifecycle-bt07-as-run-on-9.mjs`).
- On 5301: `/`, `/games`, the hub, the boosting list, `epic_to_legend`, the shop list, the 55 Diamonds item and `/terms` request no scene chunk; after keep-alive `created 0, lost 0, canvases 0`; PASS (`lifecycle-bt07-5301.log`).
- The current working file (changed 05:51) already adds BT-08 order hops and fails on build 9 (`lifecycle-5301.log`). That belongs to BT-08's review.

**Money, BT-07 version.**
- PASS on what it watches (`money-bt07-5301.log`): configurator first fill and goal change, home (3 slots, no hero price) and the hub (3 slots), with 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200.
- Negatives: `featured` exit 1 (12 values, home and hub) and `change` exit 1 (15 values).
- The coverage gap is in §3.3.
- **Numeric audit** of `money-bt07.diff` and `lifecycle-bt07.diff`: only the existing viewports, the section number, "BT-07" and the fixture item id. No new limit.

## One line per item

- BT-05 r3 hero hand-off: PASS (D1 on invalid climbs at 1440 and 390, focus to the message, ranks kept; valid pair hands over ranks only, goal stars at the rank minimum, current stars required)
- BT-06 R-035 featured rows: PASS (note: `auto-fill` leaves an empty fourth track with three offers at 1440, as on home)
- BT-06 mono subset: PASS
- BT-06 hub game bar: PASS
- BT-06 image failure path: PASS
- BT-06 signed-in header slots: PASS (note: a stale session cookie gives one 103 px shrink; confirm the API expires it)
- BT-07 R-063 package ladder: PASS
- BT-07 A-Q6: PASS
- BT-07 R-066 cards: PASS; "Packs" stepper not testable on the fixture (supplier items with a 0.5 free-text quantity); confirm live supplier quantities
- BT-07 R-067, R-068, R-069, R-071, R-072, R-074: PASS
- BT-07 R-070: not testable on the fixture (every listing has media); B's tests only
- BT-07 R-073: cards PASS; article FAIL minor: orphan "· PLAYORA" figcaption when the picture doesn't render
- BT-07 no 3D, reduced motion, keyboard: PASS
- BT-07 CLS: FAIL P2: shop list 0.038 at 1440 and 0.014 at 1280, accounts list 0.098 at 768; featured row and list arrive after hydration; seed them in the loader as on the hub
- A's lifecycle (BT-07 version): PASS (exact script rebuilt, 0 contexts); the working file is already in BT-08 mode and fails on build 9
- A's money check: FAIL P2 on coverage: the boosting-list and shop featured rows are logged "no featured prices" and never watched; wait for the row with the existing timeout
- A's count-up negatives: FAIL as intended on home, the hub and the configurator
