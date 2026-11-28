# Build 20 findings · UI UX Pro Max

These findings come from the verified build served on the reviewer’s own host. Full route coverage and final disposition will be in the round report.

## P3 · Standalone support attachment help remains obstructed in WebKit

On `/admin/support/e8c451fd-c0a7-4000-8000-000000000001` at 1024 × 768, open Details & actions and Attach image in either order, then click the centre of Image limits. It hits the assignment select and the disclosure stays closed. In both orders, 15 of 35 positions hit the intended button. The order’s Messages & proof view on the same build passed all 35 points and opened on a genuine centre click. The whole help target must remain accessible in both consumers. This fails W3. [Raw input and geometry](runs/webkit/attempt-1/observations.jsonl) · [Standalone support capture](runs/webkit/attempt-1/support-attach-first.png) · [Order conversation capture](runs/webkit/attempt-1/order-attach-first.png)

## P3 · Standalone customer and booster money uses body text

Open Maya’s `/account/wallet`. Available cash is champagne, but the held USD 30.00 and the USD 10.00 spending-credit heading use body white. On `/booster/wallet`, the held USD 48.00 and awaiting-release USD 125.00 have the same problem. Standalone net figures on `/booster/earnings` also use body text with normal numerals. These values matched the fixture reads and reproduced at four widths and a second 1440 px load. Use the existing money treatment on the figures and retain the surrounding text styling. [Fixture reads, colours, numeral settings and geometry](workspaces/wallet-check1/rows.jsonl) · [Customer wallet](workspaces/wallet-check1/01-1440-_account_wallet.jpg) · [Booster wallet](workspaces/wallet-check1/02-1440-_booster_wallet.jpg) · [Phone earnings](workspaces/wallet-check1/15-390-_booster_earnings.jpg)

## P2 · Supplier automation is editable on a phone

At 390 × 844, sign in as either an owner or administrator, visit `/admin/shop/suppliers` and open Manage automation. The automatic-publishing checkbox, default markup, eight template controls and Save automation are enabled. The markup field takes keyboard focus. At 1440 px the same controls are available as intended. The phone view should present settings read-only and explain where to edit. The checks did not submit changes. [Role and width comparisons](admin/supplier-verified/rows.jsonl) · [Owner phone](admin/supplier-verified/owner-390-editor.png) · [Administrator phone](admin/supplier-verified/admin-390-editor.png)

## P2 · An order with an open dispute briefly asks for game credentials

As Maya, load `/orders/3cd72184-0de7-4000-8000-000000000006/help` with the case read pending. The banner asks for a game sign-in and exposes Open form. When the real open-dispute response arrives, the banner says work is paused and the form action disappears. On Overview at 1440 px it changes to Open Help. At 768 px the Help section moved up 95.19 px. Ordinary cold loads reproduced CLS 0.04925 on three of four 768 px Help visits and 0.01108 on two of three 1440 px Overview visits. Render a stable checking state until the case resolves, then show only the action the verified state supports. [Pending and resolved API trace](workspaces/held-case1/trace.jsonl) · [Before](workspaces/held-case1/768-pending-case.png) · [After](workspaces/held-case1/768-case-loaded.png) · [Cold runs](workspaces/repeat-shifts-case/rows.jsonl)

## P3 · Booster assignment content shifts as readiness resolves on phones

At 390 × 844 open assignment `3cd72184` or `a211eed5`. The initial checking banner reserves too little height. On the on-hold assignment the content below moves down 78 px when Resume work appears. On the queued assignment the content moves down 54 px when Start work appears. Ordinary loads recorded CLS 0.03747 on three of six on-hold visits, and 0.04150 on one of six queued visits. Reserve sufficient phone space while readiness is being checked. [Before/after geometry](workspaces/held-readiness1/trace.jsonl) · [Cold runs](workspaces/repeat-shifts-1/rows.jsonl) · [Pending](workspaces/held-readiness1/3cd72184-pending-readiness.png) · [Resolved](workspaces/held-readiness1/3cd72184-readiness-loaded.png)

## P2 · Seller discount decisions are enabled on a phone

Open the pending seller discount at `/admin/discounts/requests/5eed215b-ce04-40cf-86dc-40c3c08df38f`. At 390 px Approve discount and Reject are enabled. A genuine tap on Reject exposes the seller-reason field and Reject request button. The field accepts keyboard focus. There were zero writes. The same desktop decision controls are appropriate at larger widths. Keep the decision, amount and reason readable on a phone and limit decisions to eligible screen sizes. [Four-width observations](runs/article-discount/attempt-1/observations.jsonl) · [390 px rejection form](runs/article-discount/attempt-1/discount-390.png)

## P3 · The article preview overflows at 768 px

As owner, open the Preview section of `/admin/news/5eed8606-0250-4107-8d55-553526827108`. At 768 px the article's code example expands the document to 840 px. At 1024 and 1440 the document fits. The phone shows its expected larger-screen editor notice. Constrain the code block and keep any necessary horizontal scrolling inside the example. [Measured dimensions](runs/article-discount/attempt-1/observations.jsonl) · [768 px preview](runs/article-discount/attempt-1/article-768.png) · [Phone notice](runs/article-discount/attempt-2/article-390.png)

## P3 · Privacy request controls shift when retention policy loads

At 768 px, open Maya’s `/privacy`. A valid retention policy response inserts its disclosure and moves Your requests and the deletion notice down 63.39 px. Two independent groups of five ordinary loads each observed CLS 0.01984 once and 0.00567 four times. Reserve space for the disclosure while its read is pending. [Controlled response and geometry](workspaces/privacy-held1/trace.json) · [Independent repeat](workspaces/privacy-fresh2/rows.jsonl)

## P3 · Two booster lists ask the user to retry without providing the control

On `/booster/orders` and `/booster/earnings`, return a 503 for the list read. At all four widths the region says “That didn't go through. Try again.” Neither view has a retry button or link. The orders region offers Search and Filters, and the earnings region offers How pay works. After the fixture recovered, reloading the document restored the entries. Give each failed region a keyboard-operable Try again action that requests its data and restores focus at the recovered list. [Failed reads, available controls and recovery](workspaces/state-confirm1/rows.jsonl)

## P2 · Leaving Wanted accounts can return staff to the same page

At 1440 px on `/admin/wanted-accounts` without a query, follow the sidebar Submissions link while its catalog read is pending. With the genuine catalog response arriving during navigation, a real pointer click and a keyboard Enter each requested Submissions, then the old page replaced the URL with `/admin/wanted-accounts?game=mobile-legends`. The replacements occurred 19.9 ms and 25.2 ms after activation. Returning the response after the Submissions navigation committed left it at the correct destination. Default the game only while the originating page still owns the navigation. [Route history and controls](workspaces/wanted-navigation/build20a/observations.json) · [Wrong destination](workspaces/wanted-navigation/build20a/pointer.png) · [Normal destination](workspaces/wanted-navigation/build20a/normal.png)

## P2 · Failed listing refresh hides its error and recovery action

On Maya’s `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100`, activate Refresh availability & terms, then fail that listing read. Focus falls to the document body. At 390 px the error occupies y=1–29 and Try account again y=53–100, both underneath the sticky bars covering y=0–113. Three hit tests on Retry reached the navigation. A swipe toward the top uncovered the control, and a tap restored the original USD 105.00 listing. Desktop reproduced the obstruction and recovered after a wheel gesture. Keep the purchase guard and place the feedback and focused retry visibly below the navigation. [Measurements and keyboard recovery](public/refresh/attempt-2/observations.jsonl) · [Untouched 390 px error](public/refresh/attempt-2/390-touch-failed-untouched.png) · [Recovered](public/refresh/attempt-2/390-touch-recovered.png)

## P3 · The boost review estimate loses the money styling

On the Mobile Legends custom-boost configurator, complete an Epic V to Mythic climb and open Review. At each width the fixture’s USD 16.30 appears in the summary in champagne with tabular numerals. In the dialog, its standalone Estimate line uses body white, normal numerals and weight 700. Use the standard money treatment on the value and leave the Estimate label in ordinary text. [Computed values and fixture comparison](public/attempt-8-rank-matrix-all/observations.jsonl) · [Tablet estimate](public/attempt-6-rank-768/w768-config-review.png)

## P3 · The rank error keeps the previous current rank

On the custom-boost Goal step, press Continue with both endpoints at Epic V, zero stars. Raise only the current rank to Legend V. The invalid-climb message still says the goal must be above Epic V, while the repair control correctly offers Legend IV. A fresh Legend V to Epic V selection names Legend V correctly, and pressing Continue again corrects the stale error. Update the visible validation message when either endpoint changes. [After changing current](public/attempt-8-rank-matrix-all/w390-goal-below-current.png) · [Fresh control](public/attempt-8-rank-matrix-all/w390-fresh-goal-below-current.png) · [Actual rank inputs and output](public/attempt-8-rank-matrix-all/observations.jsonl)

## P2 · The purchase dialog moves visible prices

On the 390 px Mythic Collector listing, tap Continue to open the purchase review. From the first visible frame the USD 100.00 base, USD 5.00 fee and USD 105.00 total each moved vertically by 6.10 CSS px under the default setting. The total's top changed from y=537.55 to 531.45. Separate device-reduced and Playora-reduced samples held all three figures at the same position. Keep the amount lines fixed from their first visible frame, including under default motion. [Default frames](runs/moments-gpu/attempt-1/purchase-dialog-no-preference.json) · [Device-reduced](runs/moments-gpu/attempt-1/purchase-dialog-device.json) · [Playora-reduced](runs/moments-gpu/attempt-1/purchase-dialog-setting.json) · [Qualified GPU](runs/moments-gpu/attempt-1/liveness.json)
