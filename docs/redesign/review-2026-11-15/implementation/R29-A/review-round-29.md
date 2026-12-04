# Round 29 · Implementer A on build 32 (27 November)

**AGREE carries over.** D10 changed the ladder that hosts the configurator's coins. The coins and the rank-up are unchanged on the shared build-32 servers.

**Identity:** 5301 and 5304 both serve `manifest-333072de` ([identity](run1/identity.txt)).

## Bytes against build 31

| Chunk | Build 32 |
| --- | --- |
| `medallion-BCHBYxqN.js` (coin scene), `medallion-slot-CTYV7VPk.js`, `moment-slot-B5191xlq.js` (AE11, P-3), `gate-DlIidsvh.js`, `portal-router-Bxn7dewP.js`, `rank-emblem-B4wlC1WV.js`, `medallion-B6yAm9V1.css`, `rank-emblem-90buZ-lY.css` | Same name: content-hashed, so byte-identical. |
| `portal` JS | New name (`CQFTRPHK`), but identical once import names are normalized, 781 B. |
| `rank-goal-fields-Cbqb5mLv.js` and `-CSDUv7-A.css` (the Rank Ladder) | Changed by D10. Same name and size (19,575 B) as A's tested D10 private build `b03ddda5`, so build 32 ships exactly the D10 that was verified (`R28-A/e2e-changes.md`). |

## Timing (coordinator's window, 21:13–21:16)

The configurator's endpoint coins sit on the ladder D10 changed, so they were checked.

| Check | Result |
| --- | --- |
| BT-10b acceptance on 5301 ([acceptance.json](run1/coins/acceptance.json)) | **PASS, 0 failures.**<br>• **Configurator, Epic → Legend → goal Mythic:** the goal coin turns once in 335 ms on its own clock (≤ 360). First draw 55 ms after the click, longest frame gap 19 ms, the current coin drew 0 times.<br>• **First load:** no turn (0 extra draws per endpoint); the coin chunk was requested at 204 ms, after load (106) and LCP (120).<br>• **Package page:** 2 coins ready, in the read-only rows.<br>• **Context loss:** 0 pixels changed and the emblems shown.<br>• **Overlay:** 0.004% of pixels changed, ΔE ≤ 1.<br>• **Lighter tiers:** draw nothing at 390, at 768, under reduced motion (device and setting), with Save-Data and with forced colours. The Light tier fetches only the gate. |
| P-3/P-1 probe on 5304 and 5301 ([p13.log](run1/p13.log)) | **7 of 7.**<br>• **P-3 at 1440:** turn 336 ms, starting on the same frame as seen; the fill starts 14 ms earlier, in the same frame; still by 650 ms; one flag; faces 42 KB.<br>• **Reload:** no canvas and no scene chunk.<br>• **768, 390 and reduced motion:** no canvas and no hold.<br>• **P-1 hero coins:** exactly over their boxes, turning in 350 ms (1440) and 343 ms (1024). |

**Not covered:**
- other browsers and devices;
- the moments and money probes on build 32. moment-slot is byte-identical and AE11 is unchanged since build 28, so they weren't rerun.

AGREE
