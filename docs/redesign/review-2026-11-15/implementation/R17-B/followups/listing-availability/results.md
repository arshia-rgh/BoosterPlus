# X9 · Recovering a failed availability refresh

On frozen build 20, the signed-in phone listing lost focus to BODY after a 503. At 390 × 844 the alert occupied y=1–29 and Retry y=53–100. Neither element received a hit at its center. The browser could recover with an explicit Retry, but the restored listing again had no focused control.

The listing now tracks manual availability reads for the displayed listing. When a replacement removes the active control, focus goes to Retry on failure and back to Refresh availability & terms on recovery. The browser centers the button so sticky navigation does not obscure it. A fresh direct failure leaves the reader's focus alone. The render still removes the listing and every purchase action when its data is unavailable or denied.

## Checks

- From the repository root, `node docs/redesign/review-2026-11-15/implementation/R17-B/followups/listing-availability/refresh.mjs 5401 build20` recorded the original failures at 390, 768 and 1440 in `build20.log`. Browser requests were GET-only. The probe held the read, returned a local 503, and then used the real fixture for recovery.
- From `frontend`, `node_modules/.bin/vitest run --maxWorkers=1 app/resale/purchase.test.tsx app/catalog/discovery-public.test.tsx` passed 22/22 in `focused-2.log`, including initial read failure, manual refresh failure, successful retry, signed-out/pending session states, unavailable listings, price/consent changes and held-read reservation guards. The first focused run in `focused.log` revealed jsdom's missing scrollIntoView method. The test now supplies a spy and verifies the requested scroll position.

The final purchase/public suite added an explicit denied-read case and passed 23/23 in `focused-3.log`. The separate `app/catalog/product-loader.test.ts app/routes/game-shell.test.tsx` run passed 12/12 in `initial-read.log`, including initial 503 and 404 responses. On frozen build 20, `availability-states.mjs 5401 build20` verified a direct 404, a browser-local 403 on Refresh and a sold listing returned on Retry. No purchase was offered in these three states and no write was requested. Retry lacked focus on that build's 403. See `build20-states.log`.

## Combined candidate 1

On combined candidate 1, `refresh.mjs 5441 scratch1` passed at 390, 768 and 1440. At 390, Retry held focus and occupied y=337–384. The alert occupied y=285–313 and both received hits at their centers. Pressing Enter restored the listing and returned focus to Refresh availability & terms. `availability-states.mjs 5441 scratch1` passed the initial 404, denied 403 refresh, and sold recovery with no purchase control. Neither probe attempted a write. See `scratch1.log`, `scratch1-states.log` and the 390 px screenshot.
