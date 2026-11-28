# Authenticated performance comparison, builds 19 and 20

Build 20 added 17–61 bytes of browser-reported transfer in every matched comparison. All 108 build 20 samples measured zero layout shift before interaction. The largest observed slowdown was the initial admin review error view at 1024 px, where median LCP rose from 48 to 80 ms. The largest increase in median load main-thread busy time was 8 ms. None of the 28 cells with measured clicks had a higher median click duration. [All 36 comparisons](auth-perf-diff.csv)

## Changes by metric

| Metric | Ordinary loads, 28 cells | Initial 503 with retry, 8 cells |
|---|---|---|
| Document + resource transfer | +17 B on booster pay, +27 B on admin reviews, +32 B on customer reviews and +61 B on all four order sections | +27 B on admin and +32 B on customer reviews |
| Median LCP | −28 to +8 ms, with increases in 6 cells. Admin review at 768 px rose from 84 to 92 ms. | −16 to +32 ms. Admin review rose at 1024 px (48 to 80 ms) and 1440 px (64 to 72 ms). |
| Worst pre-input CLS | Zero on both builds throughout. | Customer error-view scores fell to zero from 0.00396 at 390, 0.00275 at 768 and 0.00203 at 1440 px. All other cells stayed at zero. |
| Median load main-thread busy time | −9 to +5 ms, with increases in 7 cells. Customer review at 768 px rose from 84 to 89 ms. | −5 to +8 ms, with increases in 3 cells. Customer review at 768 px rose from 75 to 83 ms. |
| Median click duration | Of 20 measured cells, 18 stayed level. The refund disclosure on 1b7f17f9 at 1440 px and receipt details on 60860a64 at 768 px each fell 8 ms. Eight ordinary review cells had no eligible disclosure. | All eight Try again medians stayed at 40 ms, with a successful fixture response and the expected record visible after retry. |

Across both scenarios, load busy time increased in 10 of 36 cells and LCP increased in eight. The three 1024 px admin-error LCP samples were 44, 96 and 48 ms on build 19 and 80, 76 and 80 ms on build 20. Their ranges overlap. The measured +32 ms median warrants tracking; three local observations cannot establish a persistent product regression. Main-thread time during the measured interactions was −6 to +7 ms per cell. The largest increase was Details & actions on the 390 px Messages view, from 35 to 42 ms.

## Per-view load differences

Each sequence follows viewport widths **390 / 768 / 1024 / 1440 px**. Positive numbers mean build 20 took longer. The CSV includes both build values, every delta, the control exercised and the complete route.

| Scenario and view | LCP difference, ms | Load busy difference, ms |
|---|---:|---:|
| Admin review, 503 then retry | -8 / -8 / +32 / +8 | -3 / -2 / -5 / -2 |
| Customer review, 503 then retry | -12 / -12 / 0 / -16 | +2 / +8 / 0 / +1 |
| Admin booster pay, ordinary | +4 / -4 / -28 / 0 | +2 / -1 / +2 / +2 |
| Payment · 1b7f17f9, ordinary | 0 / -4 / -4 / 0 | -4 / -3 / -2 / +1 |
| Payment · 3cd72184, ordinary | +4 / +4 / -16 / -12 | -1 / +3 / -8 / -2 |
| Payment · 60860a64, ordinary | +4 / 0 / 0 / -4 | -3 / -1 / -3 / -3 |
| Messages · fa29eecc, ordinary | -4 / -8 / -16 / -20 | -3 / -1 / -4 / -9 |
| Admin review, ordinary | -16 / +8 / -4 / +4 | -8 / -2 / -4 / -2 |
| Customer review, ordinary | 0 / -12 / 0 / -12 | -3 / +5 / +4 / -2 |

## Measurement scope

Each build supplied 84 ordinary cold loads on seven routes and 24 injected first-read 503 cases on customer and admin reviews. The same refreshed local fixture backed both builds. Three fresh Chromium contexts ran per route, width and scenario. The comparison uses medians for document plus resource transfer, LCP and CDP TaskDuration through content readiness. CLS is the maximum of each cell’s three pre-input readings. Retry-path load metrics cover the displayed error state. The retry click and recovery are measured separately.

Click duration is the median of each run’s longest observed click event, collected at a 16 ms Event Timing threshold. It is a local INP proxy for the sampled control. Field INP requires real visitor sessions. These are browser viewport measurements. [Comparator](../../scripts/compare-auth-perf.py) · [Probe](../../scripts/auth-perf.mjs)

Raw inputs use build 19 then build 20 in the comparator’s normal/retry order. [Build 19 ordinary](../baseline/refreshed-normal-19.jsonl) · [Build 19 retry](../baseline/refreshed-retry-19.jsonl) · [Build 20 ordinary](auth-normal-20.jsonl) · [Build 20 retry](auth-retry-20.jsonl)
