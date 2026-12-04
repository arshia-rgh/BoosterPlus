# Art director · round 31 · build 34

27 November 2026. Build 34 is checked against `implementation/round-brief-31.md`: D15–D17, the remaining D2 and axe fixes, the §6.6 discount badge and the seller-discount chip, then a regression smoke.

The manifests match the brief:
- 5301 and 5304: `manifest-47abc5c5` / `root-Bf1fyo_a`;
- 5302: `manifest-c9d8176f` / `root-F4j2xstW`;
- 5303: `manifest-46b94d92` / `root-C7oQplLL`.

All runs were read-only. Only GET and HEAD went through, plus the stateless estimate, quote and validate POSTs that the review dialog needs. In the test browser, axe ran with `bypassCSP`. No GPU was used. Evidence is in `r31/`: `r31.json`, `r31b.json`, `r31-tables.json`, `badge_orders.png`, `d16-*.png`, `d17-wallet-768.png`, `seller-discount-card.png` and the smoke logs.

## Part 1: the fixes

| ID | Result | Evidence |
| --- | --- | --- |
| **Discount badge (§6.6)** | **PASS** | On `/orders`, "10% off" is `.ui-price-off.badge`, with `--money` text (232, 201, 138) on `--surface-3` (26, 48, 39), a 4 px radius (`--radius-xs`) and 13 px text (`--fs-micro`). There is no champagne fill (`badge_orders.png`). `/admin/accounts` shows the same, twice. The source rule is `.badge[data-kind="discount"] { color: var(--money) }` in `ui/primitives/badge.css`. The fixture has no percentage badge on the storefront lists or the featured cards; they show the struck price only. |
| **Seller-discount chip** | **PASS by source**; not rendered here | The fixture never shows the chip form: maya's only seller discount is a request already awaiting review (`seller-discount-card.png`), and no `/sell/{id}` page has the chips. In `submissions/seller-discount.css`, the pressed state is `border-color: var(--action)` on `--surface-3`, with `--text` for the figure; at rest it is `--line` on `--surface-2`. That is the jade selection treatment with the figure in body text and no champagne. |
| D15 | Not reached | Signed out, the custom boost's "Continue" didn't reach a "Sign in to continue" step on this fixture; only the header "Sign in" (`/login`) shows. I rely on B's evidence. |
| D16 | **PASS** | The purchase review at 320×450: the footer is `static` and scrolls with the dialog. The consent checkbox and its label are in view and nothing covers them (hit-tested at the box and on the label). At 200% text the label (304 px tall) runs past the 450 px screen but is reachable and uncovered (`d16-320x450-200.png`). At 320×800 the footer is still `sticky` (123 px), so D8 holds. |
| D17 | **PASS** | `/admin/finance/wallets/c0ffee00…` at 768 and 1280: the header reads "Customer wallet · camila.duarte@example.test · Manage access", with no overflow. The link opens the person's access record on `/admin/customers` (`d17-wallet-768.png`). |
| D2 misses, five axe hits | **PASS** | axe heading-order, landmark-unique and document-title are clean on `/admin/jobs`, `/admin/content`, `/admin/finance/wallet-activity`, `/admin/reviews` and `/admin/reviews/730280b5…`, `/account/wallet` and `/reviews/730280b5…`. The `/sell/{id}` discount card renders its heading as h3.subsection-heading. |

## Part 2: regression smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged: "Legend V → Mythic", "412 skins", "In-game item", one height per row at every width.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none. It's unchanged.
- **Storefront:** the home, hub and `/games` full-page heights are the same as builds 32 and 33 at four widths, with no sideways scroll.
- **CLS:** 0, apart from the known hub `.service-row-text` shift (0.0002–0.0003).
- **D7 tables:** 60 views at 1024, 1280, 1366 and 1440, with 0 failures. From 1280 no table spills or breaks a header word; 1024 is unchanged.

## Notes

- **N-1 (an observation for DESIGN.md, not a fault):** the chip's own comment calls a percentage "not money", while §6.6 sets the discount badge's percentage in `--money`. Both follow the written rules (the badge is a price modifier set beside the price; the chip is a selection control), and the result reads well. If the money rule is ever restated, say in one line that a discount badge is part of the price expression.
- **N-2:** at 320 with 200% text, the consent checkbox stays at its 16 px size while its label grows to 40 px text. The whole label is clickable, so this is acceptable; a box that scales with `em` would look more balanced.

**AGREE:** every item I could reach passes and nothing has regressed. D15 and the chip's rendered state are outside the review fixture; I checked the chip in source and rely on B's evidence for D15.
