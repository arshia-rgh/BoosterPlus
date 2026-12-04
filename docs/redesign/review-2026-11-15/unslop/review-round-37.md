# Unslop · round 37 · build 40

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-2e85f476` / `root-Bf1fyo_a`.
- Admin: `manifest-18c1fb1b` / `root-D3nbonhS`.
- Booster: `manifest-ede9a1ca` / `root-C7oQplLL`.

**Setup:** scripts `r37.mjs`, `r37b.mjs`, `r37c.mjs`, then `sweep37`, `ab37`, `jade37`, `done37`, `af2r37`, `d7r37`, `sec37` and `w37`, all in my scratchpad. Read-only, no GPU.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | AK1/AH1 shop delivery | **PASS** | At 1440 and 390, `54cdc1db` and `cdebd876` `/delivery`: the proof/messages link is `/orders/{id}/messages?channel=support`. Clicking it lands there, with "Messages" `aria-current="page"` and the chat shown. |
| 2 | Shared chat from Progress | **PASS** | `208636ff` `/progress`, at 1440 and 390: "Open the shared chat" goes to `/orders/{id}/messages?channel=coordination`. Messages is the current page, "Shared chat" is `aria-current="true"` and the chat is shown. |
| 3 | Customer audience toggle | **PASS** | On `208636ff` `/messages`, the links are `/messages?channel=support` and `?channel=coordination`, with no `?section=`. Switching keeps the path, moves `aria-current="true"` to the chosen audience, and keeps the tab at `"page"`.<br>**My own crawl:** all 15 customer orders × 6 section paths, plus `/account`, `/orders`, `/account/wallet`, `/messages`, `/sell` and `/account/notifications`. No order link carries `?section=`. The only matches are the `/sell/{id}?section=…` seller-workspace record tabs, which are a separate record type and not order sections. |
| 4 | Sign-in return with a channel | **PASS** | **Accepted:** `messages?channel=coordination` and `messages?channel=support` return to that chat.<br>**Channel dropped, returns to `/messages`:** an unknown channel, a duplicated channel, and `%73upport`.<br>**Channel dropped elsewhere:** `help?channel=support` returns to `/help`; `messages?channel=support&section=help` drops the `section`.<br>**Rejected, go to `/account`:** `//evil.example`, `https://evil.example/x`, traversal, `/admin/orders` and `/booster`. |
| 5 | Staff links unchanged | **PASS** | Admin order `a211eed5` and booster orders `208636ff`, `a211eed5` and `3cd72184` still use `?section=overview`, `progress`, `messages` and `sessions`. |

## Part 2: smoke

Compared with build 39 (round 36):
- **Sweep:** 528 of 528 loads. 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01. Only the known "Continue" × 2. No text or h1 changes.
- **Section sweep:** 164 of 164 views clean.
- **Weights:** only the browser-default `strong` and `th` compute above 600.
- **Money:** 1,689 amounts, all champagne. The flags are identical to round 36.
- **Jade:** 0 in 104 loads.
- **AF2, moments and D7 (39 of 39):** unchanged.

## Notes

The recorded follow-ups from rounds 28–36 still stand.

**AGREE:** AH1 is fixed, the customer-link sweep holds, the return allowlist is strict, and nothing regressed.
