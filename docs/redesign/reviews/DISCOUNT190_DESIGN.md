# DISCOUNT190 independent design review

Reviewer: `/root/discount190_design`. Date: 24 October 2026. Scope: refreshed discount manager, seller request/review flow, shared price components and their customer integrations. Design source: `docs/discounts/DESIGN_REFRESH_2026-10-24.md`. Preserve current immersive cards, no-From ranges, green/champagne styling and current payment/policy behavior.

## Pre-render source decisions

- The refreshed staff hierarchy, inline seller request form, exact consent, distinct current/pending requests and existing native confirmation pattern follow the new specification.
- Positive savings below 1% display `<1% off`; saved breakdowns display `Discount (<1%)`. A zero saving has no discount treatment.
- Source corrections requested before renders: actual seller percentage instead of configured request percentage; explicit `Change from original` in replacement comparisons; no truthy-zero guard in accepted-price lists; checkout percentage adjacent to agreed total.
- Source inspection is not a rendered PASS.

## Round 1 — FAIL, three responsive findings

Evidence: server-generated current implementation screenshots in `.cache/discount190/renders2/`. Inspected list at 1440/820/320; everything editor at 1440/820/320; held review at 1440/820; replacement review at 1440/320; ordinary review at 390; queue at 1440/320; embedded rows at 320; empty at 390; list failure and preview failure at 320; no-effect preview at 1440.

The 1440 manager is clear; the 320 list and 390 ordinary review retain usable hierarchy, readable amounts and separate approval actions. Error/empty/no-effect states are visible and actionable. These observations do not resolve the findings below or approve the customer surfaces.

| Finding | Severity | Reproduction and impact | Required outcome |
|---|---|---|---|
| D190R1-01 | Medium | `admin-replacement-1440.png`, payout row: final crypto digits wrap onto another line in Current and If approved. The same occurs in `admin-held-820.png`. Exact financial figures become harder to compare and can be misread. | Keep each exact numeric crypto amount unbroken. Give the replacement table sufficient room by omitting its redundant delta column or moving its preview aside below. Verify 1440/820/320, with no clipping or page overflow. |
| D190R1-02 | Medium | `admin-list-820.png`, `admin-everything-820.png`, `admin-held-820.png`: the 238px sidebar leaves roughly 532px content, but tables retain desktop columns until viewport 720. Labels split inside words; the Active pill splits; Open is clipped in the list. | Switch table presentation based on usable content width, or use an appropriate tablet breakpoint. At 820, names, amounts, statuses and named actions must remain legible and available. |
| D190R1-03 | Medium | `admin-requests-320.png`: the auto-width buyer-price grid track compresses the neighboring requested/seller fields. Requested splits inside the word; the seller transition breaks into three lines. | Give buyer and seller amount transitions full-width narrow rows; keep requested percentage/deadline as compact fields. Preserve whole amounts and coherent label/value association without overflow. |

All findings were sent directly to the implementing agent and root. Their resolution is recorded below.

## Round 2 — staff fixes verified; overall review still open

Evidence: `.cache/discount190/renders4/`, including `admin-list-820`, `admin-replacement-1440`, `admin-held-820`, `admin-requests-320`, `admin-replacement-text200-820`, `admin-everything-820`, `admin-editor-390`, `admin-record-320` and `admin-review-1440`.

- **D190R1-01 resolved:** exact payout numbers stay on one line. Removing the redundant delta from the replacement table creates room for Original agreement / Current / If approved. Ordinary review still shows its meaningful delta without splitting amounts.
- **D190R1-02 resolved:** tablet list and review use labeled rows at the actual constrained workspace width; Open remains visible, status fits and ordinary labels do not split inside words. Editor preview rows also fit at 820.
- **D190R1-03 resolved:** narrow seller queue dedicates full-width rows to buyer and seller transitions, with requested percentage and deadline above. Whole amounts and Review are visible at 320.
- The 820px replacement screenshot at 200% text retains exact amounts, full consent and the decision actions. The staff schedule's quiet 30-day recommendation is visible in the expanded 390px editor and does not become a restriction.
- No further actionable visual issue was found in these staff captures.

The source-specific browser log `front4-browser.log` reports 42 of 44 cases passed, with a 390px seller 200%-text overflow and a reduced-motion assertion still pending refinement. The reduced-motion criterion is actual motion: no hover scaling/translation or animated layout, unchanged artwork bounds and no card transition. A retained short image-opacity reveal is acceptable; an unused transform-transition duration alone is not an observed motion failure. Retain the original failed assertion honestly.

Customer artwork, ranges, accepted prices and seller states were not yet present in the supplied `renders4` directory at this review checkpoint. They were supplied subsequently and reviewed below; passing browser assertions alone do not replace visual review.

## Round 3 — customer renders, changes required

Additional evidence: `.cache/discount190/renders4/customer-*.png`, copied from the server's customer fixture capture directory after the staff review. Inspected immersive package/account/shop cards at 1440/820 and representative 320/390; package detail at 390; account detail at 390; agreement/checkout at 1440/320; accepted order list at 320; tiny savings at 390; manual shop quantity at 320; quote at 320; coupon outcomes at 390; seller form, live+pending, expired and rejected at 390; seller held, reserved-removal, preview-error and closed at 320.

The package/shop price ranges clearly associate each endpoint with its own original price and percentage. The tiny saving correctly shows `<1% off`. Checkout keeps its closed policy disclosure and saved original/current/percentage; accepted order list retains those same figures. Seller current/pending sections, hold explanation, exact approval consent, review expiry, retry and reserved-removal wording are clear. The fixture's repeated headings and combined example outcomes are not production UI findings.

| Finding | Severity | Reproduction and impact | Required outcome |
|---|---|---|---|
| D190R3-01 | High | `customer-immersive-cards-1440/820/320.png`: both account cards show commission context but no price, original or badge. Source inspection identifies the new shared price's outer `span` matching the older `.account-total > span { display: none; }` label-hiding selector. | Hide only the intended Total price label, keeping the shared price visible. Recheck actual account cards and their visible amounts/badges at all four widths. |
| D190R3-02 | Medium | `customer-immersive-cards-1440.png` and `customer-immersive-shop-1440.png`: neighboring cards overlap instead of leaving their grid gutter. At 820 the second card reaches the viewport edge and the gutter collapses to roughly 4px. Source hypothesis: 400px minimum height and square ratio force width beyond the grid track in the fixture's 72rem rail. | Verify against the actual game-shell context. Every card must stay within its grid track with the intended gutter and no hit-target overlap. If the issue is missing fixture context, correct that and show faithful evidence; do not relabel an unverified hypothesis a production defect. |
| D190R3-03 | Medium | `customer-agreement-320.png`, Review payment first line: currency `USD` separates from `75.00`, unlike the correctly grouped total. Workspace typography overrides direct `dd` text wrapping. | Wrap each formatted amount in an unbroken money span while allowing the label and separate old/new/badge groups to reflow. Recheck checkout at 320 and enlarged seller summaries for overflow. |

Findings were sent to the agents owning the affected files. The 390px seller enlarged-text overflow remains an explicitly failed focused check awaiting a fix and rendered evidence; reduced-motion behavior refinement also remains pending.

## Round 4 — prior findings closed; one fallback collision remains

Evidence: `.cache/discount190/renders5/` plus the server's `front5-browser.log` (26 selected cases passed). Inspected customer immersive cards at 1440/820/320; shop at 1440/390; checkout at 320; accepted list at 320; tiny savings at 390; live-plus-pending seller at 390; and the seller form at 390 with 200% text. Inspected actual game-shell shop at 820/1440, boost at 820/1440, accounts at 820/1440, news at 820, and the successful fallback/enlarged-text capture named `game-shell-failure-zoom.png` (the filename is historical, not a failed case).

- **D190R3-01 resolved:** both real-art and missing-art account cards visibly show USD 189.00, struck USD 210.00 and 10% off. The intended label alone is hidden.
- **D190R3-02 resolved:** the corrected cards stay within their tracks and retain clear gaps at desktop/tablet/narrow widths, including the real game-page rail. No card hit-target overlap is visible in these captures.
- **D190R3-03 resolved:** checkout's USD 75.00 and other line amounts remain intact at 320. Separate label/old/current/badge groups reflow coherently.
- The 390px seller form at 200% text preserves full exact figures, consent and both actions without clipping. The large fixture heading wraps; its typography is not production UI. Tiny positive savings and accepted-order saved figures remain clear.
- The final focused server log reports passing actual reduced-motion behavior, enlarged seller text, card bounds, saved totals and existing game-shell keyboard/fallback checks. Earlier staff captures and their closed findings remain bound because the affected staff presentation did not change.

| Finding | Severity | Reproduction and impact | Required outcome |
|---|---|---|---|
| D190R4-01 | Medium | `game-shell-accounts-820.png`, second card: `No account screenshot` overlaps `Mobile Legends`. Correct track containment gives the long title another line, lifting the copy into the fallback label's fixed position. The earlier `.cache/immersive188/browser2/` account-820 capture had no label collision, although its cards were overwide. | Keep fallback text in reserved layout space or otherwise separated from card copy. Preserve the corrected track width. Recheck ordinary and discounted missing-art accounts at 820, narrow widths and enlarged text, with no hidden amount or overlap. |

No further issue was found in the other inspected final captures. The fallback collision was sent to root and the implementation agent. Representative WebKit evidence was also requested to close the specification's cross-engine proof; this is a small focused smoke, not a full gate.

## Round 5 — fallback collision closed; enlarged-price clipping found

Evidence: `.cache/discount190/renders6/customer-immersive-cards-820.png`, `customer-immersive-cards-320.png` and `customer-account-fallback-text200-390.png`. The source-specific server run reports four selected Chromium cases passed. The six requested WebKit cases could not launch because the host lacks browser libraries; the original launch failures remain evidence, and a browser-container rerun is pending.

**D190R4-01 resolved:** missing-art account media now occupies its own layout space; the game name and long title begin after it. Normal 820/320 views and the enlarged-text view show clear separation, while loaded artwork retains the immersive treatment. Allowing the fallback card's natural height to grow is the intended design.

The enlarged-text screenshot also exposes a separate actual failure despite the prior bounds checks passing:

| Finding | Severity | Reproduction and impact | Required outcome |
|---|---|---|---|
| D190R5-01 | Medium | `customer-account-fallback-text200-390.png`: the current USD 189.00 extends past the card's right edge and the final digits are clipped. Rank, Heroes and Skins split inside their short labels because the fact grid leaves too little label width. | At enlarged text, allow the currency and numeric token to move to separate lines when needed, keeping the complete numeric amount intact. Let facts stack label above value when they cannot fit beside one another. Preserve effective text enlargement; do not shrink the text to defeat zoom. Verify actual text bounds and visible complete digits for ordinary and discounted missing-art cards, not only document overflow. |

Root and this reviewer independently observed the clipping. The finding was sent directly to the frontend agent. Final review also awaits the separate admin below-cost preview correction, which must show `Price review required` instead of presenting an unchargeable Customer price.

## Round 6 — enlarged prices and below-cost preview verified

Evidence: `.cache/discount190/ui8/fixture-cache/discounts/customer-account-fallback-text200-390.png` and `root-cache/discounts/admin-below-floor-820.png`. The implementation team reports 9 of 10 targeted Chromium/WebKit cases passed; the remaining failure is the WebKit 820px private account-preview card's intrinsic height, with a narrow natural-height correction and fresh evidence pending. These reports do not override actual rendered inspection.

- **D190R5-01 resolved:** the enlarged current price wraps USD and 189.00 onto separate lines with the full numeric token visible. Struck USD 210.00 and the badge remain clear. Rank, Region, Heroes and Skins are whole; label/value reflow remains readable. The specification now explicitly allows this currency/number wrap when keeping the entire pair together would clip it, while preserving numeric integrity and text enlargement.
- **Below-cost admin preview verified:** Customer price says `Price review required`, with `Limited by purchase cost` under Result. The original USD 5.25 is retained only under Regular price. The page no longer presents an unchargeable amount as the customer's payable price. The warning state fits the constrained 820px staff workspace.
- The earlier six representative WebKit cases passed through the official browser container after the host-library launch failure. The latest changed surfaces also require their final source-specific WebKit result; the frozen earlier run is retained without claiming it covers subsequent source changes.

No new visual finding arose from these two captures. Final review awaits the private preview's corrected 820px capture and the focused current-source result.

## Round 7 — final scoped PASS

Final evidence: `.cache/discount190/ui9/`. Independently inspected both `results/immersive-cards-accounts-f-f7cef-nd-aligned-game-rail-at-820-{chromium,webkit}/accounts-820.png`, plus the final `fixture-cache/discounts/customer-account-fallback-text200-390.png` and `root-cache/discounts/admin-below-floor-820.png`.

The private account preview now has enough natural height for its additional copy. Both engines show the full artwork, intact amounts, preview label and contained card content at 820. The missing-art label remains separate. The repeated enlarged discounted card shows complete USD / 189.00 tokens, whole facts, struck original and actual badge. The repeated staff warning remains clear and does not claim an unchargeable customer price.

The reviewed `ui9/browser.log` records **14 of 14 focused Chromium/WebKit cases passed**, covering actual account cards at 320/390/820/1440, ordinary enlarged fallback, current immersive discounted cards and the below-cost preview. The implementation agent reports all 938 source hashes match the frozen local frontend; root owns that source-binding receipt and the subsequent normal focused hook. The earlier staff/customer review evidence remains bound for unchanged surfaces. Prior host launch, harness/assertion and actual UI failures remain preserved in the earlier evidence directories.

**Final verdict: PASS for the refreshed discount presentation and affected shared price/card behavior.** All eight recorded visual findings (D190R1-01/02/03, D190R3-01/02/03, D190R4-01 and D190R5-01) are resolved. No actionable issue remains in the reviewed scope. This is independent visual approval of the supplied implementation, supported by the focused server browser receipts.

## Focus-restoration bridge after the normal hook

The normal hook exposed an upload-removal focus race outside the discount visuals. Reviewed `frontend/app/media/attachment.tsx`: only the restoration effect's timing changes from `useEffect` to `useLayoutEffect`, so the current commit settles its focus request before a subsequent action can replace that request. Its existing busy check, body/component/Safari-ancestor eligibility guards, no-steal behavior for another field and chooser/status/upload targets remain unchanged. There is no markup, CSS, discount-source or intended tab-order change.

Reviewed the retained original removal test and the added deterministic early-removal regression in `intake-image.test.tsx`. The final server receipt `.cache/discount190/intake-focus-final2/state.json` reports unchanged source and passed format/types/lint/components; `components.log` records eight affected cases passed across two files. Earlier hook failure and test-only lint-warning evidence remain retained.

**Prior design PASS retained.** The correction restores the already intended focus destination and does not change the reviewed presentation. No new rendered round is needed for this timing-only interaction correction; this review does not claim a new real-browser run of it. No local tests were run by this reviewer.

## Evidence limits

Round 2 server qualification reportedly found updating-preview contrast, table overflow and an outdated package assertion; their source fixes and later screenshots must be bound to the new evidence. This designer did not run those tests or reinterpret their failed attempts as passes.

Current customer, seller and staff captures have now been supplied and inspected as recorded above. This reviewer did not execute the server tests and distinguishes their receipts from independent visual inspection. No live transaction, publication, message or customer-data action was used. No local automated tests were run.

The PASS is a design-review verdict, not a product release or deployment verdict. It does not claim a full-site audit, physical-device or assistive-technology session, backend qualification, live mutation test or activation approval. Normal release requirements remain with root.
