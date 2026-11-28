# Unslop · round 34 · build 37

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-194063a1` / `root-Bf1fyo_a`.
- Admin: `manifest-c7b707fe` / `root-D3nbonhS`.
- Booster: `manifest-b57d7edb` / `root-C7oQplLL`.

**Setup:**
- Scripts are in my scratchpad: `d15r34.mjs`, `r34.mjs`, then `sweep34`, `ab34`, `jade34`, `done34`, `af2r34`, `d7r34` and `sec34` (the round-32 section sweep).
- axe ran with CSP bypassed in my own browser only. No GPU, and nothing was written to the fixtures. Sign-in used the review endpoint.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | D15 race | **PASS** | I ran 10 fresh round trips at 1440 and 10 at 390 (ranks set through the phone sheet at 390). In each one, "Sign in to continue" landed on `/login?returnTo=%2Fgames%2Fmobile-legends%2Fboosting%2Fcustom%3Fstep%3Dreview` and stayed there (20 of 20). In round 31 that page bounced straight back.<br>After sign-in, every run returned to the custom page with Epic → Mythic and 2 stars restored (20 of 20).<br>`/admin`, `/booster`, `https://evil.example/x` and `//evil.example` still go to `/account`. |
| 2 | Weights | **PASS** for the change, with a P3 note | "Your order is finished." is h2 at 20 px / 600 at 1440 and 390, and no 700, 800, 900 or `bold` declarations remain. Plain `<strong>` computes 700 from the default `bolder`, as the brief allows.<br>See note 1 for 650 and 750. |
| 3 | Wallet activity | **PASS** (fixture-limited for the legacy labels) | No entry repeats "Wallet activity" as an eyebrow. The page is 90 characters shorter at every width, and the only remaining "Wallet activity" is the page title and its navigation.<br>The fixture's rows use generated kinds, not `legacy_refund` or `legacy_seller_payout`, so "Refund" and "Account sale proceeds" can't render. They're covered by B's unit case. |
| 4 | Upload-pending Continue | **PASS on source** | The fixture's MLBB form has no image field. In `dynamic-form.tsx` the summary card's Continue (line 1593) and the bar (`barDisabled`, line 1636) both take `uploadPending`, as the form's own button does (line 1564). |
| 5 | Conditional fields on Details | **Not rendered** (fixture limit) | MLBB's published form has no "Single hero" choice, so I couldn't exercise it. The custom form is otherwise unchanged in the sweep. |
| 6 | Support "Manage conversation" | **PASS** | `/admin/support/{id}` at 1440 and 768: `h2.section-heading`, 16 px / 600 / 20.8 px; axe heading-order and landmark-unique are clean. |

## Part 2: smoke

Compared with build 36 (round 33):
- **Sweep** (`sweep34`): all four apps at four widths.
  - 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01.
  - Only the known "Continue" × 2.
  - **Text change:** only wallet activity (see 3). The h1s are unchanged.
- **Section sweep** (`sec34`): 164 tab views across 15 records at 1440 and 768, with 0 heading-order, landmark-unique or page-has-heading-one violations.
- **Money** (`ab34`): 1,689 amounts over 232 loads, all champagne. The flags are identical, line for line, to round 33.
- **Jade:** 0 in 104 loads.
- **AF2 plates:** unchanged.
- **Moments:** unchanged.
- **D7 tables:** 39 of 39 views pass.

## Notes (P3, non-blocking)

1. **Weights above 600 remain at 650 and 750.** The build-37 sweep covered `700 | 800 | 900 | bold | bolder` only. 28 declarations of `font-weight: 650` and 5 of `750` remain, for example in `ui/price.css`, `discounts/discounts.css`, `wallet/wallet.css`, `account/overview.css` and `orders/*.css`. They compute above 600, for instance:
   - `.order-card-game`, `.wallet-disclosure-title` and overview `strong` at 650;
   - `.discount-percent` at 750.

   This doesn't meet the brief's literal check, "no text computes above 600". Playora Sans is declared `400 600`, so these draw at 600 and nothing looks different. Fixing it is a find-and-replace (650/750 → 600) under the same §2.2 rule.
2. The recorded follow-ups from rounds 28–33 still stand.

**AGREE:** every visible round-33 finding and new defect is fixed on build 37, and nothing regressed. Note 1 is spec housekeeping with no visual effect.
