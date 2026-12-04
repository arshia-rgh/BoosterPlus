# Design Taste · round 37 · build 40

**AGREE.** R36-1 (AK1) is fixed, every other item passes, and my own sweep finds no customer order link left on `?section=`. The smoke is unchanged.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-2e85f476`;
  - admin 5302: `manifest-18c1fb1b`;
  - booster 5303: `manifest-ede9a1ca`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. GET-only except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: [r37.mjs](measurements/r37.mjs) and the `r37-*.mjs` smoke copies;
  - outputs: `r37/`.

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · AK1 | **PASS** | On 54cdc1db and cdebd876, at 390 and 1440, "View delivery proof in Messages" links to `/orders/{id}/messages?channel=support`. It lands there with Messages as the current tab (`aria-current="page"`) and "Messages for this order" shown (`r37/ak1-1440.png`). |
| 2 · shared chat from Progress | **PASS** | On 208636ff and 3cd72184, at 390 and 1440, "Open the shared chat" lands on `/orders/{id}/messages?channel=coordination`. "Shared chat" is `aria-current="true"`, and "Order chat and proof" and the message box show. |
| 3 · customer audience toggle | **PASS** | On 208636ff, switching Shared → Private → Shared keeps `/orders/{id}/messages?channel=…` with no `section=`. The chosen audience is `true`, Messages stays `page`, and axe landmark-unique and aria-allowed-attr are clean, at 390 and 1440. |
| 4 · sign-in return with a channel | **PASS** | Details below. |
| 5 · staff links | **PASS** | The admin order record (`?section=payment`, `overview` and so on) and the booster order record (`?section=progress`, `overview`, `messages`) still use `?section=`. |
| My sweep | **PASS** | 236 customer page views (account, wallet, orders, support, notifications, sell, and every Maya order with each of its sections, closed disclosures opened, at 390 and 1440): 0 links of the form `/orders/…?…section=`. |

**Sign-in returns (item 4), all 12 cases:**
- `?channel=coordination` and `?channel=support` on `/messages` return to that chat.
- `channel=bogus`, a duplicated channel, and the encoded `%73upport` all fall back to plain `/messages`.
- A channel on `/help` or `/payment` is dropped; the section itself is kept.
- `//evil.example`, an absolute URL, `../../admin`, `/admin/orders/…` and `/booster/orders/…` all land on `/account`.

## Part 2 · Smoke

- **Section sweep:** 0 violations in 232 views.
- **The 128-route money and jade sweep** is identical line for line to round 36: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **Weights:** nothing authored computes above 600; only `strong` computes 700, from the browser's `bolder`.
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Cold loads:** 400 loads; maximum CLS 0.0013; 0 overflow, errors or 5xx.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.

**AGREE:** the redesign is done, apart from the recorded follow-ups.
