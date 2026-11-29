# Decisions for the owner

Design review of PLAYORA, 15 November 2026.

Five independent design reviewers looked at the whole site. Then they spent three rounds answering each other's proposals. They agreed on almost everything: 87 of the 96 topics are settled, including the main direction on all three questions you asked about (the homepage story, scroll video, and the Climb rank picture). A few details of the last two are among the questions below.

**13 small questions are left.** On each, the reviewers still hold different answers after the final round. This page sets them out side by side, so you can choose. Nobody voted, and nothing here is a recommendation. Where a group of reviewers shares an answer, the page says how many, but a larger group is not a sign that it is right.

The full record is in `register.md` (the merged list of every finding) and `register-rounds.md` (every reviewer's answers, word for word).

## Summary

| # | Question | Importance |
|---|---|---|
| D1 | Should the Continue button look greyed out while the chosen climb isn't valid yet? | **Highest** (it is on every custom boost purchase) |
| D2 | How big are the rank emblems on the new rank picker? | High |
| D3 | What is the label on the "which end am I setting" switch: "Now" or "Your rank"? | High |
| D4 | Do the four service links (Boosting, Shop, Accounts, News) also appear in the homepage's top section? | High |
| D5 | Should the homepage's top section show a "From USD …" starting price when no live estimate can be shown? | High |
| D6 | Which headline goes at the top of the homepage? | High |
| D7 | May new pictures be commissioned for the four service cards, or only existing material used? | High |
| D8 | Does the check mark fade in after an order step completes, or just appear? | High |
| D9 | What do shop and account orders show when they complete? | High |
| D10 | How large may the optional 3D emblem files be? | High (only matters if you approve the 3D) |
| D11 | Does the optional short intro clip have a Skip button? | High (only matters if you commission the clip) |
| D12 | Which video quality settings, if a scroll video is ever made against advice? | High (only matters if you override the advice) |
| D13 | On the custom boost form, is "where you play" one question or two? | Lower |

**The ones that matter most:**
1. **D1, the Continue button.** It decides how every custom boost buyer is told that their choice isn't valid yet. It is the only "highest importance" item.
2. **D4 and D5, the homepage's first screen.** They decide what a first-time visitor sees above the fold besides the headline and the rank picker.
3. **D7, the service-card pictures.** It decides whether any new artwork is commissioned for the homepage and game page.
4. **D2, the emblem sizes.** It sets the look of the main new component, the rank picker, everywhere it appears.

Three of the questions (D10, D11 and D12) only matter if you approve an optional extra: the 3D emblems, the intro clip, or a scroll video.

**Words used on this page:**
- **Rank picker (the "rank ladder"):** the new row of the ten rank emblems, from Warrior to Mythical Immortal. It is both the picture and the control: the visitor taps where they are now and where they want to get to. It replaces today's painted staircase picture and the two grids of rank cards.
- **Endpoints:** the two emblems the visitor chose (current rank and goal).
- **3D emblems ("medallions"):** an optional upgrade that draws the two chosen emblems as lit 3D coins. It appears only in the richest graphics mode, which the site uses only on capable desktop computers with a mouse and a wide window. Everyone else sees the same picker in flat 2D.

---

## Rank picker (custom boost configurator)

### D1 · Should Continue look greyed out while the climb isn't valid yet?

**Importance:** highest. It affects every custom boost purchase, on desktop and phone.

**Already agreed around it:**
- When a visitor picks a goal that is below or equal to their current rank, the site keeps their choice rather than silently changing it. It marks the problem with an amber hatched stretch and an amber ring around the goal emblem. It shows a short message ("Your goal must be above Mythical Glory") with a one-tap fix button ("Set goal to Mythical Immortal").
- Pressing Continue in that state never moves the visitor on. It jumps them to the message, so they know what to fix.
- The same rule applies to the bottom bar on phones before the goal is chosen.

**The question:** before the climb is valid, should the Continue button look normal or look greyed out?

**Option A: Continue looks normal (ready to press).** Held by two reviewers (unslop, ui-ux-pro-max).
- unslop: "it does not truly matter, because pressing never advances and always focuses the reason."
- ui-ux-pro-max: an enabled button that jumps to the reason gives the visitor everything they need, and it matches how Continue already behaves on the other steps.
- Both say the choice doesn't matter much to them.
- **What it means in practice:** the button always looks pressable. A visitor who presses too early is taken straight to the message that explains what to fix.

**Option B: Continue looks greyed out but still works.** Held by three reviewers (design-taste-frontend, impeccable, threejs).
- This means the button is dimmed, but it can still be pressed, or reached with a keyboard or screen reader. Pressing it jumps to the message, as in Option A. (Technically "aria-disabled": greyed out for the eye, but not switched off.)
- design-taste-frontend: "A button that looks ready but doesn't advance surprises people."
- impeccable: "It looks unavailable, so the visitor isn't invited to press a step that can't succeed."
- threejs: "it signals 'not ready' visually and still explains on tap or keypress."
- **What it means in practice:** visitors can see at a glance that something is missing before they press. The dimmed label must still stay readable (design-taste-frontend notes it needs enough contrast).

Note: the two groups swapped sides during the last round, so neither position is a long-standing majority.

### D2 · How big are the rank emblems on the picker?

**Importance:** high. It sets the size of the main new component on the configurator, homepage, package pages and boosting list.

**Already agreed around it:**
- Ten emblems sit in one horizontal row, with the two chosen ones drawn larger.
- On phones the picker becomes two rows ("From" and "To") that open a sheet of emblems, so these sizes apply to desktop and tablet.

**The question:** what sizes, in pixels on screen, for the ordinary emblems, the current rank and the goal?

**Option A: 56 / 72 / 80 on desktop, 40 / 56 / 64 on tablet.** Held by four reviewers (unslop, design-taste-frontend, ui-ux-pro-max, threejs).
- This option comes with spacing rules: emblems at least 84 px apart, and the row at least 760 px wide.
- unslop: "It is the only proposal with a fit rule, and ten stops at an 84 px pitch fit the configurator's goal column at 1440."
- threejs: the wider spacing "removes the overlap I worried about with large endpoints, and bigger stops are better targets."
- ui-ux-pro-max adds that every emblem keeps a tap area of at least 44 × 44 px.
- **What it means in practice:** larger, easier-to-tap emblems, but the row needs a wide panel (at least 760 px). It fits the desktop layout.

**Option B: 48 / 64 / 72 on desktop, 40 / 52 / 56 on tablet.** Held by one reviewer (impeccable).
- This option also has a spacing rule: emblems spaced at least the goal size plus 8 px apart (80 px or more).
- impeccable first proposed Option A. In the last round it said: "My 56/72/80 was a preference. The no-overlap pitch rule is the part that matters, and it fits these sizes."
- **What it means in practice:** slightly smaller emblems that need less room, with the same guarantee that they never overlap.

### D3 · Label on the "which end am I setting" switch

**Importance:** high, but it is a wording choice. It could also be settled in your copy review.

**Already agreed around it:**
- Above the rank picker is a small two-option switch that says which end the next tap sets.
- It starts on the visitor's current rank, then moves to "Goal" by itself once the current rank is chosen, and announces the change.

**The question:** is the first option labelled "Now" or "Your rank"?

**Option A: "Now / Goal".** Held by four reviewers (unslop, ui-ux-pro-max, impeccable, threejs).
- ui-ux-pro-max: "Short labels fit above the track."
- impeccable, which earlier suggested "Your rank", now calls that "wording only".
- **What it means in practice:** a shorter label.

**Option B: "Your rank / Goal".** Held by one reviewer (design-taste-frontend).
- design-taste-frontend: "'Now' is ambiguous, especially for players reading English as a second language. 'Your rank' says exactly what to pick."
- **What it means in practice:** a slightly longer label that names what to choose.

---

## Homepage

**Already agreed for the homepage as a whole:**
- The long scroll "story" and its fantasy paintings are removed.
- The top section shows a headline, the interactive rank picker with a real price estimate (only if the site can calculate one, never a made-up number), a "Build this climb" button and a "Browse packages" link, on a plain background with no picture.
- Below it come the service rows, "How buying works" in four steps, featured offers, "Sell your account", reviews, FAQ, and a closing "More games coming" line when other games are listed.

### D4 · Do the four service links also appear in the top section?

**Importance:** high. It is on the first screen of the site.

**The question:** should the top section include a quiet row of the four service links (Boosting, Shop, Accounts, News), given that the service rows come directly below it?

**Option A: yes, a quiet text row in the top section.** Held by four reviewers (design-taste-frontend, ui-ux-pro-max, impeccable, threejs).
- "It keeps every service one click from the first screen without competing with the ladder" (design-taste-frontend and impeccable).
- ui-ux-pro-max: "Every service is one tap from the first screen."
- **What it means in practice:** visitors who came for diamonds or an account see their link immediately. The same four services appear again as rows just below.

**Option B: no, the service rows below are enough.** Held by one reviewer (unslop).
- unslop: "With both, the same four links appear twice within one screen of scrolling. If the owner prefers them in the hero, then the rows below should go instead; only one of the two should ship."
- **What it means in practice:** the top section holds only the headline, the rank picker and its two actions. The services start one scroll down.

### D5 · Show a "From USD …" starting price when no live estimate can be shown?

**Importance:** high. It is on the first screen.

**The question:** the rank picker on the homepage shows a real estimate when the site can calculate one. When it can't (for example, if the price service refuses visitors who aren't signed in), should the top section show the lowest real package price instead, such as "From USD 18.00"?

**Option A: no starting-price line.** Held by four reviewers (unslop, ui-ux-pro-max, impeccable, threejs).
- threejs: "A catalog 'from' price beside the visitor's own estimate shows two prices for two different things."
- impeccable: "a second price in the hero would confuse."
- **What it means in practice:** the only price on the first screen is the visitor's own estimate. When no estimate can be shown, there is no price there at all.

**Option B: show it, but only when the live estimate can't be shown.** Held by one reviewer (design-taste-frontend), who narrowed its proposal to this case in the last round.
- design-taste-frontend: "A marketplace's first screen should state one concrete fact, and a real starting price is the most useful one. With the narrowing, it never duplicates the live estimate."
- **What it means in practice:** signed-out visitors still see one real price on the first screen. The price always comes from real catalog data and is hidden if none is available.
- Note: one reviewer believes the price service already works for signed-out visitors. If so, this line would rarely appear. This hasn't been checked.

### D6 · Which headline goes at the top of the homepage?

**Importance:** high. This is your copy decision.

**Already agreed around it:** all five reviewers put forward the same first option.

**Options:**
- **"Rank boosts, diamonds and accounts for Mobile Legends."** Proposed by all five.
  - impeccable: "It names exactly what is sold and to whom, which serves visitors and search better than a slogan."
- **Keep the current headline**: "Boosting, accounts and top-ups for Mobile Legends" (checked in `frontend/app/home/page.tsx`; the game name comes from the catalog, with " and more" added when there are other games). Offered as the alternative by three (design-taste-frontend, as the default until your copy review; ui-ux-pro-max; impeccable).
- **"Climb to the rank you want."** Offered as a second option by one (design-taste-frontend). impeccable first proposed this line and then withdrew it as "a slogan"; unslop dropped it too.

**What it means in practice:** the headline is the largest text on the site and the main line search engines read.

---

## Pictures (art)

**Already agreed:**
- All the generated fantasy paintings are removed, and no scenery, characters or backdrops are used anywhere.
- Pictures show the product itself.
- The game's own key art may appear only as a small thumbnail (at most 160 × 90 px), and only if you hold the rights.
- Every card works without a picture, using a short text line with a real figure (for example "8 items" or "from USD 18.00").

### D7 · May new pictures be commissioned for the four service cards?

**Importance:** high. It decides whether any new artwork is ordered for the homepage and game page cards.

**Already agreed around it:**
- The Boosting card shows the pair of rank emblems (existing artwork).
- The Shop card shows an item picture where one exists.
- The News card is a text card.
- No scenes or characters.

**The question:** may new pictures of the product be commissioned for these cards (for example a rendered diamond pile, a pass card, or a generic account profile frame), if you approve them? Or should the cards use only material that already exists?

**Option A: commissioned product pictures are allowed, if you approve them.** Held by three reviewers (design-taste-frontend, impeccable, unslop).
- design-taste-frontend: "The common rule is that the picture shows the thing being sold."
- impeccable: "A commissioned render of a real product is honest; commissioned door art is decoration."
- unslop joined this position, saying its "real material" and "approved product renders" describe the same thing.
- For the Accounts card, impeccable gives a rendered generic profile frame as an example. The others name a real listing's screenshot.
- **What it means in practice:** you may order a small set of product pictures, which you approve one by one. Until then, the cards use text.

**Option B: only existing material, nothing new commissioned for the cards.** Held by two reviewers (ui-ux-pro-max, threejs).
- ui-ux-pro-max: "Real material is product-true and needs no commissioned asset pipeline, which fits 'no scenery' better."
- threejs: "Real material shows the actual product and needs no new staged imagery." It withdrew its own request for such pictures.
- **What it means in practice:** no new artwork order for the cards. The Accounts card shows a real listing's screenshot.

---

## Orders

**Already agreed:**
- When a customer pays, the "Paid" step on the order's progress track fills in (about a third of a second). This applies to every kind of order.
- When a boost completes, the order's own rank picker fills up to the goal once.
- Money amounts never move or animate.
- There are no paintings on order pages.

### D8 · Does the check mark fade in, or just appear?

**Importance:** high, but small in effect. Both sides say it hardly matters.

**The question:** when the step fill finishes, does the check mark appear instantly, or fade in over a sixth of a second?

**Option A: it just appears, with no animation of its own.** Held by three reviewers (unslop, design-taste-frontend, ui-ux-pro-max).
- ui-ux-pro-max: "the fill already shows the cause and effect, so one motion is enough."
- design-taste-frontend: "a second motion on the same card adds nothing."

**Option B: it fades in over 160 milliseconds at the end of the fill.** Held by two reviewers (impeccable, threejs).
- impeccable: "It marks completion without adding a second movement on top of the fill."
- threejs: "a short fade after the fill adds no second movement and closes the point."

**What it means in practice:** almost invisible either way. Option A has one fewer moving thing on the page.

Note: these two groups also swapped sides during the last round.

### D9 · What do shop and account orders show when they complete?

**Importance:** high.

**The question:** a diamond or account order has no rank climb to fill. When it completes, should its progress track animate the last step, or should the status just change?

**Option A: a plain status change with a still check mark, no fill.** Held by three reviewers (design-taste-frontend, ui-ux-pro-max, impeccable).
- design-taste-frontend: it "keeps the fill moment for boosts, where the ladder gives it meaning."
- impeccable: "there is no ladder to fill for an item or account."
- **What it means in practice:** completion of a shop or account order is quiet. Only boosts get a completion animation.

**Option B: the last step fills over a third of a second, like any status change.** Held by two reviewers (unslop, threejs).
- unslop: "One rule for every order kind is simpler than a special case."
- threejs: "One rule for every order kind is clearer than special cases."
- **What it means in practice:** every order kind behaves the same way on every step.

---

## Optional extras (these only matter if you approve them)

### D10 · How large may the optional 3D emblem files be?

**Importance:** high, but only if you approve the 3D emblems after seeing them side by side with the flat version.

**Already agreed around it:**
- Only the two chosen emblems become 3D.
- The 3D code loads after the page is already readable.
- The two emblems shown first may total at most 130 KB. The others load only when a visitor picks them.

**The question:** what are the limits per emblem, and in total if a visitor tries all ten ranks?

**Option A: up to 60 KB per emblem, up to 600 KB in total.** Held by three reviewers (unslop, design-taste-frontend, impeccable).
- unslop: "With endpoints only, a per-medallion cap is the meaningful limit; a flat 450 KB would allow two heavy coins."
- impeccable: "It is stricter where it matters (first render) and testable per asset."

**Option B: up to 45 KB per emblem, up to 450 KB in total.** Held by one reviewer (ui-ux-pro-max).
- ui-ux-pro-max: it merges the per-emblem limit with "the 450 KB total the other four set. 10 × 45 KB fits it."

**Option C: up to 450 KB for the whole set, with no per-emblem limit.** Held by one reviewer (threejs, the 3D specialist, which first proposed the per-emblem figures in Option A).
- threejs: "My per-medallion figures were a loading plan, not a different budget; the shared cap is fine."

**What it means in practice:** these are download limits for the people making the 3D files. A lower limit means lighter, slightly simpler coins. All three options keep the first view light.

### D11 · Does the optional intro clip have a Skip button?

**Importance:** high, but only if you commission the optional short intro clip. All five reviewers say the homepage works without it.

**Already agreed around it:**
- The clip is at most 4 seconds and plays once per visit.
- It plays only on capable desktop computers with a mouse, and never for people who have asked their device to reduce motion or save data.
- It ends exactly on the live rank picker.

**The question:** does it show a Skip button?

**Option A: no Skip button.** Held by four reviewers (unslop, design-taste-frontend, ui-ux-pro-max, impeccable).
- impeccable: "A ≤ 4 s one-shot doesn't need Skip under WCAG 2.2.2." (WCAG is the set of web accessibility guidelines; this rule asks for a pause control only on motion longer than 5 seconds.)
- unslop and ui-ux-pro-max add that any click, key press, scroll or touch should end the clip at once. unslop: "A 4 s clip needs no control of its own when any interaction ends it, and a Skip chip would be the only button that exists for 4 s."

**Option B: a Skip button.** Held by one reviewer (threejs).
- threejs: "Skip costs nothing and gives control over any motion before the page is usable."

**What it means in practice:** a visible Skip control, or a clip that simply stops when the visitor does anything.

### D12 · Video quality settings, if a scroll video is ever made

**Importance:** high, but only if you decide to go against all five reviewers' advice and commission a scroll-controlled story video. All five recommend not making one.

**Already agreed around it:** if it is ever made, the video is 12 seconds, with a separate phone version. The files must stay under 6 MB and 9 MB for the two desktop formats, and 3 MB for phones.

**The question:** which quality setting (how much data per second) do the encoders aim for?

**Option A: about 4 and 6 megabits per second.** Held by four reviewers (unslop, design-taste-frontend, impeccable, threejs).
- threejs: "The caps follow from the bitrates over 12 s; stating both lets an encoder check the result."

**Option B: about 3.4 and 5.6 megabits per second (1.8 for phones).** Held by one reviewer (ui-ux-pro-max).
- ui-ux-pro-max: "My measurements put 4 / 6 Mbps at ≈ 7.0 MB AV1 and ≈ 9.6 MB H.264 for 12 s … which breaks the agreed caps. The caps must win, so the bitrates must drop."

**What it means in practice:** a technical setting for whoever encodes the video. Option B is slightly lower quality but guarantees the size limits.

---

## Lower priority

### D13 · Is "where you play" one question or two?

**Importance:** lower.

**Already agreed around it:**
- The custom boost form asks for the region and the server the player uses.
- The data the site stores stays the same either way.
- The form's other location question, the time zone, becomes a pre-filled searchable list.
- Three reviewers noted that these fields are needed for the price, so they belong on the first step of the form.

**The question:** ask once, with a single "Where you play" list of servers grouped by region (choosing a server also sets its region)? Or keep two separate questions, "Region" and "Usual server"?

**Option A: one combined question, now.** Held by four reviewers (unslop, design-taste-frontend, impeccable, threejs).
- They checked the test copy of the game catalog and found that every server is already linked to its region, so this needs no change behind the scenes.
- impeccable: "The interim labels are unnecessary."
- design-taste-frontend adds an "Other / not listed" choice, because unlisted locations are already sent for manual review.

**Option B: two separate questions until staff edit the catalog.** Held by one reviewer (ui-ux-pro-max).
- ui-ux-pro-max: "labelling is the safe default whether or not the real catalog links every server to a region." It says the choice doesn't matter much to it.

**What it means in practice:** Option A saves the customer one question. It relies on the live catalog linking servers to regions the way the test copy does, which hasn't been checked against the live catalog. Option B asks twice but works whatever the live catalog contains.

---

## Added after the plan reconciliation (15 November 2026)

Three new small questions came out of the reviewers' last pass over the implementation plan (`implementation-plan.md` §9.2, answers in each reviewer's `plan-reconcile.md`). They are all about one rare case on the rank picker and one phone detail. On each, the reviewers still hold different answers. Most of them say their own choice doesn't matter much, and each entry says so where it applies. Until you answer, the implementers build each option as a switch, so either can be shown on screen.

| # | Question | Importance |
|---|---|---|
| D14 | When a climb stays within one rank (for example Epic V → Epic I), how are the start and the goal told apart on the single emblem? | Lower |
| D15 | For Mythic climbs that only add stars, is the climb shown as a small filled bar, or only as text? | Lower |
| D16 | On phones, how is the sheet of ten ranks laid out? | Lower |

**Already agreed around all three:**
- When the start and the goal are in the same rank family, the picker shows **one** emblem at the goal's size, on that rank's place in the row. Nothing is shifted along the row, so it never overlaps the next rank.
- For ranks with divisions (V to I), a short row of small ticks under the emblem shows the divisions. The ticks from the start to the goal are filled green. The ticks are only a picture; the buyer sets divisions and stars with the normal controls.
- Screen readers hear both ends separately ("Current: Epic V, 0 stars", "Goal: Epic I, 3 stars").
- Nothing overlaps anything else, at any screen size.

### D14 · Same-rank climbs: how are the two ends told apart?

**Importance:** lower. It only shows when the start and the goal are in the same rank family.

**The question:** with only one emblem, how does the picker show which end is "now" and which is "goal"?

**Option A: two rings and one line of text.** Held by three reviewers (unslop, ui-ux-pro-max, threejs).
- A thin neutral ring for where you are now, and a green ring outside it for the goal.
- One line under it: "Epic V ★0 → Epic I ★3".
- threejs: "The second ring is fine with me: it shows which end is which without a second emblem."
- All three say the choice doesn't matter much to them.

**Option B: one green goal ring and one line of text.** Held by one reviewer (impeccable).
- A single green ring, and the same one line "Epic V ★0 → Epic I ★3".
- impeccable proposed Option A's two rings in the earlier round, then moved here to join what it read as the majority. It says only "no overlap and readable text" matter to it.

**Option C: two rings and two labels.** Held by one reviewer (design-taste-frontend).
- The same two rings as Option A, but two separate labels, left and right: "Now: Epic V ★0" and "Goal: Epic I ★3". These match the "Now / Goal" switch words above the picker.
- design-taste-frontend says the choice doesn't matter to it, and that it accepts the other forms.

**What it means in practice:** Option A and B are more compact. Option C repeats the switch words, but needs a little more space under the emblem.

### D15 · Mythic climbs that only add stars

**Importance:** lower. It only shows on Mythic-tier climbs that stay in the same tier and only add stars (for example Mythic ★10 → Mythic ★25).

**The question:** is the star climb shown as a small filled bar under the emblem, or only in the text?

**Option A: a small bar, filled in proportion to the stars climbed.** Held by three reviewers (unslop, ui-ux-pro-max, design-taste-frontend).
- unslop and ui-ux-pro-max took this from impeccable's earlier wording (a 4 px bar). design-taste-frontend gives it as 60 × 4 px.
- All three say the choice doesn't matter much to them.

**Option B: no bar; the difference is written in the label.** Held by two reviewers (impeccable, threejs).
- The label reads "Mythic ★10 → Mythic ★25 · +15★".
- threejs, the only one who says this matters to it (mildly): "A proportional bar … cannot be read when a tier's range is wide: the fixture catalog gives Mythical Immortal 100–10,000 stars, so a 50-star climb would be an invisible sliver; the '+N★' text says it exactly."
- impeccable moved here from Option A in the last round.

**What it means in practice:** Option A adds a small picture of the climb. Option B relies on the text, which is always exact; a bar can be too thin to see on the highest tiers.

### D16 · The phone sheet of ten ranks

**Importance:** lower. It is the sheet that opens on phones when the buyer taps "From" or "To".

**Already agreed around it:** the From and To rows are 56 px tall; the sheet shows all ten ranks with 48 px emblems; every rank is easy to tap (at least 44 × 44 px); the chosen one has a green ring; the small climb track stays under the rows.

**The question:** how are the ten ranks laid out, and where do their names go?

**Option A: five across, two rows, with the name under each emblem.** Held by two reviewers who ask for names (ui-ux-pro-max, impeccable). Two others (unslop, threejs) also specify five across and two rows but do not mention names.
- The name sits under each emblem in small text (12–13 px), on up to two lines.
- ui-ux-pro-max: "Emblems alone are not reliably distinguishable (several Mythic tiers look alike), so the visible name is required." That is the only part that matters to it.
- unslop, impeccable and threejs say the choice doesn't matter to them.

**Option B: two across, five rows, with the full name beside each emblem.** Held by one reviewer (design-taste-frontend).
- Each rank is a full-width button 64 px tall, with the emblem and its full name on one line (for example "Mythical Immortal").
- design-taste-frontend: "Five columns at 390 px leave about 64 px per cell, too narrow for names like 'Mythical Glory' without truncation or a second line." It accepts any grid that fits the full names.

**What it means in practice:** Option A shows all ten ranks at a glance in a compact sheet, with names that may wrap onto two lines. Option B is taller and needs a little scrolling on small phones, but every name fits on one line.

## Owner decisions on the art director's proposals (26 November 2026)

After the art director's first review (`art-director/review-round-22.md` §4), the owner answered all six proposals:
- **P-3 · Rank-up moment:** "Yes, build it". On the first view of a completed boost, the goal coin turns once into place at 160 px and the rank name sets in display type. It settles in under 600 ms, with no confetti and nothing near money, and reduced motion shows the final still. This extends D9/D17. The existing eligibility and refund gates for the completion moment still apply.
- **P-4 · One portal on the homepage:** "Yes, add it". One static aperture shaped like the PLAYORA O (about 480 px, 28 px radius) holds the owner-approved battleground art (asset 3) at full quality, with the ladder passing in front. No scroll story and no WebGL. This releases R-001/R-039 for this one image only; the retired story stays retired.
- **P-5 · Hub identity:** "Large art banner". The MLBB hub becomes the one place the game's art appears large: a 21:9 aperture under the game bar. Asset 3 is approved for this use as well as the thumbnail.
- **P-1 (ladder hero), P-2 (one typographic tile language) and P-6 (section rhythm):** adopted.

None of this authorizes commits, pushes, deployment or a backend, schema or API change. The money, jade and motion rules (champagne only for money, nothing moving near money, no ambient loops, visible Pause for anything over 5 seconds) are unchanged.
- **design-pro P-1 · Rewrite DESIGN.md:** "Yes, rewrite it". Once build 27 is agreed, rewrite DESIGN.md to match the shipped site plus the six adopted proposals. The retired text stays in the review records.
- **design-pro P-2 · Hero service links at ≥ 1024:** "Keep the links". The art director's P-1 spec sets the hero layout.
- **Asset 3b (emblem-free plate for P-4):** "Yes can use it". Asset 3's approval covers the emblem-free version (Krea job 4a4b3695). If the art director wants a different picture, the coordinator may start a session that uses Krea and its skills to generate it.
- **Asset 2 narrowed by P-2:** "Yes, text plates". Shop cards use typographic plates; the asset-2 files stay on disk.
- **F-12 · "Grand-master":** "No split". Rank names never break with a soft hyphen. "Grandmaster" shows whole on one line, slightly smaller where needed. This amends R-049/D16.
- **D16 amended (27 November 2026) · phone rank sheet:** "3 across on phones". Below a sheet width of about 490 px, the sheet shows 3 columns of at least 92 px (4 rows), so every rank name, including "Grandmaster", shows whole and readable (F-12). The 5 × 2 grid stays wherever it fits.
- **D16 clarified (27 November 2026):** "4 across is fine there". The phone rank sheet fills as many columns of at least 92 px as fit below the 5 × 2 breakpoint: 3 across on phones up to about 390 px, 4 across on larger phones (414–430 px). Every name stays whole at full size.
- **Pictures back on account and shop cards (29 November 2026):** after the redesign shipped, the owner asked whether the shop, account and package list pictures should return. The coordinator recommended account thumbnails, the emblem pair for packages, and a middle option for the shop. The owner replied "ok bring back accounts and for shops do the middle option then deploy". Account cards show the listing's own thumbnail (emblem plate as fallback); shop cards show the asset-2 item picture behind the amount, which stays the largest text on the card. Packages, news and featured accounts keep their type plates. This narrows P-2 and "Yes, text plates" for those two kinds (DESIGN.md §5.5, §6.7, §13.1).
