# Round 30 · impeccable · build 33

**Build checked** (read from the served HTML on 27 November 2026; it matches the brief):

| Server | Manifest |
|---|---|
| 5301, 5304 | `manifest-ae713c72` |
| 5302 | `manifest-163cf182` |
| 5303 | `manifest-c9c9a7dd` |

**Method:**
- Headless Chromium 153 at DPR 2. Every non-GET request is aborted, and no GPU is used.
- 200% text is root `font-size: 200%`, as in `layout.spec`.
- Evidence is in `impeccable/r30-evidence/`:
  - **Re-checks:** `d2-news.mjs`, `d7.mjs` (results in `r30/d7.jsonl`), `d13.mjs`.
  - **Regression:** `af28.mjs`, `smoke30.mjs` with `pxdiff.mjs`, `jade-state.mjs`, `p24.mjs`, `workspaces.mjs moments`, `cls30*.mjs`.
  - **Logs:** `logs/`.

This round also covers what my round 29 didn't reach: D5, D13, the jade sweep, AF2, the moments and cold-load layout shift. Round 29's D1, D1b, D4, D6, D8–D12 and D14 passes stand, and builds 32 and 33 differ only in D2 and D7.

## Part 1 · Re-checks

| Item | Verdict | Evidence |
|---|---|---|
| **D2** news editor | **PASS** | On `/admin/news/{id}?section=editor` at 768, 1024 and 1440, "Article body" is now `h2.section-heading` under the record h1, and axe `heading-order` finds nothing. Its look is unchanged: 16 px, the same as build 32's h3. |
| **D7** admin tables | **PASS** | **Scope:** every admin route with a data table at 1024, 1279, 1280, 1366 and 1440: 105 views, 21 at each width.<br>**From 1280:** 0 tables past their region or the content edge (worst −1 px) and 0 page scroll. 0 mid-word breaks in headers or reference buttons, so "Game", "Reduction" and the `c0ffee00` refs stay whole. Headers are sticky at `--header-h` (64 px).<br>**Accounts:** the "Buyer pays" prefix is hidden on screen from 1280, and each price cell's text still reads "Buyer pays USD 24.99" (`r30/d7-1280_admin_accounts.png`).<br>**Below 1280:** the region scrolls sideways as designed (sticky at 0, prefix visible), the page never scrolls, and nothing breaks mid-word. |
| **D5** wallet top-up in terms review | **PASS** (fixture limit) | The review fixture can't put a top-up into terms review, because that needs a POST. The repository unit test `app/wallet/page.test.tsx` passes, including the terms-review case (24 of 24 together with the overview tests). |
| **D13** "Start with a game" | **PASS** | Maya has orders, so I emptied the `/api/v1/me/overview` response client-side; nothing was sent. At 390, 768 and 1440: one `nav` landmark, "Start with a game", holding one list per game, named by its game ("Mobile Legends"), with Boosting, Shop, Accounts and News links. axe is clean (0 violations, including `landmark-unique`), there's no sideways scroll, and the panel looks as before (`r30/d13-1440.png`). |

## Part 2 · Regression

| Area | Result |
|---|---|
| Storefront vs build 32 | Full-page pixel diff of home, the hub, the boosting, shop and MLBB accounts lists and `/accounts`, at 390 and 1440: **0 changed pixels** on all 12 pages. 0 page errors, 0 sideways scroll, 0 broken images. |
| Money | Every visible USD amount is champagne on all 12 pages, except the struck "was" prices, which are allowed. |
| Jade on state elements | 350 views, all three apps, at 1440 and 390: **0**. |
| AF2 featured plates | Home and hub at four widths, the same as round 28: "Legend V → Mythic" with two emblems, the Mythical Glory emblem with "412 skins", and the "In-game item" name plate. Every plate is 4:3 on `--surface-2`, with no champagne and one height per row, and each title is printed once. |
| Moments | **`p24.mjs`:** 112 rows against round 27 (build 30). The 16 rank-up rows and every other check are identical; the only differences are layout-shift readings and a 1 px hub row offset at 390 and 768. Build 31 to 33 is pixel-identical, so that offset is the "10+ items" line that build 31's restart restored.<br>**Moments on 5304** (reduced motion, four widths): 21 of 21 views match round 27 field for field once fixture clock values are masked. |
| Cold-load layout shift, storefront | Five fresh loads each of `/`, `/games`, the hub, the custom boost, `/sell/new`, `/account` and the missing-option page. **At 390:** 0 everywhere. **At 1440:** only the known `.wallet-chip` (0.00028) and `.service-row-text` shifts. |
| Cold-load layout shift, admin | **0** on the news editor, team/staff and the person wallet, at 390, 1280 and 1440.<br>Small shifts on three list pages, none from build 33 (see the P3 note below). |

## Findings

No P0, P1 or P2.

**P3 (follow-up, not blocking): small load shifts on admin list pages.**
- **Accounts inventory:** 0.0012–0.0016 on every load, with one 0.0059 outlier, from `account-inventory-tools` and the row links. It is also 0.0006–0.0016 at 1024 and 1279, where D7 doesn't apply.
- **Orders:** 0.0003–0.0007 from `staff-refresh`, at every width.
- **Shop products:** 0.0003 from table cells on 3 of 5 loads, at 1280 and 1440 only.

The Accounts inventory and Orders shifts predate the D7 rules. The Shop products one may come from build 32's wrapping primary cell. All are far below 0.1, and none was measured in earlier rounds.

The known follow-ups in the brief still stand: D11's repeated messages, the admin overview at 390, the composer and "Report a problem" losing text on Back, and the "10+ items" and wallet-chip shifts.

## Verdict

D2 and D7 pass. D5 and D13 pass within the fixture's limits. The storefront is pixel-identical to build 32. Money, jade, the AF2 plates and the moments are unchanged. The only new observation is the P3 set of small admin list-page shifts above.

AGREE: build 33 is done, apart from the P3 note on admin list-page load shifts (Accounts inventory up to 0.0059, Orders 0.0004, Shop products 0.0003).
