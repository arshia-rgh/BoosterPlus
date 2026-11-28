# ui-ux-pro-max review: summary

Full detail is in `findings.md`. Asset requests are in `assets.md`. Evidence is in `screenshots/` (58 files) and `measurements/` (scroll-video scripts and raw results).

**Evidence caveat.** The built-in browser pane stayed hidden for the whole session, so it painted only on screenshots. All live 3D, motion and frame evidence therefore comes from a **headed Playwright Chromium on the real Metal GPU** (Full tier at 1440 and 1024, Light at 390), labelled "headed", and was re-run as **headless GPU (checks passed)** with all four §6 checks recorded (environment §10). My pane turn also failed all four checks ("uxpro pane invalid"), so a synthetic momentum-wheel pass was run in headless GPU instead. **Natural trackpad scrolling by a person is still unverified.** Bulk captures are headless (Static tier) and are used only for layout and for the Static-poster state.

## Counts

51 findings: **P0: 1 · P1: 21 · P2: 28**, plus 1 that UXPRO-002 removes (UXPRO-038).

No horizontal overflow on any route at any of the four viewports (632 automated visits). The 3D story and the Climb account for most of the P1s.

## Visual identity: **Evolve**

**Keep:**
- the green-black ground (text contrast 8.2–14.4:1);
- Playora Sans (the self-hosted Mona Sans subset) / Geist Mono;
- jade for actions and champagne for money.

**Replace:**
- the generic AI fantasy imagery (angel knight, castles, chest, island) and the 2.5D diorama 3D;
- with a "Clear climb" direction: rank emblems and real product UI as the imagery, motion only as cause → effect, and 3D reduced to an optional small emblem token at the moment of choice.

**Add:** four status colour families with icons. I rejected the skill's generic neon-purple esports palette.

## Top ten decisions

1. **UXPRO-002: replace the scroll story with four plain sections.**
   - Why: the story has no narrative and leaves about 55% of the screen empty; the text and picture fall out of sync (the "News" heading shows next to the "Accounts" picture); and the art is off-product. Performance is a minor factor: a warm start scrolls smoothly, and the 158–491 ms stalls appeared only on a cold first run.
   - The four sections: a hero with the rank ladder and a live estimate, how it works, proof, and payment safety.
2. **UXPRO-020: redesign the configurator around one "rank ladder" control.**
   - The ladder replaces the stairway stage *and* the two 10-card grids.
   - Labelled From/To, division and stars shown, a live estimate line, and no scenery.
3. **UXPRO-010 (P0): fix the downward-climb bug now.** Changing the current rank above the target leaves the target selected, and the summary reads "From Mythical Glory to Mythic".
4. **UXPRO-011, 012, 014: fix the Climb's framing, scale and placement.**
   - Long climbs crop the current emblem out of frame.
   - Emblem size swings by 4×.
   - The stage sits a full screen away from the target picker.
5. **UXPRO-003: one art language on the home and hub pages.** Remove the hover-swapped portal dioramas; use the static hero (A2) and consistent service art (A3).
6. **UXPRO-030: colour status by urgency, across all three apps.** Use four families (waiting on you, in progress, blocked, done), each with colour, icon and word. Today almost every pill is the same blue-grey.
7. **UXPRO-060, 061, 062: make admin navigation and identity usable.**
   - Over half the sidebar modules are hidden at 900 px tall; group and collapse them.
   - Rebuild the overview KPI tiles.
   - Show customer and booster names instead of UUID prefixes (may need backend fields).
8. **UXPRO-050: booster cards show the rank route.** Lead with "Legend II ★3 → Mythic" instead of "Mobile Legends · rank_boost", with one whole-card link.
9. **UXPRO-001, 042, 037: fix sign-in and focus basics.**
   - The hero H1 fades in after a delay (half opacity at first paint), downgraded to P2.
   - Programmatic focus rings on headings look like inputs.
   - The consent checkbox sits below the submit button.
10. **UXPRO-031, 032: customer orders lead with what was bought.** Today every card's title is "Mobile Legends" and the order page title is a hex ID.

## Storyline recommendation (owner item 1)

Remove the scroll story. It's a menu disguised as a story, built from unrelated wallpapers.

Replace it with "From rank A to rank B, safely":
1. A hero where the visitor picks From/To on the rank ladder and sees a real estimate.
2. A four-step "how it works" track.
3. Real reviews, figures and featured offers.
4. Payment and account-safety cards.

No sticky stage, no scroll-scrubbing, no text motion.

## Scroll-video verdict (owner item 2)

**Don't build it**, and don't build an image sequence or video-with-overlays either.

Fresh WebCodecs measurements of a 14 s story built from the shipped layers:

| Option | Size | Quality (PSNR) |
|---|---|---|
| Scrubbable 1080p, keyframe every 0.2 s, H.264 | 11.2 MB | about 34 dB |
| Same, AV1 | 8.2 MB | about 34 dB |
| Phone 720×1280 | 2.3–4.6 MB | 32–34 dB |
| All-intra 1080p (perfect seeking) | 74.8 MB | 38.4 dB |
| 1080p image sequence | 19–21 MB | n/a |
| Today's diorama layers, for comparison | about 0.94 MB | n/a |

Real rendered footage needs roughly 30–60% more bytes for the same quality. Beyond bytes:
- iOS seeking stutters;
- a video can't show the visitor's ranks or real prices;
- every beat still needs DOM text for accessibility.

If the owner wants cinema, use **one 6 s hero loop** (A2): about 1.2 MB desktop and 0.6 MB phone, poster first, with a pause control.

## Configurator recommendation (owner item 3)

Bugs reproduced with exact steps in `findings.md` §4 (headed Chromium, 1440 Full and 390 Light):

| Bug | Priority | Problem |
|---|---|---|
| CLIMB-1 | P0 | A downward climb is accepted silently |
| CLIMB-2 | P1 | The current rank is cropped off-frame on long climbs |
| CLIMB-3 | P1 | Emblem size swings 4×; one-step close-ups look soft |
| CLIMB-4 | P1 | No labels, divisions or stars on the stage; tick dots read as debris |
| CLIMB-5 | P1 | The stage is a screen away from the target cards |
| CLIMB-6 | P1 | 440 px of empty scenery before any choice |
| CLIMB-7 | P2 | Stage pointer interaction is undiscoverable |
| CLIMB-8 | P2 | Stars are a blank required field with no visible range |
| CLIMB-9 | P2 | The Details step repeats the full 440 px stage, with an orphaned notice |
| CLIMB-10 | P2 | 20 duplicated rank cards |

Specification: a single rank-ladder control.
- Desktop: a 168 px horizontal track with 56 px emblems, jade fill between From and To, and a summary line with the champagne estimate.
- Phone: two From/To rows that open bottom sheets, plus a mini track.
- Motion: 300 ms fill and a 200 ms emblem pulse; instant under reduced motion.
- Optional Full-tier 96 px WebGL emblem tokens.
- The same component, read-only, on package pages; the Details step gets a one-line recap.
- No backend change needed.

## Asset requests (`assets.md`)

- **A1** Rank emblem set at 64/128/256 px (owner rights confirmation for the MLBB emblems required), with **A1-alt** original tier badges if rights aren't confirmed.
- **A2** Hero key visual: 16:10 still plus an optional 6 s seamless loop, an original abstract arena with no characters.
- **A3** Four service card illustrations in one consistent product-render style.
- **A6** Four diamond-pack product images with alpha.
- **A8** Scroll story video: not recommended; fully specified with shot list and scroll beats only in case the owner overrides.

## Not covered

- Motion in the built-in pane (it stayed hidden).
- Most routes at 768 and 1024: captured and auto-checked; six key pages at each width inspected (UXPRO-075 to 077).
- Most dialogs: only the package review dialog and authenticator setup dialog were opened (UXPRO-078, 079).
- The slow scenario.
- The request moment, and the order moments below 1440 (the payment and completed moments were seen at 1440 on 5304: UXPRO-080, remove and fold into the status card).
- Admin real-UI sign-in.
- Real devices and screen readers.

The full coverage table is in `findings.md` §6.
