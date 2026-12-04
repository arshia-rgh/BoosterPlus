# Build 20 customer review, W1 and W3

All observations below are from the local build 20 fixtures on `taste.localhost`. The viewport sizes were 390 × 844 (emulated phone, touch, DPR 2), 768 × 1024, 1024 × 768 and 1440 × 900 (DPR 2). Chromium 153 ran headless with GPU disabled. The 390 checks used device reduced motion, the 768 checks used the stored application preference, and the other widths used the default. The extra 1024 touch run used a separate context. These measurements cover the 2D interfaces.

All 210 planned cases completed. The 120 workspace reads returned HTTP 200 with a rendered heading, zero horizontal overflow and stable sampled monetary text. The separate colour finding below applies to two wallet figures.

| Viewport width | Workspace | W1 | W3 | Image limits points reaching button |
| --- | ---: | ---: | ---: | ---: |
| 390 | 30 | 4 | 18 | 120/120 |
| 768 | 30 | 4 | 18 | 80/80 |
| 1024 | 30 | 4 | 20 | 110/110 |
| 1440 | 30 | 4 | 18 | 80/80 |

## W1 · PASS

All 16 entry and recovery cases passed. Maya and the owner each opened review `730280b5` directly and from their published-review list at every width. Holding the fixture GET showed the pending header. A browser-supplied 503 showed one contextual way back alongside the retry control. Enter on Try again recovered the real record. The h1 stayed on screen through the error. The separate recovery-focus probe recorded the h1 receiving keyboard-visible focus after retry. The customer return is the record’s back link. The admin return is the breadcrumb. Following the link by keyboard returned to the relevant list, including `?state=published` when the visit started there. [Customer and admin phone cases](customer-W1-390-a1/results.jsonl) · [Desktop filtered returns](customer-W1-1440-retry-filtered/results.jsonl) · [Admin phone error screen](customer-W1-390-a1/owner-filtered-error.png)

## W3 · PASS

All 74 cases passed after the separately recorded harness retries. Both opening orders were exercised on four owner surfaces (the reported `fa29eecc` order, `208636ff` coordination, standalone support and a seller record), the matching four customer surfaces, and the booster’s assignment conversation. Each was opened at all four widths. Two extra cases used tablet touch on the reported order at 1024.

On the staff surfaces the actual Image limits button received the centre and four inset points in all 78 input checks (390/390 points). Touch, pointer and keyboard opened and closed the real guidance. “Maximum 4,194,304 bytes and 4 million pixels” became visible. With the other disclosure still open, the composer remained editable. Closing attachments focused “Attach image” on all 74 cases. On the customer and booster surfaces, the file chooser and inline type/size guidance remained accessible. The staff-only Image limits button was absent as expected. The open phone conversation did not expose a financial record editor. [Phone order case](customer-W3-390-a1/owner-order-shop-triage-first-limits.png) · [Desktop order case](customer-W3-1024-a1/owner-order-shop-attach-first-limits.png) · [Tablet touch, pointer and keyboard](customer-W3-1024-touch-a1/results.jsonl)

On the original admin order and standalone support thread, at 390 and 1024, a separate check changed status and assignment draft selections where alternatives existed, then restored them without saving. Escape from the triage panel returned to Details & actions. Escape inside the attachments panel returned to Attach image. [Triage, Escape and focus evidence](customer-triage-a2.json)

## Customer workspace

The matrix includes 25 Maya routes covering account overview, preferences, settings, security, sessions, recovery, wallet, three orders and their payment/progress sections, support inbox/thread, selling/listing/agreement, reviews/list/record, notifications, availability, saved items and privacy. A new customer separately opened the empty overview, orders, support, selling and reviews. Screenshots were visually inspected across all four widths. The rich account overview stacked “Needs you” and “In progress” on tablet, while at 1440 the wallet sat beside them. The new phone overview showed a game entry point. The wallet, active order, seller state, and both error and expanded conversation screens were among the inspected frames. [Tablet overview](customer-workspace-768-a1/maya--account.png) · [New customer phone overview](customer-workspace-390-a1/new--account.png) · [Active order](customer-workspace-390-a1/maya--orders-208636ff-0de7-4000-8000-000000000004.png)

The actual Preferences radio applied Reduce motion immediately and preserved it on reload at all four widths. Space on Follow device restored the device setting, including continued reduction at 390. [Preferences interaction](customer-preferences-a1.json)

The real customer order responses and visible totals matched for the in-progress fixed package (USD 36.00), the awaiting-payment account purchase (USD 283.50) and the completed account purchase (USD 105.00). The corrected fixture now returns `submitted` in both seller reads for `6008cc5b`. On screen its status is “Awaiting review” and its next step is “Your account is in review”. [Fixture and rendered comparisons](customer-verified-a1/evidence.jsonl) · [Corrected seller overview](customer-workspace-390-a1/maya--sell-6008cc5b-5b17-4000-8000-000000000002.png)

### P3 · Two customer wallet amounts miss the money style

Sign in as Maya, open `/account/wallet`, and compare “Available cash”, “Held for withdrawals” and the spending-credit heading. The response gives 6,561 available cents, 3,000 held cents and 1,000 credit cents. The labels and amounts are accurate. Available USD 65.61 is champagne (`rgb(232,201,138)`) and tabular. The standalone held USD 30.00 is body white (`rgb(238,243,236)`) with tabular numerals. “USD 10.00 spending credit” uses body white with normal numeric styling. On the account overview, the corresponding spending-credit amount already uses champagne. Use the shared money style for the held figure and just the numeric amount in the spending-credit heading. The heading words and the explanatory copy can keep their current style. This is separate from W2’s admin records. [Wallet at 390](customer-workspace-390-a1/maya--account-wallet.png) · [Wallet at 768](customer-workspace-768-a1/maya--account-wallet.png) · [Account overview at 1440](customer-workspace-1440-a1/maya--account.png) · [Colour and figure measurements](customer-verified-a2/evidence.jsonl) · [Desktop wallet](customer-workspace-1440-retry-rich/maya--account-wallet.png) · [Desktop pixel samples](customer-wallet-1440-pixels.json)

## Retained attempts

The initial 768 seller-conversation navigation waited for network idle and timed out. A fresh case waited on the actual composer. On Mac Chromium the initial 1440 triage check assumed ArrowDown immediately committed a native select change. The corrected check recorded the actual draft selection and keyboard type-ahead or direct selection when needed. Another 1440 customer support attempt timed out before reaching the attachment button and was repeated separately. The first 1440 filtered review-list visit timed out before becoming network idle. The repeat waited on the rendered record link and completed all four cases. The original 1440 customer workspace session later reached sign-in instead of the protected screens. Those redirected pages and harness timeouts are excluded from completed coverage. A fresh sign-in recovered 19 remaining rich desktop routes in one pass. The selling index then completed separately on a fresh visit. [Desktop workspace retry](customer-workspace-1440-retry-rich/results.jsonl) · [Final selling index](customer-workspace-1440-final-sell/results.jsonl)

The aggregate includes 32 failed attempts preserved alongside the completed evidence. The supplemental wallet/focus probes retain their first network-idle, early-control and unobserved-response timeouts as recorded.
