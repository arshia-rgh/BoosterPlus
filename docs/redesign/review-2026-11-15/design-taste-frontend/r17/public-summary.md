# Build 20 public review

**148 distinct cells exercised.** At each of 390×844, 768×1024, 1024×768 and 1440×900, 36 cells reached the planned rendered state and one shop cell reached a verified fixture limit. These are local Chromium captures on `taste.localhost:5301`, storefront manifest `b0f1b675`. The phone used Pixel 7 touch and user-agent emulation. WebGL was disabled for these ordinary visual checks. [Per-cell evidence index](public-matrix.json) · [Screen captures by width](public-sheets)

| Public checks | Cells | Observed outcome |
| --- | ---: | --- |
| Discovery and routes | 88 | 22 routes per width, including both account entry points, the game hub and services, configurator, articles, sign-in, help, policies and redirects. No measured horizontal document overflow. |
| Journeys | 32 | 28 completed, including sign-in, goal hand-off, rank edge cases and article navigation. Twelve purchase reviews opened across custom boosts, packages and accounts. Four supplier quotes triggered the fixture limit below. |
| Fixture states | 20 | A filter combination yielding zero products, unavailable article, delayed availability, failed availability and successful retry at all four widths. The failed refresh exposes a recovery problem. |
| Reduced motion | 8 | Both the emulated device setting and the persisted application preference selected reduced motion on home and configuration. Changed ranks remained usable. |

## P2 · A failed availability refresh hides its recovery action

On the first Mobile Legends account listing, focus **Refresh availability & terms**, return 503 for that account read, then press Enter on the control. The record disappears, focus falls to BODY and the new error and retry control render above the viewport or behind fixed navigation. The center of **Try account again** fails pointer hit-testing at all four widths. Its top/bottom coordinates were 52.53/100.11 at 390, −149.92/−102.34 at 768, 4.70/52.28 at 1024 and 51.81/99.39 at 1440. At 390 the first Tab scrolls back to the marketplace breadcrumb, making the feedback visible again. Keep feedback beside the refresh control, or move focus and scroll to visible recovery feedback when the record is replaced. [Phone screenshot](public-states-390-06/failed-availability.png) · [Phone after Tab](public-states-390-06/failed-availability-next-tab.png) · [390](public-states-390-06/samples.jsonl) · [768](public-states-768-05/samples.jsonl) · [1024](public-states-1024-05/samples.jsonl) · [1440](public-states-1440-05/samples.jsonl)

## Purchase total during dialog entry

The fixture-bound USD 105.00 account total travels with the native dialog under ordinary motion. On the phone, its viewport y-coordinate is 812.61 at 49% opacity and 806.50 at rest. On desktop those positions are 831.61 and 825.50. Its offset inside the dialog holds at 806.50 and 793.50 respectively. Only the dialog ancestor animates. The amount and intermediate containers have no running animation. Both reduced-motion paths showed the final position in every sample with nonzero opacity. Consent stayed unchecked. [Phone trace](public-dialog-trace-01/samples.jsonl) · [Desktop trace](public-dialog-trace-1440-01/samples.jsonl)

Under the Part 2 instruction that totals “never move,” this is a P3 instance of inherited movement. The generic dialog entry matches DESIGN §10.3. The specifically named OA-1 automation covers home and configurator estimates and order amounts. A stationary purchase dialog carrying a total would satisfy both intents. [Part 2 brief](../../implementation/round-brief-11.md) · [OA-1 check scope](../../implementation-plan.md#4-checks-after-every-batch)

## Money, pickers and fixture limits

The phone home picker changed the visible From row from Epic V to Grandmaster V and carried it into the configurator. Starting with an empty configurator, touch selected Epic V and Mythic. The custom review matched the USD 16.30 estimate, the package matched its USD 18.00 catalog price, and the account matched USD 105.00 including the USD 5.00 fee. The review stopped before submission. Across widths, the long climb, adjacent ranks, Epic V to Epic I and Mythic 10 to 22 stars remained distinguishable. Equal and below-current goals returned focus to the validation message and issued zero new estimate requests. [Phone interactions](public-flows-390-03/samples.jsonl) · [Tablet rank cases](public-flows-768-03/samples.jsonl) · [Desktop rank cases](public-flows-1024-03/samples.jsonl)

The 55 Diamonds item displayed USD 1.10. Its quote endpoint returned HTTP 200 with a different product, release and quantity, including “Standard” for the requested 0.5. The client showed the price-check error on both the initial request and the keyboard retry. A matching supplier quote is the remaining dependency for a successful shop review. [Quote comparison](public-flows-390-03/samples.jsonl) · [Visible retry](public-flows-390-03/shop-quote-error.png)

All earlier incomplete attempts remain in their numbered folders. Retries corrected a nested page-evaluation error, hydration and asset readiness, and fixture-cookie timing. A combined region/category filter produced the empty-state sample because the fixture text-search parameter differs from the application request. Physical-device, human assistive-technology and dedicated GPU checks are outside this evidence.
