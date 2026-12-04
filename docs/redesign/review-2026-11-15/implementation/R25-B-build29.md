# Build 29 (round 25 scope) · Implementer B · private build 5431–5433

26 November 2026. AF1–AF4 from `round-25-fixes.md` are in source and proven on the private build only. Nothing is written to `frontend/build`, and nothing is committed. I didn't touch 5301–5305 or 8100/8101.

## 1. Private build

| App | Manifest |
| --- | --- |
| Storefront | `manifest-8868067b.js` |
| Admin | `manifest-7990e351.js` |
| Booster | `manifest-1bdad96a.js` |

- It was built in a scratch copy with the same steps as `npm run build:<app>` and its postbuild, from the current source.
- The only file that differs from the source is `reviews/pages.test.tsx`, a test fix made after the copy (§4). It isn't in any bundle.
- Evidence is in `R25-B/checks/private29/`.

## 2. What changed, by item

| Item | Files | Change |
| --- | --- | --- |
| **AF1** | `admin/shell.tsx`, `admin/shell.css` | On the icon-only rail (768–1023, and collapsed from 1024), a count of two or more digits shows as "9+". The link's `aria-label` keeps the full count. The rendered count was already `aria-hidden`, so accessible names are unchanged. The pill keeps F-16's left-edge anchor (6 px overlap of the glyph) and is 16 px high with 1 px inline padding; the widest pill ("9+", 19.6 px) ends at x 55.6, inside the nav's 56. The tint now sits on an opaque canvas fill, so the icon never shows through the digits. The full rail (below 768 and expanded) shows the full count as before. |
| **AF2** | `catalog/featured-plate.tsx` (+ `featured-plate.test.ts`), `home/featured.tsx`, `catalog/game-discovery.tsx` | A featured plate shows its item's face. The offer carries no rank data, so the ranks are read from the title through the one rank-art map: a package shows its rank pair ("Legend → Mythic"), as in its list, and an account shows its rank emblem. A shop amount still shows its numeral, and anything unmatched keeps the kind name. No plate repeats its title (AE8). |
| **AF3** | `catalog/rank-ladder.css` | The ladder is a named size container. Below 880 px (a stop narrower than "Grandmaster" at the small size), the whole row is set at the micro size. The phone sheet does the same below 490 px. Every name in a row shares one size and one baseline. "Grandmaster" stays whole (F-12) and centres, spilling only into empty space. |
| **AF4** | `catalog/game-shell.css`, `resale/market.tsx`, `resale/marketplace.css` | (a) A page whose content ends in a band has no footer top margin, so the band meets the footer rule. (b) The first band's 32 px top-padding override is removed, so padding is symmetric on the P-6 scale (48/64/96). (c) The all-games `/accounts` list sits in one full-bleed sunken band, with the same padding and footer rule. |

## 3. Results

| Check | Result |
| --- | --- |
| Typecheck, lint (ESLint and Stylelint), format, on the final source | 0, 0, 0 |
| **Full Vitest, final source** | **0: 417 files, 3,141 tests** (new: `featured-plate.test.ts`). The run before it had 1 failure: `reviews/pages.test.tsx` "Leave without saving", which passes 5/5 on its own (§4). |
| `test:server`, home, experience and scene budgets (`--boundary`) | 0, 0, 0, 0. Homepage JS 5,400 B; shared CSS 8,709 of 9,216 B |
| **b29 acceptance (AF1–AF4)**, 390/768/1024/1440 | **48 of 48, motion on; 48 of 48, reduced motion** |
| b28 acceptance (round 24), regression | 69 of 69 and 69 of 69 |
| AC1–AC5 | 68 of 68 |
| b27 acceptance, regression | 113 of 125. The 12 failures are the "P-6 game" rule that AE12 replaced, unchanged from build 28. **F-16 passes again**: every badge overlaps its icon by 6 px or less. |
| P-4 label contrast | pass (worst 12.38:1) |
| AE7 jade sweep | 0 hits |
| Screenshots | `private29/shots/`, 9 pages × 4 widths × motion on and off |

### AF1 in detail (`b29-accept.jsonl`)

At 768 (icon rail) and on the collapsed rail at 1024 and 1440, with "2", "12" and "99+":

| Value | Shown | Lines | Height | Text inside pill | Lost to clipping |
| --- | --- | --- | --- | --- | --- |
| 2 | 2 | 1 | 16 px | yes | 0 px |
| 12 | 9+ | 1 | 16 px | yes | 0 px |
| 99+ | 9+ | 1 | 16 px | yes | 0 px |

- `scrollWidth − clientWidth` of the rail nav is 0 at every width.
- The link's accessible name is unchanged.
- The pill covers 18% of the icon box in every case.
- **3× crops** (`private29/badge-crops/`): `badge-768-2.png`, `badge-768-12.png`, `badge-768-99plus.png`, and the same for `badge-1440-collapsed-*`. The pulse glyph stays fully readable beside "9+".

### AF2, AF3 and AF4 in detail

- **AF2:**
  - home and hub, four widths: the package plate shows two rank emblems (Legend → Mythic);
  - the account plate shows the Mythical Glory emblem;
  - the fixture's only featured shop offer is a named pass ("Weekly Diamond Pass"), which has no amount and no rank, so it keeps the kind name, "In-game item", with the coins glyph;
  - no plate repeats its title.
- **AF3:**
  - 768: one ladder row, 13 px, one baseline, minimum gap 5 px between names;
  - 390 sheet: two rows, 13 px, one baseline each, minimum gaps 9.4 px and 17.9 px;
  - 1024: 14 px, which fits, with a 28.2 px minimum gap;
  - 1440: 13 px with a 22.8 px minimum gap, because from 1200 px the configurator's summary card narrows the ladder column below 880 px;
  - no soft hyphen anywhere.
- **AF4:**
  - boosting, shop, game accounts, news and `/accounts`, at four widths: the first band is sunken with symmetric padding (48/48, 64/64, 96/96 by width), it meets the footer with 0 px gap, it is full bleed, and there is no sideways scroll;
  - the hub keeps its alternation and ends on canvas.
- **Ladder size container:** every rank ladder (boosting list, custom, package, order record) fills its column's content box, measured the same as build 28.

## 4. Tests fixed for timing only

Two tests failed only under the full suite's load and passed 5/5 on their own. Each one read an element straight after the event that renders it. Each now waits for that element. The assertions and the product code are unchanged.
- `shop/browse.test.tsx`: the "Next products" link after a sort change (build 28 §4).
- `reviews/pages.test.tsx`: the "Leave without saving" dialog button.

## 5. Not covered

- The GPU steps (lifecycle, scene money, measure) were not run on this private build. Build 29 touches no scene code and no hub or banner loading. They run in §4 on the final hash after the write.
- No physical device, Safari or screen reader.
