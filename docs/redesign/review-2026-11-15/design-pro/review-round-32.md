# design-pro · review round 32 · build 35

28 November 2026. Read-only review of build 35. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-7659b739`, 5302 `manifest-d88608c4`, 5303 `manifest-918eec13`.

**Probes:**
- `p32a`: axe crawl of every reachable `?section=` tab (`r32/axe-sections.log`).
- `p32b`: items 2 and 4–6 (`r32/items.log`).
- `capture32` + `scan32`: 232 captures, diffed against builds 33 and 34.
- `p28m`: jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 | **PASS.** axe `heading-order`, `page-has-heading-one` and `landmark-unique` on every reachable record view at 390 and 1440. That's 322 views: customer 48, admin 98 and booster 15 tabs at each width, covering orders, reviews, sell, support, admin reviews, orders, news, shop, accounts, submissions, discounts, customers, support, wallets, jobs and booster orders. **0 violations.** It includes `/reviews/{id}` and `/admin/reviews/{id}` policy and history, shop `?section=routing` and news `?section=preview`. | `r32/axe-sections.log`, `r32/items.log` |
| 2 | **PASS.** `/account/wallet` "USD 10.00 spending credit" is an h2 at 18.4 px, 600, line 23.92, margins 8/8. The wallet captures at all four widths are the same height as builds 33 and 34. | `r32/items.log`, capture diff |
| 3 | **Not checked.** A sign-in return with a saved draft can't be driven in the fixture. | — |
| 4 | **PASS.** Signed in, `/login?returnTo=/orders/{id}/{help, messages, progress, delivery, payment}` lands on that exact section. `https://evil.test/x`, `//evil.test`, `/admin`, `/orders/x/../../account/security` and `/orders/{id}/nope` all go to `/account`. | `r32/items.log` |
| 5 | **PASS.** `/admin/jobs?task=` (two tasks): CLS 0 in 4 of 4 cold loads at 1024 and 1440. | same |
| 6 | **PASS.** "Wallet activity" is the only h1. Its other occurrences are a link and paragraph text, not headings. The entry headings are h2 (16 px, 600, the same look). axe is clean. | same |

## Part 2 · Regression smoke

| Check | Result |
|---|---|
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 34: 0 differences.** Against build 33, only admin shop at 390/768 (+3–4 px, the round-31 badge). |
| Money | Unchanged and champagne. |
| Jade sweep | 0. |
| AF2, the moments and D7 | **Not re-run this round** (usage limit). No storefront, order or admin-table capture moved against build 34, where all three passed. |

**AGREE:** the review-record headings and every other build-35 fix I could reach pass, with 0 axe violations across 322 section views and no visual change against build 34. Item 3 and the AF2, moment and D7 reruns were not checked this round.
