# Round 33 · impeccable · build 36

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest |
|---|---|
| 5301, 5304 | `manifest-4518ceb7` |
| 5302 | `manifest-991eb904` |
| 5303 | `manifest-57a257bc` |

**Method:**
- Headless Chromium 153 at DPR 2. Every non-GET request is aborted, and no GPU is used.
- Unit tests were run only for states the fixture can't reach.
- Evidence is in `impeccable/r33-evidence/`:
  - **Re-check:** `resp.mjs`.
  - **Round-32 items:** `items.mjs` and `restore.mjs`.
  - **Section crawl and heading look:** `sections.mjs`.
  - **Regression:** `smoke33.mjs` with `pxdiff*.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `jade-state.mjs`.
  - **Results and logs:** `r33/*.jsonl`, `logs/`.

This round also finishes my partial round 32 (items 3–6 and the smoke) on build 36. Build 36 differs from 35 in one rule.

## Part 1 · Re-check

| Item | Verdict | Evidence |
|---|---|---|
| "PLAYORA response" on the customer order record | **PASS** | On `/orders/f188c5f3…/progress` and `/orders/54cdc1db…/delivery`, at 390 and 1440, it is `h2.section-heading` at 16 px. Line height is 20.8 px, letter spacing −0.4 px, weight 600 and margins 16/16 px: **no difference** from a clone of its old h3 placed beside it. axe `heading-order` and `landmark-unique` are clean. Cold-load layout shift is 0 on 5 of 5 loads per case (`r33/response-*.png`). |

## Part 2 · Round-32 open items, finished on build 36

| Item | Verdict | Evidence |
|---|---|---|
| 1 and 2: every record section, and the promoted headings' look (re-run) | **PASS** | I opened every record in the review routes, across the three apps, and visited every section tab at 1440 and 390. **356 views: 0 axe `heading-order` or `landmark-unique` failures, and 0 look differences.** Each `h2.section-heading` and `h3.subsection-heading` matches a clone of its old h3 or h4 in size, weight, line height, letter spacing, stretch, margins and colour. That includes the `/account/wallet` spending-credit heading and "PLAYORA response". |
| 3: one restore notice | **PASS** (no-draft case in the browser; draft case by unit test) | **No draft saved:** a plain load, `?step=details` and `?step=review`, each reloaded, show **no** restore notice. No draft reaches local or session storage, and nothing is sent.<br>**Saved draft:** this case needs the configurator's validation request, so I couldn't reach it read-only. `review-address.test.tsx` (seeds a draft and expects exactly one notice) and `boost-journey.test.tsx` (no claim without a draft) pass, along with `portal.test.ts`: 34 of 34. |
| 4: sign-in return from order sections | **PASS** | `/login?returnTo=…` with a signed-in session returns to `/orders/{id}`, `/help`, `/messages`, `/progress` and `/payment`. `/delivery` returns to `/orders/54cdc1db…/delivery` on an order that has a delivery section. On an order without one, the order page itself normalizes it to the overview.<br>`/overview`, `/help/extra`, an unknown section, the `%2F` and backslash forms, `//evil.example/x`, `https://evil.example/` and `/orders/{id}/../../admin` all go to `/account`. |
| 5: `/admin/jobs?task=` | **PASS** | Ten cold loads at each of 1024 and 1440, alternating two tasks: layout shift **0** on all 20. |
| 6: `/admin/finance/wallet-activity` | **PASS, note** | One h1, "Wallet activity", at 1440 and 390. Entry titles are `h2.section-heading` and credit sources `h3.subsection-heading`, all 16 px. axe `heading-order`, `landmark-unique` and `page-has-heading-one` are clean.<br>**Note (P3):** each of the five entries has an eyebrow that also reads "Wallet activity" (`r33/wallet-activity-1440.png`). It's the fallback in `wallet/activity.tsx:64` (`labels[entry.kind] ?? "Wallet activity"`), so the fixture's admin entries use kinds outside the label map. With real kinds it reads "Purchase", "Refund" and so on. But a fallback that repeats the page title adds noise; a neutral word such as "Entry", or no eyebrow, would read better. |

## Part 3 · Regression smoke

| Area | Result |
|---|---|
| Storefront | Full-page pixel diff at 390 and 1440 against **build 33**, whose captures were also taken with fresh figures: identical, apart from one 12 px band on home, the relative review date (fixture text, as in round 29).<br>Against build 34 the differences are exactly round 31's bands reversed: the "10+ items" line is back because the fixture's figures are fresh again (stale at 23:28; captured at about 23:20). |
| Money | Every visible USD amount is champagne on the 12 smoke pages, except the struck "was" prices. 0 page errors, 0 broken images, 0 sideways scroll. |
| Jade on state elements | 350 views, all three apps, at 1440 and 390: **0**. |
| AF2 plates | Home and hub at four widths, the same as rounds 28–31. |
| Moments on 5304 | 21 of 21 views identical to round 31, with 0 errors. |
| D7 tables | 21 admin table views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 mid-word breaks. |
| Layout shift | The changed order sections: 0. Elsewhere only the known `.service-row-text` and `.wallet-chip` shifts, now that the count line is shown again. |

## Findings

No P0, P1 or P2.

**P3 (not blocking):** the wallet activity entries' fallback eyebrow repeats the page title "Wallet activity". This is seen with fixture kinds outside the label map.

The recorded follow-ups from rounds 28–32 still stand.

## Verdict

The order-record heading is back to its build-33 look, and round 32's items 3–6 pass, the saved-draft restore case on its unit test. Across 356 section views there are no heading-order or landmark failures and no heading look changes. The storefront is identical to build 33 apart from fixture text; money, jade, AF2, the moments and the D7 tables are unchanged.

AGREE: build 36 is done, apart from the P3 note on the wallet activity entries' fallback eyebrow.
