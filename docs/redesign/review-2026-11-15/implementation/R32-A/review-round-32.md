# Round 32 · Implementer A on build 35 (28 November)

**AGREE carries over, with no GPU run.** No coin, moment or ladder code changed.

**Identity:** 5301, 5304 and `frontend/build` all serve `manifest-7659b739`.

**A's chunks against build 34:**

| Chunk | Build 35 |
| --- | --- |
| `medallion-BCHBYxqN.js` (coin scene), `medallion-slot-CTYV7VPk.js`, `gate-DlIidsvh.js`, `rank-emblem-B4wlC1WV.js`, `rank-goal-fields-Cbqb5mLv.js` (the Rank Ladder with D10), `medallion-B6yAm9V1.css`, `rank-emblem-90buZ-lY.css`, `rank-goal-fields-CSDUv7-A.css` | Same content-hashed name as builds 32–34, so byte-identical. |
| `moment-slot` (`8SMkQnLq`, AE11 and P-3) | Identical once imported chunk names are normalized. |
| `portal` (`5hde7MG-`) | Identical once imported chunk names are normalized. |
| `portal-router` (`a_GV99Ek`) | Against the build-33 copy, two route-pattern additions: `boosting` in the `/games/:slug/…` list (build 34, D8), and, new in build 35, the order record subpaths `/orders/:id/(messages\|progress\|delivery\|payment\|help)` as customer routes. This is the app's sign-in portal router, not scene code. |

**How it was compared:** build 34's copies were no longer in `frontend/build`, so build 35 was compared with A's scratch build `b03ddda5`. It holds the build-32/33 `moment-slot-B5191xlq` and `portal-router-Bxn7dewP`, and build 31's `portal-BPapphiP`. Build 35's three files are saved in A's scratchpad (`baseline-b35/`) for the next round.

The round-29 results stand: BT-10b PASS (coin turn 335 ms), P-3/P-1 7 of 7, rank-goal and mlbb-catalog 72 of 72.

**Not covered:** no browser run on build 35; other browsers and devices.

AGREE
