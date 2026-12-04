# Unslop: implementation review, round 6 (build 8.1)

Scope, from `implementation/round-brief-6.md`:

- BT-03, the last `?step=` item;
- BT-04 round 3;
- BT-05 round 2: hero C, the font and the new assets;
- BT-06 round 1: games directory, hub and boosting list.

## How it was checked

- **Browser:** Playwright Chromium on the unslop review servers (storefront 5301), labelled **headless GPU (checks passed)**.
- **Viewports:**
  - d: 1440×900, at DPR 2 and DPR 1;
  - l: 1024×768;
  - t: 768×1024, mobile UA;
  - m: 390×844, DPR 3;
  - plus 1280×800, 360×740 and 320×640 for the hero.
- **Fixtures:** configurator cases signed in as maya. Home and BT-06 cases are signed out.
- **Keyboard:** checked on the step address, the hub rows and the package cards.
- **Reduced motion:** checked on home.
- **Screenshots:** in `screenshots/r6/`.

## Results

| Item | Verdict |
|---|---|
| BT-03 R-044 `?step=`: Forward into the review, and every Back / Forward / reload / old-link path | **PASS** (one dead-Back case noted; not a mismatch) |
| BT-04 R-045, the bottom bar on Details below 1440 | PASS |
| BT-05 hero C, "Build this climb" in the first screen | PASS |
| BT-05 R-035, no Geist Mono ASCII on home | PASS |
| BT-05 asset 1, rank emblems at 1× and from 1.5× | PASS |
| BT-05 asset 8, share image and `twitter:card` | PASS (in source and served; not rendered on the http review host, by design) |
| BT-05 asset 9, app icons | PASS |
| BT-05 asset 7, the Accounts card on home | PASS (one alignment note) |
| BT-05 A's money check on 8.1 | PASS (A's report) |
| **R-035 on the hub, boosting list and shop: featured cards** | **FAIL 1** |
| BT-06 R-037, `/games` | PASS on layout, with one note |
| **BT-06: `/games` loads the Geist Mono ASCII file** | **FAIL 2** |
| **BT-06 R-038: the hub has no game bar** | **FAIL 3** |
| BT-06 R-039, hub | PASS (one placement note) |
| BT-06 R-040, boosting list | PASS (one copy note) |
| BT-06 asset 3, game thumbnail | PASS |
| BT-06 asset 2, shop items | PASS for the mapped items; note for BT-07 |
| BT-06 A's lifecycle check, "no 3D anywhere" | PASS |
| BT-06 measured first load and CLS | PASS (`/games` residue from FAIL 2) |

The BT-03 item passes, so nothing goes to the owner from it. All three FAILs are BT-06 round 1 work, or, for FAIL 1, the hub half of R-035.

## BT-03: `?step=` (third round): PASS

Each path below was run at 1440 and 390, signed in, with a full valid climb. The address and the visible step agreed at every step.

| Path | Result |
|---|---|
| Review order → Back → **Forward** (threejs's case) | `?step=review` with the dialog **open** and focus on "Review your boost request". A second Back / Forward round does the same. |
| Review → × → Back | Goal, no parameter. Forward → `?step=details`, no dialog. |
| Review → Escape → Back | Goal. Forward → `details`. |
| Review → Back → Forward → Escape → Back | Goal. |
| Review → Back, change the time zone to "Mars/Olympus" → Forward | `?step=details`, no dialog, "Choose a time zone from the list." on the field. Forward again stays on `details`. |
| Reload on `?step=review` | Goal, no parameter, "Check your restored choices…". |
| Old `?step=review` link | Goal, no parameter, the same note. |

### Note (not a FAIL): two dead Back presses

In two paths a Back press changes nothing on screen, because the history now holds two identical `?step=details` entries. The address still matches the visible step, which is the R-044 requirement, so this is not a FAIL.

1. **Review → × → Forward → Escape → Back.**
   - The first Back stays on `?step=details`.
   - A second Back reaches Goal.
   - Escape replaces the review entry here instead of going back, unlike the plain Escape path in the table.
   - This was seen at both widths, and the history length stays at 4.
2. **Review → Back → make an answer invalid → Forward.**
   - Forward replaces the entry with `details`, as B designed.
   - The next Back lands on the other `details` entry, with no visible change.

**Fix:**
- When a Forward re-check fails, go back one entry (`navigate(-1)`) instead of replacing it. The visitor stays on the original Details entry, and the review entry ahead is checked again on the next Forward.
- Make Escape always close the dialog the same way × does.

These belong in B's next build. They do not go to the owner.

## BT-04 round 3: PASS

### R-045, the bottom bar on Details below 1440

- **Setup:** every estimate request was delayed by 2.5 s, then "Exactly 100%" was chosen on Details.
- **What the bar shows:**
  1. the old figure, "USD 16.00", during the 400 ms rest;
  2. "Updating…" with `data-updating`;
  3. the returned figure about 3.0 s in, also USD 16.00, because the fixture doesn't price win-rate.
- "No estimate yet" never appears.
- The bar holds 64 px throughout, at 1024, 768 and 390.

## BT-05 round 2

### Hero C: PASS

| Viewport | "Build this climb" ends at | Viewport height | Steppers | Money hooks |
|---|---|---|---|---|
| 1440×900 | 837 | 900 | 0 | 0 |
| 1280×800 | 794 | 800 | 0 | 0 |
| 1024×768 | 758 | 768 | 0 | 0 |
| 768×1024 | 623 | 1024 | 0 | 0 |
| 390×844 | 610 | 844 | 0 | 0 |
| 360×740 | 610 | 740 | 0 | 0 |
| 320×640 | 610 | 640 | 0 | 0 |

- **First screen:** "Build this climb" ends inside the first screen at every size.
- **Requests and stability:** the hero sends zero POSTs, and CLS is 0 at all sizes, including with reduced motion.
- **Phones:** the hero reads h1, links, "Example climb", From / To rows, then the actions. The repeated "Add your current stars" from round 5 is gone.
- **Composition:** it is now a hero, not a form (`r6/home-top-1440x900.png`, `home-top-390x844.png`).

### R-035, fonts on `/`: PASS

At every size `/` loads only `playora-sans-latin` and `geist-mono-subset`.

### Asset 1, rank emblems: PASS

- At DPR 1 the hero, hub and boosting list fetch `ranks-128-v2.avif`.
- At DPR 2 and 3 they fetch `ranks-256-v2.avif`.
- Each page fetches one file; there is no double download.

### Asset 8, share image: PASS

`brand/share.ts` emits:
- `og:image` → `/brand/playora-share-v2.jpg`, 1200 × 630, with alt text;
- `twitter:card` set to `summary_large_image`;
- no `twitter:image`, which is correct because X falls back to `og:image`.

The tags render only when the public origin is https (`shareMetadata(origin)` returns nothing otherwise), so they are absent on `http://unslop.localhost`. That is correct behaviour. The file is served (200, 111,690 bytes).

### Asset 9, app icons: PASS

- **Head:** `<link rel="apple-touch-icon" href="/brand/apple-touch-icon-180.png">` and `<link rel="manifest">`.
- **Manifest:** `icon-192` with purpose `any`, the two maskable icons with purpose `maskable`, `display: browser`, and theme and background colours `#06110D`.
- **Files:** all served with 200.

### Asset 7, the Accounts card on home: PASS, with one note

- The picture is a fixed 96 × 72 slot, decorative (`alt=""`), on the home Accounts row.

**Note: the titles don't share a left edge.** Within the left column, "Boosting" starts at x = 209 and "Accounts" at x = 201. The emblem pair and the picture slots differ in width, so the two titles sit 8 px apart (`r6/home-services-d.png`). Give both visuals the same slot width, 96 px, so the titles line up.

## FAIL 1: R-035 is not done on the hub, boosting list or shop

`register.md` R-035, "Where": "`/` featured offers (and the hub)". Build 8.1 fixes only home. The hub, boosting list and shop still use the old featured card.

| Page | "Featured" badges | "Not reserved…" lines | Action |
|---|---|---|---|
| Hub, "Featured offers" | 3 | 3, one per card | separate small "Review package / account / shop item" links |
| Boosting list, "Boosting highlights" | 1 | 1 | "Review package" link |
| Shop, "Shop highlights" | 1 | 1 | "Review shop item" link |

- **Repro:** open `/games/mobile-legends` at any viewport and scroll to "Featured offers".
- **Phone:** at 390 the meta line also reads "Ends in 2 days , until 22 Nov, 04:13 UTC", with a space before the comma.
- **Screenshots:** `r6/hub-d.png`, `hub-m.png`, `boost-d.png`, `shop-d.png`.
- **Fix:**
  - Use the home featured component on all three pages: no badge, the disclaimer once under the row, whole-card links, and the figures in the mono subset.
  - The money-check hooks (`data-money-slot`, `data-money-card`) come with it.
  - The R-040 problem statement also named "Boosting highlights repeats a package". If the band and the package grid already cover boosting, consider dropping that section from the boosting list altogether.

## FAIL 2: `/games` loads the full Geist Mono ASCII file

- **Repro:** open `/games` at any viewport and watch the network panel. It requests `geist-mono-ascii-*.woff2` as well as the subset.
- **Cause:** the Shop count "10+ items" is set entirely in Geist Mono, so the letters need the ASCII file. This is the same pattern fixed on home for R-035, and it breaks DESIGN §15.1 item 4: the ASCII file loads only on pages that reveal protected values.
- **Side effect:**
  - When the ASCII file swaps in, the service line grows by 1 px (22 → 23).
  - "Accounts" and "News" move, giving CLS 0.0002 at 1440 and 0.0004 at 1024 on every cold load.
  - B's "CLS 0 everywhere" is therefore not exact on `/games`.
- **Fix:**
  - Set only the figure in mono: `<span class="mono">10+</span> items`.
  - The same `ServiceRows` count will need the same rule once the hub shows counts.

## FAIL 3: the hub has no game bar (R-038)

- **Repro:** open `/games/mobile-legends` at 1440 or 1024.
- **What shows:**
  - the header has the logo, "Games ▾" (underlined), Help and Sign in;
  - there is no game bar.
- **Compare:** on `/games/mobile-legends/boosting`, `/shop` and the other game routes the bar is there ("Mobile Legends · Boosting · Shop · Accounts · News · Reviews"), with one underline.
- **Why it matters:**
  - The plan's acceptance is "On every `/games/:slug/*` route at ≥ 1024 there is one header plus one game bar". The hub is a game page.
  - Today, going from the hub to any section adds a 44 px bar, so the page chrome jumps under the visitor.
  - The hub also offers no route to Reviews.
- **Screenshots:** `r6/hub-d.png` against `r6/boost-d.png`.
- **Fix:**
  - Render the game bar on the hub, with "Mobile Legends" as the current item (`aria-current="page"`) and its underline.
  - The header's "Games ▾" then loses its underline on game pages, as on the other sections, so there is one underline.

## BT-06 round 1

### R-037, `/games`: PASS on layout, with one note

- **Row:**
  - one full-width link per live game (1312 px wide at 1440, 960 at 1024, 720 at 768);
  - the 160 × 90 thumbnail (112 × 63 on phones);
  - the name, the services with "10+ items" on Shop, and "Open →".
- **Coming games:** "Coming later" lists World of Warcraft, League of Legends, VALORANT, Dota 2 and Wild Rift as plain text. There is no "Get notified" because no alerts exist.

**Note.** The name is 32 / 40 at 1440 (30 at 1024), so the row is 132 px tall instead of the agreed 120. See open point 2.

### R-039, hub: PASS, with one note

- **No painting:** there is no painting or canvas.
- **Service rows:** four whole-card `service-row` links. Tab lands once on each, then moves on to the featured section.
- **No extra entries:** there is no "Explore" and no "Plan a climb".
- **Boosting row:** it carries the emblem pair.
- **CLS:** 0 at all four viewports.

**Note: thumbnail placement.** The agreed spec says "a thumbnail … beside the game name". On the hub the 160 × 90 thumbnail sits *above* an 88 px h1, so it reads like a stray image. Put it beside the h1, top-aligned, from 768 up; above the name on phones is fine. The hub's service rows also show no counts while `/games` shows "10+ items" for Shop. Use one source for both.

### R-040, boosting list: PASS, with one copy note

- **No aside.**
- **Band:** a full-width "Custom boost" band holds the static ten-rank ladder with no endpoint selected. Its only focusable element is "Build a custom boost".
- **Package cards:**
  - whole-card links, so Tab lands once per card and Enter opens `/packages/package_1`;
  - 2D rank pairs, a climb line, two scope facts, the price and the estimate time.
- **Grid:** 3 columns at 1440 and 1024, 2 at 768, 1 at 390.

**Copy note.** The band says "Pick your current and target rank. See an estimate as you choose." above a ladder that cannot be picked. Say what the button does instead, for example "Choose your own ranks and see an estimate.".

### Asset 3, the game thumbnail: PASS

- **`/games` and the hub:** 160 × 90 (112 × 63 on phones), `object-fit: cover`. It loads the 320 × 180 file at DPR 2 and the 160 × 90 file at DPR 1.
- **Header Games menu:** 64 × 64, as the owner decided.
- **Phone menu sheet:** 40 × 40.

### Asset 2, shop items: PASS for this batch, with a note for BT-07

- The weekly pass and the two bundles use the new pictures.
- Diamond packs keep their typed amount (R-066).
- Staff art still wins.

**Note for BT-07.** "Twilight Pass · Global" and "Starlight Member · Malaysia" fall back to the "P" logo tile. The plan's placeholder rule for asset 2 is "the typographic tile … never the 'P' logo". Map passes without their own picture to the typographic tile, or to the pass picture (`r6/shop-d.png`).

### A's lifecycle check and the measurements: PASS

- **No 3D:** at all four viewports, `/games`, the hub and the boosting list request no scene, story or three.js code and have 0 canvases. This is consistent with A's "no 3D anywhere" PASS.
- **CLS:** 0 on the hub and the boosting list. `/games` has the 0.0002–0.0004 residue from FAIL 2.

## Open points from B: my positions

1. **A compact rank strip in the phone boosting band: no.**
   - Ten stops in 358 px give about 36 px each, with labels too small to read.
   - A read-only strip on a phone looks tappable and isn't.
   - The package cards right below already carry real rank pairs.
   - Keep the band as text plus "Build a custom boost" below 768.
2. **A fixed 24 px game name on `/games`: yes, 24 / 30 at every width.**
   - Within the row the name is a list label, not a page heading.
   - The page h1 "Games" is 48 px, and a 32 px name competes with it.
   - 24 / 30 also brings the row back to the agreed 120 px.
3. **Signed-in header chips on public pages: fix it in the next header pass, before release.**
   - The server already sees whether a session cookie arrived. Render the signed-in action group at its final width from the first HTML, with a fixed-width chip placeholder, and fill in the figures on load.
   - Today the chip widens the group from about 194 to 297 px (round 5), on every public page a signed-in customer opens.
   - It is not a blocker for this batch.
