# Build 30 (round 26 scope) · Implementer B · private build 5431–5433

27 November 2026. AG1–AG4 from `round-26-fixes.md` are in source and proven on the private build only. Nothing is written to `frontend/build`, and nothing is committed. I didn't touch 5301–5305 or 8100/8101.

## 1. Private build

| App | Manifest |
| --- | --- |
| Storefront | `manifest-57d3fc6f.js` |
| Admin | `manifest-277d0ace.js` |
| Booster | `manifest-38784806.js` |

It was built in a scratch copy with the same steps as `npm run build:<app>` and its postbuild, from the current source. A's AE11 probe ran on the same source (manifest 57d3fc6f) and passed 5 of 5. Evidence is in `R26-B/checks/private30/`.

## 2. What changed, by item

| Item | Files | Change |
| --- | --- | --- |
| **AG1** | `catalog/rank-ladder.css` | **Phone sheet:** below a 490 px sheet, the grid is `repeat(auto-fill, minmax(5.75rem, 1fr))`, which gives 3 across on phones (the owner's D16 amendment), with 4 px inline cell padding. A two-word name wraps between its words before it reaches the border. **"Grandmaster":** it is `-0.02em` tighter at the same size. **Rows:** each keeps one size and one baseline (AF3), and there is no soft hyphen (F-12). At 490 px and above the 5 × 2 grid is unchanged. The tighter "Grandmaster" also gives the 768 boosting card's ladder at least 4 px between names. |
| **AG2** | `catalog/game-shell.css` | Inside a game band, the first child has no top margin. The last child has no bottom margin or padding, and its own last child has no bottom margin. The list's filter bar has no top margin; it would otherwise collapse out through its panel. |
| **AG3** | `resale/marketplace.css` | The `/accounts` heading keeps `--space-6` above its band, about 17 px from its text, as on game pages. The band's first and last children have no outer margins (AG2 on `/accounts`). |
| **AG4** | `orders/moment-slot.tsx` (one field, agreed with A), `orders/customer-workspace.tsx`, `orders/rank-up.tsx`, `orders/rank-up.css` | **Cause:** the P-3 rank-up block rendered only once the boost's refund and case reads answered (`completedClear`). When those reads landed after the order's first paint, the 230 px block was inserted and pushed the ladder, latest update and steps down. The ladder container from AF3 is not involved. **Fix:** while those reads run, the block renders "held", at its size with the emblem and rank `visibility: hidden` and the rank `aria-hidden`. The card's heading and reason stay visible. It is revealed in the same render that decides the moment, and removed if the reads find a refund or case. The coin is still gated on the decided moment, so nothing loads while held (A's condition). |
| AF2 note | `shop/artwork.tsx`, `catalog/featured-plate.tsx` | A featured shop item with no amount uses its shop tile's glyph (a pass shows the ticket) through the shop's own `shopKind`. |

## 3. Results

| Check | Result |
| --- | --- |
| Typecheck, lint (ESLint and Stylelint), format | 0, 0, 0 |
| Full Vitest, final source | 0: 417 files, 3,141 tests. `app/orders` passes 23 files and 383 tests, including A's AE11 case. |
| `test:server`, budgets (home, experience, scenes `--boundary`) | 0, 0, 0, 0 |
| **b30 acceptance (AG1–AG3)**, motion on / reduced | **60 of 60 / 60 of 60** |
| b29 / b28 acceptance (regression), motion on and reduced | 48 of 48 each; 69 of 69 each |
| AC1–AC5 | 68 of 68 |
| b27 acceptance | 113 of 125. The 12 failures are the replaced "P-6 game" rule, as in builds 28 and 29. |
| P-4 label contrast; AE7 jade sweep | pass; 0 hits |

### AG1 in detail (`b30-accept.jsonl`)

**Phone sheet** at 320, 360, 375, 390 and 430, on `/` and `/boosting/custom`, with Master, Grandmaster and Epic each selected: 30 of 30 in each motion mode.
- 3 columns at every one of these widths.
- Every name's text sits **at least 6.4 px** from its own cell's border (the acceptance is 4 px).
- No selection border crosses any name.
- Each row has one size (13 px) and one baseline, and gaps are 4 px or more.
- There is no sideways scroll and no soft hyphen.

**Ladders** at 768, 1024 and 1440 (boosting card and custom page):
- the closest neighbouring names are 4.6 px apart on the 768 boosting card;
- they are 6.4 px apart on the 768 custom page;
- each row has one size.

### AG2 and AG3

- **AG2:** boosting, shop, game accounts, news and `/accounts` at 390, 768, 1024 and 1440 have the same space above and below the content inside the band (within 2 px). At 1440 that is 96/96, including shop (was 119/180) and news (was 95/211).
- **AG3:** `/accounts` has 19 px at 768 and 17 px at 1024 and 1440 between the heading's text and its band. At 390 the sell link wraps under the heading, so the band sits 55 px below the heading's text.

### AG4 in detail (`order-cls.jsonl`, `order-cls-2.jsonl`)

| Order | Sections | Cold loads | Loads with any shift |
| --- | --- | --- | --- |
| f188c5f3, eligible (rank-up shown) | `/progress`, `/help` at 1440 and 390 | 100 plain + 60 at CPU ×4 | **0 of 160** |
| 60860a64, ineligible (completed boost with a case) | `/progress`, `/help` at 1440 and 390 | 100 plain + 80 at CPU ×4 | **0 of 180** |

**Reads forced 600 ms late** (`DELAY_READS=600`, 5 loads each):

| Order | Build 29 | Build 30 |
| --- | --- | --- |
| Eligible f188c5f3 | shift on every load: 0.0265 at 1440, 0.087 at 390 | **0** at both widths |
| Ineligible 60860a64 | 0 | **0.0265 at 1440, 0.087 at 390**: the held block is removed once the reads answer "not clear" |

- **No gap:** on the ineligible order the final card is identical to build 29 (494 px at 1440, no rank-up block).

## 4. Decision for the coordinator (AG4 trade-off)

In every natural cold load I ran (340 across both orders, two sections, two widths, plain and throttled), CLS is 0. With the reads forced late, the shift moves from eligible orders to ineligible ones (a refund or a case found). Its size is the same: **0.087 at 390, at or above the 0.05 threshold you named.** There are two ways to remove it:
- **(a) Hold the space only for orders likely to qualify.** For example, hold only when the order's own `updated_at` is inside the moment window, which a "pending" check already reads. This narrows the case but doesn't close it.
- **(b) Reserve the space with the card's heading instead of the emblem.** The heading would always lead and the emblem would slide in beside it. That is a P-3 layout change.

Unless you choose otherwise, build 30 keeps the current fix. It removes the eligible shift (the common, positive path), and the ineligible shift appears only when the reads land after first paint.

## 5. Not covered

- **GPU steps:** lifecycle, scene money and measure were not run on this private build. AG4 touches the order page only; the scene and hub code is unchanged.
- **Devices:** no physical device, Safari or screen reader. The forced-delay runs are a lab condition.
