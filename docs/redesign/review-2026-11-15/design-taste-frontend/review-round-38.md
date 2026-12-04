# Design Taste · round 38 · build 41

**AGREE.** The purchase-review link is fixed and lands cleanly, old bookmarks still reach the panel, and the staff link is unchanged. A wider customer sweep (it now includes the review pages my round-37 sweep missed) finds no `/orders` link using `?section=`. The smoke matches round 37.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-31ebce26`;
  - admin 5302: `manifest-2f04fb97`;
  - booster 5303: `manifest-ede9a1ca`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. GET-only except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: [r38.mjs](measurements/r38.mjs) and the `r38-*.mjs` smoke copies;
  - outputs: `r38/`.

## Part 1 · Re-check

| Check | Verdict | Observation |
| --- | --- | --- |
| Link | **PASS** | On `/reviews/730280b5…`, "Edit or withdraw from your purchase" links to `/orders/f188c5f3…/progress#purchase-review`, with no `?section=`. Clicking it lands on that URL with "Progress & sessions" current. "Your purchase review" is at top 97 px, below the 57 px sticky header, at 390, and at 108 px below the 65 px header at 1440. Fully in view (`r38/link-390.png`, `r38/link-1440.png`). |
| Old bookmark | **PASS** | `/orders/f188c5f3…?section=progress#purchase-review` normalises to `/progress#purchase-review`, with the panel in the same place at both widths. |
| Staff link | **PASS** | On `/admin/reviews/730280b5…`, "Review original purchase" is still `/admin/orders/{id}?section=fulfillment#purchase-review`. |
| Wider sweep | **PASS** | 142 customer page views at 390 and 1440, with closed disclosures opened: every account page, favorites, availability, privacy, notifications, the review, support and sell lists and each of their records, and every order with its five sections. 0 `/orders/…?…section=` links. |

## Part 2 · Smoke

- **Section sweep:** 0 violations in 232 views.
- **The 128-route money and jade sweep** is identical line for line to round 37: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **Weights:** nothing authored computes above 600 (only `strong` at 700, from the browser's `bolder`).
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Cold loads:** 400 loads, 0 overflow, errors or 5xx. The maximum CLS is 0.0088 on the support thread at 1440. That's the same `button compact secondary` 198→740 shift recorded since round 26; it varies between 0.0013 and 0.0088 from run to run, and build 41 doesn't touch the page.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.

**AGREE:** the redesign is done, apart from the recorded follow-ups.
