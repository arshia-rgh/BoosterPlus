# design-taste-frontend · Round 3 (final) responses (15 November 2026)

I answer each open point. Where I held the only differing value I say whether it matters. Every point where I held a lone value, I joined, except one, the hero fact line (R-032.2), where I narrowed my value. Each reason is written to stand alone for the owner.

| Item | Response | Value | Reason |
|---|---|---|---|
| Q1.1 | AGREE | **The two endpoints only**, loaded after `load` plus idle, never before LCP (uxpro), after the owner's side-by-side (unslop). I withdraw "every station". | It doesn't truly matter to me: at 72–88 px against 56 px stops, the size difference makes 3D ends beside 2D stops read as intentional, and it halves the asset cost. |
| Q1.2 | AGREE | **320 ms** (unslop, impeccable, threejs). | Within my own 280–320 ms range; one number is better. |
| Q2.1 | AGREE | **threejs:** no Skip button; plays only on the Full tier with a fine pointer; Light, Static, reduced motion and Save-Data show the ladder without the clip. | A one-shot clip under 4 s needs no skip control (it is shorter than the WCAG 5 s threshold). Gating to Full with a fine pointer keeps it off phones and weak devices, where it would only cost bytes. |
| Q2.2 | AGREE | **threejs (rounds 1–2 combined):** AV1 ≈ 4 Mbps plus H.264 ≈ 6 Mbps; caps AV1 ≤ 6 MB and H.264 ≤ 9 MB on desktop, ≤ 3 MB phone. | The bitrates and my caps are the same budget stated two ways; recording both makes the override testable. |
| Q3.1 | AGREE | **Amber hatched stretch plus an amber goal ring** (uxpro, impeccable). | It contains my hatched segment, and the ring marks the stop that must change. |
| Q3.2 | AGREE | **uxpro:** Continue *looks* disabled (`aria-disabled="true"`) but stays focusable; the reason is linked by `aria-describedby`; pressing it moves focus to the message. Its label text keeps ≥ 4.5:1 contrast even when dimmed. I withdraw "enabled". | Better than both of my earlier values: the visual tells sighted users it isn't ready, and focusability plus the described reason keep it accessible. A button that looks ready but doesn't advance surprises people. |
| Q3.3 | AGREE | **Endpoints only** (as Q1.1). | — |
| Q3.4 | AGREE | **impeccable:** 56 / 72 / 80 at ≥ 1024, with an 84 px minimum stop pitch and a track ≥ 760 px; 40 / 56 / 64 at 768. I withdraw 56 / 72 / 88. | It doesn't truly matter to me. Impeccable's value is the only one tied to a measured pitch and track width, which guarantees the stops never crowd. |
| Q3.5 | AMEND | Labels **"Your rank / Goal"** (impeccable), with uxpro's behaviour: a visible two-option radiogroup above the track that starts on "Your rank", switches to "Goal" automatically once the rank is chosen, announces the switch politely, and names the active mode on the track. | "Now" is ambiguous, especially for players reading English as a second language. "Your rank" says exactly what to pick. The behaviour is uxpro's and mine unchanged. |
| ID.1 | AGREE | **≤ 160×90** (unslop, taste, uxpro, threejs). Impeccable's 114×64 fits inside this cap; the hub may use 114×64. | — |
| ID.2 | AGREE | **Endpoints** (as Q1.1). | — |
| R-001.1 | AGREE | **≤ 160×90.** | — |
| R-004.1 | AGREE | **Green dot, `#4CC38A`, dot only** (impeccable's wording of the four-way value). | — |
| R-004.2 | AGREE | **Neutral** (unslop, uxpro, impeccable, threejs). I withdraw sky. | It doesn't truly matter to me: "ended" has no dot, so a neutral dot already separates "working" from "ended" without a fifth hue. |
| R-004.3 | AGREE | **Pill only in the record header, at most one per record; 14 px icons only on amber and rose** (uxpro, impeccable, unslop). I withdraw the amber pill in lists. | The overview's "Needs you" group already surfaces the visitor's actions, so the amber dot and word are enough in lists. |
| R-006.1 | AGREE | **No:** list "Updated …" meta is absolute (taste, uxpro, impeccable, threejs). | Lists are scanned and sorted by time; absolute values compare at a glance, relative ones don't. |
| R-013.1 | AGREE | **Yes:** a muted 13 px `--text-3` "Updated 2 min ago" beside the staff refresh icon (unslop, taste, impeccable). | Staff decide whether to act on a queue by how fresh it is; one quiet line tells them without making them press refresh to find out. |
| R-018.1 | AGREE | **threejs:** ≤ 60 KB per medallion, ≤ 130 KB before first render (the two endpoints), ≤ 600 KB if all ten are visited. | It is the precise form of the 450 KB figure and is testable per load stage. |
| R-020.1 | AGREE | **How buying works, then featured offers** (taste, uxpro, impeccable, threejs). | Visitors learn the process before seeing offers. Offers then read as the next step, not as an interruption. |
| R-020.2 | AGREE | **Yes:** one closing text line "More games coming: Dota 2, VALORANT…", shown only when placeholder games exist (unslop, impeccable). | It is honest, takes one line, and answers the "only one game?" question. |
| R-021.1 | AGREE | As Q2.1 and Q2.2. | — |
| R-032.1 | AGREE | **Yes:** the four services as a quiet text row in the hero (taste, uxpro, impeccable, threejs). | It keeps every service one click from the first screen without competing with the ladder. |
| R-032.2 | AMEND | Narrowed: show **"From USD {lowest active package price}"** (champagne, tabular, catalog data, hidden if absent) **only when the hero ladder cannot show a live estimate** (for example signed out, where the estimate endpoint refuses anonymous requests). When the estimate shows, no fact line. | It matters to me, moderately. A marketplace's first screen should state one concrete fact, and a real starting price is the most useful one. With the narrowing, it never duplicates the live estimate, so it only fills the gap the others' design leaves for signed-out visitors. |
| R-032.3 | AGREE | **unslop:** put both options to the owner: "Rank boosts, diamonds and accounts for Mobile Legends" and "Climb to the rank you want.", with the existing copy as the default until the owner's copy review. | The owner decides copy. Two concrete options plus the default is the most useful handover. |
| R-034.1 | AMEND | **Real product material only, where "real" includes an owner-commissioned render that depicts the actual item sold** (no scene, no character, no mood): the emblem pair (Boosting), the real or commissioned item render (Shop), a real listing screenshot frame (Accounts), a typographic News card. Text rows when none exists. Hover per uxpro: border jade 40%, art scale 1.03, 200 ms. | This bridges both sides: unslop and impeccable allow "a real item render", threejs and I allow approved commissioned images. The common rule is that the picture shows the thing being sold. |
| R-039.1 | AGREE | **≤ 160×90.** | — |
| R-039.2 | AGREE | **No** "Plan a climb" entry on the hub (unslop, taste, impeccable did not add one). | The Boosting card leads to the boosting list, whose top band already holds "Build a custom boost". A third entry on the hub duplicates it. |
| R-040.1 | AGREE | **Yes:** an idle, read-only 2D ladder in the band (unslop, taste, impeccable, threejs). | It shows what the custom configurator does before the click. |
| R-040.2 | AGREE | **≥ 1024** for three columns (2 at 768–1023, 1 below) (taste, uxpro, impeccable). | At 1024 the content width is about 960 px, giving three cards of about 300 px. That is enough for the 2D rank pair, title, three facts and price; waiting until 1280 leaves 1024 with two oversized cards. |
| R-041.1 | AGREE / AMEND | As Q3.1 to Q3.5. | — |
| R-042.1 | AGREE | **Amber hatched stretch plus an amber goal ring.** | As Q3.1. |
| R-042.2 | AGREE | **`aria-disabled="true"`, focusable, reason via `aria-describedby`** (uxpro, unslop). | As Q3.2. |
| R-061.1 | AGREE | **`aria-disabled`**, focusable, with the missing item named (uxpro, unslop). | Same rule as R-042.2, so Continue behaves identically on every viewport. |
| R-064.1 | AGREE | **uxpro: merge now** into one "Where you play" select grouped by region; submit both stored fields (region = the chosen server's parent).<br>**Verified 15 Nov on `taste.localhost:5301`:** the catalog response has a `server_region` rule of kind `linked_choices`, `link_mode: single_parent`, with 8 regions linked to 31 servers, so no catalog or API change is needed.<br>Keep an "Other / not listed" option, because the catalog's `location_review` pricing rule sends unlisted locations to manual review. I withdraw "label until the catalog edit". | The data already supports the merge, so asking the same thing twice is avoidable today. |
| R-066.1 | AGREE | **No:** cards stay typographic for diamond packs even when a render exists; a supplied render may appear on the item page beside the amount (unslop, uxpro, impeccable). | For diamonds the amount is the product; the tile states it directly. |
| R-073.1 | AGREE | **unslop:** yes, an article supplied with its own image shows it at the card aspect; no category covers ever. I withdraw "text-only cards" for that case. | An article's own image is real editorial material, not decoration. My concern was only manufactured covers for missing art. |
| R-075.1 | AGREE | **Yes:** the customer rail includes "next session" when one exists (taste, uxpro, impeccable, threejs); the booster rail is next session plus pay. | Customers with an active boost schedule play-together sessions; the next one is the most time-sensitive thing on their overview. |
| R-079.1 | AGREE | **No separate check animation** (impeccable, threejs). I withdraw the 200 ms scale. | It doesn't truly matter to me: the fill already is the moment, and a second motion on the same card adds nothing. |
| R-079.2 | AGREE | **unslop:** payment fills the "Paid" step-track segment like any order (the settled rule); completion is a plain status change with a static check, no fill. | It applies the settled payment rule consistently and keeps the fill moment for boosts, where the ladder gives it meaning. |

## Note for the record (not a reopening)

R-062 settled that region and server stay off the Goal step unless the estimate requires them. The catalog says they are needed:
- both fields have `stage: "estimate"` and `required: true`;
- the pricing rules include `location_review` (manual review for unlisted locations) and an `other_region` case.

So by the settled condition, "Where you play" belongs on the Goal step, as the single merged select from R-064.1. Recorded for the implementers.

## Objections to settled points

None.
