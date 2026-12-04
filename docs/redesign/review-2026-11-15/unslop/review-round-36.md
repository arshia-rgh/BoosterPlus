# Unslop · round 36 · build 39

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-432be9ab` / `root-Bf1fyo_a`.
- Admin: `manifest-bab9e71e` / `root-D3nbonhS`.
- Booster: `manifest-4a990c14` / `root-C7oQplLL`.

**Setup:**
- Scripts are in my scratchpad: `r36.mjs`, `r36b.mjs`, `r36c.mjs`, then `sweep36`, `ab36`, `jade36`, `done36`, `af2r36`, `d7r36`, `sec36` and `w36`.
- axe ran with CSP bypassed in my own browser only. Read-only, no GPU.
- I accepted no quotes and made no reservations, so nothing was written to the fixtures.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | Account delivery links | **PASS** | Account order `2beb26da` `/delivery`, at 1440 and 390:<br>• "Open this order's Messages" and "Ask about this delivery" → `/orders/{id}/messages?channel=support`. Clicking lands on Messages, with the nav current "Messages" and the chat shown.<br>• Help → `/orders/{id}/help`; Payment → `/orders/{id}/payment`.<br>The fixture's account delivery uses these labels rather than "View account access in chat" or "Ask about account access", which belong to a different handover state. |
| 2 | Admin audience toggle | **PASS** | Admin order `a211eed5` `?section=messages`, at 1440 and 768:<br>• In the record nav, only "Messages & proof" is `aria-current="page"`.<br>• "Private support" is `aria-current="true"`. After switching, "Shared chat" is `aria-current="true"` and "Private support" isn't.<br>It looks the same (`admin-audience-a211eed5.png`). |
| 3 | Payment focus | **PASS on source** | Not run, because accepting a quote or reserving would write to the shared fixture.<br>`orders/parts.tsx:329` now navigates with `sectionLocation(…, "payment")` and `focusPayment: true`, and `purchase-steps.tsx` passes the same state. `payments/checkout.tsx:217` reads it to focus the Payment heading. This matches B's private-build check on 869e825c. |
| 4 | "Accepted agreement" | **PASS** | I opened the disclosure on four customer orders (`fa29eecc`, `cdebd876`, `a6626d9d`, `a211eed5`) at 1440 and 390. Each has exactly one region named "Accepted agreement" and one h2, and axe landmark-unique and heading-order are clean. |
| 5 | Shop delivery "Open messages" | **FAIL, P2: AH1** | See below. The supplier-delivery link was fixed; the manual shop-delivery link wasn't. |

## AH1 (P2): "View delivery proof in Messages" leaves the buyer on Delivery

**Repro:** maya, `/orders/54cdc1db-…-000000000008/delivery` (a completed shop order with proof), at 1440 and 390.

**What happens:**
- The secondary button "View delivery proof in Messages" links to `/orders/{id}/delivery?section=messages&channel=support`.
- Clicking it rewrites the URL to `/orders/{id}/delivery?channel=support`. The nav current stays "Delivery", the h2s are unchanged, and no chat is shown (`proof-link-1440.png`, `proof-link-390.png`).
- With no proof, the same link reads "Open order Messages" and is built the same way.

**Cause:** `shop/delivery.tsx` (about L561–572) builds the link as `{ pathname: location.pathname, search: "?" + params }` with `section=messages`. Customer order sections are paths (03 §3.1), so on `/orders/{id}/delivery` the `section` parameter is dropped. `shop/supplier-delivery.tsx` got the fix (`orderSectionPath(data.order_id, "messages")`), but this manual-delivery twin didn't.

**Fix:** for customers, use `orderSectionPath(id, "messages")` with `?channel=support` (and the proof message anchor if one is wanted). Admin keeps `?section=messages`.

## Part 2: smoke

Compared with build 38 (round 35):
- **Sweep:** 528 of 528 loads. 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01. Only the known "Continue" × 2.
  - **Text change:** only a support thread (+7 characters on fixture dates). The h1s are unchanged.
- **Section sweep:** 164 of 164 views clean.
- **Weights:** only the browser-default `strong` and `th` compute above 600 (264 loads).
- **Money:** 1,689 amounts, all champagne. The flags are identical to round 35.
- **Jade:** 0 in 104 loads.
- **AF2, moments and D7 (39 of 39):** unchanged.

## Notes

- The " , unread" spacing in notice links is a known follow-up, as the brief says.
- The recorded follow-ups from rounds 28–35 still stand.

**OBJECT:** AH1 (P2). On a completed shop order, "View delivery proof in Messages" (or "Open order Messages") doesn't take the buyer to Messages. It's the same customer-path defect this build fixed for supplier deliveries and account deliveries, still present in `shop/delivery.tsx`. Everything else passes.
