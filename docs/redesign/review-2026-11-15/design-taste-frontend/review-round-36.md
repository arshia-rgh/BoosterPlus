# Design Taste · round 36 · build 39

**OBJECT** on one item, R36-1 (P2): on the customer's manual shop delivery, "View delivery proof in Messages" still leaves the buyer on Delivery. It's the same defect class the build fixed for account delivery, missed in `shop/delivery.tsx`.

Everything else passes, and the smoke is unchanged from round 35.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-432be9ab` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-bab9e71e`;
  - booster 5303: `manifest-4a990c14`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. GET-only except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: [r36.mjs](measurements/r36.mjs), [r36-b.mjs](measurements/r36-b.mjs) and the `r36-*.mjs` smoke copies;
  - outputs: `r36/`.

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · account delivery links | **PASS (source)** | Account order 2beb26da's Delivery doesn't show "View account access in chat" or "Ask about account access" in this fixture state, so it can't be clicked. In source, `resale/delivery.tsx:86` `sectionTo` now builds `sectionLocation(location.pathname, "", section)` plus `channel=support`, which gives the `/orders/{id}/messages?channel=support` path. Its Help and Payment links on the fixture are `/orders/{id}/help` and `/payment`. |
| 2 · audience toggle | **PASS** | Admin orders 3e0d3d09 and a211eed5, `?section=messages&channel=support` and `…=coordination`, at 768 and 1440:<br>• only the shown audience link has `aria-current="true"`;<br>• the record's section tab "Messages & proof" keeps `aria-current="page"`, and neither audience link is `page`;<br>• the shown audience is text-coloured and the other jade, as before;<br>• axe landmark-unique and aria-allowed-attr are clean. |
| 3 · payment focus | **PASS** | In source, accepting a quote navigates to `sectionLocation(…, "payment")` with `focusPayment` state (`orders/parts.tsx:326`), and reserving uses `paymentPage()`, which goes to `/orders/{id}/payment` with the same state. Rendered, I replayed that navigation in the browser on a6626d9d and fa29eecc (awaiting payment) at 390 and 1440. Both land on `/orders/{id}/payment` with focus on the h2 "Payment" (name "Payment"). The POSTs themselves weren't made. |
| 4 · Accepted agreement | **PASS** | With the disclosure open on f188c5f3, 2beb26da, 54cdc1db and 208636ff, at 390 and 1440: exactly 1 region named "Accepted agreement", the h2 is present, and axe landmark-unique and heading-order are clean. |
| 5 · shop delivery "Open messages" | **PASS for the supplier view; FAIL for the manual view (R36-1)** | `shop/supplier-delivery.tsx:362` now uses `orderSectionPath(order_id, "messages")` for customers. The manual shop delivery has the same link, but it wasn't changed. |

### R36-1 · the manual shop delivery's Messages link stays on Delivery (P2, blocking)

- **Repro:** Maya, `/orders/54cdc1db-…/delivery` (completed) and `/orders/cdebd876-…/delivery` (delivering), at 390 and 1440. Click "View delivery proof in Messages".
- **What happens:**
  - the href is `/orders/{id}/delivery?section=messages&channel=support`;
  - it lands on `/orders/{id}/delivery?channel=support`;
  - the "Delivery" tab stays current, the page still shows "Item delivery", and there's no chat and no message box.

  The buyer clicks and nothing appears to happen (`r36/b.jsonl`, `r36/shop-delivery-link-1440.png`).
- **Cause:** `app/shop/delivery.tsx:417–419` sets `section=messages` and `channel=support` as query parameters on `location.pathname`, and the Link at about :561 uses them. Customer order sections are paths now (03 §3.1), so the route drops the query section. The same Link's other label, "Open order Messages", is affected too.
- **Fix:** do what `resale/delivery.tsx:86` does: `sectionLocation(location.pathname, "", "messages")` with `channel=support` for customers, keeping `?section=messages` for staff.
- **Acceptance:** on both fixture shop orders at 390 and 1440, the link lands on `/orders/{id}/messages?channel=support`, Messages is the current tab, and the chat shows.

## Part 2 · Smoke

- **Section sweep:** 0 violations in 234 views.
- **The 128-route money and jade sweep** is identical line for line to round 35: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **Weights:** on 23 pages at 390 and 1440, nothing authored computes above 600. Only `strong` computes 700, from the browser's `bolder`.
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Cold loads:** 400 loads; maximum CLS 0.0013; 0 overflow, errors or 5xx.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.

**OBJECT:** R36-1 (P2): the manual shop delivery's "View delivery proof in Messages" / "Open order Messages" leaves customers on Delivery (`app/shop/delivery.tsx:417–419`, :561).
