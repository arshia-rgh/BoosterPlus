# Design Taste · round 21 · build 24

**AGREE.** AA1, my round-20 objection, is closed: every numeric USD amount in the supplier library is now champagne with tabular numerals. AA2, AA3 and AA4 pass, and so does the shared wallet receipt for customers and boosters. The closing whole-product pass found no regression. For the first time the admin sweep completed at all four widths.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost`, fixtures 8100 and 8101 (`/healthz` 200), checked at 13:52 Tehran time on 25 November. Served manifests match the brief:
  - storefront and moments `manifest-7b1bfce8` / `root-DdaTfjsi`;
  - admin `manifest-e2581c2b` / `root-C8M28u3l`;
  - booster `manifest-de187b85` / `root-pPNf1ku7`.
- **Sessions:** fresh sign-ins as Maya, owner and Kairo.
- **Browsers:** headless Chromium 153 with `--disable-gpu` for 2D. Motion ran on the GPU, with the liveness checks passing.
- **Fixture safety:** the AA checks aborted every non-GET request.
- **GPU window:** I paused for threejs's window and resumed at 14:27. The admin 768 sweep and the cold-load lane were stopped during the window and rerun from the start afterwards.
- **Evidence:** drivers in `measurements/r21-*.mjs`; outputs in `r21/`.

## Part 1 · AA1–AA4 and the shared receipt

| Item | Verdict | Build-24 observation |
| --- | --- | --- |
| AA1 · Supplier amounts | **PASS** | On `/admin/shop/suppliers`, at 390, 768, 1024 and 1440, all **10** numeric USD amounts ("Supplier unit cost", "Customer preview") are champagne `rgb(232, 201, 138)` with tabular numerals. 0 champagne elements hold no amount, and none of the 16 badges and markup rules per width is champagne. "USD Ready" and "USD Standard" stay neutral fixture strings. [aa.jsonl](r21/aa.jsonl) · [1440 capture](r21/aa1-suppliers-1440.png) |
| AA2 · Finance amounts | **PASS** | 7 views × 4 widths = **28 cells**, 0 failures. Standalone amounts per width: overview 10, withdrawals 6 (including "Cash held"), deposits 5, wallet activity 21, seller earnings 5, order payments 10 and booster earnings 5 (including "Final pay"). All are champagne and tabular. No label, state or percentage is champagne. See note 1 for one sentence-level line. |
| AA3 · Sentence-case states | **PASS** | At four widths, deposits and seller earnings show no raw lower-case state or kind key ("standard", "active", "open", "requested", "sent", "failed" and similar) as a title segment or badge. |
| AA4 · Finance line-start "·" | **PASS** | At 390, **41** `/admin/finance/*` routes (the seven views plus every finance record and filter link they show) have no line starting with "·". |
| Shared receipt | **PASS** | I opened "View receipt" on `/account/wallet` (Maya) and `/booster/wallet` (Kairo): 3 entries × 4 widths × normal, device-reduced and in-app reduce, which makes **72 opens**. Every figure in the dialog is champagne and tabular. From the first visible frame, in 37–38 frames per open, no figure changed position, the dialog's top never changed, and no figure ran an animation. Escape returned focus to "View receipt". [aa-receipt.jsonl](r21/aa-receipt.jsonl) |

## Part 2 · Closing whole-product pass

- **Public:**
  - Sweep, flows and states passed at four widths with exit 0.
  - Regressions passed at 1024. At 390, 768 and 1440 the run stopped at the X14 equal-endpoint focus step, my intermittent note from rounds 18–20. A direct probe now shows this is a timing problem in my driver, not the product (note 2).
- **Customer:**
  - W1 money dialog and the workspace: 0 failures at all four widths. Round 20's wallet-chip timeout did not recur.
  - W3 shows the same 4 known Maya chat-room selector mismatches per width, the same cases as round 20.
  - Identity: all steps pass.
- **Admin and booster:**
  - The admin, booster, race and returns groups raised exactly the same exceptions as round 20, all known driver mismatches.
  - **The admin sweep completed at all four widths:** 104 rows each, 0 failures, 0 harness errors. Round 20's "not covered" for 768 and 1440 is now closed.
  - The booster sweep recorded 21 rows at each of four widths, with 0 failures.
- **Cold loads:** 400 (100 routes × 4 widths, including the admin Finance views, supplier page, order sections, seller request and article editor). All are at or under 0.01 (the highest is 0.0013), with no overflow or page errors.
- **Y2 lighter re-check:** supplier cold-load CLS is 0 on all 50 loads.
- **Y1 lighter re-check:** 48 opens (package, custom, account and shop × 4 widths × 3 motion settings). The total and the dialog never moved from the first visible frame.
- **"·" at 390:** 109 routes across storefront, customer, admin and booster have no line-start "·". The 22 routes that show dots have them only at line ends, the accepted `joinSeparators` behaviour.
- **Motion on 5304 (headless GPU, checks passed):**
  - 26 of 26 phases passed, with 50 valid calibrations on `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)` and 121–122 frames per 2 s.
  - Coin turns took 340.0–350.0 ms, with a largest frame gap of 18.2 ms and no redraw at rest.
  - All 24 order moments played once with no replay, and the money text beside them ("Paid USD 48.00 from your wallet", "USD 65.61") stayed still.
  - The payment moment stayed unplayed while covered and while only 26% visible.
  - The completed account order showed no completion flag or fill.
  - Evidence: [summary](r21/hardware-motion-gpu1.json).

## Notes

1. **Seller earnings sentence (not blocking):**
   - Each payout card has the line "Accepted wallet amount: USD 48.00 · Reviewed payable: USD 12.99." in body white ([crop](r21/payouts-accepted-line-1440.png)).
   - It is a full sentence, so it falls under AA2's running-text exception, and I don't fail it.
   - It is still two labelled amounts, though, much like "Final pay · USD 10.00". If the team wants D1 applied everywhere, the two amounts could take `.money` without changing the sentence.
2. **X14 first-press focus is a driver timing issue, not the product:**
   - My regression driver reads focus as soon as the Enter press returns. Isolated reruns failed 3 of 3 at 390 and 1440 and passed 3 of 3 at 768.
   - A direct probe ([r21-x14-probe.mjs](measurements/r21-x14-probe.mjs)) recorded the `focusin` events.
   - At every width (390, 768, 1024 and 1440, signed in or not), focus moves from Continue to the rank message ("Your goal must be above Epic V, 0 stars") within **9–40 ms**, and it is still there 1.2 s later.
   - This also explains the intermittent result in rounds 18–20, so I am withdrawing it as a product note.
3. **Unchanged from round 20:** the support "All conversations" link and the discount editor's "Cancel" are still second links (round 18 note 2).

## Not covered

- **Owner checks:** physical devices, a screen reader and natural trackpad scrolling.

**AGREE**: the redesign is done, apart from the notes above.
