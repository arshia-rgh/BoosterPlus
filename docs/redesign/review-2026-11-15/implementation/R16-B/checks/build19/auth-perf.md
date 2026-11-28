# Authenticated route performance on build 19

Headless Chromium loaded each route three times in a fresh context at 390 × 844 and 768 × 1024. These are desktop browser viewports at DPR 1, with local fixture data and no network or CPU throttling. Each sample checked the route, visible record content and page errors. The storefront build 18 and build 19 samples ran serially after the GPU checks.

Transfer is the browser Resource Timing sum for the navigation and completed resources. LCP is the latest paint reported before input. Busy time is the CDP TaskDuration difference from before navigation through network idle, font readiness and the content check. The table reports medians for these three measures and the highest pre-input CLS across the three loads.

For a visible closed disclosure, the probe clicked to open and close it, then verified both states. Click is the median of each run’s longest observed click event, using the browser’s 16 ms reporting threshold. It is a local interaction proxy. Field INP was unavailable. A dash marks views where the probe found no visible closed disclosure.

## Current samples

| View | Width | Transfer, bytes | LCP, ms | Busy, ms | Worst CLS | Click, ms |
|---|---:|---:|---:|---:|---:|---:|
| Payment · 1b7f17f9 | 390 | 620,123 | 112 | 104 | 0.000000 | 40 |
| Payment · 1b7f17f9 | 768 | 632,563 | 112 | 106 | 0.000000 | 40 |
| Booster pay · 5eed1405 | 390 | 352,957 | 64 | 71 | 0.000000 | 40 |
| Booster pay · 5eed1405 | 768 | 370,697 | 72 | 78 | 0.000000 | 40 |
| Seller agreement · e6aeee9b | 390 | 540,647 | 96 | 93 | 0.000000 | 40 |
| Seller agreement · e6aeee9b | 768 | 558,387 | 100 | 97 | 0.000000 | 40 |
| Listing details · 5eed3820 | 390 | 780,602 | 84 | 85 | 0.000000 | — |
| Listing details · 5eed3820 | 768 | 799,785 | 88 | 96 | 0.000000 | — |
| Request · 7d8c169a | 390 | 578,086 | 92 | 81 | 0.000000 | — |
| Request · 7d8c169a | 768 | 590,526 | 92 | 89 | 0.000000 | 40 |
| Admin alerts | 390 | 344,949 | 60 | 79 | 0.000000 | — |
| Admin alerts | 768 | 357,389 | 64 | 79 | 0.000000 | — |
| History · 869e825c | 390 | 579,882 | 96 | 91 | 0.000000 | 40 |
| History · 869e825c | 768 | 592,322 | 104 | 95 | 0.000000 | 40 |
| Admin review · 730280b5 | 390 | 348,953 | 76 | 72 | 0.000000 | — |
| Admin review · 730280b5 | 768 | 361,393 | 76 | 75 | 0.000000 | — |
| Customer review · 730280b5 | 390 | 413,299 | 80 | 90 | 0.000000 | — |
| Customer review · 730280b5 | 768 | 413,299 | 80 | 89 | 0.000000 | — |
| Seller overview · e6aeee9b | 390 | 587,020 | 96 | 101 | 0.000000 | 40 |
| Seller overview · e6aeee9b | 768 | 587,020 | 92 | 102 | 0.000000 | 40 |
| Seller overview · 6008cc5b | 390 | 585,428 | 92 | 101 | 0.000000 | 40 |
| Seller overview · 6008cc5b | 768 | 585,428 | 96 | 102 | 0.000000 | 40 |

## Build 18 storefront comparison

Columns give build 19 minus build 18 for the same fixture, role, route and width. Build 18’s route measurement file covered five public routes. The retained build 18 storefront allowed fresh matched samples for these three authenticated routes. The available evidence contains no matched admin performance baseline or verified build 18 admin bundle.

| View | Width | Transfer Δ, bytes | LCP Δ, ms | Busy Δ, ms | Build 18 worst CLS | Build 19 worst CLS | Click Δ, ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| Customer review · 730280b5 | 390 | +121 | +0 | +2 | 0.000000 | 0.000000 | — |
| Customer review · 730280b5 | 768 | +121 | +0 | -2 | 0.000000 | 0.000000 | — |
| Seller overview · e6aeee9b | 390 | +176 | +0 | -3 | 0.000000 | 0.000000 | +8 |
| Seller overview · e6aeee9b | 768 | +176 | -4 | -5 | 0.017309 | 0.000000 | +0 |
| Seller overview · 6008cc5b | 390 | +176 | -4 | +4 | 0.005245 | 0.000000 | +0 |
| Seller overview · 6008cc5b | 768 | +176 | +0 | -1 | 0.021636 | 0.000000 | +0 |

The 66 current loads recorded zero CLS. The matched review route added 121 bytes and both seller routes added 176 bytes. Median storefront LCP varied by 0 to −4 ms and busy time by −5 to +4 ms. The phone e6aeee9b seller disclosure’s click median increased from 32 to 40 ms; both runs included 40 ms samples. Three local samples per cell limit timing comparisons.

The raw files contain the full fixture paths, content assertions, per-load observations and disclosure labels. [Build 19 samples](auth-perf-build19.jsonl) · [Build 18 storefront samples](auth-perf-baseline18.jsonl) · [Probe](../../scripts/auth-perf.mjs) · [Build 18 public route measurements](../../../R15-B/checks/build18/12-measure.json)
