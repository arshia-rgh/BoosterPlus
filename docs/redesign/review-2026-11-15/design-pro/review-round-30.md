# design-pro · review round 30 · build 33

27 November 2026. Read-only review of build 33. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-ae713c72` `root-Bf1fyo_a`, 5302 `manifest-163cf182` `root-F4j2xstW`, 5303 `manifest-c9c9a7dd` `root-C7oQplLL`.

**Probes:**
- `p30a`: D2 axe and D7 on all 16 admin tables reached from the sidebar (28 routes), at 1280, 1366 and 1440 (`r30/d2-d7.log`).
- `p30b`/`p30c`: cold-load CLS and its sources.
- `p30af2`: AF2.
- `p28m`: jade sweep.
- `capture30` + `scan30`: 232 captures (admin, storefront, customer, booster at 390, 768, 1024 and 1440), diffed against build 32.

## Part 1 · Re-checks

| Item | Result | Evidence |
|---|---|---|
| D2, news editor | **PASS.** Both articles, plain and `?section=editor`, at 768, 1024 and 1440: axe `heading-order` and `page-has-heading-one` are clean. The outline is H1 → H2 "Article body". As `h2.section-heading` it renders at the admin h3 look (16 px, 600, line 20.8, margins 16/16). | `r30/d2-d7.log` |
| D7, no overflow | **PASS.** All 16 admin tables (orders, support, customers, both team lists, catalog, discounts, shop, shop deliveries, accounts, submissions, news, media, reviews, jobs, alerts) at 1280, 1366 and 1440: 0 page scroll, and every table within its region. Accounts at 1280 is now inside the content edge (`r30/d7-accounts-1280.png`). | `r30/d2-d7.log` |
| D7, whole words | **PASS.** 0 mid-word breaks in any header, row link, reference or button text on all 16 tables at the three widths. "Game" is whole, and "Buyer pays" wraps at its space. | same |
| D7, sticky header | **PASS.** `position: sticky; top: 64px` on every data table. The catalog's editor table stays static, as before. | same |
| D7, "Buyer pays" | **PASS.** The visible cell shows only the amount. The prefix is in `.account-inventory-price-label`, visually hidden (`position: absolute`, `clip-path: inset(50%)`), and the accessibility tree reads `cell "Buyer pays USD 24.99"`. | same |
| D7, below 1280 | **PASS.** Every capture at 390, 768 and 1024 is identical to build 32. | capture diff |

## Part 2 · Regression smoke

| Check | Result |
|---|---|
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 32: 0 differences** in height, status, money or small targets. |
| Money | Unchanged and champagne everywhere, including the accounts "Buyer pays" amounts. |
| Jade sweep | 0. |
| AF2 | Unchanged from rounds 28 and 29 at all four widths. |
| Cold-load CLS | The news editor is 0 at 390, 1280 and 1440, and every admin route is 0 at 390. At ≥ 1280 the admin tables show small shifts, listed below. |

## Notes (not blocking)

- **A sub-pixel-scale table settle at ≥ 1280.** On `/admin/shop` and `/admin/accounts`, the table cells move 4–8 px sideways about 90 ms after load: CLS 0.0002–0.0003, in about 3 of 4 cold loads. It doesn't happen at 1024 (0 in 4 of 4 on shop). So it most likely comes from the ≥ 1280 table rules that D7 introduced, re-solving column widths after hydration. It's a hundredth of the 0.1 limit and invisible in use. A fixed `table-layout`, or reserving the hydrated cell content, would bring it to 0 if wanted.
- **Two pre-existing shifts,** also present at 1024 and below the D7 breakpoint, so not from this build:
  - the accounts tab counts ("All 12", "PLAYORA-owned 7") arrive and push the tools row 58 px (0.0006–0.0059);
  - the staff queue's "Updated just now" line appears (0.0003–0.0007).
  - Both could reserve their space. They're follow-ups, not blockers.
- **Accounts "40% off" badge.** It's a filled champagne pill. DESIGN.md §6.6 specifies `--money` text on `--surface-3`. This is pre-existing (the same in build 32) and outside this round.

**AGREE:** D2 and D7 are fixed as specified at every width checked, nothing below 1280 changed, and there are no regressions. Only the tiny CLS notes above remain.
