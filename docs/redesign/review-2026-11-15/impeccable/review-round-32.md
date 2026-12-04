# Round 32 · impeccable · build 35 (partial: stopped at my usage limit)

**Status:** incomplete, so there's no verdict line yet.

**Build:** manifests read from the served HTML on 28 November 2026 match the brief:

| Server | Manifest |
|---|---|
| 5301, 5304 | `manifest-7659b739` |
| 5302 | `manifest-d88608c4` |
| 5303 | `manifest-918eec13` |

**Method:**
- Headless Chromium 153, DPR 2, every non-GET request aborted, no GPU.
- Evidence is in `impeccable/r32-evidence/`: `sections.mjs`, with results in `r32/sections.jsonl` and logs in `logs/`.

## Done

| Item | Result |
|---|---|
| 1. Record section headings | **PASS.** I opened every record in the review routes: admin orders, submissions, reviews, shop, news, accounts, discounts and `/admin/content`; customer orders, sales and reviews and `/account/wallet`; and booster records. On each I visited every section tab, at 1440 and 390: **356 views, 0 axe `heading-order` or `landmark-unique` failures.** That includes `/reviews/{id}` and `/admin/reviews/{id}` policy and history, shop `?section=routing` and news `?section=preview`. |
| 2. Promoted headings look unchanged | **FAIL (P3), one heading.** Each `h2.section-heading` and `h3.subsection-heading` was compared with a clone of its old h3 or h4 tag placed beside it. Every promoted heading matches, including the `/account/wallet` spending-credit heading, except one. **"PLAYORA response"** on the customer order record (`/orders/{id}/progress` and `/delivery`, the review shown inside the order) renders 20 px against its old 16 px, with line height 20.8 → 26 px, margins 16 → 20 px and letter spacing −0.4 → −0.5 px, at 1440 and 390.<br>**Cause:** the same specificity issue as the wallet heading. `.customer-order-workspace .catalog-section h2 { font-size: 1.25rem }` outranks `h2:where(.section-heading)`. The same `:where(:not(.section-heading))` fix pattern applies. Screenshot: `r32/playora-response-1440.png`. |
| Jade on state elements | 350 views: **0**. |

## Not done

- **Item 3:** the restore notice.
- **Item 4:** sign-in return from the order sections.
- **Item 5:** the `/admin/jobs?task=` footer shift at 1024 and 1440.
- **Item 6:** "Wallet activity" once as the h1, with h2 entries.
- **Regression:** money, AF2, the moments, the D7 tables, and layout shift on the changed routes.

## Findings so far

No P0, P1 or P2.

**P3:** the "PLAYORA response" heading on the customer order record grew from 16 to 20 px when it was promoted to h2 (D2).
