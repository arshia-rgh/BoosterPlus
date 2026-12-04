# design-taste-frontend · Review round 7, build 9 (20 November 2026)

**What I checked:** build 9 on `taste.localhost` 5301, against `implementation/round-brief-7.md`, the register's final specs (R-035, R-063, R-066 to R-074, PR-3, D1) and B's reports (`BT-07-B.md` §1–§4, `BT-07-B-notes.md` §1).

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2. Keyboard was checked on every changed control. Reduced motion was checked at 390 through the device setting.

**How:** headless Chromium (Playwright). I took computed styles and DOM measurements, used PerformanceObserver for layout shift (CLS), and logged network and console output. Failure states were forced by aborting image requests.

**Evidence:**
- scripts in `measurements/r7-*.mjs`;
- raw output in `r7/hero.json`, `bt06.json`, `feat2.json`, `fail-hint.json`, `bt07.json` / `bt07.log` and `acc.json`;
- screenshots in `r7/`.

**Not failed, per the brief:**
- the three held items that aren't in build 9: the phone band gap, the 24/30 `/games` name with 120 px rows, and the hub thumbnail beside the h1;
- `/catalog-assets/` package art being ignored;
- the fixture's single account painting and its 0.5 supplier quantity.

## Verdict per item

| Item | Verdict | Summary |
|---|---|---|
| **BT-05 r3** hero D1 (invalid climb) | **PASS** | "Build this climb" is `aria-disabled`, stays focusable, and is described by the ladder message. Enter or a click keeps the visitor on `/`, moves focus to the message, and offers "Set goal to Mythical Honor". |
| **BT-05 r3** PR-3 hand-off | **PASS** | Goal stars are handed over at the goal rank's minimum: 0 for Legend V, 50 for Mythical Glory. Current stars stay empty. The restored-choices notice names the pair. Same at 1440 and 390. |
| **BT-06 r2** R-035 featured rows | **PASS** | On the hub, the boosting list, the shop and home: no badge or chips, the disclaimer once, one link per card, figures in the mono subset, and every price a money slot. |
| **BT-06 r2** mono subset | **PASS** | Every page I loaded requests only `playora-sans-latin` and `geist-mono-subset`, at all four widths. On `/games`, only "10" is set in mono. |
| **BT-06 r2** hub game bar | **PASS** | On the hub, "Mobile Legends" has `aria-current="page"` with the underline. Header "Games" is current only on `/games`, so each page has one underline. |
| **BT-06 r2** image failure path | **PASS** | With assets 2, 3 and 7 aborted, there are 0 broken-image glyphs on `/games`, `/`, the hub, the shop list and an item page, and none in the Games menu. Thumbnails drop and the name stands alone; shop cards fall back to their typed tile. |
| **BT-06 r2** signed-in header slots | **PASS** | Signed in as maya, the action group's left edge doesn't move from the first frame at 1440, 1024 and 768. At 390 the header causes no layout shift. The largest header shift is 0.0006, at 1024, from the chip filling its slot. |
| **BT-07** R-063 package ladder | **FAIL** (narrow) | At 1024 the read-only ladder is squeezed into a 541 px column: stops are 58 px apart, and the "Mythical …" labels run into each other. |
| **BT-07** R-066 shop cards | **PASS** | Diamond packs are typographic; passes and bundles lead with their render; items without a picture get a name tile; no "P" mark and no "For quantity" on any card. |
| **BT-07** R-067 filter error | **PASS** | Under `scenario=error`: a quiet `role="status"` note reading "Filters didn't load.", a jade text "Try again", the icon alone in the danger colour, the code behind "Details", and the grid still shows. |
| **BT-07** R-068 shop item | **PASS** | No canvas and no inspect buttons. The diamond tier render fills a 16:10 aperture with `contain` (755×472 at 1440, 358×224 at 390). |
| **BT-07** R-069 region notice | **PASS** | Amber background, an amber hairline and a 16 px amber icon; no champagne. |
| **BT-07** R-070 accounts fallback | **FAIL** (narrow) | When a listing's screenshot fails to load, the card and the detail page show a large empty frame with the "P" mark, and the detail still says "Reviewed screenshot 1 of 3". |
| **BT-07** R-071 alert endpoint | **PASS** | No 4xx or 5xx and no console errors on the accounts pages at any width. The alert form opens with its fields. |
| **BT-07** R-072 account summary | **PASS** (note) | The summary is kept, and the text buttons sit under "Continue". See note 3 on how they wrap. |
| **BT-07** R-073 news | **FAIL** (narrow) | The list and the cards are right: text-led, mono date and read time, no "Artwork unavailable". The article body still prints an orphan "· PLAYORA" caption for an image block with no image. |
| **BT-07** R-074 How it works | **PASS** | The four-step track comes first, then Paying, Safety, Refunds and Selling as two-column rows (264 / 792 at 1440) with 1 px rules. No bullets; one column at 390. |
| Assets in use (emblems, shop items, Accounts card) | **PASS** | Emblems carry the package ladder and the cards; shop renders appear only where they belong; the Accounts card sits in the home row. All of them fail cleanly. |
| No 3D | **PASS** | 0 canvases on every BT-07 page at all four widths, matching A's lifecycle check. |

On all BT-07 pages there is no sideways scroll at any width. Reduced motion at 390 computes card transitions at 0.00001 s.

## FAIL details

### F-1 · R-063: the read-only ladder doesn't fit the 1024 column

- **Repro:** open `http://taste.localhost:5301/games/mobile-legends/packages/epic_to_legend` at 1024×768.
- **Screenshot:** `r7/pkg-ladder-1024.png`.
- **Measured** (`r7-clip.mjs`):
  - the ladder is 541 px wide, filling the column;
  - 10 visible stops at a 58 px pitch, with 56 px emblems;
  - all ten names wrap or touch: "Mythical Honor", "Mythical Glory" and "Mythical Immortal" read as one run, "MythicalMythicalMythical";
  - the endpoint labels break into "Legend / V ★0".
- **Other widths:**
  - 1440: a 747 px column at about 75 px pitch. Names wrap to two lines but stay separate, which is acceptable.
  - 390: the From/To rows, which are correct.
- **Why it fails:** D2 (agreed in the plan) puts the ladder's stops at least 84 px apart at ≥ 1024. Here the names, which are the ladder's only text, become unreadable.
- **Fix:**
  - Make `.package-ladder` a size container, and switch to the existing phone From/To rows when the container is under about 640 px wide, so 1024 gets the rows.
  - Keep the ten-stop ladder from 640 px of container width up, so the 1440 and 768 columns keep the picture.
  - Do not shrink the emblems further.
- **Acceptance:**
  - at 1024 the package page shows the From/To rows with the two emblems, and no name overlaps;
  - at 1440 the ladder is unchanged;
  - on every width, any two stop names have at least 8 px between them.

### F-2 · R-070: a failed listing screenshot falls back to the "P" mark and keeps the "Reviewed screenshot" label

- **Repro:** abort `/api/v1/accounts/*/images/*` (any slow or expired media does the same), then open `/games/mobile-legends/accounts` and `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100`.
- **Viewport:** 1440, and the same on every width.
- **Screenshots:** `r7/acc-blocked-unts.png` (list), `r7/acc-blocked-0100.png` (detail).
- **Observed:**
  - each card's 424×264 frame is empty apart from a faint "P" logo tile;
  - the detail page shows a 755×472 empty frame with the "P", three "P" thumbnails, and still reads "Reviewed screenshot 1 of 3" with "View full screen".
- **Why it fails:**
  - R-070's agreed fallback is the typographic card: emblem at 64 px, tabular hero and skin counts, `surface-2`. It also says never to label stand-in art "Reviewed screenshot".
  - R-066 retired the "P" mark as a product placeholder.
  - B's own failure path (fix 4) already does this for news, shop items and thumbnails; account screenshots are the one surface left out.
  - Because every fixture listing has its own images, this failure path is the only way a reviewer can reach the typographic card on the review servers.
- **Fix:** run account screenshots through `useImageFailureRef`. When the lead screenshot fails:
  - render the typographic card in its place;
  - drop the "Reviewed screenshot N of M" label, the thumbnails and "View full screen" for the failed images;
  - keep the label only for images that actually loaded.
- **Acceptance:** with account images aborted:
  - list cards and the detail page show the emblem card with hero and skin counts;
  - no "P" mark and no "Reviewed screenshot" text;
  - 0 broken images.

### F-3 · R-073: an orphan "· PLAYORA" caption in the article body

- **Repro:** open `http://taste.localhost:5301/games/mobile-legends/news/season-38-patch-notes`.
- **Viewports:** all four. Screenshot: `r7/p-art-1440.png`, under the bullet list.
- **Observed:** a lone line "· PLAYORA" (a `figcaption`) where an image block has no image. It's the empty title plus the separator plus the credit.
- **Why it fails:** R-073 removes the caption under article images and asks for nothing in place of missing art. The register's own problem statement names this "PLAYORA" caption.
- **Fix:**
  - When an image block has no image, or its image fails, render nothing for the block.
  - When a caption has no title, don't print the leading "·".
  - Keep the credit only beside an image that is shown.
- **Acceptance:** 0 `figcaption` elements on this article in the fixture, and no stray "· PLAYORA" text at any width.

## Notes (not failures)

1. **The featured grid's empty column.** In round 6 I listed "no empty column at 1440 with three offers" as acceptance for F-1. That contradicted the agreed `auto-fill` spec and my own round-5 note, so I withdraw it. Build 9 keeps the fourth track empty on home and the hub (332 px), which is correct.
2. **Highlight rows with one offer.**
   - On the boosting list, shop and accounts, the single highlight card is about 266 px wide and tall, with roughly 40 px between title, description, price and end time (`r7/hl-boosting-1440.png`, `r7/p-shop-1440.png`). It reads as stretched.
   - On these lists it also uses a different card language (a bordered box with text inside) from the package and shop cards above it (art panel, text below, no border).
   - Fix: let the card height follow its content, and consider matching the list's own card style when the row holds one offer. This is not part of R-035's agreed spec, so it's not a FAIL.
3. **R-072 button row.**
   - At 1440, "Refresh availability & terms" and "Save to favorites" share a row, and "Ask about this account" wraps under them.
   - At 1024 and 390 all three stack.
   - That still reads as one quiet group under the primary. If the parent wants one row, Ask should be the one to move: it is a contact action, not a page action.
4. **Shop item price colour.**
   - On the item page the price "USD 1.10" is `--text` (238, 243, 236) set in mono. The cards and every summary set money in champagne.
   - Champagne-for-money is a standing rule, so the item page is the odd one out (`r7/item100-top-390.png`).
   - It isn't one of BT-07's R items. Fix it in the next pass over the item page.
5. **Hero D1 cursor.** The aria-disabled "Build this climb" shows `cursor: not-allowed` at 0.45 opacity. D1's point is that the button still works and explains what to fix. A not-allowed cursor tells mouse users not to press it, so use the default pointer.
6. **The package page on first load** ends with a "Your package" card: "1 of 4 details added … Selections changed. Check again for an updated result." Nothing has changed yet on a fresh load. This belongs to the package form (R-064 and R-065), not to BT-07's items.
7. **The R-069 icon.** `warning-circle` in place of "info" is the right glyph on merit: the notice is a caution about the account's region, not neutral information. I would not add the Phosphor "info" icon for this.

## What passed, with evidence

**Hero D1 and PR-3** (`r7/hero.json`, `r7/hero-invalid-1440.png`, `r7/hero-handoff-cfg-*.png`):
- Set the current rank to Mythic against the goal Legend V. The message reads "Your goal must be above Mythic", with "Set goal to Mythical Honor".
- The button's `aria-describedby` points at the message.
- Enter keeps the URL `/` and puts focus on `.rank-ladder-message` (tabindex −1). A forced click also stays on `/`.
- Fixing the goal to Mythical Glory re-enables the button. The configurator then opens with "We filled in Mythic to Mythical Glory", current stars empty and goal stars 50.
- Untouched, the example climb hands off Epic V → Legend V with goal stars 0.

**R-035 rows** (`r7/bt06.json`, `r7/feat2.json`): at all four widths, 0 badges, 1 disclaimer and 1 link per card. Mono figures only ("7", "2"). The track counts are 4 / 3 / 2 / 1 on the hub and home, with one offer on the boosting and shop rows.

**Signed-in header** (`r7/fail-hint.json`, `r7/hint-games-390.png`):
- The action group's right offset stays at 361 / 515 / 352 px from the first frame to the chips filling in, at 1440, 1024 and 768.
- At 390 the wallet chip "USD 65.61" fits beside the menu button with no header layout shift.

**Product pages:**
- **R-066:** the shop list grid is 4 / 3 / 2 / 2 columns of square tiles; renders use `object-fit: cover`.
- **R-067:** the filter-error note has `role="status"`, the button is a text button in jade, and no "Retry filter options" remains.
- **R-071:** API traffic shows only 200s.
- **R-072:** base, fee and total are champagne, "Nothing is reserved or charged yet" is kept, and the text buttons have no border or fill.
- **R-074:** the track sits at y≈320, above Paying.

## One line per item

- BT-05 r3 hero D1 (invalid climb): PASS
- BT-05 r3 PR-3 hand-off (goal stars at the rank minimum, current stars empty): PASS
- BT-06 r2 R-035 featured rows (hub, boosting, shop, home): PASS (my round-6 "no empty column" acceptance withdrawn; `auto-fill` is correct)
- BT-06 r2 mono subset only: PASS
- BT-06 r2 hub game bar, one underline: PASS
- BT-06 r2 image failure path (assets 2, 3, 7, Games menu): PASS
- BT-06 r2 signed-in header slots: PASS
- BT-07 R-063 package ladder: FAIL, narrow (1024: 58 px pitch, "Mythical …" labels collide; use the From/To rows when the container is under about 640 px)
- BT-07 R-066 shop cards: PASS
- BT-07 R-067 filter error: PASS
- BT-07 R-068 shop item, no 3D: PASS
- BT-07 R-069 region notice amber: PASS (`warning-circle` is the right icon)
- BT-07 R-070 accounts fallback: FAIL, narrow (a failed screenshot shows the "P" mark and "Reviewed screenshot 1 of 3"; route it to the typographic card)
- BT-07 R-071 alert endpoint: PASS
- BT-07 R-072 account summary: PASS
- BT-07 R-073 news: FAIL, narrow (orphan "· PLAYORA" caption in the article body)
- BT-07 R-074 How it works: PASS
- Assets in use: PASS
- No 3D: PASS
