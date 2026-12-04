# Design Taste · round 31 · build 34

**AGREE.** Every build-34 fix passes. The regression smoke matches round 30, apart from the badge colour change, which is the intended §6.6 change.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-47abc5c5` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-c9d8176f` / `root-F4j2xstW`;
  - booster 5303: `manifest-46b94d92` / `root-C7oQplLL`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. No GPU was used.
- **Requests:** every check aborted non-GET requests, except review sign-in. The D15 flow also allowed the fixture's pure `/estimate` and `/validate` reads.
- **Evidence:**
  - drivers: `measurements/r31-*.mjs`;
  - outputs: `r31/` (`badge.jsonl`, `d15.jsonl`, `rest.jsonl`, `sweep.log`, `af2.log`, `smoke.log`, `tables.log`, `cls2.jsonl`, `items.jsonl` and screenshots).

## Part 1 · The fixes

| ID | Verdict | Observation |
| --- | --- | --- |
| D15 · sign-in return | **PASS** | Details below. |
| D16 · short phones | **PASS** | Details below. |
| D17 · Manage access | **PASS** | On customer wallets, the header reads "Customer wallet · {email} · Manage access" at 390, 768 and 1440 (all 17 fixture wallets). The link opens `/admin/customers?search=…&access={id}` with the "Access" dialog. **Limit:** the fixture's wallet list holds no booster wallet, so the booster case wasn't reached. |
| D2 misses | **PASS** | axe heading-order, landmark-unique and page-has-heading-one are clean at 768 and 1440:<br>• `/admin/jobs` (h1 only);<br>• a task detail, `?task=5eed08e5…` (h1, then h2 at 16 px);<br>• `/admin/content` (h1, h2 at 20 px, h3 at 16 px).<br>Heading sizes are as before. |
| Five axe hits | **PASS** (4 reached) | Clean at 768 and 1440 on `/account/wallet` (h2 "USD 10.00 spending credit"), `/reviews/730280b5…`, `/admin/reviews/730280b5…` and `/admin/finance/wallet-activity`. **Not reached:** `/sell/{id}`'s discount card doesn't render on the fixture; see the chip row. |
| Discount badge (§6.6) | **PASS** | Details below. |
| Seller-discount chip | **PASS (from source)** | Details below. |

**D15, sign-in return.** Signed out at 1440, I set Epic V ★0 → Mythic ★0, Singapore and a play mode, then went through Continue and "Review order". The review step shows "Sign in to continue", linking to `/login?returnTo=%2Fgames%2Fmobile-legends%2Fboosting%2Fcustom%3Fstep%3Dreview`.
- **After sign-in:** the page returns to `…/boosting/custom?step=review`, then settles on the form. The draft is intact (From Epic V ★0, To Mythic ★0). That matches `orders.spec`, which asserts the return goes "to the form, not the review".
- **Restricted returns:** `returnTo` set to `https://evil.example/x`, `//evil.example` or `/admin` lands on `/account`. An unknown `x=<script>` parameter is dropped.

**D16, short phones.** At 320×450 the pay footer is static at 100% and 200% text. With the consent checkbox scrolled into view, all 6 hit points on the checkbox and its label land on them, not the footer. The pay button can still be scrolled into reach.
- **At 320×800** (100% and 200%) the footer is still sticky (122 / 229 px), so D8 holds.
- **The 600 px cut-over is exact:** the footer is static at 390×599 and sticky at 390×600.

**Discount badge (§6.6).** Every visible discount tag passes on 13 pages at 390 and 1440: "10% off" on `/orders`, and "40% off" on admin accounts and admin shop.
- **Style:** `--money` text on `--surface-3`, `--radius-xs` and `--fs-micro`, with 0 deviations.
- **No champagne fill** anywhere, except the header wallet chip's small credit dot. That dot marks money and was already there in round 27, so it's a note.
- **Storefront:** the cards, package tiles and shop prices show their discount as a struck original price with no "% off" tag on the fixture, so there's no badge there to check.

**Seller-discount chip.** The chip can't be reached through the UI: the fixture's `/submissions/{id}/discount` reply doesn't fit the page's data shape (for example `listing_state` is "Standard" or "Mobile Legends"). So the Price card never renders on any of Maya's 7 sales.
- **Source** (`seller-discount.css:93`): `[aria-pressed="true"]` sets `border-color: var(--action)` and `background: var(--surface-3)`, with `color: var(--text)` and no champagne. The resting chip uses `--line` on `--surface-2`.
- **Verdict:** this is the jade selection treatment the brief describes. Treat it as a source check, not a rendered one.

## Part 2 · Regression smoke

- **Sweep** (128 routes at 390 and 1440):
  - jadeNo 0, line-start dots 0, overflow 0, jadeChrome 49 and bad 20, as in round 30.
  - champNo rises from 64 to 76. All 12 new hits are the discount badges ("10% off" on `/orders`; "40% off" on admin accounts ×2 and admin shop ×3, at each width), now `--money` text as §6.6 specifies. Nothing else changed line for line.
- **AF2:** 8 of 8 views as in round 28. The driver's "money" flag is its known card-selector limit.
- **Six storefront pages at four widths:** 24 of 24 pass. Money is champagne, 0 jade on state, 0 sideways scroll.
- **D7 tables at 1280, 1366 and 1440:** 24 of 24 pass. Nothing past its frame, no mid-word split, and the headers stay sticky. Below 1280, the inner scroll is unchanged.
- **Cold loads:** 400 loads at four widths, including the changed routes. Maximum CLS 0.0088 (the support thread, as before); 0 overflow, 0 errors, 0 5xx.
- **Moments (P-3):** the coin is 96 / 120 / 160 / 160 px, and across Maya's 16 orders the block shows only on f188c5f3.

**Taste note:** `/admin/finance/wallet-activity` shows h1 "Wallet activity" directly above an h2 "Wallet activity". axe accepts it, but it reads as a repeated title. Consider giving the h2 a distinct name, such as the period, or dropping it.

**AGREE:** the redesign is done, apart from notes:
- the repeated "Wallet activity" heading;
- the chip and the booster "Manage access" verified only from source or customers, because of fixture limits;
- the recorded follow-ups.
