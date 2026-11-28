# Round 16 frontend verification

## Build 18 baseline

The verified baseline ran locally on the coordinator’s storefront and admin hosts, with the implb.localhost identity. Raw logs and runner sources are in `R16-B/checks/source/` and `R16-B/scripts/`.

- **V1.** The completed extended phone-lock scan on port 5302 exited 1. Five of 267 routes exposed editors at 390 × 844. They were the booster-pay record `5eed1405`, the Payment sections on `3cd72184`, `1b7f17f9` and `60860a64`, and the Agreement section on `e6aeee9b`. Submission `6008cc5b` was awaiting review and had previous offers only. Its disclosures remained readable. See `phone-lock-build18-host5302-attempt2.log`.
- The earlier `phone-lock-build18-extended.txt` failed to connect to 5402. The first 5302 sweep found the pay defect before an expanded chat header intercepted its click on another disclosure. Both attempts are retained. The completed sweep activates each visible native disclosure button once, including buttons that a previously opened disclosure covers. It rescans after each activation. Its field exemptions apply to conversation controls and filters. One discount-request fixture list supplied no detail link.
- **V2 and V3.** At 768, 1024 and 1440 the listing editor showed five filled primary actions. The Request view showed two, or three with Cancel expanded. At 390, three of five alerts split the complete Last sent phrase. Both editing views had zero primary actions on the locked phone view. See `actions-alerts-build18-baseline.log`. The earlier `actions-alerts-build18.log` also counted active section navigation and is retained separately.
- **V4.** The targeted 18 cold loads at 768 produced six scores above 0.01. The highest was 0.0760. Delayed reads changed both the action banner and section content. See `v4-build18.jsonl`.
- **V5.** One of five ordinary customer loads at 390 measured 0.013938. The loading paragraph’s top margin moved the workspace up 16 px when the read completed. Holding that read across two animation frames reproduced the transition. Admin measured zero across its 20 baseline loads. See `v5-build18-cold.log` and `v5-build18-held-read.log`.

## Scope of the admin phone lock

Below 768 px, admin case decisions and replies inside the decision form, refund proposals, booster pay changes and seller offer edits use the admin editor lock. The case history and recorded decision, transfer amounts and statuses, agreed pay and offer terms stay readable. The original controls are available from 768 px when the record and role permit the action.

**Conversation status and assignment stay usable on phones.** This applies to Details & actions in order Messages and on an admin support conversation. The composer stays available. Both controls were visible on both fixture records in the build 18 probe.

## Source verification before build clearance

Focused Vitest runs passed 35 cases for V1, 159 across the V2/V3 files, 20 across the V4 files, and six across the V5 files. These are separate run counts. The three-app typecheck and `contract:check` both exited 0. Source logs are under `R16-B/checks/source/`. The 390, 768, 1024 and 1440 widths refer to emulated browser viewports.

The V4 rendered acceptance matrix covers all six order IDs in the round brief, including Activity, at seven sections, three widths and three loads per cell (378 loads). The V5 matrix covers the customer and admin records at four widths and five loads per cell (40 loads). Both scripts check that authenticated record content actually appeared.

## Private rendered verification

The scratch storefront and admin were built from a local copy and served against fixture 8100 at ports 5411 and 5412. The shared build stayed on 18. `checks/scratch1/` contains their build logs, rendered tests and screenshots.

- **V1** passed the 267-route toggle sweep. The named records and two conversation views also passed all 28 checks across 390, 768, 1024 and 1440. A separate screenshot inspection found the phone case summary’s fallback pointed to a note below it when there was no such note. The revised summary uses the recognized outcome, falls back to the recorded decision note, and omits the line if neither exists. A second scratch admin build on 5414 verified that wording and both working conversation controls. The complete 267-route sweep and 28 named-record interactions also passed on 5414. The original and corrected screenshots are retained.
- **V2 and V3** passed all 12 rendered assertions. At 768, 1024 and 1440 the editor’s single primary was Save account listing and the order’s was Prepare quote, including with Cancel expanded. At 390 both locked views exposed zero primary edit actions. Refresh stayed quiet, and all five alert cards kept the whole timestamp together.
- **V5** measured zero CLS on all 40 ordinary cold loads and eight held-read comparisons. At 390 the workspace stayed at y=81 before and after the customer review response. The fixture’s moderation status was Published. The first scratch check assumed a pending moderation status. Those failed attempts are retained. The corrected check verifies the actual review ID, game, rating and role-specific purchase link.
- **V4** passed on the corrected scratch admin at port 5414. Each of the six orders opened all seven sections. Every section had three cold loads at each of 768, 1024 and 1440. All 378 loads had zero measured CLS and no page errors. Both 189-load batches exited 0. See `checks/scratch2/v4-order-cls.md` and its two raw JSONL files. Scratch1’s first assertion also saw a current tab in the nested Messages navigation. That attempt and the corrected Messages recheck are preserved. The final scratch2 runner verifies the current tab specifically in the Order sections navigation.

## V6 seller Overview

The original 5301 baseline host had stopped accepting connections. A cloned build 18 storefront served on private port 5415. Its server SHA-256 matched the shared build 18 byte for byte, and both used `manifest-c4264b07.js`. Both connection-failure logs are retained separately from the 5415 measurements.

On ordinary 768 × 1024 loads, `6008cc5b` stayed below 0.01 in 15/15 runs and `e6aeee9b` reached 0.017309 in 4/10. Holding only the discount GET reproduced the reviewer’s 110 px shift on both records, at 0.021636 and 0.017309. The response removed the optional price panel’s 86 px placeholder and the following 24 px gap. The independent submission controls now precede the optional panel. The same controls, price data, progress, and retry states remain available. The regression first failed on the old order; all 36 focused workspace and discount tests then passed.

The scratch build passed all 31 ordinary loads, eight held discount reads and eight held disclosure interactions. Build 19 repeated the same 47 checks. All produced zero CLS and zero horizontal overflow. The 25 cold loads at the original 768 × 1024 included 15 for 6008cc5b and ten for e6aeee9b. On the ten extra admin Overview loads at 1024 × 768, 3cd72184 also stayed at zero in scratch and official build 19.

## Performance sampling scope

The prescribed scene measurement targets the desktop goal switch and the desktop rank-stop buttons on the phone configurator. At 390 px those controls are hidden. Playwright waits for its normal action timeouts and the script records attempted interactions even when a click did not land. Build 18 recorded roughly 633 s in this phase on each cold and warm phone sample. The phone configurator’s event-duration metric does not verify a successful rank selection in either build. The budget scripts and sampling command were left intact.
