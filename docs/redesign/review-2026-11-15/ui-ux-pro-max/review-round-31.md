# ui-ux-pro-max · Review round 31 · build 34: D15–D17, D2 and axe, the §6.6 badge and the seller chip

27 November 2026. Build 34 on `uxpro.localhost`.

**Served manifests** (`review-round-31/candidate.mjs`), matching the brief:
- storefront and moments `47abc5c5`;
- admin `c9d8176f`;
- booster `46b94d92`.

**Ground rules kept:** read-only, no server touched, no GPU. Every non-GET was aborted in my browsers except:
- the configurator's signed-out catalog `validate` and `estimate` computations;
- the fixture's email sign-in (code `000000`) for D15;
- the package page's "Review order" validation POST for D16, as in rounds 24 and 29.

Nothing was submitted or created.

**Evidence:** everything is in `review-round-31/focus/`:
- `d15c.mjs`;
- `r31.mjs` (D16, D17, axe, badges);
- `d17b.mjs`, `axe2.mjs`, `jobs.mjs`, `chip.mjs` and `cls31.mjs`;
- screenshots in `evidence/`.

## Part 1 · The fixes

| ID | Verdict | What I saw |
|---|---|---|
| D15 · sign-in return | **PASS** (note N-1) | **Real flow, signed out:** I built Epic V ★2 → Mythic ★0, then Continue, then Review order. "Sign in to continue" links to `/login?returnTo=/games/mobile-legends/boosting/custom?step=review`. I completed the fixture's email sign-in on the real login page.<br>**After sign-in:** it navigates to `…/boosting/custom?step=review`, and `validate` returns no issues. The draft is intact: climb Epic V ★2 → Mythic ★0, account play and time zone kept. The page then reopens at step 1 with "We restored your last choices. Re-enter private details and consent before submitting.", the existing restore flow.<br>**Restricted returns** (signed in):<br>• `https://evil…`, `//evil…`, `/admin`, `…/../../../admin` and `javascript:` all land on `/account`;<br>• `/games/mobile-legends/boosting` is allowed. |
| D16 · short-phone purchase review | **PASS** | **Footer position:** static at 320×450 (100% and 200%) and 320×599; sticky at 320×600 and 320×800/200%.<br>**Consent checkbox:** at every size it hit-tests to itself on 5 of 5 points, with nothing covering it.<br>**At 320×450/200%:** the long consent label is taller than the screen and is read by scrolling; the checkbox is in view.<br>**D8 holds:** 320×800/200% footer sticky. |
| D17 · Manage access | **PASS** (the fixture can't show it end to end) | **The link:** the customer wallet header reads "Customer wallet · {email} · Manage access" at 768 and 1280, in link jade. It goes to `/admin/customers?search={email}&access={user id}` (the wallet route id is the user id: `GET …/finance/wallets/{user}`). Shown for owner and administrator, both of whom hold the admin capability.<br>**Fixture mismatch:** the wallet reads return emails that aren't in the directory (wallet 5eed86a3 says "Rafi Aditya, maya.lestari@example.test"), so the search finds nobody and the dialog says "This person is not on the current page".<br>**The target works:** with directory people whose emails match, the same URL at 768 opens "Access: Rafi Aditya" and "Access: Maya Lestari", with the history links, sessions and Suspend account.<br>**Not checked:** no booster wallet exists in the fixture, so the booster link isn't exercised. |
| D2 misses | **PASS** | **`/admin/jobs?task=…`** (three tasks, 1440 and 768): H1 "Jobs", then `h2.section-heading`. axe is clean and the look is unchanged. No fixture task expands attempt headings, so the attempts' `h3.subsection-heading` is not exercised.<br>**`/admin/content`:** clean, unchanged look. |
| Five axe hits | **PASS on axe; see F-1 for one look change** | axe `heading-order` and `landmark-unique` are clean at 1440 and 768 on:<br>• `/account/wallet`;<br>• `/reviews/730280b5…` and `/admin/reviews/730280b5…`;<br>• `/sell/6008cc5b…` and `/sell/e6aeee9b…`;<br>• `/admin/finance/wallet-activity`.<br>The reviews and activity headings look unchanged. The wallet credit heading doesn't (F-1). |
| Discount badge (§6.6) | **PASS** | **Every discount tag found:**<br>• "10% off" on `/orders`;<br>• "40% off" on admin Accounts and Shop, at 1440 and 390.<br>Each is `.badge[data-kind=discount]`: `--money` text (rgb(232, 201, 138)) on `--surface-3` (rgb(26, 48, 39)), a 4 px `--radius-xs` and 13 px `--fs-micro`.<br>**Fill sweep:** no champagne background on any of the 33 admin rail routes or 11 storefront routes, except the header wallet chip's credit dot (N-2).<br>The storefront list pages showed no "% off" tag in this fixture. |
| Seller-discount chip | **PASS** (checked against the live stylesheet) | **Why not interactively:** the only fixture sale with "Price and discount" (14038786…0006) has a pending request, so the picker isn't rendered, and withdrawing is a write.<br>**How:** a `button.seller-discount-chip` placed in that page's `.seller-discount` section.<br>**Pressed:** a 2 px `--action` jade border on `--surface-3`, with `--text` body colour.<br>**Unpressed:** `--line` border on `--surface-2`.<br>No champagne in either state, which matches `seller-discount.css`. |

## Part 2 · Regression smoke

| Area | Result |
|---|---|
| Regression probe vs build 33 (158 probes) | One difference: the known intermittent package shift reads 0. |
| AF2 | Unchanged at four widths: the three faces, 4:3, no champagne, one height per row, 0 featured shifts. |
| Jade sweep | 378 route-views, 0 hits. |
| D7 tables | All 33 admin routes at 1279–1440: no overshoot, no mid-word break, sticky headers. Only the known non-data catalog list isn't sticky. |
| Money | Champagne and tabular. The discount badges use `--money` text without a fill. |
| CLS on changed routes | **0 on 80 cold loads:** `/account/wallet`, `/orders`, `/sell/{id}`, `/reviews/{id}`, `/admin/reviews/{id}`, the person wallet and `/admin/content`, each at 1440 and 390.<br>**Exception:** `/admin/jobs?task=…` (F-2). |

## Findings

| ID | Repro | Fix | Severity |
|---|---|---|---|
| **F-1** · wallet credit heading changed size | On `/account/wallet` (1440 and 390), "USD 10.00 spending credit" is now `h2.section-heading`: 20 px, line height 26, margins 0 / 12. As the old h3 it took `.wallet-credit-summary :is(h2, h3)` (1.15rem = 18.4 px, margins 8 / 8). The h2 now loses that rule to a later-layer section-heading rule. It's a small step up in size and spacing on a money heading, where the brief says the look is unchanged. | Make `.wallet-credit-summary h2.section-heading` win (same layer, or raise the rule), so it keeps 1.15rem and 0.5rem margins. | P3 |
| **F-2** · task deep link shifts the footer | Cold-load `/admin/jobs?task=5eeda78e…` at 1440 (0.0261) or 1024 (0.0442), on every load. `5eede53e…` does it intermittently, and 768 gives 0.0078. At about 70 ms the page paints short with the footer in view, then the task detail renders and pushes the footer off screen. The plain `/admin/jobs` is 0. Probably pre-existing (D2 only changed a heading tag), but this is a route the brief expects at 0. | Reserve the task panel's space before its data arrives, or keep the footer out of the first paint (`min-block-size` on `main` while the task loads). | P3 |

## Notes (not fixes)

- **N-1 · D15 lands on step 1, not the review.** After sign-in the URL is `?step=review`, but the configurator restores the draft and reopens at "1 Goal", because private details and consent must be re-entered. That's the existing restore design. Two near-identical notices show together: "Check your restored choices. Private details and consent need to be entered again" and "We restored your last choices. Re-enter private details and consent before submitting." One would do.
- **N-2 · the only champagne fill left** is the header wallet chip's credit dot (`wallet-chip-credit`), a money indicator since LISTS232, not a discount tag.
- **N-3 · order-section returns.** `portalReturn` accepts `/orders/{id}?section=…`, but the customer app's order sections are paths (`/orders/{id}/progress`), so a return to one falls back to `/account`. This is outside D15 and pre-existing.
- **Fixture limits:**
  - D17's email search, because wallet and directory people differ;
  - no booster wallet;
  - no attempt headings;
  - no sale with an open discount picker.

**AGREE:** every build-34 fix passes, and the regression smoke is clean. F-1 and F-2 are P3 and don't block.
