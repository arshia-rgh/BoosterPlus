# ui-ux-pro-max: round 1 responses

Judged through the ui-ux-pro-max priority order: accessibility, interaction, performance, style, layout, type and colour, motion, forms, navigation. The other four reviewers' positions in `register.md` are in front of me. Where I change my earlier position, the reason says so.

Notes before the table:
- **Typeface, verified.** The built CSS serves `@font-face{font-family:Playora Sans;src:url(/assets/playora-sans-latin-*.woff2) … font-weight:400 600; font-stretch:100% 118%}`. `frontend/app/ui/tokens.css:7` says Playora Sans is a Latin subset of Mona Sans, renamed under the OFL Reserved Font Name rule. So "Playora Sans" (the CSS name) and "Mona Sans" (the source family) are the same face. My findings now use Playora Sans. I also corrected my display width from 125 to `font-stretch: 118%`, the subset's maximum.
- **Evidence citations fixed.**
  - The console-404 and overflow evidence is now in my folder: `ui-ux-pro-max/measurements/bulk-results/*.json`, with the script `measurements/capture.mjs`.
  - The pane screenshots cited without files in R-009 and R-011 are now saved:
    - `screenshots/booster-login-1440-empty-submit-double-error-pane.jpg` (R-011);
    - `screenshots/booster-login-1440-authenticator-step-heading-focus-pane.jpg` (R-009);
    - `screenshots/booster-today-1440-h1-focus-ring-pane.jpg` (R-009).

| Item | AGREE / OBJECT / AMEND | Position or change | Reason |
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

## Objections to items already marked agreed

None.

## Placement check of my findings

Every UXPRO finding is in an R item (§10). Three corrections:
- **R-018:** "1.86 MB home transfer" is the whole home page at 1440 DPR 2, not the diorama layers. The layers are ~0.94 MB on disk; `three.*` is ~122 KB gz of JS.
- **R-009 and R-011:** the pane screenshots now exist (paths in the notes above).
- **R-004:** my UXPRO-030 is now the merged position above. Taste's sky hue replaces my blue `#7FB8FF` for "PLAYORA's move".
