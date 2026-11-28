# Round 31 · Implementer A on build 34 (27 November)

**AGREE carries over, with no GPU run.** No coin, moment or ladder code changed.

**Identity:** 5301, 5304 and `frontend/build` all serve `manifest-47abc5c5`.

**A's 11 chunks against build 33:**

| Chunk | Build 34 |
| --- | --- |
| `medallion-BCHBYxqN.js` (coin scene), `medallion-slot-CTYV7VPk.js`, `gate-DlIidsvh.js`, `rank-emblem-B4wlC1WV.js`, `rank-goal-fields-Cbqb5mLv.js` (the Rank Ladder with D10), `medallion-B6yAm9V1.css`, `rank-emblem-90buZ-lY.css`, `rank-goal-fields-CSDUv7-A.css` | Same content-hashed name, so byte-identical. |
| `moment-slot` (`B5191xlq` → `BJHXOTDX`, AE11 and P-3) | Identical once imported chunk names are normalized, at 4,847 B. Its source is unchanged. |
| `portal` (`CQFTRPHK` → `BLbtL6L0`) | Identical once import names are normalized, at 781 B. |
| `portal-router` (`Bxn7dewP` → `DDlXa3iO`) | 9 B longer. The only difference is one URL pattern: the customer path list for `/games/:slug/…` now accepts `boosting` as well as `boost`, `accounts`, `shop` and `news` (the D8 path). This is the app's sign-in portal router, not scene code. It was in A's list only because of its name, and the change doesn't affect the coins or moments. |

Build 33's `moment-slot` and `portal-router` are no longer in `frontend/build`. They were compared against A's scratch build `b03ddda5`, which holds the same build-32/33 names (`moment-slot-B5191xlq`, `portal-router-Bxn7dewP`). `portal` was compared against build 31's `BPapphiP`, which round 29 found identical to `CQFTRPHK` apart from imports.

The round-29 results stand: BT-10b PASS (coin turn 335 ms), P-3/P-1 7 of 7, rank-goal and mlbb-catalog 72 of 72.

**Not covered:** no browser run on build 34; other browsers and devices.

AGREE
