# Round 25 · Implementer A on build 28 (26 November)

**AGREE.** AE11, P-3, P-1, both order moments and money pass on the shared build-28 servers.

Everything ran read-only on 5301 and 5304, in the coordinator's GPU window from 14:10 to 14:18. No server was restarted and no source was edited. Evidence is in `R25-A/shared/run1/`.

**Identity.** 5301 and 5304 both serve `manifest-c3375c88`, and its SHA-256 matches `frontend/build` ([identity](shared/run1/identity.jsonl)). The served `moment-slot-DLI7l_Hz.js` chunk carries the AE11 selector `.rank-up-coin[data-medallion]`, and its name matches A's private build `73b12b56`.

## Part 1 (A's items)

| Item | Result |
| --- | --- |
| **AE11** on 5304 ([log](shared/run1/ae11.log)) | **PASS, 5 of 5.**<br>**1024 × 768:** the rank-up block and coin are in view at scroll 0, and the rows are below the fold. The coin turns on load in 338 ms, starting on the same frame as `data-moment-seen`. One flag. After scrolling to the rows there is no new fill, no second flag and nothing running. The clip is `inset(0 33.33% 0 55.56%)` before the scroll, after it and on reload, so the rows show their final state. The reload has no canvas and no fill.<br>**1366 × 768, 1280 × 800 and 1440 × 900:** the same, with turns of 340, 338 and 339 ms.<br>**1024 × 768 with reduced motion:** no canvas, the 2D emblem, no hold. |
| **P-3 rank-up** on 5304 ([log](shared/run1/p13.log)) | **PASS.** At 1440 there is one canvas over the 144 px emblem in the 160 px box. The turn takes 338 ms; the fill starts 12 ms earlier, in the same frame. Still at 650 ms, one flag, "Mythic ★0", faces 42,066 B. The reload shows no canvas and no scene chunk. At 768, at 390 and with reduced motion there is no canvas and no hold. |
| **P-1 hero coins** on 5301 | **PASS.** 128/160 px at 1440 and 96/120 px at 1024, each exactly over its box. A goal change turns the goal coin in 350 ms and 345 ms. The first view downloads at most 20,824 B of faces. |
| **Order moments** on 5304 ([result](shared/run1/moments/result.json)) | **PASS, 6 of 6:** payment and completed, each with motion on, device-reduced and app-reduced. Completed with motion on has exactly one canvas, the rank-up coin, and is now held and measured through the `.rank-up` block, per AE11. The other cases have none. Each moment plays once, with no replay on reload. |
| **Money** on 5301 and 5304 | **PASS.** 42 sequences, 0 changed money frames, with the completed moment playing on 5304. |

The reviewers check the other Part 1 items.

**Probe change made before this run.** The moments probe, copied from round 24, now targets `.rank-up` when the coin box is marked. That is the AE11 rule. It reads the fill from the visible ladder. The change is in `R25-A/shared/moments.mjs`.

## Part 2

Nothing new and no regressions in A's area.

**Not covered:**
- a refused coin at 1024 in a browser (unit-tested only);
- shaders and lifecycle on build 28 (B's §4);
- other browsers and physical devices.

AGREE
