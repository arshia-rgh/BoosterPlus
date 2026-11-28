# Impeccable: round 3 responses (final, 15 November 2026)

This round I converge wherever my value was a preference, not a principle.

I hold a differing value on only two points:
- **Q3.1 / R-042.1:** stretch plus ring.
- **R-020.2:** the "More games coming" line.

Both reasons are stated below.

**Verified this round (R-064.1):** the catalog already links servers to regions. In `env/mock-api/data/mlbb-configuration.json`, `configuration.services[0].rules[2]` has `link_mode: "single_parent"`, with each region option as parent of its server options. A merged "Where you play" select grouped by region is therefore frontend-only, and I move to uxpro's value.

| Item | Response | Value | Reason |
|---|---|---|---|
| Q1.1 | AGREE | The two endpoints only, loaded after `load` plus idle, never before LCP (uxpro's gating). Unslop's owner side-by-side is fine as the approval step. | The endpoints carry the climb's data. Loading after LCP keeps the 3D from costing the first paint. |
| Q1.2 | AGREE | 320 ms (unslop, impeccable, threejs). | Long enough to read the fill's direction, short enough to feel like feedback. |
| Q2.1 | AGREE | No Skip button; Full tier and fine pointer only (threejs). | A ≤ 4 s one-shot doesn't need Skip under WCAG 2.2.2. Tier and pointer gating keep it off phones and weak devices. My Skip button was a preference, so I join. |
| Q2.2 | AGREE | AV1 ≈ 4 Mbps plus H.264 ≈ 6 Mbps. Caps: AV1 ≤ 6 MB and H.264 ≤ 9 MB desktop, ≤ 3 MB phone (taste and threejs). | Bitrates plus hard caps make the override spec testable. |
| Q3.1 | AGREE | An amber hatched stretch plus an amber ring on the goal stop (uxpro, impeccable). **This matters to me.** | The hatch alone doesn't show which stop is the chosen goal, and the ring alone doesn't show which ranks are in the wrong direction. Together they explain the error at a glance, without reading the message. |
| Q3.2 | AGREE | `aria-disabled="true"`, still focusable, reason linked by `aria-describedby`. Pressing it moves focus to the message (uxpro, unslop). I move here from "enabled". | It looks unavailable, so the visitor isn't invited to press a step that can't succeed. It stays focusable and announces its reason, which avoids the accessibility cost of a native `disabled`. |
| Q3.3 | AGREE | Endpoints only (unslop, uxpro, impeccable, threejs). | Same as Q1.1. Ten medallions would turn the ladder into ornament. |
| Q3.4 | AGREE | 48 / 64 / 72 at ≥ 1024; 40 / 52 / 56 at 768 (unslop and threejs). Add one rule: stop pitch ≥ goal size + 8 px (≥ 80 px at ≥ 1024), so the enlarged goal never overlaps a neighbour. | My 56/72/80 was a preference. The no-overlap pitch rule is the part that matters, and it fits these sizes. |
| Q3.5 | AGREE | "Now / Goal" as a visible two-option radiogroup above the track. It starts on Now, switches to Goal automatically after the first pick and announces the switch (uxpro's full behaviour). | Shorter labels, and the automatic switch saves a step. My "Your rank" was wording only. |
| ID.1 | AGREE | ≤ 160×90 (unslop, taste, uxpro, threejs). | A maximum box is simpler to implement than my fixed 114×64. The difference doesn't matter. |
| ID.2 | AGREE | Endpoints only. | As Q3.3. |
| R-001.1 | AGREE | ≤ 160×90. | As ID.1. |
| R-004.1 | AGREE | A green dot for done (unslop, taste, uxpro), with my guard: green only as a dot, never a fill, pill, text colour or button. | Done is worth scanning for in staff lists. The guard keeps green from being confused with jade, which means action. |
| R-004.2 | AGREE | Neutral (unslop, uxpro, impeccable, threejs). | No extra hue is needed for the normal state. |
| R-004.3 | AGREE | A pill only in the record header, at most one per record; icons only on amber and rose (unslop, impeccable). No amber pill in lists. | In lists, the dot plus the word already carries "your move"; a list pill is the visual weight the settled rule removed. |
| R-006.1 | AGREE | No relative time in list "Updated …" meta (taste, uxpro, impeccable, threejs). | Lists are compared row by row, and absolute times compare. |
| R-013.1 | AGREE | Yes: a muted 13 px `--text-3` "Updated 2 min ago" beside the staff-queue refresh icon (unslop, taste, impeccable). | Staff decide whether to refresh based on how old the queue is. The timestamp is what makes the manual control meaningful. |
| R-018.1 | AGREE | Threejs's breakdown: ≤ 60 KB per medallion, ≤ 130 KB before first render (the two endpoints), ≤ 600 KB if all ten are visited. | It is stricter where it matters (first render) and testable per asset; a single 450 KB figure is not. |
| R-020.1 | AGREE | How buying works, then featured offers (taste, uxpro, impeccable, threejs). | Explain how buying works before showing what to buy. |
| R-020.2 | AGREE | Yes: one closing line, "More games coming: …", from catalog data (unslop, impeccable). **Minor; I would accept its absence.** | It is real information about the catalog in a single quiet line. Customers of other games learn that the site plans to serve them. |
| R-021.1 | AGREE | As Q2.1 and Q2.2. | Same questions. |
| R-032.1 | AGREE | Yes: the four services as a quiet text row in the hero (taste, uxpro, impeccable, threejs). | It keeps every path one click from the first screen without competing with the ladder. |
| R-032.2 | AGREE | No fact line (unslop, uxpro, impeccable, threejs). | The ladder already shows the real estimate; a second price in the hero would confuse. |
| R-032.3 | AGREE | Put "Rank boosts, diamonds and accounts for Mobile Legends" to the owner as the recommended h1 (taste, impeccable), with the current copy as the alternative. | It names exactly what is sold and to whom, which serves visitors and search better than a slogan. |
| R-034.1 | AMEND | **Product-true renders only, if the owner approves them.** The object the customer buys may be rendered: a diamond pile, a pass card, an emblem pair, a generic profile frame. No scenes, characters or backdrops. Text-led rows with a real figure when no approved render exists. This merges unslop's and my "real material" with taste, uxpro and threejs's "approved product images". | The line I care about is "the thing you buy" versus "a scene". A commissioned render of a real product is honest; commissioned door art is decoration. |
| R-039.1 | AGREE | ≤ 160×90. | As ID.1. |
| R-039.2 | OBJECT | No separate "Plan a climb" entry under the hub intro. | The Boosting service card is the entry to the climb. A second link to the same place, one row above it, duplicates navigation. |
| R-040.1 | AGREE | Yes: an idle, read-only 2D ladder in the band (unslop, taste, impeccable, threejs). | It previews the custom path with no pointer-driven motion. |
| R-040.2 | AGREE | Three columns from ≥ 1024, two at 768–1023 (taste, uxpro, impeccable). | At 1024 the content width (≈ 960 px) fits three cards of about 300 px, enough for the rank pair, title, three scope facts and price. |
| R-041.1 | AGREE | As Q3.1–Q3.5. | Same questions. |
| R-042.1 | AGREE | As Q3.1: amber hatched stretch plus amber goal ring. | As Q3.1. |
| R-042.2 | AGREE | As Q3.2: `aria-disabled="true"`, focusable, reason via `aria-describedby`. | As Q3.2. |
| R-061.1 | AGREE | `aria-disabled="true"`, focusable, with the missing item named (uxpro, unslop). | Consistent with Q3.2. |
| R-064.1 | AGREE | Merge now into one "Where you play" select grouped by region (uxpro). Picking a server sets its parent region from the existing `single_parent` link rule; no catalog or API change. | Verified in the catalog data above. The interim labels are unnecessary. |
| R-066.1 | AGREE | No: cards stay typographic; a supplied render may appear on the item page beside the amount (unslop, taste, uxpro, impeccable). | At card size the numeral tells 55 from 275; a render of a pile doesn't. |
| R-073.1 | AGREE | Yes: an article supplied with its own image shows it at the card aspect; text-led otherwise (unslop). | An article's own image is real content about that article, unlike the category covers we removed. |
| R-075.1 | AGREE | Yes: "Next session" in the customer rail, only when one exists (taste, uxpro, impeccable, threejs). | Play-together customers have scheduled sessions, and that is the most time-sensitive fact they have. |
| R-079.1 | AGREE | The check icon appears at the end of the fill, opacity 0 → 1 over 160 ms (unslop). I move from "no separate animation". | It marks completion without adding a second movement on top of the fill. |
| R-079.2 | AGREE | Shop and account orders: the step-track fill on payment, then a plain status change on completion (unslop). | It is consistent with the boost order's payment moment, and there is no ladder to fill for an item or account. |

**Counts:** 39 points answered: 37 AGREE, 1 AMEND (R-034.1), 1 OBJECT (R-039.2).
