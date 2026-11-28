# Unslop: implementation review, round 7 (build 9)

Scope, from `implementation/round-brief-7.md`:

- BT-05 round 3, the hero hand-off;
- BT-06 round 2, the items that failed;
- BT-07 round 1, the product pages.

The three held BT-06 items (no phone strip, 24/30 names in 120 px rows, the hub thumbnail beside the h1) are not in build 9, so they are not judged here.

## How it was checked

- **Browser:** Playwright Chromium on the unslop review servers (storefront 5301), labelled **headless GPU (checks passed)**.
- **Viewports:**
  - d: 1440×900 at DPR 2, plus DPR 1 for some captures;
  - l: 1024×768;
  - t: 768×1024, mobile UA;
  - m: 390×844, DPR 3.
- **Fixtures:** signed out unless stated. The header check ran signed in as maya.
- **Scenarios:** `error` on the shop filters endpoint and `empty` on accounts.
- **Images:** the asset-2, asset-3 and asset-7 pictures were blocked for the failure-path check.
- **Screenshots:** in `screenshots/r7/`.

## Results

| Item | Verdict |
|---|---|
| BT-05 hero hand-off (D1 state, valid hand-off, PR-3 stars) | PASS |
| BT-06 R-035 featured row on the hub, boosting list and shop | PASS (one note) |
| BT-06 mono subset only, on `/games` and in the counts | PASS |
| BT-06 game bar on the hub | PASS |
| BT-06 image failure path (assets 2, 3, 7, Games menu) | PASS |
| BT-06 signed-in header slots | PASS (two notes) |
| **BT-06 `/games`: the Shop count arrives late and pushes the services line** | **FAIL 1** |
| BT-07 R-063 package page | PASS (two notes) |
| BT-07 R-066 shop cards and "Packs" | PASS (stepper not reachable on this fixture) |
| BT-07 R-067 filter error | PASS (one note) |
| BT-07 R-068 shop item | PASS |
| BT-07 R-069 region notice | PASS |
| BT-07 R-070 accounts typographic card | PASS by tests (no fixture case to see it) |
| BT-07 R-071 alert endpoint | PASS |
| **BT-07 R-072 account detail secondary actions** | **FAIL 2** |
| BT-07 R-073 news | PASS (one note) |
| BT-07 R-074 How it works | PASS |
| BT-07 A's lifecycle and money checks | PASS (one note) |

Money did not move in any case:
- the featured prices are money slots;
- there is no hero price, and the hero sent no POSTs;
- account and shop prices come from the fixture's published values.

## BT-05 round 3: hero hand-off: PASS

Run at 1440 and 390.

- **Invalid climb:**
  - Setting the current rank to Mythic above the Legend V goal turns "Build this climb" into the D1 state: `aria-disabled="true"`, opacity 0.45, still focusable.
  - The button is described by "Your goal must be above Mythic" and "Set goal to Mythical Honor".
  - Clicking or pressing Enter moves focus to that message, stays on `/` and sends nothing (`r7/hero-invalid-m.png`).
- **Valid climb:** Mythic → Mythical Glory hands off to `/boosting/custom` with "We filled in Mythic to Mythical Glory. Change anything below.".
- **Stars:**
  - The goal stars are set to 50, the minimum for Glory, matching what a fresh pick on Goal gives.
  - The current stars stay empty (PR-3).

## BT-06 round 2

### R-035 featured row: PASS, with one note

| Page | Badge | Disclaimer | Money slots | Links |
|---|---|---|---|---|
| Hub | 0 | 1 | 3 | each title |
| Boosting list | 0 | 1 | 1 | the title |
| Shop | 0 | 1 | 1 | the title |

The mono text is only the figures ("7", "2"). The shared row matches home (`r7/hub-d.png`).

**Note.** With three or fewer offers, the `auto-fill` grid still leaves empty tracks: one at 1440 on the hub, three on the boosting list and shop. Single-card rows also stretch the card's content into gaps. This is the round-5 note again; `auto-fit` would close it.

### Mono subset: PASS

- On `/`, `/games`, the hub, the boosting list and the shop, at four viewports, only `geist-mono-subset` loads.
- Mono text is limited to figures ("10", "7", "2").

### Game bar on the hub: PASS

- The hub now has "Mobile Legends* · Boosting · Shop · Accounts · News · Reviews", with the game as the current item.
- The header's "Games" is not underlined there.
- Each game page has exactly one underlined item, at all four viewports.

### Image failure path: PASS

With the thumbnails, shop items and service-card pictures blocked:
- no broken-image glyph appears anywhere;
- the shop pass and bundle tiles fall back to their names in type (`r7/fail-shop-d.png`);
- the `/games` and hub thumbnails and the home Accounts picture disappear and leave the text.

The Games menu thumbnail leaves its plain 64 × 64 tile, as designed.

### Signed-in header slots: PASS, with two notes

Signed in as maya, the header action group holds one width from the first frame to load:

| Viewport | Width |
|---|---|
| 1440 | 297 px |
| 1024 | 254 px |
| 768 | 328 px |
| 390 | 174 px |

Round 5's 194 → 297 jump is gone.

1. **A small shift remains inside the slot.** The chip itself moves 0.0003 at 1440 and 0.0006 at 1024 on the game pages (shift source `wallet-chip`), as its content replaces the outline. It is small, but it is the only header movement left. Align the chip's content to the slot's inline end so the swap doesn't move it.
2. **The fixture's cookie triggers the hint for signed-out visitors.**
   - The review fixture sets its `playora_review` cookie for every visitor after the first request.
   - On the review servers a signed-out visitor therefore gets the reserved slot, then "Sign in", with a 0.0007 / 0.0014 shift on game pages.
   - In production only `bp-customer-session` triggers the hint, so this is a fixture artefact.
   - Even so, `root.tsx` ships the fixture's cookie name in its production regex. Keep it out of production code, for example behind the dev or fixture build flag.

## FAIL 1: `/games` — the Shop count arrives after load and moves the services line

- **Repro:** open `/games` cold, signed out, at 1440 or 1024.
- **What happens:**
  - The services line renders "Boosting Shop Accounts News".
  - About 80 ms later "10+ items" appears after Shop and pushes "Accounts" and "News" 67 px to the right.
  - CLS is 0.0001 at 1440 and 0.0003 at 1024, every load. Shift sources are the `Accounts` and `News` spans, x 399 → 466.
- **Cause:** the count isn't in the server HTML (`curl /games` has no "10+").
- **Severity:** small in CLS terms, but it is a visible jump in the one line the row exists to show. B's "CLS 0 on every route and profile" doesn't hold on cold signed-out loads of `/games`.
- **Fix:** read the figures in the `/games` loader, as the hub now does for its offers, so the count is in the first HTML. Failing that, reserve the count's slot.

## BT-07 round 1

### R-063 package page: PASS, with two notes

- **Ladder:** the read-only ladder spans the left column at the package's endpoints (Epic V ★0 → Legend V ★0). It has no frame or caption, no tabbable stop and role `group`. "What's included" follows directly.
- **Phones:** From and To rows with the mini track.
- **No 3D:** no canvas.
- **Art:** `/catalog-assets/` art is ignored (owner decision).

1. **The goal label breaks before its stars.** At 1440 the goal label wraps as "Legend V" / "★0", leaving the star count orphaned under the stop, while "Epic V ★0" stays on one line (`r7/pkg-d.png`). Keep each endpoint label on one line with `white-space: nowrap` on the rank-plus-stars unit.
2. **The phone rows look like fields.** The read-only From and To rows keep the interactive rows' bordered boxes, minus the chevron, so they read as inputs. Drop the border, or use the surface tone without a stroke, so they read as facts (`r7/pkg-m.png`).

### R-066 shop cards and "Packs": PASS

- **Cards:**
  - no "P" mark anywhere;
  - diamond packs are typographic;
  - the weekly pass and bundles use their asset-2 pictures;
  - with pictures blocked they fall back to names in type;
  - no "For quantity" on any card.
- **"Packs" stepper:** absent on all eight items I opened. None has a choosable quantity in this fixture, so the stepper and its total-equals-quote rule can only be checked through B's `purchase.test`.

**Note.** Item pages read "For quantity 0.5", from the fixture's fractional minimum. If real supplier minimums can be fractional, this needs wording a buyer understands. That is B's open point.

### R-067 filter error: PASS, with one note

- **Setup:** `name=error&endpoint=/games/mobile-legends/shop/filters`.
- **Result:**
  - a single quiet line, "Filters didn't load.", with the icon in danger red and "Try again" as a text button;
  - the product grid stays in place, with 13 cards;
  - no jade primary (`r7/shop-filter-error-m.png`).

**Note.** "Details" below it is a full-width disclosure row with a rule and a chevron, so it weighs as much as a section. Make it a small inline "Details" text toggle after "Try again".

### R-068 shop item: PASS

- No canvas and no turn or reset controls.
- The item shows its asset-2 picture in a 16:10 aperture, contained (`r7/i275-d.png`).

### R-069 region notice: PASS

- "Check your account region" uses the amber caution style with an amber 16 px icon; no champagne.
- The icon is `warning-circle`, not the spec's info glyph. This is B's documented gap, pending approval of a sprite source. The acceptance asks for "amber with an icon", which is met.

### R-070 accounts: PASS by tests

- Every fixture listing has its own images (one shared painting, which the register calls fixture data), so the typographic card isn't reachable here.
- B's `account-type-card` and `account-presentation` tests cover the emblem, the counts and the absent "Reviewed screenshot" caption.
- On the listings that do have images, the caption is legitimate.

### R-071 alert endpoint: PASS

- Under `empty`, the accounts page shows "Get notified about accounts".
- The page reads `GET /api/v1/catalog/games`, with a 200 response and no 404 in the console.

## FAIL 2: R-072 — the account detail's secondary actions are not one row and don't match

- **Repro:** open `/games/mobile-legends/accounts/acc…0100` and scroll below the purchase summary.

| Viewport | "Refresh availability & terms" | "Save to favorites" | "Ask about this account" |
|---|---|---|---|
| 1440 | row 1 | row 1 | row 2 |
| 1024 | row 1 | **row 2** | row 2, offset |
| 768 | row 1 | row 1 | row 1, 11 px lower |
| 390 | row 1 | **row 2** | row 2, 11 px lower |

- **What's wrong:**
  - **Not one row.** The acceptance says the two secondary actions are "text buttons in one row". At 1024 and 390 they aren't.
  - **Two different sizes.** The two buttons are 16 px text in 44 px boxes. "Ask about this account" is a 14 px link only **22 px tall**, below the 24 px minimum target, on a different baseline. Three actions in two sizes on uneven lines is the most visibly unfinished spot in BT-07 (`r7/acc-actions-m.png`).
  - **Indented text.** The buttons keep their 16 px inline padding with no background, so their text starts 16 px inside the card's left edge.
- **Fix:**
  - Put all three in one `.text-actions` group: the same 16 px text, a 44 px minimum height, `padding-inline: 0` so the text lines up with the card edge, and `gap: var(--space-5)`.
  - It wraps as a group from 768 up.
  - Below 768, stack the three left-aligned in a column.

### R-073 news: PASS, with one note

- No "Artwork unavailable" and no shared key art.
- Every fixture article is text-led: kicker, title, date and "N min read", with the figures in the mono subset.
- The article page has no image caption.
- The fixture has no article image, so the own-image card is covered by B's `news-card.test`.

**Note.** At 1440 the wide lead card plus three cards leaves an empty cell at the bottom right (`r7/news-d.png`). With four articles, a 2 + 2 layout, or the lead alone over three, would close it.

### R-074 How it works: PASS

- The page opens with the shared four-step track, then two-column rows: Paying, Safety, Refunds, Selling.
- The rows have 1 px rules and no bullets.

### A's lifecycle and money checks: PASS, with one note

- **What I saw:** no canvas on any product page, at either width.
- **Note.** An `ascent-slot-*.js` chunk loads on every product page I opened (shop, items, accounts, news, How it works), and `ascent-model-*.js` also loads on the package page. Neither creates a renderer, so A's "no 3D" rule holds, but the bytes are unused there. This is for A's BT-10 clean-up, as B's notes already say.

## Keyboard and reduced motion

- **Keyboard:**
  - The hero's D1 button is focusable, and Enter moves focus to its reason.
  - Every game page has one game-bar link marked current.
  - The package ladder adds no tab stops.
  - The account detail's actions are all reachable, though FAIL 2 covers the 22 px link's target size.
- **Reduced motion:** nothing on these pages moves except the existing 140 ms hover transitions.
