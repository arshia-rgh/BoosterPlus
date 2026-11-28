# Round 37 · Implementer A on build 40 (28 November)

**AGREE carries over, with no GPU run.** No coin, moment or ladder code changed.

**Identity:** 5301, 5304 and `frontend/build` all serve `manifest-2e85f476`.

**A's 11 chunks against build 39:**

| Chunk | Build 40 |
| --- | --- |
| `medallion-BCHBYxqN.js` (coin scene), `medallion-slot-CTYV7VPk.js`, `gate-DlIidsvh.js`, `rank-emblem-B4wlC1WV.js`, `rank-goal-fields-RI-kktt5.js` (the Rank Ladder with D10), `medallion-B6yAm9V1.css`, `rank-emblem-90buZ-lY.css`, `rank-goal-fields-CSDUv7-A.css` | Same content-hashed name, so byte-identical. |
| `moment-slot` (`8SMkQnLq` → `Blatm7-Z`, AE11 and P-3) | Identical apart from imported chunk names (4,847 B either way). |
| `portal` (`Dfuk4_UH` → `7xEZBVJl`) | Identical apart from imported chunk names (781 B). |
| `portal-router` (`a_GV99Ek` → `C1E64ot5`) | +120 B, from the brief's `identity/portal.ts` change. The `channel` query parameter (`support` or `coordination`) is now kept only when it appears exactly once. It is also kept on the path-based customer route `/orders/:id/messages`, as well as on `?section=messages`. This is sign-in routing, not scene code, and it doesn't touch the coins, moments or ladder. |

All three were compared with A's saved build-39 copies; build 40's copies are now saved in A's scratchpad.

The round-29 GPU results and the round-35 unit checks stand: BT-10b PASS (coin turn 335 ms), P-3/P-1 7 of 7, rank-goal and mlbb-catalog 72 of 72, and orders/medallion/ladder 415 of 415.

**Not covered:**
- no browser run on build 40;
- the coordination component and the channel routing themselves (B's change and B's tests);
- other browsers and devices.

AGREE
