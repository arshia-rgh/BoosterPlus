# Paired phone measurements

The first §4 run gave a single cold and warm observation on each of five public routes. On build 20 the ten-cell median main-thread busy time was 548.5 ms. The matched build 19 reference was 387 ms. These ten cells describe different tasks. A comparison within the same task needs repeated observations.

## Conditions chosen before running

| Condition | Reason for inclusion |
| --- | --- |
| Boosting list, cold | Largest original noninteractive scroll increase, 204 ms. Primary comparison. |
| Game hub, warm | Largest original warm scroll increase, 185 ms. |
| Configurator, cold and warm | The corrected sampler verified 20 selections per observation. Input busy time previously rose 390 ms cold and fell 588 ms warm. |
| Terms, warm | A simpler public page with a 78 ms scroll increase. |

Use ten adjacent build pairs per condition. Five pairs start on each build. A fixed seed shuffles condition order within each round and balances build order within each two-round block. The resulting 50 pairs run serially against private 5421 (archived 19) and 5422 (archived 20), on the same machine and loopback fixture. This yields 100 separate Chromium processes with a fresh browser context per observation. A warm observation primes its own cache exactly as §4 does. [Fixed schedule](schedule.json)

Both builds use the same corrected §4 sampler, SHA-256 `4660cf1830d50804b2f9132db72ad8da02c7962b97837797658972e1325d80e0`. The evidence harness selects one cache state per process and saves the resource entries that the sampler already collected. It leaves the timed work, 390 × 844 DPR 3 viewport, 4× CPU throttling, Slow 4G settings, 8-second idle phase, 10-second scroll, 2.5-second tail and configurator interactions intact. The generated probe SHA-256 is `6ab3e17e447b63fa740499b861e08ccdb76fc7ad321c3a15d12354fcc4dc0c77`. Each pair records both raw results, execution times, exits, host load averages, build identities and probe hash. Any failed attempt stays in its own directory. An interrupted pair repeats from the first build.

## Interpretation

Calculate the signed build 20 minus build 19 difference inside each pair. Report the median, all ten individual differences, the number increasing, build-order effects and an exact nonparametric interval for the median. For ten independent continuous pairs, the interval from the second- to ninth-smallest change has 97.85% marginal coverage. Each interval describes one condition and metric. A single host and time window limit inference about other machines or field users.

The primary comparison is scroll and total main-thread busy time on the cold boosting list. Other conditions show how the result varies across routes and cache states. Compare the intervals with zero and the corresponding original signed difference. Report inconclusive cells where the data accommodate both. Keep LCP, CLS, total transfer, maximum recorded event, all four phase durations, request data and each configurator goal sequence. Each configurator observation must complete 20 real goal changes. Field INP and physical-device performance require separate measurements.

## Host activity during the reserved interval

The coordinator confirmed the independent reviewers, fixture specialist and motion implementer had released their browsers. B closed the functional checks before calibration. Initial host samples on the 14-core Apple M4 Pro still showed a separate QEMU process and network simulator. The timing wrapper records the operating system’s cumulative user, system, idle and nice ticks around each browser process, outside the browser’s measured phases. The derived host idle percentage includes the measurement browser itself. This makes load variation across halves and build order inspectable without adding browser instrumentation. [Host precheck](host-pre.json) · [Busy process names and CPU snapshots](host-idle-after-functional.txt)
