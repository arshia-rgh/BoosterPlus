# Impeccable: review round 7 (BT-05 round 3, BT-06 round 2, BT-07 round 1)

20 November 2026. Review servers on `impeccable.localhost` (5301–5303), build 9.
- **Browser:** headless Chromium; a fresh context per case.
- **Viewports:** 1440×900, 1024×768, 768×1024 and 390×844. Also 1100, 1199, 1280 and 1920 for the package ladder, and the money viewports 1024×900 and 1440×1200.
- **Reduced motion:** `reducedMotion: "reduce"` at 1440 and 390.
- **Input:** real clicks, Tab and Enter.
- **Evidence:** `screenshots/r7/` (PNGs, plus `r7-*.json` and `r7-header-slots.txt`).

Items listed in the brief as not in build 9 were not judged:
- the phone strip;
- the 24/30 `/games` name and its 120 px rows;
- the hub thumbnail beside the h1.

Also not judged as defects:
- `/catalog-assets/` package art being ignored;
- the retired pictures;
- the 64×64 menu art;
- `--fs-title`.

| Item | Verdict |
|---|---|
| BT-05 hero hand-off: D1 on an invalid climb, valid pairs carry over, goal stars handed over as the minimum, current stars empty | **PASS** |
| BT-06 R-035 featured row on the hub, boosting list and shop | **FAIL**: cards render 354 px tall, against home's 165 px |
| BT-06 mono subset only (`/games`, service-row counts) | **PASS** |
| BT-06 game bar on the hub, game as the current item | **FAIL**: keyboard. After load, the first Tab skips the skip link and the whole header |
| BT-06 one failure path (assets 2, 3, 7, Games menu thumbnail) | **PASS** |
| BT-06 signed-in header slots from the session hint | **PASS** |
| BT-07 R-063 package page ladder | **FAIL** at 1024–1280: emblems overlap, names collide, the ladder crosses the gutter |
| BT-07 R-066 shop cards | **PASS** |
| BT-07 R-067 filter-options error | **PASS** |
| BT-07 R-068 shop item still | **PASS** (frame-ratio note) |
| BT-07 R-069 region notice | **PASS** |
| BT-07 R-070 accounts typographic card | **PASS** |
| BT-07 R-071 alert endpoint | **PASS** |
| BT-07 R-072 account detail actions | **FAIL** (minor): not one row at 1024; mixed sizes |
| BT-07 R-073 news | **FAIL**: an orphan " · PLAYORA" caption in the article body |
| BT-07 R-074 How it works | **PASS** |
| BT-07 "no 3D anywhere" | **PASS** |
| BT-07 money: featured prices as slots | **PASS** on my capture. A's script found no rows on the boosting list and shop, so its PASS there is vacuous; see §3.9 |
| BT-07 measured "CLS 0 on every route" | **FAIL** on `/games/mobile-legends/accounts` and `/accounts` at 768, and intermittently on the shop at 1440 |

## 1. BT-05 round 3: hero hand-off, PASS

I made the climb invalid by setting **Now** to Mythical Glory while Goal stayed Legend V. At 390 the sheet made it Mythic, which gives the same state.

**Invalid state, at 1440, 1024, 768 and 390:**
- **Build this climb** stays an `<a>` with `aria-disabled="true"` and remains in the tab order.
- It is styled exactly like the configurator's D1 Continue: opacity 0.45 and `cursor: not-allowed`.
- It is described by the ladder message, "Your goal must be above Mythical Glory", which has a "Set goal to Mythical Immortal" fix button.
- The track hatches between the endpoints, and the label reads "Your climb" (`hero-invalid-*.png`).

**Pressing it (click, or Tab then Enter):**
- The address stays `/`, and the ranks are kept: Current Mythical Glory, Goal Legend V.
- Focus moves to `.rank-ladder-message`, which has a 2 px `--focus` ring and is in view (`hero-invalid-kbd-focus-1440.png`).
- The next Tab reaches the fix button.

**The fix button:** pressing it sets the goal, and **Build** becomes enabled. Focus stays on the (now empty) message line, and the next Tab is **Build**, so focus is not lost.

**Hand-off on a valid climb:**
- Epic V → Mythic: the configurator shows "We filled in Epic V to Mythic", with **Current stars empty** and **Goal stars "0"**.
- Mythical Glory → Mythical Immortal: Goal stars are "100", the minimum of the Immortal range (100–1000). This is the "goal rank's minimum" rule, not a literal 0, which is correct.
- Neither field is marked invalid on arrival.

**Reduced motion:** 0 running animations at 1440 and 390.

## 2. BT-06 round 2

### 2.1 R-035 featured row, hub / boosting list / shop: FAIL

**What passes on all three pages, at every width:**
- No badge.
- One "Not reserved…" note, under the row.
- Whole-card links through the title, using a `::after` cover.
- Auto-fill grid: 4 × 316 at 1440, 3 × 309 at 1024, 2 × 352 at 768 and 1 × 358 at 390.
- "7 remaining" and "Ends in N days" with only their figures in Geist Mono.
- Champagne price with a struck original.
- Every price has `data-money-slot` inside `[data-money-card]`.
- The row exists on the boosting list ("Boosting highlights") and on the shop ("Shop highlights"), with and without a pinned clock.

**What fails:** inside the game shell the card is not home's card.

| | Home | Hub / boosting list / shop |
|---|---|---|
| Card height (1440, 3 or 1 offers) | 165 px | **354 px** |
| Title top inside the card | 24 | 44 |
| Price margin | 0 | 16 px top and bottom |

- Gaps between title, detail, price and meta run 40–70 px and are uneven (`featured-1440-boosting.png` against `featured-1440-home.png`).
- At 390 the card is 296 px tall.

**Cause:** the shared `featured-row.css` resets nothing.
- In the game shell, the user-agent margins on `h3` and `p` (1 em) apply.
- `.experience p { line-height: 1.7 }` (legacy layer) applies to `.home-offer-price`, `.home-offer-detail` and `.home-offer-meta`.
- Home zeroes these elsewhere.

**Fix:** in `featured-row.css` (features layer), add `.home-offer :is(h3, p) { margin: 0; line-height: var(--lh-…) }`, so the card owns its rhythm (the `gap: var(--space-2)` grid). Then check that the hub card matches home's 165 px for the same content.

**On home, the note sits 0 px under the cards.** `.home-offer-note`'s `margin-block-start: var(--space-4)` is overridden there; it is 16 px in the shell. Use the same 16 px gap in both places.

### 2.2 Mono subset only: PASS
- **Font files:** `/games` at all four widths, home, the hub, the boosting list, the shop and the news list request only `playora-sans-latin` and `geist-mono-subset`, with no full-ASCII mono file.
- **What is set in mono:** on `/games`, only the figure "10". In the service-row and news counts, only the digits.

### 2.3 Game bar on the hub: FAIL (keyboard)

**Structure passes:**
- **Hub:** the bar shows Mobile Legends · Boosting · Shop · Accounts · News · Reviews.
- **Current item:** "Mobile Legends" carries `aria-current="page"` with the 2 px jade underline (`hub-top-1440.png`).
- **Header:** "Games" is not current on the hub, and on `/games` it is the only current item. The hidden menu copy of "Mobile Legends" also carries `aria-current`, but it isn't rendered.
- **Height and position:** 57 px and sticky; it scrolls sideways at 390.

**Keyboard fails:**
- **Repro.** Load any `/games/mobile-legends…` page at any width, wait for the page to settle (at least about 300 ms), then press Tab.
- **Result.**
  - The first Tab lands on the bar item *after* the current one: "Boosting" on the hub, "Shop" on the package page, "Accounts" on the shop.
  - The skip link, logo, Games, Help and Sign in are all skipped.
  - `document.activeElement` is still `body` before that Tab.
- **Comparison.** `/`, `/games` and `/how-it-works` start correctly with "Skip to content". A Tab pressed before the effect runs also starts correctly, at the skip link.
- **Cause.** `catalog/game-shell.tsx:276–279` calls `scrollIntoView({ block: "nearest", inline: "center" })` on the current bar link after every navigation. In Chromium this moves the sequential focus navigation starting point to that link.
- **Effect.** The skip link stops working as the first stop (WCAG 2.4.1 and 2.4.3).
- **Fix.** Scroll the bar's own scroller instead, and only when it overflows. For example: `const s = bar.current; const a = s.querySelector('[aria-current="page"]'); if (s.scrollWidth > s.clientWidth) s.scrollTo({ left: a.offsetLeft - (s.clientWidth - a.offsetWidth) / 2 })`. Then the first Tab is "Skip to content" on every game page.

### 2.4 One failure path: PASS
I aborted every non-brand picture (`page.route`). Pages checked at 1440, 768 and 390:
- `/`, `/games`, the hub, the shop and item 275;
- the accounts list and the news list.

Results:
- **No glyph:** no visible broken image (an `img` with `naturalWidth` 0) anywhere, and no "Artwork unavailable".
- **Shop list:** the pass and bundle cards fall back to their typed tiles ("Weekly Diamond Pass", "Elite Bundle", "Twilight Pass", "Collector Bundle"); diamond cards stay typographic (`fail-1440-shop.png`).
- **Games menu:** the 64×64 thumbnail is hidden (`vis=false`) and the menu keeps its text (`fail-menu-1440.png`).
- **Note (not a FAIL):** the failed thumbnail leaves about 92 px of empty indent before "Mobile Legends". Collapsing the tile would read better; this is designer's choice.

### 2.5 Signed-in header slots: PASS
I sampled the header action group's width and "Sign in" visibility on every frame for 4 s from first paint on `/games`, the hub and `/how-it-works`, at four widths.

| Session | Width per frame | "Sign in" | Hint |
|---|---|---|---|
| Signed in (maya) | constant 297 / 254 / 328 / 174 px (1440 / 1024 / 768 / 390) | never shown | `checking` throughout |
| Stale cookie | reserved width, then 194 / 151 / 293 / 44 px once the session answers | returns | `checking` → `none` |
| No cookie | constant, unchanged from round 6 | shown | none |

- **Signed in:** the final header shows the wallet chip "USD 65.61" in champagne and the avatar "M" in the reserved slots (`header-signed-1440.png`, `header-signed-390.png`). The round-6 194 → 297 jump is gone.
- **Stale cookie:** the one late change on a stale cookie is expected.

## 3. BT-07 round 1

### 3.1 R-063 package page: FAIL at 1024–1280

**What passes:**
- `epic_to_legend` and `package_1` show the read-only ladder at the published endpoints.
- There is no frame, no caption, no canvas and no focusable stop: Tab goes from the breadcrumb to Continue.
- "What's included" follows directly.
- On phones there are From and To rows with the mini track (`v-pkg-390.png`).

**At 1024–1280 the ladder doesn't fit its column:**

| Width | Ladder width | Stop pitch | Emblems (px) | Emblem overlap | Smallest gap between names |
|---|---|---|---|---|---|
| 1024 | 541 | 58 | 56 / 72 / 80 | 5–18 px at 3 places | **1 px** |
| 1100 | 586 | ~62 | 56 / 72 / 80 | up to 14 px | 4 px |
| 1199 | 643 | ~68 | 56 / 72 / 80 | 8 px | 10 px |
| 1280 | 653 | ~69 | 56 / 72 / 80 | 7 px | 4 px |
| 1440 / 1920 | 747 | 79 | 56 / 72 / 80 | 0 | 13 px |

What this looks like at 1024 (`v-pkg-1024.png`):
- The Epic and Legend rings overlap.
- "Mythical Mythical Mythical" runs together.
- "Epic V ★0" and "Legend V ★0" each wrap onto two lines.
- The Warrior emblem starts at x ≈ 13, outside the 32 px gutter.

D2 requires stops at least 84 px apart, a track of at least 760 px, and 40/56/64 emblems at 768–1023. The package left column is narrower than that everywhere. At 1440 it is a small miss (79 px, 747 px) and reads acceptably.

**Fix** (any one of these):
- (a) Use a container query on `.package-ladder`. Below 760 px, render the existing phone From and To rows, which are already built. Optionally, from 600 to 759 px, use the 40/56/64 tier with the pitch kept at 72 px or more.
- (b) Place the ladder full width above both columns until 1440, as the configurator's band does.

I prefer (a): it reuses existing parts. At ≥ 1440, either accept the 79 px pitch as a recorded deviation or let the ladder span to the column's full 760 px.

### 3.2 R-066 shop cards: PASS
- No "P" mark anywhere.
- "55 / 275 / 50 / 86 / 514 / 1412 / 2195 Diamonds" are typographic tiles, with tabular figures.
- The Weekly Pass, Elite Bundle, Twilight Pass and Collector Bundle show their asset-2 pictures at 1:1, filling the tile (`v-shop-1440.png`).
- No "For quantity" on any card, at any width.
- Grid: 4 columns at 1440, 3 at 1024 and 768, 2 at 390. No sideways scroll.

**Notes:**
- **"For quantity 0.5" on item pages.** The 275, 55 and Weekly Pass item pages still print it, with no stepper. That is the fixture's fractional minimum (register: fixture data; B lists it as open), so it is not failed. Real items with a fixed whole quantity should print nothing.
- **"Packs" stepper.** I could not see a choosable-quantity case in this fixture, so the stepper rests on B's tests.

### 3.3 R-067 filter-options error: PASS
I made `/games/mobile-legends/shop/filters` return 503 in my browser only, at 1440, 768 and 390. Above the search row:
- "Filters didn't load." with `role="status"` and no alert.
- The icon alone in the danger colour; the text muted.
- "Try again" as a jade text button, and a closed "Details".

There is no "Retry filter options" and no jade primary. The product grid still renders and leads the page (`shop-error-1440.png`).

### 3.4 R-068 shop item: PASS
- **No 3D:** no `<canvas>` and no "Turn left / Turn right / Reset view" on items 275, 55 and the Weekly Pass, at four widths.
- **The still:** the asset-2 picture, square, at 640–768 px intrinsic, drawn with `contain` (`v-item275-1440.png`).
- **Frame-ratio note:** the agreed spec is a 1:1 frame. Build 9 draws the square render inside a 16:10 surface: 755×472 at 1440, so the item itself shows at about 472 px square, close to the 480 px the 1:1 proposals named. That is within the spirit of the spec. B's notes describe it as "16:10" without flagging the deviation, so the parent should record it, or switch to `aspect-ratio: 1; max-inline-size: 480px`.

### 3.5 R-069 region notice: PASS
- Amber caution style: background `rgba(242,185,90,.14)` with a 1 px amber hairline, and no champagne.
- The icon is 16 px in amber, using `warning-circle`.
- I raised this item. A caution icon is the right signal here, so I accept `warning-circle` instead of "info", and no Phosphor download is needed.

### 3.6 R-070 accounts: PASS
The fixture gives every listing its own images, so I emptied `images` for the first two listings in my browser only (`page.route` on `/api/v1/accounts`).

**Typographic card, at four widths on both `/games/mobile-legends/accounts` and `/accounts` (`acc-type-1440-accounts.png`):**
- It appears on `surface-2` at the media's size.
- It shows a 64 px rank emblem that follows the listed rank: Mythic → Mythic, "Mythical Glory 60★" → Glory.
- Hero and skin counts ("125 heroes · 240 skins") are in tabular figures.
- The listing with its own image keeps it.

**Detail page:** the detail's stand-in state renders on the server, so I couldn't exercise it live; it rests on `account-type-card.test.tsx`. "Reviewed screenshot 1 of 3" appears only on a listing with its own images, which is correct.

### 3.7 R-071 alert endpoint: PASS
- The accounts pages request `/api/v1/catalog/games`.
- No 4xx responses and no console errors at any width.

### 3.8 R-072 account detail: FAIL (minor)
- **What passes:**
  - The purchase summary is unchanged: Base, fee, Total in champagne, Continue, and "Nothing is reserved or charged yet".
  - At 1440, 1280 and 768, "Refresh availability & terms" and "Save to favorites" are 16 px text buttons, 44 px tall, in one row under the summary.
- **What fails:**
  - **1024:** "Refresh" sits alone on one line, and "Save to favorites" wraps under it (y 996 against 1048), although both fit in the column (`acc-detail-actions-1024.png`).
  - **Mixed sizes, at every width:** "Ask about this account" is a 14 px link, 22 px tall, beside two 16 px / 44 px buttons. On the 1024 row their text baselines differ by about 12 px.
  - **Target size:** a 22 px target is under the 24 px of WCAG 2.5.8.
- **Fix:**
  - Put the three actions in one `flex-wrap` row with `column-gap: var(--space-4)`, all the same text-button style (16 px, 44 px targets).
  - Let "Ask about this account" be the item that wraps first, so Refresh and Save always share a line at ≥ 768.

### 3.9 Money: PASS on my capture; A's evidence gap
A's build-9 log says the boosting list and the shop render no featured row. On 5301 they both do, with or without a pinned clock (§2.1), so A's money step logged "no featured prices" there and passed without checking anything.

I ran A's procedure myself on the hub, the boosting list and the shop at 1024×900, 1440×900 and 1440×1200:
- scroll each price into view;
- hover its card;
- take 12 captures 70 ms apart of the text, position, transform and opacity.

Every price had **1 distinct frame**. There is no hero price.

**For the parent:** have A re-run `check-scene-money.mjs` against the review build, where these rows exist, so the script's own PASS covers them.

### 3.10 R-073 news: FAIL
- **What passes:**
  - The list uses text-led cards (kicker, title, date and "N min read"), with only the figures in Geist Mono and the subset font only.
  - No "Artwork unavailable" and no cover slab.
  - The lead card keeps its wide column with no empty row (`v-news-1440.png`).
  - The article has no cover caption, and "Sources & attribution" is present.
- **What fails:**
  - **Repro:** `/games/mobile-legends/news/season-38-patch-notes`, any width, between the bullet list and the quote.
  - **Result:** an empty `<figure>` 24 px tall whose only content is the caption " · PLAYORA".
  - **Cause:** the body image block has no picture (the fixture serves none). `ArticleImage` renders nothing, but `news/content.tsx:278–281` still prints the caption, and its separator, with empty text.
  - **Contradiction:** B's notes say "an article picture that fails leaves nothing behind".
- **Fix:**
  - Render the figure only when the picture is present and loaded, using the shared `useImageFailureRef` path. On failure, drop the whole `<figure>`, caption included.
  - Build the caption as the video branch does: `text`, then `" · "` only when both `text` and `source` exist.
  - Apply the same to the gallery branch (`:311–314`).
  - Keep the credit in "Sources & attribution".
- **Not verifiable on this fixture:** the "own image on the card at the card aspect, reserved ratio, no shift" case. The fixture has no article images, so it rests on `news-card.test.tsx`.

### 3.11 R-074 How it works: PASS
- The page opens with the four-step track: Choose, Details, Review, Pay, with the numbered node track.
- Then come Paying, Safety, Refunds and Selling as two-column rows with 1 px rules.
- There are no bullets at any width (`v-how-1440.png`).
- Selling as a fourth row is a copy-review question, not a defect.

### 3.12 No 3D anywhere: PASS
- **Product routes:** 0 `<canvas>` on all 11 product routes at four widths, including `epic_to_legend`, `package_1` and the 55 Diamonds and 275 Diamonds items.
- **Scene bytes:** no scene-chunk requests.
- **A's lifecycle log:** I read `b9-lifecycle.log`; it agrees.

### 3.13 Measured "CLS 0 on every route": FAIL
CLS from a `layout-shift` observer installed with `addInitScript`; repeated loads, with no input:

| Route | Width | Page left still | Wheel-scrolling during load |
|---|---|---|---|
| `/games/mobile-legends/accounts` | 768 | **0.098, 0.098** | 0.72, 0.31 |
| `/accounts` | 768 | **0.088, 0.088** | 0.047, 0 |
| `/games/mobile-legends/accounts` | 1440 | 0, 0 | 0.052, **0.46** |
| `/games/mobile-legends/shop` | 1440 | **0.038** in 4 of 5 loads | 0.038 |

On a still page, all of these happen within the first 40–100 ms.

**Cause, accounts:**
- The listing grid renders on the client from `/api/v1/accounts`.
- The first paint shows an empty grid, with the alert disclosure (`market-alerts`) and the FAQ in view at y 867 and 956.
- About 90 ms later, `main` grows from 1132 to 3262 px and pushes both out of view.
- If the visitor scrolls while it loads, the footer jumps too: 0.46.

**Cause, shop:** the first paint has a short `main` (978 px), which then grows to 2432 px. The FAQ shifts by about 0.038.

**Fix:**
- Render the first page of listings on the server, as the shop grid already does. Or reserve the grid with as many skeleton cards as the server's count (`aspect-ratio` media plus fixed text lines), so the alert and FAQ are placed below the final height from the first paint.
- For the shop, find what lands after first paint above the FAQ. The filter row or the highlights row is the likely cause. Reserve its block size.

B's measurement covered a fixed route list, and these two pages weren't on it. Please add `/accounts`, `/games/:slug/accounts` and the shop at 768 and 1440 to the measurement set.

## 4. Notes, not FAILs
- **Package "Your package" panel.** On a fresh load it reads "1 of 4 details added · Selections changed. Check again for an updated result.", although the visitor has changed nothing. The pre-filled timezone seems to count as a change. That is BT-04 territory; flagging it for the next batch.
- **Shop item price colour.** The item price "USD 5.20" is `--text` white (`.ui-price-range`). Every other money figure on these pages is champagne: the package price, cards and featured rows. Consider `--money` here for consistency (D1).
- **One featured offer at 1440.** On the boosting list and the shop, a single 316 px card leaves three empty columns. That's acceptable with auto-fill (round-5 note).
