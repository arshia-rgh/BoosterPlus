# threejs: round 1 answers (15 November 2026)

Judged through the `threejs-*` skills (scene, animation, html, interaction, accessibility, performance, assets), now with the other four positions in front of me. Where another position is better I say so and change my own; where I hold, I give the reason. Items outside 3D and motion are answered on usability and consistency grounds, and say so.

**Changes of mind in this round** (summarised; details in the rows):
- 3D medallions become a **Full-tier-only progressive enhancement** (not Light), and if the 3D medallion asset (threejs A-01) is declined there is **no 3D at all**: I withdraw my "disc with the 2D art" fallback, because a flat sprite on a disc does not justify loading three.js.
- I adopt **impeccable's** invalid-goal handling (keep the goal, mark it invalid, one-tap fix) over my own "clear it".
- I adopt the **ladder-as-picker** model (uxpro, impeccable) and drop my "radio cards stay beside the ladder". My own 360 px sticky column cannot fit ten ≥ 44 px stations, so my layout failed my own target-size rule.
- I withdraw **drag** on the ladder.
- I accept a **real estimate on the home ladder** when the existing endpoint returns one signed out; none otherwise.
- I remove the **footer Animated scenes control**.
- I accept providing **one override spec** for scroll video, so the owner can decide with numbers.

| Item | AGREE / OBJECT / AMEND | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | Merged position. (1) **No scroll-linked content anywhere**: object to taste's pinned 300 svh story. (2) **Ladder-led hero** (uxpro, impeccable, threejs): headline, one sentence, primary "Build your climb", the interactive Rank Ladder as the hero object, preset Epic V → Legend V; services as a quiet list. (3) A price appears only if the existing estimate endpoint answers signed out (impeccable's condition); never hard-coded, never a catalog "from" figure presented as the visitor's price. (4) **3D on the home page = the ladder's medallions on the Full tier only** (≥ 1024, fine pointer, WebGL 2), as a progressive enhancement over a complete 2D ladder; Light and Static get the identical 2D ladder. If asset A-01 (3D medallions) is declined: no 3D on the home page, the 2D ladder alone. (5) No h1 entrance animation (agree uxpro R-033); the only authored moment is the ladder filling once on first view, ≤ 600 ms (impeccable), skipped under reduced motion. | A pinned scroll section reproduces the defects we all measured in the current story: text and picture out of step, a reader forced to scrub, ~3 screens of scroll for three facts. A picture-led hero (unslop, taste) puts scenery first again, and every scenery proposal still needs a new commissioned painting with the same "generic fantasy" risk. The ladder is the only hero subject that is the product and shows the visitor's own climb. 3D on phones adds GPU and bytes for 64–72 px medallions where a lit rim is invisible, so Full only. |
| Q2 | AMEND | (1) **Agreed core:** no scroll-scrubbed video, image sequence or video + overlay for the story. (2) **Size is a secondary reason, content is the deciding one** (moving towards impeccable): with HEVC/AV1 at a keyframe every ~8 frames a 10–12 s clip can land at 3–8 MB, but HEVC is not decodable in Firefox on most platforms and AV1 is not in older Safari, so a real deployment ships two encodes; my H.264 VideoToolbox numbers (9.3 MB at 6 Mbps GOP 10) are the honest cross-browser figure. (3) **Optional clip = one-shot, not a loop** (unslop, taste, impeccable, threejs): ≤ 4 s, plays once per session in the hero, muted, ends on a frame identical to the live ladder layout, poster for reduced motion and Save-Data. (4) **One override spec** for the owner, merged from unslop A-03b, taste A7 and uxpro A8: ≤ 12 s, 1920×1080 desktop and 720×1280 phone, AV1 ≈ 4 Mbps + H.264 ≈ 6 Mbps fallback, keyframe every 6 frames at 30 fps, poster first, scrub via `currentTime` on a rAF-throttled scroll handler, never carries prices, ranks or names; budget ≈ 6 MB AV1 / 9 MB H.264 desktop, ≤ 3 MB phone. | A loop is ambient motion beside the primary action and needs a pause control for nothing. Giving the owner one concrete override spec is more useful than refusing; the spec makes the cost explicit. |
| Q3 | AMEND | Merged spec for the Rank Ladder. **3D:** medallions on Full only as a progressive enhancement (see Q1); nothing else 3D. **Invalid goal:** adopt impeccable (keep the goal, mark the stretch invalid in amber, inline "Your goal must be above Mythical Glory." with a "Set goal to …" button, Continue disabled with the reason, invalid values excluded from the summary), plus a polite live-region announcement. **Picker model:** ladder-as-picker (uxpro, impeccable): ten stations are a radiogroup with roving tabindex and an "Editing: You are / Goal" switch; the two 10-card grids are removed; compact division and star steppers sit under the ladder with unique names (R-054) and visible ranges. **Layout:** impeccable's rising arc at ≥ 1024 inside the sticky "Your goal" card (`top: 88px`), stations 56 px, current 72, goal 88; horizontal at 768; phone 2×5 grid of 64 px emblem buttons plus a sticky mini summary. **Drag:** none (withdraw mine). **Motion:** fill 320 ms and goal medallion 180° turn 360 ms, one curve shared with the identity; instant under reduced motion; no camera, ever. **2D fallback:** identical boxes and positions, so the 3D swap moves nothing. | My own sticky 360 px column could not hold ten 44 px stations, so ladder-as-picker inside a sticky card is the layout that satisfies target size and co-location at once. Keeping an invalid goal is reversible (lowering the current rank again makes it valid) and loses nothing; clearing silently destroys input even when announced. Drag on touch fights page scroll and adds nothing once every station is tappable. |
| ID | AMEND | **Evolve.** Keep ground, jade for actions and selection, champagne for money, Playora Sans and Geist Mono. **Font name settled:** `app/ui/tokens.css` states Playora Sans is a renamed Latin subset of Mona Sans (SIL OFL), weights 400–600 only; uxpro's width-axis-125 display style needs a new subset build including the `wdth` axis, or must be dropped. **Scenery:** none as decoration (impeccable, threejs); the game's own licensed key art may appear only as game identity on `/games` and the hub at thumbnail or header-band size, never as the home hero. **3D role:** the rank medallion on the Full tier only. **Motion:** no scroll-linked motion, no loops, no text entrances; hover 120–160 ms, value changes 320 ms; one curve `cubic-bezier(0.16, 1, 0.3, 1)` (adopting impeccable's, so the ladder and identity share it). **Status colour:** see R-004. | One subject (the climb) and no decorative scenery is the only option that cannot drift back into the current problem. Licensed game art is product information (which game this is), not decoration. |
| R-001 | AMEND | No decorative scenery anywhere (threejs, impeccable). Licensed game key art only as game identity on `/games` and the hub (thumbnail or a ≤ 240 px header band), never the home hero, sign-in or order pages. Object to the night-mountain painting (unslop) and the commissioned champion key art (taste) as hero decoration. | Both proposals commission new fantasy paintings, which is the failure being fixed; the ladder is the hero. |
| R-002 | AGREE | Unslop: no jade rim on pictures. | Jade must mean action or selection. |
| R-003 | AGREE | Unslop's radius and spacing set. | Outside 3D; consistent and simple. |
| R-004 | AMEND | Text label plus an 8 px dot (unslop's form), four meanings: amber `your move`, neutral `PLAYORA is working` (not jade, not blue), green `done`, rose `failed`; ended = muted text, no dot. Icons only on amber and rose. | Jade for "working" (unslop) dilutes the action colour; a fourth hue (uxpro's blue) adds a colour with no meaning beyond "not you". Outside my focus; answered for consistency with the identity. |
| R-005 | AGREE | Uxpro. | Links must look like links. |
| R-006 | AMEND | Unslop's format ("15 Nov, 09:12"; year when not current); relative time only under 24 h in activity feeds, with the absolute value in `title` and `aria-label`; no seconds; no weekday; zone shown once per page and only when it differs from the viewer's (impeccable). | Merges the three; outside my focus. |
| R-010 | AMEND | Staff and customer sign-in: no art (unslop). Card **top-aligned** (impeccable, `margin-top: clamp(48px, 12vh, 120px)`) so error lines grow downward; consent above the button (all). | No scenery; a centred card that moves when an error appears caused a missed click. |
| R-012 | AGREE | Uxpro. | Clear hierarchy. |
| R-013 | AGREE | Unslop. | Refresh on focus is the norm. |
| R-014 | AGREE | Taste, 32 px. | Data screens need the height. |
| R-015 | AGREE | Taste. | — |
| R-018 | AMEND | (1) **Remove** scene-story, scene-portal, scene-item, scene-moment, dioramas, effects, painted route, depth layers, all posters (as before). (2) **Keep the renderer host and Stage lazy mount only if A-01 is approved**; then load three.js only on the home hero, configurator and package page, Full tier, when the stage is within one viewport. Budget: ≤ 130 KB gz JS (tree-shaken: `WebGLRenderer`, `PerspectiveCamera`, `PMREMGenerator`, `RoomEnvironment`, `GLTFLoader` + meshopt; no KTX2/Basis wasm, textures as WebP), ≤ 450 KB medallion assets, lazy beyond the two endpoints. (3) If A-01 is declined, **remove three.js from the storefront** (uxpro, unslop). (4) **Remove the footer Animated scenes control** (unslop); honour the OS reduced-motion setting, plus one "Reduce motion" switch in Preferences. (5) **HDR (impeccable AS-02):** start with `RoomEnvironment` (0 bytes); commission or ship the ≈ 40 KB prefiltered HDR only if the rendered medallions look flat in review. | Three.js is only justified by the one object that uses real lighting. A footer switch for "scenes" makes no sense once there are no scenes. For a 72–112 px medallion the room environment gives a convincing rim highlight; an HDR is a tuning step, not a prerequisite. |
| R-019 | AGREE | Keep: no 3D in the staff apps. | My finding; unchanged. |
| R-020 | AMEND | As Q1. Page order: hero (ladder-led), service rows with product images where approved (text rows otherwise), How buying works, featured offers, sell, reviews, FAQ. | See Q1. |
| R-021 | AMEND | As Q2. | See Q2. |
| R-022 | AGREE | Remove with R-020. | — |
| R-025 | AGREE | Removed with R-020 and R-041. | — |
| R-026 | AGREE | Moot for the stage; fix `scroll-margin-top` and the wallet re-render separately. | Those two are real independent faults. |
| R-028 | AGREE | Removed with R-020. | — |
| R-029 | AGREE | The 2D ladder is the reduced state; no separate poster. | Matches my "identical fallback" rule. |
| R-031 | AGREE | Moot (posters removed). | — |
| R-032 | AMEND | Ladder-led hero (Q1); primary "Build your climb" (unslop's wording) because it names the outcome; services as a quiet 2×2 list; no picture behind the hero. At 768 the ladder stacks under the h1 (h1 three lines max, uxpro); at 390 h1 first, then the compact ladder. | See Q1. |
| R-033 | AGREE | Uxpro: no text fade; object to the text entrances in unslop §2 and taste §1. | The h1 is the LCP element; hiding it to animate it delays the page's message. |
| R-034 | AMEND | Remove the swap (all). Hub service cards: product imagery (A-05) where approved; until then unslop's text rows with real counts or starting prices; never the current violet art (taste's keep). | Product truth; violet breaks the palette. |
| R-036 | AGREE | Unslop. | — |
| R-037 | AGREE | Unslop. | — |
| R-038 | AGREE | Unslop. | — |
| R-039 | AMEND | No repeated home art on the hub; licensed game key art as a header band ≤ 240 px or a thumbnail only (not full-bleed); whole-card links (uxpro). | Game identity yes, scenery no. |
| R-040 | AGREE | Uxpro and impeccable: remove the aside; keep the card rank pairs. (Withdraw my hover-following ladder.) | Once the configurator ladder is the picker, the list needs no second preview; the card pairs already state each climb. |
| R-041 | AMEND | As Q3. | See Q3. |
| R-042 | AGREE | **Impeccable:** keep the goal, mark it invalid, one-tap fix, Continue disabled with reason; add a polite live-region message. (Changes my THREEJS-013 position.) | Reversible, no lost input. |
| R-044 | AGREE | Unslop. | — |
| R-045 | AGREE | Taste: live estimate on the Goal step, 400 ms debounce, API value only. | — |
| R-046 | AGREE | Impeccable: the whole "Your goal" card sticky, ladder-as-picker inside it. (Withdraw my sticky summary column.) | Fits ≥ 44 px stations and keeps picture and picker together. |
| R-052 | AGREE | Fix; moot with ladder-as-picker: in "Goal" mode the current station is not a goal button; in "You are" mode it sets the current rank. | My finding; the redesign removes the cause. |
| R-054 | AGREE | Impeccable. | Accessibility. |
| R-061 | AMEND | Phone: one sticky bottom bar present from the start (impeccable), showing "Choose your current rank and goal" with Continue **disabled with the reason** until the goal is valid, then the climb and the API estimate; goal card `scroll-margin-bottom: 96px`. No separate sticky ladder bar (withdraw mine; the 2×5 grid is the picker). | A bar that appears later moves the Continue position; disabled-with-reason keeps it stable and honest. |
| R-062 | AMEND | Goal step = ladder, divisions, stars and **play mode** (uxpro), plus any field the estimate endpoint requires; everything else on Details. One Continue; remove "Price & selections". | Play mode changes the price, so the Goal-step estimate needs it. |
| R-064 | AGREE | Impeccable. | — |
| R-065 | AGREE | Uxpro. | — |
| R-066 | AMEND | Diamond tiles: pre-rendered tier images where approved (taste A3 / threejs A-03 / impeccable AS-07 are the same asset); the typographic amount tile is the designed fallback (impeccable, unslop), never an empty tile or the "P" logo. Remove the supplier-quantity line from cards regardless of fixture. | Both positions are compatible: render when available, typography when not. |
| R-069 | AGREE | Impeccable. | Champagne is money only. |
| R-070 | AGREE | Typographic fallback with the rank emblem; never shared key art. | — |
| R-072 | AGREE | Taste: keep. | — |
| R-073 | AGREE | Unslop and impeccable: text-led cards. Object to generated category covers (taste). | No decorative imagery. |
| R-074 | AMEND | Taste's two-column Paying / Safety / Refunds rows, without the reused pinned story (none exists under Q1). | Consistency with Q1. |
| R-075 | AGREE | Unslop. | Outside my focus; unslop and taste agree in direction. |
| R-079 | AMEND | Merge impeccable with threejs: payment = the status panel's step track fills "Paid" over 320 ms at the top of the record (the amount beside it never moves); boost completed = the order's Rank Ladder (read-only, header) fills over 600 ms with the goal medallion's 360 ms turn on the Full tier; shop and account orders = no moment. Played flag per R-078. Reduced motion instant. | Payment is not a rank event, so the step track is the honest place for it; completion of a climb is where the ladder means something. |
| R-080 | AGREE | Taste. | — |
| R-081 | AGREE | Impeccable: full page. | Three steps with uploads cut off at 900 px in a dialog. |
| R-082 | AGREE | Uxpro. | — |
| R-084 | AGREE | Taste. | — |
| R-085 | AGREE | Impeccable (layout fixes stand whatever the fixture copy). | — |
| R-086 | AGREE | Taste. | — |
| R-088 | AGREE | Unslop: pick read-only or editable per editor, no half lock. | A lock that still shows Edit buttons is a fault. |
| R-089 | AGREE | Impeccable. | — |
| R-091 | AGREE | Uxpro. | — |
| R-095 | AGREE | Uxpro. | — |
| R-096 | AGREE | Uxpro. | — |

## Notes on items already marked agreed

- **No OBJECT.**
- **R-068 (shop item gem scene):** I accept a **1:1** frame (four reviewers) instead of my 16:10; my asset A-03 should be re-specified as 1:1 masters at 1200×1200 with alpha. This is a concession, not an objection.
- **R-063 (package):** agreed; with Q3 the package uses the read-only ladder (no stations interactive, no 3D below Full).

## Check of my findings in the register

All 29 threejs IDs are placed, and placed correctly (§10 rows `THREEJS-001` … `THREEJS-034`). Two clarifications for the parent:
- **R-001** says I want "no scenery"; under my amended position I accept licensed game key art as game identity on `/games` and the hub (thumbnail or ≤ 240 px band).
- **§8.2** (lighting): my position is now "`RoomEnvironment` first, HDR only if review finds flat rims" (R-018), so the AS-02 / A-02 conflict narrows to a review-time decision.

## Counts

AGREE 43 · OBJECT 0 · AMEND 20 (63 items).
