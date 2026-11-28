# Art director · round 30 · build 33

27 November 2026. A focused re-check of my round-29 AI1 (D7 at 1280) and AI2 (the D2 news heading), plus a regression smoke, against `implementation/round-brief-30.md`.

The manifests match the brief:
- 5301 and 5304: `manifest-ae713c72` / `root-Bf1fyo_a`;
- 5302: `manifest-163cf182` / `root-F4j2xstW`;
- 5303: `manifest-c9c9a7dd` / `root-C7oQplLL`.

All runs were read-only (GET and HEAD only). In the test browser, axe ran with `bypassCSP`. No GPU was used. Evidence is in `r30/`: `r30.json`, `admin-accounts-1280*.png`, `admin-discounts-1280-table.png`, `news-editor-1280.png`, the home, hub and games full pages, and the smoke logs.

## Part 1: re-checks

| Item | Result | Evidence |
| --- | --- | --- |
| **AI2 / D2, news editor** | **PASS** | `/admin/news/5eed8606…?section=editor` at 768, 1024, 1280 and 1440: h1 "Article 5eed8606", then `h2.section-heading` "Article body" at 16 px/600, the same look as on build 32. axe heading-order, landmark-unique and document-title are clean at all four widths. |
| **AI1 / D7, admin tables** | **PASS** | 60 table views across every rail route, plus wallets, at 1024, 1280, 1366 and 1440.<br>• **1280, 1366 and 1440:** every table fits its region (it ends 1 px inside it: x 1215 against 1216, 1301 against 1302, 1375 against 1376). No region scrolls sideways, the page doesn't overflow, and every header stays sticky.<br>• **Headers and buttons:** no word breaks inside a header, button or link. "Game", "Reduction" and "Buyer pays" (which wraps at its space) stay whole (`admin-accounts-1280.png`, `admin-discounts-1280-table.png`).<br>• **1024:** unchanged; wide tables still scroll sideways inside their region, with no page overflow.<br>• **Accounts "Buyer pays":** each price cell still reads "Buyer pays USD …" in full. `.account-inventory-price-label` is visually hidden (absolute, `clip-path: inset(50%)`, 1 px), and the visible cell shows the champagne amount alone. |

## Part 2: regression smoke

- **Storefront:** the home, hub and `/games` full-page heights are the same as build 32 at all four widths (home 4818/4744/5027/5839 px, hub 2859/2794/3579/3706 px). Nothing scrolls sideways.
- **CLS:** 0 on home and `/games`. The hub shows 0.0002–0.0003 from `.service-row-text`, the known "10+ items" follow-up.
- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50"; the featured prices.
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** the same as round 28, one height per row.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none. It's unchanged.

## Notes

- **N-1 (P3, admin, not blocking):** in `/admin/discounts` at 1280, the last row's "Applies to" cell now wraps as "Everything All games" / "· 2 excluded", so a line starts with "·". The shared `Segments` rule (LISTS232) keeps "·" off a line start. That cell evidently builds its separators without `Segments`; it showed only after the column width changed. Using `Segments` there would fix it.
- **N-2:** the admin record-title size difference (news 20 px against 32 px on the shop and accounts editors) noted in round 29 remains. It is out of scope.

**AGREE:** AI1 and AI2 are fixed, and nothing has regressed. N-1 is a P3 follow-up.
