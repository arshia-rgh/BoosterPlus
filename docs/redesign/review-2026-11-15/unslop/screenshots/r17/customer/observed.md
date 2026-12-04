# Build 20 customer workspace

The review used `unslop.localhost`, the storefront on 5301 and the independent moments fixture on 5304. Both served storefront manifest `b0f1b675`. The coordinator restarted the fixtures at 22:45 Tehran on 23 November. Headless Chromium 153.0.8010.12 emulated 390 × 844 with touch at DPR 2, 768 × 1024 and 1024 × 768 at DPR 1, and 1440 × 900 at DPR 2. Maya was the rich customer. The fixture's new customer supplied the empty states.

## Findings outside W1–W3

**P2 · On-hold customer order briefly asks for game credentials.** Cold-open Maya's [order 3cd72184 Payment](wallet-order-1/payment-2.png) at 390. While the case GET was pending, the banner showed “Share your game sign-in using the private form”, “Never send it as a normal message” and the jade “Open form” CTA. The header already said On hold. Once the same record's case read arrived, the banner switched to “Work is paused while we look into your help request” and “Open Help”. An ordinary read recorded this exact sequence. Holding only the case GET reproduced the wrong instruction long enough to capture it. No credential form was opened. Reserve the status content and wait for the case until the next action can be selected reliably. [Ordinary and held reads](order-cause-1/data.jsonl) · [Interim banner](order-cause-1/held.png)

The action, Latest update and ladder moved up 39.19 CSS px. In fresh contexts at 390 the maximum CLS was 0.01994336 on both Payment (four of six loads above 0.01) and Progress (one of six). The wider ordinary route sweep also saw 0.01925759 at 768 on Overview, Payment and Progress. [Fresh-load evidence](wallet-order-1/observations.jsonl)

**P3 · Held cash and spending-credit figures use body colour.** Sign in as Maya and open Wallet at any of the four widths. Available cash USD 65.61 uses the money colour. The prominent USD 30.00 under “Held for withdrawals” is body coloured, as is USD 10.00 in the spending-credit heading. Held cash has tabular digits, while the credit heading computes normal numeric styling. The fixture returns 6561, 3000 and 1000 minor units respectively. Apply the amount treatment to the amounts and preserve the surrounding copy. [Four-width computed styles and fixture values](wallet-order-1/observations.jsonl) · [390](wallet-order-1/wallet-390.png) · [1440](wallet-order-1/wallet-1440.png)

## Eligibility and fixture state

On port 5304, all 36 cells completed across the four widths and ordinary, device Reduce, and saved Reduce modes. The paid queued custom boost showed the payment moment. The settled completed package boost showed the completion moment. Each wrote one flag after being brought into view; the flag remained on revisit without the play attribute. The settled in-progress control showed no moment and wrote no flag. The reads recorded order kind, state, settlement and accepted amount where present. This establishes DOM eligibility and once behavior. These runs supply no GPU performance or physical-device evidence. [390](moments-visible/observations.jsonl) · [768, 1024 and 1440](moments-wider/observations.jsonl)

The two seller reads for submission 6008cc5b both returned submitted. The record header said “Awaiting review”, and the Overview said “Your account is in review”. The approved-pending-terms comparison record retained its own state and approved heading. Seller options opened with Enter and closed with focus on the trigger. [Interactions](interactions-journeys/observations.jsonl)

Six new-customer surfaces ran at four widths: Overview, orders, selling, reviews, messages and wallet. A separate held GET on the orders list was observed after the request arrived. Releasing it with 503 showed the error. Keyboard Retry fetched the list and restored the order links. [New customer at 390 and 768](states-initial/observations.jsonl) · [New customer at 1024 and 1440](states-rerun/observations.jsonl) · [Confirmed pending, error and recovery](states-held-confirmed/observations.jsonl)

## Review and conversation journeys

**Customer W1 PASS.** All 24 combinations of two entry paths, four widths and three motion configurations reached the correct customer review. The first failed GET left the compact record heading and exactly one contextual return link visible. The link on direct entry returned to the unfiltered list; the link from the Published filter restored that filter. Enter on Retry recovered the complete record and put focus on its heading on every attempt. Keyboard entry from the filtered list also retained heading focus during the failure. [Interaction observations](interactions-journeys/observations.jsonl) · [Filtered desktop error](interactions-journeys/1024-normal-review-filtered-error.png)

**Customer W3 compatibility PASS.** Customer order messages on fa29eecc and support thread e8c451fd expose “Details”, attachment options and inline image guidance with accepted formats, a 4 MB limit and a privacy reminder. “Details & actions” and the separate “Image limits” disclosure belong to staff. Both opening orders of customer Details and attachment options worked in 108 sequences: pointer and keyboard at four widths and emulated touch at 390, under normal, device Reduce and saved Reduce. All three horizontal hit-test points on Close attachments reached the button in every sequence. Close attachments returned focus to Attach image; the composer accepted and cleared an unsent draft. [Both opening orders](interactions-details-both-orders/observations.jsonl) · [Customer guidance at 390](interactions-journeys/390-normal-order-attachment-customer-composer-touch-guidance.png) · [Support at 768](interactions-journeys/768-normal-support-attachment-customer-composer-pointer-guidance.png)

The seven broader interaction cases completed at all four widths under all three motion settings (84 cases). These included opening the sessions disclosure, native radio-key changes in Preferences, and the keyboard link from Overview to Wallet. The wallet's displayed cash matched its source and held the same coordinates and computed style through sampling. On both eligible moment routes at all four widths, four separate snapshots found the visible header cash chip remained USD 65.61 in the same position and colour. The order reads returned accepted prices of USD 48.00 (payment) and USD 20.00 (completion). The pure-money text sampler on those two sections found the header chip only. [Workspace interactions](interactions-journeys/observations.jsonl) · [Moment money samples](moment-money-1/samples.jsonl)

## Attempts and scope

Initial scripts incorrectly matched the short visible heading as its accessible name, looked for the staff-only Image limits button in customer chat, and selected a hidden ladder rail. Six-second navigation timeouts affected several routes. Failed and interrupted attempts remain in their original directories. The corrected checks use the rendered heading, role-specific help and visible targets. Dedicated fresh route retries and the wider state rerun use longer navigation timeouts. The first error-state snapshots preceded arrival of the order-list request; the separate confirmed run synchronized to the intercepted GET before capturing pending. [First interactions](interactions-initial/observations.jsonl) · [First correction](interactions-corrected/observations.jsonl) · [Initial moments](moments-initial/observations.jsonl) · [Initial routes](pages-initial/observations.jsonl) · [Route retries](route-retry-1/results.jsonl)

No transaction, credential submission, image upload or message send was exercised. These journeys have no human screen-reader, physical-device or natural-trackpad evidence. The eligible moment screenshots and sampled DOM states do not establish GPU frame timing.

## Rendered route inventory

Each of the four widths rendered **162 distinct customer URLs**. All 648 URL/viewport results contained a heading and had zero horizontal document overflow. Records and the section links they exposed were followed in the running interface. In addition to the phone and tablet measurements of the on-hold order, its Overview exceeded 0.01 at 1024 (0.012494) and 1440 (0.011082). Only that order family exceeded 0.01 in the ordinary route sweep.

| Area | Distinct URLs per width |
| --- | ---: |
| Orders, including sections on 15 records | 76 |
| Selling, including the new submission page and seven records | 51 |
| Purchase reviews, including four records | 17 |
| Account, profile, security, sessions, recovery, preferences and wallet | 7 |
| Support inbox and conversations | 7 |
| Favorites, availability alerts, notifications and privacy | 4 |

Use the original sweep for 390, 768 and 1024. Three phone navigation timeouts subsequently rendered with 200 responses, real record headings and zero overflow. The independent desktop run completed all 162 at 1440. The original sequential process reached desktop after finishing the other widths and was stopped to avoid counting redundant observations. [390, 768 and 1024](pages-initial/observations.jsonl) · [Three recovered phone routes](route-retry-1/results.jsonl) · [1440](pages-desktop/observations.jsonl)

**Customer disposition: OBJECT.** W1 and customer-side W3 pass. The open-case order shows a credential-entry action before its case status arrives.
