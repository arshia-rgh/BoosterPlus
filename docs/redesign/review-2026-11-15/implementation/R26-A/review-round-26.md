# Round 26 · Implementer A on build 29 (26 November)

**AGREE.** Build 29 leaves A's code unchanged, so this is a light confirmation with no GPU run, as the brief allows.

**Identity** ([identity](identity.jsonl)): 5301 and 5304 both serve `manifest-8868067b`, and its SHA-256 matches `frontend/build`. This was checked with read-only GETs; no browser and no server restart.

**A's code against build 28.** The comparison is with A's private build `73b12b56`, whose AE11 chunk name matched build 28 on the shared servers.

| Chunk | Build 29 |
| --- | --- |
| `moment-slot-DLI7l_Hz.js` (AE11, P-3 hold) | Same name and content. |
| `medallion-slot-CTYV7VPk.js`, `gate-DlIidsvh.js`, `portal-*.js`, `medallion-B6yAm9V1.css`, `rank-emblem-90buZ-lY.css`, `panel-BMp3SyrW.css` | Same name and content. |
| `medallion-*.js` (coin scene, 501,772 B) | Same size. Only its import name of the rank-emblem chunk differs. |
| `rank-emblem-*.js` | Now also holds the service-icon component, from bundling. It isn't scene code. |
| `rank-goal-fields-*.css`, the only CSS that holds the ladder fill rules | The fill and moment motion rules are unchanged. The only diff is AF3: `.rank-ladder` becomes an inline-size container, and long rank names drop to `--fs-micro` only below 880 px of ladder width (the sheet below 490 px). |

The storefront root CSS is unchanged (`root-C75z7t-n`).

So AE11, P-3, P-1, both moments and money keep their round-25 passes on build 28 (`R25-A/review-round-25.md`), where AE11 was 5 of 5, P-3/P-1 7 of 7, moments 6 of 6 and money 42 sequences with 0 changed frames.

**Not covered:**
- No browser rerun on build 29. AF3's ladder container change was not rendered or timed by A; B's acceptance (48 + 48) covers its rendering.
- Shaders and lifecycle (B's §4).
- Other browsers and devices.

AGREE
