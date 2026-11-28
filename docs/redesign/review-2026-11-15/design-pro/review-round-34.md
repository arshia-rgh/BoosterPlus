# design-pro · review round 34 · build 37

28 November 2026. Read-only review of build 37. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-194063a1` `root-Bf1fyo_a`, 5302 `manifest-c7b707fe` `root-D3nbonhS`, 5303 `manifest-b57d7edb` `root-C7oQplLL`.

**Probes:**
- `p34a`: axe plus a font-weight sweep on 175 views per width (14 public pages and every reachable section tab in the three apps), at 390 and 1440 (`r34/sweep.log`).
- `p34b`/`p34e`: items 1, 2, 3 and 6 (`r34/items.log`).
- `p34c`/`p34d`: tracing weights through CDP and the served CSS.
- `capture34` + `scan34`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 · D15 | **PASS** as far as the fixture allows. Signed in, `/login?returnTo=/games/mobile-legends/boosting/custom?step=review` lands on the custom page in **20 of 20** runs (10 desktop, 10 phone emulation). With no saved draft the page drops `?step=review`, which is correct. `//evil.test`, `https://x.test`, `/admin` and a `../` path all go to `/account`. The real Google/email sign-in, and a draft saved before it, can't be driven in the fixture, so the draft restore itself is unverified. | `r34/items.log` |
| 2 · Weights | **PASS for the named fix and for what renders.** "Your order is finished." on the shop completion (`54cdc1db/delivery`) is **20 px / 600**; the boost's rank-up line stays 18 px / 400. No text draws above 600: Playora Sans's weight axis ends at 600. **Note:** the served storefront CSS still sets `font-weight: 650` in nine rules, all in the `legacy` layer. They're in `identity-*.css` (overview rows, the wallet credit list, a text button), `form-validation-*.css` (three legend and card-title rules), `list-rows-*.css` (the empty-state title), `balance-*.css` (`.wallet-disclosure-title`, the admin wallet legend), `controls-*.css` (catalog disclosure triggers) and `price-*.css` (the inline price). They compute 650 on `/account/wallet`, `/booster/wallet`, the admin wallets, admin orders, discounts and review records, and customer orders and reviews. Like the accepted `bolder` on `<strong>` (700), they render at the face's 600 cap, so the look matches. The **working tree already has none of them** (for example `wallet/wallet.css:237` reads 600), so build 37's storefront and booster CSS predates that source. The next rebuild should clear the computed values. | `r34/sweep.log`, `p34c`, `p34d` |
| 3 · Wallet activity | **PASS.** Entries no longer open with "Wallet activity". The text appears only as the h1 and the finance sub-navigation link. No raw `legacy_` keys show. The fixture has no legacy entries, so the labels are checked in source: `wallet/activity.tsx:39–40` maps `legacy_refund` to "Refund" and `legacy_seller_payout` to "Account sale proceeds". | `r34/items.log`, source |
| 4 · Upload pending | **PASS in source** (the fixture can't hold an upload in its checking state). `dynamic-form.tsx` sets `uploadPending` (line 767), disables the card's two Continue buttons (lines 1564, 1593) and the bar (`barDisabled`, line 1636), and guards submit (line 1002). | source |
| 5 · Conditional fields on Details | **PASS in source.** `revealedByPreference` (line 791) places a required field that an optional preference reveals on Details. MLBB's published form renders as in build 36: every custom-boost capture is unchanged. | source, capture diff |
| 6 · "Manage conversation" | **PASS.** On three admin conversation records it is `h2.section-heading`, 16 px / 600, line height 20.8, margins 16/16. axe `heading-order` is clean. | `r34/items.log` |

## Part 2 · Smoke

| Check | Result |
|---|---|
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on all 350 views (customer 48 + public 14, admin 98, booster 15, at each of 390 and 1440). |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 36: 0 differences.** |
| Jade sweep | 0. |
| AF2, moments, D7 | Unchanged: 8/8 plates, rank-up and payment the same with motion on and reduced, 48/48 table views. |

**AGREE:**
- **The named fixes:** D15's return, the shop-completion weight, the wallet-activity eyebrow and labels, the upload-pending and conditional-field rules, and the "Manage conversation" heading. All pass rendered or in source.
- **Section sweep:** axe-clean on 350 views.
- **Regressions:** nothing moved against build 36.
- **The leftover note:** the nine served legacy `font-weight: 650` rules render at the 600 cap and are already gone from the working tree. They should be confirmed gone in the next build's computed styles.
