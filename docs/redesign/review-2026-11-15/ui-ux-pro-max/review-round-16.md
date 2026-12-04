# UI UX Pro Max · Round 16 · Build 19

23 November 2026, Tehran. This independent review used the local build the coordinator verified at 19:23. The storefront manifest was `a791e17c` and the admin manifest was `d276378e`. Measurements used fresh Maya and owner sessions on `uxpro.localhost`, with Playwright Chromium 153.0.8010.12. [Review brief](../implementation/round-brief-16.md) · [Check matrix](review-round-16/check-matrix.md)

## V1 · Expanded admin editors · PASS

The 390 px sweep passed **267 routes** with disclosures opened. The same extended check found five affected routes on build 18. A separate sweep covered 24 orders × seven sections × four widths. Among 311 expanded and initial phone states, it found zero visible edit-entry buttons and zero editable record fields outside conversations. No order section overflowed horizontally. [Build-19 phone scan](review-round-16/v1/phone-lock-attempt2.log) · [Build-18 negative control](../implementation/R16-B/checks/source/phone-lock-build18-host5302-attempt2.log) · [Order section sweep](review-round-16/v1/sweep-1/observations.jsonl) · [Messages keyboard recheck](review-round-16/v1/messages-2/observations.jsonl)

At 390 px the payment sections showed case state and refunds, the booster record showed agreed pay, and the submissions showed offer state. The two pending refunds were USD 48.00 and USD 8.00. Order `3cd72184` showed no pending proposal and an empty refund history. Both seller records showed no current offer. The booster’s USD 24.00 matched its accepted agreement’s 2400 minor units. Its text and rectangle remained stable at 390, 768 and 1440. [Expanded phone and desktop records](review-round-16/v1/targets-1/observations.jsonl) · [Refund history](review-round-16/v1/targets-1/refund-06-390.png) · [Booster pay comparison](review-round-16/v23/nav-pay1/observations.json)

At 768, 1024 and 1440, the eligible case reply, refund, pay and seller-offer editors exposed their controls. Two case editors were disabled by the existing version check because their fixtures returned detail version 1 and list version 3. The third case permitted editing. The named fixture cases supplied no displayable previous decision, so the populated last-decision line remains unverified. At 390, the status and assignment selectors worked in both an order conversation and a support conversation, and local changes enabled their Save buttons. [Case versions and outcomes](review-round-16/v1/case-values.log) · [Phone support capture](review-round-16/v1/targets-1/support-390.png)

## V2 · Primary actions · PASS

At 768, 1024 and 1440 px, **Save account listing** was the editor’s only filled primary action. It became enabled after an unsaved change. **Prepare quote** was the request view’s only filled primary, including with Cancel expanded. Enter took the user to Quote & agreement. The secondary Continue link opened Listing media. At 390 px, both records showed their read-only state and zero primary editing actions. [Actions, counts and destinations](review-round-16/v23/results.md)

An empty rejection explanation focused the field. With an explanation, Enter opened the confirmation and focused its title. Tab reached Keep reviewing, and Escape returned focus to Reject request. This preserves the destructive-action safeguard on the edited view. [Settled focus observations](review-round-16/v23/keyboard1/results.json) · [Rendered confirmation](review-round-16/v23/keyboard1/dialog-settled.png)

## V3 · Alerts at 390 px · PASS

All five dated alert cards kept “Last sent” and the entire timestamp on the same line. Three had a customer name, two had only a reference. On a long named row, the complete phrase moved below the reference and separator. On a shorter unnamed row it remained beside them. Each card had zero horizontal overflow. [Text-range rectangles](review-round-16/v23/attempt2/alert-lines.json) · [Named card](review-round-16/v23/attempt2/alert-card-0.png) · [Unnamed card](review-round-16/v23/attempt2/alert-card-3.png)

## V4 · Admin order sections · PASS

**Worst observed CLS was 0 across 385 cold loads.** Each of the six named orders exposed seven sections. All 126 order–section–width combinations displayed the correct record and selected section at 768, 1024 and 1440. Each cell had three fresh contexts, except `3cd72184…?section=overview` at 1024, which had ten. No page errors or eligible layout-shift entries appeared during the observations. [Per-cell summary](review-round-16/v4/attempt-2-summary.json) · [All 385 loads](review-round-16/v4/attempt-2.jsonl)

## V5 · Customer and admin review records · PASS

**Worst observed CLS was 0 across 50 cold loads.** Each role had five loads at each standard width, plus five at 390 px without mobile emulation to reproduce the original failure conditions. A separate 390 px test held the record read to inspect its pending header, returned a local 503, then recovered by pressing Enter on Try again. Both roles had a way back during the error and a quiet Refresh review action on recovery. Each heading returned to its original pending position. [Cold-load results](review-round-16/v56/verified-summary.json) · [Pending, error and recovery](review-round-16/v56/states1/)

## V6 · Seller submission Overview · PASS

**Worst observed CLS was 0** on all 15 cold loads of Maya’s `6008cc5b…0002` record and all ten loads of `e6aeee9b…0004` at 768 × 1024. “Before commercial acceptance” rendered on every load. Both records also measured 0 at 390 and 1024 px and had no horizontal overflow. At all three widths, Enter opened Submission options, Tab reached Withdraw account submission, and Space closed the disclosure. The wallet’s USD 65.61 matched the fixture balance and kept its position and colour across these interactions. [Per-record results](review-round-16/v56/verified-summary.json) · [Panel captures](review-round-16/v56/cold-attempt2/) · [Keyboard and wallet observations](review-round-16/v56/interaction1/checks.jsonl)

The `6008cc5b` fixture returned `submitted` on its submission read and `Global` in the progress read’s state field. That record displayed both “Awaiting review” and approved progress copy. V6 verifies its layout and interaction. The fixture limits conclusions about the corresponding live order state. [Response comparison](review-round-16/v56/interaction1/checks.jsonl)

## P3 · Expanded conversation controls cover attachment help

On `/admin/orders/fa29eecc-0de7-4000-8000-000000000011?section=messages`, open Messages & proof, expand **Details & actions**, then open **Attach image**. At 390 × 844, the triage panel covered the entire **Image limits** disclosure. All 65 sampled points hit the overlying panel. Scrolling moved both panels together. Closing Details & actions exposed all 65 points, and a touch opened Image limits. At 1024 × 768 the centre was covered, but a mouse click in the exposed left portion opened the disclosure. The keyboard could operate it at both widths. This explains the retained pointer timeouts on the Messages sweep. The build-18 checker had already observed the same interception. [Geometry and touch results](review-round-16/v1/pointer-geometry.log) · [390 px overlap](review-round-16/v1/pointer-geometry/390-both-open.png) · [1024 px overlap](review-round-16/v1/pointer-geometry/1024-both-open.png) · [Build-18 observation](../implementation/R16-B-notes.md)

This is a nonblocking usability finding. A phone user can reach the help by closing the triage panel, and status, assignment and the phone finance lock work. Closing the triage disclosure automatically when attachment options open would keep the help control visible.

## Method and limits

The four viewports were 390 × 844 with phone emulation, 768 × 1024, 1024 × 768, and 1440 × 900 at DPR 2. The 2D captures are Static tier (headless). The device and Playora reduced-motion settings each produced `data-motion="reduce"` and zero running animations or canvases on the sampled admin, review and seller surfaces. Six WCAG-tagged axe scans found zero automated violations on the listing, request and alerts pages at 390 and 1440. Physical-device, assistive-technology and GPU timing evidence are outside this round. [Admin checks](review-round-16/v23/results.md) · [Record and preference checks](review-round-16/v56/states1/rows.jsonl)

Initial sandboxed Chromium launches stopped before measurements. Their logs are preserved separately from completed runs. The fixture automatically issued video-preview requests and conversation open/read acknowledgements when the relevant pages loaded. No reviewer submitted a decision, refund, pay change, seller offer or listing edit. [Launch and request records](review-round-16/v23/results.md) · [Order sampler launch log](review-round-16/v4/attempt-1.log)

## Verdict

V1–V6 pass on build 19. The attachment-help overlap remains open at P3. **AGREE**
