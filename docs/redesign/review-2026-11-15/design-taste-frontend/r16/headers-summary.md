# Build 19 review headers and seller records

Chromium 153.0.8010.12, headless with GPU disabled, on `taste.localhost`. The owner used port 5302 and Maya used 5301. Both signed in fresh. The 390 × 844 profile used touch and DPR 2. The other profiles were 768 × 1024, 1024 × 768 and 1440 × 900, with DPR 2 at 1440. The device preference was reduced at 390 and the application preference was reduced at 768. Both rendered `html[data-motion=reduce]`. No canvas appeared.

## V5 header states

On both review lists, Enter on the record link focused “Review 730280b5” at all four widths. Holding the record GET exposed the loading header. The h1 stayed at the same vertical position when the real read completed for each role and width. The “Loading review…” text gave way to the published rating and reference, the quiet Refresh action and the section navigation. The loaded header showed one way back. The Accepted policy tab worked by keyboard.

The browser supplied a controlled 503 on the first fixture read. Enter on Try again loaded the actual record in all eight cases. After the retry control disappeared, the next Tab reached the customer back link or the admin Refresh. Ordinary cold-load CLS evidence is collected separately.

**P3 regression in S4.** On the admin record’s error screen at all four widths, the breadcrumb and an inline link both lead back to the reviews list. On a phone they appear as “← Reviews” and “Back to review list”. Both have the destination `/admin/reviews`. Keep the inline error-state back link on the customer page. The existing admin breadcrumb provides the admin return path. [Phone](headers-attempt3/owner-390-error.png) · [Desktop](headers-attempt3/owner-1440-error.png) · [Verified destinations](headers-spot.json)

## V6 seller Overview

Both Maya seller records rendered the record name, current status, step track, next-step text and “Before commercial acceptance” at 390, 768 and 1024. Enter opened and closed Submission options. Keyboard navigation to Sale agreement and back to Overview worked in all six cases. Page overflow was zero. The USD 65.61 wallet balance retained its displayed value, geometry and champagne text colour in samples 350 ms apart. On the normal-motion desktop profile the header edge changes border colour with scroll. The amount itself had zero animations. [Seller record at 768](headers-attempt3/6008cc5b-768-acceptance.png) · [Wallet observation](headers-spot.json)

The fixture’s two responses disagree on record `6008cc5b`. The submission response says `submitted`. The selling-progress field contains `Global`, which is outside the submission workflow. The header renders “Awaiting review” and the progress card falls through to the approved wording. This discrepancy is documented separately from the V6 layout checks. [Two captured state fields](headers-seller-response-states.json)

The first attempt stopped at the Chromium sandbox launch restriction. Attempt 2 collected the Maya phone review states, then selected the account navigation’s Overview link instead of the record’s identically named link. Attempt 3 scoped the selector to the record’s navigation and completed all cells. [Launch log](headers-attempt1.log) · [Selector log](headers-attempt2.log) · [Complete raw observations](headers-attempt3/observations.jsonl)
