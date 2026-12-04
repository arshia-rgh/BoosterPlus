# ui-ux-pro-max · Review round 30 · build 33: F-1 (D2 news heading) and F-2 (D7 at 1280)

27 November 2026. Build 33 on `uxpro.localhost`.

**Served manifests** (`review-round-30/candidate.mjs`), matching the brief:
- storefront and moments `ae713c72`;
- admin `163cf182`;
- booster `c9c9a7dd`.

**Ground rules kept:** read-only, no server touched, no GPU.

**Evidence:** everything is in `review-round-30/`:
- `focus/r30.mjs`: D2 and D7;
- `focus/cls30.mjs`: cold-load CLS;
- `focus/p24.mjs`, `focus/jade25.mjs` and `focus/af2.mjs`: regression;
- `evidence/d7-accounts-1280.png`.

## Part 1 · Re-checks

| Item | Verdict | What I saw |
|---|---|---|
| D2 · news editor (my F-1) | **PASS** | Two articles, `/admin/news/{id}` and `?section=editor`, at 768, 1024 and 1440:<br>• the headings are `H1` "Article …" then `h2.section-heading` "Article body";<br>• axe `heading-order` is clean on all 12 loads;<br>• "Article body" has the same font size, weight, line height, letter spacing, margins and colour as a bare h3 placed beside it, so it looks unchanged. |
| D7 · admin tables (my F-2) | **PASS** | **Coverage:** every admin rail route (33) at 1279, 1280, 1366 and 1440: 132 views and 64 tables.<br>• No page scroll at any width.<br>• From 1280, no table runs past its region or `main`'s content box, and no data-table region scrolls.<br>• No mid-word break in any header, cell link or cell button at any of the four widths. That covers "Game", "Reduction" and the reference buttons.<br>• "Buyer pays" in the accounts header wraps at its space.<br>• Every data table's header is `position: sticky`.<br>**Accounts inventory at 1280:** the table ends at the content edge (1216, in line with "Add a PLAYORA account"), and "Game" is whole.<br>**Accounts price cells:** each one's text is "Buyer pays USD …". The prefix is visually clipped and not `aria-hidden`, so screen readers keep it. The amount is champagne.<br>See note N-1 on the catalog list. |

## Part 2 · Regression smoke

| Area | Result |
|---|---|
| Regression probe vs build 32 (`p30.jsonl` vs `p29.jsonl`, 158 probes) | **Storefront and admin overview:** unchanged.<br>**Only differences:** ±1 px on the hub's first service row, and the known intermittent hub and package shifts, which read 0.0002–0.0003 this run where they read 0 in round 29 (and the reverse on the package pages). These are the hub Shop count and wallet-chip follow-ups. |
| AF2 | Unchanged at four widths:<br>• "Legend V → Mythic", "412 skins", "In-game item";<br>• 4:3, no champagne on the plate, one height per row, titles once;<br>• 0 shifts from the featured grid. |
| Jade sweep | 378 route-views, 0 hits. |
| Money | Champagne and tabular, including the accounts price cells. |
| Cold-load CLS on changed routes | **News editor:** 0 on 10 loads.<br>**Admin lists:** small, consistent shifts (see N-2):<br>• Accounts inventory 0.0012–0.0059;<br>• Orders 0.0003–0.0004;<br>• Shop products 0–0.0003. |

## Notes (not fixes)

- **N-1 · Catalog editor's games list header isn't sticky.** The table (`catalog-games`) is a 5-row, 296 px list in `.catalog-admin`, not a data table, so a sticky header doesn't apply. Not a D7 regression.
- **N-2 · admin list toolbars shift on load.** At 80–100 ms the toolbar row nudges sideways only; vertical position is unchanged:
  - Accounts: `account-inventory-tools` and its tab links, 0.0016 per load;
  - Orders: `staff-refresh`, 0.0004.

  These are the filter controls filling in, not the tables build 33 changed, so they don't affect this round's fixes. Reserving the tab-count width would remove them; it belongs with the hub and wallet-chip shift follow-ups.

**AGREE:** both round-29 findings are fixed, and the regression smoke is clean. The two notes don't block.
