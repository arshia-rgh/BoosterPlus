# Paired phone run 2 · builds 19 and 20

Started at 23:46 Tehran on 23 November, finished at 00:55 on 24 November. All 50 pairs of the fixed schedule completed on their first attempt, with 100 exits of 0. Run 1 stopped after pair 11 when the app closed; it is kept as interrupted evidence in `../measurements` and `../run-1.log`.

**Setup:**
- Archived build 19 was served on 5421 (`manifest-a791e17c`) and build 20 on 5422 (`manifest-b0f1b675`), against the shared fixture 8100. Both manifests matched the saved hashes before and after the run.
- The probe SHA-256 is `6ab3e17e…0c77`, the same as run 1.
- The GPU liveness checks passed before and after on all four profiles (121–122 rAF in 2 s, 1,000 ms timeline advance).
- Host idle across the 100 browser processes: median 87.9%, minimum 67.9%.
- Both runs use the same schedule. `paired.py` and `summarize.py` gained only an output-folder setting; their run-1 copies are `paired.run-1.py` and `summarize.run-1.py`.

**Result.** Each value is the change from build 19 to build 20 within a pair: the median over ten pairs, the 97.85% interval, and the earlier single-sample change.

| Condition | Metric | Median change | Interval | Pairs higher | Single sample |
|---|---|---:|---|---:|---:|
| Boosting list, cold (primary) | scroll busy | **+8 ms** | 2 to 57 | 9/10 | +204 |
| Boosting list, cold (primary) | total busy | +16 ms | −14 to 70 | 7/10 | +291 |
| Game hub, warm | scroll busy | −2.5 ms | −76 to 10 | 2/10 | +185 |
| Configurator, cold | input busy | −1.5 ms | −92 to 50 | 5/10 | +390 |
| Configurator, warm | input busy | +62 ms | −51 to 381 | 8/10 | −588 |
| Terms, warm | scroll busy | +2 ms | −9 to 76 | 5/10 | +78 |

- Longest event: the median change is 0 ms in every condition.
- LCP: the median changes are −12 to +8 ms, and every interval includes 0.

**Reading.**
- None of the large single-sample differences repeated.
- **The only interval that excludes zero** is scroll busy time on the cold boosting list: a small increase of about 8 ms in the median, out of 117.5 → 137 ms. It is real on this host but small.
- **Everything else is inconclusive** (the interval includes zero), including the warm configurator. Its increase depends on build order: +24 ms when build 19 ran first, +244 ms when build 20 ran first.
- **Limits:** these are one host, emulated phone throttling and local Chromium. Field INP and physical devices were not measured.

The data is in `paired-observations.csv` and `paired-summary.csv`.
