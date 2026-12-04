# Design review rounds log, Phase 2

Companion to `register.md` (same folder). Started 15 November 2026.

## How the rounds work

- Phase 2 runs **AGREE / OBJECT / AMEND** rounds. Each of the five reviewers (unslop, design-taste-frontend, ui-ux-pro-max, impeccable, threejs) answers **every** item listed for the round:
  - **AGREE**: accepts the item's position as written (for a conflict, name the position you agree with).
  - **OBJECT**: rejects it, with the reason.
  - **AMEND**: accepts it with a change; write the proposed change exactly.
- Items in a round are every R item with status **conflict**, **single-source** or **fixture-suspect**, plus every owner-question or identity section of the register that is not **agreed** (and any **gap** item).
- There is **no majority vote** and **no parent taste**: the parent records responses and does not decide between positions.
- An item closes when every reviewer has answered AGREE (or AMEND that the others then AGREE to) on one position.
- After **three rounds**, any conflict still open goes to the **owner**, with the positions side by side as recorded here.
- Responses must stay within `environment.md` §1: no backend, schema or API changes (raise them as needs-backend), no change to money, auth or privacy behaviour, accessibility kept.
- Agreed items in `register.md` are not re-opened unless a reviewer OBJECTs to one explicitly in a round; such objections are recorded at the end of that reviewer's table.


## Round 1

**Where responses go:** each reviewer writes its answers to its own folder, `<folder>/round-1.md` (reviewers write only inside their own folder). The parent copies them into the tables below and updates `register.md`. Format: one row per item, `| Item | AGREE / OBJECT / AMEND | Position or change | Reason |`. For a conflict, AGREE must name which position. Optional last section: OBJECTs to items already marked agreed.

Opened 15 November 2026. Items needing responses: 4 sections and 59 R items (22 conflict, 35 single-source, 2 fixture-suspect).

### Items in round 1

| Item | Title | Status in register | Point to answer |
|---|---|---|---|
| Q1 | Owner question 1: storyline and 3D (register §1) | conflict | Pinned scroll-switched DOM story (taste) vs no scroll-linked content; picture-led hero (unslop, taste) vs ladder-led hero (uxpro, impeccable, threejs); 3D on the home page (none / hero effect / medallions). |
| Q2 | Owner question 2: scroll-driven video (register §2) | conflict | Agreed: no scroll-driven story. Open: is size still a blocker (impeccable no, others yes); optional clip as one-shot (unslop, taste, impeccable, threejs) vs seamless loop (uxpro); whether to keep an override scrub spec (unslop, taste, uxpro yes; impeccable, threejs no). |
| Q3 | Owner question 3: Climb rank stage target spec (register §3) | conflict | 3D (none / optional tokens / medallions); invalid goal cleared vs kept with amber path; ladder replaces the card grids or sits beside them; vertical vs horizontal vs arc; sticky column vs sticky card vs integrated; drag allowed or not. |
| ID | Visual identity verdict (register §4) | conflict | Any scenery left (one painting, one key art, abstract visual, or none); role of 3D; pinned scroll moment and hero text entrance; status colour approach; font name (Playora Sans vs Mona Sans) to verify. |
| R-001 | Generated fantasy imagery across the product | conflict | What replaces the paintings: one night-mountain painting (unslop), owner key art plus per-game hub art (taste), no scenery (threejs). |
| R-002 | Jade rim on every picture | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-003 | Spacing and radius rhythm | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-004 | Status colour system | conflict | Status as text plus dot with fewer hues (unslop) vs four coloured pill families with icons (uxpro). |
| R-005 | Links styled as body text | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-006 | Date and time formats | conflict | Relative time under 7 days (uxpro); weekday (impeccable); time zone once per page / per section / only when different. |
| R-010 | Sign-in pages: art, card layout, consent order | conflict | Customer sign-in art (none / dimmed key art / emblem vignette); card centred vs top-aligned. |
| R-012 | Authenticator setup dialog: inverted action hierarchy | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-013 | Manual Refresh buttons on most pages | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-014 | Workspace and admin h1 at display size | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-015 | Duplicate page and section titles | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-018 | Scene engine after the redesign, and the Animated scenes control | conflict | Do three.js and the scene host survive (threejs yes; unslop no; uxpro configurator tokens only)? Footer Auto/On/Off control kept, moved to Preferences, or removed? |
| R-019 | No 3D in the staff apps | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-020 | Home: remove the scroll story and define the replacement page | conflict | Replacement page: see Q1. |
| R-021 | Scroll-driven video for the story (owner question 2) | conflict | Optional clip form (one-shot vs loop), whether bytes still block, and whether an override spec exists: see Q2. |
| R-022 | Story text and picture out of step | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-025 | WebGL stages magnify paintings until soft | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-026 | Story nav jump: blank stage, clipped heading, wallet chip reload | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-028 | Light-tier story is a list of posters | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-029 | Static poster state keeps the dead space | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-031 | Poster bitmaps carry a baked frame | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-032 | Home hero composition (desktop, tablet, phone) | conflict | Full-bleed picture behind the hero (unslop A-01, taste A1) vs ladder as the hero object (threejs); primary action wording. |
| R-033 | Hero h1 fades in after the picture | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-034 | Hero and hub hover-driven picture swap (portal) | conflict | Agreed to remove the swap; hub service cards: no thumbnails (unslop), current art (taste), new product imagery (uxpro, impeccable, threejs). |
| R-036 | Orphan "24/7" under the FAQ heading | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-037 | Games directory leaves half the row empty | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-038 | Two navigation bars on game pages | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-039 | Hub hero art repeats the home knight; hub card links | conflict | Hub hero: no art (unslop), full-bleed per-game key art (taste), A2 header visual (uxpro). |
| R-040 | Boosting list Climb preview aside and package cards | conflict | Aside replaced by a hover-following ladder (unslop, threejs), removed (uxpro, impeccable), or an idle-ladder band at the top (taste). |
| R-041 | Rank ladder: the replacement for the Climb stage | conflict | See Q3. |
| R-042 | A target below the current rank stays selected; the stage drops it | conflict | Clear the invalid target and announce it (taste, uxpro, threejs) vs keep it with an amber path and one-tap fix (impeccable). |
| R-044 | Continue with no goal skips validation and shows a price | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-045 | The live estimate never runs on the Goal step | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-046 | The stage is off screen while the target is chosen | conflict | How picture and picker stay together: sticky ladder column, sticky card, integrated panel, or ladder-as-picker. |
| R-052 | Clicking the current emblem sets the target to the current rank | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-054 | Two controls share the accessible name "Division" | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-061 | Phone and tablet Climb stage; the bottom estimate bar | conflict | Bottom estimate bar: always (impeccable), only after a complete estimate (uxpro), or merged into a sticky ladder bar (unslop, threejs). |
| R-062 | Configurator page structure | conflict | Play mode on Goal (uxpro) or Details (unslop, impeccable); required region/server on the first step or moved. |
| R-064 | Package form: timezone, region and server fields | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-065 | Purchase review dialog: star plurals | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-066 | Shop cards: placeholder art, number-only tiles, supplier quantity | conflict | Number-only diamond tiles: replace with renders (taste) or keep as the typographic fallback (impeccable, unslop §7). Fixture part: 'For quantity 0.5' and Sandbox label. |
| R-069 | Shop region notice uses champagne | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-070 | Account listings without a picture share the key art | fixture-suspect | Is the shared key art only fixture data? Agree or object to the typographic fallback. |
| R-072 | Account detail purchase summary: keep | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-073 | News without art prints "Artwork unavailable" | conflict | Text-only cards (unslop, impeccable) vs designed category covers (taste). |
| R-074 | How it works page is a plain document | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-075 | Workspace content column is narrow at 1440 | conflict | Keep the overview layout with polish (impeccable) vs two-column or right-rail layout (unslop, taste). |
| R-079 | Order moments: content and placement | conflict | Remove only (unslop) vs top confirmation band (taste) vs animated status card (uxpro) vs step-track or ladder fill in the status panel (impeccable) vs ladder order variant in the header (threejs). |
| R-080 | Conversation: "Earlier messages" is a primary button | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-081 | Sell-account dialog: labels, errors, dialog or page | conflict | Keep the stepped dialog (taste) vs a full page (impeccable). |
| R-082 | Admin sidebar hides most modules at 900 px | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-084 | Admin site content editor header | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-085 | Admin finance order payments: customer copy, nested cards | fixture-suspect | Is the customer copy in the staff queue fixture data? Agree or object to the filter and nesting fixes. |
| R-086 | Admin reports filter form | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-088 | Admin editor lock on phones | conflict | Current lock acceptable (uxpro) vs a fault to fix: read-only summary or hidden edit buttons (unslop, taste). |
| R-089 | Admin lists at 390 are too tall | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-091 | Admin wide tables cut off at 768 | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-095 | Booster calendar: "Remove window" styled as primary | single-source | Confirm or object to the single reviewer's decision and spec. |
| R-096 | Booster wallet and earnings copy | single-source | Confirm or object to the single reviewer's decision and spec. |

Round 1 answers were filed in each reviewer's own `round-1.md`. The tables below copy every answer cell verbatim; the reviewers' other text (introductions, notes, placement checks, answers to agreed items) follows each table, verbatim, as a quotation.

### Responses: unslop

Source: `unslop/round-1.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | (1) **No scroll-linked content.** Agree with unslop, uxpro, impeccable and threejs; object to taste's pinned 300 svh story. (2) **The hero is led by the live Rank Ladder**, as uxpro, impeccable and threejs propose; I am moving from my picture-led hero. Layout: h1 and one line on the left, the ladder with the live estimate on the right, "Build this climb" primary, the four services as a quiet text row. A painted backdrop is optional, owner's choice only, calm and character-free (unslop A-01 or uxpro A2) behind the whole hero, never competing with the ladder. (3) **No 3D required on the home page.** The ladder ships as crisp 2D emblems; 3D medallions only as the optional enhancement defined in Q3. (4) **No text entrance:** agree with uxpro (see R-033); at most the ladder fills once (impeccable, ≤ 600 ms). (5) **Price on the home ladder** only from the real estimate; if that endpoint does not answer signed out, show no price (needs-backend as impeccable notes), never a hard-coded figure. | The ladder shows the visitor's own climb and price, which is the product. A painting can only decorate it, and the owner already disliked paintings. A pinned scroll story is the scroll theatre we are all removing, with a DOM skin. |
| Q2 | AMEND | Agree: no scroll-driven story in any medium. **Reason order:** content is decisive (a video cannot show the visitor's ranks or prices); size is a real secondary cost, because universal playback needs H.264, where my measurement gives 4.9 MB per 9.6 s at k8 / 4 Mbps (impeccable's 1.5–3 MB is HEVC, which not every browser decodes). **Optional clip:** a one-shot, no loop, ≤ 4 s, desktop only, after first paint, skipped under reduced motion and Save-Data, **ending exactly on the live ladder layout** (impeccable AS-09 and threejs A-07 framing, which supersedes my A-03 ending on a painting). Object to uxpro's seamless loop: looping motion with no information. **Override spec:** keep one, clearly labelled "owner override only", merged from unslop A-03b and uxpro A8 (12 s, H.264 High + AV1, keyframe every 6, 1080p 4–5 Mbps, 720×1280 phone cut, poster frames until fully buffered, off under reduced motion and Save-Data). | One-shot respects "at most one entrance, nothing loops". Ending on the ladder makes the clip a lead-in to the product rather than a separate artwork. An override spec saves a bad improvisation if the owner insists. |
| Q3 | AMEND | Merged position. **3D:** none required; the ladder is HTML/SVG with crisp 2D emblems (A-04). 3D medallions may be added only as a progressive enhancement that keeps the identical layout, sizes and labels, never animates at idle, turns only on a value change (≤ 360 ms), and ships only if a side-by-side shows it reads better than the 2D emblems. **Invalid goal:** keep the visitor's goal (impeccable: no silent change), show it with a negative ring and **no path drawn**, an inline message "Your goal must be above Mythical Glory" with one-tap "Set goal to Mythical Immortal", Continue disabled with the reason; no amber hatched path. **Picker model:** the ladder is the picker and replaces both 10-card grids (uxpro, impeccable), with an "Editing: Now / Goal" switch and the division/stars steppers beside it. **Orientation:** horizontal at every width (taste, uxpro, threejs); object to the arc; I withdraw my vertical list. **Placement:** co-location comes from the ladder being the picker; the estimate and Continue sit in the existing summary card, sticky at ≥ 1024. **Drag:** none (impeccable); click, tap and arrow keys only. | One component with one input model and one layout fixes every reproduced bug (B1–B21) with the least surface. An arc is decoration that makes labels collide; dragging adds a second input model that has to be built and tested for touch with no gain over a tap. |
| ID | AMEND | **Evolve.** Font: verified in `frontend/app/ui/tokens.css`. "Playora Sans" is a renamed Latin subset of Mona Sans (OFL file `MonaSans-OFL.txt`), plus Geist Mono, so all five reviewers mean the same font. **Scenery:** none in the product UI; at most one optional calm, character-free hero backdrop (owner's choice). Object to taste's champion key art and per-game hub art: characters bring rights questions and repeat the failure the owner flagged. **3D role:** none required; medallions only under the Q3 conditions. **Motion:** no pinned scroll moment (object to taste), no hero text entrance (agree uxpro). One easing curve for everything: I accept impeccable's `cubic-bezier(0.16,1,0.3,1)` for value changes and fills, with routine hover/press at 120–160 ms. **Status colour:** see R-004. **Hex values:** use the shipped tokens (`#5BE3A0`, `#E8C98A`), not approximations. | The brand's subject is the climb. The product already has the material for it (emblems, prices, progress), so scenery and 3D can only be optional garnish. |
| R-001 | AMEND | Remove all generated fantasy paintings (agreed). Replace with product material: emblems, item renders, seller photos. Allow at most one optional calm, character-free backdrop for the home hero (Q1). Object to taste's owner key art with a champion and per-game hub art. | No paintings means the repeated-art and violet problems cannot come back. A character key art is the same kind of picture in a better costume. |
| R-002 | AGREE | unslop: remove the jade rim; hairline only on surfaces, no frame on full-bleed. | Accent must mean "action". |
| R-003 | AGREE | unslop token set (radii 8 / 12 / 16, nested = outer − padding, no card in a card, 4 px grid). | Matches what the other reviewers' palettes and layouts assume. |
| R-004 | AMEND | Merged: status = the status word + an 8 px dot, no tinted pill backgrounds, no per-status icon except failure. Hues: amber "your move", **sky `#7FB8E6` for "PLAYORA working"** (taste; I withdraw jade here, because jade means action), green done, neutral ended, rose failed. Admin tables omit the default state. Counts as text ("2 unread"). | Uxpro is right that urgency must be visible, and taste is right that jade cannot also mean "in progress". The dot plus word carries both without a pill on every row. |
| R-005 | AGREE | uxpro: every link jade, or underlined in body copy. | Links must look like links. |
| R-006 | AMEND | One formatter: "15 Nov, 09:12" (year added only when not the current year); no seconds. Weekday only in session and calendar contexts ("Sat 15 Nov, 09:12", impeccable). Relative time only under 24 h in activity feeds and "Latest update" ("2 h ago"), with the absolute date in `title` and `aria-label`; uxpro's 7 days is too long ("6 d ago" makes people count). Zone shown only when it differs from the viewer's (impeccable). Ranges "15–17 Nov". | Fewest formats with the least arithmetic for the reader. |
| R-010 | AMEND | Staff and customer sign-in: no art (unslop, uxpro); object to the dimmed key-art crop and the emblem vignette. Card **top-aligned** with `margin-top: clamp(48px, 12vh, 120px)` (impeccable; I withdraw "centred"), 400 px wide, terms checkbox above the button. | Top alignment stops the card jumping when an error line appears, which caused a missed click. A sign-in page needs no picture. |
| R-012 | AGREE | uxpro. | Primary must be the action that completes the task. |
| R-013 | AGREE | unslop. | |
| R-014 | AGREE | taste: workspace h1 32 px (= my 32/36 page title), a 64 px header row. | |
| R-015 | AGREE | taste. | |
| R-018 | AMEND | Remove the story, portal, item and moment scenes, the depth pipeline, effects, painted route and posters (agree threejs). three.js, the host and the lazy Stage survive **only if** the owner approves the medallion enhancement (Q3); otherwise three.js leaves the storefront (uxpro). Remove the footer "Animated scenes" control; OS reduced motion governs. If the enhancement ships, one "Reduce motion" switch in Preferences, not the footer. | Keep the engine only for a feature that exists. A footer control for one coin turn is chrome without a job. |
| R-019 | AGREE | threejs: staff apps stay free of 3D. | |
| R-020 | AMEND | As Q1. Page order: ladder hero; packages as price cards (R-035); shop items; accounts; How buying works (4-step track); sell; reviews; FAQ; coming games. Natural heights, nothing pinned. | |
| R-021 | AMEND | As Q2. | |
| R-022 | AGREE | Remove with R-020. | |
| R-025 | AGREE | Moot once removed. | |
| R-026 | AGREE | impeccable. The wallet re-render on hash change and the missing `scroll-margin-top` are independent faults and should be fixed even after the story goes. | |
| R-028 | AGREE | Removed by R-020. | |
| R-029 | AGREE | uxpro: the 2D ladder is the reduced state; no separate poster. | |
| R-031 | AGREE | impeccable; general rule: frames are CSS only. | |
| R-032 | AMEND | Ladder-led hero (Q1). h1 "Rank boosts, diamonds and accounts for Mobile Legends", 64/68 desktop, 40/44 phone, at most three lines at every width (uxpro's 768 constraint). Primary "Build this climb" (hands the selection to the configurator); "Browse packages" text link; services as a quiet text row. Phone: h1, then the compact ladder; no picture first. Optional backdrop per R-001. Object to "Choose a service" as the primary: it points at links already on screen. | The primary should carry the hero's object into the next step. |
| R-033 | AGREE | uxpro: no text entrance; the h1 is visible at first paint. I withdraw my hero text entrance. | The h1 is the LCP element; fading it in delays the main message for no information. |
| R-034 | AMEND | Remove the swap (agreed). Hub service cards are text-led: title, one line, and one real figure (count or "from" price from catalog data, omitted if absent). A small product image only where a real product render exists (item renders, A-05 or equivalent); never the current paintings (object to taste keeping them). Whole card is the link. | Product imagery where it is true, text where none exists, no paintings. |
| R-036 | AGREE | unslop. | |
| R-037 | AGREE | unslop. | |
| R-038 | AGREE | unslop. | |
| R-039 | AMEND | Hub hero has no painting; a 64 px licensed key-art thumbnail beside the game name only if the owner holds rights. Whole-card links and no separate "Explore" links (uxpro). Object to taste's full-bleed per-game key art. | Same reason as R-001. |
| R-040 | AMEND | Remove the floating aside (uxpro, impeccable). I withdraw my hover-following ladder: the package cards already show each climb as a rank pair, which threejs rightly calls the clearest rank visual. The custom boost becomes the first card or a compact band ("Build a custom boost"), with no idle ladder. Whole-card links; descriptions as three short scope facts (impeccable). | A second climb visual that moves on hover duplicates what is on the card under the pointer. |
| R-041 | AMEND | As Q3. Emblem sizes on the horizontal track: stops 40, current 56, goal 64 at ≥ 1024; 32 / 44 / 48 at 768; on the phone a horizontally scrollable track with the same 32 / 44 / 48 and snap. Names, division and stars as text under both ends. Fill 320 ms with the agreed curve; instant under reduced motion. | |
| R-042 | AMEND | As Q3: keep the goal, mark it invalid (negative ring, no path), inline message and one-tap fix, Continue disabled with the reason, summary excludes the invalid values. The XS client fix (uxpro) ships before the redesign: stop exempting the checked card (`below = !checked && …`). | No silent change, and no decorative "invalid path". |
| R-044 | AGREE | unslop. The estimate request is sent only for a valid pair (ties to R-045). | |
| R-045 | AGREE | taste: live estimate on the Goal step, 400 ms debounce, fixed-height "Updating…". | |
| R-046 | AMEND | Ladder-as-picker removes the separation (uxpro); the summary card with the estimate and Continue is sticky at ≥ 1024; on phones the bottom bar from R-061. I withdraw my sticky ladder column. | |
| R-052 | AGREE | threejs: the current endpoint is never a target control; it focuses the "Now" editor. | |
| R-054 | AGREE | impeccable. | |
| R-061 | AMEND | One 64 px bottom bar on phones, present from the start so it never pops in (impeccable). Content changes with state: before a valid goal, "Choose your goal" and a Continue that explains what is missing when pressed; after, "Epic V → Mythic · USD 12.70" (amount in champagne, tabular) and Continue. Safe-area padding; the goal card gets `scroll-margin-bottom: 96px` so the bar never covers the last field. No top sticky ladder bar (I withdraw it, because the ladder is now the picker). | A stable position plus honest content beats a bar that appears and disappears. |
| R-062 | AMEND | Goal = ladder, divisions, stars **and play mode**, because play mode changes the price, so the live estimate on Goal is complete (agree uxpro; I move from Details). Details = region, server (required, outside any "optional" disclosure), lane and heroes, win-rate, timing, coupon. One Continue (the summary card's). Remove "Price & selections" (impeccable). "How pricing works" as a link under the estimate. | The estimate shown on Goal must not change later for a reason the visitor already chose. |
| R-064 | AGREE | impeccable, with the stored fields unchanged. | |
| R-065 | AGREE | uxpro, using the recap format "Epic II ★1 → Mythic ★1". | |
| R-066 | AMEND | Diamond packs keep the typographic amount as the **default** (impeccable, unslop §7); renders (A-05 or equivalent) are optional and used first for passes and bundles, where a number does not describe the item. Never the P logo. Remove "For quantity …" from cards; on the item page show the quantity only when it is choosable, as a "Packs" stepper with the total (uxpro). The "Sandbox · simulated delivery" label must never reach customers if it is real data; verify against the backend. | A large exact number is the most honest picture of "275 Diamonds". |
| R-069 | AGREE | impeccable: amber caution style; champagne only for money. | |
| R-070 | AGREE | Typographic fallback with the rank emblem; never shared art; never "Reviewed screenshot" on stand-in art. | |
| R-072 | AGREE | taste: keep. | |
| R-073 | AGREE | unslop / impeccable: text-only cards, no image slot. Object to designed category covers (taste): generated decoration in place of real article images. | |
| R-074 | AMEND | Two-column rows with 1 px rules for Paying, Safety and Refunds; no bullets for single sentences (taste). Open the page with the 4-step How buying works track, not a reused pinned story. | Follows the Q1 objection to pinned stories. |
| R-075 | AMEND | Taste's direction, merged with impeccable's content polish: at ≥ 1280, 8/12 main ("Needs you", then "In progress") + 4/12 rail (wallet summary, next session, recent messages); lists and records full width up to 1120; impeccable's row fixes (product named in "Pay for order …", no "Mobile Legends" as a title). | Impeccable's content is right; its width is the empty-space problem. |
| R-079 | AMEND | No painting. Adopt impeccable's status-native moment, which is what my finding pointed at: payment fills the step track's "Paid" segment (320 ms; the amount itself never moves); a completed boost fills the order's own Rank Ladder in the status panel (600 ms); shop and account orders get a plain status change. Played once per order with the R-078 fix. Object to a separate confirmation band (taste) or a border flash (uxpro): both add a second element announcing what the status panel already says. | The moment is the progress itself, in the place the customer is already reading. |
| R-080 | AGREE | taste. | |
| R-081 | AGREE | impeccable: a full page. Taste's labels and error rules apply on that page. | Three steps with uploads do not fit a dialog that is cut off at 900 px. |
| R-082 | AGREE | uxpro. | |
| R-084 | AGREE | taste. | |
| R-085 | AGREE | impeccable's layout fixes (filter chips, rows instead of nested cards). The copy is fixture-suspect; if it is real, use staff copy. | |
| R-086 | AGREE | taste. | |
| R-088 | AMEND | Below 768 each editor is read-only: a summary card with uxpro's message ("Editing needs a larger screen. Open on a computer.", icon, full card), edit tabs and inputs hidden, jade "Edit" buttons removed or turned into "View" links (taste). Lists stay usable. | One clear behaviour instead of a notice that contradicts the page under it. |
| R-089 | AGREE | impeccable. | |
| R-091 | AGREE | uxpro, choosing the card list below 1024 over a sticky first column. | |
| R-095 | AGREE | uxpro. | |
| R-096 | AGREE | uxpro. | |

Answers to items already marked agreed (verbatim):

| Item | Response | Change | Reason |
|---|---|---|---|
| R-043 | AMEND | Withdraw my request to show "Pick a rank above your current one" visibly on every disabled option. Use one inline message under the goal ("Your goal must be above Epic V") and dim the below-current stops on the ladder (R-053, taste and impeccable). | Repeating the text on up to eight options is noise, and the R-053 position is better. |

Other text in `unslop/round-1.md`, verbatim:

> # Round 1: unslop responses
>
> Judged through the unslop skill (one bright element per screen, quiet chrome, real product material, no looping or scroll-driven motion, no decoration standing in for content), with all five positions in `register.md` in front of me. Where another position is better than mine, I say so and move.
>
> ## Objections or amendments to items already marked agreed
>
> ## Representation of my findings
>
> All 44 UNSLOP IDs are in §10 and each maps to a sensible R item. One misplacement:
>
> - **UNSLOP-046 → R-006.** Only the date-format part belongs in R-006. The customer-facing staff wording ("Delivery forecast needs review: execution or assigned capacity changed") and the status change stated twice (sentence plus chips) belong with R-077 (order record header: repeated status, latest update), which already makes the same "Latest update" point. Suggest splitting those two parts out of R-006 and into R-077.
> - **R-001 note:** the register says unslop keeps one painting. After this round my position is "no scenery required; one optional character-free hero backdrop at the owner's choice".

### Responses: design-taste-frontend

Source: `design-taste-frontend/round-1.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | Merged position:<br>(1) Remove the WebGL story (agreed).<br>(2) **No scroll-linked content.** I withdraw the pinned 300 svh story. Its *content* stays: a natural-height "How buying works" section of three steps, Pick, Track and Done. Each step shows a static fragment of the real UI (ladder with a real catalog price, an order card labelled "Example order" with no amounts, proof and review). Steps sit side by side at ≥ 1024 and stack below.<br>(3) **The hero is ladder-led** (uxpro, impeccable, threejs): h1, one line, the interactive Rank Ladder picker with the live estimate from the existing endpoint (shown only if it answers signed out, otherwise no price), primary "Build this climb". **No scenery behind it.**<br>(4) The page's one dealt moment is the ladder filling once on first view (600 ms, `cubic-bezier(0.16,1,0.3,1)`). Nothing else moves on scroll.<br>(5) 3D: only the two endpoint medallions of the hero ladder may be WebGL on the Full tier, as the page's one effect, with an identical 2D sprite by default (see Q3 and ID). | On a transactional page a pin adds scroll friction. Every other reviewer measured or argued that scroll-owned content is what failed. The skill requires one dealt moment, not a pinned one; the ladder fill satisfies it. The ladder is the client's own subject, which the skill puts first. |
| Q2 | AMEND | Agreed: no scroll-driven story, image sequence or video with overlays.<br>(a) **Reason, in order:** content first (a video cannot carry the visitor's ranks or prices, and scrubbing is uneven on mobile and Safari); bytes second. With HEVC, keyframe every 8, about 1.5–3 MB per 10 s (impeccable), size alone is not decisive, so record bytes as "a cost, not the blocker".<br>(b) **No clip by default**, because the ladder leads the hero. If the owner commissions one: a **one-shot**, 3.5–6 s, that ends on the exact ladder layout (impeccable AS-09 / threejs A-07). Not a loop: a loop over 5 s needs a pause control and competes with the interactive object.<br>(c) **Keep one override spec** so the owner has something executable if they insist on scroll video. Merged spec: ≤ 6 s, desktop ≥ 1024 only, 960×540, HEVC with H.264 fallback, keyframe every 6, ≤ 2.5 MB, no data in frames, poster under reduced motion, skip link. | The owner asked for scroll video explicitly. Giving no executable alternative invites an unbounded version later; a tightly bounded spec is safer. |
| Q3 | AMEND | Agreed core (§3.3).<br>**3D:** endpoint medallions (current and target only) may be WebGL on the Full tier, lazily loaded after first interaction or idle, sharing the scene budget (R-018). Intermediate stops and every other tier use the 2D emblem sprite at identical sizes and positions. No camera moves.<br>**Invalid goal:** keep it and mark it invalid (impeccable), see R-042.<br>**Picker model:** the ladder stops are the **target radiogroup** (roving tabindex, arrow keys move one division, Shift+Arrow one family). Current rank is set by a compact "Your rank" control (button opening a 5×2 emblem grid, a sheet on phones). **Both 10-card grids are removed** (uxpro, impeccable, unslop).<br>**Orientation:** horizontal at every width (taste, uxpro, threejs).<br>**Co-location:** follows from the picker model; the estimate card is sticky at ≥ 1024. Phone: sticky ladder bar (R-061).<br>**Drag:** none. Tap, click and keys only (impeccable); I withdraw my fine-pointer thumbs. | The two grids duplicate the ladder (about 1,600 px on a phone). A picker you can see is the picture is the strongest form of the product's signature. Drag adds an input mode that needs extra accessibility work and is never required. A horizontal track reads left-to-right as progress, fits the form column and works on phones. An arc loses precision. |
| ID | AMEND | Evolve (agreed). Merged direction:<br>**Scenery:** none generated (impeccable, threejs). The only scenic image allowed is the game's own licensed key art, on the game hub header and game cards, if the owner holds rights. Otherwise none.<br>**3D:** endpoint medallions only, optional, Full tier (Q3).<br>**Motion:** no scroll-linked motion (I withdraw the pin). The hero text is visible at first paint (no opacity fade, uxpro); the hero's entrance is the ladder fill. Hover 140–160 ms, value changes 280–320 ms, one curve `cubic-bezier(0.16,1,0.3,1)` for fills and `cubic-bezier(0.2,0.8,0.2,1)` for UI.<br>**Status colour:** uxpro's four pill families (see R-004).<br>**Font:** **verified.** On 15 November I read the computed `font-family` on `taste.localhost:5301`: `"Playora Sans", "Playora Sans Fallback", ui-sans-serif, …`. "Playora Sans" is the self-hosted family name the site uses; the register should use it. Whether the files are a renamed Mona Sans subset is a licence-notice question, not a design one. | The rank emblems and ladder carry the identity better than any painting. Every painting so far introduced off-palette violet and off-product mood. The single licensed-key-art exception keeps the game recognisable where it is genuinely the game's page. |
| R-001 | AMEND | Remove all generated paintings (agreed). Replacement: product imagery only (emblems and medallions, item renders, seller screenshots, typographic news cards). The single exception is the game's own **licensed** key art on the hub header and game cards, if the owner holds rights. **No scenery on home, sign-in, sell, order records or service cards.** I withdraw A1/A2 as generated assets. | As ID. Moves my position to threejs's, plus one rights-gated exception. |
| R-002 | AGREE | unslop: remove the jade rim; radius 12 with a 1 px hairline only on surface-1. | Jade must mean action. |
| R-003 | AGREE | unslop's radius and spacing tokens; no card inside a card. | Matches the skill's "two boxes deep at most". |
| R-004 | AGREE | **uxpro:** four pill families with icon and word: amber (your move), blue (PLAYORA working), rose (blocked/failed), green (done), neutral (ended). Amendment folded in: **at most one status pill per row**; secondary facts such as "2 unread" are plain text. | A dot alone is too weak to scan in long staff queues. Unslop's real complaint (several pills per row) is solved by the one-pill rule. |
| R-005 | AGREE | uxpro | — |
| R-006 | AMEND | One formatter:<br>- absolute "15 Nov, 09:12", adding the year when it isn't the current year;<br>- never seconds;<br>- ranges "15–17 Nov";<br>- zone abbreviation only when it differs from the viewer's (impeccable);<br>- weekday only on session and schedule times (impeccable, scoped);<br>- relative time only in activity and notification feeds under 24 h ("12 min ago"), with the absolute value in `title` and `aria-label` (uxpro, scoped);<br>- unslop's customer forecast copy. | Merges the three without contradiction. Relative time on records hides the exact time people argue about. |
| R-010 | AMEND | Agreed: no staff art, consent above the button.<br>**Customer sign-in:** no art (unslop). I withdraw the dimmed key-art crop, since there is no key art.<br>**Card:** centred horizontally, **top-aligned** vertically at `margin-top: clamp(48px, 12vh, 120px)` (impeccable), so an error line grows downward and never moves the button under the pointer. | Impeccable's observed missed click is a real defect of vertical centring. |
| R-012 | AGREE | uxpro | — |
| R-013 | AGREE | unslop | — |
| R-014 | AGREE | taste, **32 px**, weight 600, line-height 1.15; 64 px header row. The "40 px" in my §1 was an error, now corrected in my `findings.md`. | Data screens. |
| R-015 | AGREE | taste | — |
| R-018 | AMEND | Remove scene-story, scene-portal, scene-item, scene-moment, the dioramas, effects, painted route, depth layers and story posters (agreed). **Keep the renderer host, the Stage lazy mount and the admin/booster boundary check only if the endpoint medallions ship** (Q3). Otherwise remove three.js from the storefront (uxpro). The footer "Animated scenes" control **moves to account Preferences as "Reduce motion"** (unslop): with one optional effect, a site-wide footer segmented control is overkill. OS reduced motion is still honoured. | Ties the engine's survival to a single decision instead of keeping it speculatively. |
| R-019 | AGREE | threejs | — |
| R-020 | AMEND | As Q1:<br>1. Ladder-led hero.<br>2. Service doors with product imagery (R-034).<br>3. A natural-height three-step "How buying works" with static real-UI fragments.<br>4. Featured offers.<br>5. Sell.<br>6. Reviews.<br>7. FAQ.<br>Nothing scroll-linked. 3D: optional endpoint medallions only. Price on the hero ladder only from the API; hidden otherwise. | See Q1. Also fixes the register's inconsistency: R-020 lists taste as "no 3D" while §1.2 lists "WebGL hero effect". My position is now "optional endpoint medallions". |
| R-021 | AMEND | As Q2. | — |
| R-022 | AGREE | unslop (removed with R-020). | — |
| R-025 | AGREE | taste (removed with R-020/R-041). | — |
| R-026 | AGREE | impeccable. The anchor `scroll-margin-top` and "no wallet re-render on same-page anchors" stay as separate fixes after the story goes. | They affect any anchored page. |
| R-028 | AGREE | uxpro | — |
| R-029 | AGREE | uxpro: the 2D ladder is the reduced state; no separate poster. | — |
| R-031 | AGREE | impeccable | — |
| R-032 | AMEND | **Ladder-led hero** (threejs, impeccable, uxpro); I withdraw the full-bleed A1.<br>**Desktop:** text 5/12 left, with h1, one line, primary "Build this climb" and a text link "Browse packages". The services are a quiet row of four links under the hero. The ladder sits 7/12 right on a flat ground.<br>**768:** stack the text, then the ladder; h1 40 px, three lines maximum (uxpro).<br>**390:** h1 first, then the ladder (the compact phone form), then the primary; no picture.<br>**Fact line:** "From USD {lowest active package price}" in champagne, only from catalog data, hidden if absent. | The primary action belongs to the product's main job (a climb), not a menu ("Choose a service"). |
| R-033 | AGREE | uxpro: no opacity fade on the hero text; LCP visible at first paint. The hero's entrance is the ladder fill. | I withdraw my 700 ms headline entrance: it delays the LCP. |
| R-034 | AGREE | Remove the swap (agreed). Hub service cards get **new product imagery** (uxpro, impeccable, threejs): emblem pair (Boosting), item render (Shop), account screenshot frame (Accounts), typographic news card (News). Whole-card link; hover border to jade 40%, art scale 1.03. | The current card art is the same generated painting family being removed. Keeping it contradicts R-001. |
| R-036 | AGREE | unslop | — |
| R-037 | AGREE | unslop | — |
| R-038 | AGREE | unslop | — |
| R-039 | AMEND | Hub hero **without art by default** (unslop). The game's own **licensed** key art as a 16:9 header band (no motion, 0.85 opacity behind a scrim; impeccable AS-06) **only if the owner holds rights**. Whole-card links; remove the separate "Explore" links (uxpro). | Merges the three. I withdraw generated per-game art. |
| R-040 | AMEND | Remove the floating aside (uxpro, impeccable). Keep the 2D rank pairs on package cards (impeccable, threejs). Add a top full-width "Custom boost" band with the ladder in its idle state and "Build a custom boost" (taste). **No hover-following ladder.** | The custom path needs one visible entry on this page. A ladder that follows the pointer is the same "picture swaps on hover" pattern R-034 removes. |
| R-041 | AMEND | As Q3. | — |
| R-042 | AGREE | **impeccable:** keep the goal, draw the invalid stretch as an amber hatched segment, show "Your goal must be above Mythical Glory." with a one-tap "Set goal to Mythical Immortal", disable Continue with the reason, exclude invalid values from the summary. Plus uxpro's request: an XS client fix before the redesign (remove the `!checked` exemption). | Changed my mind. Clearing loses intent, even when announced. Keeping it with a one-tap fix is explicit and faster. |
| R-044 | AGREE | unslop | — |
| R-045 | AGREE | taste | — |
| R-046 | AMEND | Co-location by construction: the ladder is the target picker (Q3), and the estimate card is sticky at ≥ 1024 (`top: 88px`). On phones, the sticky ladder bar (unslop, threejs). | — |
| R-052 | AGREE | threejs: in the ladder, the current endpoint is never a target button (it opens "Your rank"). | — |
| R-054 | AGREE | impeccable | — |
| R-061 | AGREE | **unslop and threejs:** on phones, merge the bottom bar into one sticky ladder bar (current and target emblems plus the estimate, expanding into a sheet). Continue appears in the bar only once the goal is valid, as uxpro says. | One sticky element, not two. |
| R-062 | AMEND | **Goal = ranks + play mode** (uxpro): play mode changes the price, so the live estimate needs it. Everything else moves to Details (unslop, impeccable): region and server (required there), lane, heroes, win rate, timing, coupon. One Continue. "How pricing works" as a link under the estimate. "Save to favorites" as a 44 px icon button by the h1. Uxpro's completion chips only if the catalog allows. | Without play mode the estimate on Goal is incomplete (R-045). |
| R-064 | AGREE | impeccable | — |
| R-065 | AGREE | uxpro (`Intl.PluralRules`). | — |
| R-066 | AMEND | Remove the grey "P" logo everywhere. **Default:** impeccable's typographic tile ("275 / Diamonds", tabular) for diamond packs and for any item without art. **Renders (A3)** replace it only if the owner supplies them. Remove "For quantity" from cards (impeccable). The Sandbox label is fixture data. | The typographic tile is honest and readable. I withdraw "replace with renders" as a requirement. |
| R-069 | AGREE | impeccable | Champagne means money. |
| R-070 | AGREE | uxpro and impeccable: a typographic fallback with a 64 px emblem; never label stand-in art "Reviewed screenshot". Yes, the shared image is fixture data. | — |
| R-072 | AGREE | taste | — |
| R-073 | AMEND | **Text-led cards by default** (unslop, impeccable). A4 category covers only if the owner supplies them. Never print "Artwork unavailable". Remove the caption. | Consistent with "no generated scenery". |
| R-074 | AMEND | How it works opens with the same three-step section as home (static, natural height, R-020), then Paying, Safety and Refunds as two-column rows with 1 px rules. | Follows my Q1 change. |
| R-075 | AMEND | unslop and taste layout: two columns at ≥ 1200 (2/3 "Needs you" and "In progress", 1/3 wallet and recent messages); records full width, max 1120 px, equal gutters. Plus impeccable's polish points (name the product in "Needs you" rows; drop "Mobile Legends" as the in-progress title). | Impeccable's polish is right and compatible. The width problem remains. |
| R-079 | AMEND | One top status header per record (taste's position), with a status-native moment once per order on a server-confirmed change:<br>- **payment:** check draws in 400 ms and the step track's "Paid" segment fills in 320 ms (impeccable); the amount is static;<br>- **completed boost:** the order's ladder variant fills to the target in 600 ms (threejs);<br>- **shop and account orders:** check only.<br>No painting. Played flag fixed (R-078). Instant under reduced motion. | Merges the confirmation band, the step track and the ladder variant into one place at the top. |
| R-080 | AGREE | taste | — |
| R-081 | AGREE | **impeccable:** a full page, three steps, deep-linkable, plus my label, number-input and error fixes. | Changed my mind. Uploads, a video and three steps on phones outgrow a dialog, and a page survives reloads. |
| R-082 | AGREE | uxpro | — |
| R-084 | AGREE | taste | — |
| R-085 | AGREE | impeccable layout fixes (chips, rows not nested cards). Yes, the item copy is fixture-suspect. | — |
| R-086 | AGREE | taste | — |
| R-088 | AMEND | Fault (unslop, taste). Below 768 every editor shows a **read-only summary** with uxpro's full notice card ("Open on a computer"). No Edit buttons; read-only lists stay usable. | Combines all three. |
| R-089 | AGREE | impeccable | — |
| R-091 | AGREE | uxpro: a card list below 1024. | — |
| R-095 | AGREE | uxpro | — |
| R-096 | AGREE | uxpro | — |

Other text in `design-taste-frontend/round-1.md`, verbatim:

> # design-taste-frontend · Round 1 responses (15 November 2026)
>
> I judged every item through the design-taste-frontend skill, with the other four positions in front of me. I changed my position where another one is better, and the reason is given in the row. Changes of mind, in short:
> - I drop the pinned scroll-switched story (Q1).
> - I drop the generated full-bleed hero key art and the per-game generated hub art, and accept a ladder-led hero with no scenery (Q1, ID, R-001, R-032, R-039).
> - On invalid goals I take impeccable's position (R-042).
> - The sell flow becomes a page, not a dialog (R-081).
> - I drop drag on the ladder (Q3).
>
> All rows stay within `environment.md` §1.
>
> ## Objections to items already marked agreed
>
> None.
>
> ## Representation of my findings in the register
>
> - **P2 count:** the register is right: **37** P2 IDs. My `summary.md` and `findings.md` §7 said 36, an arithmetic error. Both are now corrected to 37. P1 19, keep 2, withdrawn 2 are unchanged.
> - **R-014:** "taste §1 says 40 px" was my error. Corrected to 32 px in my `findings.md` §1.
> - **R-020 vs §1.2:** R-020's status line listed taste as "no 3D" while §1.2 said "WebGL only in the hero". My round-1 position supersedes both: optional endpoint medallions only.
> - Placements checked: every TASTE ID in §10 maps to a sensible item. TASTE-044 (booster record) under R-092 "Staff order records" and TASTE-023 under R-094 are fine. No misplacement found.

### Responses: ui-ux-pro-max

Source: `ui-ux-pro-max/round-1.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **(1) Scroll:** no scroll-linked content; I object to taste's pinned 300 svh story. **(2) Hero:** ladder-led, as uxpro, impeccable and threejs: h1, one sentence, the interactive Rank Ladder with From/To and a live estimate when the estimate API answers signed-out (otherwise no price, never hard-coded), primary "Build this climb". I drop my optional A2 backdrop: **no scenery behind the hero by default**. **(3) 3D on home: none.** The home ladder is SVG/CSS only. 3D medallions are allowed only on the configurator (see Q3). Then How it works (four steps), real offers and reviews, payment and safety, FAQ, all natural height. | Pinning hijacks scroll, breaks keyboard and screen-reader reading order, and my momentum-wheel pass skimmed six chapters in about three flicks (~4 s). Three pinned chapters will be skimmed the same way. The ladder is the only home element that answers a buyer's question. Leaving scenery off removes a whole art pipeline and an LCP image. Home is the LCP-critical page, and three.js is ~122 KB gz of JS (`three.module` 75 KB + `three.core` 47 KB measured), too much for decorative coins there. |
| Q2 | AMEND | **(a) Bytes:** still a blocker *in practice*, secondary to content. HEVC is not playable everywhere (Firefox has none; Chromium only with hardware decode), so an H.264 or AV1 fallback must ship and the H.264 sizes govern: 8–11 MB for a scrubbable 1080p 14 s story on my measurements. **(b) Optional clip:** I move from a 6 s loop to a **one-shot ≤ 5 s clip** that ends on the ladder's exact layout (as impeccable and threejs), poster first, muted, not on phones under Save-Data or reduced motion. **(c) Override spec:** keep one documented override (mine A8, or taste A7), clearly marked "not recommended", because the owner asked the question. | A one-shot clip of 5 s or less needs no pause control (WCAG 2.2.2 threshold) and stops competing with the ladder. A loop keeps moving beside the main control. Impeccable's "size is no longer the blocker" holds only for HEVC. Keeping an override spec costs nothing and answers the owner's question directly. |
| Q3 | AMEND | Merged spec. **3D:** optional medallions for the **two end emblems only** (72 px current, 88 px target) on the Full tier, fixed camera, lazy after first interaction; stops are 2D; identical 2D everywhere else. **Invalid goal:** adopt impeccable's model (I change my position): keep the user's target, mark it invalid with an amber path and an inline message plus a one-tap fix ("Set goal to Mythical Immortal"), and keep it out of the summary and estimate. Continue stays enabled but validates and focuses the message. **Picker:** the ladder **is** the picker (two native radio groups on one track, as uxpro and impeccable); remove the 20-card grids. **Orientation:** horizontal at ≥ 768 (uxpro, taste, threejs); phone uses From/To rows that open bottom sheets, plus a mini track. **Layout:** integrated in the Goal card (track 168 px + division/stars row under each end ≈ 320 px total), so nothing sticky is needed at ≥ 768; a sticky mini summary on phones. **Drag:** none. | Keeping the input and offering a fix beats clearing it: it preserves what the user did and gives an error suggestion (WCAG 3.3.3). Clearing a field the user did not touch is a side-effect even when announced. Medallions only at the two ends keep the "signature object" without drawing ten canvases. Drag adds a gesture that needs its own alternative (WCAG 2.5.7) and adds nothing over click and arrow keys. An integrated module of ~320 px fits beside the summary, so stickiness isn't needed. |
| ID | AMEND | **Evolve.** Ground, jade-only-for-actions and champagne-only-for-money kept. **Scenery: none by default** (converging with impeccable and threejs); one optional abstract key visual stays as an owner choice, never on purchase or workspace pages. **3D:** as Q3, configurator end medallions only. **Motion:** no pinned scroll moment; no text entrance on any h1; one authored moment, the ladder fill (300–320 ms, `cubic-bezier(0.16,1,0.3,1)` to match impeccable). **Status colour:** see R-004 (merged). **Font:** Playora Sans (= Mona Sans subset) and Geist Mono. | Fewer art pipelines and no LCP-delaying text motion. The ladder is the identity. A shared easing curve with impeccable removes one of the four-curve conflicts. |
| R-001 | AMEND | Replace the paintings with product imagery only (threejs): emblems, real UI, seller screenshots, item renders where supplied. One optional abstract hero visual at the owner's choice; no characters, castles or landscapes. | Same as ID. The imagery must say what the product is. |
| R-002 | AGREE | Remove the jade rim; 1 px hairline on surfaces only. | Jade must mean "you can act". |
| R-003 | AGREE | Unslop's radius and spacing tokens; no card inside a card. | Consistency and spacing rhythm. |
| R-004 | AMEND | Merged: status = word + leading 8 px dot in **four families**: amber "your move", sky `#7FB8E6` "PLAYORA's move" (taste's hue; not jade, which is reserved for actions), green done, rose problem, plus a neutral grey dot for ended. Only "your move" gets a tinted pill (amber 12%) so it stands out. Admin tables omit the default state (unslop). | Unslop is right that pills in many hues dilute everything. I'm right that urgency must be visible. One tinted state solves both, and the word keeps colour from carrying meaning alone. |
| R-005 | AGREE | As raised (own). | |
| R-006 | AMEND | Merged: "15 Nov, 09:12" (current year), "15 Nov 2025, 09:12" otherwise. Relative time **only under 24 h** ("2 h ago"), with the absolute time in `title` and in the text read by screen readers. Weekday only on sessions and schedules ("Sat 15 Nov, 19:00"). Time zone only when it differs from the viewer's (impeccable). No seconds. Ranges "15–17 Nov". | Relative time under 7 days (my first spec) hides real dates in money and order contexts. Showing the zone only when it differs removes repetition everywhere. |
| R-010 | AMEND | Staff and customer sign-in: **no art** (unslop, uxpro). Card **top-aligned** (impeccable: `margin-top: clamp(48px,12vh,120px)`) so errors grow downward. Terms checkbox above the button (agreed). | Impeccable observed a missed click from the centred card jumping. A top anchor removes that layout shift. |
| R-012 | AGREE | As raised (own). | |
| R-013 | AGREE | Unslop: auto-refresh on focus, visibility and after actions; one quiet icon button only on staff queues. Add a muted "Updated 2 min ago" line where data can be stale. | Manual refresh signals unreliable data. A timestamp keeps the trust. |
| R-014 | AGREE | Taste: workspace and admin h1 32 px, weight 600, inside a 64 px header row. | Data screens need the space. |
| R-015 | AGREE | As raised. | |
| R-018 | AMEND | Remove the story, portal, item and moment scenes, the diorama and depth pipeline, story effects and posters (threejs list). Keep the renderer host and Stage lazy mount **only if** Q3's configurator end medallions ship; they load only on the configurator on Full. **Remove the footer "Animated scenes" control**; honour `prefers-reduced-motion`, plus a "Reduce motion" toggle in Preferences (unslop). Keep the admin/booster boundary check. | A footer control for one optional effect on one page is noise. |
| R-019 | AGREE | Keep no 3D in staff apps. | |
| R-020 | AMEND | As Q1. | |
| R-021 | AMEND | As Q2. | |
| R-022 | AGREE | Remove with R-020. | |
| R-025 | AGREE | Moot with R-020/R-041; keep the 1.25 magnification cap if any painted stage survived. | |
| R-026 | AGREE | Fix the two independent faults even after R-020: `scroll-margin-top` for anchored headings; no wallet re-render on same-page hash changes. | These are real bugs outside the story. |
| R-028 | AGREE | Removed by R-020. | |
| R-029 | AGREE | Removed by R-020/R-041; the 2D ladder is the reduced state. | |
| R-031 | AGREE | Frameless posters, if any image assets survive. | |
| R-032 | AMEND | Ladder-led hero (Q1). Primary "Build this climb" (secondary text link "Browse packages"). 768–1023: single column, h1 40 px, at most three lines, ladder full width below. 390: h1 first, then the From/To rows; no picture before the h1. | Agrees with Q1. The 768 and phone rules are from my UXPRO-076, unchanged. |
| R-033 | OBJECT | Keep my position: no entrance on hero text. The h1 must be at full opacity at first paint. Only the ladder fill may animate once. I object to the text entrances in unslop §2 (400 ms, 12 px rise) and taste §1 (700 ms stagger). | Measured: first paint 92 ms with the h1 at opacity 0, reaching 1.0 only by ~650 ms (`momentum-and-first-paint-1440-headless-gpu.json`). The h1 carries the value proposition, and fading it delays reading for no meaning. |
| R-034 | AGREE | Remove the swap. Hub service cards use **new product imagery** (uxpro, impeccable, threejs) or the typographic fallback; the whole card is the link; hover border to jade 40% over 200 ms. | One art language across home and hub. |
| R-036 | AGREE | "Support answers 24/7". | |
| R-037 | AGREE | As raised. | |
| R-038 | AGREE | One nav level on game pages. | |
| R-039 | AMEND | Hub hero: **no picture** (unslop, impeccable), title + one line + a ladder entry "Plan a climb" (threejs). I drop A2 behind the hub header. Whole-card service links; remove the separate "Explore" links (mine). | Converges with ID; no scenery. |
| R-040 | AGREE | Uxpro and impeccable: remove the aside; keep the rank pairs on the package cards (threejs is right that they're clear); each card is one link; grid 3-up ≥ 1024, 2-up 768. | A hover-following ladder does nothing on touch and duplicates what each card already shows. |
| R-041 | AMEND | As Q3. | |
| R-042 | AMEND | Adopt impeccable's position (my change): keep the user's target, mark it invalid (amber path, inline "Your goal must be above Mythical Glory." with a "Set goal to Mythical Immortal" button), exclude it from the summary and estimate. As an interim fix before the redesign, make Continue report it client-side and remove `!checked` from the disabling rule in `rank-goal-fields.tsx`, so the stale card is shown as invalid rather than silently enabled. | Preserves the user's input and gives an error suggestion (WCAG 3.3.3). It's never a silent change. |
| R-044 | AGREE | As raised. | Goes with my R-042 rule: validate on Continue and focus the first invalid group. |
| R-045 | AGREE | As raised; live estimate on Goal with a skeleton of equal height. | Same root as my UXPRO-017 (stars). |
| R-046 | AGREE | Uxpro and impeccable mechanism: the ladder is the picker, so picture and picker can't separate. Integrated in the Goal card, no sticky needed at ≥ 768 (module ≈ 320 px); sticky mini summary on phones. | |
| R-052 | AGREE | As raised; the current end focuses the current picker and is never a target button. | |
| R-054 | AGREE | As raised. | Accessible names must be unique. |
| R-061 | AMEND | Phone: **one** sticky bar that merges the mini ladder summary (From → To) with the estimate and Continue (unslop, threejs), present from the start with "Choose your ranks" until valid. Continue stays enabled and validates on tap, focusing the first invalid group. Safe-area padding, 64 px tall, amount in Geist Mono 18 px champagne, 44 px button; it steps aside while the keyboard is open (existing behaviour). | It merges my "show only after an estimate" with impeccable's "always there". An enabled Continue that explains itself beats a disabled one with no reason. |
| R-062 | AMEND | Goal = ranks, divisions, stars **and every price-affecting choice** (play mode, plus region/server only if they change the price or availability in the catalog rules). Everything else moves to Details: lane, heroes, win rate, timing, coupon. One Continue (in the summary); remove "Price & selections"; "How pricing works" as a link under the estimate. | The estimate shown on Goal must be the price of what was chosen. If play mode moves to Details, the price changes after the user leaves the step that showed it. |
| R-064 | AMEND | As raised, plus a note: Region and Server are authored catalog intake fields, so merging them needs a catalog edit by staff (not an API change). Until then, label them distinctly ("Region", "Usual server") and prefill the timezone select. | Keeps the change inside environment §1. |
| R-065 | AGREE | As raised (own). | |
| R-066 | AMEND | Keep the **typographic diamond tile as the fallback** (impeccable, unslop). Renders (my A6, taste A3) only when the owner supplies them. Remove "For quantity …" from cards; on the item page show a "Packs" stepper with the resulting total only when the quantity is choosable. Never the "P" logo. | I change my position: the number tile is honest and readable. The real defects are the logo placeholder and the supplier quantity. |
| R-069 | AGREE | As raised. | Champagne means money only. |
| R-070 | AGREE | Fixture-suspect for the identical art; the typographic fallback stands. | |
| R-072 | AGREE | Keep. | |
| R-073 | AGREE | Text-only cards (unslop, impeccable); never print "Artwork unavailable". | No new art pipeline. |
| R-074 | AMEND | Restructure as plain sections: the four-step track (Q1 §2), then Paying, Safety and Refunds as two-column rows with 1 px rules. **Not** the pinned story (I object to pinning in Q1). | |
| R-075 | AGREE | Unslop: two columns at ≥ 1200, one max width (1120 px) for every workspace page. Keep impeccable's content polish ("Needs you" leads with the action; name the product). | It matches my UXPRO-052 for booster Today. |
| R-079 | AMEND | Merge uxpro and impeccable: no separate region. The confirmation lives **in the existing top status card**. Payment: the step track's "Paid" segment fills over 320 ms and the check scales 0.6 → 1 over 200 ms. Completion: the order's ladder recap fills once over 320 ms. Amounts are never animated. It plays once (played flag fixed per R-078); under reduced motion it's instant. | Both positions put the moment where the customer already looks, with no picture. Merging gives one spec. |
| R-080 | AGREE | As raised. | One primary per view. |
| R-081 | AGREE | Impeccable: a full page with three steps and uploads, plus taste's label and error fixes (focus the first wrong field; count summary only with ≥ 4 failures). | Modals should not carry primary multi-step flows with uploads; it's cut off at 900 px. |
| R-082 | AGREE | As raised (own). | |
| R-084 | AGREE | As raised. | |
| R-085 | AGREE | Fixture-suspect for the copy; the filter chips and no nested cards stand. | |
| R-086 | AGREE | As raised. | |
| R-088 | AMEND | I change my position: adopt unslop's rule (below 768, a read-only summary with the notice, no editable fields rendered) and taste's (edit buttons become "View"). Keep my presentation: notice as a full card with an icon and "Open on a computer". | My "acceptable" judgement saw only the catalog banner. Unslop and taste show fields still rendered under the lock, which is a fault. |
| R-089 | AGREE | As raised. | |
| R-091 | AGREE | As raised (own). | |
| R-095 | AGREE | As raised (own). | |
| R-096 | AGREE | As raised (own). | |

Other text in `ui-ux-pro-max/round-1.md`, verbatim:

> # ui-ux-pro-max: round 1 responses
>
> Judged through the ui-ux-pro-max priority order: accessibility, interaction, performance, style, layout, type and colour, motion, forms, navigation. The other four reviewers' positions in `register.md` are in front of me. Where I change my earlier position, the reason says so.
>
> Notes before the table:
> - **Typeface, verified.** The built CSS serves `@font-face{font-family:Playora Sans;src:url(/assets/playora-sans-latin-*.woff2) … font-weight:400 600; font-stretch:100% 118%}`. `frontend/app/ui/tokens.css:7` says Playora Sans is a Latin subset of Mona Sans, renamed under the OFL Reserved Font Name rule. So "Playora Sans" (the CSS name) and "Mona Sans" (the source family) are the same face. My findings now use Playora Sans. I also corrected my display width from 125 to `font-stretch: 118%`, the subset's maximum.
> - **Evidence citations fixed.**
>   - The console-404 and overflow evidence is now in my folder: `ui-ux-pro-max/measurements/bulk-results/*.json`, with the script `measurements/capture.mjs`.
>   - The pane screenshots cited without files in R-009 and R-011 are now saved:
>     - `screenshots/booster-login-1440-empty-submit-double-error-pane.jpg` (R-011);
>     - `screenshots/booster-login-1440-authenticator-step-heading-focus-pane.jpg` (R-009);
>     - `screenshots/booster-today-1440-h1-focus-ring-pane.jpg` (R-009).
>
> ## Objections to items already marked agreed
>
> None.
>
> ## Placement check of my findings
>
> Every UXPRO finding is in an R item (§10). Three corrections:
> - **R-018:** "1.86 MB home transfer" is the whole home page at 1440 DPR 2, not the diorama layers. The layers are ~0.94 MB on disk; `three.*` is ~122 KB gz of JS.
> - **R-009 and R-011:** the pane screenshots now exist (paths in the notes above).
> - **R-004:** my UXPRO-030 is now the merged position above. Taste's sky hue replaces my blue `#7FB8FF` for "PLAYORA's move".

### Responses: impeccable

Source: `impeccable/round-1.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **Merged position, in four parts.** (1) **No scroll-linked content anywhere** on home (agree with unslop, uxpro, threejs; object to taste's pinned 300 svh story). (2) **The hero leads with the Rank Ladder** as its object (uxpro, threejs, mine), with the h1, one sentence and the primary "Build this climb". No full-bleed painting or key art behind it. (3) **3D is an optional Full-tier enhancement** of a complete 2D ladder (see Q3): build the HTML/SVG ladder first; it is the product on every tier. The medallion upgrade ships only if AS-01 and AS-02 assets meet the bar, and it keeps a fixed camera and the identical layout. (4) **Price on the home ladder** comes from the existing estimate endpoint, which already answers signed out (unslop B4 saw "Estimate USD 5.20" signed out). It is debounced 400 ms and hidden on error, never hard-coded. No text entrance; the only authored motion is the ladder settling once (600 ms). | A pinned scroll story is still a story told by the scroll, not by the product. It costs a screen-and-a-half of hijacked scroll for content the hero already shows. Picture-led heroes reintroduce the very problem all five of us diagnosed (scenery standing in for the product). Making 3D optional on a complete 2D ladder removes the conflict's risk: if the medallions don't reach quality, nothing is lost. |
| Q2 | AMEND | **Agree on the core:** no scroll-driven story in any medium. **On size:** I accept the others' framing for real delivery. My 1.5–3 MB/10 s figures were HEVC from Ken-Burns stills, and HEVC is not universal (Firefox needs H.264 or AV1). Real footage costs 1.5–2.5× more. So: size is a **secondary** blocker; **content (no visitor data) and mobile scrubbing are the primary** ones. **Optional clip:** one-shot, not a loop (agree with unslop, taste, threejs). A loop is ambient motion that needs a Pause control, and it competes with the interactive ladder. It ends on the ladder's exact first frame. **Override spec:** include **one merged spec**, labelled "not recommended", so the owner sees the cost if they insist: 12 s, 1080p, AV1 4 Mbps plus H.264 6 Mbps fallback, keyframe every 6 frames, 720×1280 phone cut, poster per chapter, reduced motion = posters (uxpro A8 numbers, which cover the widest codec set). | Bytes measured with one codec misled the comparison; I correct my framing. Giving the owner a single costed override is more honest than refusing one. Five overrides would be noise. |
| Q3 | AMEND | **Merged spec (replaces my §4 where they differ; becomes IMPECCABLE-047 as amended).** (a) **3D:** a complete 2D HTML/SVG ladder on every tier. Optional 3D medallions on Full only, with fixed camera and pixel-identical layout. Ship 2D first. (b) **Invalid goal:** **clear the target and announce it** (taste, uxpro, threejs). The note must be visible as well as announced: an inline amber line "Goal cleared: it was below your new rank, Mythical Glory." stays until a new goal is picked, with Continue disabled and its reason shown. (c) **Picker model:** the ladder **is** the picker and replaces both 10-card grids (uxpro, mine). Two radiogroups share one track, with an explicit "Editing: Current / Goal" switch. (d) **Orientation:** **horizontal** track at ≥ 768 (taste, uxpro, threejs). I drop the arc: horizontal reads left to right, keeps labels level and needs no special phone geometry. (e) **Placement:** **integrated in the Goal card** (uxpro). Because the ladder is the picker, picture and picker cannot separate. Only the estimate summary is sticky. Division and stars sit directly under the track. (f) **Drag:** not required. Click, tap and arrow keys are the input. Drag is optional on fine pointers only, with pointer capture and snapping. **No touch drag**, because it fights page scroll. (g) Sizes: stops 48 px, current 64 px, goal 72 px on desktop; 40 px stops on tablet; phone as in R-061. | (b): clearing is safe once it is visible and announced. My "silent changes are worse" objection is met by the persistent inline note. (d): the arc buys character at the cost of label legibility and responsive complexity; horizontal is the stronger Operate choice. (f): touch drag on a horizontal track inside a vertically scrolling page is a gesture conflict. |
| ID | AMEND | **Merged identity.** (1) **No scenery at all:** no painting and no key art (mine and threejs; object to unslop's night mountain, taste's champion and uxpro's arena). The brand subject is the climb itself: emblems, distance, real prices. (2) **Role of 3D:** optional medallions on the ladder, Full tier only, on a complete 2D baseline (as Q3a). (3) **Motion:** no pinned scroll moment and **no text entrance** (agree with uxpro). One authored moment, the ladder settle, at 600 ms. **One easing curve** product-wide, `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals (closest to unslop's and taste's). (4) **Status colour:** see R-004 (merged amber/rose/neutral). (5) **Font:** **Playora Sans** plus Geist Mono (verified in `tokens.css`). Hex values: use the current tokens (`#06110D` ground, `#5BE3A0` jade, `#E8C98A` champagne). My values were approximations; I withdraw them. | Every scenery option is still an illustration standing in for the product, and all three are new paintings the owner would have to commission and maintain. One easing curve and no text motion keep Operate surfaces calm. The font question is settled by the code. |
| R-001 | AMEND | Remove all generated paintings. Replace them with **no scenery**: rank emblems or medallions, product renders (diamonds, pass), seller screenshots and real UI. Licensed **official** game key art is allowed only as a small hub/directory thumbnail (≤ 160×90), never as a full-bleed backdrop. | See ID(1). A small licensed thumbnail is identification, not decoration, so it may stay. |
| R-002 | AGREE | Unslop: remove the jade rim; radius 12 and a 1 px hairline on surfaces only. | Jade must mean action; a rim on every image spends the accent. |
| R-003 | AGREE | Unslop's radius and spacing set; no card inside a card. | Matches my nested-card findings (033, 034). |
| R-004 | AMEND | **Merged:** one status per row, as **icon + word**. Colour is reserved: **amber** = the customer or booster must act; **rose** = failed or blocked. **Neutral `--text-2`** for in progress, done (with a check icon) and ended. No blue/sky family. Text plus a 6–8 px dot in lists; a pill only in the record header. | Unslop is right that many hues dilute meaning. Uxpro is right that urgency must be visible. Two reserved colours carry both. Blue adds a hue the brand doesn't use. |
| R-005 | AGREE | Uxpro: links are jade, or underlined in body copy. | Same as my admin overview finding. |
| R-006 | AMEND | **Merged:** "15 Nov, 09:12" (no weekday; I drop mine), with the year added outside the current year. Relative time ("2 h ago") **only under 24 h in lists and activity**, with the absolute time in `title` and `aria-label`. Time zone shown **only when it differs from the viewer's**. Ranges "15–17 Nov". No seconds. | A weekday adds width for little value. Relative time beyond a day forces mental arithmetic. A zone label on every line is noise when it is the viewer's own. |
| R-010 | AMEND | Agree: staff portals have no art, and consent goes above the button. **Customer art: none** (I withdraw my optional vignette; agree with unslop and uxpro). **Placement:** centred is acceptable **if** the error slot reserves its height, so nothing moves when an error appears. Otherwise top-align. | The shift I measured is solved by the reserved slot, so I needn't insist on top alignment. |
| R-012 | AGREE | Uxpro: "Enable authenticator" primary, Cancel as a neutral text button. | Inverted hierarchy on a security step is a real fault. |
| R-013 | AGREE | Unslop: refresh on focus, visibility and after actions; one quiet icon button only on staff queues. | Manual refresh on customer pages signals unreliability. |
| R-014 | AGREE | Taste: workspace h1 at 32 px in a 64 px page-header row. | Operate pages need the space. Please note taste's own 40/32 discrepancy; I support 32. |
| R-015 | AGREE | Taste: drop repeating panel h2s. | Same as part of my 033. |
| R-018 | AMEND | Remove the story, portal, item and moment scenes, the dioramas, depth pipeline and posters. **Keep the scene host and Stage lazy mount only if the optional ladder medallions ship** (Q3a); otherwise remove `three.*` from the storefront entirely. Replace the footer "Animated scenes" control with a **"Motion: Auto / Reduced"** setting in Preferences. Always respect `prefers-reduced-motion`. | Ties the engine's survival to the one decision that needs it. A footer control for decorative scenes has no job once the scenes are gone. Motion preference belongs with account preferences. |
| R-019 | AGREE | Threejs: no 3D in staff apps; a read-only 2D ladder may be reused. | Operate surfaces. |
| R-020 | AMEND | As Q1: ladder-led one-screen hero, then four service doors (product imagery per R-034, or text rows if those assets are declined), How buying works, featured offers, reviews and FAQ. Natural section heights, no pinned or scroll-linked sections. | See Q1. |
| R-021 | AMEND | As Q2. | See Q2. |
| R-022 | AGREE | Unslop: removed with R-020. | Moot after removal. |
| R-025 | AGREE | Taste: removed with R-020/R-041. If any painted stage survived, cap magnification at 1.25 device pixels per source pixel. | Moot after removal. |
| R-026 | AGREE | My finding. Keep its **independent** parts even after the story is removed: `scroll-margin-top` on every anchored heading under sticky chrome, and no wallet refetch or re-render on same-page hash changes. | These two faults outlive the story. |
| R-028 | AGREE | Uxpro: removed by R-020. | Moot after removal. |
| R-029 | AGREE | Uxpro: the 2D ladder is the reduced state, with no separate poster. | Matches Q3a. |
| R-031 | AGREE | Moot if posters are removed (they are, under R-018/R-020). | — |
| R-032 | AMEND | **Ladder-led hero** (threejs, uxpro, mine). Desktop: the h1 and one line on the left (5/12); the Rank Ladder on the right (7/12) with the live estimate under it. Primary "Build this climb"; secondary text link "Browse packages". Services as a quiet text row under the fold line, not a 2×2 grid. **No picture.** Tablet: stacked, h1 at 40 px over at most three lines. Phone: h1 first, then a compact ladder (two selects plus a 12 px track), then the button. No art. | One primary action, one object. "Choose a service" is not an action; "Build this climb" is the product's strongest one. |
| R-033 | AGREE | Uxpro: remove the text fade; the h1 is visible at first paint. | The LCP element must never fade. |
| R-034 | AMEND | Remove the swap (all). **Hub service cards:** new product-true imagery (uxpro, impeccable, threejs: AS-03 to AS-05). **If the owner declines those assets, fall back to unslop's text rows** with a real count or starting price. Never keep the current violet card art (object to taste on that point). | The current card art is a second unrelated set, and violet besides. |
| R-036 | AGREE | Unslop: "Support answers 24/7" or remove. | — |
| R-037 | AGREE | Unslop: full-width game rows; coming games as a text list. | — |
| R-038 | AGREE | Unslop: one navigation per job; the game bar carries the sections. | Duplicate chrome on Operate-adjacent pages. |
| R-039 | AMEND | Hub hero: **no painting** (unslop). A licensed official key-art thumbnail is allowed beside the title (≤ 160×90). Whole-card service links, with the "Explore" links removed (uxpro). No full-bleed per-game key art (object to taste) and no A2 arena (object to uxpro). | See ID(1). |
| R-040 | AMEND | **Remove the floating aside** (uxpro, mine). Each package card already shows its rank pair, which is the right pattern. Add **one** full-width "Custom boost" band at the top (taste) holding a compact, **idle** 2D ladder and "Build a custom boost". It does not follow hover. Grid: 3 columns ≥ 1280, 2 columns 768–1279, 1 below. Scope as three short facts, not a truncated paragraph. | A hover-following preview duplicates what the hovered card already shows. An idle band gives the custom path a home without motion tied to the pointer. |
| R-041 | AMEND | As Q3 (merged spec; IMPECCABLE-047). | See Q3. |
| R-042 | AMEND | **Clear the target and announce it** (taste, uxpro, threejs). I change my position. **Add** a visible inline amber note that persists until a new goal is chosen: "Goal cleared: it was below your new rank, Mythical Glory." Continue disabled with the same reason. The summary live region says "Choose a goal above Mythical Glory". **No auto-advance:** never choose a goal for the visitor. | The visible persistent note answers my objection to silent change. Auto-advance would pick a price-bearing goal the visitor didn't choose. |
| R-044 | AGREE | Unslop: Continue validates, stays on Goal, focuses the first invalid group, and the estimate shows only for a valid pair. | Matches my 020. |
| R-045 | AGREE | Taste: the live estimate runs on the Goal step, 400 ms debounce, same-height "Updating…", API value only. | Core to the ladder's purpose. |
| R-046 | AMEND | Mechanism: **integrated**. The ladder is the picker inside the Goal card (uxpro), so nothing can separate. I withdraw my sticky-card mechanism. Only the estimate summary is sticky. | Integration removes the problem instead of managing it. |
| R-052 | AGREE | Threejs: in the redesign the current endpoint never acts as a target button. | — |
| R-054 | AGREE | My finding: unique accessible names. In the merged ladder: "Current division", "Goal division", "Current stars", "Goal stars". | — |
| R-061 | AMEND | **Merged:** the phone has one sticky element only, a **64 px bottom bar** that appears once both ranks are chosen: "Epic V → Legend I" on the left; the champagne estimate (or "Updating…") and Continue on the right; safe-area padding. Before both ranks are chosen there is no bar; an inline line under the ladder says what's missing. Phone ladder: two "Current" / "Goal" rows that open a bottom sheet of 10 emblems (64 px) (uxpro), plus a 12 px mini track. The goal card gets `scroll-margin-bottom` equal to the bar height. | Combines uxpro's "only when meaningful" with unslop and threejs's single sticky surface. A Continue that can't succeed should not be on screen. |
| R-062 | AMEND | Goal = ranks, divisions and stars **plus play mode** (uxpro): play mode changes price, so it belongs where the estimate is first shown. Details = region and server (merged into one "Where you play" select per R-064), lane and heroes, win rate, timing and coupon. One Continue (the sticky summary). "How pricing works" as a link under the estimate. Remove "Price & selections". | I move from "play mode on Details" to "on Goal" because the estimate must be complete on the Goal step (R-045). |
| R-064 | AGREE | My finding. | — |
| R-065 | AGREE | Uxpro: "Epic II ★1 → Mythic ★1" recap format. | Consistent with the ladder summary line. |
| R-066 | AMEND | **Diamonds:** keep the typographic amount tile as the **default** (unslop, mine), not only a fallback. It is honest, fast and reads at any size. **Passes and bundles:** a product render (AS-07) or a typographic tile ("Weekly / Diamond Pass"); **never the logo**. **Supplier quantity:** removed from cards; a "Packs" stepper with the resulting total only on the item page when quantity is choosable (uxpro). Fixture part: the 0.5 value and "Sandbox" label are fixture data; the design rule stands either way. | A tier render of a diamond pile says less than "275 Diamonds" set large. Taste's renders are welcome for passes, where no number carries the product. |
| R-069 | AGREE | My finding: amber caution style, not champagne. | — |
| R-070 | AGREE | Fixture-suspect accepted. The typographic fallback (emblem, counts) stands, and stand-in art must never be labelled "Reviewed screenshot". | — |
| R-072 | AGREE | Taste: keep, with the secondary actions as text buttons. | — |
| R-073 | AGREE | Text-only cards (unslop, impeccable): kicker, title, mono date and read time. Object to taste's designed covers. | Designed category covers are new decorative artwork that says nothing per article. |
| R-074 | AMEND | Redesign the page as rows (Paying, Safety, Refunds) with 1 px rules and no bullets for single sentences (taste). Its first section reuses the **ladder plus four-step track** from home, **not** a three-chapter story (no story exists under Q1). | Follows Q1. |
| R-075 | AMEND | Agree with unslop and taste on width: two columns at ≥ 1200 (main 8/12 "Needs you" then "In progress"; rail 4/12 wallet summary and next session), max width 1120. **Plus** my content polish: product names in "Pay for …" rows, and no "Mobile Legends" as a row title. **Placement note:** my IMPECCABLE-030 was a **keep of the content**, not a position on width. It should be recorded as compatible with unslop and taste, not as the opposing side. | Correcting how my finding was read; the layouts agree with my booster spec (032, 7/12 + 5/12). |
| R-079 | AMEND | **Merged:** the moment lives **inside the top status card**. Payment: the "Paid" step segment fills over 320 ms and the check icon scales 0.8 → 1 over 200 ms. The amount appears static, in champagne. Boost completed: the order's own 2D ladder (current → reached) fills once over 600 ms, with the 3D medallion turn only if 3D ships. Copy: "Payment received. We're assigning a booster." / "Boost completed: Legend V reached." No painting, no separate region, played flag per R-078 (on-screen only), reduced motion instant. Unslop's "remove only" is the acceptable fallback if the ladder is not built. | Combines uxpro's status-card placement, threejs's ladder order variant and my step-track fill. Placement in the status card fixes the below-the-fold problem by construction. |
| R-080 | AGREE | Taste. | — |
| R-081 | AMEND | Fix the labels and help (both). **Form container:** a **full page** at `/sell/new` with the three steps as a stepper (my position), because it has uploads and a video. **Taste's validation rules apply** either way: focus the first wrong field, and show a count summary only with four or more failures. | A dialog with uploads, three steps and auto-open over a chooser is fragile (cut off at 900 px; uploads lost on Escape). |
| R-082 | AGREE | Uxpro: collapsible groups, current expanded, ⌘K kept. | — |
| R-084 | AGREE | Taste. | — |
| R-085 | AGREE | Fixture-suspect accepted for the copy. Filter chips and rows instead of nested cards stand regardless. | — |
| R-086 | AGREE | Taste: one filter bar. | — |
| R-088 | AMEND | **Merged:** below 768, editors show a **read-only summary** with the notice as a full card ("Editing needs a larger screen", icon, "Open on a computer"). Card actions become secondary **"View"** links. Read-only lists stay usable. | Uxpro's keep-plus-better-card and unslop and taste's "no edit affordance on a locked editor" combine cleanly. |
| R-089 | AGREE | My finding. | — |
| R-091 | AGREE | Uxpro: below 1024 a card list; otherwise a sticky first column and an edge fade; pills never truncate. | — |
| R-095 | AGREE | Uxpro. | A destructive action must not be primary. |
| R-096 | AGREE | Uxpro. | — |

Other text in `impeccable/round-1.md`, verbatim:

> # Impeccable: round 1 responses (15 November 2026)
>
> **Lens.** The impeccable skill. Persuade surfaces (home, hub) need one authored idea grounded in the product. Operate surfaces (configurator, workspace, admin, booster) need precision and known patterns.
>
> **Corrections to my own positions this round.** I changed my mind where another reviewer's position is better:
> - **Ladder shape:** horizontal instead of my rising arc (Q3).
> - **Invalid goal:** cleared and announced, instead of kept with an amber path (Q3, R-042).
> - **Customer sign-in:** no art, and the card stays centred with a reserved error slot (R-010).
> - **Date format:** no weekday (R-006).
> - **Override spec:** one merged override spec for the owner, clearly not recommended (Q2).
>
> **New ID.** My Climb specification (findings §4, "What it should be") gets the ID **IMPECCABLE-047 · Rank Ladder specification** (P1, replace). It is amended below by Q3.
>
> **Font check, for ID.**
> - `frontend/app/ui/tokens.css` declares `font-family: "Playora Sans"` (with a "Playora Sans Fallback" metric face) and `"Geist Mono"`. My "wide grotesk" is Playora Sans.
> - The history record calls it a Playora Sans subset. Uxpro's "Mona Sans" is very likely the upstream family that subset comes from.
> - Use the name **Playora Sans** in the register.
>
> ## Objections to items already marked agreed
>
> None.
>
> ## Placement check of my findings
>
> All 46 IMPECCABLE IDs are placed. Notes:
> - **IMPECCABLE-030 → R-075:** recorded as "keep, does not address width", which is correct. But it should not be read as opposing a wider layout. See my R-075 answer: I agree with the two-column layout.
> - **§4 Climb spec:** now **IMPECCABLE-047 (P1, replace), "Rank Ladder specification"**, amended by my Q3 answer. Please list it under R-041.
> - **§3.2 table, impeccable column:** after this round, Orientation = horizontal; Placement = integrated in the Goal card, with only the summary sticky; Invalid goal = cleared, announced, with a persistent inline note; 3D = optional on Full over a complete 2D ladder; sizes 48/64/72 px.
> - **§2.1:** correct as recorded. My framing of size is amended in Q2.
> - **§4.1:** the font is Playora Sans (verified). My hex values are withdrawn in favour of the current tokens.

### Responses: threejs

Source: `threejs/round-1.md`.

| Item | Response | Position or change | Reason |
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

Other text in `threejs/round-1.md`, verbatim:

> # threejs: round 1 answers (15 November 2026)
>
> Judged through the `threejs-*` skills (scene, animation, html, interaction, accessibility, performance, assets), now with the other four positions in front of me. Where another position is better I say so and change my own; where I hold, I give the reason. Items outside 3D and motion are answered on usability and consistency grounds, and say so.
>
> **Changes of mind in this round** (summarised; details in the rows):
> - 3D medallions become a **Full-tier-only progressive enhancement** (not Light), and if the 3D medallion asset (threejs A-01) is declined there is **no 3D at all**: I withdraw my "disc with the 2D art" fallback, because a flat sprite on a disc does not justify loading three.js.
> - I adopt **impeccable's** invalid-goal handling (keep the goal, mark it invalid, one-tap fix) over my own "clear it".
> - I adopt the **ladder-as-picker** model (uxpro, impeccable) and drop my "radio cards stay beside the ladder". My own 360 px sticky column cannot fit ten ≥ 44 px stations, so my layout failed my own target-size rule.
> - I withdraw **drag** on the ladder.
> - I accept a **real estimate on the home ladder** when the existing endpoint returns one signed out; none otherwise.
> - I remove the **footer Animated scenes control**.
> - I accept providing **one override spec** for scroll video, so the owner can decide with numbers.
>
> ## Notes on items already marked agreed
>
> - **No OBJECT.**
> - **R-068 (shop item gem scene):** I accept a **1:1** frame (four reviewers) instead of my 16:10; my asset A-03 should be re-specified as 1:1 masters at 1200×1200 with alpha. This is a concession, not an objection.
> - **R-063 (package):** agreed; with Q3 the package uses the read-only ladder (no stations interactive, no 3D below Full).
>
> ## Check of my findings in the register
>
> All 29 threejs IDs are placed, and placed correctly (§10 rows `THREEJS-001` … `THREEJS-034`). Two clarifications for the parent:
> - **R-001** says I want "no scenery"; under my amended position I accept licensed game key art as game identity on `/games` and the hub (thumbnail or ≤ 240 px band).
> - **§8.2** (lighting): my position is now "`RoomEnvironment` first, HDR only if review finds flat rims" (R-018), so the AS-02 / A-02 conflict narrows to a review-time decision.
>
> ## Counts
>
> AGREE 43 · OBJECT 0 · AMEND 20 (63 items).

### Round 1 outcome

Recorded by the parent's records agent on 15 November 2026. Rules applied strictly: **closed-agreed** only when all five AGREE on one position, or every AMEND converges on one wording that every other answer already accepts; **narrowed** when some sub-points converged; **open** when the conflict is unchanged. The register's matching item carries the same text.

**Summary.** 63 items: 37 R items closed-agreed; 22 R items and all four sections (Q1, Q2, Q3, ID) narrowed; none open. Two items already agreed at round 0 are reopened: R-043 (unslop AMEND) and R-077 (unslop's placement note moves content into it). Threejs's note on agreed R-068 (accepting a 1:1 frame) is a concession, recorded in the register, not a reopening.

**Interpretation notes.**
- R-033: uxpro answered OBJECT, but the objection targets the hero text entrances of unslop §2 and taste §1, which both withdrew in the same round; uxpro's stated position equals the item. Recorded as closed-agreed.
- R-010: impeccable's AMEND accepts a centred card with a reserved error slot "Otherwise top-align"; the four others say top-aligned. Recorded as closed-agreed on top-aligned, which every answer accepts.
- R-013: uxpro's AGREE adds a muted "Updated 2 min ago" line not in the item; recorded as narrowed so the others can answer it.
- R-061: taste AGREEs to "unslop and threejs"'s merged sticky ladder bar, which both of those reviewers withdrew in the same round. Recorded as taste's position as written.
- R-046: threejs AGREEs to "impeccable: the whole Your goal card sticky", impeccable's round-0 position, which impeccable withdrew in the same round. Recorded as threejs's position as written.
- R-040: uxpro and threejs AGREE to "uxpro and impeccable"; impeccable's round-1 answer adds a top custom-boost band that uxpro's and threejs's answers do not mention.
- Q3 orientation: threejs adopts impeccable's rising arc while impeccable withdrew it for horizontal.

| Item | Responses (round 1) | Outcome | Settled or agreed position | Remaining question |
|---|---|---|---|---|
| Q1 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No scroll-linked or pinned content (taste withdrew its pinned story); the hero is led by the interactive Rank Ladder (unslop and taste moved); price only from the real estimate, hidden otherwise; no hero text entrance; the only authored moment is the ladder filling once (all five). | Is any optional backdrop allowed, is there 3D on the home ladder, and what does "How buying works" show? |
| Q2 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No scroll-driven story in any medium; content is the decisive reason and size secondary (all five, impeccable reframed its numbers); any optional clip is a one-shot, not a loop (uxpro moved), ending on the live ladder layout; one override spec is kept, labelled not recommended (impeccable and threejs moved). Taste: no clip by default. | Clip length and devices; the override spec's length, resolution and codecs. |
| Q3 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | One rank-ladder component; complete 2D HTML/SVG ladder on every tier, optional 3D only on Full with identical layout and fixed camera; the ladder is the picker and both 10-card grids are removed (taste and threejs moved); no camera moves; real keyboard controls; estimate from the API; Details step without the stage. | Invalid-goal handling, orientation, what is sticky, which stations are 3D, how current is set, sizes, phone form, drag. |
| ID | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Evolve; keep the green-black ground, jade for actions only, champagne for money only; use the shipped tokens (`#06110D`, `#5BE3A0`, `#E8C98A`) rather than approximations; no generated scenery in the product; no pinned scroll moment and no text entrance; the font is Playora Sans (a renamed Mona Sans Latin subset under the OFL) with Geist Mono (all five). | Optional hero backdrop, licensed key-art size, 3D scope, the easing curve(s) and status colour. |
| R-001 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Remove every generated painting (all five; taste withdrew its champion key art and per-game generated art; unslop withdrew its required night-mountain scene). Replace with product material: emblems or medallions, item renders, seller screenshots, real UI. No characters, no scenery on sign-in, sell, order records or service cards. | Is any optional scenery allowed, and how big may licensed game key art be? |
| R-002 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Remove the jade rim from every picture. Images use radius 12 and a 1 px hairline only when they sit on `--surface-1`; full-bleed images have no frame. Contributors: unslop (UNSLOP-017); AGREE from taste, uxpro, impeccable, threejs. | — |
| R-003 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Unslop's token set: controls radius 8, cards 12, panels and dialogs 16, nested radius = outer − padding (minimum 4); no card inside a card (a hairline divider instead); 4 px grid; page gutters 64 / 32 / 24 / 16 px at 1440 / 1024 / 768 / 390. Contributors: unslop (UNSLOP-045); AGREE from all four others. | — |
| R-004 | unslop AMEND, taste AGREE, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Status is shown as a word with one indicator per row (no rows with several pills); amber means "your move"; rose means failed or blocked; jade is never a status colour; admin tables omit the default state. | Pill or dot, which hue (if any) marks "PLAYORA is working", whether "done" is green, and where icons appear. |
| R-005 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Every link is jade, or underlined when it sits in body copy. Contributors: uxpro (UXPRO-070); AGREE from all four others. | — |
| R-006 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | "15 Nov, 09:12", with the year only outside the current year; never seconds; ranges "15–17 Nov"; relative time only under 24 h, with the absolute time in `title` and `aria-label`; time zone shown only when it differs from the viewer's (all five); unslop's customer forecast copy (taste accepts it here; see R-077). | Is a weekday shown on session and schedule times, and exactly where does relative time apply? |
| R-010 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | closed-agreed | All three sign-in portals have no art (customer included). One card, about 400 px wide, on the ground colour, horizontally centred and top-aligned at `margin-top: clamp(48px, 12vh, 120px)` so an error line grows downward and never moves the button. Order: wordmark, h1, portal label for staff, email, terms checkbox above the primary button, primary, "Lost access to your email?" link. Contributors: unslop and uxpro (no art), impeccable (top alignment, IMPECCABLE-016), taste and threejs (AGREE in substance). Note: impeccable's answer also accepts a centred card if the error slot reserves its height, and accepts top alignment otherwise; the closed wording is top-aligned, which every answer accepts. | — |
| R-012 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | "Enable authenticator" is the primary jade button, full width, 48 px, disabled styling until six digits are entered, Enter submits; "Cancel setup" is a neutral text button beneath it. The QR, setup-key disclosure, expiry and code input stay. Contributors: uxpro (UXPRO-079); AGREE from all four others. | — |
| R-013 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | narrowed | Refresh on focus, visibility and after actions; one quiet 16 px icon button with a "Refresh" tooltip only on staff queues (admin orders, support, finance). All five AGREE to unslop's spec. | Add uxpro's muted "Updated 2 min ago" line where data can be stale? |
| R-014 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Workspace and admin h1 at 32 px, weight 600, line-height 1.15, in a 64 px page-header row with the h1 left, the primary action right and a 1 px bottom line. Contributors: taste (TASTE-020; its §1 "40 px" was an error, now corrected by taste); AGREE from all four others. | — |
| R-015 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Drop any panel h2 that repeats the page title; tabs carry no extra h2 (covers `/booster/wallet`, `/account/wallet`, `/admin`). Contributors: taste (TASTE-012), impeccable (the admin h2 in IMPECCABLE-033); AGREE from all. | — |
| R-018 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Remove scene-story, scene-portal, scene-item, scene-moment, the dioramas, depth pipeline, effects, painted route and all posters (all five). three.js, the renderer host and the Stage lazy mount survive only if the optional medallions are approved (all five); otherwise three.js leaves the storefront. The footer "Animated scenes" control is removed; the OS reduced-motion setting is always honoured (all five). The admin/booster boundary check stays. | Is there a motion switch in Preferences when no 3D ships, where may three.js load, and are threejs's budgets and HDR rule adopted? |
| R-019 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The admin and booster apps stay free of 3D: no canvas, no decorative motion. A read-only 2D ladder may be reused in admin order views without importing three.js. Contributors: threejs (THREEJS-031); AGREE from all. | — |
| R-020 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No scroll-linked or pinned section; natural section heights; ladder-led hero; price only from the real estimate, hidden otherwise (all five, see Q1). | What follows the hero, in which order, and what does "How buying works" show? |
| R-021 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No scroll-driven story in any medium; content (no visitor data, uneven mobile scrubbing) is the decisive reason and size is secondary; any optional clip is a one-shot, not a loop, ending on the live ladder layout; one override spec is kept, labelled not recommended (all five, see Q2). | Clip length and devices, and the override spec's length and resolution (see Q2). |
| R-022 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Removed with the story (R-020); no fallback spec needed. Contributors: unslop (UNSLOP-002); AGREE from all. | — |
| R-025 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Removed with the story and the stage (R-020, R-041). If any painted stage survived, cap magnification at 1.25 device pixels per source pixel. Contributors: taste (TASTE-031, TASTE-049); AGREE from all. | — |
| R-026 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The story stage defect is moot with R-020. Two independent faults are fixed regardless: `scroll-margin-top` on every anchored heading under sticky chrome, and no wallet refetch or re-render on same-page hash changes. Contributors: impeccable (IMPECCABLE-042); AGREE from all, each naming the two independent fixes. | — |
| R-028 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Removed by R-020. Contributors: uxpro (UXPRO-038); AGREE from all. | — |
| R-029 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The 2D ladder is the reduced state; there is no separate poster state. Contributors: uxpro (UXPRO-007); AGREE from all. | — |
| R-031 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Posters are removed (R-018, R-020); any image that survives is frameless, with the frame drawn in CSS only. Contributors: impeccable (IMPECCABLE-039); AGREE from all. | — |
| R-032 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Ladder-led hero with no picture first; h1 visible at first paint; secondary text link "Browse packages"; at 768 the ladder stacks under the h1 (40 px, at most three lines); at 390 the h1 comes first, then the compact ladder; no picture before the h1 (all five). | Primary label, services presentation, the fact line and any optional backdrop. |
| R-033 | unslop AGREE, taste AGREE, uxpro OBJECT, impeccable AGREE, threejs AGREE | closed-agreed | No entrance animation on hero text: the h1 is at full opacity at first paint; the only authored hero motion is the ladder fill. Contributors: uxpro (UXPRO-001); unslop and taste withdrew their hero text entrances; impeccable and threejs AGREE. Note: uxpro answered OBJECT, directed at the unslop §2 and taste §1 entrances, which both withdrew in the same round; uxpro's stated position is identical to the closed one. | — |
| R-034 | unslop AMEND, taste AGREE, uxpro AGREE, impeccable AMEND, threejs AMEND | narrowed | Remove the hover swap (all). Never keep the current or violet card art (taste withdrew its keep). Whole-card links. Text rows with a real count or starting price are the fallback when no imagery exists. | Are commissioned product images the default for the four service cards, or are cards text-led? |
| R-036 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | "Support answers 24/7" as one 14 px line, or remove the label. Contributors: unslop (UNSLOP-020); AGREE from all. | — |
| R-037 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Live games as full-width 120 px rows (160×90 key-art thumbnail only if licensed, name 24/30, services with counts, "Open" arrow); coming games as a plain text list with "Get notified" if alerts exist. Contributors: unslop (UNSLOP-022); AGREE from all. | — |
| R-038 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | On game pages the site header keeps the logo, "Games ▾", Help and account; the game bar carries the sections; one underline. Contributors: unslop (UNSLOP-030); AGREE from all. | — |
| R-039 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No painting and no repeat of the home art on the hub; whole-card service links; the separate "Explore" links removed; no generated per-game art (taste withdrew it). | Is the game's licensed key art shown on the hub, and at what size? |
| R-040 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AGREE | narrowed | Remove the floating aside; keep the 2D rank pairs on package cards; no hover-following ladder (unslop and threejs withdrew theirs); whole-card links (all five). | Does the page get a custom-boost entry, and in what form; which grid breakpoints? |
| R-041 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | See Q3 settled points: one component; a complete 2D HTML/SVG ladder on every tier; optional 3D only on the Full tier with identical layout and a fixed camera; the ladder is the picker and both 10-card grids are removed; no camera moves; no drag (four of five); real keyboard-usable controls; estimate from the API. | See Q3 open points. |
| R-042 | unslop AMEND, taste AGREE, uxpro AMEND, impeccable AMEND, threejs AGREE | narrowed | Never a silent change; a visible inline message that persists; invalid values excluded from the summary and estimate; no auto-advance to a goal the visitor did not choose. The interim client fix (stop exempting the checked card: `below = !checked && …`) ships before the redesign (unslop, taste, uxpro). | Keep the invalid goal or clear it; how the invalid stretch is drawn; Continue state. |
| R-044 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Continue on Goal validates current, target and required stars; on failure it stays on Goal, focuses the first invalid group and shows "Choose your current rank" / "Choose a target rank" (14 px, alert icon); the estimate is requested and shown only for a valid pair; `?step=` matches the visible step. Contributors: unslop (UNSLOP-012); AGREE from all. | — |
| R-045 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The live estimate runs on the Goal step: 400 ms debounce, a same-height "Updating…" skeleton, always the API value. Contributors: taste (TASTE CLIMB-10); AGREE from all. | — |
| R-046 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AGREE | narrowed | Picture and picker stay together because the ladder is the picker (all five). | What, if anything, is sticky at ≥ 1024? |
| R-052 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | In the ladder the current endpoint is never a target control; it focuses or sets the current-rank editor. Contributors: threejs (THREEJS-012); AGREE from all. | — |
| R-054 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Unique accessible names: "Current division", "Goal division", "Current stars", "Goal stars", "Raise goal division". Contributors: impeccable (IMPECCABLE-008); AGREE from all. | — |
| R-061 | unslop AMEND, taste AGREE, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | One sticky element on phones, at the bottom, 64 px, safe-area padding, the estimate in champagne tabular figures, `scroll-margin-bottom` on the goal card so the bar never covers a field; no separate top sticky ladder bar (unslop and threejs withdrew theirs). | When does the bar appear, and what does Continue do before the goal is valid? |
| R-062 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Play mode moves onto the Goal step because it changes the price (all five; unslop and impeccable moved). One Continue (the summary's); "Price & selections" removed; "How pricing works" as a link under the estimate. | Where do region and server go, and are they merged? |
| R-064 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | narrowed | Timezone as a pre-filled searchable select; one package visual at the top only; stored fields unchanged (all five). | Merge Region and Server now, or label them distinctly until staff edit the catalog? |
| R-065 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Use the rank recap format "Epic II ★1 → Mythic ★1"; where star counts remain in words, pluralise with `Intl.PluralRules`. Contributors: uxpro (UXPRO-078); AGREE from all (unslop and impeccable name the recap format, taste `Intl.PluralRules`). | — |
| R-066 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Never the "P" logo; the typographic tile ("275 / Diamonds", tabular) is a designed state; remove "For quantity …" from cards; on the item page a "Packs" stepper with the resulting total only when quantity is choosable; the 0.5 value and Sandbox label are fixture data (all five). | For diamond packs, is the typographic tile the default even when renders exist? |
| R-069 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The region notice uses the amber caution style with a 16 px info icon; champagne is for money only. Contributors: impeccable (IMPECCABLE-023); AGREE from all. | — |
| R-070 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Listings without their own screenshot get a typographic card: the rank emblem at 64 px and tabular hero and skin counts on `surface-2`; never shared key art; never label stand-in art "Reviewed screenshot". All five accept that the identical art is fixture data; the fallback stands. Contributors: uxpro (UXPRO-034), impeccable (IMPECCABLE-025); AGREE from all. | — |
| R-072 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Keep the account detail purchase summary; "Refresh availability & terms" and "Save to favorites" become text buttons in one row under the primary. Contributors: taste (TASTE-034); AGREE from all. | — |
| R-073 | unslop AGREE, taste AMEND, uxpro AGREE, impeccable AGREE, threejs AGREE | narrowed | Text-led cards by default (kicker, title, mono date and read time); never print "Artwork unavailable"; remove the caption (all five). | Allow owner-supplied category covers (A4) at all? |
| R-074 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No pinned story; Paying, Safety and Refunds as two-column rows with 1 px rules; no bullets for single sentences (all five). | What opens the page? |
| R-075 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AGREE | narrowed | Two columns with a rail; one max width of 1120 px for every workspace page; impeccable's content polish (name the product in "Pay for order …", no "Mobile Legends" as a row title). Impeccable clarifies IMPECCABLE-030 kept the content and agrees with the wider layout. | Breakpoint and rail contents. |
| R-079 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | No painting and no separate moment region; the moment lives in the top status card or panel; payment fills the step track's "Paid" segment over 320 ms with the amount static; a completed boost fills the order's own ladder once; played flag per R-078; instant under reduced motion (all five). | Check icon motion, completion fill duration, and shop/account orders. |
| R-080 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | "Show earlier messages" as a quiet centred 14 px text button (muted, underline on hover); primary emphasis only for "Send message". Contributors: taste (TASTE-042); AGREE from all. | — |
| R-081 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AMEND, threejs AGREE | closed-agreed | The sell flow is a full page at `/sell/new` with a three-step stepper (deep-linkable), not a dialog. Labels "Heroes owned", "Skins owned", "Ranked matches played"; sentence-case help; numeric inputs about 12ch wide; on submit focus the first wrong field, one message per field, and a compact count summary ("4 fields need an answer") only with four or more failures. Contributors: impeccable (full page, IMPECCABLE-029), taste (labels and validation, TASTE-043; taste moved to the page); AGREE from unslop, uxpro, threejs. | — |
| R-082 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Admin sidebar in six collapsible groups (Work, People, Money, Catalog & shop, Content, System) with 32 px headers; only the current group expanded; 36 px items; "Collapse sidebar" as a 32 px icon button in the header; a top/bottom fade when the list overflows; keep ⌘K. Contributors: uxpro (UXPRO-060); AGREE from all. | — |
| R-084 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | h1 "Site content" first, the editor select as a segmented control, the policy note as muted help under it. Contributors: taste (TASTE-036); AGREE from all. | — |
| R-085 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Filter chips like the other admin lists and rows instead of nested cards; if the queue copy is real (not fixture), staff copy such as "Reconciling · 2 provider payments need review". Contributors: impeccable (IMPECCABLE-034); AGREE from all, each accepting the fixture-suspect status of the copy. | — |
| R-086 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | One 12-column filter bar (Report 3, From 2, To 2, Status 2, Search 3) and "Apply", with the preview table directly under it. Contributors: taste (TASTE-046); AGREE from all. | — |
| R-088 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AGREE | closed-agreed | Below 768 every admin editor is read-only: a summary of the record with the notice as a full card (icon, "Editing needs a larger screen. Open on a computer."); no edit tabs or inputs rendered; card "Edit" buttons become secondary "View" links; read-only lists stay usable. Contributors: unslop (UNSLOP-039), taste (TASTE-045), uxpro (UXPRO-063, presentation; uxpro withdrew "acceptable"), impeccable; threejs AGREE with unslop's "no half lock", which this wording satisfies. | — |
| R-089 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Phone admin order rows in three lines (ref and status pill / customer · product / champagne total · updated); catalog cards with 16 px padding. Contributors: impeccable (IMPECCABLE-037); AGREE from all. | — |
| R-091 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Below 1024 wide admin tables switch to a card list (title, status pill, total, updated); pills never truncate. Contributors: uxpro (UXPRO-077); unslop and taste explicitly choose the card list; impeccable and threejs AGREE. | — |
| R-095 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | "Remove window" becomes a 40 px secondary button with rose text and a confirm popover ("Remove this window? Sessions already confirmed stay."); one primary per screen, "Add availability". Contributors: uxpro (UXPRO-051); AGREE from all. | — |
| R-096 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | One-line explanations under each number ("Held until your withdrawal is sent"); long rules behind a "How pay works" disclosure. Contributors: uxpro (UXPRO-053); AGREE from all. | — |
| R-043 | unslop AMEND (answer to an agreed item) | reopened | Agreed at round 0. Unslop AMENDs its own part: it withdraws the request to show "Pick a rank above your current one" visibly on every disabled option, and proposes one inline message under the goal ("Your goal must be above Epic V") with the below-current stops dimmed on the ladder (R-053). | Accept unslop's amended wording for R-043? |
| R-077 | unslop placement note | reopened | Agreed at round 0 (h1 = product title, one status, latest update = newest event). Unslop's placement note moves two parts of UNSLOP-046 here: the staff wording in the customer forecast note and the status change stated twice (sentence plus chips). | Add these to R-077: customer copy "Your booster's schedule changed. We'll confirm a new finish date."; in "Latest update" keep the chips, drop the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip? |

## Round 2

Opened 15 November 2026. Items needing responses: the four sections (all narrowed) and 24 R items (22 narrowed, 2 reopened). Each item gives the remaining question and the current competing positions, so it can be answered without rereading the register. Settled points are not up for answer unless you OBJECT to them explicitly. Answer every item with AGREE (name the position you agree with), OBJECT (with the reason) or AMEND (with the exact change). This is round 2 of at most three; an item still open after round 3 goes to the owner with the positions side by side.

### Items in round 2

#### Q1 · Owner question 1 · narrowed

- **Settled (not for answer):** No scroll-linked or pinned content (taste withdrew its pinned story); the hero is led by the interactive Rank Ladder (unslop and taste moved); price only from the real estimate, hidden otherwise; no hero text entrance; the only authored moment is the ladder filling once (all five).
- **Question:** Is any optional backdrop allowed, is there 3D on the home ladder, and what does "How buying works" show?
- **Current positions:**
  - Backdrop: optional, owner's choice, calm and character-free (unslop); optional abstract visual at the owner's choice (uxpro, ID); none (taste, impeccable, threejs).
  - Home 3D: none on home (uxpro); optional Full-tier medallions over a complete 2D ladder (impeccable, threejs; taste endpoints only); only under the Q3 conditions (unslop).
  - How buying works: three steps Pick / Track / Done with static UI fragments (taste); four-step track (others).
  - Minor: primary "Build this climb" (four) vs "Build your climb" (threejs); ladder fill 600 ms (impeccable, taste, threejs, unslop ≤ 600) vs 300–320 ms (uxpro).

#### Q2 · Owner question 2 · narrowed

- **Settled (not for answer):** No scroll-driven story in any medium; content is the decisive reason and size secondary (all five, impeccable reframed its numbers); any optional clip is a one-shot, not a loop (uxpro moved), ending on the live ladder layout; one override spec is kept, labelled not recommended (impeccable and threejs moved). Taste: no clip by default.
- **Question:** Clip length and devices; the override spec's length, resolution and codecs.
- **Current positions:**
  - Clip: ≤ 4 s, desktop only (unslop); ≤ 4 s once per session (threejs); ≤ 5 s, no pause control needed (uxpro); 3.5–6 s (taste); one-shot ending on the ladder, length not restated (impeccable, earlier 5–6 s).
  - Override: 12 s 1080p, AV1 + H.264, keyframe every 6, phone cut (unslop, impeccable, threejs; uxpro offers its A8 or taste's A7); ≤ 6 s, 960×540, desktop only, HEVC + H.264, ≤ 2.5 MB (taste).

#### Q3 · Owner question 3 · narrowed

- **Settled (not for answer):** One rank-ladder component; complete 2D HTML/SVG ladder on every tier, optional 3D only on Full with identical layout and fixed camera; the ladder is the picker and both 10-card grids are removed (taste and threejs moved); no camera moves; real keyboard controls; estimate from the API; Details step without the stage.
- **Question:** Invalid-goal handling, orientation, what is sticky, which stations are 3D, how current is set, sizes, phone form, drag.
- **Current positions:**
  - Invalid goal: keep and mark (unslop, taste, uxpro, threejs) vs clear and announce with a persistent note (impeccable). See R-042.
  - Orientation: horizontal (unslop, taste, uxpro, impeccable) vs rising arc at ≥ 1024 (threejs, now adopting impeccable's withdrawn arc).
  - Sticky at ≥ 1024: estimate summary only (unslop, taste, impeccable); nothing (uxpro); whole goal card (threejs). See R-046.
  - 3D stations: the two endpoints only (taste, uxpro); medallions on the ladder generally (impeccable, threejs); only if a side-by-side reads better (unslop).
  - Setting the current rank: "Editing: Now / Goal" switch (unslop, impeccable, threejs); a separate "Your rank" control opening a 5×2 grid (taste); two radio groups on one track (uxpro).
  - Sizes (stops / current / goal): 40/56/64 (unslop); 40 / 64 (taste); 56 / 72 / 88 (uxpro, threejs); 48/64/72 (impeccable).
  - Phone: scrollable track with snap (unslop); sticky ladder bar (taste); From/To rows with bottom sheets and a mini track (uxpro, impeccable); 2×5 grid (threejs). See R-061.
  - Drag: none (unslop, taste, uxpro, threejs); optional on fine pointers with pointer capture, never touch (impeccable).

#### ID · Visual identity · narrowed

- **Settled (not for answer):** Evolve; keep the green-black ground, jade for actions only, champagne for money only; use the shipped tokens (`#06110D`, `#5BE3A0`, `#E8C98A`) rather than approximations; no generated scenery in the product; no pinned scroll moment and no text entrance; the font is Playora Sans (a renamed Mona Sans Latin subset under the OFL) with Geist Mono (all five).
- **Question:** Optional hero backdrop, licensed key-art size, 3D scope, the easing curve(s) and status colour.
- **Current positions:**
  - Backdrop: optional at the owner's choice (unslop calm, character-free; uxpro abstract) vs none (taste, impeccable, threejs).
  - Licensed game key art: hub header and game cards (taste); thumbnail ≤ 160×90 (impeccable); thumbnail or ≤ 240 px band (threejs); 64 px thumbnail (unslop, R-039); none on the hub (uxpro).
  - 3D: optional endpoint medallions (taste; uxpro configurator only); optional ladder medallions (impeccable, threejs Full only); none required (unslop).
  - Easing: one curve `cubic-bezier(0.16,1,0.3,1)` (unslop, uxpro, impeccable, threejs) vs that curve for fills plus `cubic-bezier(0.2,0.8,0.2,1)` for UI (taste).
  - Status colour: see R-004.
  - Type detail: threejs notes the subset ships weights 400–600 only and that a width-axis display style needs a subset build with `wdth`; uxpro reports the served face declares `font-stretch: 100% 118%` and corrected its display width from 125 to 118%.

#### R-001 · Generated fantasy imagery across the product · narrowed · highest priority P1

- **Settled (not for answer):** Remove every generated painting (all five; taste withdrew its champion key art and per-game generated art; unslop withdrew its required night-mountain scene). Replace with product material: emblems or medallions, item renders, seller screenshots, real UI. No characters, no scenery on sign-in, sell, order records or service cards.
- **Question:** Is any optional scenery allowed, and how big may licensed game key art be?
- **Current positions:**
  - unslop: one optional calm, character-free home-hero backdrop at the owner's choice; licensed key art only as a 64 px hub thumbnail (R-039).
  - taste: no generated scenery; the game's own licensed key art on the hub header and game cards if the owner holds rights.
  - uxpro: one optional abstract hero visual at the owner's choice; no picture on the hub (R-039).
  - impeccable: no scenery at all; licensed key art only as a hub/directory thumbnail ≤ 160×90.
  - threejs: no decorative scenery; licensed key art as game identity on `/games` and the hub, thumbnail or ≤ 240 px band.

#### R-004 · Status colour system · narrowed · highest priority P1

- **Settled (not for answer):** Status is shown as a word with one indicator per row (no rows with several pills); amber means "your move"; rose means failed or blocked; jade is never a status colour; admin tables omit the default state.
- **Question:** Pill or dot, which hue (if any) marks "PLAYORA is working", whether "done" is green, and where icons appear.
- **Current positions:**
  - unslop: word + 8 px dot, no tinted pills; sky `#7FB8E6` for PLAYORA working; green done; icon only on failure.
  - taste: uxpro's original four pill families with icon and word (blue for PLAYORA working), at most one pill per row.
  - uxpro: word + 8 px dot in four families (sky for PLAYORA's move, green done, rose, neutral ended); only "your move" gets an amber tinted pill.
  - impeccable: icon + word; colour only for amber and rose; in progress, done (with a check) and ended neutral; dots in lists, a pill only in the record header; no blue or sky.
  - threejs: word + 8 px dot; amber, neutral PLAYORA working, green done, rose failed; ended as muted text with no dot; icons only on amber and rose.

#### R-006 · Date and time formats · narrowed · highest priority P2

- **Settled (not for answer):** "15 Nov, 09:12", with the year only outside the current year; never seconds; ranges "15–17 Nov"; relative time only under 24 h, with the absolute time in `title` and `aria-label`; time zone shown only when it differs from the viewer's (all five); unslop's customer forecast copy (taste accepts it here; see R-077).
- **Question:** Is a weekday shown on session and schedule times, and exactly where does relative time apply?
- **Current positions:**
  - Weekday on sessions and schedules ("Sat 15 Nov, 19:00"): unslop, taste, uxpro yes; impeccable (dropped its own) and threejs no.
  - Relative time under 24 h: in activity feeds and "Latest update" (unslop); activity and notification feeds (taste); lists and activity (impeccable); activity feeds (threejs); not restricted by context (uxpro).

#### R-013 · Manual Refresh buttons on most pages · narrowed · highest priority P2

- **Settled (not for answer):** Refresh on focus, visibility and after actions; one quiet 16 px icon button with a "Refresh" tooltip only on staff queues (admin orders, support, finance). All five AGREE to unslop's spec.
- **Question:** Add uxpro's muted "Updated 2 min ago" line where data can be stale?
- **Current positions:**
  - uxpro: AGREE plus that addition.
  - unslop, taste, impeccable, threejs: AGREE to unslop's spec without the addition (not yet answered).

#### R-018 · Scene engine after the redesign, and the Animated scenes control · narrowed · highest priority P1

- **Settled (not for answer):** Remove scene-story, scene-portal, scene-item, scene-moment, the dioramas, depth pipeline, effects, painted route and all posters (all five). three.js, the renderer host and the Stage lazy mount survive only if the optional medallions are approved (all five); otherwise three.js leaves the storefront. The footer "Animated scenes" control is removed; the OS reduced-motion setting is always honoured (all five). The admin/booster boundary check stays.
- **Question:** Is there a motion switch in Preferences when no 3D ships, where may three.js load, and are threejs's budgets and HDR rule adopted?
- **Current positions:**
  - Preferences switch: only if the enhancement ships (unslop); "Reduce motion" in Preferences regardless (taste, uxpro, threejs); "Motion: Auto / Reduced" (impeccable).
  - Load scope: configurator only (uxpro); home hero, configurator and package (threejs); follows Q1/Q3 scope (others).
  - threejs adds: ≤ 130 KB gz JS, ≤ 450 KB medallion assets; `RoomEnvironment` first, the ≈ 40 KB HDR (impeccable AS-02) only if review finds flat rims. Not yet answered by others.

#### R-020 · Home: remove the scroll story and define the replacement page · narrowed · highest priority P1

- **Settled (not for answer):** No scroll-linked or pinned section; natural section heights; ladder-led hero; price only from the real estimate, hidden otherwise (all five, see Q1).
- **Question:** What follows the hero, in which order, and what does "How buying works" show?
- **Current positions:**
  - unslop: packages (price cards), shop items, accounts, How buying works (4-step track), sell, reviews, FAQ, coming games.
  - taste: service doors, a natural-height three-step "How buying works" (Pick, Track, Done with static real-UI fragments), featured offers, sell, reviews, FAQ.
  - uxpro: How it works (four steps), real offers and reviews, payment and safety, FAQ.
  - impeccable: four service doors (or text rows if assets are declined), How buying works, featured offers, reviews, FAQ.
  - threejs: service rows with product images where approved (text rows otherwise), How buying works, featured offers, sell, reviews, FAQ.

#### R-021 · Scroll-driven video for the story (owner question 2) · narrowed · highest priority P1

- **Settled (not for answer):** No scroll-driven story in any medium; content (no visitor data, uneven mobile scrubbing) is the decisive reason and size is secondary; any optional clip is a one-shot, not a loop, ending on the live ladder layout; one override spec is kept, labelled not recommended (all five, see Q2).
- **Question:** Clip length and devices; the override spec's length, resolution and codecs. (same question as Q2, for the R item.)
- **Current positions:**
  - Clip: ≤ 4 s, desktop only (unslop); ≤ 4 s once per session (threejs); ≤ 5 s, no pause control needed (uxpro); 3.5–6 s (taste); one-shot ending on the ladder, length not restated (impeccable, earlier 5–6 s).
  - Override: 12 s 1080p, AV1 + H.264, keyframe every 6, phone cut (unslop, impeccable, threejs; uxpro offers its A8 or taste's A7); ≤ 6 s, 960×540, desktop only, HEVC + H.264, ≤ 2.5 MB (taste).

#### R-032 · Home hero composition (desktop, tablet, phone) · narrowed · highest priority P1

- **Settled (not for answer):** Ladder-led hero with no picture first; h1 visible at first paint; secondary text link "Browse packages"; at 768 the ladder stacks under the h1 (40 px, at most three lines); at 390 the h1 comes first, then the compact ladder; no picture before the h1 (all five).
- **Question:** Primary label, services presentation, the fact line and any optional backdrop.
- **Current positions:**
  - Primary "Build this climb": unslop, taste, uxpro, impeccable. "Build your climb": threejs.
  - Services: quiet text row (unslop, taste, impeccable); quiet 2×2 list (threejs).
  - Fact line "From USD {lowest active package price}" from catalog data: taste only.
  - Optional backdrop per R-001: unslop only.
  - h1 copy: unslop proposes "Rank boosts, diamonds and accounts for Mobile Legends"; impeccable earlier proposed "Climb to the rank you want." for the owner; threejs keeps the existing copy.

#### R-034 · Hero and hub hover-driven picture swap (portal) · narrowed · highest priority P1

- **Settled (not for answer):** Remove the hover swap (all). Never keep the current or violet card art (taste withdrew its keep). Whole-card links. Text rows with a real count or starting price are the fallback when no imagery exists.
- **Question:** Are commissioned product images the default for the four service cards, or are cards text-led?
- **Current positions:**
  - unslop: text-led cards (title, one line, one real figure); a small product image only where a real product render exists.
  - taste: new product imagery: emblem pair (Boosting), item render (Shop), account screenshot frame (Accounts), typographic news card (News).
  - uxpro: new product imagery or the typographic fallback; hover border to jade 40%, art scale 1.03 over 200 ms.
  - impeccable: AS-03 to AS-05 product-true images; unslop's text rows if the owner declines them.
  - threejs: A-05 product images where approved; unslop's text rows until then.

#### R-039 · Hub hero art repeats the home knight; hub card links · narrowed · highest priority P2

- **Settled (not for answer):** No painting and no repeat of the home art on the hub; whole-card service links; the separate "Explore" links removed; no generated per-game art (taste withdrew it).
- **Question:** Is the game's licensed key art shown on the hub, and at what size?
- **Current positions:**
  - unslop: a 64 px thumbnail beside the game name, only if licensed.
  - taste: a 16:9 header band (no motion, 0.85 opacity behind a scrim), only if licensed.
  - uxpro: no picture; title, one line and a ladder entry "Plan a climb".
  - impeccable: a thumbnail ≤ 160×90 beside the title, only if licensed.
  - threejs: a header band ≤ 240 px or a thumbnail, only if licensed.

#### R-040 · Boosting list Climb preview aside and package cards · narrowed · highest priority P2

- **Settled (not for answer):** Remove the floating aside; keep the 2D rank pairs on package cards; no hover-following ladder (unslop and threejs withdrew theirs); whole-card links (all five).
- **Question:** Does the page get a custom-boost entry, and in what form; which grid breakpoints?
- **Current positions:**
  - Full-width top "Custom boost" band with an idle ladder: taste, impeccable.
  - Custom boost as the first card or a compact band with no ladder: unslop.
  - No extra entry stated: uxpro and threejs (AGREE to remove the aside and keep the pairs).
  - Grid: 3-up ≥ 1024, 2-up 768 (uxpro); 3 columns ≥ 1280, 2 at 768–1279 (impeccable). Scope as three short facts (unslop, impeccable).

#### R-041 · Rank ladder: the replacement for the Climb stage · narrowed · highest priority P1

- **Settled (not for answer):** See Q3 settled points: one component; a complete 2D HTML/SVG ladder on every tier; optional 3D only on the Full tier with identical layout and a fixed camera; the ladder is the picker and both 10-card grids are removed; no camera moves; no drag (four of five); real keyboard-usable controls; estimate from the API.
- **Question:** Invalid-goal handling, orientation, what is sticky, which stations are 3D, how current is set, sizes, phone form, drag. (same question as Q3, for the R item.)
- **Current positions:**
  - Invalid goal: keep and mark (unslop, taste, uxpro, threejs) vs clear and announce with a persistent note (impeccable). See R-042.
  - Orientation: horizontal (unslop, taste, uxpro, impeccable) vs rising arc at ≥ 1024 (threejs, now adopting impeccable's withdrawn arc).
  - Sticky at ≥ 1024: estimate summary only (unslop, taste, impeccable); nothing (uxpro); whole goal card (threejs). See R-046.
  - 3D stations: the two endpoints only (taste, uxpro); medallions on the ladder generally (impeccable, threejs); only if a side-by-side reads better (unslop).
  - Setting the current rank: "Editing: Now / Goal" switch (unslop, impeccable, threejs); a separate "Your rank" control opening a 5×2 grid (taste); two radio groups on one track (uxpro).
  - Sizes (stops / current / goal): 40/56/64 (unslop); 40 / 64 (taste); 56 / 72 / 88 (uxpro, threejs); 48/64/72 (impeccable).
  - Phone: scrollable track with snap (unslop); sticky ladder bar (taste); From/To rows with bottom sheets and a mini track (uxpro, impeccable); 2×5 grid (threejs). See R-061.
  - Drag: none (unslop, taste, uxpro, threejs); optional on fine pointers with pointer capture, never touch (impeccable).

#### R-042 · A target below the current rank stays selected; the stage drops it · narrowed · highest priority P0

- **Settled (not for answer):** Never a silent change; a visible inline message that persists; invalid values excluded from the summary and estimate; no auto-advance to a goal the visitor did not choose. The interim client fix (stop exempting the checked card: `below = !checked && …`) ships before the redesign (unslop, taste, uxpro).
- **Question:** Keep the invalid goal or clear it; how the invalid stretch is drawn; Continue state.
- **Current positions:**
  - Keep the goal, mark it invalid, one-tap "Set goal to Mythical Immortal": unslop, taste, uxpro, threejs (taste, uxpro and threejs moved here from "clear").
  - Clear the goal and announce it, with a persistent inline amber note "Goal cleared: it was below your new rank, Mythical Glory.": impeccable (moved here from "keep").
  - Drawing: negative ring, no path (unslop); amber hatched segment (taste); amber path (uxpro); amber stretch (threejs).
  - Continue: disabled with the reason (unslop, taste, impeccable, threejs); enabled, validates and focuses the message (uxpro).

#### R-046 · The stage is off screen while the target is chosen · narrowed · highest priority P1

- **Settled (not for answer):** Picture and picker stay together because the ladder is the picker (all five).
- **Question:** What, if anything, is sticky at ≥ 1024?
- **Current positions:**
  - The estimate summary card only: unslop, taste (`top: 88px`), impeccable.
  - Nothing sticky at ≥ 768 (the module is about 320 px): uxpro.
  - The whole "Your goal" card sticky at `top: 88px`: threejs (adopting impeccable's original, which impeccable withdrew).

#### R-061 · Phone and tablet Climb stage; the bottom estimate bar · narrowed · highest priority P1

- **Settled (not for answer):** One sticky element on phones, at the bottom, 64 px, safe-area padding, the estimate in champagne tabular figures, `scroll-margin-bottom` on the goal card so the bar never covers a field; no separate top sticky ladder bar (unslop and threejs withdrew theirs).
- **Question:** When does the bar appear, and what does Continue do before the goal is valid?
- **Current positions:**
  - Present from the start; Continue enabled and explains what is missing when pressed: unslop, uxpro.
  - Present from the start; Continue disabled with the reason: threejs.
  - Bar appears only once both ranks are chosen; before that an inline line under the ladder: impeccable.
  - taste: AGREE to the merged sticky ladder bar of unslop and threejs (emblems and estimate, expanding into a sheet), with Continue only once the goal is valid; both of those reviewers withdrew that bar in the same round.

#### R-062 · Configurator page structure · narrowed · highest priority P1

- **Settled (not for answer):** Play mode moves onto the Goal step because it changes the price (all five; unslop and impeccable moved). One Continue (the summary's); "Price & selections" removed; "How pricing works" as a link under the estimate.
- **Question:** Where do region and server go, and are they merged?
- **Current positions:**
  - Details step (required there): unslop, taste.
  - Details, merged into one "Where you play" select: impeccable (with R-064).
  - Goal step only if they change the price or availability in the catalog rules: uxpro; "any field the estimate endpoint requires": threejs.

#### R-064 · Package form: timezone, region and server fields · narrowed · highest priority P2

- **Settled (not for answer):** Timezone as a pre-filled searchable select; one package visual at the top only; stored fields unchanged (all five).
- **Question:** Merge Region and Server now, or label them distinctly until staff edit the catalog?
- **Current positions:**
  - impeccable, unslop, taste, threejs: AGREE to the merge as specified.
  - uxpro: AMEND: they are authored catalog intake fields, so merging needs a staff catalog edit; until then label them "Region" and "Usual server".

#### R-066 · Shop cards: placeholder art, number-only tiles, supplier quantity · narrowed · highest priority P1

- **Settled (not for answer):** Never the "P" logo; the typographic tile ("275 / Diamonds", tabular) is a designed state; remove "For quantity …" from cards; on the item page a "Packs" stepper with the resulting total only when quantity is choosable; the 0.5 value and Sandbox label are fixture data (all five).
- **Question:** For diamond packs, is the typographic tile the default even when renders exist?
- **Current positions:**
  - Typographic default for diamonds; renders for passes and bundles: unslop, impeccable.
  - Renders replace the tile when the owner supplies them; typographic otherwise: taste, uxpro, threejs.

#### R-073 · News without art prints "Artwork unavailable" · narrowed · highest priority P1

- **Settled (not for answer):** Text-led cards by default (kicker, title, mono date and read time); never print "Artwork unavailable"; remove the caption (all five).
- **Question:** Allow owner-supplied category covers (A4) at all?
- **Current positions:**
  - taste: A4 covers only if the owner supplies them.
  - unslop, impeccable, threejs: object to category covers; uxpro: text-only cards.

#### R-074 · How it works page is a plain document · narrowed · highest priority P2

- **Settled (not for answer):** No pinned story; Paying, Safety and Refunds as two-column rows with 1 px rules; no bullets for single sentences (all five).
- **Question:** What opens the page?
- **Current positions:**
  - The 4-step How buying works track: unslop, uxpro.
  - The ladder plus the four-step track from home: impeccable.
  - The static three-step section (Pick, Track, Done) from home: taste.
  - Not specified beyond "no pinned story": threejs.

#### R-075 · Workspace content column is narrow at 1440 · narrowed · highest priority P2

- **Settled (not for answer):** Two columns with a rail; one max width of 1120 px for every workspace page; impeccable's content polish (name the product in "Pay for order …", no "Mobile Legends" as a row title). Impeccable clarifies IMPECCABLE-030 kept the content and agrees with the wider layout.
- **Question:** Breakpoint and rail contents.
- **Current positions:**
  - ≥ 1200, 2/3 + 1/3: taste, uxpro, threejs (AGREE with unslop's original), impeccable (8/12 + 4/12).
  - ≥ 1280, 8/12 + 4/12: unslop (now adopting taste's original).
  - Rail: wallet summary, next session, recent messages (unslop); wallet and recent messages (taste); wallet summary and next session (impeccable).

#### R-079 · Order moments: content and placement · narrowed · highest priority P1

- **Settled (not for answer):** No painting and no separate moment region; the moment lives in the top status card or panel; payment fills the step track's "Paid" segment over 320 ms with the amount static; a completed boost fills the order's own ladder once; played flag per R-078; instant under reduced motion (all five).
- **Question:** Check icon motion, completion fill duration, and shop/account orders.
- **Current positions:**
  - Check icon: draws in 400 ms (taste); scales 0.6 → 1 over 200 ms (uxpro); 0.8 → 1 over 200 ms (impeccable); none (unslop, threejs).
  - Completion fill: 600 ms (unslop, taste, impeccable, threejs, with a 360 ms medallion turn on Full if 3D ships per impeccable and threejs); 320 ms (uxpro).
  - Shop and account orders: plain status change (unslop); check only (taste); no moment (threejs); not stated (uxpro, impeccable).

#### R-043 · An equal or zero-length goal is accepted silently · reopened · highest priority P1

- **Settled (not for answer):** Agreed at round 0. Unslop AMENDs its own part: it withdraws the request to show "Pick a rank above your current one" visibly on every disabled option, and proposes one inline message under the goal ("Your goal must be above Epic V") with the below-current stops dimmed on the ladder (R-053).
- **Question:** Accept unslop's amended wording for R-043?
- **Current positions:**
  - unslop: AMEND as above.
  - taste, uxpro, impeccable, threejs: not yet answered (their round-0 positions match the amended wording).

#### R-077 · Customer order record header: hex title, repeated status, latest update · reopened · highest priority P1

- **Settled (not for answer):** Agreed at round 0 (h1 = product title, one status, latest update = newest event). Unslop's placement note moves two parts of UNSLOP-046 here: the staff wording in the customer forecast note and the status change stated twice (sentence plus chips).
- **Question:** Add these to R-077: customer copy "Your booster's schedule changed. We'll confirm a new finish date."; in "Latest update" keep the chips, drop the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip?
- **Current positions:**
  - unslop: proposes the move (placement note).
  - taste: accepted the forecast copy inside R-006.
  - uxpro, impeccable, threejs: not yet answered.

Round 2 answers were filed in each reviewer's own `round-2.md`. The tables below copy every answer cell verbatim, in round-2 item order; each reviewer's other text follows its table, verbatim, as a quotation.

### Responses: unslop

Source: `unslop/round-2.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **Backdrop:** none. I agree with taste, impeccable and threejs and withdraw my optional backdrop. **Home 3D:** optional, Full tier only, on the two endpoint medallions only (current and goal, as in Q3), over the complete 2D ladder, shipped only after an owner side-by-side. **How buying works:** the four-step track (agree with the four). **Primary:** "Build this climb" (agree with the four). **Ladder fill:** 600 ms once on first view (agree with impeccable, taste and threejs); value changes after that use 320 ms. | With the ladder on a calm ground the hero is complete; a backdrop would only compete with it. 3D on the endpoints keeps one bright element, which is the visitor's own climb. |
| Q2 | AMEND | **Clip:** ≤ 4 s, desktop only (≥ 1024, Full tier), once per session, after first paint, skipped under reduced motion and Save-Data, ending on the live ladder layout. That merges unslop and threejs; under 5 s it needs no pause control (uxpro). **Override:** 12 s, 1080p, AV1 + H.264, keyframe every 6, 720×1280 phone cut, labelled not recommended (agree with unslop, impeccable and threejs). I object to taste's 960×540 variant as the override: at 1440 it would show visibly soft, which defeats the reason anyone would override. | Shortest form that serves as a lead-in; one override spec at a quality worth shipping. |
| Q3 | AMEND | **Invalid goal:** keep and mark (agree with the four). The goal stop gets an amber ring (amber = your move), and **no fill stretch** is drawn between a higher current and a lower goal; inline message plus the one-tap fix. **Continue:** looks disabled (`aria-disabled`) but stays focusable; pressing it moves focus to the message. That merges uxpro's "explains" with the others' "disabled with reason". **Orientation:** horizontal (agree with the four; I object to the arc). **Sticky ≥ 1024:** the estimate summary only (agree with unslop, taste and impeccable). **3D stations:** endpoints only (agree with taste and uxpro). **Setting current:** "Editing: Now / Goal" switch (agree with unslop, impeccable and threejs). **Sizes:** impeccable's 48 / 64 / 72 at ≥ 1024 (I move from 40/56/64), 40 / 52 / 56 at 768. **Phone:** From/To rows that open bottom sheets with the ten emblems in a 5×2 grid, plus a mini track (agree with uxpro and impeccable; I withdraw the scroll-snap track). **Drag:** none (agree with the four). | A backwards stretch is unreadable. A disabled button cannot explain itself to keyboard users; a focusable one that points at the reason can. The median sizes fit ten stops on one line in a 760 px panel without crowding the labels. |
| ID | AMEND | **Backdrop:** none. **Licensed key art:** a thumbnail ≤ 160×90, only on `/games` rows and beside the hub title, only if licensed (agree with impeccable, consistent with R-037). **3D:** optional endpoint medallions on the ladder (home hero, configurator, package), Full tier, owner side-by-side first. **Easing:** one curve `cubic-bezier(0.16,1,0.3,1)` (agree with the four). **Status:** see R-004. **Type:** no width-axis display style is needed; display at weight 500–600 in the shipped subset (400–600), so no new font build. | Every open point resolved toward fewer moving parts. |
| R-001 | AGREE | impeccable: no scenery at all; licensed key art only as a ≤ 160×90 thumbnail on `/games` and the hub (I withdraw the optional backdrop and widen my 64 px to impeccable's size to match R-037). | |
| R-004 | AMEND | threejs's palette plus impeccable's placement: word + 8 px dot in lists; amber = your move, rose = failed or blocked, green dot = done, a neutral dot = PLAYORA working, ended = muted text with no dot. Icons only on amber and rose. A pill only in the record header (impeccable). No blue or sky. I withdraw sky. | Colour only where it asks for attention or confirms an outcome; one hue fewer than my round-1 answer. |
| R-006 | AMEND | Weekday on session and schedule times: yes ("Sat 15 Nov, 19:00"; agree with unslop, taste and uxpro). Relative time under 24 h only in activity and notification feeds, the "Latest update" line and list "Updated …" meta; absolute everywhere else (records, receipts, schedules, anything with money). | People plan sessions by weekday. Relative time suits glances, not records. |
| R-013 | AMEND | Add a muted 13 px "Updated 2 min ago" only beside the staff-queue refresh icon; not on customer pages, which refresh themselves. | Staff need to know if a queue is stale; customers don't need chrome about fetching. |
| R-018 | AMEND | **Preferences:** "Motion: Auto / Reduced" in Preferences regardless of 3D (impeccable's wording; agree with taste, uxpro and threejs; I move). **Load scope:** three.js loads only where an endpoint medallion shows (home hero, configurator, package), Full tier, lazily. **Budgets:** adopt threejs's ≤ 130 KB gz JS and ≤ 450 KB assets as ceilings; `RoomEnvironment` first, the HDR only if review finds flat rims. | A user-level motion switch costs little and serves people who don't change OS settings. |
| R-020 | AMEND | Order after the hero: service rows (R-034 form) → featured offers → How buying works (four-step track) → sell → reviews → FAQ → coming-games line. The hero itself carries no service list (see R-032). | Services directly under the hero replace the hero's text row, so they appear once, with real figures. |
| R-021 | AMEND | As Q2. | |
| R-032 | AMEND | **Primary:** "Build this climb" (agree with the four). **Services:** not in the hero; the service rows sit directly below it (R-020). **Fact line:** object to "From USD {lowest price}" in the hero: it would be a second price next to the ladder's live estimate. **Backdrop:** none. **h1:** goes to the owner with two options: "Rank boosts, diamonds and accounts for Mobile Legends" (says what is sold) and "Climb to the rank you want." (impeccable). | One price and one action in the hero. |
| R-034 | AGREE | taste: product imagery that is real product material (Boosting: emblem pair; Shop: a real item render; Accounts: a real listing screenshot frame; News: typographic card); text-led rows with a real figure wherever such material does not exist. Never generated scenery. | Emblems and real screenshots are the product, not decoration; I move from text-only. |
| R-039 | AGREE | impeccable: a licensed thumbnail ≤ 160×90 beside the title, only if licensed. | |
| R-040 | AGREE | taste and impeccable: a full-width "Custom boost" band at the top with a **static**, read-only idle ladder and "Build a custom boost" (I move; no animation). Grid: impeccable's 3 columns ≥ 1280, 2 at 768–1279, 1 below. | The band is product material and the clearest entry to the configurator; the cards need width for their rank pairs. |
| R-041 | AMEND | As Q3. | |
| R-042 | AMEND | Keep the goal and mark it (agree with the four). Drawing: an amber ring on the goal stop, no stretch drawn. Continue: `aria-disabled`, focusable, pressing it focuses the message. | See Q3. |
| R-046 | AGREE | unslop, taste and impeccable: only the estimate summary card is sticky at ≥ 1024 (`top: 88px`). | |
| R-061 | AGREE | unslop and uxpro: the bar is present from the start; before a valid goal it reads "Choose your goal" and Continue explains what is missing when pressed (consistent with R-042). | |
| R-062 | AMEND | Rule from threejs: the Goal step holds every field the estimate endpoint requires; everything else goes to Details. So region and server go to Details (required, outside any optional disclosure) unless the estimate needs them. Merging follows R-064. | A rule settles this item and any future field the same way. |
| R-064 | AGREE | uxpro: they are authored catalog intake fields, so label them "Region" and "Usual server" now and merge only when staff edit the catalog; stored fields unchanged. | The frontend must not reshape authored intake on its own. |
| R-066 | AMEND | On **cards**, diamond packs stay typographic even when renders exist, so the grid scans by amount. On the **item page** a supplied render may appear beside the typographic amount. Renders lead for passes and bundles. | Cards are for comparing amounts; the item page has room for a picture. |
| R-073 | AMEND | Object to generic category covers. Allow a real image only when it is supplied with the specific article (an article hero), shown at the card aspect; otherwise text-led. | A cover per category is decoration repeated across unrelated articles; an article's own image is content. |
| R-074 | AGREE | unslop and uxpro: the four-step How buying works track opens the page. | |
| R-075 | AMEND | Breakpoint ≥ 1200, 2/3 + 1/3 (agree with taste, uxpro, threejs and impeccable; I move back from 1280). Rail by role: customer gets wallet summary + three recent messages; booster gets next session + earnings summary. | Each role's rail holds what that role checks between tasks. |
| R-079 | AMEND | Check icon: no scale or draw; it appears at the end of the fill (opacity 0 → 1, 160 ms). Completion fill 600 ms (agree with the four). Shop and account orders: the same step-track fill on payment, then a plain status change on completion; no extra element. | The fill is the moment; the check confirms it without a second animation. |
| R-043 | AGREE | unslop's amended wording: one inline message under the goal ("Your goal must be above Epic V"), below-current stops dimmed (R-053). | |
| R-077 | AGREE | unslop's addition: customer copy "Your booster's schedule changed. We'll confirm a new finish date."; in "Latest update" keep the chips, drop the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. | |

Other text in `unslop/round-2.md`, verbatim:

> # Round 2: unslop responses
>
> Only the open question on each item is answered; I object to no settled point. Where I move, I name the position I am moving to.

### Responses: design-taste-frontend

Source: `design-taste-frontend/round-2.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **Backdrop:** none (taste, impeccable, threejs).<br>**Home 3D:** optional medallions on **every station** of the hero ladder, Full tier only, inside R-018's budgets, over a complete 2D ladder (impeccable, threejs). I withdraw "endpoints only".<br>**How buying works:** the **four-step track** (Choose, Details, Review, Pay), as unslop, uxpro, impeccable and threejs propose. Its Pay step's one-line body mentions live tracking and proof ("Pay from your wallet, then follow progress and proof on your order."). I withdraw Pick / Track / Done and the static UI fragments.<br>**Primary:** "Build this climb". **Fill:** 600 ms. | Endpoint-only 3D next to 2D stops would put two rendering styles side by side on one track; consistency matters more than the small asset saving. The four-step track matches the real purchase flow the visitor is about to enter. |
| Q2 | AMEND | **Clip:** ≤ 4 s, desktop ≥ 1024 only, plays once per session, no pause control (under 5 s), ends on the live ladder layout, poster only under reduced motion or Save-Data (merges unslop, threejs and uxpro). I withdraw 3.5–6 s.<br>**Override spec:** 12 s, 1080p, AV1 with H.264 fallback, keyframe every 6, separate phone cut (unslop, impeccable, threejs), labelled not recommended, with byte caps added: desktop AV1 ≤ 6 MB, H.264 ≤ 9 MB; phone ≤ 3 MB. I withdraw my 6 s / 960×540 version. | If the owner overrides, they want a real story length; 6 s at 960×540 would read as a teaser. The caps keep the override bounded by my measurements (11–12 MB realtime-encoded at 1080p for 19 s, about 6–8 MB offline estimate). |
| Q3 | AMEND | **Invalid goal:** keep and mark (unslop, taste, uxpro, threejs); details in R-042.<br>**Orientation:** horizontal at every width; no arc.<br>**Sticky at ≥ 1024:** the estimate summary card only, `top: 88px`.<br>**3D stations:** all stations as medallions on Full only (as Q1).<br>**Setting current:** the **"Editing: Now / Goal" switch** (unslop, impeccable, threejs), with these rules:<br>- defaults to "Now" while the current rank is empty;<br>- switches to "Goal" automatically once current is chosen, announced politely ("Now: Epic V. Pick your goal.");<br>- the active mode is named on the track ("Tap your current rank" / "Tap your goal").<br>I withdraw my separate control.<br>**Sizes (stops / current / goal):** 56 / 72 / 88 at ≥ 1024 (uxpro, threejs); 44 / 56 / 64 at 768.<br>**Phone:** From/To rows with bottom sheets and a mini track (uxpro, impeccable). Each sheet holds threejs's 2×5 grid of 64 px emblem buttons. I withdraw my sticky ladder bar.<br>**Drag:** none. | One picker beats a picker plus a side control. The automatic switch removes the mode-error risk. On phones, sheets give 64 px tap targets; a 390 px track cannot. |
| ID | AMEND | **Backdrop:** none.<br>**Licensed key art:** a thumbnail ≤ 160×90 beside the game name on `/games` and the hub, only if the owner holds rights (impeccable). I withdraw the header band.<br>**3D:** optional medallions on the ladder, Full only (impeccable, threejs).<br>**Easing:** one curve, `cubic-bezier(0.16,1,0.3,1)` (unslop, uxpro, impeccable, threejs); I withdraw the second UI curve.<br>**Status colour:** as R-004.<br>**Type:** noted. Display stays within the shipped 400–600 weights and the declared `font-stretch` range (uxpro's 118%), so no new subset is needed. | A band of key art is scenery by another name; a thumbnail identifies the game. One curve is simpler, and the difference was below perception at these durations. |
| R-001 | AMEND | No optional scenery anywhere. Licensed game key art only as a ≤ 160×90 thumbnail on `/games` and the hub, if the owner holds rights (impeccable). | As ID. |
| R-004 | AMEND | Merged:<br>- word plus an 8 px dot in five families: sky `#7FB8E6` for PLAYORA's move, green done, rose failed or blocked, neutral ended (muted text, no dot);<br>- only "your move" gets an amber tinted pill, so it stands out (uxpro);<br>- icons only on amber and rose (threejs);<br>- the record header may show the same family as a pill (impeccable).<br>I withdraw the four tinted pill families. | Dots keep long lists calm (unslop's concern). The single amber pill makes the one thing the visitor must act on unmissable (my original concern). |
| R-006 | AMEND | **Weekday:** yes on session and schedule times only ("Sat 15 Nov, 19:00").<br>**Relative time under 24 h:** only in activity and notification feeds and the "Latest update" line (unslop). Never in tables, record facts, schedules or money rows. | Schedules are read by day of the week; tables and money rows need exact, sortable times. |
| R-013 | AMEND | Accept uxpro's addition **only on staff queues**: a muted 13 px "Updated 2 min ago" beside the refresh icon. Customer pages get none. | Staff decide on freshness; customers' pages refresh on focus anyway, so the line would be noise. |
| R-018 | AGREE | **Preferences:** "Reduce motion" in Preferences regardless of 3D (taste, uxpro, threejs).<br>**Load scope:** home hero, configurator and package (threejs; it follows the ladder's reuse).<br>**Budgets and HDR rule:** adopted as threejs states: ≤ 130 KB gz JS, ≤ 450 KB medallion assets, `RoomEnvironment` first, the HDR only if review finds flat rims. | The ladder fill and hover motion still exist without 3D, and not everyone sets the OS option. The budgets are measurable gates. |
| R-020 | AGREE | **threejs:** hero → service rows (product images where approved, text rows otherwise) → How buying works (four steps) → featured offers → sell → reviews → FAQ. | Unslop's separate packages, shop and accounts sections duplicate the service rows plus featured offers. |
| R-021 | AMEND | As Q2. | — |
| R-032 | AMEND | **Primary:** "Build this climb" (four).<br>**Services:** quiet text row.<br>**Fact line:** keep taste's real-data line "From USD {lowest active package price}" in champagne tabular figures, from catalog data, hidden if absent.<br>**Backdrop:** none.<br>**h1:** unslop's "Rank boosts, diamonds and accounts for Mobile Legends", subject to the owner's copy review. | The first screen needs one hard fact; a real price is the most useful one and costs no new data. Unslop's h1 names the three products concretely. |
| R-034 | AGREE | **impeccable and threejs:** product-true images where approved, unslop's text rows until then. Note: Boosting's emblem pair uses the existing sprite, so that card has its image by default. I withdraw "new imagery as the default". | Imagery depends on assets the owner may decline; the text rows are a complete design on their own. |
| R-039 | AGREE | **impeccable:** a thumbnail ≤ 160×90 beside the title, only if licensed. | As ID. |
| R-040 | AMEND | **Entry:** a full-width top "Custom boost" band with the idle ladder and "Build a custom boost" (taste, impeccable).<br>**Grid:** 3-up ≥ 1024, 2-up at 768–1023, 1-up below (uxpro).<br>**Scope:** three short facts per card (unslop, impeccable). | The custom path needs one visible entry here. Three cards of about 300 px fit at 1024. |
| R-041 | AMEND | As Q3. | — |
| R-042 | AMEND | **Keep the goal** (unslop, taste, uxpro, threejs).<br>**Drawing:** the invalid stretch as an amber segment with a 45° hatch (a non-colour cue), plus the inline message and the one-tap fix.<br>**Continue:** stays **enabled**. Pressing it with an invalid goal does not advance; it moves focus to the inline message and announces it (uxpro). I withdraw "disabled with the reason". | Disabled buttons can't be focused and hide their reason from many assistive-technology users. The same rule applies in R-061. |
| R-046 | AGREE | The **estimate summary card only**, `top: 88px` (unslop, taste, impeccable). | The ladder module is about 320 px. Making the whole card sticky would take most of a 768 px-tall window. |
| R-061 | AGREE | **unslop and uxpro:** the bar is present from the start; Continue is enabled and, when pressed, explains what is missing (focus moves to the first missing group). I withdraw my merged ladder bar (its proposers withdrew it). | Consistent with R-042: an always-enabled Continue that explains itself. |
| R-062 | AMEND | Region and server on **Details**. If the catalog's estimate rules require them, they go on Goal (threejs's condition). Merge into "Where you play" only after the staff catalog edit; until then two fields labelled "Region" and "Usual server" (uxpro, R-064). | Combines all four positions without guessing the catalog. |
| R-064 | AGREE | **uxpro:** label them "Region" and "Usual server" until staff edit the catalog; then merge. | The merge is a staff catalog edit, not a frontend change. |
| R-066 | AGREE | **unslop and impeccable:** the typographic tile is the default for diamond packs even when renders exist; renders for passes and bundles. I withdraw "renders replace the tile". | For diamonds the amount is the product. A tile stating "275 Diamonds" is more informative than any chest render. |
| R-073 | AGREE | **Text-only cards** (unslop, uxpro, impeccable, threejs). I withdraw A4. | Consistent with no scenery. A text card states what a cover would only decorate. |
| R-074 | AGREE | **unslop and uxpro:** the page opens with the four-step track. | Follows my Q1 move. |
| R-075 | AGREE | **Breakpoint:** ≥ 1200, 2/3 + 1/3 (taste, uxpro, threejs, impeccable).<br>**Rail:** wallet summary, next session (only if one exists), recent messages (unslop). | Each rail block appears only with real data. |
| R-079 | AMEND | **Check icon:** scales 0.8 → 1 over 200 ms (impeccable). I withdraw the 400 ms stroke draw.<br>**Completion fill:** 600 ms, with a 360 ms medallion turn on Full if 3D ships.<br>**Shop and account orders:** a plain status change with a static check, no fill (unslop, threejs). | A 200 ms scale confirms without staging a moment; the fill already carries the boost's moment. |
| R-043 | AGREE | **unslop's amended wording:** one inline message under the goal ("Your goal must be above Epic V") with below-current stops dimmed. | Matches my CLIMB-11: no repeated help text on every disabled option. |
| R-077 | AGREE | Add unslop's two parts to R-077: the customer copy "Your booster's schedule changed. We'll confirm a new finish date." and, in "Latest update", the chips kept, the duplicate sentence dropped, the reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. | I accepted the copy in R-006; this is the right home for it. |

Other text in `design-taste-frontend/round-2.md`, verbatim:

> # design-taste-frontend · Round 2 responses (15 November 2026)
>
> I answer only each item's open question. Settled points are accepted; I object to none. Where another position is better I move to it and say why; where I keep mine, I say why.
>
> My moves this round:
> - No backdrop.
> - Medallions on every station, not endpoints only.
> - The four-step "How buying works" instead of Pick / Track / Done.
> - The "Editing: Now / Goal" switch instead of a separate "Your rank" control.
> - One easing curve.
> - Licensed key art as a thumbnail, not a band.
> - No category covers.
> - Text-led service cards until product images exist.
> - Typographic diamond tiles by default.
> - A Continue button that is never disabled (R-042, R-061).
>
> ## Objections to settled points
>
> None.

### Responses: ui-ux-pro-max

Source: `ui-ux-pro-max/round-2.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **Backdrop:** none. I agree with taste, impeccable and threejs and withdraw my optional abstract visual. **Home 3D:** taste's position, optional Full-tier medallions on the **two endpoints only**, over the complete 2D ladder. Added condition: on home they load only after `load` plus an idle callback, never before LCP, within the R-018 budgets. **How buying works:** the four-step track (unslop, uxpro, impeccable, threejs), static DOM, no example order. **Primary:** "Build this climb". **Ladder fill:** 600 ms for the one-time hero fill on first view; 300 ms for every user-initiated change on the ladder (home and configurator), both `cubic-bezier(0.16,1,0.3,1)`. | No backdrop means one fewer LCP image and one fewer art pipeline. Endpoint medallions loaded after idle keep the signature object without touching first paint. A static example order would look like real order data. Duration should scale with distance: a once-only full fill can take 600 ms, but direct feedback to a click must stay near 300 ms to feel responsive. |
| Q2 | AGREE | **Clip:** ≤ 4 s one-shot, desktop (≥ 1024) only, once per session, not under reduced motion or Save-Data (unslop plus threejs's once per session). **Override spec:** 12 s, 1080p, AV1 + H.264, keyframe every 6, phone cut (unslop, impeccable, threejs; my A8 matches). | At ≤ 4 s no pause control is needed and a phone never downloads it. The 12 s 1080p override is the spec I measured (8.2 MB AV1 / 11.2 MB H.264 for 14 s). |
| Q3 | AMEND | Item by item:<br>**Invalid goal:** keep and mark it (unslop, taste, uxpro, threejs).<br>**Drawing:** an amber hatched stretch between the ends plus an amber ring on the goal stop; hatching is the non-colour cue.<br>**Continue:** see R-042.<br>**Orientation:** horizontal.<br>**Sticky at ≥ 1024:** the estimate summary card only (moving from "nothing").<br>**3D stations:** the two endpoints only.<br>**Setting current:** the "Editing: Now / Goal" switch (unslop, impeccable, threejs; I withdraw "two radio groups on one track"). The switch is a visible two-option radiogroup above the track. It starts on "Now" until the current rank is set, then moves to "Goal" automatically and announces it.<br>**Sizes:** stops 56, current 72, goal 88 (uxpro, threejs).<br>**Phone:** From/To rows that open bottom sheets, plus a mini track (uxpro, impeccable).<br>**Drag:** none. | Two radio groups sharing one track would give screen readers 20 radios on one visual row and make it unclear which end a click sets. A labelled mode switch is clearer, and the automatic switch to "Goal" removes the mode error. Unslop's negative ring alone carries the meaning by colour; hatching adds a pattern. A sticky summary card keeps the price in view while preferences are edited, at no cost. |
| ID | AMEND | **Backdrop:** none. **Licensed game key art:** a thumbnail of at most 160×90 beside the game title on `/games` and the hub, only if licensed (impeccable; consistent with closed R-037). **3D:** optional endpoint medallions (taste), on the configurator, package and home hero under the Q1 loading rule. **Easing:** one curve, `cubic-bezier(0.16,1,0.3,1)`, for every transition (unslop, uxpro, impeccable, threejs). **Status:** see R-004. **Type detail:** AGREE with threejs: a width-axis display style needs a subset rebuild with `wdth`; until then display uses the shipped 100–118% range and weights 400–600. | One curve keeps all motion on the same rhythm. A thumbnail identifies the game without becoming scenery. |
| R-001 | AGREE | No optional scenery (taste, impeccable, threejs). Licensed key art only as a thumbnail of at most 160×90 (impeccable). | Same as ID. |
| R-004 | AMEND | Merged wording:<br>Lists show the status as a **word plus one 8 px dot**:<br>· amber = your move;<br>· rose = failed or blocked;<br>· green = done;<br>· neutral grey = PLAYORA is working;<br>· "ended" is muted text with no dot.<br>Amber and rose also carry a 14 px icon, since they're the states that need action. A tinted pill appears only in the order-record header (impeccable). No sky or blue. | This drops my sky hue and my amber list pill. Fewer hues keep amber and rose loud, which is the purpose. Green for done is a common, quiet confirmation and helps scanning. Icons on the two action states mean colour never carries meaning alone where it matters. |
| R-006 | AMEND | **Weekday:** yes on session and schedule times only ("Sat 15 Nov, 19:00"), as unslop and taste. **Relative time** (< 24 h) only in activity and notification feeds and in "Latest update" (unslop). Everywhere else, including lists, records, money and receipts, use the absolute format. | I withdraw "not restricted by context". In money and order contexts the absolute time is the record. A weekday matters for planning a session and adds noise elsewhere. |
| R-013 | AGREE | Unslop's spec without my "Updated 2 min ago" addition. | With refresh on focus, visibility and after actions, the line adds text without value. I withdraw it. |
| R-018 | AMEND | **Preferences:** a "Reduce motion" switch regardless of 3D (taste, uxpro, threejs); it also reduces CSS transitions. **three.js loads** only on the configurator, the package page and (after idle) the home hero, for the endpoint medallions, and only on Full. **Budgets:** adopt threejs's ≤ 130 KB gz JS and ≤ 450 KB medallion assets, `RoomEnvironment` first, and the ~40 KB HDR only if review finds flat rims. | Users who don't set the OS flag still need an in-product way to calm motion. The budgets fit my measurement: `three.module` + `three.core` ≈ 122 KB gz. |
| R-020 | AGREE | threejs's order: hero, service rows (text-led; product images where approved), How buying works (four-step track, with the wallet and safety links inside the Pay step), featured offers, sell, reviews, FAQ. | My earlier list lacked the services and sell rows. This order covers browse, explain, buy and sell. |
| R-021 | AGREE | As Q2. | |
| R-032 | AMEND | **Primary:** "Build this climb" (four of five). **Services:** a quiet text row (unslop, taste, impeccable). **Fact line:** none. The ladder's live estimate is the price on the hero; a second "From USD …" competes with it. **Backdrop:** none. **h1 copy:** keep the current copy until the owner's copy review. | One price on the hero avoids two numbers that can disagree. |
| R-034 | AGREE | impeccable and threejs: product-true images if the owner approves them, unslop's text rows otherwise. Hover: border to jade 40% and art scale 1.03 over 200 ms. | Matches my original "product imagery or the typographic fallback". |
| R-039 | AGREE | impeccable: a thumbnail of at most 160×90 beside the title, only if licensed. Plus threejs's ladder entry "Plan a climb" under the one-line intro. | I withdraw "no picture": a small licensed thumbnail identifies the game. |
| R-040 | AMEND | Custom-boost entry: a **compact full-width band at the top** with a title, one line and "Build a custom boost", and **no idle ladder** (unslop). Grid: 3-up ≥ 1024, 2-up 768–1023, 1-up below. Scope as three short facts (unslop, impeccable). | An idle ladder shows a climb nobody chose, the same fault as the removed aside's default Warrior → Immortal. |
| R-041 | AMEND | As Q3. | |
| R-042 | AMEND | **Keep** the invalid goal and mark it (four of five). Drawing as Q3 (amber hatched stretch plus an amber goal ring). **Continue:** visually disabled with `aria-disabled="true"`, not the `disabled` attribute, so it stays focusable. The reason sits beside it, linked by `aria-describedby`. Pressing it moves focus to the inline message. | This merges "disabled with the reason" with my "enabled and validates" and stays consistent with closed R-044 (Continue validates and focuses). A native `disabled` button can't be reached by keyboard or screen-reader users to learn why. |
| R-046 | AGREE | unslop, taste, impeccable: only the estimate summary card is sticky (`top: 88px`). | I move from "nothing". |
| R-061 | AMEND | The bar is present from the start (unslop, uxpro, threejs). Continue follows R-042: `aria-disabled` with the missing item named ("Choose a target rank"); pressing it scrolls to and focuses the first missing group. | Same pattern on phone and desktop. A bar that appears late shifts the layout and hides where Continue will be. |
| R-062 | AGREE | threejs: any field the estimate endpoint requires stays on Goal; all others go to Details. Region and server follow that rule, presented as R-064. | It's the operational version of my "price-affecting" rule, and testable against the API. |
| R-064 | AGREE | Merge into one "Where you play" select, grouped by region (impeccable). | I withdraw my AMEND. The catalog already links server choices to regions ("Choose a server … to match its region"), so one grouped select can set both stored fields in the frontend, with no catalog or API change. |
| R-066 | AGREE | unslop and impeccable: the typographic tile is the default for diamond packs; renders for passes and bundles. | For diamonds the amount is the product, and a tabular "275 / Diamonds" says it better than a picture of gems. |
| R-073 | AGREE | unslop, impeccable, threejs: no category covers; text-led cards only. | No new art pipeline. |
| R-074 | AGREE | unslop and uxpro: the page opens with the four-step How buying works track. | |
| R-075 | AGREE | Breakpoint ≥ 1200, 2/3 + 1/3 (taste, uxpro, threejs, impeccable). Rail: wallet summary, next session, recent messages (unslop). On booster pages: next session and pay. | Wallet and messages are the two things a customer checks between orders. |
| R-079 | AMEND | **Check icon:** scales 0.8 → 1 over 200 ms (impeccable; I move from 0.6). **Completion fill:** 600 ms (four of five), plus the 360 ms medallion turn on Full only if 3D ships. **Shop and account orders:** the check only, no fill (taste). | A one-time completion fill over the full ladder justifies 600 ms. A smaller scale range is calmer. Shop and account orders have no climb to fill. |
| R-043 | AGREE | Accept unslop's amended wording: one inline message under the goal ("Your goal must be above Epic V") and below-current stops dimmed on the ladder. | Matches R-053 and avoids repeated help text. |
| R-077 | AGREE | Add unslop's two parts to R-077: the customer forecast copy "Your booster's schedule changed. We'll confirm a new finish date."; and in "Latest update", keep the chips, drop the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. | It fits my UXPRO-032 latest-update spec. Relative time here matches R-006. |

Other text in `ui-ux-pro-max/round-2.md`, verbatim:

> # ui-ux-pro-max: round 2 responses
>
> I answer only each item's open question; settled points stand. Judged through ui-ux-pro-max. Where I move to another reviewer's position, the reason says why it is better, not just that it is the majority.
>
> ## Objections to items already agreed
>
> None.

### Responses: impeccable

Source: `impeccable/round-2.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **Backdrop:** none (taste, threejs, impeccable). **Home 3D:** follows Q3. Only the two endpoint medallions, Full tier only, optional, over the complete 2D ladder; no 3D on intermediate stops. **How buying works:** the four-step track (unslop, uxpro, threejs, impeccable). **Primary:** "Build this climb". **Fill timing:** the first-view settle is 600 ms once; every later goal change fills over 320 ms. This merges uxpro's 300–320 ms (changes) with the 600 ms settle (first view). | A backdrop is scenery by another name. Two durations for two different jobs end the timing conflict: one arrival, then responsive feedback. |
| Q2 | AMEND | **Clip:** at most 4 s, desktop only (≥ 1024, fine pointer), once per session (unslop and threejs merged). It has a Skip button and no Pause control (it is shorter than 5 s, so WCAG 2.2.2 does not apply). It ends on the live ladder's exact first frame. Under reduced motion, Save-Data or the Static tier it is replaced by the ladder alone. **Override spec:** 12 s, 1080p, AV1 plus H.264, keyframe every 6, a 720×1280 phone cut, labelled not recommended (unslop, impeccable, threejs). | Four seconds is enough for a brand beat and keeps the interactive object close. "Once per session" stops repeat annoyance. The 12 s override is the only spec that covers every browser. |
| Q3 | AMEND | **Invalid goal:** keep and mark (unslop, taste, uxpro, threejs); I return to it (see R-042). **Orientation:** horizontal at every width (unslop, taste, uxpro, impeccable); I object to the arc at ≥ 1024 (see below). **Sticky:** the estimate summary only (unslop, taste, impeccable). **3D:** the two endpoints only (taste, uxpro). **Current rank:** an "Editing: Your rank / Goal" switch (unslop, impeccable, threejs). **Sizes at ≥ 1024:** stops 56 px; current 72; goal 80; minimum stop pitch 84 px; track ≥ 760 px. **Sizes at 768–1023:** 40 / 56 / 64. **Phone:** "From" and "To" rows opening bottom sheets, plus a 12 px mini track (uxpro, impeccable). **Drag:** none (unslop, taste, uxpro, threejs); I withdraw my fine-pointer option. | Arc: the shape I withdrew. Tilted labels and per-width geometry cost more than they give, and a horizontal track keeps one layout at every size. Sizes: 56/72/88 overlaps neighbouring stops at a normal pitch (88 px into 76 px spacing), so 80 px with an 84 px pitch keeps uxpro's and threejs's scale without collisions. 3D on endpoints only: the endpoints carry the data, and ten medallions turn the ladder into ornament. |
| ID | AMEND | **Backdrop:** none (taste, impeccable, threejs). **Licensed key art:** a 16:9 thumbnail 64 px tall (114×64) beside the game name on the hub and `/games`, licensed only. That merges unslop's 64 px with my ≤ 160×90. **3D:** optional endpoint medallions on the ladder, Full tier only (taste/uxpro scope applied to the ladder, as Q3). **Easing:** one curve, `cubic-bezier(0.16,1,0.3,1)` (unslop, uxpro, impeccable, threejs). **Status:** as R-004. **Type:** adopt threejs's note. Display uses the shipped weights 400–600 and the served width range (`font-stretch` up to 118%, per uxpro); no `wdth` 125. | One curve keeps a single motion voice; a second UI curve is a distinction users can't perceive. |
| R-001 | AGREE | Taste, impeccable, threejs: no optional scenery. Licensed key art only as the 64 px-tall 16:9 thumbnail (see ID). | Same as ID. |
| R-004 | AMEND | **Threejs's system, with one guard.** Word plus 8 px dot. Amber = your move. Neutral = PLAYORA working. Green `#4CC38A` = done. Rose = failed. Ended = muted text with no dot. Icons only on amber and rose. A pill only in the record header, at most one per record. **Guard:** the done green is used **only as a dot**: never a fill, pill background, text colour or button, so it can never be read as jade (action). | I accept green for done, because scanning finished work matters in staff lists. The guard keeps green and jade apart. |
| R-006 | AGREE | **Weekday on session and schedule times** only, "Sat 15 Nov, 19:00" (unslop, taste, uxpro). I concede. **Relative time** only in activity and notification feeds and in "Latest update" (unslop). | Planners need the day of week for sessions, but nowhere else. Relative time belongs where recency is the point. |
| R-013 | AMEND | Unslop's spec, plus uxpro's "Updated 2 min ago" line **only on staff queues**, beside the refresh icon, in 13 px `--text-3`. Not on customer pages, which refresh themselves. | The timestamp justifies the manual control where it exists. Elsewhere it is noise. |
| R-018 | AGREE | **Preferences:** a "Reduce motion" (Auto / On) setting regardless of 3D (taste, uxpro, threejs). It also governs the ladder fill and the order fills. **Load scope:** three.js loads only where an endpoint medallion renders, which is the home hero, configurator and package on Full (threejs), and only if the medallions are approved. **Budgets:** threejs's ≤ 130 KB gz JS and ≤ 450 KB medallion assets; `RoomEnvironment` first, my AS-02 HDR only if the rims read flat. | The motion preference has a job even without 3D. Budgets and the HDR fallback are sound and testable. |
| R-020 | AMEND | **Order after the hero:** (1) four service cards (R-034); (2) How buying works, four steps; (3) featured offers; (4) "Sell your account" band; (5) reviews; (6) FAQ; (7) one line "More games coming: …". Natural heights. | Matches threejs's order, plus unslop's sell and coming-games lines. It goes from action, to how it works, to proof, then to the secondary path. |
| R-021 | AMEND | As Q2. | Same question. |
| R-032 | AMEND | **Primary:** "Build this climb" (unslop, taste, uxpro, impeccable). **Services:** a quiet text row (unslop, taste, impeccable). **Fact line:** none (I object to taste's "From USD …" in the hero). **Backdrop:** none. **h1 copy proposed to the owner:** unslop's "Rank boosts, diamonds and accounts for Mobile Legends". I withdraw my "Climb to the rank you want." | The ladder already shows a real estimate; a second, different price in the same hero is confusing. Unslop's h1 is specific and searchable, and mine was a slogan. |
| R-034 | AMEND | **Text-led cards as the default** (unslop): title, one line, one real figure (count or "from" price from catalog data, hidden if absent). A card carries a visual **only from real material**: Boosting, the 2D emblem pair (existing sprite); Shop, a diamond render only if AS-07 is delivered; Accounts, a real listing's screenshot; News, none. No commissioned "door" images. I **withdraw AS-03 to AS-05**. | Commissioned door art is scenery-adjacent. The emblem pair and real screenshots are the product. |
| R-039 | AMEND | Licensed key art as a **16:9 thumbnail, 64 px tall (114×64)** beside the game name; none if unlicensed. Merges unslop and impeccable. Header bands are out (I object to taste's and threejs's band). | A band reintroduces a backdrop; a thumbnail identifies the game. |
| R-040 | AMEND | **Top "Custom boost" band** with an idle 2D ladder and "Build a custom boost" (taste, impeccable). **Grid:** 3 columns ≥ 1024, 2 at 768–1023, 1 below (uxpro; I concede 1024). Scope as three short facts (unslop, impeccable). | The custom path needs a home on the list page, and the idle ladder previews it without pointer-driven motion. At 1024 three cards fit at about 300 px each. |
| R-041 | AMEND | As Q3. | Same question. |
| R-042 | AMEND | **Keep the goal and mark it invalid** (unslop, taste, uxpro, threejs). I return to keep. **Drawing:** an amber hatched stretch between goal and current, with the goal stop ringed amber (taste and threejs merged). **Message:** inline under the ladder, "Your goal must be above Mythical Glory", with a "Set goal to Mythical Immortal" button. **Continue:** enabled; it validates and moves focus to that message (uxpro), consistent with R-044 and R-061. | Keeping the choice respects the visitor's intent and makes the fix one tap. An enabled-and-validating Continue is the accessible pattern and matches the settled R-044. |
| R-046 | AGREE | The estimate summary card only, sticky at `top: 88px` (unslop, taste, impeccable). | The ladder is the picker, so nothing else needs to stick. The price should follow the visitor. |
| R-061 | AGREE | The bar is **present from the start**; Continue is enabled and explains what's missing when pressed (unslop, uxpro). I withdraw "bar only after both ranks". | Consistent with R-044 and R-042. The bar's position is learned once, and the explanation does the work a hidden bar would. |
| R-062 | AMEND | Region and server go on **Details**, merged per R-064, **unless** the catalog's estimate requires them, in which case they go on Goal (threejs's rule). That rule decides per game from catalog data. | Keeps Goal minimal while guaranteeing the estimate never lacks a required input. |
| R-064 | AGREE | Uxpro: until staff edit the catalog, label the two fields "Region" and "Usual server"; merge them in the catalog edit. | They are authored catalog intake fields, so merging them is a content change for staff. I accept the interim. |
| R-066 | AGREE | The typographic tile is the **default for diamond packs** even when renders exist; renders are for passes and bundles (unslop, impeccable). | The amount is the product. A render of a pile of gems can't tell 55 from 275 at card size; the numeral can. |
| R-073 | AGREE | No category covers (unslop, impeccable, threejs, uxpro). | A cover per category repeats on every card and says nothing about the article. |
| R-074 | AGREE | Open with the four-step How buying works track (unslop, uxpro). I withdraw "ladder plus track". | The ladder belongs where you build a climb (home, configurator); this page explains the process. |
| R-075 | AGREE | Two columns at **≥ 1200**, 8/12 + 4/12, max width 1120 (taste, uxpro, threejs, impeccable). **Rail:** wallet summary, next session (when any), recent messages (unslop's list). | 1200 is where the main column stays readable at 8/12. Unslop's rail covers all three customer needs. |
| R-079 | AMEND | **Check icon:** no separate animation (unslop, threejs); the step fill is the moment. **Completion fill:** 600 ms once, with a 360 ms medallion turn only on Full if 3D ships. **Shop and account orders:** no special moment; their step-track segment fills over 320 ms like any status change (unslop's plain change, made consistent with the track). | One moment per event. Adding a check animation on top of a fill doubles the feedback. |
| R-043 | AGREE | Unslop's amended wording: one inline message under the goal ("Your goal must be above Epic V"), with below-current stops dimmed on the ladder. | Matches my R-053 position and the ladder spec. |
| R-077 | AGREE | Add both parts. Forecast copy: "Your booster's schedule changed. We'll confirm a new finish date." "Latest update": keep the chips, drop the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. | Removes the duplicate status statement I flagged in IMPECCABLE-028, and swaps staff wording for customer wording. |

Other text in `impeccable/round-2.md`, verbatim:

> # Impeccable: round 2 responses (15 November 2026)
>
> I answer only each item's open question. I object to no settled point.
>
> **One change of mind, explained.** On R-042 the other four moved to "keep the goal", while I moved to "clear". Re-judged, keeping the visitor's choice with a one-tap fix is the stronger design, and it was my original position. I return to **keep**.
>
> **Consistency rule applied across R-042, R-044 and R-061.** Continue is **always enabled**. When pressed, it validates, stays on the step, and moves focus to the first problem with its message. A disabled button cannot take focus and hides its reason, so this is the more accessible of the two patterns. I align R-042 and R-061 to the settled R-044.
>
> **Asset change.** Under my R-034 answer I withdraw AS-03 to AS-05, the commissioned service-door renders. The cards use real material only.
>
> ## Objections to settled points
>
> None.

### Responses: threejs

Source: `threejs/round-2.md`.

| Item | Response | Position or change | Reason |
|---|---|---|---|
| Q1 | AMEND | **Backdrop: none** (taste, impeccable, threejs). **Home 3D: the two ladder endpoints only** (current and goal medallions), on the Full tier, as an enhancement over the complete 2D ladder; all other stops are 2D in every tier. **How buying works: the four-step track** (unslop, uxpro, impeccable). **Primary label: "Build this climb"** (four reviewers; I withdraw "your"). **Fill: 600 ms once on first view of the home ladder; 320 ms for value changes in the configurator.** | A backdrop competes with the ladder, which is the hero's subject. Two lit endpoint medallions carry the effect; ten would add GPU work and asset weight for stops shown at 48 px. "This" fits a preset climb the visitor can change. |
| Q2 | AMEND | **Clip:** ≤ 4 s, one-shot, desktop only (≥ 1024, Full tier, fine pointer), once per session, never under reduced motion or Save-Data (merges unslop and threejs). **Override spec:** 12 s, 1920×1080 desktop and 720×1280 phone cut, AV1 ≈ 4 Mbps + H.264 ≈ 6 Mbps fallback, keyframe every 6 frames, poster first, never carries visitor data; labelled not recommended (unslop, impeccable, threejs). | Phones gain nothing from a 4 s intro before a ladder they must operate. Taste's 960×540 override is too soft for a full-width hero on a DPR 2 desktop (my 720p encodes were visibly soft at 1440), and HEVC needs a second encode anyway. |
| Q3 | AMEND | **Invalid goal:** keep and mark (unslop, taste, uxpro, threejs; detail in R-042). **Orientation:** horizontal (unslop, taste, uxpro, impeccable). **Sticky ≥ 1024:** the estimate summary only (unslop, taste, impeccable). **3D stations:** the two endpoints only, Full tier (taste, uxpro). **Setting current:** the "Editing: Now / Goal" switch (unslop, impeccable, threejs). **Sizes ≥ 1024:** stops 48, current 64, goal 72 (impeccable). **Phone:** From/To rows opening bottom sheets, plus a 12 px mini track (uxpro, impeccable). **Drag:** none (unslop, taste, uxpro, threejs). | See the moves listed above. |
| ID | AMEND | Backdrop: **none**. Licensed game key art: **thumbnail ≤ 160×90** on `/games` and the hub (impeccable). 3D: **endpoint medallions only, Full tier, optional**. Easing: **one curve** `cubic-bezier(0.16, 1, 0.3, 1)` (unslop, uxpro, impeccable, threejs). Status colour: R-004 (impeccable). Type: accept uxpro's correction that the served face declares `font-stretch: 100% 118%`; a 118% display width is possible without a new subset. | One curve keeps value changes and UI motion consistent. |
| R-001 | AMEND | No optional scenery; licensed key art only as a ≤ 160×90 thumbnail on `/games` and the hub (impeccable). | Same as ID. I drop my ≤ 240 px band. |
| R-004 | AGREE | **Impeccable:** icon + word; colour only for amber ("your move") and rose (failed or blocked); in progress, done (with a check icon) and ended stay neutral; dots in lists, a pill only in the record header; no blue or sky. | A green "done" sits too close to the jade action colour, and a sky hue adds a colour that only means "not you". Two colours where attention is needed are enough. |
| R-006 | AMEND | **Weekday yes on session and schedule times only** ("Sat 15 Nov, 19:00"; unslop, taste, uxpro), never elsewhere. **Relative time** under 24 h only in activity feeds and the order's "Latest update" (unslop). | For booking a session the weekday answers "which day is that" at a glance; elsewhere it is noise. |
| R-013 | AGREE | Unslop's spec, **without** the "Updated 2 min ago" line. | Data refreshes on focus, visibility and after actions; a staleness line on every page brings back the doubt the change removes. |
| R-018 | AMEND | **Preferences:** a "Reduce motion" switch regardless of 3D (taste, uxpro), defaulting to the OS setting. **Load scope:** three.js only where an endpoint medallion is shown on the Full tier: home hero, configurator Goal step and package page, when the stage is within one viewport. **Budgets:** ≤ 130 KB gz JS (tree-shaken renderer, `PMREMGenerator`, `RoomEnvironment`, `GLTFLoader` with meshopt; no KTX2/Basis wasm); medallion assets loaded on demand, ≤ 60 KB each, ≤ 130 KB before first render (the two endpoints), ≤ 600 KB if all ten are visited. **HDR:** `RoomEnvironment` first; impeccable's ≈ 40 KB HDR only if review finds flat rims. | The motion switch helps visitors whose OS setting is off but who still want less motion; it also governs the ladder fill. The asset budget is now set per medallion, since only two load up front. |
| R-020 | AMEND | Impeccable's order with "Sell" added: hero, four service doors (product images where approved, text rows otherwise), How buying works (four steps), featured offers, sell your account, reviews, FAQ. | "Sell" is a real customer path the current page has; it fits before social proof. |
| R-021 | AMEND | As Q2. | — |
| R-032 | AMEND | Primary **"Build this climb"** (AGREE four); services as a **quiet text row** (unslop, taste, impeccable); **no fact line** (OBJECT to taste's "From USD {lowest package}"); no backdrop; h1 copy is the owner's call, with the existing copy as default. | A catalog "from" price beside a ladder that shows the visitor's own estimate gives two prices for two different things in one hero. |
| R-034 | AGREE | Impeccable and threejs: **product images by default** (A-05 / AS-03…AS-05), unslop's text rows if the owner declines them. | Product images show what each service delivers, which text alone cannot; the text rows remain a complete fallback. |
| R-039 | AGREE | **Impeccable:** licensed key art as a thumbnail ≤ 160×90 beside the title, only if licensed. | Game identity at a size that cannot become scenery again. |
| R-040 | AGREE | **Taste and impeccable:** a full-width "Custom boost" band at the top with an idle, read-only 2D ladder and "Build a custom boost". Grid: impeccable's (3 columns ≥ 1280, 2 at 768–1279). Scope as three short facts (unslop, impeccable). | The ladder is the brand object; showing it idle on the boosting list connects packages to the configurator. No 3D here. |
| R-041 | AMEND | As Q3. | — |
| R-042 | AMEND | **Keep the goal and mark it invalid**, with a one-tap "Set goal to …" (unslop, taste, uxpro, threejs). **Drawing:** amber **hatched** segment between current and goal (taste), so colour is not the only cue. **Continue:** enabled; on press it focuses the persistent inline message and does not advance (uxpro), matching R-061. | Hatching survives forced colours and colour blindness. Same Continue rule as R-061. |
| R-046 | AGREE | **Unslop, taste, impeccable:** only the estimate summary card is sticky (`top: 88px`). | Withdrawing my whole-card sticky: with the ladder as picker, picture and picker cannot separate. |
| R-061 | AGREE | **Unslop and uxpro:** bar present from the start; Continue enabled and explains what is missing when pressed. | Changes my "disabled with reason": a disabled button gives no feedback on tap, and a bar appearing later moves Continue. |
| R-062 | AMEND | Region and server on **Details**, unless the estimate endpoint or the catalog's price rules require them (then Goal); verify against the API contract before implementation (uxpro and threejs, merged). Whether they merge follows R-064. | The Goal-step estimate must not be incomplete. |
| R-064 | AGREE | **Uxpro:** they are authored catalog intake fields; label them "Region" and "Usual server" now; merge only after a staff catalog edit. | The frontend cannot merge stored fields without the catalog change. |
| R-066 | AGREE | **Taste, uxpro, threejs:** renders replace the tile when the owner supplies them, with the amount as a large tabular label on the render; typographic tile otherwise. | The render shows the tier, the label keeps the exact amount. |
| R-073 | AGREE | **Unslop, impeccable, uxpro:** text-only cards; no category covers. | Covers would be decorative imagery again. |
| R-074 | AGREE | **Unslop, uxpro:** the page opens with the four-step How buying works track. | No ladder needed on an explanatory page. |
| R-075 | AGREE | Breakpoint **≥ 1200, 2/3 + 1/3** (taste, uxpro, impeccable); rail **wallet summary, next session, recent messages** (unslop), each shown only when it has content. | — |
| R-079 | AGREE | **Unslop:** no separate check animation (the fill is the motion); completion fill 600 ms (with the 360 ms goal-medallion turn on Full only if 3D ships); shop and account orders get a plain status change, no moment. | A second animation on the same state change adds nothing. |
| R-043 | AGREE | **Unslop's amended wording:** one inline message under the goal ("Your goal must be above Epic V"), below-current stops dimmed. | Matches my round-0 position. |
| R-077 | AGREE | **Unslop's additions:** customer forecast copy "Your booster's schedule changed. We'll confirm a new finish date."; "Latest update" keeps the chips, drops the duplicate sentence, reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. | Staff wording does not belong in customer copy; the status should be said once. |

Other text in `threejs/round-2.md`, verbatim:

> # threejs: round 2 answers (15 November 2026)
>
> Only the open question on each item is answered; settled points are accepted unless a row says OBJECT. Judged through the `threejs-*` skills (scene, interaction, accessibility, performance, animation); items outside 3D and motion are answered on usability and consistency grounds.
>
> **Where I moved this round:**
> - 3D only on the **two endpoints** (current and goal), not every station (taste, uxpro). Two meshes give the signature effect at a fraction of the cost.
> - **Horizontal** ladder (majority); I drop the rising arc.
> - Sticky at ≥ 1024: the **estimate summary only**, not the whole goal card. With the ladder as the picker, nothing goes off screen.
> - Sizes **48 / 64 / 72** (impeccable): 56 / 72 / 88 endpoints overlap neighbouring stops on a one-step climb when ten stops share a ~700 px track.
> - Phone: **From/To rows with bottom sheets and a mini track** (uxpro, impeccable); I drop my 2×5 grid.
> - **Continue stays enabled and explains what is missing** (unslop, uxpro), on both R-042 and R-061. A disabled button does nothing on tap and can be skipped by screen readers, and one rule for both items is clearer.
> - Status colour: impeccable's version. A green "done" beside jade actions reads as another action colour.
> - Licensed key art: thumbnail ≤ 160×90 (impeccable); I drop the 240 px band.
>
> ## Notes on settled points
>
> - **No OBJECT** to any settled point.
>
> ## Counts
>
> AGREE 15 · OBJECT 0 · AMEND 13 (28 items). The R-032 row contains one partial objection (to taste's fact line) inside an AMEND.

### Round 2 outcome

Rules applied strictly, as in round 1. An item closes only if every reviewer's position is materially the same; where AMENDs merge positions, any differing spec value (a size, a timing, a behaviour or a state) keeps the item narrowed, and the value in dispute is named. Trivial wording differences are consolidated.

**Summary.** 28 items: **5 closed-agreed** (R-043, R-046, R-062, R-074, R-077); **23 narrowed** (Q1, Q2, Q3, ID and 19 R items); none open with its conflict unchanged. No reviewer objected to a settled point or to an agreed item.

**Interpretation notes.**
- R-004: threejs AGREEs to "Impeccable", citing impeccable's round-1 position (done neutral with a check); impeccable itself moved to a green done dot in round 2. Recorded as threejs's position as written.
- R-040: threejs AGREEs to "impeccable's" grid (3 columns ≥ 1280), impeccable's round-1 value; impeccable conceded ≥ 1024 in round 2. Unslop also states ≥ 1280.
- R-066: threejs AGREEs to "taste, uxpro, threejs" (renders replace the tile when supplied), the round-1 position that taste and uxpro abandoned in round 2. Recorded as threejs's position as written.
- R-001 and R-039: unslop, taste, uxpro and threejs AGREE to "impeccable: ≤ 160×90", impeccable's round-1 value; impeccable now proposes a fixed 114×64 (16:9, 64 px tall).
- R-034: unslop AGREEs to "taste" with taste's round-1 spec (real material); taste itself moved to impeccable and threejs ("where approved"). Threejs AGREEs to product images by default citing AS-03…AS-05, which impeccable withdrew in the same round.
- R-064: uxpro's answer is labelled AGREE (to impeccable's merge) but reverses its own round-1 AMEND, while the other four AGREE to that round-1 AMEND (label separately until the catalog edit).
- R-013: uxpro withdrew its own "Updated 2 min ago" addition, while unslop, taste and impeccable now accept it for staff queues only.
- R-061 and R-042: unslop's R-061 AGREE ("Continue explains what is missing when pressed") is read together with its R-042 AMEND (`aria-disabled`, focusable).
- R-018: the Preferences control label differs ("Motion: Auto / Reduced", "Reduce motion", "Reduce motion (Auto / On)"); treated as wording for the copy review, not as a substantive difference.
- Q2: impeccable's Skip button and the fine-pointer and Full-tier conditions are single-reviewer additions the others neither accept nor reject; kept open as behaviour values.

| Item | Responses (round 2) | Outcome | Agreed position, or settled points | Value still in dispute |
|---|---|---|---|---|
| Q1 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Backdrop none (all five; unslop and uxpro withdrew theirs). Ladder-led hero, primary "Build this climb" (all five; threejs withdrew "your"). How buying works = the four-step track (all five; taste withdrew Pick / Track / Done). The first-view ladder fill is 600 ms once. Optional 3D only on Full over a complete 2D ladder. | (1) Home 3D: which stations become medallions? (2) Fill duration for value changes after the first view? |
| Q2 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AMEND | narrowed | No scroll-driven story; content decisive, size secondary; one-shot clip ≤ 4 s, desktop ≥ 1024 only, once per session, ending on the live ladder layout, none under reduced motion or Save-Data (all five; taste withdrew 3.5–6 s). Override spec: 12 s, 1920×1080 plus a 720×1280 phone cut, AV1 + H.264, keyframe every 6, labelled not recommended, no visitor data (all five; taste withdrew its 960×540 spec). | (1) Does the ≤ 4 s clip have a Skip button, and is it limited to fine pointers or the Full tier? (2) Override byte caps and bitrates? |
| Q3 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Keep an invalid goal and mark it, with an inline message and a one-tap fix (all five; impeccable returned to keep). Horizontal track at every width (all five; threejs withdrew the arc). Only the estimate summary sticky at ≥ 1024 (R-046, closed). "Editing" switch to set current versus goal (all five; taste and uxpro moved). Phone: From/To rows opening bottom sheets plus a 12 px mini track (all five). No drag (all five; impeccable withdrew its option). Pressing Continue with an invalid goal does not advance and moves focus to the message (all five). | (1) How is the invalid stretch drawn? (2) Continue's visual state while the goal is invalid or incomplete? (3) 3D stations? (4) Sizes at ≥ 1024 (stop / current / goal) and at 768? (5) Switch labels? |
| ID | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Evolve; no backdrop or scenery anywhere (all five); one easing curve `cubic-bezier(0.16,1,0.3,1)` product-wide (all five; taste withdrew its second curve); licensed game key art only as a thumbnail on `/games` and the hub, only if licensed (all five; header bands withdrawn); type stays within the shipped Playora Sans subset (weights 400–600, served `font-stretch` 100–118%), no new font build (all five); status colour per R-004. | (1) Licensed key-art thumbnail size? (2) 3D scope: see Q3 (endpoints only versus every station). |
| R-001 | unslop AGREE, taste AMEND, uxpro AGREE, impeccable AGREE, threejs AMEND | narrowed | No generated scenery anywhere and no optional backdrop (all five); licensed game key art only as a thumbnail on `/games` and the hub, only if licensed. | (1) Thumbnail size? |
| R-004 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AGREE | narrowed | Lists show the status as a word plus one 8 px dot; amber = your move; rose = failed or blocked; ended = muted text with no dot; jade is never a status colour; admin tables omit the default state. | (1) "Done" colour? (2) "PLAYORA is working" colour? (3) Pills and icons? |
| R-006 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AGREE, threejs AMEND | narrowed | "15 Nov, 09:12" (year only outside the current year), no seconds, ranges "15–17 Nov", time zone only when it differs; weekday on session and schedule times only, "Sat 15 Nov, 19:00" (all five; impeccable and threejs conceded); relative time under 24 h with the absolute time in `title` and `aria-label`, in activity and notification feeds and the "Latest update" line; absolute in records, receipts, schedules and money. | (1) Is relative time also used for list "Updated …" meta? |
| R-013 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AGREE | narrowed | Refresh on focus, visibility and after actions; one quiet 16 px refresh icon only on staff queues; customer pages carry no refresh control and no staleness line (all five). | (1) On staff queues, add a muted 13 px "Updated 2 min ago" beside the refresh icon? |
| R-018 | unslop AMEND, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AMEND | narrowed | Remove the story, portal, item and moment scenes and all posters; three.js survives only if the optional medallions are approved and loads only where an endpoint medallion renders (home hero, configurator, package), on Full, lazily; ≤ 130 KB gz JS; `RoomEnvironment` first and the ≈ 40 KB HDR only if review finds flat rims; footer control removed; a motion setting in Preferences regardless of 3D, defaulting to the OS setting and also governing the ladder and order fills and CSS transitions (all five; labels differ: "Motion: Auto / Reduced" unslop, "Reduce motion" taste, uxpro, threejs, "Reduce motion (Auto / On)" impeccable, to settle in copy review). | (1) Medallion asset budget? |
| R-020 | unslop AMEND, taste AGREE, uxpro AGREE, impeccable AMEND, threejs AMEND | narrowed | Natural heights, nothing pinned; after the hero: service rows, How buying works (four steps), featured offers, sell, reviews, FAQ, in some order (all five). | (1) Order of featured offers and How buying works? (2) A closing "More games coming" line? |
| R-021 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AMEND | narrowed | Same as Q2. | (1) Same questions as Q2 (clip Skip button and gating; override byte caps). |
| R-032 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Ladder-led hero, primary "Build this climb", "Browse packages" text link, no backdrop, no picture first; h1 visible at first paint (all five). | (1) Are the four services in the hero as a quiet text row? (2) Fact line "From USD {lowest active package price}"? (3) h1 copy to put to the owner? |
| R-034 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AMEND, threejs AGREE | narrowed | Hover swap removed; no current or violet card art; whole-card links; text-led rows with a real count or "from" price are the fallback; the Boosting card can use the 2D emblem pair from the existing sprite. | (1) May the four cards use commissioned product images (uxpro A3, threejs A-05) if the owner approves them, or only real product material? |
| R-039 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AMEND, threejs AGREE | narrowed | No painting on the hub; whole-card service links; no "Explore" links; licensed key art only as a thumbnail, only if licensed (all five; bands withdrawn). | (1) Thumbnail size? (2) A ladder entry "Plan a climb" under the hub's one-line intro? |
| R-040 | unslop AGREE, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AGREE | narrowed | Aside removed; 2D rank pairs on cards; a full-width "Custom boost" band at the top with "Build a custom boost" (all five); scope as three short facts; whole-card links. | (1) Does the band hold an idle, read-only 2D ladder? (2) Three-column grid from which width? |
| R-041 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | See Q3. | (1) Same questions as Q3 (stretch drawing, Continue state, 3D stations, sizes, switch label). |
| R-042 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AMEND | narrowed | Keep the invalid goal and mark it (all five); inline message "Your goal must be above Mythical Glory" with a one-tap "Set goal to Mythical Immortal"; invalid values excluded from the summary and estimate; no auto-advance; pressing Continue does not advance and moves focus to the message; the interim client fix (remove the `!checked` exemption) ships first. | (1) Drawing of the invalid state? (2) Continue's visual state? |
| R-046 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Only the estimate summary card is sticky at ≥ 1024, at `top: 88px`; because the ladder is the picker, picture and picker cannot separate. Contributors: unslop, taste, impeccable (proposers); uxpro (moved from "nothing sticky") and threejs (withdrew its whole-card sticky). All five AGREE. | — |
| R-061 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | narrowed | One 64 px bottom bar present from the start, safe-area padding, champagne estimate, `scroll-margin-bottom` on the goal card; pressing Continue before the goal is valid moves focus to the first missing group and names what is missing (all five). | (1) Continue's visual state before the goal is valid? |
| R-062 | unslop AMEND, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AMEND | closed-agreed | Rule: the Goal step holds every field the estimate endpoint (or the catalog's price rules) requires; every other field goes to Details. So region and server go on Details (required there, outside any optional disclosure) unless the estimate requires them, which is verified per game against the API contract and catalog before implementation. How the two fields are presented (merged or labelled separately) follows R-064. Contributors: threejs (rule), uxpro (price-affecting rule), unslop, taste, impeccable. Settled in round 1: play mode on Goal; one Continue; "Price & selections" removed; "How pricing works" as a link under the estimate. | — |
| R-064 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | narrowed | Timezone as a pre-filled searchable select; one package visual at the top; stored fields unchanged. | (1) Merge region and server now in the frontend, or label them separately until staff edit the catalog? |
| R-066 | unslop AMEND, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | narrowed | Never the "P" logo; typographic tile as a designed state; no "For quantity" on cards; a "Packs" stepper on the item page when quantity is choosable; renders lead for passes and bundles. | (1) When a diamond render exists, does it replace the typographic tile on cards? |
| R-073 | unslop AMEND, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | narrowed | No category covers; never "Artwork unavailable"; text-led cards for articles without art (all five; taste withdrew A4). | (1) When an article is supplied with its own image, does its card show it? |
| R-074 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | How it works opens with the four-step How buying works track (the same as home), then Paying, Safety and Refunds as two-column rows with 1 px rules, no bullets for single sentences, no pinned story. Contributors: unslop and uxpro (opening track), taste (rows; moved from Pick / Track / Done), impeccable (withdrew "ladder plus track"), threejs. All five AGREE. | — |
| R-075 | unslop AMEND, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | narrowed | Two columns at ≥ 1200, 2/3 + 1/3 (8/12 + 4/12), max width 1120 px (all five; unslop moved back from 1280); impeccable's content polish; each rail block shown only when it has content. | (1) Does the customer rail include "next session"? |
| R-079 | unslop AMEND, taste AMEND, uxpro AMEND, impeccable AMEND, threejs AGREE | narrowed | No painting, no separate region; the moment sits in the top status card; payment fills the "Paid" step-track segment over 320 ms with a static amount; a completed boost fills the order's own ladder once over 600 ms, with a 360 ms medallion turn only on Full if 3D ships; played flag per R-078; instant under reduced motion (all five). | (1) Check icon motion? (2) Shop and account orders? |
| R-043 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Same or lower goal: one inline message under the goal ("Your goal must be above Epic V"), with the below-current stops dimmed on the ladder; no repeated help text on each disabled option (consistent with R-053). Contributors: unslop (amended wording), taste, uxpro, impeccable, threejs. All five AGREE. | — |
| R-077 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | In addition to the round-0 agreed spec (h1 = product title, one status pill, latest update = newest customer-visible event, ref in mono with a copy button): the customer forecast note reads "Your booster's schedule changed. We'll confirm a new finish date."; in "Latest update" keep the From → To chips, drop the duplicate sentence, show the reason in 14 px `--text-2`, then "By PLAYORA support · 2 h ago" with the absolute time in a tooltip. Contributors: unslop (UNSLOP-046 copy parts), uxpro (UXPRO-032), impeccable (IMPECCABLE-028); taste and threejs AGREE. | — |

## Round 3 (final round)

Opened 15 November 2026. **This is the final round.** Items: 23 (Q1, Q2, Q3, ID and 19 R items). Each item states only the value still in dispute and each reviewer's current value; everything else on the item is settled and is not for answer. For each open point, answer AGREE (name the value you accept), OBJECT (with the reason) or AMEND (with the exact value). Where an item has more than one open point, answer each point; a point closes when all five name the same value.

**Whatever is still open after round 3 goes to the owner, with each reviewer's value side by side.** There is no majority vote and no parent taste.

### Items in round 3

#### Q1 · Owner question 1: storyline and 3D

Settled (not for answer): Backdrop none (all five; unslop and uxpro withdrew theirs). Ladder-led hero, primary "Build this climb" (all five; threejs withdrew "your"). How buying works = the four-step track (all five; taste withdrew Pick / Track / Done). The first-view ladder fill is 600 ms once. Optional 3D only on Full over a complete 2D ladder.

**Q1.1** Home 3D: which stations become medallions?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| the two endpoints only, after an owner side-by-side | every station | the two endpoints only, loaded after `load` plus idle, never before LCP | the two endpoints only | the two endpoints only |

**Q1.2** Fill duration for value changes after the first view?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| 320 ms | not restated in round 2 (round 1: value changes 280–320 ms) | 300 ms | 320 ms | 320 ms (configurator) |

#### Q2 · Owner question 2: scroll-driven video

Settled (not for answer): No scroll-driven story; content decisive, size secondary; one-shot clip ≤ 4 s, desktop ≥ 1024 only, once per session, ending on the live ladder layout, none under reduced motion or Save-Data (all five; taste withdrew 3.5–6 s). Override spec: 12 s, 1920×1080 plus a 720×1280 phone cut, AV1 + H.264, keyframe every 6, labelled not recommended, no visitor data (all five; taste withdrew its 960×540 spec).

**Q2.1** Does the ≤ 4 s clip have a Skip button, and is it limited to fine pointers or the Full tier?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| no Skip stated; Full tier | no Skip stated; no pause control; no pointer or tier condition stated | no Skip stated; no pointer or tier condition stated | Skip button; fine pointer; replaced by the ladder on the Static tier | no Skip stated; Full tier and fine pointer |

**Q2.2** Override byte caps and bitrates?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| none stated in round 2 (round 1: H.264 1080p 4–5 Mbps) | caps AV1 ≤ 6 MB, H.264 ≤ 9 MB desktop, ≤ 3 MB phone | none stated (its A8: AV1 4 Mbps + H.264 6 Mbps) | none stated in round 2 (round 1: AV1 4 Mbps + H.264 6 Mbps) | AV1 ≈ 4 Mbps + H.264 ≈ 6 Mbps (round 1: ≈ 6 MB AV1 / 9 MB H.264 desktop, ≤ 3 MB phone) |

#### Q3 · Owner question 3: Climb rank stage

Settled (not for answer): Keep an invalid goal and mark it, with an inline message and a one-tap fix (all five; impeccable returned to keep). Horizontal track at every width (all five; threejs withdrew the arc). Only the estimate summary sticky at ≥ 1024 (R-046, closed). "Editing" switch to set current versus goal (all five; taste and uxpro moved). Phone: From/To rows opening bottom sheets plus a 12 px mini track (all five). No drag (all five; impeccable withdrew its option). Pressing Continue with an invalid goal does not advance and moves focus to the message (all five).

**Q3.1** How is the invalid stretch drawn?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| amber ring on the goal stop; no stretch drawn | amber segment with a 45° hatch | amber hatched stretch plus an amber goal ring | amber hatched stretch plus an amber goal ring | amber hatched segment |

**Q3.2** Continue's visual state while the goal is invalid or incomplete?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| looks disabled (`aria-disabled`), stays focusable | enabled | looks disabled (`aria-disabled="true"`), focusable, reason via `aria-describedby` | enabled | enabled |

**Q3.3** 3D stations?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| endpoints only | every station | endpoints only | endpoints only | endpoints only |

**Q3.4** Sizes at ≥ 1024 (stop / current / goal) and at 768?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| 48 / 64 / 72; 768: 40 / 52 / 56 | 56 / 72 / 88; 768: 44 / 56 / 64 | 56 / 72 / 88; 768 not restated | 56 / 72 / 80 with an 84 px minimum stop pitch and a track ≥ 760 px; 768: 40 / 56 / 64 | 48 / 64 / 72; 768 not restated |

**Q3.5** Switch labels?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| "Now / Goal" | "Now / Goal", starts on Now, switches to Goal automatically with a polite announcement, mode named on the track | "Now / Goal" as a visible two-option radiogroup above the track, starts on Now, switches to Goal automatically and announces it | "Your rank / Goal" | "Now / Goal" |

#### ID · Visual identity

Settled (not for answer): Evolve; no backdrop or scenery anywhere (all five); one easing curve `cubic-bezier(0.16,1,0.3,1)` product-wide (all five; taste withdrew its second curve); licensed game key art only as a thumbnail on `/games` and the hub, only if licensed (all five; header bands withdrawn); type stays within the shipped Playora Sans subset (weights 400–600, served `font-stretch` 100–118%), no new font build (all five); status colour per R-004.

**ID.1** Licensed key-art thumbnail size?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| ≤ 160×90 | ≤ 160×90 | ≤ 160×90 | fixed 16:9, 64 px tall (114×64) | ≤ 160×90 |

**ID.2** 3D scope: see Q3 (endpoints only versus every station).

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| endpoints | every station | endpoints | endpoints | endpoints |

#### R-001 · Generated fantasy imagery across the product · highest priority P1

Settled (not for answer): No generated scenery anywhere and no optional backdrop (all five); licensed game key art only as a thumbnail on `/games` and the hub, only if licensed.

**R-001.1** Thumbnail size?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| ≤ 160×90 (AGREE to impeccable's round-1 size) | ≤ 160×90 | ≤ 160×90 | 16:9, 64 px tall (114×64) | ≤ 160×90 |

#### R-004 · Status colour system · highest priority P1

Settled (not for answer): Lists show the status as a word plus one 8 px dot; amber = your move; rose = failed or blocked; ended = muted text with no dot; jade is never a status colour; admin tables omit the default state.

**R-004.1** "Done" colour?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| green dot | green | green | green `#4CC38A`, dot only (never a fill, pill, text or button) | neutral, with a check icon |

**R-004.2** "PLAYORA is working" colour?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| neutral dot | sky `#7FB8E6` | neutral grey | neutral | neutral |

**R-004.3** Pills and icons?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| pill only in the record header; icons only on amber and rose | an amber tinted pill for "your move" in lists; the record header may show a pill; icons only on amber and rose | tinted pill only in the record header; 14 px icons on amber and rose | pill only in the record header, at most one per record; icons only on amber and rose | icon + word; a check icon on done; pill only in the record header |

#### R-006 · Date and time formats · highest priority P2

Settled (not for answer): "15 Nov, 09:12" (year only outside the current year), no seconds, ranges "15–17 Nov", time zone only when it differs; weekday on session and schedule times only, "Sat 15 Nov, 19:00" (all five; impeccable and threejs conceded); relative time under 24 h with the absolute time in `title` and `aria-label`, in activity and notification feeds and the "Latest update" line; absolute in records, receipts, schedules and money.

**R-006.1** Is relative time also used for list "Updated …" meta?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| yes | no (feeds and Latest update only; never tables) | no (everywhere else absolute, including lists) | no (feeds and Latest update) | no (activity feeds and Latest update; notification feeds not named) |

#### R-013 · Manual Refresh buttons on most pages · highest priority P2

Settled (not for answer): Refresh on focus, visibility and after actions; one quiet 16 px refresh icon only on staff queues; customer pages carry no refresh control and no staleness line (all five).

**R-013.1** On staff queues, add a muted 13 px "Updated 2 min ago" beside the refresh icon?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| yes | yes | no (withdrew its own addition) | yes (`--text-3`) | no |

#### R-018 · Scene engine after the redesign, and the Animated scenes control · highest priority P1

Settled (not for answer): Remove the story, portal, item and moment scenes and all posters; three.js survives only if the optional medallions are approved and loads only where an endpoint medallion renders (home hero, configurator, package), on Full, lazily; ≤ 130 KB gz JS; `RoomEnvironment` first and the ≈ 40 KB HDR only if review finds flat rims; footer control removed; a motion setting in Preferences regardless of 3D, defaulting to the OS setting and also governing the ladder and order fills and CSS transitions (all five; labels differ: "Motion: Auto / Reduced" unslop, "Reduce motion" taste, uxpro, threejs, "Reduce motion (Auto / On)" impeccable, to settle in copy review).

**R-018.1** Medallion asset budget?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| ≤ 450 KB | ≤ 450 KB | ≤ 450 KB | ≤ 450 KB | ≤ 60 KB per medallion, ≤ 130 KB before first render (the two endpoints), ≤ 600 KB if all ten are visited |

#### R-020 · Home: remove the scroll story and define the replacement page · highest priority P1

Settled (not for answer): Natural heights, nothing pinned; after the hero: service rows, How buying works (four steps), featured offers, sell, reviews, FAQ, in some order (all five).

**R-020.1** Order of featured offers and How buying works?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| featured offers before How buying works | How buying works, then featured offers | How buying works, then featured offers | How buying works, then featured offers | How buying works, then featured offers |

**R-020.2** A closing "More games coming" line?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| yes | not listed | not listed | yes | not listed |

#### R-021 · Scroll-driven video for the story (owner question 2) · highest priority P1

Settled (not for answer): Same as Q2.

**R-021.1** Same questions as Q2 (clip Skip button and gating; override byte caps).

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| as Q2 | as Q2 | as Q2 | as Q2 | as Q2 |

#### R-032 · Home hero composition (desktop, tablet, phone) · highest priority P1

Settled (not for answer): Ladder-led hero, primary "Build this climb", "Browse packages" text link, no backdrop, no picture first; h1 visible at first paint (all five).

**R-032.1** Are the four services in the hero as a quiet text row?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| no; the service rows sit directly below the hero | yes | yes | yes | yes |

**R-032.2** Fact line "From USD {lowest active package price}"?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| no | yes, champagne tabular, from catalog data, hidden if absent | no | no | no |

**R-032.3** h1 copy to put to the owner?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| two options: "Rank boosts, diamonds and accounts for Mobile Legends" and "Climb to the rank you want." | "Rank boosts, diamonds and accounts for Mobile Legends" | keep the current copy until the owner's copy review | "Rank boosts, diamonds and accounts for Mobile Legends" (withdrew its slogan) | the owner's call, existing copy as default |

#### R-034 · Hero and hub hover-driven picture swap (portal) · highest priority P1

Settled (not for answer): Hover swap removed; no current or violet card art; whole-card links; text-led rows with a real count or "from" price are the fallback; the Boosting card can use the 2D emblem pair from the existing sprite.

**R-034.1** May the four cards use commissioned product images (uxpro A3, threejs A-05) if the owner approves them, or only real product material?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| real material only: emblem pair, a real item render, a real listing screenshot frame, a typographic News card | product-true images where approved, text rows until then | product-true images if approved, text rows otherwise; hover border jade 40%, art scale 1.03, 200 ms | real material only; text-led default; Shop render only if AS-07 exists; News none; withdrew AS-03 to AS-05 | product images by default (A-05 / AS-03…AS-05), text rows if declined |

#### R-039 · Hub hero art repeats the home knight; hub card links · highest priority P2

Settled (not for answer): No painting on the hub; whole-card service links; no "Explore" links; licensed key art only as a thumbnail, only if licensed (all five; bands withdrawn).

**R-039.1** Thumbnail size?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| ≤ 160×90 | ≤ 160×90 | ≤ 160×90 | 16:9, 64 px tall (114×64) | ≤ 160×90 |

**R-039.2** A ladder entry "Plan a climb" under the hub's one-line intro?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| not stated | not stated | yes | not stated | not restated (its round-0 proposal) |

#### R-040 · Boosting list Climb preview aside and package cards · highest priority P2

Settled (not for answer): Aside removed; 2D rank pairs on cards; a full-width "Custom boost" band at the top with "Build a custom boost" (all five); scope as three short facts; whole-card links.

**R-040.1** Does the band hold an idle, read-only 2D ladder?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| yes (static) | yes | no | yes | yes |

**R-040.2** Three-column grid from which width?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| ≥ 1280 (2 at 768–1279) | ≥ 1024 (2 at 768–1023) | ≥ 1024 | ≥ 1024 (conceded) | ≥ 1280 (AGREE to impeccable's round-1 grid) |

#### R-041 · Rank ladder: the replacement for the Climb stage · highest priority P1

Settled (not for answer): See Q3.

**R-041.1** Same questions as Q3 (stretch drawing, Continue state, 3D stations, sizes, switch label).

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| as Q3 | as Q3 | as Q3 | as Q3 | as Q3 |

#### R-042 · A target below the current rank stays selected; the stage drops it · highest priority P0

Settled (not for answer): Keep the invalid goal and mark it (all five); inline message "Your goal must be above Mythical Glory" with a one-tap "Set goal to Mythical Immortal"; invalid values excluded from the summary and estimate; no auto-advance; pressing Continue does not advance and moves focus to the message; the interim client fix (remove the `!checked` exemption) ships first.

**R-042.1** Drawing of the invalid state?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| amber ring on the goal stop; no stretch | amber segment with a 45° hatch | amber hatched stretch plus amber goal ring | amber hatched stretch plus amber goal ring | amber hatched segment |

**R-042.2** Continue's visual state?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| `aria-disabled`, focusable | enabled | `aria-disabled="true"`, focusable, reason via `aria-describedby` | enabled | enabled |

#### R-061 · Phone and tablet Climb stage; the bottom estimate bar · highest priority P1

Settled (not for answer): One 64 px bottom bar present from the start, safe-area padding, champagne estimate, `scroll-margin-bottom` on the goal card; pressing Continue before the goal is valid moves focus to the first missing group and names what is missing (all five).

**R-061.1** Continue's visual state before the goal is valid?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| explains when pressed (its R-042: `aria-disabled`, focusable) | enabled | `aria-disabled`, with the missing item named | enabled | enabled |

#### R-064 · Package form: timezone, region and server fields · highest priority P2

Settled (not for answer): Timezone as a pre-filled searchable select; one package visual at the top; stored fields unchanged.

**R-064.1** Merge region and server now in the frontend, or label them separately until staff edit the catalog?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| label "Region" and "Usual server" until the catalog edit | label until the catalog edit, then merge | merge now into one "Where you play" select grouped by region; the catalog already links servers to regions, so no catalog or API change (withdrew its interim AMEND) | label until the catalog edit | label until the catalog edit |

#### R-066 · Shop cards: placeholder art, number-only tiles, supplier quantity · highest priority P1

Settled (not for answer): Never the "P" logo; typographic tile as a designed state; no "For quantity" on cards; a "Packs" stepper on the item page when quantity is choosable; renders lead for passes and bundles.

**R-066.1** When a diamond render exists, does it replace the typographic tile on cards?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| no: cards stay typographic; on the item page a supplied render may appear beside the amount | no: typographic default even when renders exist | no | no | yes: the render replaces the tile, with the amount as a large tabular label on it |

#### R-073 · News without art prints "Artwork unavailable" · highest priority P1

Settled (not for answer): No category covers; never "Artwork unavailable"; text-led cards for articles without art (all five; taste withdrew A4).

**R-073.1** When an article is supplied with its own image, does its card show it?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| yes, the article's own image at the card aspect | text-only cards | text-led cards only | no category covers (not addressed for an article's own image) | text-only cards |

#### R-075 · Workspace content column is narrow at 1440 · highest priority P2

Settled (not for answer): Two columns at ≥ 1200, 2/3 + 1/3 (8/12 + 4/12), max width 1120 px (all five; unslop moved back from 1280); impeccable's content polish; each rail block shown only when it has content.

**R-075.1** Does the customer rail include "next session"?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| no: customer rail = wallet summary + three recent messages; booster rail = next session + earnings | yes (only if one exists) | yes; booster pages: next session and pay | yes (when any) | yes |

#### R-079 · Order moments: content and placement · highest priority P1

Settled (not for answer): No painting, no separate region; the moment sits in the top status card; payment fills the "Paid" step-track segment over 320 ms with a static amount; a completed boost fills the order's own ladder once over 600 ms, with a 360 ms medallion turn only on Full if 3D ships; played flag per R-078; instant under reduced motion (all five).

**R-079.1** Check icon motion?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| appears at the end of the fill, opacity 0 → 1 over 160 ms | scales 0.8 → 1 over 200 ms | scales 0.8 → 1 over 200 ms | no separate animation | no separate animation |

**R-079.2** Shop and account orders?

| unslop | taste | uxpro | impeccable | threejs |
|---|---|---|---|---|
| the step-track fill on payment, then a plain status change on completion | a plain status change with a static check, no fill | the check only, no fill | their step-track segment fills over 320 ms like any status change | a plain status change, no moment |

Round 3 answers were filed in each reviewer's own `round-3.md`. The tables below copy every answer cell verbatim, in round-3 point order; each reviewer's other text follows its table, verbatim, as a quotation.

### Responses: unslop

Source: `unslop/round-3.md`.

| Point | Response | Value or change | Reason |
|---|---|---|---|
| Q1.1 | AGREE | The two endpoints only, loaded after `load` plus idle and never before LCP (uxpro's wording, which includes mine). The owner side-by-side is an approval gate, not a different value. | |
| Q1.2 | AGREE | 320 ms (unslop, impeccable, threejs). | |
| Q2.1 | AMEND | No Skip button. Any click, key press, scroll or touch ends the clip at once on its final frame (the ladder layout). Full tier and fine pointer only (threejs); the Static tier shows the ladder directly (impeccable). | A 4 s clip needs no control of its own when any interaction ends it, and a Skip chip would be the only button that exists for 4 s. |
| Q2.2 | AGREE | taste's and threejs's caps: AV1 ≈ 4 Mbps ≤ 6 MB and H.264 ≈ 6 Mbps ≤ 9 MB on desktop, ≤ 3 MB for the phone cut. | My own encodes put clean 1080p H.264 at about 6 Mbps for this kind of content, so these caps match. |
| Q3.1 | AGREE | Amber hatched stretch plus an amber goal ring (uxpro, impeccable). I join; this does not truly matter to me. | The hatch and the ring together read as "not valid", which covers my worry about a stretch drawn backwards. |
| Q3.2 | AGREE | Enabled (taste, impeccable, threejs). I join; it does not truly matter, because pressing never advances and always focuses the reason. | |
| Q3.3 | AGREE | Endpoints only (unslop, uxpro, impeccable, threejs). | |
| Q3.4 | AGREE | impeccable's values: ≥ 1024 stop / current / goal 56 / 72 / 80 with an 84 px minimum stop pitch and a track ≥ 760 px; 768: 40 / 56 / 64. I join from 48/64/72. | It is the only proposal with a fit rule, and ten stops at an 84 px pitch fit the configurator's goal column at 1440. |
| Q3.5 | AGREE | "Now / Goal" as a visible two-option radiogroup above the track; it starts on Now, switches to Goal automatically after Now is set, and announces it (uxpro, matching taste). | |
| ID.1 | AGREE | ≤ 160×90 (unslop, taste, uxpro, threejs). | |
| ID.2 | AGREE | Endpoints only. | |
| R-001.1 | AGREE | ≤ 160×90. | |
| R-004.1 | AGREE | Green dot (`#4CC38A`), dot only: never a fill, pill, text or button (impeccable's wording). | |
| R-004.2 | AGREE | Neutral (unslop, uxpro, impeccable, threejs). | |
| R-004.3 | AGREE | impeccable: a pill only in the record header, at most one per record; icons only on amber and rose. | |
| R-006.1 | AGREE | No: list "Updated …" meta is absolute (taste, uxpro, impeccable, threejs). I join; it does not truly matter. | |
| R-013.1 | AGREE | Yes: a muted 13 px `--text-3` "Updated 2 min ago" beside the staff-queue refresh icon (unslop, taste, impeccable). | Staff work queues all day, and the line tells them whether the list they act on is current without them pressing refresh to find out. |
| R-018.1 | AGREE | threejs's caps: ≤ 60 KB per medallion, ≤ 130 KB before first render (the two endpoints), ≤ 600 KB in total if all ten ranks are visited. | With endpoints only, a per-medallion cap is the meaningful limit; a flat 450 KB would allow two heavy coins. |
| R-020.1 | AGREE | How buying works, then featured offers (taste, uxpro, impeccable, threejs). I join; it does not truly matter. | |
| R-020.2 | AGREE | Yes, a closing "More games coming" line (unslop, impeccable). | It is real catalog information already on the current page, and it costs one line. |
| R-021.1 | AMEND | As Q2.1 and Q2.2. | |
| R-032.1 | OBJECT | Hold "no": the four services do not appear in the hero, because the settled page puts the service rows directly below it. | With both, the same four links appear twice within one screen of scrolling. If the owner prefers them in the hero, then the rows below should go instead; only one of the two should ship. |
| R-032.2 | AGREE | No fact line (unslop, uxpro, impeccable, threejs). | |
| R-032.3 | AGREE | Put "Rank boosts, diamonds and accounts for Mobile Legends" to the owner (taste, impeccable; my first option). I drop the second option. | |
| R-034.1 | AGREE | taste: product-true images where the owner approves them (commissioned item renders included), text rows until then; never scenery. I join; my "real material" and "product-true approved renders" describe the same thing. | |
| R-039.1 | AGREE | ≤ 160×90. | |
| R-039.2 | OBJECT | No separate "Plan a climb" entry on the hub. | The whole-card Boosting link already leads to the boosting page and its custom-boost band, so a second climb entry under the intro duplicates it. |
| R-040.1 | AGREE | Yes, a static read-only 2D ladder (unslop, taste, impeccable, threejs). | |
| R-040.2 | AGREE | Three columns from ≥ 1024, 2 at 768–1023 (taste, uxpro, impeccable). I join; at 1024 each card is about 290 px, enough for the rank pair. | |
| R-041.1 | AGREE | As Q3.1–Q3.5 above. | |
| R-042.1 | AGREE | Amber hatched stretch plus an amber goal ring. | |
| R-042.2 | AGREE | Enabled. | |
| R-061.1 | AGREE | Enabled; pressing names what is missing and focuses it (taste, impeccable, threejs). | |
| R-064.1 | AGREE | uxpro: merge now into one "Where you play" select grouped by region, writing both stored fields. I move. | I verified that the MLBB catalog already holds a `server_region` rule with `link_mode: "single_parent"` (fixture `mlbb-configuration.json`), and the frontend already derives the region from a server (`linked-choices.test.tsx`). So no catalog or API change is needed. |
| R-066.1 | AGREE | No: cards stay typographic for diamond packs even when renders exist (unslop, taste, uxpro, impeccable). | |
| R-073.1 | OBJECT | Hold "yes": when an article is supplied with its own image, its card shows that image at the card aspect; text-led otherwise. | An article's own image (a patch screenshot or hero shot) is content the editor chose, and hiding it everywhere throws away real material. Category covers stay excluded, as agreed. |
| R-075.1 | AGREE | Yes: the customer rail includes "next session", only when one exists (taste, uxpro, impeccable, threejs). I join. | |
| R-079.1 | AGREE | No separate animation on the check icon (impeccable, threejs). I join; my 160 ms fade was nearly that. | |
| R-079.2 | AGREE | impeccable: shop and account orders fill their own step-track segment over 320 ms like any status change. | One rule for every order kind is simpler than a special case. |

Other text in `unslop/round-3.md`, verbatim:

> # Round 3 (final): unslop responses
>
> One row per open point. Where I held the only differing value and it does not truly matter, I join and say so. Where I hold, the reason is one sentence the owner can read side by side.
>
> ## Note for the register
>
> Under the R-062 rule ("the Goal step holds every field the estimate endpoint requires"), region and server belong on the **Goal** step. In the MLBB catalog both fields have `"stage": "estimate"`, as do role, hero, requested win rate and the delivery hours. The merged "Where you play" select (R-064) should therefore sit on Goal. Lane, hero, win-rate and timing preferences, also estimate-stage, would follow the same rule unless they are optional with a neutral default. This is an observation about the catalog, not a change to any settled point.

### Responses: design-taste-frontend

Source: `design-taste-frontend/round-3.md`.

| Point | Response | Value or change | Reason |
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

Other text in `design-taste-frontend/round-3.md`, verbatim:

> # design-taste-frontend · Round 3 (final) responses (15 November 2026)
>
> I answer each open point. Where I held the only differing value I say whether it matters. Every point where I held a lone value, I joined, except one, the hero fact line (R-032.2), where I narrowed my value. Each reason is written to stand alone for the owner.
>
> ## Note for the record (not a reopening)
>
> R-062 settled that region and server stay off the Goal step unless the estimate requires them. The catalog says they are needed:
> - both fields have `stage: "estimate"` and `required: true`;
> - the pricing rules include `location_review` (manual review for unlisted locations) and an `other_region` case.
>
> So by the settled condition, "Where you play" belongs on the Goal step, as the single merged select from R-064.1. Recorded for the implementers.
>
> ## Objections to settled points
>
> None.

### Responses: ui-ux-pro-max

Source: `ui-ux-pro-max/round-3.md`.

| Point | Response | Value or change | Reason |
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

Other text in `ui-ux-pro-max/round-3.md`, verbatim:

> # ui-ux-pro-max: round 3 responses (final round)
>
> One row per open point. Where I held the only differing value, I say whether it matters; if not, I join. Judged through ui-ux-pro-max.
>
> ## Objections to items already agreed
>
> None.

### Responses: impeccable

Source: `impeccable/round-3.md`.

| Point | Response | Value or change | Reason |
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

Other text in `impeccable/round-3.md`, verbatim:

> # Impeccable: round 3 responses (final, 15 November 2026)
>
> This round I converge wherever my value was a preference, not a principle.
>
> I hold a differing value on only two points:
> - **Q3.1 / R-042.1:** stretch plus ring.
> - **R-020.2:** the "More games coming" line.
>
> Both reasons are stated below.
>
> **Verified this round (R-064.1):** the catalog already links servers to regions. In `env/mock-api/data/mlbb-configuration.json`, `configuration.services[0].rules[2]` has `link_mode: "single_parent"`, with each region option as parent of its server options. A merged "Where you play" select grouped by region is therefore frontend-only, and I move to uxpro's value.
>
> **Counts:** 39 points answered: 37 AGREE, 1 AMEND (R-034.1), 1 OBJECT (R-039.2).

### Responses: threejs

Source: `threejs/round-3.md`.

| Point | Response | Value or change | Reason |
|---|---|---|---|
| Q1.1 | AGREE | **The two endpoints only** (unslop, uxpro, impeccable, threejs), loaded after `load` plus idle and never before LCP (uxpro's condition). | Two lit medallions carry the effect; making all ten stations 3D (taste) multiplies GPU work and asset weight for 56 px stops that read the same in 2D. |
| Q1.2 | AGREE | **320 ms** (unslop, impeccable, threejs). | One value for every ladder value change. |
| Q2.1 | AGREE | **Impeccable:** a Skip button; fine pointer and Full tier only; the live ladder alone on Light and Static. | Skip costs nothing and gives control over any motion before the page is usable; the tier and pointer gate keep the clip off phones and weak GPUs. |
| Q2.2 | AMEND | Bitrates **AV1 ≈ 4 Mbps, H.264 ≈ 6 Mbps** with caps **AV1 ≤ 6 MB and H.264 ≤ 9 MB for the 12 s desktop cut, ≤ 3 MB for the phone cut** (taste's caps and the shared bitrates together). | The caps follow from the bitrates over 12 s; stating both lets an encoder check the result. |
| Q3.1 | AGREE | **Amber hatched stretch plus an amber goal ring** (uxpro, impeccable). | The ring marks which stop is wrong; the hatch shows the stretch without relying on colour alone. |
| Q3.2 | AGREE | **Uxpro:** Continue looks disabled (`aria-disabled="true"`), stays focusable, gives the reason through `aria-describedby`, and on press does not advance and moves focus to the message. | This merges both camps: it signals "not ready" visually and still explains on tap or keypress. I join it over my "enabled". |
| Q3.3 | AGREE | **Endpoints only** (unslop, uxpro, impeccable, threejs). | See Q1.1. This one matters to me. |
| Q3.4 | AGREE | **Impeccable:** ≥ 1024 stops 56 / current 72 / goal 80, with an 84 px minimum stop pitch and a track ≥ 760 px; 768: 40 / 56 / 64. | The 84 px pitch removes the overlap I worried about with large endpoints, and bigger stops are better targets. I join it over my 48 / 64 / 72. |
| Q3.5 | AGREE | **Uxpro:** "Now / Goal" as a visible two-option radiogroup above the track; starts on Now; switches to Goal automatically after the current rank is set, with a polite announcement. | Visible mode plus an announced switch prevents the "which end am I editing" confusion. |
| ID.1 | AGREE | **≤ 160×90** (unslop, taste, uxpro, threejs). | A cap rather than a fixed size; impeccable's 114×64 fits inside it. |
| ID.2 | AGREE | **Endpoints only.** | As Q1.1. |
| R-001.1 | AGREE | **≤ 160×90.** | As ID.1. |
| R-004.1 | AGREE | **Impeccable:** green `#4CC38A`, as a dot only, never a fill, pill, text or button. | My concern was green competing with jade actions; restricting green to an 8 px dot removes it. I join. |
| R-004.2 | AGREE | **Neutral** (unslop, uxpro, impeccable, threejs). | — |
| R-004.3 | AGREE | **Impeccable:** a pill only in the record header, at most one per record; icons only on amber and rose. | I drop my check icon on "done"; the green dot already says done. |
| R-006.1 | AGREE | **No** (taste, uxpro, impeccable, threejs): relative time only in activity and notification feeds and the "Latest update" line; list meta is absolute. | Lists are compared row by row, which needs absolute times. |
| R-013.1 | AGREE | **Yes** (unslop, taste, impeccable): a muted 13 px `--text-3` "Updated 2 min ago" beside the refresh icon, on staff queues only. | Doesn't matter to me; on a staff queue that refreshes itself, the age tells staff whether to press refresh. |
| R-018.1 | AGREE | **≤ 450 KB** for the medallion set (unslop, taste, uxpro, impeccable). Non-blocking implementation note: load the two endpoints first (≤ 130 KB before first render) and the rest on demand. | My per-medallion figures were a loading plan, not a different budget; the shared cap is fine. |
| R-020.1 | AGREE | **How buying works, then featured offers** (taste, uxpro, impeccable, threejs). | — |
| R-020.2 | AMEND | **Yes, only when the catalog lists unavailable or coming games**: one closing "More games coming" line; nothing otherwise (unslop and impeccable, with the data condition). | Real data only; no placeholder promise. |
| R-021.1 | AMEND | As Q2.1 and Q2.2. | — |
| R-032.1 | AGREE | **Yes, a quiet text row in the hero** (taste, uxpro, impeccable, threejs). | — |
| R-032.2 | AGREE | **No fact line** (unslop, uxpro, impeccable, threejs). | A catalog "from" price beside the visitor's own estimate shows two prices for two different things. |
| R-032.3 | AGREE | **"Rank boosts, diamonds and accounts for Mobile Legends"** (unslop, taste, impeccable) as the proposal to the owner. | It names all three services plainly; I had no copy of my own to defend. |
| R-034.1 | AGREE | **Real product material only** (unslop, impeccable): the 2D emblem pair for Boosting, a real item render for Shop if one exists, a real listing screenshot frame for Accounts, a typographic News card; text-led rows otherwise. I withdraw my A-05 commissioned images. | Real material shows the actual product and needs no new staged imagery; A-05's staged phone photos would be a stand-in for the same thing. |
| R-039.1 | AGREE | **≤ 160×90.** | As ID.1. |
| R-039.2 | AGREE | **No separate "Plan a climb" entry** (unslop, taste, impeccable not stating one). | The Boosting card already leads to the configurator; a second entry duplicates it. |
| R-040.1 | AGREE | **Yes, an idle read-only 2D ladder in the band** (unslop, taste, impeccable, threejs). | — |
| R-040.2 | AGREE | **3 columns from ≥ 1024** (taste, uxpro, impeccable). | Doesn't matter to me; I join. |
| R-041.1 | AGREE | As Q3.1–Q3.5. | — |
| R-042.1 | AGREE | As Q3.1: **amber hatched stretch plus an amber goal ring.** | — |
| R-042.2 | AGREE | As Q3.2: **`aria-disabled="true"`, focusable, reason via `aria-describedby`.** | — |
| R-061.1 | AGREE | **Uxpro:** `aria-disabled`, focusable, the missing item named; consistent with Q3.2. | Same rule in both places. |
| R-064.1 | AGREE | **Uxpro: merge now** into one "Where you play" select grouped by region. The fixture catalog (`env/mock-api/data/mlbb-configuration.json`) has `region` and `server` as separate required selects with references `regions` and `servers`, and the region help says choosing a server "matches its region", so one choice can set both stored fields without a catalog or API change. | The data link exists; I join over my "label until the catalog edit". |
| R-066.1 | AGREE | **No:** cards stay typographic for diamond packs; a supplied render may appear on the item page beside the amount (unslop, taste, uxpro, impeccable). | Doesn't matter to me; a uniform typographic grid compares amounts faster. |
| R-073.1 | AGREE | **Unslop: yes, the article's own image at the card aspect** when the article is supplied with one; text-led otherwise. | An article's own cover is real content, not decoration; my identity section already lists news covers as product imagery. I move from "text-only". |
| R-075.1 | AGREE | **Yes, when one exists** (taste, uxpro, impeccable, threejs). | — |
| R-079.1 | AGREE | **Unslop:** the check appears at the end of the fill, opacity 0 → 1 over 160 ms, no scale. | Doesn't matter much to me; a short fade after the fill adds no second movement and closes the point. |
| R-079.2 | AGREE | **Impeccable:** shop and account orders fill their step-track segment over 320 ms like any status change; no ladder for non-boost orders. | One rule for every order kind is clearer than special cases. |

Other text in `threejs/round-3.md`, verbatim:

> # threejs: round 3 answers (final round, 15 November 2026)
>
> Each open point is answered with a value. Where I held the only differing value I say whether it matters; on everything outside 3D and motion I join the clearer position rather than keep a point open.
>
> Points that truly matter to me and that I hold: **Q1.1 / Q3.3 / ID.2 (3D on the two endpoints only)**. Everything else I either share with others or join.
>
> ## Note for the parent (not a new point)
>
> R-062 (closed) settled that region and server go to Details unless the estimate requires them. The fixture catalog marks both `region` and `server` as `"stage": "estimate"` and `"required": true`, so under that rule they stay on the **Goal** step (as the merged "Where you play" select from R-064.1). I raise it only so the implementers read the closed rule with this fact.
>
> ## Counts
>
> AGREE 36 · OBJECT 0 · AMEND 3 (39 points).

### Round 3 outcome

Same strict rule: a point closes only when all five name materially the same value; a differing size, timing, behaviour or state keeps it open. After the final round every open point goes to the owner as an owner decision (`owner-decisions.md`).

**Summary.** 39 points: **22 closed-agreed**, **17 open** (these become 13 owner decisions, D1–D13, because several points ask the same question for different items).

**Interpretation notes.**
- Several points swapped camps in this round rather than converging: Q3.2 / R-042.2 / R-061.1 (taste, impeccable and threejs moved to "looks disabled" while uxpro moved to "enabled"); Q3.4 (impeccable moved to 48 / 64 / 72 while the other four moved to its round-2 56 / 72 / 80); Q3.5 (taste moved to "Your rank" while impeccable moved to "Now"); Q2.1 (threejs moved to a Skip button while impeccable dropped it); R-018.1 (threejs moved to the 450 KB set cap while three others adopted its per-medallion figures); R-064.1 (uxpro moved back to separate labels while the other four moved to merging); R-079.1 (impeccable and threejs moved to the 160 ms fade while unslop moved to no animation). Each is recorded as its reviewer wrote it.
- R-039.2 and R-073.1: the OBJECT answers (unslop on both; impeccable on R-039.2) object to values no reviewer still holds; every reviewer's value is the same, so both points are closed.
- R-032.3 (headline copy) is an owner decision in any case; all five put the same first option forward.
- R-020.2: the data condition (only when the catalog lists coming games) is stated by taste and threejs and is consistent with the others' "from catalog data"; treated as the same value.
- R-040.1: uxpro's "no endpoints selected and no default climb" is the idle state the others named; treated as the same value.
- Taste's R-041.1 row reads "AGREE / AMEND" (a pointer to its Q3 rows); recorded as written.
- Notes outside the points (not reopenings): unslop, taste and threejs report that the fixture catalog marks region and server as estimate-stage and required, so under the closed R-062 rule they belong on the Goal step; unslop adds that lane, hero, win-rate and timing fields are estimate-stage too. Recorded on R-062 and R-064 in the register.

| Point | Responses (round 3) | Outcome | Agreed value, or value in dispute | Owner decision |
|---|---|---|---|---|
| Q1.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | 3D, if it ships, only on the two endpoint medallions (current and goal), Full tier only, loaded after `load` plus an idle callback and never before LCP, over the complete 2D ladder (all five; taste withdrew every-station 3D). Unslop, taste and impeccable add the owner's side-by-side review as the approval step before it ships. | — |
| Q1.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Value changes after the first view fill over 320 ms (all five; uxpro joined from 300 ms). | — |
| Q2.1 | unslop AMEND, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | **open → owner** | Skip button: none (unslop, taste, uxpro, impeccable) vs a Skip button (threejs). Unslop and uxpro also want any click, key press, scroll or touch to end the clip at once on its final frame; taste, impeccable and threejs do not address that. Settled: Full tier and fine pointer only; Light, Static, reduced motion and Save-Data show the ladder without the clip. | D11 |
| Q2.2 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AMEND | **open → owner** | Bitrates: AV1 ≈ 4 Mbps and H.264 ≈ 6 Mbps (unslop, taste, impeccable, threejs) vs AV1 ≈ 3.4, H.264 ≈ 5.6 and phone H.264 ≈ 1.8 Mbps (uxpro, who measured that 4 / 6 Mbps breaks the caps). Settled caps: AV1 ≤ 6 MB, H.264 ≤ 9 MB for the 12 s desktop cut, ≤ 3 MB for the phone cut. | D12 |
| Q3.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The invalid stretch is an amber 45° hatched stretch plus an amber ring on the goal stop (all five; unslop joined). | — |
| Q3.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | Continue while the goal is invalid or incomplete: enabled-looking (unslop, uxpro) vs looks disabled but stays focusable, `aria-disabled="true"` with the reason linked by `aria-describedby` (taste, impeccable, threejs). Settled in both: pressing never advances and moves focus to the message. (The two camps swapped in this round.) | D1 |
| Q3.3 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Endpoints only (all five). | — |
| Q3.4 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | **open → owner** | Sizes at ≥ 1024: stop 56 / current 72 / goal 80 px, minimum stop pitch 84 px, track ≥ 760 px; 768: 40 / 56 / 64 (unslop, taste, uxpro, threejs; uxpro adds a ≥ 44×44 px hit area on every stop) vs 48 / 64 / 72; 768: 40 / 52 / 56; pitch ≥ goal size + 8 px, ≥ 80 px (impeccable, who proposed 56 / 72 / 80 in round 2 and now calls it a preference). | D2 |
| Q3.5 | unslop AGREE, taste AMEND, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | Switch labels: "Now / Goal" (unslop, uxpro, impeccable, threejs) vs "Your rank / Goal" (taste; impeccable moved away from it this round). Settled behaviour: a visible two-option radiogroup above the track that starts on the first option, switches to Goal automatically once the current rank is set, announces the switch politely, and names the active mode on the track. | D3 |
| ID.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Licensed key art: a thumbnail of at most 160×90 (all five; impeccable joined; its 114×64 fits inside the cap). | — |
| ID.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Endpoints only (all five). | — |
| R-001.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | ≤ 160×90 (all five). | — |
| R-004.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Done = a green `#4CC38A` dot, dot only: never a fill, pill, text colour or button (all five; threejs joined). | — |
| R-004.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | PLAYORA is working = a neutral dot (all five; taste withdrew sky). | — |
| R-004.3 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | A tinted pill only in the order-record header, at most one per record; 14 px icons only on amber and rose; no amber pill in lists (all five; taste withdrew its list pill, threejs its check icon on done). | — |
| R-006.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | List "Updated …" meta is absolute (all five; unslop joined). | — |
| R-013.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Staff queues show a muted 13 px `--text-3` "Updated 2 min ago" beside the refresh icon; customer pages do not (all five; uxpro and threejs joined). | — |
| R-018.1 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | **open → owner** | Medallion asset budget: ≤ 60 KB per medallion and ≤ 600 KB if all ten are visited (unslop, taste, impeccable) vs ≤ 45 KB per medallion and ≤ 450 KB total (uxpro) vs ≤ 450 KB for the set with no per-medallion cap (threejs, who now calls its own per-medallion figures a loading plan). Settled in all three: ≤ 130 KB before first render (the two endpoints), the rest on demand. | D10 |
| R-020.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | How buying works, then featured offers (all five; unslop joined). | — |
| R-020.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AMEND | closed-agreed | One closing line "More games coming: …" from catalog data, shown only when the catalog lists coming or placeholder games (all five; taste and threejs state the data condition, impeccable calls it minor). | — |
| R-021.1 | unslop AMEND, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AMEND | **open → owner** | As Q2.1 and Q2.2. | D11, D12 |
| R-032.1 | unslop OBJECT, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | Services in the hero as a quiet text row (taste, uxpro, impeccable, threejs) vs not in the hero, because the service rows sit directly below it (unslop: "only one of the two should ship"). | D4 |
| R-032.2 | unslop AGREE, taste AMEND, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | No fact line (unslop, uxpro, impeccable, threejs) vs "From USD {lowest active package price}" only when the hero ladder cannot show a live estimate (taste, narrowed this round). | D5 |
| R-032.3 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | h1 copy is the owner's: all five put forward "Rank boosts, diamonds and accounts for Mobile Legends"; the alternatives offered are the current headline (taste as default, uxpro, impeccable) and "Climb to the rank you want." (taste). | D6 |
| R-034.1 | unslop AGREE, taste AMEND, uxpro AGREE, impeccable AMEND, threejs AGREE | **open → owner** | Card pictures: product-true renders commissioned with the owner's approval are allowed (taste, impeccable, and unslop by agreeing to taste's round-2 wording) vs only existing real material, no commissioned card imagery (uxpro, threejs; threejs withdrew A-05). Example in dispute: an Accounts card as a real listing screenshot frame (unslop, taste, uxpro, threejs) or a rendered generic profile frame (impeccable). | D7 |
| R-039.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | ≤ 160×90 (all five). | — |
| R-039.2 | unslop OBJECT, taste AGREE, uxpro AGREE, impeccable OBJECT, threejs AGREE | closed-agreed | No separate "Plan a climb" entry on the hub (all five; uxpro withdrew it; unslop and impeccable answered OBJECT to the entry, which no one now holds). | — |
| R-040.1 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | closed-agreed | Yes: a static, read-only 2D ladder of all ten ranks with no endpoints selected and no default climb (all five; uxpro's wording, which matches the idle state). | — |
| R-040.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Three columns from ≥ 1024, two at 768–1023, one below (all five; unslop and threejs joined). | — |
| R-041.1 | unslop AGREE, taste AGREE / AMEND, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | As Q3.1–Q3.5 (Q3.1 and Q3.3 closed; Q3.2, Q3.4, Q3.5 open). | D1, D2, D3 |
| R-042.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Amber hatched stretch plus an amber goal ring (all five). | — |
| R-042.2 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | As Q3.2: enabled (unslop, uxpro) vs `aria-disabled`, focusable, reason via `aria-describedby` (taste, impeccable, threejs). | D1 |
| R-061.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | As Q3.2: enabled (unslop, uxpro) vs `aria-disabled`, focusable, the missing item named (taste, impeccable, threejs). | D1 |
| R-064.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | Merge now into one "Where you play" select grouped by region, setting both stored fields (unslop, taste, impeccable, threejs; checked against the fixture catalog's `single_parent` link; taste adds an "Other / not listed" option) vs label "Region" and "Usual server" separately until staff edit the catalog (uxpro, which moved back this round and says it does not matter much to it). | D13 |
| R-066.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | Diamond-pack cards stay typographic even when renders exist; a supplied render may appear on the item page beside the amount (all five; threejs joined). | — |
| R-073.1 | unslop OBJECT, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | An article supplied with its own image shows it at the card aspect; text-led otherwise; never category covers (all five; taste, uxpro, impeccable and threejs moved; unslop answered OBJECT in support of this value). | — |
| R-075.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | closed-agreed | The customer rail includes "next session", only when one exists; booster rail = next session and pay (all five; unslop joined). | — |
| R-079.1 | unslop AGREE, taste AGREE, uxpro AGREE, impeccable AGREE, threejs AGREE | **open → owner** | Check icon: no separate animation, static when the fill ends (unslop, taste, uxpro) vs a fade-in at the end of the fill, opacity 0 → 1 over 160 ms (impeccable, threejs). (The camps swapped this round.) | D8 |
| R-079.2 | unslop AGREE, taste AGREE, uxpro AMEND, impeccable AGREE, threejs AGREE | **open → owner** | Shop and account orders on completion: a plain status change with a static check, no fill (taste, uxpro, impeccable) vs their step-track segment fills over 320 ms like any status change (unslop, threejs). Settled: payment fills the "Paid" segment for every order kind. | D9 |

## Closing summary of the rounds

| Stage | Items agreed in that stage | Notes |
|---|---|---|
| Round 0 (register) | 37 R items | R-043 and R-077 were later reopened and re-agreed in round 2 |
| Round 1 | 37 R items | All four sections narrowed |
| Round 2 | 5 R items (R-043, R-046, R-062, R-074, R-077) | |
| Round 3 (final) | 10 R items (R-001, R-004, R-006, R-013, R-020, R-039, R-040, R-066, R-073, R-075); sections Q1 and ID | 22 of 39 points closed |
| **Total** | **87 of 96 R items agreed**; Q1 and ID closed | |

**Still open after the final round, going to the owner** (13 decisions in `owner-decisions.md`):

| Decision | Question | Priority | R items | Points |
|---|---|---|---|---|
| D1 | Continue button while the climb is not valid yet | P0 | R-042, R-061, R-041 | Q3.2, R-042.2, R-061.1 |
| D2 | Rank-ladder emblem sizes | P1 | R-041 | Q3.4 |
| D3 | Label for the "which end am I setting" switch | P1 | R-041 | Q3.5 |
| D4 | The four service links in the homepage hero | P1 | R-032 | R-032.1 |
| D5 | A "From USD …" starting-price line in the hero | P1 | R-032 | R-032.2 |
| D6 | Homepage headline wording | P1 | R-032 | R-032.3 |
| D7 | Pictures on the four service cards | P1 | R-034 | R-034.1 |
| D8 | The check mark after an order step completes | P1 | R-079 | R-079.1 |
| D9 | What shop and account orders show on completion | P1 | R-079 | R-079.2 |
| D10 | Download budget for the optional 3D emblems | P1 | R-018 | R-018.1 |
| D11 | A Skip button on the optional intro clip | P1 | R-021 | Q2.1, R-021.1 |
| D12 | Video quality settings if a scroll video is ever made | P1 | R-021 | Q2.2, R-021.1 |
| D13 | Region and server: one question or two | P2 | R-064 | R-064.1 |

Open R items: R-042 (P0), R-018, R-021, R-032, R-034, R-041, R-061, R-079 (P1), R-064 (P2). Open sections: Q2 (D11, D12) and Q3 (D1, D2, D3). There is no majority vote: each decision is presented to the owner with every position side by side.
