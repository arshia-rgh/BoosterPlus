# ui-ux-pro-max: round 3 responses (final round)

One row per open point. Where I held the only differing value, I say whether it matters; if not, I join. Judged through ui-ux-pro-max.

| Item | AGREE / OBJECT / AMEND | Value | Reason |
|---|---|---|---|
| Q1.1 | AGREE | The two endpoints only (unslop, uxpro, impeccable, threejs), loaded lazily on the Full tier, after `load` plus idle on the home page. | Two medallions carry the signature without ten canvases' cost on the LCP page. |
| Q1.2 | AGREE | 320 ms (unslop, impeccable, threejs). | My 300 ms doesn't matter; 320 ms is just as responsive and the others agree on it. |
| Q2.1 | AMEND | No Skip button. The clip plays only on the Full tier with a fine pointer (threejs). Any pointer-down, key press or wheel event ends it at once on its final frame, the live ladder layout. | At ≤ 4 s no pause or Skip is required (WCAG 2.2.2), but motion must always be interruptible. Ending on the ladder means interrupting loses nothing. |
| Q2.2 | AMEND | Caps govern: AV1 ≤ 6 MB and H.264 ≤ 9 MB for the 12 s 1920×1080 cut; ≤ 3 MB for the 720×1280 phone cut (taste, threejs). Target bitrates are lowered to fit the caps: AV1 ≈ 3.4 Mbps and H.264 ≈ 5.6 Mbps (phone H.264 ≈ 1.8 Mbps), keyframe every 6. | My measurements put 4 / 6 Mbps at ≈ 7.0 MB AV1 and ≈ 9.6 MB H.264 for 12 s (scaled from 8.15 / 11.2 MB for 14 s), which breaks the agreed caps. The caps must win, so the bitrates must drop. |
| Q3.1 | AGREE | An amber hatched stretch (45°) plus an amber ring on the goal stop (uxpro, impeccable; it contains taste's and threejs's hatched segment). | The hatch is the non-colour cue for the invalid stretch, and the ring marks which end must change. A ring alone (unslop) carries the meaning by colour and position only. |
| Q3.2 | AGREE | Enabled (taste, impeccable, threejs). Pressing it does not advance and moves focus to the message (settled). | It doesn't matter to me. My `aria-disabled` aim was focusability and a stated reason, and an enabled button with the settled focus behaviour gives both. It also matches R-044. |
| Q3.3 | AGREE | Endpoints only (unslop, uxpro, impeccable, threejs). | As Q1.1. |
| Q3.4 | AMEND | Impeccable's values at ≥ 1024: stops 56, current 72, goal 80 px, minimum stop pitch 84 px, track ≥ 760 px. At 768: 40 / 56 / 64 px. Every stop keeps a hit area of at least 44×44 px, so 40 px stops get invisible padding. | 88 px vs 80 px doesn't matter to me. The pitch and track minimums are what keep ten stops legible. The 44 px hit area keeps the tablet size usable for touch. |
| Q3.5 | AGREE | "Now / Goal", a visible two-option radiogroup above the track that starts on Now, switches to Goal automatically once current is set, announces the change politely, and names the mode on the track (taste and uxpro wording). | Short labels fit above the track, and the automatic switch removes the mode error. |
| ID.1 | AGREE | ≤ 160×90 (unslop, taste, uxpro, threejs). | It matches closed R-037's 160×90 thumbnail in the directory rows; one size for one asset. |
| ID.2 | AGREE | Endpoints only. | As Q3.3. |
| R-001.1 | AGREE | ≤ 160×90. | As ID.1. |
| R-004.1 | AGREE | Green `#4CC38A`, dot only, never a fill, pill, text or button (impeccable; unslop, taste, uxpro). | A green dot gives quiet confirmation without competing with jade actions. |
| R-004.2 | AGREE | Neutral (unslop, uxpro, impeccable, threejs). | Fewer hues keep amber and rose loud. |
| R-004.3 | AGREE | A pill only in the record header, at most one per record; 14 px icons only on amber and rose (impeccable, unslop, uxpro). | Icons where action is needed, so meaning never rests on colour alone. |
| R-006.1 | AGREE | No: list "Updated …" meta is absolute (taste, uxpro, impeccable, threejs). | Lists are records; relative time belongs in feeds and "Latest update". |
| R-013.1 | AGREE | Yes, on staff queues only: a muted 13 px "Updated 2 min ago" in `--text-3` beside the refresh icon (unslop, taste, impeccable). | I withdrew the line for customer pages, where refresh is automatic. On a staff queue with a manual refresh icon, staff do need to know how stale the list is. |
| R-018.1 | AMEND | ≤ 45 KB per medallion, ≤ 130 KB before first render (the two endpoints plus lighting), ≤ 450 KB in total if all ten ranks are visited. | This merges threejs's per-asset and first-render split (which governs perceived speed) with the 450 KB total the other four set. 10 × 45 KB fits it. |
| R-020.1 | AGREE | How buying works, then featured offers (taste, uxpro, impeccable, threejs). | Explain before offering. |
| R-020.2 | AGREE | Yes, a closing "More games coming: …" line (unslop, impeccable). | It's honest information in one line, and it's already in the current FAQ area. |
| R-021.1 | AMEND | As my Q2.1 and Q2.2 rows: no Skip button, Full tier and fine pointer, any input ends the clip on its final frame; caps AV1 ≤ 6 MB, H.264 ≤ 9 MB, phone ≤ 3 MB, with bitrates lowered to ≈ 3.4 Mbps AV1 and ≈ 5.6 Mbps H.264 (≈ 1.8 Mbps phone). | Same reasons as Q2. |
| R-032.1 | AGREE | Yes, the four services as a quiet text row in the hero (taste, uxpro, impeccable, threejs). | Every service is one tap from the first screen. |
| R-032.2 | AGREE | No fact line (unslop, uxpro, impeccable, threejs). | The ladder's live estimate is the one price on the hero. |
| R-032.3 | AGREE | Put "Rank boosts, diamonds and accounts for Mobile Legends" to the owner (taste, impeccable), with the current copy as the alternative. | It names all three services plainly. Keeping the current copy as the alternative preserves my earlier position for the owner's review. |
| R-034.1 | AGREE | Real material only: the emblem pair, a real item render, a real listing screenshot frame and a typographic News card (unslop, impeccable). | It doesn't matter to me. Real material is product-true and needs no commissioned asset pipeline, which fits "no scenery" better. |
| R-039.1 | AGREE | ≤ 160×90. | As ID.1. |
| R-039.2 | AGREE | No separate "Plan a climb" entry. I withdraw it. | The hub's Boosting card already leads to the climb; a second entry duplicates it. |
| R-040.1 | AMEND | Yes, a static read-only 2D ladder showing all ten ranks, **with no endpoints selected and no default climb**. | That answers my only concern (a climb nobody chose) while keeping the four reviewers' idle ladder. |
| R-040.2 | AGREE | ≥ 1024 (2 at 768–1023) (taste, uxpro, impeccable). | At 1024 three cards still get about 280 px each, enough for the rank pair, title and price. |
| R-041.1 | AGREE | As my Q3.1–Q3.5 rows. | |
| R-042.1 | AGREE | An amber hatched stretch plus an amber goal ring. | As Q3.1. |
| R-042.2 | AGREE | Enabled. | As Q3.2. |
| R-061.1 | AGREE | Enabled (taste, impeccable, threejs); pressing it focuses the first missing group (settled). | As Q3.2: same behaviour on phone and desktop. |
| R-064.1 | AGREE | Label "Region" and "Usual server" separately until staff edit the catalog (unslop, taste, impeccable, threejs). | It doesn't matter enough to me: labelling is the safe default whether or not the real catalog links every server to a region. |
| R-066.1 | AGREE | No, cards stay typographic (unslop, taste, uxpro, impeccable). | For diamonds the amount is the product. |
| R-073.1 | AGREE | Yes, an article supplied with its own image shows it at the card aspect (unslop). | I change my value: an article's own image is real material, consistent with R-034.1. What I opposed was placeholder and category covers, which stay out. |
| R-075.1 | AGREE | Yes, "next session" in the customer rail, only when one exists (taste, uxpro, impeccable, threejs). | A booked session is the most time-critical thing a boost customer has. |
| R-079.1 | AGREE | No separate check animation; the check appears static when the fill ends (impeccable, threejs). | It doesn't matter to me; the fill already shows the cause and effect, so one motion is enough. |
| R-079.2 | AMEND | Payment fills the step-track "Paid" segment over 320 ms like every order (unslop, impeccable). Completion is a plain status change with a static check and no fill (taste, threejs). | This merges the four answers: the payment rule is already settled for all orders, and shop and account orders have no climb to fill. |

## Objections to items already agreed

None.
