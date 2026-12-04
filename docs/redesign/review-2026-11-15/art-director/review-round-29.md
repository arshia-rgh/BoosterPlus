# Art director · round 29 · build 32

27 November 2026. Build 32 is checked against `implementation/round-brief-29.md`: the D1–D14 fixes, then a regression smoke.

The manifests match the brief:
- 5301 and 5304: `manifest-333072de` / `root-Bf1fyo_a`;
- 5302: `manifest-8a327bed` / `root-F4j2xstW`;
- 5303: `manifest-7721e37e` / `root-C7oQplLL`.

All runs were read-only. Only GET and HEAD went through, plus the stateless estimate, quote and `…/validate` POSTs that "Review order" needs. In the test browser, axe ran with `bypassCSP`. No GPU was used.

Evidence is in `r29/`:
- `r29.json`, `r29b.json`, `r29c.json` and `d8.json`;
- full-page captures of home, `/games` and the hub at five widths, and at 320 with 200% text;
- the D7, D8, D9 and D6 captures;
- `diff-home-1440-top.png`, a pixel diff against my round-28 capture.

## Part 1: the fixes

| ID | Result | Evidence |
| --- | --- | --- |
| D1 | **PASS** | At 320 with 200% text, `/` doesn't scroll sideways (scrollWidth 320). The h1 breaks inside "diamonds" and "accounts", which the D1 ruling accepts. At 100%, no h1 word breaks at 320, 390, 768, 1024 or 1440. |
| D1b | **PASS** | At 100%, the home and hub full pages are exactly as tall as my build-31 captures (home 4818/4744/5027/5839 px, hub 2859/2794/3579/3706 px). The pixel diff shows only emblem and medallion raster and animation frames and anti-aliasing; card borders sample identical. At 320 with 200% text, no row splits a word and nothing scrolls sideways; the text drops under the picture. |
| D14 | **PASS** | `/games` at 320 with 200% text: no sideways scroll and no word split. At 100% the row geometry is unchanged. |
| D2 | **PASS, apart from one missed heading (AI2, P3)** | Shop editor: h1, then h2.section-heading "Supplier status" and "Product details", 16 px/600. Accounts editor: h1, then h2.section-heading. `/sell/new`: h1, then h2.section-heading "Account". All three are axe clean (heading-order, landmark-unique, document-title), and the section headings keep their old size. The news editor's default Write tab is not clean (AI2). |
| D4 | Not checked live | Covered by B's unit test and e2e. A back-navigation timing check isn't something I can judge by eye. |
| D5 | Not checked live | It needs a wallet top-up POST, which my read-only rules block. B's new unit test covers it. |
| D6 | **PASS** | `/admin/finance/wallets/c0ffee00…` at 390: no "Grant spending credit" button, and "Editing needs a larger screen." is shown, matching the other locked decisions (`d6-wallet-390.png`). |
| D7 | **FAIL (P2): AI1** | No page overflow at 1280 or 1440, and the header row sticks on 15 of 16 list routes. But at 1280 the `/admin/accounts` table spills out of its region, and two headers break mid-word. See AI1. |
| D8 | **PASS** | At 320×800 with 200% text, the dialog is one scroll surface (the terms box keeps its own small scroller). The 501 px header scrolls away and the footer is sticky (540 to 800), so the body gets 540 of 800 px. At 390 the footer is 69 px with the champagne total. At 1024×600 it is unchanged: the footer is static, and "Continue to payment" sits at 503–555 after scrolling (`d8-review-*.png`). |
| D9 | **PASS** | On `/sell/new` with Mobile Legends chosen, the step heading, fields and "Save and add photos" share one left edge: x 304 at 1280, x 16 at 320. The fieldset has 0 border and 0 padding. |
| D10, D11 | Not reproducible here | The review fixture has no paused service (`paused: false` on every release in `world.mjs`). I rely on A's and B's evidence. |
| D12 | **PASS** | `/games/mobile-legends/services/missing` has the title "Option unavailable — PLAYORA" and is noindex. |
| D13 | Not reachable here | "Start with a game" renders only for a customer with no orders; maya has orders. axe on `/account` reports no landmark-unique violation. |

### AI1 (P2, blocking): two admin tables at 1280

Repro: owner session at 1280×800, with the sidebar expanded (the default).

1. **`/admin/accounts`** (`d7-admin-accounts-1280.png`, `d7-admin-accounts-1280-thead.png`):
   - **Spill:** the table is 932 px inside a 909 px `.data-table-region`, which is `overflow: visible` from 1280. It runs 22–23 px past the content edge: the toolbar ends at x 1216, the table at x 1238. That fails D7's own acceptance, "the table within its region".
   - **Broken header:** "Game" breaks inside the word ("Gam" / "e").
   - **Squeezed column:** "On sale" is about 100 px wide, so one row is 218 px tall.
2. **`/admin/discounts`** (`d7-admin-discounts-1280-table.png`): the "Reduction" header breaks inside the word ("Reductio" / "n").

At 1366 and 1440 both tables fit (995/995 and 1069/1069). No other rail route at 1280 spills or breaks a header word. B's D7 regression only covers supplier-price-sync. I have no 1280 capture of these two pages from build 31, so I can't say whether they changed in this build; they fail the D7 check at 1280 as built.

**Fix:**
- Header cells never break inside a word: `overflow-wrap: normal` (and no `anywhere` inherited) on `.data-table thead th`.
- Make the accounts columns fit 909 px. For example, drop the "Buyer pays" prefix in each amount cell, since the column header already says it, or let the region scroll sideways again for a table that can't fit.

**Acceptance:** at 1280, every admin list table's width is no more than its region, and no header word breaks; 1366 and 1440 are unchanged.

### AI2 (P3, not blocking): one heading D2 missed

On the news editor's default Write tab (`/admin/news/5eed8606…`, 1280), the h1 "Article 5eed8606" is followed directly by an h3 "Article body" (`news/blocks.tsx:51`). axe reports `heading-order` 1. The fix is the same as D2's: make it `h2.section-heading`. It was already there before this build, so it isn't a regression.

## Part 2: regression smoke

- **Money:** the account sweep is unchanged: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6, all champagne. "Amount due USD 283.50" is unchanged, and the purchase-review total is champagne.
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** the same as round 28 at every width: "Legend V → Mythic", Mythical Glory with "412 skins", "In-game item"; 4:3 on surface-2, one plate height per row, CLS 0.
- **Rank-up (A):** on 5304 at 1024 and 1366 it is in view on load (299–459 px), and one flag is written; with reduced motion no flag is written. It's unchanged.
- **CLS on cold loads:** 0 on home, `/games`, `/sell/new` and `/account`. The hub shows 0.0002–0.0003 from `.service-row-text`, the known "10+ items" follow-up.
- **The list pages** (boosting, shop, accounts, news): full-page heights are unchanged.

## Notes

- **N-1:** in the admin, a record's h1 is 20 px on the news editor but 32 px on the shop and accounts editors. That comes from older `.record-title` rules, not this build; I note it as an inconsistency for a later pass.
- **N-2:** at 320 with 200% text, the home h1 at 553 px tall fills most of the first screen. That is accepted under D1 and is the nature of 200% text, not a fault.

**OBJECT:** AI1 (P2). At 1280, `/admin/accounts` spills 23 px out of its table region and breaks "Game" mid-word, and `/admin/discounts` breaks "Reduction" mid-word. AI2 is a P3 follow-up and doesn't block.
