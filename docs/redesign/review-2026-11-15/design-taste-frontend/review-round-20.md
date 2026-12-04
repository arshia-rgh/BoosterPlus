# Design Taste · round 20 · build 23

**OBJECT on Z2 (P3), second clause.** Z1, Z3 and N-1 pass, and Z1, my round-19 objection, is closed on every order. Z2's own fix is correct: supplier badges and the markup rule are no longer champagne. But its acceptance also requires that "every amount still follows D1", and none of the ten USD amounts in the supplier library is champagne. That gap predates build 23. The closing whole-product pass found no regression.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost`, fixtures 8100 and 8101, all 200 at 11:13 Tehran time on 25 November. Served manifests match the brief: storefront and moments `manifest-0efe02a9` / `root-DdaTfjsi`; admin `manifest-d7d8f851` / `root-C8M28u3l`; booster `manifest-8701ac0f` / `root-pPNf1ku7`.
- **Sessions:** fresh sign-ins as Maya, owner and Kairo.
- **Browsers:** headless Chromium 153 with `--disable-gpu` for 2D. Motion ran on the GPU, with the liveness checks passing.
- **Fixture safety:** the Z checks aborted every non-GET request.
- **Evidence:** drivers in `measurements/r20-*.mjs`; outputs in `r20/`.

## Part 1 · Z1–Z3 and N-1

| Item | Verdict | Build-23 observation |
| --- | --- | --- |
| Z1 · One jade primary per order section | **PASS** | 24 orders × Request, Quote and Work × 768, 1024 and 1440 makes **216 views**: 144 have no jade fill and 72 have exactly one. "Open the shared chat" is transparent (secondary) on all six orders that show it (`208636ff`, `3cd72184`, `3e0d3d09`, `60860a64`, `a211eed5`, `ff94b1be`). `3e0d3d09` Work now has only "Save progress" jade, and `ff94b1be` Work only "Start work". [z.jsonl](r20/z.jsonl) |
| Z2 · Supplier badges and amounts | **FAIL (P3)** | The badge part passes: 6 badges per width, 0 champagne, and the "15.00% markup" rule is muted. The amount part fails; see F1. |
| Z3 · Refund heading line-start "·" | **PASS** | At 390, the Payment section of all 24 admin orders (including `1b7f17f9`, and every one that shows refund text) has **0** lines starting with "·". |
| N-1 · Seller request breadcrumb | **PASS** | At 390, 768, 1024 and 1440, on direct and filtered entry, there is exactly one return: "Seller requests" → `/admin/discounts?tab=requests`. Pressing it by keyboard lands on that tab. Y9's single return still holds. |

## F1 / Z2 (P3) · Supplier amounts are not in the money style

- **Repro:** open `/admin/shop/suppliers` as owner at 390, 768, 1024 or 1440. In each library row, the "Supplier unit cost" and "Customer preview" values are body white `rgb(238, 243, 236)` with normal numerals. Examples: USD 125.00, USD 24.99, USD 12.99, USD 35.50 and USD 89.99, 10 figures in all.
- **Why it fails Z2:** Z2's acceptance says "every amount still follows D1", and no USD amount on this page is champagne.
- **Not a regression:** the cells are `<dd>` elements styled by `.supplier-offers dd` (`suppliers/suppliers.css:129`), which never set the money colour, and Z2 didn't touch them. On build 22 the colours were inverted: the "15.00% markup" text was champagne and these amounts were white.
- **Fix:** in `suppliers/library.tsx:562–578`, give the two `<dd>` values the money style (champagne, tabular numerals) when they hold a USD amount. "Unavailable" and "Needs review" stay neutral.
- **Evidence:** [1440 capture](r20/z2-supplier-usd-1440.png) · [z.jsonl](r20/z.jsonl). Reported to the coordinator as soon as it reproduced.
- **Fixture note:** "USD Ready" and "USD Standard" in the cost cell are fixture strings in the cost field, not a product defect.

## Part 2 · Closing whole-product pass

- **Public:** sweep, flows, states and regressions at four widths, with 0 overflow. Every money figure is champagne; the white values in money positions are rank labels ("From Grandmaster V to Legend V") and the "No estimate yet" placeholder, as in rounds 18–19.
- **Customer:**
  - 64 workspace rows per width (63 at 1024) and 21 W1 money-dialog rows per width; all rows recorded at 390, 768 and 1440 pass.
  - At 1024 one workspace case timed out waiting for the header wallet chip on order `2beb26da` while three lanes ran. Five isolated loads showed the chip in about 0.9 s every time (note 1).
  - W3 shows the same 4 known Maya chat-room selector mismatches per width.
  - Identity: all steps pass.
- **Admin and booster:**
  - The admin, booster, race and returns groups raised exactly the same exceptions as round 19, all known driver mismatches.
  - The admin sweep at 390 recorded 104 rows with 0 failures, and the booster sweeps 21 rows at each of four widths with 0 failures.
  - The admin sweep at 768 stopped in my driver at the step that hung at 1440 in round 19. I replaced it with a direct probe: 21 list-to-record-and-back round trips (reviews, accounts, submissions, support, shop, news and booster earnings) at 768, 1024 and 1440 all passed, with no overflow and no page errors.
- **Cold loads:** 400 (100 routes × 4 widths, including the admin order sections, the supplier page, the seller request, the article editor, policy, privacy and availability), all at or under 0.01, with no overflow or page errors.
- **Y2 lighter re-check:** supplier cold-load CLS is 0.0000 on all 50 loads (owner and administrator × 390, 767, 768, 1024 and 1440 × 5).
- **Y1 lighter re-check:** 48 opens (package, custom, account and shop × 4 widths × normal, device-reduced and in-app reduce). The total and the dialog never moved from the first visible frame, and focus returned to the opener (the shop review to "Review order").
- **"·" at 390:** 109 routes across storefront, customer, admin and booster have no line-start "·". Only trailing dots remain, which are the accepted `joinSeparators` behaviour.
- **Motion on 5304 (headless GPU, checks passed):**
  - 26 of 26 phases passed, with 50 valid calibrations on `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`.
  - Coin turns took 335.4–342.1 ms, with a largest frame gap of 18.2 ms and no redraw at rest.
  - The order moments played once, with no replay, and the money text beside them stayed still.
  - The moments stayed unplayed while covered and while only 26% visible.
  - The ineligible account orders showed no completion flag or fill.
  - Evidence: [summary](r20/hardware-motion-gpu1.json).

## Notes

1. **Header wallet chip under load:** one 15 s timeout at 1024 with three lanes running; 5 of 5 isolated loads were correct.
2. **X14 first-press focus:** at 768 the equal-endpoint Continue again left focus outside the error once under load. This is the same intermittent pattern as round 18's note 5 and round 19's note 1.
3. **Unchanged from round 19:** the support "All conversations" link and the discount editor's "Cancel" are still second links (round 18 note 2).

## Not covered

- **Admin sweep at 768 and 1440:** the full driver sweep; the direct record probe above stands in for the steps it didn't reach.
- **Owner checks:** physical devices, a screen reader and natural trackpad scrolling.

**OBJECT**: F1 / Z2 (P3). The supplier library's USD amounts ("Supplier unit cost", "Customer preview") are not champagne, so Z2's "every amount still follows D1" is unmet.
