# ui-ux-pro-max: review round 7 (build 9, 20 November 2026)

Scope: `implementation/round-brief-7.md`, covering:
- BT-05 round 3 (hero hand-off);
- BT-06 round 2 (the round-6 fails);
- BT-07 round 1 (package, shop, shop item, accounts, account detail, news, article, How it works).

This is a read-only review on `uxpro.localhost:5301`, signed in again where a step needed it.

Evidence is in `review-round-7/`, with the raw numbers in `r7.json` and `r7b.json` and the scripts in `review-round-7/scripts/`.

**Evidence labels**
- **Static tier (headless):** plain headless Chromium (Playwright 1.63).
- **Headless GPU (checks passed):** the BT-06, package and shop-item runs, which counted `getContext("webgl*")`.

**Coverage**
- **Viewports:** 1440×900, 1024×768, 768×1024 and 390×844 at DPR 2.
- **Keyboard:** Tab through the shop item, account detail and package; Enter on the hero action.
- **Reduced motion:** `reducedMotion: "reduce"` on the package, shop item, news, accounts and How it works pages. No animation longer than 1 ms ran on any of them.

**Not failed, as the brief asks:**
- **Not in build 9 yet:** the 24/30 `/games` name with 120 px rows, no phone strip in the boosting band, and the hub thumbnail beside the h1.
- **Owner decisions:** `/catalog-assets/` art is ignored, the Games menu keeps its 64 × 64 art, and retired pictures stay in the public folders.

**A correction about my own method.** My first image-failure run aborted every request whose URL contained "thumb", "shop-items" or "service-cards". That included JavaScript chunks, so the page never hydrated, and it showed broken-image glyphs. Those glyphs were caused by my test, not by the build. The re-run blocks images only (`r7b.json` → `failures`) and is the one I report. I removed the first run's screenshots.

## Verdicts

| Batch | Item | Verdict |
|---|---|---|
| BT-05 r3 | Hero hand-off: D1 on an invalid climb; goal stars at the minimum; current stars empty | **PASS** (note N-1) |
| BT-06 r2 | R-035 featured row on the hub, boosting list and shop | **PASS** |
| BT-06 r2 | Mono subset only (`/games`, service-row counts) | **PASS** |
| BT-06 r2 | Game bar on the hub, the game current | **PASS** |
| BT-06 r2 | One failure path for assets 2, 3 and 7 and the Games menu thumbnail | **PASS** |
| BT-06 r2 | Signed-in header slots on public pages | **PASS** |
| BT-07 | R-063 package page | **PASS** (note N-2) |
| BT-07 | Owner A-Q6, `/catalog-assets/` ignored | **PASS** |
| BT-07 | No 3D on the package and shop item (A) | **PASS** (note N-3) |
| BT-07 | R-066 shop cards and "Packs" | **PASS** (stepper not observable in this fixture) |
| BT-07 | R-067 filter-options error | **PASS** |
| BT-07 | R-068 shop item, no gem scene | **PASS** |
| BT-07 | R-069 region notice | **PASS** (note N-4 on the icon) |
| BT-07 | R-070 accounts without a screenshot | **FAIL** (F-3) |
| BT-07 | R-071 alert endpoint | **PASS** |
| BT-07 | R-072 account detail actions | **PASS** (note N-5) |
| BT-07 | R-073 news and article | **FAIL** (F-2) |
| BT-07 | R-074 How it works | **PASS** |
| BT-07 | CLS 0 on every route | **FAIL** (F-1) |
| BT-07 | Money, featured prices as slots, no hero price | **PASS** |

## 1. BT-05 round 3: hero hand-off: PASS

At 1440, 1024 and 390 (`r7b.json` → `hero`; `hero-invalid-*.png`, `handoff-example-*.png`).

**Invalid climb** (Now: Mythic, Goal: Epic):
- "Build this climb" carries `aria-disabled="true"`, keeps `tabindex` 0, and is described by "Your goal must be above Mythic" plus the "Set goal to Mythical Honor" fix.
- Enter or a click stays on `/`, sends 0 requests and moves focus to that message line, which is in view.

**Valid climb** (Goal: Mythical Honor):
- `aria-disabled` goes away.
- The configurator opens with "We filled in Mythic to Mythical Honor. Change anything below.", current stars "" and goal stars "25" (Honor's minimum).
- The untouched example carries current "" and goal "0" ("Legend V, 0 stars"), so round-6 F-1 is fixed.

**N-1 (P2, consistency).** The two D1 states look different:
- **Hero:** the action is dimmed with `opacity: 0.45`. Its dark label on the dimmed jade is about 3.2:1.
- **Configurator:** the D1 Continue keeps opacity 1 with muted colours (8.2:1 in round 3).

Inactive controls are exempt from WCAG 1.4.3, so this isn't a FAIL. But one D1 should look the same everywhere, so reuse the configurator's muted style.

At 1024×768 the message line pushes the dimmed action to 802 px, which is acceptable: the valid state is still in the first screen.

## 2. BT-06 round 2

### R-035 featured row: PASS
`r7.json` → `bt06`; `hub-*.png`, `boosting-*.png`, `shop-*.png`.

On the hub ("Featured offers"), the boosting list ("Boosting highlights") and the shop ("Shop highlights"), at all four widths:
- 0 "Featured" badges and 0 chips;
- one "Not reserved…" line under the row;
- one link per card;
- every price a `data-money-slot` on a `data-money-card`;
- no Geist Mono on letters;
- the auto-fill grid: 4 tracks at 1440, 3 at 1024, 2 at 768, 1 at 390.

The row is now identical to home's.

### Mono subset only: PASS
`/games`, `/`, the hub, the boosting list and the shop request only `playora-sans-latin` and `geist-mono-subset` at all four widths. No `geist-mono-ascii`.

### Game bar on the hub: PASS
- **Hub:** the game bar (Mobile Legends, Boosting, Shop, Accounts, News, Reviews) is present at every width, and "Mobile Legends" is `aria-current="page"`. Reviews is reachable from the hub again.
- **Section pages:** the boosting list and shop mark their own section.
- **Header:** "Games" is not current on game pages.

### One failure path: PASS
Images only were blocked: game thumbnails, shop-item pictures, the Accounts card and account screenshots. On `/`, `/games` (with the Games menu open), the hub, the shop, the Weekly Pass item and the accounts list, at 1440 and 390, there was no visible broken image (`fail2_*.png`):
- the thumbnail goes and the name stands;
- the shop cards fall back to their typed tile;
- the Accounts row is text-only.

The accounts list is a separate case: see F-3.

### Signed-in header slots: PASS
Signed in as `maya`, with the session read delayed 2 s (`r7.json` → `chips`):
- `data-session-hint="checking"` is set from the first frame;
- "Sign in" is hidden;
- the action group holds one width throughout: 297 px (1440), 254 (1024), 328 (768) and 174 (390).

**CLS** is 0.0003–0.0016, down from 0.0007–0.003. What remains is a sub-pixel shift on `wallet-chip` as its figures arrive.

**Signed out:** there is no hint and "Sign in" shows.

**N-6.** At 390, signed in, `/games` also shows a 0.0044 shift in the game row (thumbnail 228 → 240). It is small; check it with the 120 px row change in the next build.

## 3. BT-07 round 1

### R-063 package page: PASS
`package-*.png`.
- **Ladder:** on `epic_to_legend` and `package_1`, at ≥ 768, the read-only Rank Ladder spans the left column (747 px at 1440) with the package's two endpoints ringed, e.g. "Epic V ★0" and "Legend V ★0".
  - It has 0 focusable controls, no frame and no caption.
  - "Included in this package" follows directly.
- **Phones:** at 390 the ladder becomes From / To rows ("Epic V ★0", "Legend V ★0") with the mini track.
- **Runtime:** no canvas, 0 WebGL contexts, CLS 0, and no `/catalog-assets/` request (A-Q6).

**N-2 (P2, copy).** "Included in this package" still labels its rows "Starting rank / division" and "Target rank / division". The configurator's card now says "Current rank" and "Goal rank"; use the same words here.

**N-3.** The package page still requests the `ascent-slot` and `ascent-model` chunks, with no canvas or context. B leaves retiring them to A in BT-10, and A's "no 3D anywhere" check passes. Please confirm they are gone after BT-10.

### R-066 shop cards: PASS
`shop-list-*.png`.
- No "P" mark on the list at any width.
- "55 / Diamonds", "275 / Diamonds" and "1412 / Diamonds" stay typographic; flag tiles carry the region.
- The Weekly Diamond Pass and the Elite Bundle show their asset 2 pictures (480 at 1×, 960 at 2×).
- No "For quantity" on any card.

The item page still shows "For quantity 0.5" (fixture data, as B notes). No fixture item has a choosable quantity, so I could not see the "Packs" stepper or check its total against the quote. B's `purchase.test` covers it.

### R-067 filter-options error: PASS
With `error` on `/games/mobile-legends/shop/filters`:
- a quiet line, "Filters didn't load.", with a "Try again" text button and a closed "Details";
- no jade "Retry filter options" and no `role=alert`;
- the 13 product cards stay primary (`shop-filter-error-1440.png`).

### R-068 shop item: PASS
On 55 Diamonds, 275 Diamonds, the Weekly Pass and an 86 Diamonds supplier item, at all four widths:
- no `<canvas>`, 0 WebGL contexts and no "Turn left / Turn right / Reset view";
- the asset 2 picture (`diamonds-tier1/2`, `pass-weekly`) fills the 16:10 aperture with `object-fit: contain`;
- CLS 0.

Showing a render on the diamond item page, beside the amount, is allowed by R-066.

### R-069 region notice: PASS
"Check your account region…" is on every item checked. It has:
- an amber wash `rgba(242,185,90,0.14)`;
- an amber 1 px border;
- a 16 px amber icon;
- no champagne.

Screenshot: `region-notice-1440.png`.

**N-4.** The icon is `warning-circle`, not the agreed info icon, because the sprite has none and adding one needs approval to fetch Phosphor's source. That is an asset decision, not a build fault.

### R-070 accounts: FAIL (F-3)
**What works:**
- With their own screenshots (the fixture serves one painting for every listing, which the register accepts as fixture data), the cards show them.
- The account detail's "Reviewed screenshot 1 of 3" caption is on the listing's own images, which is correct.
- Never key art; no console errors.

### F-3 (P2): a failed account screenshot falls back to the "P" logo tile, not the typographic card
- **Repro:** 1440, `/games/mobile-legends/accounts`, with image requests to `/api/v1/accounts/*/images/*` failing.
- **What you see:** every card shows a flat tile with the PLAYORA "P" mark (`accounts-blocked-1440.png`).
- **Why it fails:** R-070 gives a listing without a usable screenshot the typographic card (64 px rank emblem plus tabular hero and skin counts), and R-066 bans the "P" mark as a picture fallback. A screenshot that fails to load is, for the visitor, a listing without a screenshot.
- **Fix:** send the card's image failure through `useImageFailureRef` to the same `account-type-card` used when no screenshot exists (Mythical Glory, 128 heroes, 412 skins for this listing). Do the same on the detail page.

### R-071 alert endpoint: PASS
Under `empty`, "Get notified about accounts" loads games from `GET /api/v1/catalog/games`, with no 4xx/5xx and no console error.

### R-072 account detail: PASS
`account-detail-*.png`, `account-actions-1440.png`.
- The purchase summary is kept.
- Under the primary, "Refresh availability & terms" and "Save to favorites" are text buttons (no fill, no border, 44 px tall). They share one row at 1440 and 768, and wrap to two lines in the narrower summary column at 1024 and 390, which is acceptable.
- Tab order: primary → Refresh → Save → Ask about this account.

**N-5 (P2).** "Ask about this account" is a 152 × 22 link beside two 44 px buttons. It meets WCAG 2.5.8 through the spacing exception (an 8 px gap), but give it the same 44 px height so the three actions read as one group.

### R-073 news and article: FAIL (F-2)
**What works:**
- The news list has no "Artwork unavailable" at any width.
- Each card is text-led: kicker, title, date and read time, with only the digits in the mono subset ("18", "14", "11", "1"). No full mono font loads.
- Article pages have no caption under a cover, and their sources are listed ("Sources & attribution: Moonton patch notes").

### F-2 (P2): a stray "· PLAYORA" caption is left in every article body
- **Repro:** 1440 or 390, any article, for example `/games/mobile-legends/news/season-38-patch-notes`.
- **What you see:** between the bullet list and the quote there is a `<figure>` with no image, holding only `<figcaption> · PLAYORA</figcaption>`. It renders as a lone "· PLAYORA" line (y = 897 at 1440; `article-figure-1440.png`). It appears on all four fixture articles at both widths.
- **Why it fails:** R-073 removes the caption under article images, and B's note says "an article picture that fails leaves nothing behind". Here an image block without its picture leaves its credit line behind, with a dangling separator.
- **Fix:** when an image block has no loaded picture, render nothing for the whole `<figure>`. Move the credit ("PLAYORA") into "Sources & attribution" as the cover credit already is, and never print a caption that starts with "·".

### R-074 How it works: PASS
`how-*.png`.
- The page opens with the four-step "How buying works" track (the shared `buying-steps`, `data-step-track`).
- Then come Paying, Safety, Refunds and Selling as rows with 1 px top rules: two columns from 768, one at 390.
- No bullet lists, no pinned story, CLS 0.
- Selling as a fourth row and the Refunds wording are open copy points, as B notes.

### F-1 (P2): CLS on the shop list (1440) and the accounts list (768)
**Measured in 3 runs out of 3** (`r7b.json` → `clsRepeat`):

| Page | Width | CLS | When | Moving parts |
|---|---|---|---|---|
| `/games/mobile-legends/accounts` | 768 | **0.098** | 83–102 ms | `section.game-faq` and the `market-alerts` disclosure |
| `/games/mobile-legends/shop` | 1440 | **0.038** | 39–41 ms | the FAQ |

The same pages measure 0 at the other widths I tried (accounts 1024 and 390, shop 768).

**Cause** (`r7c` output, server HTML against hydrated):
- **Shop at 1440:** the server sends a short listing area, and the FAQ starts at y = 801. After hydration, the grid grows from 531 to 1,553 px and the highlights row (400 px) is inserted, pushing the FAQ to y = 2,255.
- **Accounts at 768:** the same thing happens: 1,293 → 2,401 px, plus the 395 px highlights row.

It only counts when the FAQ or alerts are in the first screen, which is why it depends on width. The brief's "CLS 0 on every route" did not cover these two widths.

0.098 is above the plan's 0.05 and close to Web Vitals' 0.1.

**Fix:** render the listing grid and the highlights row on the server, as the hub's featured offers now are. Or reserve their final height in the server HTML, with skeleton cards in the same grid and a fixed-height highlights slot. Then hydration moves nothing.

### Money and keyboard: PASS
- **Money:** every featured price on the hub, boosting list and shop is a slot, and the hero has no price (§2). A's build-9 money check passes in B's report.
- **Keyboard:** every stop on the three pages shows a 2 px ring. Tab order follows the visual order (primary, then secondary actions, then disclosures).

## 4. One line per item

- BT-05 hand-off: PASS. An invalid climb is D1 (focus moves to the reason, stays on `/`); valid hands over goal stars at the minimum (0 or 25), current empty. N-1: match the configurator's D1 look.
- BT-06 R-035 featured row: PASS. No badge or chips, one disclaimer, mono figures, money slots, auto-fill grid on the hub, boosting list and shop.
- BT-06 mono subset: PASS. No `geist-mono-ascii` on any route.
- BT-06 hub game bar: PASS. "Mobile Legends" current; Reviews reachable.
- BT-06 failure path: PASS. No broken glyphs with images blocked; text and typed fallbacks.
- BT-06 signed-in slots: PASS. Hint from the first frame; constant action width; CLS ≤ 0.0016.
- BT-07 R-063 package: PASS. Read-only ladder at the two endpoints, From/To on phones. N-2: rename "Starting / Target rank" rows.
- BT-07 A-Q6 and no 3D: PASS. N-3: `ascent-slot` and `ascent-model` chunks still load, for BT-10.
- BT-07 R-066: PASS. No "P" on shop cards, typographic diamonds, pass and bundle renders, no "For quantity" on cards. "Packs" not observable.
- BT-07 R-067: PASS. Quiet "Filters didn't load." with a text "Try again".
- BT-07 R-068: PASS. No canvas or inspect controls; contained picture.
- BT-07 R-069: PASS. Amber notice; `warning-circle` stands in for the info icon pending approval.
- BT-07 R-070: FAIL (F-3). A failed account screenshot shows the "P" logo tile, not the typographic card.
- BT-07 R-071: PASS. `/api/v1/catalog/games`, no errors.
- BT-07 R-072: PASS. Summary kept; two text buttons under the primary. N-5: make "Ask about this account" 44 px.
- BT-07 R-073: FAIL (F-2). A stray "· PLAYORA" figcaption sits in every article body.
- BT-07 R-074: PASS. Track first, then ruled two-column rows, no bullets.
- BT-07 CLS: FAIL (F-1). Accounts list 0.098 at 768 and shop list 0.038 at 1440 when the grid and highlights arrive after hydration.
- Money and keyboard: PASS.
