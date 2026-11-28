# Art director · round 39 · build 42

28 November 2026. Build 42 is checked against `implementation/round-brief-39.md`: the purchase-review landing by order kind, no jump on landing, focus, and the shared route-focus change, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-ae415a39`;
- 5302: `manifest-c2e69890`;
- 5303: `manifest-3e2255e5`.

All runs were read-only (GET and HEAD only). No GPU was used. Evidence is in `r39/`: `r39.json`, `click-{1440,390}-{0007,0008,0010,0016}.png`, `wanted-{1440,390}.png`, `r39-tables.json`, `r39-sections.json`, `r39-weights.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. Section by order kind | **PASS** | From each of maya's four reviews at 1440 and 390, "Edit or withdraw from your purchase" lands as follows:<br>• boosts `f188c5f3…0007` and `60860a64…0016`: `/orders/{id}/progress#purchase-review`, with "Progress & sessions" current;<br>• shop `54cdc1db…0008` and account `2beb26da…0010`: `/orders/{id}/delivery#purchase-review`, with "Delivery" current. Their link targets `/progress#…` and redirects in place.<br>"Your purchase review" is in view, clear of the sticky header: y 108 against 65 at 1440, and y 97 against 57 at 390. Watching the order's section tab, no "Overview" ever appears on the way (no flash). The old `?section=progress#purchase-review` bookmark lands the same way for all four. |
| 2. No jump on landing | **PASS** | 36 cold loads of the bookmark (four orders × three widths, 1440, 1024 and 390, three loads each): CLS 0 on every one. |
| 3. Focus | **PASS** | After the click, and after the bookmark, `document.activeElement` is the h2 "Your purchase review", not the order's h1. |
| 4. Route focus elsewhere | **FAIL (P2): AL1** | Normal navigations still focus the page h1: an order record, `/account/wallet` and Messages. But a hash arrival at `#wanted-accounts` lands at the top of the page, with focus on `body`; see AL1. The admin "View on site ↗" link on 5302 points at the admin host and shows "Page not found" here, because the review environment sets no storefront origin for admin. That is environment only, so I tested the storefront URL directly. |

### AL1 (P2, blocking): a hash arrival at `#wanted-accounts` neither scrolls nor focuses

- **Repro:** `/games/mobile-legends/accounts#wanted-accounts` at 1440 and 390, either as a cold load or by client navigation from the hub.
- **Result:** the page stays at `scrollY` 0. The section is at y 1635 (1440) and y 3374 (390), and `document.activeElement` is `BODY`, still so after 4 s (`wanted-1440.png`).
- **Cause:** `section#wanted-accounts` (`resale/wanted.tsx`, `tabindex="-1"`) is not in the server HTML; it renders after the client data load. The browser's own fragment scroll runs before the section exists. The build-42 route-focus change now leaves hash arrivals "to the browser", so nothing focuses. On build 41, focus at least went to the h1. The page's own "Wanted accounts ↓" link works (it scrolls to y 224 and focuses the section), and `#purchase-review` works because it has its own handling.
- **Fix:** in route focus, for a hash arrival, wait briefly for the target (a MutationObserver or retries, up to about 2 s). Then scroll it into view, respecting the sticky header's `scroll-margin`, and focus it. Fall back to the page h1 if it never appears.
- **Acceptance:** cold and client arrivals at `…/accounts#wanted-accounts` end with the section in view below the header and focus on `section#wanted-accounts`, at 1440 and 390, with CLS no more than 0.1. `#purchase-review` stays as it is now.

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** on 5304 it is in view on load and writes one flag; with reduced motion it writes none.
- **D7 tables:** 60 views, 0 failures.
- **Section sweep:** 52 record tabs, all axe clean.
- **CLS:** 0 on `/admin/jobs?task=` (12 cold loads).
- **Storefront:** the home, hub and `/games` heights are identical to builds 32–41. CLS is 0, apart from the known hub shift.
- **Font weights:** nothing computes above 600 except default `bolder` on `strong`.

**OBJECT:** AL1 (P2). A hash arrival at `#wanted-accounts` neither scrolls to the section nor focuses it, so focus is lost on `body`. Items 1–3 pass.
