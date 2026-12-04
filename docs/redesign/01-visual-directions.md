# PLAYORA redesign — 01. Visual directions

12 November 2026 · Proposal for owner review. No application code is changed by this document.

Reads with: [00-audit.md](00-audit.md) · [02-design-system.md](02-design-system.md) · [03-ux-architecture.md](03-ux-architecture.md) · [04-page-specifications.md](04-page-specifications.md)

**Status: Direction C approved by the owner on 12 November 2026** ("Approve Direction C"). Documents 02–04 are written against it. The owner accepted all ten recommended answers to D1–D10 in §6.1 the same day ("Accept all ten"). Implementation is not authorized by these approvals.

---

## 1. What the design has to serve

### 1.1 The product in one sentence

PLAYORA sells four things for competitive games: rank **boosting** (fixed packages and custom climbs), ready **accounts**, in-game **shop** top-ups, and staff-written **news**. Customers pay from a USD wallet funded with crypto. Today only Mobile Legends: Bang Bang (MLBB) is live.

### 1.2 Who it is for

| Person | Context of use | What the design must give them |
|---|---|---|
| **Competitive mobile player** (main buyer) | On a phone, often at night, between matches. Knows the game's ranks, heroes and currencies better than we do. | Get to the right product in two taps. See the exact price. Trust that money and the account are safe. |
| **Account seller** (same customer identity) | Phone, uploading screenshots and a skins video. | A clear step-by-step submission, and always knowing who acts next. |
| **Booster** (invited contractor) | Phone and desktop, works across days. | The next session, the access they need and the proof to submit. Nothing else. |
| **Staff and owner** | Desktop, long sessions, money and moderation. | Density, exactness, deep links, no decoration. |

### 1.3 What the visual language has to carry

1. **The game, at its true weight.** The buyer is a fan of the game. Key art, rank emblems and item art are the real material of the site. They are the "product photographs" of this trade.
2. **Money, at its true weight.** Wallet balances, struck prices, fees, consent and payment must read as exact and calm.
3. **The difference between the two.** The audit (§7.1, item 7) shows that today both registers are mixed on the same screen: painted heroes, dark glass, mint type, champagne accents and uppercase tracked kickers. A direction has to separate them on purpose.
4. **Honesty.** Only one game is live. Many counts may not be shown (counts start at 10 and appear only where allowed). Unavailable and empty states must look deliberately quiet, not like full sections.

### 1.4 Hard limits every direction respects

These come from the audit's §5 invariants and the stack review. They are not style choices.

- **CSP.** `script-src 'self' 'nonce-…'` and `style-src 'self'`. No inline styles in SSR output. No font, script or style CDNs. Fonts are self-hosted.
- **SSR.** Product content must render without JavaScript.
- **Budgets.** Home JS 12 KiB gz, home CSS 8 KiB, root CSS 6 KiB. Changing these needs an owner decision. The homepage is already over its 1 MiB lab transfer budget, so image modernisation must pay for any richer visuals.
- **Rendering rules.** No "From" before price ranges. Struck old price, percentage badge and new price for discounts. Counts appear only at 10 or more, as "N+". Base + 5% buyer fee, −10% seller fee. Region flags on shop items.
- **WCAG 2.2 AA**, including focus not obscured (2.4.11), target size (2.5.8), dragging alternatives (2.5.7), consistent help (3.2.6), redundant entry (3.3.7) and accessible authentication (3.3.8).

### 1.5 How the two skills were used, and what was rejected

**UI UX Pro Max** was used for product analysis, the UX rule set (accessibility, touch, forms, navigation, motion) and the WCAG 2.2 checks. Its automatic design-system result for "gaming services marketplace crypto wallet" was reviewed and **rejected** for these reasons:

- It proposed a violet accent (`#8B5CF6`) with gold, and its gaming palette is "neon purple + rose". Purple neon is the most common gaming-site template look. It would also make PLAYORA look like every other boosting site.
- It proposed Orbitron with JetBrains Mono ("cyberpunk, HUD"). The owner rejected HUD and terminal vocabulary in September (`DESIGN_DIRECTION.md`). A monospace body font also hurts long reading.
- Its "Trust & Authority" pattern ("Contact Sales / Get Quote") fits B2B, not a consumer storefront.

Its correct points were kept: trust signals near payment, transparent fees, no AI-style purple gradients, visible focus, reduced-motion support.

**Taste Skill** (design-taste-frontend) was used for the creative direction. Its own palette and type dealer was run for "a game" trade. Its first palette was green-black with bone text. Its second was graphite with safety orange. Both are used below: the first independently confirms the recommended direction, and the second is the basis of Direction A. Its type dealer offered Mona Sans + Geist Mono, Sora + Figtree, and Anybody + Onest. These rules from Taste Skill are adopted in all three directions:

- No violet or lavender anywhere in PLAYORA's own design.
- Headlines in sentence case at weight 400–600. **No uppercase tracked kickers** ("YOUR GAME. YOUR NEXT CHAPTER." goes).
- The homepage hero holds the main action inside the first screen.
- Words on art sit in a solid box or on a calm, dark part of the picture. **No scrims, veils or blurred glass panels** behind hero text.
- No captions under pictures. No carousels. No tilt effects. No cards that fade in on scroll. No parallax on text.
- Every button, link and linked card answers the pointer. Hover lifts are 2 px; pictures zoom 1.02–1.03 inside their frame.
- The hero enters once on load. A page gets one or two meaningful "moments", not motion everywhere.
- Shader effects and 3D are allowed for a gaming subject, but only one effect per page.

Taste Skill's page rules are written for marketing pages. They are applied fully to the **homepage and the top of each game hub**. They are **not** applied to product grids, purchase flows, workspaces or admin. There, UI UX Pro Max's density, forms and navigation rules lead. For example, "one section per screen" would be wrong for a 200-item shop grid.

### 1.6 Owner decisions that the directions touch

The brief grants complete creative freedom. `AGENTS.md` and the audit's §10 list earlier owner decisions that a redesign would override. Each direction below states which ones it needs released. The full list is repeated in §6 so they can be answered together.

---

## 2. Direction A — "Ranked"

*The broadcast graphics of competitive play, applied to a store.*

### 2.1 Concept

PLAYORA looks like the overlay of a tournament stream: a graphite field, one hot signal colour, wide condensed headlines, and rank progress shown like a scoreboard. Climbing is the story. The rank ladder becomes the main visual device across the site.

### 2.2 Palette

| Role | Value | Contrast |
|---|---|---|
| Ground | `#0A0A0B` graphite black | — |
| Surface 1 / 2 | `#141416` / `#1C1C1F` | — |
| Text | `#F5F5F2` | 18.1:1 on ground |
| Muted text | `#A6A6AC` | 7.0:1 on surface 2 |
| Signal (action, live state) | `#FF5B1F` safety orange | 6.4:1 on ground. White text on it is only 3.1:1, so buttons use black text (6.4:1). |
| Data highlight | `#CFE6FF` ice | 13.3:1 on surface 2 |
| Danger | `#FF7A70` | 6.7:1 on surface 2 |
| Control border | `#6E6E75` | 3.4:1 on surface 2 |

The game's art supplies all the other colour. The UI itself stays almost monochrome.

### 2.3 Typography

- **Display:** Anybody (variable, width axis), at 120–150% width, weight 600, sentence case, tight tracking (−3%).
- **Text and UI:** Onest, 400/500.
- **Numbers:** tabular figures for prices, stars and timers.

### 2.4 Composition and surfaces

- Hard edges. Radius 2 px. Corners on featured panels are cut at 45° (a CSS `clip-path` on decorative frames only, never on focusable controls, so focus rings are not clipped).
- A horizontal "ladder" rule runs under section headings and shows rank steps.
- Product cards are scoreboard rows: rank emblem, from → to, time, price.
- Discovery pages are dense and fast, like a stats site.

### 2.5 Motion and 3D

- Snappy motion: 120–180 ms, a quick ease-out, no spring.
- The signature moment: the **ladder fill**. When a customer sets current and target rank, the ladder between them fills step by step.
- 3D: rank emblems as extruded tokens in a small WebGL scene that spins once when selected.

### 2.6 Sample screens

- **Home, first screen (1440):** the h1 "Rank boosting, accounts and top-ups for Mobile Legends" set wide across the top. Below it, a full-width ladder from Warrior to Mythical Immortal. Tapping a rank opens the custom configurator with that rank as the current rank.
- **Checkout:** the same graphite, with the orange used only on "Confirm and pay".

### 2.7 Strengths

- Speaks the competitive player's language at once. Rank progress is the product, and this direction puts it in front.
- Very efficient for scanning prices and options.
- Cheap to build: few images, flat surfaces, small CSS.

### 2.8 Weaknesses

- **Trust.** Broadcast energy reads as "hype". It is the opposite of what the wallet, payment and credential screens need. The money screens would need a second, quieter language anyway.
- **Accounts, shop and news are not about ranks.** The ladder device does not fit a diamond top-up or a news article. The idea runs out after boosting.
- **Genericness.** Orange-on-black esports styling is common among boosting competitors. It would not make PLAYORA memorable.
- **Brand.** Drops the green identity and the logo's colour. The logo would need recolouring.
- Cut corners and wide type cost readability at 320 px.

### 2.9 Suitability

Good for a boosting-only site. Weak fit for a four-line marketplace whose biggest risk is trust with money and account credentials.

**Owner releases needed:** green/champagne theme; global navigation; no-WebGL rule (for the emblem scene); logo recolour.

---

## 3. Direction B — "Field Guide"

*A printed atlas of game worlds. Light, editorial and exact.*

### 3.1 Concept

PLAYORA looks like a beautifully printed guide: warm paper, black ink, serif headlines, and game art shown as large framed plates. Every gaming site is dark; this one is not. Calm and readable surfaces carry trust. The game art becomes more precious because it is framed rather than spread under everything.

### 3.2 Palette

| Role | Value | Contrast |
|---|---|---|
| Paper (ground) | `#F3F0E8` | — |
| Card | `#FFFDF8` | — |
| Recessed | `#E9E4D8` | — |
| Ink (text) | `#15140F` | 16.2:1 on paper |
| Muted ink | `#5A5649` | 5.8:1 on recessed |
| Action and links | `#0E5A3B` bottle green; white on it 8.1:1 | 7.3:1 on paper |
| Money accent | `#7A5C14` brass | 4.9:1 on recessed |
| Danger | `#A8261C` | 5.6:1 on recessed |
| Control border | `#7A7366` | 3.7:1 on recessed |

A "night edition" dark theme is needed for evening phone use. It doubles the colour work and testing.

### 3.3 Typography

- **Display:** Newsreader (variable, optical size axis), 400–500, with italic for emphasis.
- **Text and UI:** Instrument Sans, 400/500/600.
- **Numbers:** tabular lining figures from Instrument Sans.

### 3.4 Composition and surfaces

- A 12-column editorial grid with wide margins and hairline rules.
- Game art in plates with thin keylines, set into the grid like illustrations in a book.
- Prices set like a menu: name, leader dots, price.
- Very little elevation; separation comes from rules and white space.

### 3.5 Motion and 3D

- Slow, quiet motion: 240–320 ms fades and soft slides.
- The signature moment: the **plate develops**. A game plate fades up from a sepia print to full colour as it enters the first screen, once.
- 3D: almost none. Perhaps a page-turn transition between news articles. Depth would feel out of place on paper.

### 3.6 Sample screens

- **Home, first screen:** "Boosting, accounts and top-ups for Mobile Legends" in a large serif over two columns. The MLBB plate on the right. A clear list of the four services under the headline.
- **Checkout:** a printed receipt, with every line itemised and rules between lines. This is the direction's strongest screen.

### 3.7 Strengths

- **The strongest trust signal** of the three. Money, policies and order details are at their most readable.
- Truly distinctive in the category. No competitor looks like this.
- Excellent for news, guides and policies.
- Accessible by default: light surfaces, high-contrast ink, serif reading text.

### 3.8 Weaknesses

- **Fights the material.** Game key art is painted for dark surroundings. Framed on paper, it loses atmosphere, and the edges of dark paintings look heavy.
- **Fights the user's context.** Players use the site on a phone at night. A bright page is uncomfortable then. A full dark edition is required, which halves the benefit.
- Can feel like a bank or a magazine rather than a place for players. Younger buyers may read it as "not for me".
- The furthest from today's brand and from the owner's long-standing green direction. The highest relearning cost for existing customers.

### 3.9 Suitability

Excellent for trust and reading. Poor fit for the primary audience's taste and context, and for the art the site depends on.

**Owner releases needed:** green/champagne theme and dark ground; plain panel colour `#071611` (PANEL224); global navigation; possibly the news overlay cards (they depend on dark art).

---

## 4. Direction C — "Portal" (recommended)

*Two registers under one brand: the World, where you choose, and the Ledger, where you pay.*

### 4.1 Concept

The PLAYORA logo already has the idea: its **O is a segmented portal** that separates PLAY from ORA. This direction makes that portal the system's one signature shape.

- **The World.** On discovery surfaces, game art is seen through an aperture: a rounded-rectangle opening with a fine jade rim, as if looking through a portal into the game. The art is full-colour and cinematic. Outside the aperture, the ground is a deep, near-black green. It is quiet and flat.
- **The Ledger.** Purchase, wallet, orders and all workspaces have no art at all. Text, numbers and controls are set on the same green-black ground. Prices and balances use tabular figures. Champagne is used for money values and nothing else.
- **The passage between them.** Moving from a game card into its hub, or from a product into review, the aperture expands or contracts (a view transition). The user feels they step into the world to choose, and step out of it to pay.

The direction keeps what is valuable from today (the green brand, the logo, the investment in game art) and fixes what the audit found wrong. It replaces glass panels, mint headline text, tracked kickers, ambient drifting backgrounds, the full-height hero on every sub-page and mixed registers on one screen. **This is not today's design restyled.** The type, composition, navigation, art handling, surfaces and motion are all new. Only the hue family is kept, because it belongs to the brand and the logo.

### 4.2 Palette

Every value was measured. All text pairs pass AA; most pass AAA.

| Role | Token | Value | Measured contrast |
|---|---|---|---|
| Ground | `--canvas` | `#06110D` | — |
| Surface 1 (cards, header) | `--surface-1` | `#0C1A15` | — |
| Surface 2 (raised, inputs) | `--surface-2` | `#12241D` | — |
| Surface 3 (hover, selected) | `--surface-3` | `#1A3027` | — |
| Text | `--text` | `#EEF3EC` | 12.5:1 on surface 3 |
| Muted text | `--text-muted` | `#A9BDB1` | 7.1:1 on surface 3 |
| Subtle text (meta only) | `--text-subtle` | `#86A094` | 5.0:1 on surface 3 |
| Action (jade) | `--jade` | `#5BE3A0` | 8.7:1 on surface 3. Ink `#04140C` on a jade button: 11.7:1 |
| Money (champagne) | `--champagne` | `#E8C98A` | 8.8:1 on surface 3 |
| Warning | `--amber` | `#F2B95A` | 7.9:1 on surface 3 |
| Danger | `--danger` | `#FF8F80` | 6.4:1 on surface 3 |
| Information | `--sky` | `#8CC8F0` | 7.8:1 on surface 3 |
| Control border | `--line-control` | `#6B8B79` | 3.7:1 on surface 3, which meets 1.4.11 |
| Divider (decorative only) | `--line` | `#2A4237` | below 3:1 on purpose; it is never the only boundary of a control |
| Focus ring | `--focus` | `#B8F5D3` | 11.4:1 on surface 3 |

Rules:
- **Jade means "you can act".** Primary buttons, links, the selected state and the aperture rim. It is never used for headline text. Large mint headlines are one of the current problems.
- **Champagne means "money".** Prices, balances, the struck price, and fee lines. Never for buttons or decoration.
- **No gradients on UI.** The only gradients are inside game art and one radial light in the hero effect.

### 4.3 Typography

| Use | Family | Settings |
|---|---|---|
| Display and headings | **Mona Sans** (variable: weight, width, italic; SIL OFL) | Headlines at width 112–125, weight 500–600, sentence case, tracking −3% to −4.5% at hero size. Section headings at width 100. |
| Text and UI | **Mona Sans** at width 100 | 400 body, 500 labels and buttons, 600 emphasis. |
| Codes and identifiers | **Geist Mono** (SIL OFL), a subset of digits, A–F, x and punctuation | Order IDs, MLBB ID and Zone ID, wallet addresses, transaction hashes, OTP digits. |

One variable family for display and UI keeps the font budget small: about 45–60 KB WOFF2 for a Latin subset with two axes, plus a mono subset under 10 KB. The width axis gives the display style without a second family. The audit found that no font ships today and most visitors see system fonts (§9.4). This fixes that.

Tabular figures (`font-variant-numeric: tabular-nums`) must be confirmed in the chosen Mona Sans build at the R1 phase. If they are missing, prices use Geist Mono digits.

### 4.4 Composition and surfaces

- **The aperture.** A rounded rectangle (radius 28 px at desktop, 20 px on phones) with a 1 px jade rim at 60% opacity and a 2 px inner shadow line, holding art. Cards, the hero and the game header use it. There is **one** aperture style. There are no overlays on its rim and no glass inside it.
- **Flat surfaces.** Surfaces separate by tone (surface 1/2/3), not by shadow. There is one shadow, for floating layers (menus, dialogs, sheets) only.
- **Equal edges.** Every block aligns to a 12-column grid with equal left and right margins.
- **Two densities.** World pages use generous space (64–120 px between sections at desktop). Ledger pages use a compact space rhythm (12–32 px).
- **Words on art** sit in a solid `--canvas` box with the aperture radius, on the calm side of the picture. They are never on a gradient scrim. **Exception:** news cards keep the overlay treatment the owner asked to keep (see §6).

### 4.5 Motion principles

1. **Motion explains a change.** It shows where something came from, where it went, or what changed. It never decorates a still screen.
2. **Fast in the Ledger, a little slower in the World.** Ledger feedback is 90–160 ms. World transitions are 240–420 ms.
3. **Exits are faster than entrances** (about 65%).
4. **Transform and opacity only.** No layout shift.
5. **Nothing loops longer than 5 seconds without a pause control.** This conflicts with the 7 October owner decision, so an owner decision is needed (§6). The design itself has no ambient loops at all; only optional video and the optional hero effect could loop.
6. **Reduced motion** (OS setting, plus the SSR default of reduced motion until hydration) replaces every movement with an instant change or a 1-frame crossfade. Nothing stays hidden.

> **Revised 13 November 2026 (owner instruction, `DESIGN.md` §15.4).** Principle 5's "no ambient loops at all" is narrowed: bounded ambient motion is allowed inside the hero and hub stages only (Full tier, stops after 20 s idle, visible Pause), and the home story's scene camera follows native scrolling. Principles 1–4 and 6 stand. See [threejs-experience-spec.md](threejs-experience-spec.md) §12.

### 4.6 Signature moments and 3D

| Moment | Where | What it does | Technique | Needs |
|---|---|---|---|---|
| **Portal passage** | Game card → game hub; listing card → listing detail | The card's aperture expands into the destination's header aperture | View Transitions API through React Router's `viewTransition` | Nothing; falls back to a normal navigation |
| **Rank stage** | Custom boost configurator | Current and target rank emblems stand on two depth planes with a lit path between them. Changing the target slides the target emblem forward along Z and extends the path; the estimate ticks to the new value | CSS 3D transforms (`perspective`, `translateZ`), existing rank PNG/WebP emblems in layers | Nothing beyond CSS. No pointer tilt (tilt is excluded) |
| **World depth** (optional) | Home hero only, for the live game | The key art gets subtle 2.5D depth from a depth map. The aperture opens once on load, and the picture settles | A small WebGL island (OGL or raw WebGL), lazily loaded after first paint. Skipped under reduced motion, Save-Data or low device memory. Static image fallback | **Release of the no-WebGL rule** and a separate 60–90 KB gz budget outside the home JS budget |
| **Money settles** | Wallet after top-up; live estimate | The changed figure counts to its new value in 300 ms, in champagne, then rests | Tiny JS on the existing number. Instant under reduced motion | Nothing |

There is one dealt effect per page at most: World depth on home, Rank stage on custom boost, and none elsewhere.

> **Revised 13 November 2026 (owner instruction, `DESIGN.md` §15.4).** This table is the approved 12 November state and stays as the record. It is superseded for 3D by [threejs-experience-spec.md](threejs-experience-spec.md): World depth is replaced by the portal stage (home hero, hub), the CSS Rank stage becomes the static tier of the Three.js Rank Ascent, the home gains a scroll-driven story, product stages and post-confirmation moments are added, and "one dealt effect per page" becomes "one live renderer per document". Portal passage and Money settles are unchanged.

### 4.7 Sample screens

- **Home, first screen (1440 × 900):** the header with Games, Boosting, Shop, Accounts and News. Under it, an aperture filling the right 7 columns with MLBB key art. On the left 5 columns, in a solid box: the h1 "Boosting, accounts and top-ups for Mobile Legends"; one fact line from the published figures (for example "120+ products · 24/7 support", only when the figures allow it); and two actions: "Choose a service" (primary, jade) and "Sell your account" (secondary). Below the h1, four service links with icons, each one tap from its product list. Everything the buyer needs is above the fold.
- **Home, first screen (390 × 844):** the aperture is 46% of the screen height under the header. The h1 is on the ground beneath it on two or three lines, then the four services as a 2 × 2 grid of large tap targets.
- **Checkout review (Ledger):** no art. A summary list with tabular champagne figures, the terms visible next to the consent box, and one jade "Confirm and pay" button.

### 4.8 Strengths

- **Separates the two registers on purpose.** Atmosphere where people choose, calm exactness where they pay. This is the audit's principle "task first, atmosphere second; calm money".
- **Uses the brand's own asset.** The logo's portal O becomes the system's shape. Brand equity and existing art are kept, and the design still looks new.
- **Fits the user's context.** Dark and comfortable on a phone at night, and natural for game art.
- **Avoids the category clichés** (purple neon, orange esports, HUD chrome).
- **The lowest risk to the owner's earlier decisions.** It needs the fewest releases (§6).
- Meaningful 3D that explains something (rank distance), rather than spectacle.

### 4.9 Weaknesses and how they are handled

- **Risk of looking like "today, tidied up".** It keeps the hue family. Mitigation: everything else changes; see the before/after table in §4.10. The design review gate must check this specifically.
- **Dark UI with long reading** (policies, news). Mitigation: a 68-character measure, 17–18 px body text and 1.6 line height on reading pages; muted text at 7:1 or more.
- **Art quality varies by game.** Placeholder games have weaker art. Mitigation: the aperture can hold a quiet, art-free state (logo O on surface 2), and unavailable games are collapsed rather than shown at full weight.
- **Two densities mean two spacing rhythms** to keep consistent. Mitigation: they are separate tokens (`--space-world-*` and `--space-ledger-*`) with lint rules.

### 4.10 What changes compared with today

| Today | Direction C |
|---|---|
| Glass panels, blur, translucent overlays over art | Flat tonal surfaces; art only inside apertures |
| Mint-green headline text ("Closer than ever.") | Jade only on actions; headlines in `--text` |
| Uppercase tracked kickers ("MANY WORLDS. ONE PLAYORA.") | None. Sentence-case headings that name things |
| Drifting full-page ambient background, 24–32 s loops | No ambient motion |
| Full-height game hero on every sub-page | Hub header 40% height; sub-pages get a 64 px game bar |
| System fonts (no font file ships) | Self-hosted Mona Sans and Geist Mono |
| 840 colours, 124 font sizes | About 30 colour tokens, 8 type sizes |
| Champagne used for decoration and shop prices only | Champagne means money everywhere, consistently |
| No global navigation; games last on the homepage | Global navigation; the live game and four services on the first screen |
| Review carousel | Static review strip, shown only when reviews exist |

### 4.11 Suitability

The best fit for a four-line marketplace whose buyers are game fans on phones and whose risk is trust with money and credentials.

**Owner releases needed:** global navigation (23 Sep); a pause control for any loop over 5 seconds (7 Oct); the no-WebGL rule, **only** for the optional World depth effect; the root CSS budget (6 KiB) if the token layer needs more. The green theme, plain panel colour and news overlay cards are kept.

---

## 5. Comparison

Scores are 1–5. They are a judgement against the audit's goals, not a measurement.

| Criterion | Weight | A Ranked | B Field Guide | C Portal |
|---|---|---|---|---|
| Trust for money and credentials | 25% | 2 | 5 | 4 |
| Fit with audience and night-time phone use | 20% | 4 | 2 | 5 |
| Fit with game art (the main visual material) | 15% | 3 | 2 | 5 |
| Covers all four product lines | 10% | 2 | 4 | 5 |
| Distinctive in the category | 10% | 2 | 5 | 4 |
| Accessibility headroom | 10% | 3 | 5 | 4 |
| Cost and budget risk (CSP, CSS 6 KiB, transfer) | 5% | 5 | 3 | 4 |
| Conflict with earlier owner decisions (5 = least) | 5% | 2 | 1 | 4 |
| **Weighted score** | | **2.80** | **3.55** | **4.45** |

## 6. Recommendation

**Choose Direction C, "Portal".** It is the only direction that does both jobs the product has: make a game fan want to choose, and make a careful buyer comfortable paying. Direction B is the better trust design, and its receipt-style checkout influenced Direction C's Ledger. But B puts a bright page in front of night-time phone players and dims the art the site depends on. Direction A speaks to players but makes the money screens harder to trust, and its central idea does not reach accounts, shop or news.

### 6.1 Decisions needed from the owner before implementation

The owner accepted all ten recommended answers on 12 November 2026 ("Accept all ten").

| # | Earlier decision | What Direction C proposes | Your answer |
|---|---|---|---|
| D1 | Green brand direction with champagne accents | **Keep.** Refined into the palette in §4.2. Champagne becomes "money only". | Accepted as recommended (12 Nov) |
| D2 | No global navigation links in the header (23 Sep) | **Release.** Add Games, Boosting, Shop, Accounts and News to the header, plus a mobile menu. This is the audit's main IA fix. | Accepted as recommended (12 Nov) |
| D3 | No on-page motion controls (7 Oct) | **Release in part.** The design has no ambient loops. A pause button appears only on content that loops more than 5 seconds (optional hero effect, video), as WCAG 2.2.2 requires. | Accepted as recommended (12 Nov) |
| D4 | No WebGL runtime | **Release only for the optional World depth effect** on the homepage hero, with its own 60–90 KB gz budget and a static fallback. Answer "keep" and the hero uses a still image. | Accepted as recommended (12 Nov) |
| D5 | News overlay cards ("perfect and i want to keep it") | **Keep.** The overlay card is the one place words sit over art with a gradient. It is restyled only in type and colour tokens. | Accepted as recommended (12 Nov) |
| D6 | Plain panel background `#071611` (PANEL224) | **Keep, as `--canvas` `#06110D`.** The value moves by a shade to match the new scale. Confirm, or keep the exact old value. | Accepted as recommended (12 Nov) |
| D7 | Root CSS ≤ 6 KiB gz | **Raise to 9 KiB** for the token layer and base, if measurement shows it is needed. | Accepted as recommended (12 Nov) |
| D8 | Service URLs | **Unify** as `/games/:slug/boosting` with a 301 from `?service=boost`. See 03 §3. | Accepted as recommended (12 Nov) |
| D9 | Unavailable games on the homepage | **Collapse** into one "More games coming" row on the homepage. Full cards stay on `/games`. | Accepted as recommended (12 Nov) |
| D10 | Fonts | **Adopt** Mona Sans and Geist Mono, self-hosted. | Accepted as recommended (12 Nov) |

> **Revised 13 November 2026.** D3 and D4 were answered for the 12 November design. The owner's instruction of 13 November (`DESIGN.md` §15.4, `AGENTS.md` THREEJS239) revises them for the redesign: **D3** — ambient motion is allowed only inside hero and hub stages with a visible Pause (WCAG 2.2.2 still met); **D4** — Three.js is allowed on the stage surfaces of `DESIGN.md` §5.6 with the budget categories of the spec §15, replacing the World-depth-only release and its 60–90 KB gz allowance. The answers above remain the historical record.

The audit's other open question — whether to wait for the other session's uncommitted frontend work (§13, Q6) — is a scheduling decision, not a design decision. It affects when implementation starts, not this document.

### 6.2 What happens after approval

1. ~~The owner chooses a direction~~ Done: Direction C approved and D1–D10 accepted as recommended on 12 November 2026.
2. ~~If the answer is not C, update 02 and 04~~ Not needed: C was chosen.
3. A rendered preview of the homepage, game hub, custom boost and checkout review is prepared at 390, 768 and 1440 for visual acceptance, under the senior design review gate.
4. Implementation follows the audit's R0–R10 phases. Nothing is implemented by this document.
