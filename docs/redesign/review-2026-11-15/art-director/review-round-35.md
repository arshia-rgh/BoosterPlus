# Art director · round 35 · build 38

28 November 2026. A very short round against `implementation/round-brief-35.md`: my AJ1 (weights) and the completed-boost status card, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-1940ce74` / `root-Bf1fyo_a`;
- 5302: `manifest-687a6a30` / `root-D3nbonhS`;
- 5303: `manifest-4a990c14` / `root-C7oQplLL`.

All runs were read-only. Only GET and HEAD went through, plus the stateless estimate, quote and validate POSTs. No GPU was used. Evidence is in `r35/`: `r35.json` (the computed-weight sweep across all three apps), `r35b.json`, `r35d.json`, `finished-5301-0016.png`, `r35-tables.json`, `r35-sections.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. Weights (AJ1) | **PASS** | **Source:** `font-weight` values from 601 to 999, or `bold`, in `frontend/app/**/*.css`: 0 left (it was 35).<br>**Computed sweep:** I swept 20 storefront routes, every admin rail route plus the wallet-activity, shop and news records, and 6 booster routes. Only default `bolder` on `strong` computes above 600 (700): 53 untagged `strong` elements and 7 `strong.submission-status`, which has no author weight. Nothing else does.<br>**The flagged elements:** `.discount-percent`, `.wallet-disclosure-title`, `.order-card-game` and the `/account` `strong` labels now compute 600. Their pixels are identical to the old 650/750 rendering, except the order-card name's 0.08 px "★" fallback glyph noted in round 34. Nothing looks different. "Your order is finished." is still 20 px/600. |
| 2. Completed boost without a climb | **PASS** (closest fixture case) | The fixture has no completed fixed package without a climb. The closest case, completed custom boost `/orders/60860a64…0016`, which has no rank-up, shows the status card: the h2 "Your order is finished." at 20 px/600, "See the proof and your review.", the latest update (In progress → Completed, "Target reached and order completed") and the ladder (`finished-5301-0016.png`). The completed shop and account orders (`…0008`, `…0010`) show the same card. On the completed climb `f188c5f3…0007`, the rank-up block is unchanged on 5301 and 5304 ("Mythic ★0 · Your order is finished.", the rank-up flag written once). |

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none.
- **D7 tables:** 60 views, 0 failures.
- **Section sweep:** 52 record tabs, all axe clean.
- **CLS:** 0 on `/admin/jobs?task=` (12 cold loads).
- **Storefront:** the home, hub and `/games` heights are identical to builds 32–37. CLS is 0, apart from the known hub shift.

**AGREE:** AJ1 is fixed with no visible change, the status card shows on completed orders without a rank-up, and nothing has regressed.
