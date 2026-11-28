# Round 24 · Implementer A on build 27 (26 November)

**AGREE on A's parts, checked on the real build: P-3, P-1, both order moments and money.**

Everything ran read-only on the shared servers in the coordinator's GPU windows:
- run 1, 08:53–09:00;
- moments rerun, 09:21.

No server was restarted and no source was edited. The only file changed is the probe copy in `R24-A/`.

**Identity.** 5301 and 5304 both serve `manifest-a6eb4217`. Its SHA-256 matches `frontend/build` ([identity](R24-A/run1/identity.jsonl)).

## Part 1 (A's items)

| Item | Result |
| --- | --- |
| **P-3 rank-up** on 5304, completed order at 1440, first view ([p13](R24-A/run1/p13.log)) | **PASS.** One canvas inside `.rank-up-coin` (160 px box), lying exactly over the emblem. The turn takes 338 ms and starts on the same frame as `data-moment-seen`; the fill starts 12 ms earlier, in the same frame. The hold before seen is 103 ms. Nothing is running at 650 ms and the canvas is still. One flag is written and the label reads "Mythic ★0". Faces: Legend 20,824 B and Mythic 21,242 B, 42,066 B in all. |
| P-3 reload, 768, 390, reduced motion | **PASS.** The reload shows no canvas, no fill, no `data-moment-play` and no scene chunk. At 768, at 390 and with reduced motion at 1440 there is no canvas, no loading hold, and no face download; the 2D emblem shows. |
| **P-1 hero coins** on 5301 | **PASS.** At 1440, 2 canvases (128 and 160 px) sit exactly over the pair's boxes. The first view downloads one face (20,824 B), and a goal change turns the goal coin once in 350 ms. At 1024 the canvases are 96 and 120 px, with no face files, and the turn takes 344 ms. |
| **Order moments** on 5304 ([run 2](R24-A/run2/moments/result.json)) | **PASS 6 of 6:** payment and completed, each with motion on, device-reduced and app-reduced. The fill takes 320 ms for payment and 600 ms for completed, or 0.01 ms when reduced. One flag is written, and the moment doesn't replay on reload. The payment band stays above the tab bar (bottom 779 at 390 × 844). Exactly one canvas, the rank-up coin, appears in completed/default; there are none elsewhere. |
| **Money** (`check-scene-money.mjs`) on 5301 and 5304 | **PASS.** 42 captured sequences, all with 0 changed money frames. On 5304 this was with the completed moment playing. |
| Jade, champagne, motion | Nothing new from A. The coins carry no champagne and the rank-up stays under 600 ms. Reduced motion gives a still image, and each moment plays once. |

A didn't check AC1–AC5, AD1, DP1, DP2, the F-items, P-2 and P-4 to P-6: the reviewers and B check those.

**Failure kept.** Run 1's moments check failed 5 of 6 ([log](R24-A/run1/moments.log)). The completed/default case stopped at the probe's build-25 rule that an order page has no canvas. P-3 now correctly adds one canvas there. The probe now allows a canvas only inside `.rank-up-coin`, and only for that case. Run 2 reran all six cases.

## Part 2

No regressions and nothing new in A's area. Still open from `R23-A.md` §6: over the portal, the coin's dark plate reads as a disc. That is a look note for the art director, not a fault.

**Not covered:**
- the rank-up timed at 1024;
- the hold for lighter tiers on desktop;
- shaders and lifecycle on build 27 (B's §4);
- other browsers and physical devices.

AGREE
