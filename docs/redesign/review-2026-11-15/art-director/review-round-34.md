# Art director · round 34 · build 37

28 November 2026. Build 37 is checked against `implementation/round-brief-34.md`: the round-33 findings (weights, the wallet-activity label, D15), the three new product fixes, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-194063a1` / `root-Bf1fyo_a`;
- 5302: `manifest-c7b707fe` / `root-D3nbonhS`;
- 5303: `manifest-b57d7edb` / `root-C7oQplLL`.

All runs were read-only. Only GET and HEAD went through, plus the stateless estimate, quote and validate POSTs. In the test browser, axe ran with `bypassCSP`. No GPU was used. Evidence is in `r34/`: `r34.json` (the weight sweep across all three apps), `w750.json`, `ordergame-*.png`, `wallet-activity-1280.png`, `r34-sections.json`, `r34-tables.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. D15 race | Not reachable | As in rounds 31–33, the signed-out custom boost on this fixture doesn't reach a "Sign in to continue" step. My scripted attempt stalled on the step controls and I stopped it (exit 144, my own stop, not a product failure). The order-section returns and disallowed returns still behave: help, messages, progress and payment land on their section; delivery lands on the overview of an order without delivery; `https://evil.example/x`, `//evil.example`, `/admin` and `/booster/orders` go to `/account`. I rely on B's and threejs's runs for the custom-boost race. |
| 2. Weights | **PASS on screen; the "nothing computes above 600" wording is not met (AJ1, P3)** | "Your order is finished." is h2 at 20 px/600. B's sweep changed every 700/800/900/bold/bolder declaration. Explicit 620, 650 and 750 values were outside its pattern, though: 35 declarations in 14 files (for example `ui/price.css` 750 ×3, `discounts/discounts.css` 750 ×2, `ui/forms.css` 650 ×3, `ui/secondary.css` 650 ×2, `catalog/catalog-snapshot.css` 620/650). Live, they compute above 600 on `/orders` (16 order-card game names at 650), `/account` (650), `/account/wallet` (4 disclosure titles at 650), `/admin/coupons` (one legend at 650) and `/admin/discounts` (5 "Up to …%" at 750). Every one is in Playora Sans, whose face is declared `400 600`, and nothing was set in Geist Mono at those weights. A pixel comparison against 600 is identical for the discount percentages and wallet titles. The order-card names differ by 0.08 px in width, from the "★" glyph, which falls back to a system font. Nothing visible changes. The remaining 700s are the browser's default `bolder` on `strong`, which the brief allows. |
| 3. Wallet activity | **PASS** | On `/admin/finance/wallet-activity`, no entry has an eyebrow. "Wallet activity" appears only as the h1 and its tab. Entry titles are h2 at 16 px, and axe is clean. The fixture has no `legacy_refund` or `legacy_seller_payout` rows, so I couldn't see those labels. |
| 4. Upload-pending Continue | Not reachable | Selecting an image needs a file upload, which my read-only rules don't do. |
| 5. Conditional fields on Details | Not reachable | It needs a form other than the published MLBB one. |
| 6. Support "Manage conversation" | **PASS** | On `/admin/support/e8c451fd…` it is `h2.section-heading` at 16 px/600, line height 20.8 px, 16 px margins (the section-heading tier), and axe is clean. At 1280 it sits in a closed panel, so I measured it without a screenshot. |

### AJ1 (P3, not blocking): weights above 600 still declared

Explicit `font-weight` values of 620, 650 and 750 remain in 35 declarations across 14 files. They compute above 600 on the storefront and admin pages listed above. Because Playora Sans stops at 600, they draw at 600 and nothing visible changes. But DESIGN §2.2 stops at 600, and round 33 asked that nothing compute above it.

**Fix:** extend B's sweep to `font-weight: (6[1-9]\d|[7-9]\d\d)` and set those to 600.

**Acceptance:** a computed-weight sweep finds nothing above 600 apart from default `bolder`.

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none.
- **D7 tables:** 60 views at 1024, 1280, 1366 and 1440, with 0 failures.
- **Section sweep:** axe heading-order, landmark-unique and document-title are clean on all 52 record tabs reached, the same set as round 32.
- **CLS:** 0 on `/admin/jobs?task=` (six cold loads each at 1024 and 1440).
- **Storefront:** the home, hub and `/games` heights are identical to builds 32–36. CLS is 0, apart from the known hub shift.

**AGREE:** every reachable item passes on screen and nothing has regressed. AJ1 is a P3 cleanup that changes nothing visible. D15, item 4 and item 5 are beyond this fixture.
