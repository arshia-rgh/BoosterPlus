# Build 20 customer and booster review

Maya and Kairo used the local Impeccable fixtures after the build-20 start signal. The rich workspace checks cover 184 customer cells and 116 booster cells across 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900. A cell is one route or interaction at one width. The phone used Chromium Pixel 5 emulation at DPR 3, the two middle widths DPR 1 and desktop DPR 2. The indexes identify the successful attempt and JSONL line for each cell. [Customer index](./workspaces-customer-index.json) · [Booster index](./workspaces-booster-index.json)

## Monetary presentation

**P3. Secondary wallet balances and booster net pay figures miss the required money styling.** The amounts match their respective fixture responses at all four widths. DESIGN.md specifies champagne and tabular numerals for money figures.

| Surface and figure | Rendered style | Evidence |
|---|---|---|
| Maya’s wallet, USD 30.00 held | Body colour, tabular numerals | [Four wallet reads and screenshots](./workspaces-customer-dWuksN/observations.jsonl) |
| Maya’s wallet, USD 10.00 spending credit | Body colour, normal numeric setting | [Desktop wallet](./workspaces-customer-dWuksN/5301-1440-wallet-balance-figures.jpg) |
| Kairo’s wallet, USD 48.00 held and USD 125.00 awaiting release | Body colour, tabular numerals | [Four wallet reads and screenshots](./workspaces-booster-DvGvN7/observations.jsonl) |
| Kairo’s earnings list, USD 24.00, 32.00, 10.00 and 36.00 agreed or proposed net | Body colour, normal numeric setting | [Four earnings reads and screenshots](./workspaces-booster-eXqwAh/observations.jsonl) |

Computed body colour was `rgb(238, 243, 236)`. The available balances of USD 65.61 and USD 89.99 correctly used `rgb(232, 201, 138)` and tabular numerals. These workspace examples extend beyond W2’s two named admin records.

Kairo’s wallet chip and page receive different data from the local fixture. The chip endpoint returns USD 125.00 cash, USD 3.08 credit and USD 89.99 held. Its keyboard-opened popover shows those three amounts on Today, Earnings and the phone wallet. The wallet page endpoint returns USD 89.99 available, USD 4.07 credit and USD 48.00 held. The differing header and page cash figures each match the endpoint the component reads. [Desktop Today and Earnings](./workspaces-booster-QCUd7j/observations.jsonl) · [Phone wallet popover](./workspaces-booster-bKrhgI/observations.jsonl)

## Customer

Each width covers 40 routes and six interactions. Maya’s account overview, settings, security, sessions, recovery, preferences, wallet, orders, messages, support conversation, selling list and new submission, reviews and review detail, notifications, saved items, availability alerts and privacy account for 18 routes. The other 22 comprise all 16 order overviews, progress/payment/help on `208636ff`, delivery on `cdebd876` and two seller submissions including the agreement section. The orders span account, custom, package and shop across 11 order states. The fixture-backed title and displayed status matched all 16 at each width. Twelve records per width showed an accepted-total section, with the correct 48 amounts. [Phone order](./workspaces-customer-1WbXr9/5301-390--orders-208636ff-0de7-4000-8000-000000000004.jpg) · [Desktop orders](./workspaces-customer-1bU7mU/5301-1440--orders.jpg) · [Desktop selling](./workspaces-customer-1bU7mU/5301-1440--sell.jpg)

Four purchase reviews and seven activity notices matched their source lists at each width. In the quoted `869e825c` fixture the order summary already supplies an `accepted_price` of USD 62.50. The order list displays that supplied accepted total, while the record displays the current quote. This fixture cannot establish behavior when a quoted order has no accepted-price field. [Rendered review and activity counts](./workspaces-customer-rmxc6l/observations.jsonl)

The keyboard navigation reached Orders, Messages, Selling and Wallet through visible navigation links. The desktop repeat waited for each destination’s content before pressing the next link. Both roles selected Reduce motion using Space in application preferences, verified persistence after reload, and restored Follow device. On a device with no reduction preference, application reduction set the duration token to 0.01 ms. [Desktop keyboard journey](./workspaces-customer-2aH7xm/observations.jsonl)

## Booster

Each width covers 23 routes and six interactions. Kairo’s Today, assignments, calendar, wallet, earnings, activity, five account pages, four assignments, four earnings records and assignment sections were opened. The assignment-card probes checked title, rank route when supplied, net pay and progress against the four fixture records. The active order’s account-play Sessions URL correctly normalized to Overview. The play-together assignment `3cd72184` showed its Sessions section. The keyboard journey followed Today → All orders → Calendar → Today → Earnings → Wallet → Earnings and exercised both states of How pay works. [Desktop assigned work](./workspaces-booster-ZNQsQm/5303-1440--booster-orders.jpg) · [Play-together Sessions](./workspaces-booster-DvGvN7/5303-390--booster-orders-3cd72184-0de7-4000-8000-000000000006-section-sessions.jpg)

The direct booster conversation generated by this fixture is typed `order`. The route requires a shared `fulfillment` thread to redirect. The direct record displayed its access fallback and a return to assigned work. The seeded assignment’s own Messages & proof composer opened successfully.

## W3 conversations

At each of the four widths, the reviewer opened and closed attachments in Maya’s support thread `e8c451fd`, private order messages `fa29eecc`, shared coordination `208636ff`, and Kairo’s shared `208636ff` assignment. Each composer used Enter plus a real emulated tap at 390 or a mouse click at the other widths. All 32 open/close checks kept the unsent draft and returned focus to Attach image. A centre-point hit test reached the file input or its label. These roles display inline JPEG, PNG and WebP guidance with a 4 MB limit. Administrative Image limits and Details & actions controls belong to the admin W3 review. [Phone private messages](./workspaces-customer-88aNnK/5301-390--orders-fa29eecc-0de7-4000-8000-000000000011-messages-attachments-touch.jpg) · [Desktop private messages](./workspaces-customer-1bU7mU/5301-1440--orders-fa29eecc-0de7-4000-8000-000000000011-messages-attachments-pointer.jpg)

## Empty states and confirmation moments

Eight device-reduce checks showed the new customer’s empty order list and the booster’s empty assignment list at the four widths. The media query matched and the CSS duration token was 0.01 ms. [Empty workspace checks](./workspaces-states-Pnny4l/observations.jsonl)

Twenty device-reduce reads on port 5304 covered five fixture records at each width. The queued, settled `a211eed5` had an allocated USD 48.00 receipt, payment verification around 14 hours earlier and no assignment event. Its payment banner appeared. The completed package `f188c5f3` had recent completion approval around two hours earlier, settled payment, zero refunds and zero cases. Its completion banner appeared. The submitted request, completed shop order and completed account purchase had no moment marker. This is eligibility and static-presentation evidence. The coordinator owns live §10 timing. [Moment states, events, receipts and screenshots](./workspaces-moments-VSxM5E/observations.jsonl)

## Evidence limits

The first cross-workspace attempts included early loading shells, sign-in redirects and timeouts. Two partial customer processes were interrupted and preserved. The final customer route rerun used isolated browser contexts per direct document. Its one remaining desktop keyboard-chain timeout was reproduced as a Messages destination that had not advanced. Waiting for the rendered content between keyboard activations completed the same journey. The indexes exclude failed rows and recorded loading views. This is local Chromium evidence with emulated input. Physical devices, human screen readers and business submissions were outside this segment.
