# Design Taste · round 19 · build 22

**OBJECT on Y6 (P3).** Eight of the nine round-18 findings pass on build 22, including Y1: the purchase total no longer moves. On two admin order Work sections, though, "Open the shared chat" is still a second jade fill beside the view's main action. One new P3 (F2): a line-start "·" in an admin refund heading at 390.

**Updated 23:10 after the cancelled GPU window:** the motion pass on 5304, the booster sweeps and the admin 1440 sweep have now run on the same build 22 (unchanged since 21:14). They found nothing new.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost` with fixtures 8100 and 8101 all answered 200 at 21:15 Tehran time. The served manifests match the brief:
  - storefront and moments `manifest-e4dd8120` / `root-DdaTfjsi`;
  - admin `manifest-38b1cd6f` / `root-C8M28u3l`;
  - booster `manifest-8701ac0f` / `root-pPNf1ku7`.
- **Sessions:** fresh sign-ins as Maya, owner, administrator and Kairo.
- **Browser:** headless Chromium 153 with `--disable-gpu`, using the same viewports as round 18.
- **Fixture safety:** the Y3–Y9 checks aborted every non-GET request except the shop quote read.
- **Evidence:** drivers are `measurements/r19-*.mjs`; outputs are in `r19/`.

## Part 1 · Y1–Y9

| Item | Verdict | Build-22 observation |
| --- | --- | --- |
| Y1 · Purchase total placed once | **PASS** | I used my round-18 sampler, armed before the click. It covered the package, custom-boost, account and shop reviews at 390/768/1024/1440, in normal motion, device-reduced and in-app reduce. That made **132 opens**: 5 per cell at 768 and 2 per cell elsewhere. Every visible figure kept identical coordinates in all 34+ frames, the dialog's top never changed, and no figure ran an animation. Round 18 showed 39.8–46.3 px at 768. Focus moved into the dialog, consent stayed unticked, and Escape returned focus to the opener. [Traces](r19/y1-flows-768-r1/samples.jsonl) · `measurements/r19-y1-summary.py` |
| Y2 · Supplier settings cold-load CLS | **PASS** | Owner and administrator, 5 cold loads each at 768, 1024, 1440, 390 and 767: **0.0000 on all 50**. Owner desktop controls are intact (Pause new live purchases, Import private catalog). [y2.json](r19/y2.json) |
| Y3 · Shop review focus return | **PASS** | Quantity 1.5, pointer and keyboard opening, Escape and Close, four widths: **16 of 16** returned to "Review order". [yfix.jsonl](r19/yfix.jsonl) |
| Y4 · Customer list keyboard retry | **PASS** | On orders, support and wallet at 390 and 1440, the read returned 503 twice. Focus was on "Try again" after the repeated failure. After the successful retry, focus was visible (`:focus-visible`) on the first restored row or the balance card, never on `<body>`. |
| Y5 · Line-start "·" on the listed routes | **PASS** | 13 routes at 390 had no line-start "·": the listed ones, plus three earnings records from each app. (The new case F2 is on a route outside this list.) |
| Y6 · One jade primary | **FAIL (P3)** | See F1. Everything else passes: the article editor (1 jade; "Remove block" is danger-secondary), supplier library, both privacy lists, payment policy, availability alerts and the review record each have at most one jade. The Reject confirm works by keyboard: "Reject this review?" with focus on its heading, and Escape returns focus to Reject. |
| Y7 · Article editor labels | **PASS** | It reads "Draft · Saved revision 1" and "Block 1 · Paragraph", and the type options are sentence case. No raw lower-case key is visible. |
| Y8 · Seller request money | **PASS** | At all four widths, every amount (12 at 390 and 17 at 1440, including the +/− deltas) is champagne `rgb(232, 201, 138)` with tabular numerals. Percentages and labels are muted `rgb(169, 189, 177)`. |
| Y9 · One return on the seller request | **PASS** | There is one return, the breadcrumb "Discounts" → `/admin/discounts?tab=requests`, at four widths. That holds on direct and filtered entry, and in the error and recovered states (503 on the record read, then Try again). Note 3 has the details. |

## F1 / Y6 (P3) · Two jade fills in the admin order Work section

- **Repro:** open `/admin/orders/3e0d3d09-0de7-4000-8000-000000000100?section=fulfillment` (In progress) at 768, 1024 or 1440. Both "Save progress" and "Open the shared chat" are jade. On `ff94b1be…` (In queue) the pair is "Start work" and "Open the shared chat".
- **Scope:**
  - I swept all 22 admin orders across both the Work and Quote sections. These two Work views are the only ones with more than one jade fill.
  - `208636ff`, the record B's probe used, shows only "Save progress". The jade chat button appears on orders that have a shared chat.
- **Fix:** make "Open the shared chat" secondary in the "Shared chat and proof" card.
- **Evidence:** [1440 capture](r19/y6-3e0d-work-1440.png) · [yfix.jsonl](r19/yfix.jsonl). I reported this to the coordinator as soon as it reproduced.

## Part 2 · Whole-product regression pass

- **Public:** sweep, flows, states and regressions at four widths. There were 89 sweep visits per width, with 0 overflow and no page errors. Every money figure is champagne; the only white values in money positions are the "No estimate yet" placeholders, as in round 18.
- **Customer:**
  - 64 workspace rows and 21 W1 money-dialog rows per width, with 0 failures.
  - W3 shows the same 4 Maya chat-room selector mismatches as round 18. A manual probe matches round 18: Details, Attach image, and inline help "up to 4 MB".
  - Identity: all steps pass.
- **Admin:**
  - The 390, 768 and 1024 sweeps each recorded 104 evidence rows and 0 failures.
  - The admin, booster, race and returns groups raised exactly the same exceptions as round 18, all known driver mismatches.
  - X13 rerun: identical to round 18 (note 2), plus the seller request.
  - X8 4/4, X10 16/16, X12 16/16.
- **Booster:** sweeps at 390, 768, 1024 and 1440 recorded 21 rows each, with 0 failures.
- **Admin at 1440:** two attempts (a1 and a2) each stopped in my driver at the same step: 66 of 104 rows, 0 failures, right after returning from order `fa29eecc` to the list. The next step, opening the review record from `/admin/reviews`, works at 1440 when run alone (URL reached in 21 ms, the network went idle, and Back returned to the list), so this is my driver, not the product. The steps it didn't reach (reviews, accounts, submissions and support records, the expanded editors, triage and W2) all passed at 390, 768 and 1024.
- **Motion (headless GPU, checks passed):** 26 of 26 phases passed, with 50 valid calibrations, all on `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`.
  - **Coin turns:** 338.5–347.4 ms on coins and custom coins at 1024 and 1440. The largest frame gap was 18.3 ms, and nothing redrew at rest.
  - **Order moments:** each played once, at every width and under each motion setting. "Paid USD 48.00 from your wallet" and "USD 65.61" stayed stationary.
  - **Hidden cases:** the payment moment stayed unplayed while covered by the tab bar and while only 26% visible.
  - **Ineligible case:** the completed account order showed no completion flag or fill.
  - Evidence: [summary](r19/hardware-motion-gpu1.json) · [phases](r19/rotation-gpu1-0-26/results.jsonl)
- **Cold loads:** 400 cold loads (the sweep finished), all at or under 0.01, with no overflow or page errors. The sweep adds the article editor, the `3e0d3d09` Work section, policy, privacy and availability. The supplier page reads 0.
- **"·" at 390 across 109 routes:**
  - The only line-start dot is F2.
  - Trailing dots at line ends are the accepted `joinSeparators` behaviour.

### F2 (P3) · Line-start "·" in the admin refund heading

- **Repro:** at 390, open `/admin/orders/1b7f17f9-0de7-4000-8000-000000000014?section=payment`. "Refund · 12.00 USD · PLAYORA wallet" wraps so that the second line reads "· PLAYORA wallet".
- **Fix:** route the heading through `joinSeparators`.
- **Scope:** the customer payment page for the same order is clean.
- **Evidence:** [crop](r19/dots-_admin_orders_1b7f17f9_0de7_4000_8000_00-0.png)

## Notes

1. **X14 under load:** at 768, 1 of 6 isolated reruns left focus outside the error on the first equal-endpoint Continue; 390 was 2 of 2 correct. This is the same intermittent pattern as round 18's note 5.
2. **Admin support's second link:** the "All conversations" link and the discount editor's "Cancel" remain as second links (round 18 note 2).
3. **The seller request return:** its single return is labelled "Discounts" but lands on the Seller requests tab. After a keyboard Try again on the record's error state, focus falls to `<body>`, the same pattern Y4 fixed on the customer lists.

## Not covered

- **Admin at 1440:** the second half of the sweep (see Part 2).
- **Owner checks:** physical devices, a screen reader and natural trackpad scrolling.

**OBJECT**: F1 / Y6 (P3). "Open the shared chat" is a second jade fill on the admin order Work section (`3e0d3d09`, `ff94b1be`) at 768 and wider.
