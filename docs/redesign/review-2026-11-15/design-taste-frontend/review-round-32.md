# Design Taste · round 32 · build 35

**AGREE.** Every re-check passes. The every-section axe sweep and the Part 2 smoke have since completed and pass too (see "Completed after the first write" below). Outputs are in `r32/` (`sections.log`, `sweep.log`, `af2.log`, `smoke.log`, `items.jsonl`, `tables.log`, `cls2.jsonl`).

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-7659b739` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-d88608c4`;
  - booster 5303: `manifest-918eec13`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. No GPU was used.
- **Requests:** GET-only, plus review sign-in and the fixture's pure `/estimate` and `/validate` reads in the restore flow.
- **Driver:** `measurements/r32.mjs`.

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · record section headings | **PASS (spot), sweep pending** | `/reviews/730280b5…?section=policy`: h1 "Review 730280b5", then h2.section-heading "Accepted publication policy". `/admin/reviews/730280b5…?section=history`: h2.section-heading "Review revision history". axe heading-order and landmark-unique are clean at 390 and 1440. The all-tabs sweep (15 record families × 2 records × every `?section=` tab, at 1440 and 768) is still running. |
| 2 · promoted headings' look | **PASS** | The `/account/wallet` "USD 10.00 spending credit" heading is now 18.4 px / 600 with 8 px top and bottom margins, at 390 and 1440. On build 34 it was 20 px, under the account-panel h2 rule. The wallet-activity entries are h2.section-heading at 16 px / 600, the same look as the earlier h3s. I have no build-33 capture of the wallet heading, so the comparison is with build 34 and B's 267-heading check. |
| 3 · one restore notice | **PASS** | The signed-out configurator flow (Epic V ★0 → Mythic ★0, Singapore, completion 48/96 h) went to "Sign in to continue" and back. Exactly one notice shows: "We restored your last choices. Re-enter private details and consent before submitting." (with Start over). The draft is intact. After clearing the saved draft and reloading, there is no restore notice. |
| 4 · order-section returns | **PASS** | `returnTo=/orders/{id}/help`, `/messages`, `/progress` and `/payment` each return to that section. `/delivery` returns to it on orders that have Delivery (cdebd876, fa29eecc). A boost order has no Delivery tab, so its direct URL and the return both land on the overview. `/refunds`, `/admin`, `https://evil.example/…`, `//evil.example` and a `../../admin` traversal all land on `/account`. |
| 5 · `/admin/jobs?task=` | **PASS** | CLS 0 on 10 of 10 cold loads at 1024 and at 1440. |
| 6 · wallet activity | **PASS** | "Wallet activity" appears once, as the h1. The entries are h2.section-heading (16 px / 600), with h3 subsections. axe is clean at 390 and 1440. This closes my round-31 note. |

## Completed after the first write

- **Item 1, in full:** axe heading-order, landmark-unique, empty-heading and page-has-heading-one find 0 violations across 234 views. That's every reachable `?section=` tab, plus the default view, of up to 2 records in each of 15 families, at 1440 and 768. The families are customer and admin reviews, admin shop, news, accounts, customer and admin orders, the seller workspace and admin submissions, booster orders, admin discounts, wallets, customers, and customer and admin support.
- **Money and jade sweep** (128 routes at 390 and 1440): identical line for line to round 31. bad 20, champNo 76 (the 12 extra since round 30 are the §6.6 badges), jadeNo 0, raw 8, line-start dots 0, overflow 0, jadeChrome 49.
- **AF2:** 8 of 8 views as in round 28.
- **Six storefront pages at four widths:** 24 of 24 pass.
- **D7 tables at 1280, 1366 and 1440:** 24 of 24 pass.
- **Cold loads:** 400 loads at four widths. Maximum CLS 0.0088 (the support thread, as before); 0 overflow, 0 errors, 0 5xx.
- **Moments (P-3):** the coin passes at all four widths, and the block shows only on f188c5f3.

**AGREE:** the redesign is done, apart from the recorded follow-ups.
