# Design Taste · round 34 · build 37

**AGREE.** Every re-check I could reach passes, and the smoke is unchanged from round 33. One cleanup note on the weights sweep: it's incomplete in source, but the change is invisible on screen.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-194063a1` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-c7b707fe` / `root-D3nbonhS`;
  - booster 5303: `manifest-b57d7edb` / `root-C7oQplLL`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. No GPU was used.
- **Requests:** GET-only, plus review sign-in and the fixture's pure `/estimate` and `/validate` reads.
- **Evidence:**
  - drivers: [r34.mjs](measurements/r34.mjs) and the `r34-*.mjs` smoke copies;
  - outputs: `r34/`.

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · D15 race | **PASS** | 16 of 16 runs: 8 at 1440 and 8 on a 390 phone (Pixel 7 emulation, with touch on the rank sheet). Each run started fresh and signed out, set Epic V ★0 → Mythic ★0, Singapore, play mode and 48/96 h, then "Sign in to continue", then signed in. Every run went to `/login?returnTo=/games/mobile-legends/boosting/custom?step=review`, returned to the custom page with the climb restored, and showed exactly one restore notice. `returnTo` set to `https://evil.example/x`, `//evil.example`, `/admin` or a `../../admin` traversal lands on `/account`. |
| 2 · weights | **PASS on screen; source cleanup note** | Details below. |
| 3 · wallet activity | **PASS** | No entry has an eyebrow now; each h2 entry stands alone. The only other "Wallet activity" text on the page is the page's own view-nav tab. axe is clean at 390 and 1440. The fixture has no `legacy_` entries, so the labels were checked in source: `wallet/activity.tsx:39–40` maps `legacy_refund` to "Refund" and `legacy_seller_payout` to "Account sale proceeds". |
| 4 · upload-pending Continue | **not reachable** | Choosing an image starts an upload POST, which this review doesn't make, and the fixture has no pending-upload state. |
| 5 · conditional fields on Details | **not reachable; no regression** | The fixture's MLBB form has no "Single hero" preference (the brief says MLBB is unaffected). The Details step at 1440 and 390 shows timezone, dates, instructions and win-rate preference, as before. |
| 6 · support "Manage conversation" | **PASS** | On 3 admin conversation records at 390 and 1440, it's `h2.section-heading` at 16 px / 600 (inside the closed manage panel). axe heading-order, landmark-unique and empty-heading are clean. |

**Weights (item 2):**
- **Shop completion heading:** "Your order is finished." on shop order 54cdc1db (overview and delivery) is 20 px / 600 at 390 and 1440.
- **Rank-up card:** on the boost f188c5f3 the same words are the rank-up card's own heading, `.rank-up-text h2`, at 18 px / 400. That's the P-3 design, unchanged from earlier rounds.
- **Sweep incomplete:** B's sweep covered `700|800|900|bold|bolder` only. **35 declarations above 600 remain in 14 files: 28 at 650, 5 at 750 and 2 at 620.** For example:
  - `ui/price.css` 750 ×3 and 650;
  - `ui/forms.css` 650 ×3;
  - `ui/secondary.css` 650 ×2;
  - `resale/account-presentation.css`, `catalog/catalog-snapshot.css` 650 and 620;
  - `ui/list-rows.css`, `ui/immersive-card.css`, `catalog/discovery.css`, `catalog/form-rhythm.css`.
- **Where they show:** `/account` (the wallet dt and dd, 650), `/account/wallet` (disclosure titles, 650) and `/admin/discounts` (`.discount-percent`, 750), plus `strong` classes such as `.order-card-game`.
- **On screen:** Playora Sans is declared `400 600`, so these draw at 600. I forced 600 on `.discount-percent`, `.wallet-disclosure-title` and the `/account` dt: the width was identical and the element screenshots were pixel-identical. Not a visual defect.
- **Fix:** if DESIGN §2.2 should hold in source, extend the sweep to `font-weight: (6[0-9][1-9]|6[1-9]0|[7-9][0-9]{2})`. Otherwise record these as rendering at 600.

## Part 2 · Smoke

- **Section sweep:** axe heading-order, landmark-unique, empty-heading and page-has-heading-one find 0 violations in 234 views (every reachable `?section=` tab of 15 record families, at 1440 and 768), the same as round 32.
- **The 128-route money and jade sweep** is identical line for line to round 33: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Cold loads:** 400 loads; maximum CLS 0.0088 (the support thread, as before); 0 overflow, errors or 5xx.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.

**AGREE:** the redesign is done, apart from notes:
- the remaining 650/750/620 weights, which render at 600;
- items 4 and 5, which the fixture can't reach;
- the recorded follow-ups.
