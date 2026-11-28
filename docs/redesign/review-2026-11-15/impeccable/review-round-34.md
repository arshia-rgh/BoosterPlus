# Round 34 · impeccable · build 37

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest |
|---|---|
| 5301, 5304 | `manifest-194063a1` |
| 5302 | `manifest-c7b707fe` |
| 5303 | `manifest-b57d7edb` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- Unit tests were run where the review fixture can't reach the state. Those tests passed: `review-address`, `dynamic-form-upload`, `wallet/activity` and `support/staff-controls`, 18 of 18.
- Evidence is in `impeccable/r34-evidence/`:
  - **Items:** `weights.mjs`, with results in `r34/items.jsonl`.
  - **Section crawl:** `sections.mjs`.
  - **Regression:** `smoke34.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls34*.mjs`, `jade-state.mjs`.
  - **Logs:** `logs/`.

## Part 1 · Re-checks

| Item | Verdict | Evidence |
|---|---|---|
| 1. D15 race | **PASS** (unit test; fixture limit) | "Sign in to continue" only appears on the review step, which needs the configurator's validation POST, so I can't drive the repeated sign-in loop read-only. Signed out, the custom boost offers only the header "Sign in" (`/login`), and nothing is sent.<br>`review-address.test.tsx` passes, including B's regression for the race, which fails on the old code. Earlier rounds showed the browser side of the redirect: `/login?returnTo=…custom?step=review` comes back to `…custom?step=review`, and disallowed returns go to `/account`. |
| 2. Weights | **"Your order is finished." PASS; the cap FAIL (P3)** | **The heading:** on the completed shop order `54cdc1db`, "Your order is finished." (`.order-status-banner > h2`) is 20 px at weight 600, the h3 tier, at 390 and 1440.<br>**The cap:** text still computes above 600. B's sweep replaced 700, 800, 900, bold and bolder, but not **650 or 750**. 35 declarations in 14 files remain (`logs/weights-source.log`), five of them at 750: `ui/price.css:50/114/164` and `discounts/discounts.css:27/582`.<br>**In the browser** (173 views across the three apps at 1440): `dt`, `dd`, `legend`, links and `.wallet-disclosure-title` compute 650, and `.discount-percent` computes 750. Examples are `/login`, `/account`, `/account/wallet`, `/admin/discounts` and the discount and coupon editors. Some `<strong>` and `<th>` compute 650 or 750 by inheriting from those.<br>**No visible effect:** the Playora Sans face is declared 400–600, so all of this renders at 600 and the storefront pixel diff is unchanged. The UA `bolder` case (`strong` at 700, 108 occurrences) is the allowed exception. |
| 3. Wallet activity | **PASS** | On `/admin/finance/wallet-activity` at 1440 and 390, the five entries have **no** eyebrow. "Wallet activity" appears only as the h1 and its view tab.<br>The `legacy_refund` → "Refund" and `legacy_seller_payout` → "Account sale proceeds" labels, and no eyebrow for unknown kinds (including `constructor` and `toString`), pass in `wallet/activity.test.tsx`. The fixture has neither legacy kind. |
| 4. Upload-pending Continue | **PASS** (unit test; fixture limit) | MLBB's published custom boost has no image field, so the state can't be reached here. `dynamic-form-upload.test.tsx` passes: every "Review order" is disabled while the image is being checked, and it fails without the fix. |
| 5. Conditional fields on Details | **PASS** (unit test; MLBB unaffected) | No published form here has "Single hero" and "Hero". `dynamic-form-upload.test.tsx` covers Hero appearing on Details, and the MLBB custom boost renders and runs as before (section crawl, smoke and layout-shift checks). |
| 6. Support "Manage conversation" | **PASS** | On `/admin/support/e8c451fd…` it is `h2.section-heading`, 16 px at 600, inside the collapsed staff controls. axe `heading-order` and `landmark-unique` are clean at 1440 and 390. `staff-controls.test.tsx` passes. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Section sweep | Every record section tab in the three apps at 1440 and 390, **356 views: 0 heading-order or landmark-unique failures and 0 look differences** from the old h3 and h4 tags. |
| Storefront | Full-page pixel diff against build 36 at 390 and 1440, 12 pages: **0 changed pixels**. Money is champagne except the struck "was" prices; 0 page errors, 0 sideways scroll. |
| Jade on state elements | 350 views, all three apps, at 1440 and 390: **0**. |
| AF2 plates | Unchanged at four widths. |
| Moments on 5304 | 21 of 21 views identical to round 33, with 0 errors. |
| D7 tables | 21 views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 mid-word breaks. |
| Layout shift on changed routes | **0** on the shop order record, `/account/wallet`, wallet activity and `/admin/discounts`. The custom boost has only the known `.wallet-chip` (0.00028) at 1440.<br>**`/admin/support/{id}` at 1440:** 0.0053 on 5 of 5 loads. The "Refresh recent conversations" button drops from y 228 to 776 as the recent-conversations list loads; it's 0 at 768 and 1024. Build 37 changed only the heading tag in the collapsed staff controls, so this is very probably older. I hadn't measured this route before. P3 follow-up. |

## Findings

No P0, P1 or P2.

**P3:**
1. **Weights above 600 remain.** 35 `font-weight: 650/750` declarations, in 14 files, aren't covered by the sweep. They compute above the §2.2 cap but render at 600, so there's no visible change. The fix is the same mechanical replacement for 650 and 750.
2. **`/admin/support/{id}` layout shift at 1440:** 0.0053 on every load, from the recent-conversations rail. Probably pre-existing.

The recorded follow-ups from rounds 28–33 still stand.

## Verdict

Items 1 and 3–6 pass, items 1, 4 and 5 on their unit tests because of the fixture limits noted. The shop completion heading is right. The weight cap isn't complete, with no visible effect. The sweep, storefront, moments, AF2 and D7 are unchanged.

AGREE: build 37 is done, apart from the P3 notes above (the 650/750 declarations, and the support record's shift at 1440).
