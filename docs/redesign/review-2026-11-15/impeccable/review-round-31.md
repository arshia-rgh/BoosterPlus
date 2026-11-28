# Round 31 · impeccable · build 34

**Build checked** (read from the served HTML on 27 November 2026; it matches the brief):

| Server | Manifest |
|---|---|
| 5301, 5304 | `manifest-47abc5c5` |
| 5302 | `manifest-c9d8176f` |
| 5303 | `manifest-46b94d92` |

**Method:**
- Headless Chromium 153 at DPR 2. Every non-GET request is aborted, and no GPU is used.
- Unit tests were run only where the fixture can't reach a state: the identity `portal` and `wallet/review-dialogs` tests.
- Evidence is in `impeccable/r31-evidence/`:
  - **Fixes:** `r31.mjs` (D16, D17, axe, badge), `d15b.mjs`, `chip.mjs`, `jobs.mjs`.
  - **Regression:** `smoke31.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `jade-state.mjs`, `p24.mjs`, `workspaces.mjs moments`, `cls31*.mjs`.
  - **Results and logs:** `r31/results.jsonl`, `logs/`.

## Part 1 · The fixes

| ID | Verdict | Evidence |
|---|---|---|
| **D15** sign-in return | **PASS** (fixture limit) | **Redirect:** `/login?returnTo=/games/mobile-legends/boosting/custom?step=review` returns to `…/custom?step=review`, traced as `history.replaceState`. The configurator then drops `step=review` because this context has no draft.<br>**Allowlist:** `/admin`, `//evil.example/x`, `https://evil.example/` and `/games/…/../../admin` all land on `/account`; `/games/mobile-legends/boosting` is kept.<br>**Draft:** the end-to-end draft check can't run read-only, because reaching the review step needs the configurator's validation POST. The `portal.test.ts` case for `/games/x/boosting/custom?step=review` passes (26 of 26 with the wallet dialog tests). |
| **D16** purchase review, short phones | **PASS** | **Footer:** static at 320×450 (100% and 200% text) and at 320×599; sticky at 320×600, 320×800/200% (229 px, D8 holds) and 390×844 (69 px).<br>**Consent checkbox:** at every size it scrolls into view, nothing covers it (hit test at its centre) and a tap checks it (`r31/d16-*.png`). |
| **D17** admin person wallet | **PASS** (customer path) | The header reads "Customer wallet · {email} · Manage access" at 768, 1440 and 390. The link goes to `/admin/customers?search={email}&access={id}`, which opens the person's "Access" dialog (`r31/d17-768-*.png`).<br>**Booster path:** every fixture wallet returns as a customer wallet, even those linked from the boosters list, so it rests on `wallet/review-dialogs.test.tsx` (passes). |
| **D2 misses** | **PASS** | **`/admin/jobs` task detail:** the task is `h2.section-heading`. With the attempt history open, every attempt is `h3.subsection-heading`, all at 16 px. axe `heading-order` and `landmark-unique` are clean on three tasks at 1440 and 390.<br>**`/admin/content`:** h1 → h2 → h3, axe clean ("Review saved revision" only appears with a saved revision, which the fixture doesn't have). |
| **Five axe hits** | **PASS, with one miss (P3)** | `heading-order` and `landmark-unique` are clean on `/account/wallet`, the customer `/reviews/{id}`, the admin review overview, `/admin/finance/wallet-activity` and both `/sell/{id}` records, at 1440 and 390. WCAG tags are clean everywhere I ran them.<br>**Miss:** `/admin/reviews/{id}?section=policy` still fails `heading-order` at 1440 and 390. "Accepted publication policy" is an `<h3>` directly under the record h1. Reported to the coordinator. |
| **Discount badge §6.6** | **PASS** | Every rendered discount badge is `--money` text on `--surface-3`, with `--radius-xs` and `--fs-micro`, and no champagne fill: customer `/orders` "10% off" at 390 and 1440; the admin discount record "15% off"; admin accounts "40% off" (2); admin shop (3). 0 failures.<br>No storefront page in this fixture renders a discount badge: featured offers use a struck "was" price, and the public list cards show none. |
| **Seller-discount chip** | **PASS** (source) | No fixture sale renders the "Request a discount" choices: I searched all 7 sales and four sections each at 1280 and 390. From source (`submissions/seller-discount.css:93`), `[aria-pressed="true"]` is a `--action` border on `--surface-3` with `--text`. The figure stays body text, and nothing on the chip uses `--money`. Not seen rendered. |

## Part 2 · Regression

| Area | Result |
|---|---|
| Storefront vs build 33 | Full-page pixel diff at 390 and 1440: boosting, shop, MLBB accounts and `/accounts` show **0 changed pixels**.<br>Home and the hub differ only because the Shop card's "10+ items" line is missing. The fixture's figures went stale at 19:26 UTC, and I captured at about 19:30. Stale figures hide the count by design, as in round 28, so this is the fixture, not build 34 (`r31/home1440-b33.png` and `-b34.png`). |
| Money | Every visible USD amount is champagne on those 12 pages, except the struck "was" prices. 0 page errors, 0 broken images, 0 sideways scroll. |
| Jade on state elements | 350 views, all three apps, at 1440 and 390: **0**. |
| AF2 plates | Home and hub at four widths, as in rounds 28 and 30. |
| Moments | **`p24.mjs`:** the rank-up and record rows (24) are identical to round 30.<br>**Moments on 5304:** 21 of 21 views match round 30, with 0 errors. |
| D7 tables | 21 admin table views at each of 1280, 1366 and 1440: 0 past their region or the content edge, 0 page scroll, 0 mid-word breaks, headers sticky. |
| Cold-load layout shift on changed routes | Five fresh loads each.<br>**Zero everywhere** on `/account/wallet`, `/reviews/{id}`, `/sell/{id}` and `/orders` at 390 and 1440. Also on the admin wallet, wallet activity, review, content, discounts and discount record at 768 and 1440.<br>**Known shift:** `.wallet-chip` (0.00028) on the storefront accounts and shop lists at 1440.<br>**One new observation (P3, below):** the job task detail. |

## Findings

No P0, P1 or P2.

**P3:**
1. **`/admin/reviews/{id}?section=policy`:** "Accepted publication policy" is an `<h3>` straight under the record h1, so `heading-order` fails. It's the same fix pattern as the other D2 items.
2. **Job task detail load shift:** `/admin/jobs?task={id}` moves the `site-footer` as the task detail arrives. It's 0.026 at 1440 and 0.008 at 768, on 2–4 of every 5 cold loads; the jobs list itself is 0. Build 34 changed only the heading tags on this page and kept their look, so it's probably older, but I can't compare against build 33 here. Far below 0.1. Reserving the detail's space or keeping the footer below the fold while loading would remove it.

**Not seen rendered:** the seller-discount chip (checked in source only), storefront discount badges (none in this fixture), the D15 draft surviving sign-in, and the D17 booster wallet. Each is covered as noted above.

The recorded follow-ups listed in the brief still stand.

## Verdict

D15, D16, D17, the D2 misses, the discount badge and the seller chip pass, within the fixture limits noted. Four of the five axe items pass; the admin review policy section still has one heading-order miss (P3). Regression is clean: storefront identical apart from the stale fixture count, money champagne, jade 0, AF2, moments and D7 unchanged.

AGREE: build 34 is done, apart from the P3 notes above (the admin review policy section's h3, and the job task detail's footer shift).
