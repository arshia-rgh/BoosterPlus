# Art director · round 32 · build 35

28 November 2026. A short re-check of the round-31 findings, plus a regression smoke, against `implementation/round-brief-32.md`.

The manifests match the brief:
- 5301 and 5304: `manifest-7659b739` / `root-Bf1fyo_a`;
- 5302: `manifest-d88608c4` / `root-F4j2xstW`;
- 5303: `manifest-918eec13` / `root-C7oQplLL`.

All runs were read-only. Only GET and HEAD went through, plus the stateless estimate, quote and validate POSTs. In the test browser, axe ran with `bypassCSP`. No GPU was used. Evidence is in `r32/`: `r32.json`, `account-wallet-1280.png`, `wallet-activity-1280.png`, `r32-tables.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. Record section headings | **PASS** | axe heading-order, landmark-unique and document-title are clean on all 52 record views I could reach. Each record was swept on its own `?section=` tabs: `/reviews/{id}`, a customer order, `/sell/14038786…`, `/admin/reviews/{id}`, the shop, news and accounts editors, an admin order and an admin submission. The two named tabs, shop `?section=routing` and news `?section=preview`, are clean too. |
| 2. Promoted headings look the same | **PASS** | On `/account/wallet` the "USD 10.00 spending credit" heading is `h2.section-heading` at 18.4 px/600 with an 8 px block margin, the size of the section-heading tier that the other promoted headings use. The page reads as before (`account-wallet-1280.png`). Elsewhere, section headings are 16 px in the admin and 18.4 px on the storefront, the same as the round-29 and round-30 measurements. |
| 3. One restore notice | **Half checked** | A fresh load and a reload of `/boosting/custom` with nothing saved show no restore notice. The sign-in-with-draft path isn't reachable on this fixture (see round 31, D15). |
| 4. Sign-in from order sections | **PASS** | Signed in as maya, `/login?returnTo=/orders/{id}/{help,messages,progress,payment}` lands on that section. `delivery` lands on `/delivery` for a completed order (`…0008`). On order `…0001`, which has no delivery section, it lands on the overview, exactly as opening `/orders/…0001/delivery` directly does. The disallowed returns (`https://evil.example/x`, `//evil.example`, `/admin`, `/booster/orders`) all go to `/account`. |
| 5. `/admin/jobs?task=` | **PASS** | Six cold loads each at 1024 and 1440: CLS 0 on all twelve. |
| 6. `/admin/finance/wallet-activity` | **PASS** | There is one heading "Wallet activity", the h1 (32 px). The entry titles are h2 at 16 px with the same look, and axe is clean. |

## Part 2: regression smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged at every width.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none.
- **D7 tables:** 60 views, 0 failures.
- **Storefront:** the home, hub and `/games` full-page heights are identical to builds 32–34, with no sideways scroll.
- **CLS:** 0, apart from the known hub `.service-row-text` shift.

## Notes

- **N-1 (P3, admin, not blocking):** on `/admin/finance/wallet-activity` each entry carries a small muted label reading "Wallet activity". That repeats the page title five times on the first screen (`wallet-activity-1280.png`) and tells the reader nothing about the entry. It should show the entry's kind (purchase, refund, grant, withdrawal) or be removed.

**AGREE:** every item I could reach passes and nothing has regressed. Item 3's sign-in-with-draft path is beyond this fixture.
