# Design Taste review of build 19

23 November 2026, round 16. The build 18 phone-editor objection T1 is closed. Two P3 visual findings remain. The admin review error screen offers the same way back twice, and standalone amounts in the booster-pay and refund summaries use body text colour.

| Item | Verdict | Rendered result |
| --- | --- | --- |
| V1 · Admin phone editors | **PASS** | At 390 px, the three order Payment sections, booster pay record and both submission agreements retained their read-only information after expansion. There were zero visible editable fields or decision submissions. Conversation status and assignment remained available. |
| V2 · Primary actions | **PASS** | At 768, 1024 and 1440 px, “Prepare quote” was the only primary in Request & decisions and “Save account listing” was the only primary in the listing editor. Both views hid edit actions at 390 px. |
| V3 · Alerts | **PASS** | At 390 px the full “Last sent” phrase and date moved together to the next line on all three named cards. Both unnamed cards fit the whole phrase after the reference. |
| V4 · Order sections | **PASS** | Maximum CLS was **0** across all **385** cold loads. All six orders opened each of their seven sections at 768, 1024 and 1440 px. This includes ten Overview loads for `3cd72184` at 1024 px. |
| V5 · Review records | **FAIL · P3** | The CLS fix passes, with a maximum of **0** across all **40** cold loads. Both roles recovered from a failed read by keyboard. The admin error header regresses the previously accepted S4 requirement for one way back. |
| V6 · Seller Overview | **PASS** | Maximum CLS was **0** across 15 loads of `6008cc5b` and ten of `e6aeee9b` at 768 px, plus four loads at the adjacent review widths. Both acceptance panels opened by keyboard. |

## Phone editing and primary actions

The broader sweep covered 24 fixture orders × seven sections × four widths, or **672 rendered section visits**. It opened 147 disclosures at 390 px and 166 at each wider viewport. All 144 phone sections outside conversations had zero visible fields or marked edit actions after expansion. None of the 672 visits overflowed horizontally. As a breakpoint check, I opened the refund editor on each of the three orders at 768 px and resized the same document. Its amount field disappeared at 767 px and returned at 768 px each time. [All order sections](r16/v1-all-orders-1/records.jsonl) · [Sweep completion](r16/v1-all-orders-1/runtime.json) · [Live breakpoint checks](r16/refund-breakpoint.json)

On Payment & cases, opening the case and refund disclosures on `1b7f17f9`, `60860a64` and `3cd72184` exposed the recorded case state, refund status and amount. At 390 px the decision and refund fields stayed hidden. The booster record `5eed1405` showed USD 24.00 agreed pay. Each seller agreement showed “No current offer” and kept its previous offers readable. At 768 px and wider, the case fields, refund amount, pay editor and eligible seller-offer editor returned. Submission `6008cc5b` was awaiting review and remained history-only. [Target records and expansion states](r16/v1-targeted-1/records.jsonl)

The case decision on `60860a64` was available on desktop. The other two records showed the decision fields with the existing stale-record guard because the fixture's case list and detail versions differed. At 390 px the guard was distinct from the phone layout, which hid the forms entirely. Order messages and the support conversation kept their status and assignment controls. The implementer's extended phone checker also supplies the requested comparison, failing five of 267 routes on build 18 and passing all 267 on build 19. [Keyboard checks](r16/v1-focus-1/checks.jsonl) · [Build 18 checker](../implementation/R16-B/checks/source/phone-lock-build18-host5302-attempt2.log) · [Build 19 checker](../implementation/R16-B/checks/build19/phone-lock.log)

On the listing editor, typing an unsaved title enabled Save. Tab reached it with a visible jade outline and all seven Remove actions stayed secondary. On the order, Enter on “Prepare quote” opened Quote & agreement. Reject first required an explanation. With one present, the confirmation focused its heading, Tab reached “Keep reviewing”, and Escape returned focus to Reject. The same hierarchy and keyboard behaviour held with the device and application reduced-motion settings tested separately. [Primary and keyboard observations](r16/actions-03/samples.jsonl) · [Unsaved listing draft](r16/actions-draft-01/samples.jsonl) · [Reject confirmation](r16/actions-03/reject-dialog-1440.png)

On the alerts cards, the reference and separator ended the preceding line wherever the date moved. Text-range rectangles and five per-card screenshots confirmed the label and timestamp stayed together. [All five captures](r16/actions-03/) · [Measured phrase positions](r16/actions-03/samples.jsonl)

## Cold loads and record states

The CLS runner used a fresh browser context for each page load, with authentication copied from a fresh fixture sign-in. It registered the layout-shift observer before navigation, checked the settled record and active section, and included a further 1.5 seconds after fonts were ready. It used the largest CLS session window and excluded entries following recent input. Every expected route, viewport and repetition has a raw observation. There was zero horizontal overflow across these 454 cold loads. [Per-record and per-section table with raw samples](r16/cold-loads.md) · [Runner](measurements/r16-cls.mjs)

On review `730280b5`, delaying the local record read kept the h1 at the same y-coordinate through the pending and loaded states for both roles at all four widths. Enter from each review list focused the record h1. The quiet Refresh action and one back link appeared on the loaded record. A browser-controlled 503 followed by a successful fixture response exercised retry separately from the ordinary cold loads. Keyboard retry recovered in all eight role/width cases. [State observations](r16/headers-attempt3/observations.jsonl)

On both Maya seller records, the record title, status, next step and “Before commercial acceptance” panel rendered at 390, 768 and 1024 px. Enter toggled Submission options. Sale agreement and the return to Overview worked by keyboard. The phone screenshot of `6008cc5b` shows “Awaiting review” and an approved-review next step. The submission fixture returned `submitted` while its selling-progress fixture returned `Global` as the submission state. The contradictory fixture inputs are recorded separately from the layout verdict. [Seller screenshots and observations](r16/headers-summary.md) · [Two response fields](r16/headers-seller-response-states.json)

## Open findings

**P3 · Duplicate return link on the admin review error screen.** Open `/admin/reviews/730280b5-4e7a-4000-8000-000000000001` and let the review GET fail. At all four widths, the admin breadcrumb appears above the error while the content provides “Back to review list” beside Try again. Both links resolve to `/admin/reviews` on a direct visit. Keep the existing admin breadcrumb and the customer page's inline error link. This retains the usable return path for each role and restores S4. [390 px](r16/headers-attempt3/owner-390-error.png) · [1440 px](r16/headers-attempt3/owner-1440-error.png) · [Link destinations](r16/headers-spot.json)

**P3 · Standalone money uses body text styling.** On `/admin/finance/booster-earnings/5eed1405-0f9b-4242-8f6f-3b93e26d34a3`, “Agreed pay” renders USD 24.00 as `#EEF3EC`, with normal numeral styling, at all four widths. At 390 px the 12.00 USD and 8.00 USD amounts in the two refund headings also use body white. Apply the existing money treatment to the amounts, keeping their surrounding labels in body text. Sixteen sampled frames retained the same text and bounds, including when refund terms opened. Build 18 screenshots already show the white pay and refund amounts. [Pay fact](r16/v1-money-1/390-normal-pay-facts.png) · [Refund heading](r16/v1-money-1/390-normal-60860a64-refund.png) · [Colour and frame samples](r16/v1-money-1/observations.jsonl) · [Build 18 pay](r15/setfinalpay-390.png) · [Build 18 refund](r15/refund-1b7f17f9-payment-390.png)

The customer wallet chip stayed champagne and retained its position. The four displayed seller credits also matched the local fixture amounts and stayed stationary in six successive samples at each width. [Wallet measurements](r16/headers-spot.json) · [Seller credits](r16/actions-money-02.jsonl)

## Review conditions and retained attempts

The coordinator verified build 19 at 19:23 Tehran. This review used fresh Maya and owner sessions on `taste.localhost:5301` and `taste.localhost:5302`. The served storefront and admin manifests were `a791e17c` and `d276378e`. Chromium 153.0.8010.12 ran headless at 1440 × 900 (DPR 2), 1024 × 768, 768 × 1024 and 390 × 844 (touch emulation, DPR 2). The observations cover these 2D records. Device and application motion reduction each produced `data-motion="reduce"`. Physical devices, assistive technology and live 3D frame timing were outside this run. [Round brief](../implementation/round-brief-16.md) · [Browser evidence](r16/v1-targeted-1/runtime.json)

Two first CLS launches ended before Chrome opened a page. The scoped local retry produced the samples in the table. The first action and header runs hit the same browser launch restriction. A subsequent action check expected the desktop editor at 390 px, a seller navigation selector initially matched the account's Overview link, and a credit check initially expected three of the four displayed fixture credits. The corrected checks use the read-only phone state, record-scoped tabs and all four credits. Earlier attempts remain available. [CLS launch logs](r16/V4-1024.log) · [Phone CLS launch](r16/V5-390.log) · [Action launch](r16/actions-01.log) · [Phone selector](r16/actions-02.log) · [Header launch](r16/headers-attempt1.log) · [Overview selector](r16/headers-attempt2.log) · [Credit count](r16/actions-money-01.log)

## Verdict

The phone-editor blocker is closed. The admin error-state navigation regression and existing money colour inconsistency are nonblocking P3 findings.

**AGREE**
