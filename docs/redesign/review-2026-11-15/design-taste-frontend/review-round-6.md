# design-taste-frontend · Review round 6, build 8.1 (20 November 2026)

**What I checked:** build 8.1 on `taste.localhost` 5301, against `implementation/round-brief-6.md`, the register's final specs (R-032, R-035, R-037 to R-040, R-044, R-045) and B's reports (`BT-03-B.md` §10, `BT-04-B.md` §8, `BT-05-B.md` §1 and §7, `BT-06-B.md`).

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2, plus 1280×800 for the hero. Keyboard was checked on every changed item. Reduced motion was checked at 390, both through the device setting and through `data-motion="reduce"`.

**How:** headless Chromium (Playwright). I took computed styles and DOM measurements, used PerformanceObserver for layout shift (CLS) and LCP, and logged network requests and WebGL contexts.

**Evidence:**
- scripts in `measurements/r6-*.mjs`;
- raw output in `r6/step.json`, `updating.json`, `home.json`, `bt06.json`, `bt06b.json`, `bt06c.json` and `assets.json`;
- screenshots in `r6/`.

**Owner decisions applied, not failed:**
- the header Games menu keeps its 64×64 game art;
- `/catalog-assets/` package art is ignored;
- retired pictures stay in the public folders.

## Verdict per item

| Item | Verdict | Summary |
|---|---|---|
| BT-03 R-044 `?step=` | **PASS** | Every Back, Forward, reload and old-link path around the review dialog behaves correctly at 1440 and 390. This closes the item, so nothing goes to the owner. |
| BT-04 R-045 Details bar | **PASS** | Below 1440 the bar goes "USD 16.30" → "Updating…" → "USD 16.30" and never shows "No estimate yet". |
| BT-05 R-032 hero C | **PASS** | "Build this climb" is in the first screen at all five sizes. No steppers, no price, no money hooks and no estimate request. |
| BT-05 R-035 font subset | **PASS** | Home loads only `playora-sans-latin` and `geist-mono-subset`. The mono spans wrap only the figures. |
| BT-05 R-035 hub featured offers | **FAIL** | On the hub there is still a "Featured" chip on each card, the disclaimer is repeated three times, the 1440 grid leaves its fourth column empty, and "7 remaining" is set in Sans. |
| Asset 1 (home) | **PASS** | A `<picture>` with the AVIF 128 sheet at 1× and the 256 sheet at 2×, `fetchpriority="low"`. |
| Asset 8 (share) | **PASS** (source) | The tags can't render on the review servers because `PUBLIC_SITE_ORIGIN` is unset (env §5). The source is right, and the jpg serves 200 at 111,690 bytes. |
| Asset 9 (icons) | **PASS** | The 180 px apple-touch-icon and the manifest are correct. |
| R-037 games directory | **FAIL** (narrow) | The row is 132 px tall, not 120. The game name is 32/40 at 1440, 30.2 px at 1024 and 27.7 px at 768. It is 24/30 only at 390. |
| R-038 one navigation bar | **PASS** | On game pages the header holds the logo, Games, Help and the account link. The game bar holds the sections, with one underline. |
| R-039 hub | **PASS** (note) | No painting, whole-card links, no "Explore" link and a 160×90 thumbnail. The thumbnail sits above the name rather than beside it; see the note. |
| R-040 boosting list | **PASS** | Static band ladder; no aside; 3 / 3 / 2 / 1 columns; three facts per card; champagne prices from data; whole-card links. |
| Asset 3 (game thumbnail) | **PASS** | 160×90 on `/games` and the hub, 112×63 on phones, served from the 320×180 file. |
| Asset 2 (shop items) | **PASS** | Square, `object-fit: cover`, on the shop list (310 px at 1440, 173 px at 390). The note below covers the Shop service row. |
| Asset 7 (Accounts card) | **PASS** (note) | 96×72 in the Accounts row on home. It is missing from the hub's Accounts card. |
| Asset 1 (boosting band) | **PASS** | The 256 sheet at 2×, the 128 sheet at 1×. It is the same file the package cards use, so the band adds no bytes. The band's ladder is hidden below 768. |

On every BT-06 page there are 0 WebGL contexts, no canvas, CLS ≤ 0.0002 and no sideways scroll at any width.

## FAIL details

### F-1 · R-035 on the hub: featured offers still carry the old pattern

- **Repro:** open `http://taste.localhost:5301/games/mobile-legends` and scroll to "Featured offers".
- **Viewports:** all four. Captures: `r6/hub-1440.png`, `r6/hub-390.png`.
- **Measured** (`r6/bt06b.json`, `hubFeatured@*`):
  - 3 "Featured" chips and 3 copies of "Not reserved. Price and availability are confirmed when you continue.", in all four viewports;
  - `grid-template-columns` is `316px ×4` at 1440, with three cards, so the right quarter is empty;
  - "7 remaining" and "Ends in 2 days" are set in Playora Sans.
- **Why it fails:** R-035's "Where" names "`/` featured offers (and the hub)". The spec asks for:
  - no badge (the section heading already says "Featured");
  - the disclaimer once;
  - an auto-fill grid;
  - "N remaining" and "Ends in" in mono.

  Home meets this. The hub renders a different component.
- **Fix:**
  - Render the hub's offers with the same component and CSS as home's featured row.
  - Drop the chip.
  - Show the disclaimer once, under the grid.
  - Use `repeat(auto-fill, minmax(280px, 1fr))` so three cards fill the row.
  - Put the counts in the Geist Mono subset, on the figures only, as home does.
- **Acceptance:**
  - 0 "Featured" chips and 1 disclaimer in the section at all four widths;
  - no empty column at 1440 with three offers;
  - the figures in "7 remaining" and "Ends in 2 days" computed in Geist Mono.

  This item belongs to BT-05's R-035. Put it in whichever build touches the hub next; it does not block the other BT-06 items.

### F-2 · R-037: the game row is taller and louder than agreed

- **Repro:** open `http://taste.localhost:5301/games`.
- **Viewports:** 1440, 1024 and 768. At 390 it is correct. Capture: `r6/games-1440.png`.
- **Measured** (`r6/bt06.json`): row height 132 px. Name sizes:
  - 32px/40px at 1440;
  - 30.24 px at 1024;
  - 27.68 px at 768;
  - 24/30 at 390.
- **Spec:** full-width 120 px rows, name 24/30.
- **Why it matters:**
  - The name is a list-row label under the page's h1 "Games". At 32 px it competes with the h1 above it.
  - With the second game, that will be two headline-weight rows stacked under a headline.
  - The extra 12 px of height comes from the larger line box.
- **Fix:**
  - Set a fixed size scoped to the row name, not the `--fs-h2` token: `font-size: 1.5rem; line-height: 1.875rem`. This is the same kind of scoped override R-014 used for the workspace h1.
  - Keep the `<h2>` element for the outline.
  - Set the row's block padding so the row measures 120 px around the 90 px thumbnail (15 px top and bottom with the current 1 px border, or `min-block-size: 120px` with centred content).
- **Acceptance:** the name computes 24px/30px and the row 120 px (±1 px) at 1440, 1024 and 768. The phone row is unchanged.

The coming-games list passes. It is a plain text list, and the app has no alerts, so there is no "Get notified".

## Notes (not failures)

1. **R-039, thumbnail placement.** The agreed spec says "beside the game name"; build 8.1 stacks it above. With a 96 px display h1, a 90 px thumbnail beside it would sit awkwardly, so above reads better here. I accept it as built. If the parent wants the letter of the spec, it should go beside only from 1024 up.
2. **Service rows, home vs hub.**
   - Home's Accounts row has asset 7 and its Boosting row has the emblem pair.
   - The hub's Boosting card has the pair, but its Accounts card has no picture.
   - Neither Shop row uses asset 2, although R-034 says "Shop an item render where one exists", and one now exists (`shop-items/pass-weekly`).
   - Fix: make the hub's service cards the same component as home's rows, and give Shop the weekly-pass render at 96×72. That way all four rows lead with something real except News, which R-034 keeps typographic.
3. **Asset 7 weight.** The 800 px file fills a 96×72 slot (192 px wide at DPR 2). A 192 or 240 px variant would be enough. This is a byte saving, not a visual problem.
4. **The hub has no game bar.** It is the game's index, and its service cards act as the sections, so that is fine. Coming back from Boosting works through the bar's first link, "Mobile Legends".
5. **Out of scope (shop list):**
   - Fixture cards read "USD 1.50 For quantity 0.5".
   - A fractional quantity on a pass looks like a fixture or rounding problem, not wording.
   - This is for whoever takes the shop list (BT-07). Check whether the API ever returns a non-integer `quantity`.

## What passed, with evidence

**BT-03 R-044** (`r6/step.json`), at 1440 and 390:
- Goal → Details → review.
- Back closes the dialog and goes to `?step=details`.
- Forward reopens the dialog, with focus on its title.
- Escape returns to `?step=details`.
- Back twice goes to Goal.
- Reload on any step lands on Goal with no param.
- Cold `?step=review` and `?step=details` links go to Goal.
- In the stale-answer case (Mythic with 25 stars), Forward stays on Goal with "Mythic has 0 to 24 stars." and no dialog.

**BT-04 R-045** (`r6/updating.json`): at 1024 and 390, changing a Details answer gives "USD 16.30" → "Updating…" with `data-updating` → "USD 16.30". "No estimate yet" never appears.

**BT-05 hero C** (`r6/home.json`, `r6/home-top-*.png`): "Build this climb" ends at:

| Viewport | End / screen height |
|---|---|
| 1440×900 | 837/900 |
| 1280×800 | 794/800 |
| 1024×768 | 758/768 |
| 768×1024 | 623/1024 |
| 390×844 | 610/844 |

There are no steppers, no `[data-money-slot]` and no USD text in the hero. No estimate POSTs are sent on load, and there is no canvas.

**BT-06 keyboard:**
- On the hub, Tab reaches each service card once, and each featured offer once, through its "Review …" link. There are no nested links.
- On the boosting list:
  - the band has one tab stop, "Build a custom boost";
  - its ladder is decorative and `aria-hidden`;
  - each package card is one stop with a 2 px ring, and Enter opens `/games/mobile-legends/packages/epic_to_legend`.
- Under reduced motion, the card's border transition computes to 0.00001 s.

**BT-06 R-040** (`r6/bt06b.json`, `bt06c.json`, `r6/boost-pk-*.png`, `boost-top-*.png`):
- The band spans the full content width (1312 / 960 / 720 / 358) and shows ten stops with nothing selected. Below 768 it shows text plus the CTA.
- The grid has 3 / 3 / 2 / 1 columns.
- Each card shows the emblem pair, the title, three facts (climb, play mode, win rate), a champagne price `rgb(232,201,138)` from the fixture and the time estimate.

## B's three open points: my positions

1. **A compact rank strip on phones in the boosting band: no.**
   - Ten emblems in 358 px come out at about 28 px each, too small to read as ranks. The strip would push the first package card further down for a picture that says nothing a phone user can act on.
   - The phone band should stay text plus "Build a custom boost". The configurator's From/To rows are where a phone user meets the ranks.
2. **A fixed 24 px game name: yes, 24/30 at every width** (the R-037 fix above).
   - It is a row label in a list under the page h1, so it should not scale like a section heading.
   - A scoped override settles it without changing the `--fs-h2` token for other pages.
   - This needs no DESIGN.md decision; R-037's agreed spec already says 24/30.
3. **Signed-in header chips on public pages: yes, the same slots as the workspace header.**
   - A signed-in visitor on `/`, `/games` or a hub should see the same wallet and account chips as on `/account`. Otherwise the header changes shape between pages.
   - Reserve the slot width from a server-side session hint so hydration doesn't shift the header (BT-02 R-007 did the same for the workspace).
   - This belongs in the next header pass. It does not block BT-06.

## One line per item

- BT-03 R-044 `?step=`: PASS (all Back, Forward, reload, Escape and cold-link paths at 1440 and 390; closed, nothing to the owner)
- BT-04 R-045 Details bar: PASS ("Updating…" between prices, never "No estimate yet")
- BT-05 R-032 hero C: PASS (CTA in the first screen at all five sizes; no price, no money hooks, no estimate POST)
- BT-05 R-035 font subset: PASS
- BT-05 R-035 hub featured: FAIL (3 chips, 3 disclaimers, an empty 4th column at 1440, counts in Sans; reuse home's featured component)
- Asset 1 (home): PASS
- Asset 8: PASS on source (tags not rendered without `PUBLIC_SITE_ORIGIN`; environment)
- Asset 9: PASS
- R-037: FAIL, narrow (row 132 px, name 32/30.2/27.7 px above 390; fix 24/30 scoped, row 120 px)
- R-038: PASS
- R-039: PASS (thumbnail above, not beside, the name; accepted)
- R-040: PASS
- Asset 3: PASS
- Asset 2: PASS (shop list); note: also use it on the home and hub Shop rows
- Asset 7: PASS (home); note: missing from the hub's Accounts card
- Asset 1 (boosting band): PASS
- Open points: phone strip no; game name a fixed 24/30; signed-in chips yes, with server-reserved slots, in the next header pass

## Addendum: hub thumbnail placement (20 November 2026)

**AGREE beside, from 768.** The agreed spec says "beside the game name". A 160×90 thumbnail, top-aligned with the display h1, sits well at that height. It also lifts the intro and service cards by about 100 px, so it is the better layout as well as the letter of the spec. Keep it above the name below 768. I withdraw note 1.
