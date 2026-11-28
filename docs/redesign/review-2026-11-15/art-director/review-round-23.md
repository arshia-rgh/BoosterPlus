# Art director · Round 23 · Build 26 · first full review

**Reviewer:** new seat, judging as a creative director and art director would for an Awwwards, FWA or CSSDA jury. This is my first full review, so it covers the whole product rather than the round re-checks. It replaces my round-22 draft on build 25 (`review-round-22.md`, kept as history). That draft found the same issues; build 26 changes none of them.

**Candidate:** `artdir.localhost`, build 26. I confirmed the manifests myself at 01:10 Tehran:
- 5301 storefront and 5304 moments: `manifest-6f16cea4`;
- 5302 admin: `manifest-df2453aa`;
- 5303 booster: `manifest-1f5fafa8`.

The fixture state was fresh and I signed in again. I restarted nothing and submitted nothing: every capture blocked non-GET requests except estimates, and the review dialogs were closed with Escape.

**Browser:**
- Playwright Chromium in headless mode with the GPU, renderer "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)", visible, about 62 rAF per second.
- I recorded the renderer, visibility and rAF, but not all four §6 checks. My motion notes are therefore **descriptive only**. I took no timing, so I needed no GPU window.
- Widths: 1440 × 900, 1024 × 768, 768 × 1024 and 390 × 844 (phone emulation), with both reduced-motion settings. Most captures are at DPR 1; the emblem crops are at DPR 2.

**Evidence:** everything is in `art-director/r23/`. Full-page captures are named `<page>-<width>.png`, viewport frames `-v<n>.png`, and reduced-motion captures `-rm`. Of the 143 captures that exist in both rounds, 77 are byte-identical to build 25. The others differ only in relative times ("37 min ago") and anti-aliasing; I checked the ones that matter by eye.

> **Note on the brief.** The brief asks for "the homepage and its 3D story". On build 26 that story no longer exists. `home/story.tsx` is retired and unimported, the scroll video was declined (asset 8), and the only Three.js left is the pair of endpoint coins (`canvas.rank-medallion`, 72 and 80 px) on the hero ladder and the configurator. They appear at Full tier only and never under reduced motion (`home-1440-rm-v0.png` and `cfg-1440-rm-*` have no canvas). I reviewed what ships.

---

## 1. Verdict

Build 26 is build 25 plus small money-colour fixes (per the coordinator); none of them touches what follows.

This is a **well-made, honest and calm commerce product**, and it is not yet a **designed experience**.
- The ledger side is the best part. The customer overview, order record, booster Today and admin share one quiet grammar, with exact money, clear "whose move" signals and consistent cards. A jury would call it competent, accessible and trustworthy.
- The world side, the part meant to make you *want* to buy, has been sanded down to almost nothing. After round after round of fixes, the "Portal" concept survives only in the name.
  - There is no aperture on the homepage, and no game art anywhere on discovery apart from one 48 px hub thumbnail and one Accounts thumbnail.
  - The only signature visual left is the rank-emblem ladder, which is licensed art, not PLAYORA's own.
- Strip the logo and the hero headline, and most discovery screens could belong to any dark-mode SaaS template: a heading, a 2 × 2 card grid, a stepper, an FAQ accordion, a footer.

At an award jury it would not get past the first cut. It isn't broken; it simply has no idea a judge would remember. That is a strategic choice the owner made (retire the story, decline the video, keep art minimal), and it is defensible for conversion and trust. My bigger proposals in §4 are offered on those terms: as owner decisions, not failures.

The craft is mostly clean. I found one P2 on a money surface that I would not ship (F-01), plus a set of P2/P3 composition and consistency issues.

---

## 2. Strengths to keep

1. **The display type.** Playora Sans wide at 560 with tight tracking is the strongest brand asset on the site. "Rank boosts, diamonds and accounts for Mobile Legends." at 88 px (`home-1440-v0.png`) has real presence and a voice of its own. Keep it, and use it more (§4).
2. **Colour discipline.** The green-black ground, with jade only on actions and selection and champagne only on money, holds across all three apps. Money is instantly findable on every ledger screen (`c-overview-1440.png`, `account-1024.png`), which is rare and valuable.
3. **The rank ladder as a product image.** The ten emblems on a single track, with past ranks dimmed and a jade segment between Now and Goal (`cfg-1440-b-goal-mythic.png`, `ladder-crop-1440-dpr2.png`), say "boosting" more clearly than any hero illustration could. The same object recurs on the home hero, the boosting list, the configurator and the order record. That is the beginning of a system.
4. **The ledger grammar.** "Needs you" first, then in progress, then the rest (`c-overview-1440.png`, `b-today-1440.png`). The workspaces are calm, dense without crowding, and consistent across customer and booster.
5. **The account listing detail** (`account-1024.png`) is the best-composed discovery page: a large image with thumbnails, an h1, a two-by-two fact grid and a purchase summary with the total as the largest figure. Use it as the template for the package page (F-04).
6. **Shop diamond tiles as typography** (`shop-1440.png`). The large mono numeral ("1412 / Diamonds") is a genuinely good, ownable idea, and it should become the rule (F-06).
7. **The Review dialog** (`acct-review-1440.png`, `acct-review-390.png`, `shopitem-review-1440.png`). Its stepper, one row per line, a quiet total in the sticky footer and a single primary are the best-crafted money surface in the product. Use it as the model for F-01.
8. **Honest motion.** The paid and completed moments play once, settle and never touch money. Under reduced motion the coins are gone and nothing moves.

---

## 3. Findings

Priority: **P0** broken · **P1** major · **P2** visible craft or consistency problem · **P3** polish.

### F-01 · P2 · Payment breakdown reads as one run of text — **blocking**
- **Repro:** sign in as maya and open `/orders/fa29eecc-0de7-4000-8000-000000000011/payment` at 1440, 1024 or 768, either motion setting.
- **Evidence:** `c-order-1440.png`, `pay-breakdown-1440.png` and `pay-breakdown-768.png`. In the DOM, `.order-pay-lines.order-pay-prices` is a two-column grid: 2 × 512 px at 1440 and 2 × 336 px at 1024 and 768. At 390 it is a single column and reads correctly. Unchanged on build 26.
- **Contrast with the Review dialog:** before purchase, the same figures are laid out correctly, one row per line with the total below (`acct-review-1440.png`). Only the order record gets it wrong.
- **What you see:** "Account price **USD 270.00** Buyer fee (5%) **USD 13.50**". The first amount sits about 8 px from the second label, so the eye reads "USD 270.00 Buyer fee". The right-aligned "USD 13.50" also lines up with "Amount due USD 283.50" below it, which suggests the wrong sum. On the one screen where a customer checks what they are paying, the Gestalt grouping fails.
- **Fix:** make each line a full-width row (label left, amount right), stacked, as "Amount due" already is: one column at every width. Separate the lines with `--space-2`, then put the rule and "Amount due" at the larger size. If two columns are kept at ≥ 1024, put at least `--space-8` between the pairs and a 1 px `--line` divider between the columns.

### F-02 · P2 · The selected section tab is styled like the primary button
- **Repro:** any customer order record, any width, for example `/orders/a211eed5-…0005/payment` on 5304.
- **Evidence:** `m-paid-1440-350ms.png` shows "Suggest a time" and the "Payment" tab as two identical jade fills on one screen. `c-order-1440.png` shows the same with "Top up USD 207.89".
- **Problem:** the rules allow jade for selection, but a filled jade pill has the visual weight of a call to action. The page then shows two primaries, and the tab reads as something to press.
- **Fix:** mark the selected tab with a 2 px jade underline and text in `--text` at weight 600, as the game bar already does (`hub-1440.png` "Mobile Legends"), or with a `--surface-3` fill and jade text. Keep the filled jade only on buttons.

### F-03 · P2 · Two step trackers stacked on the order record
- **Repro:** `/orders/fa29eecc-…0011/payment` at 1440.
- **Evidence:** `c-order-1440.png`. The status card has a bar tracker (Ordered, Paid, In progress, Done), and the payment section below it has a numbered stepper (1 Choose, 2 Details, 3 Review, 4 Pay).
- **Problem:** two progress models with two visual languages and different step names on one page. The numbered stepper belongs to the purchase flow, which is over by the time an order exists.
- **Fix:** remove the purchase stepper from the order record. The record keeps only the order tracker.

### F-04 · P2 · The package page puts its title in the sidebar
- **Repro:** `/games/mobile-legends/packages/<first package>` at 1024 and 1440.
- **Evidence:** `package-1024.png` and `package-1440.png`.
- **What you see:** the left column opens with two small From/To boxes and a thin bar. The page's h1, "New season boosting", sits inside the right-hand purchase card. Lower down there are two jade primaries ("Continue" in the card, "Review order" in the form), and the "Your package · 1 of 4 details added" card floats after the form.
- **Fix:** use the account-detail composition (`account-1024.png`):
  - left column: the h1, then the climb shown as the ladder object (both emblems at 80 px with a jade segment, as in the configurator), then "What's included";
  - right column: a sticky price card with one primary.
  - Place the delivery form under "What's included", with its own submit as the only primary on the page. Remove "Your package" or fold it into the price card.

### F-05 · P2 · The same FAQ is repeated on every discovery page
- **Repro:** `/games/mobile-legends/shop`, `/accounts` and `/news` at any width.
- **Evidence:** `shop-1440.png`, `accounts-1440.png` and `news-1440.png` all end with "Questions about Mobile Legends", whose questions are about boosting ("How is a custom rank estimate calculated?").
- **Problem:** this is boilerplate, and it is the strongest "template" signal on the site. On the shop page it answers questions nobody there is asking.
- **Fix:** show the FAQ for that page's own service only (shop: delivery time, region and IDs; accounts: ownership transfer and inspection). If the catalog has no per-service FAQ, show none, and keep the full FAQ on the hub and in How it works. Per-service tagging is a catalog content task (copy only, no API change if the existing FAQ entries can be filtered by an authored key; otherwise it needs backend).

### F-06 · P2 · The shop mixes two art languages
- **Repro:** `/games/mobile-legends/shop` at 1440.
- **Evidence:** `shop-1440.png`.
- **What you see:** typographic diamond tiles, then a photoreal silver pass card, then two plain text tiles ("Twilight Pass", "Starlight Member") in a different type treatment, then a photoreal treasure chest used twice (Collector Bundle and Elite Bundle).
- **Problem:** the chrome props have the glossy, generic look of stock 3D renders and do not belong to the green-black world. The repeated chest reads as a placeholder.
- **Fix:** make the typographic tile the single shop language:
  - the numeral for diamond counts;
  - the item name set in display wide at `--fs-h2`, with a small line glyph for the kind (pass, bundle, membership);
  - the region flag top-left, as now.
- Drop the generic props, or, if the owner wants pictures, commission one coherent set that is lit like the emblems, on the panel colour, with no chrome and no repeats. That set would need owner approval as an asset request.

### F-07 · P2 · The admin sidebar surface stops at the first screen
- **Repro:** `/admin` at 1440 and 768, signed in as owner, scrolled.
- **Evidence:** `a-overview-1440.png` and `a-overview-768.png` (at 768 the icon rail's surface ends at y ≈ 990). The sidebar's tinted surface ends at y ≈ 900 while the page continues to about 1,460, and a stray lighter band sits above the footer at y ≈ 1,325–1,370.
- **Fix:** make the rail `position: sticky; block-size: 100dvh` inside a full-height column whose background runs to the footer, or drop the tint and keep the 1 px divider as the customer and booster shells do. Remove the band.

### F-08 · P2 · Admin KPI tiles truncate to identical labels
- **Repro:** `/admin` at 1440.
- **Evidence:** `a-overview-1440.png`. Five tiles read "Customer withdrawals ·…", and the second row has "Legend V to Mythic boo…" and "Paid from the wallet; sup…".
- **Fix:** let the title wrap to two lines (`-webkit-line-clamp: 2`), put the distinguishing part (the state) first, and drop the repeated noun into a small group label above the row. The fixture's titles are generated, but truncating to the shared prefix is a product problem.

### F-09 · P3 · Orphans and dead columns in card grids
- **Evidence:**
  - `home-1440-v1.png` and `hub-1440.png`: three featured cards in a four-column grid, leaving an empty quarter;
  - `boosting-1440.png`: the fourth package sits alone, and "Boosting highlights" holds a single card;
  - `news-1440.png`: the right column ends after one card;
  - `accounts-1440.png`: "Accounts highlights" holds a single card.
- **Fix:**
  - size the grid to the item count (`repeat(auto-fit, minmax(18rem, 1fr))`), or let three cards span the full width;
  - render the "… highlights" sections only when they hold two or more items that are not already in the list above;
  - for news, give the lead article the full width and lay the rest out three across.

### F-10 · P3 · Service cards on home and the hub are visually inconsistent
- **Evidence:** `home-1440-v1.png`: Boosting shows two emblems, Accounts a small photo, and Shop and News nothing. In `hub-1440.png` the Accounts card has no photo.
- **Fix:** one rule for all four. Either give every card a 56 px glyph in the same style (emblem pair, numeral "55", the approved accounts picture, a news glyph), or give none of them one. The hub and home should use the same card.

### F-11 · P3 · Configurator summary craft
- **Evidence:** `config-1440-v0.png` and `cfg-1440-b-goal-mythic.png`.
  - "How pricing works" sits 2 px above the Continue bar, and "Selections changed. Check again." sits directly under it, so three elements touch.
  - The empty summary is two short lines floating in 150 px of space.
  - The form panel's left edge is at 67 px against the 64 px page rail.
- **Fix:**
  - put `--space-3` between the link, the button and the note;
  - in the empty state, show the ladder pair placeholder (two neutral rings with an arrow) at the top of "Your boost" so the panel has a subject;
  - align the panel to the 64 px rail.

### F-12 · P3 · Hyphenated rank names
- **Evidence:** `config-1440-v0.png` and `home-768-v0.png` show "Grand-master".
- **Fix:** avoid splitting a proper noun with a soft hyphen. Allow the label to wrap at the word boundary ("Grandmaster" on one line at a slightly smaller size), or set `hyphens: none` and let the column be a little wider.

### F-13 · P3 · Footer e-mail breaks at the domain
- **Evidence:** `package-1024.png`, `account-1024.png` and `article-1024.png` show "support@playoragames / .com".
- **Fix:** `white-space: nowrap` on the address, with a smaller column gap at 1024, or move the address under the brand line.

### F-14 · P3 · Signed-in placeholders flash on the signed-out header
- **Repro:** cold load of `/login` at 1440, signed out.
- **Evidence:** `login-1440.png`. About 1.5 s after network idle, the header shows an empty bordered wallet chip and an avatar disc. By 5 s it has become "Sign in" (`login-1440-after5s.png`).
- **Fix:** while the session is unknown, reserve the space with an invisible box of the "Sign in" link's width. Never draw the signed-in chip outline for a visitor.

### F-15 · P3 · The completion moment undersells the payoff
- **Repro:** 5304, `/orders/f188c5f3-…0007/progress` at 1440, motion on, first view.
- **Evidence:** `m-done-1440-1200ms.png`.
- **Problem:** the emotional peak of the whole product, "you are Mythic now", is a jade line between two emblems and four checked bars, at the same visual weight as an "in queue" state. D17 keeps the fill as specified. This is about composition, not motion.
- **Fix, within D8/D9/D17:** on a completed boost, show the goal emblem at 2× (160 px) as the record's hero, with the rank name in display type beside it ("Mythic ★0", `--fs-h1`), and the ladder below as context. Still, no new motion. See P-3 for the bigger version.

### F-16 · P3 · Count badges cover their icons on the collapsed admin rail
- **Repro:** `/admin` at 768, signed in as owner.
- **Evidence:** `a-overview-768.png`. The amber "2" on Activity and "12" on Discounts sit on top of the glyphs, so neither the icon nor the count reads cleanly.
- **Fix:** on the collapsed rail, anchor the badge to the icon's top-right corner (`inset-block-start: -4px; inset-inline-end: -6px`), shrink it to 16 px high, and give it a 2 px ring in the rail colour so it separates from the glyph.

---

## 4. Bigger creative proposals

None of these blocks agreement. Each is marked where it would change an owner decision.

**P-1 · Make the ladder the brand, not a widget.** No owner decision needed.
- The emblem track is the one image only PLAYORA uses everywhere. Treat it like a logo:
  - **On the home hero at ≥ 1024,** move the ladder up beside the headline as a large diagonal composition. The ten emblems rise left to right at 96–160 px, Now and Goal sit in rings at 160 px, and the jade segment becomes the one bright stroke on the page. The headline holds the left six columns; the climb holds the right six and bleeds off the top-right edge.
  - **Phone:** keep the From/To cards.
- This fills the empty right half of the 1440 hero (`home-1440-v0.png`), gives the page a picture that is pure product, and stays inside "no motion near money".

**P-2 · One typographic voice for every discovery tile.** No owner decision needed.
- Extend F-06 across the site:
  - diamonds as numerals;
  - packages as "Epic II → Mythic" set in display wide;
  - accounts as their rank emblem plus "240 skins" as a numeral;
  - news as the headline at h2 over a flat surface with a category glyph.
- A consistent typographic system, rather than generated pictures, is what juries reward on product sites (think of the Vercel and Linear changelogs). It would also replace the five identical violet-heavy listing pictures on `/accounts` (`accounts-1440.png`, a fixture artefact, but the system should not depend on sellers' art).

**P-3 · A real "rank up" moment for completed boosts.** **Owner decision** (it extends D9/D17).
- On the first view of a completed boost:
  - the goal coin, already built and shipped for Full tier, turns once into place at 160 px;
  - the rank name sets in display type;
  - everything settles in under 600 ms, with no confetti and nothing near money.
- Reduced motion shows the final still. This is the screen customers screenshot and share; today it is the quietest screen in the product.

**P-4 · Bring the portal back, once.** **Owner decision** (asset rules, R-001/R-039 and the retired story).
- One original aperture on the homepage: the PLAYORA O as a 28 px-radius window, about 480 px, holding the owner-approved battleground art from asset 3 at full quality, with the ladder passing in front of it.
- No scroll story, no WebGL, one static image.
- Without it, Direction C "Portal" has no portal, and the brand name and logo make a promise the site no longer keeps.

**P-5 · Give the hub its own identity.** **Owner decision** (asset 3 is approved as a thumbnail, not a hero).
- The hub (`hub-1440.png`) is a copy of the homepage with a 48 px thumbnail. Either make the hub the only place the game's art appears large, as a 21:9 aperture under the game bar, or merge the hub into the homepage while MLBB is the only live game, and stop maintaining two near-identical pages.

**P-6 · A rhythm system for section spacing.** No owner decision needed.
- Sections on home and the hub alternate between about 64 and 120 px with no visible logic (`home-1440-t2.png`), and nothing changes in tone between them.
- Proposal: alternate the canvas with a `--surface-sunken` band on every second section, at a fixed 96 px rhythm. This gives the long scroll a beat without adding a single picture.

---

## 5. Coverage

| Surface | 1440 | 1024 | 768 | 390 | Reduced motion |
|---|---|---|---|---|---|
| Home | ✓ viewport + full | ✓ | ✓ | ✓ | 1440, 390 |
| Games, hub, boosting list, shop, accounts, news, how it works, contact, login, 404 | ✓ | ✓ | ✓ | ✓ | — |
| Package, shop item, account detail, article | ✓ | ✓ | ✓ | ✓ | — |
| Configurator (Now, Goal, coins, phone sheet) | ✓ | full page | full page | ✓ sheet | 1440 (no coins, as specified) |
| Review dialog (account and shop item; closed with Escape, nothing submitted) | ✓ | — | — | ✓ | — |
| Customer: overview, orders, order (payment), wallet, messages, a conversation, selling, sell new, saved, activity | ✓ | ✓ | ✓ | ✓ | — |
| Booster: Today, orders, an order, wallet, earnings, calendar | ✓ | ✓ | ✓ | ✓ | — |
| Admin: overview, orders, an order, catalog, finance, news, shop, customers | ✓ | ✓ | ✓ | ✓ | — |
| Moments on 5304 (paid, completed) | ✓ frames | — | — | ✓ frames | — |

**Not covered:**
- `/terms` is captured only at 1024, 768 and 390; it is too tall for a full-page capture at 1440;
- the checkout itself, beyond "Continue to payment";
- admin modules beyond the eight listed;
- natural trackpad scrolling, physical devices and screen readers;
- the four-check motion qualification (my motion notes are descriptive).

Full-page captures of the homepage are unreliable because the hero's `100svh` grows with Playwright's full-page viewport. Use the `-v<n>` frames as evidence for home.

---

**OBJECT:** F-01 (P2, on build 26 the payment breakdown on the order record still groups each amount with the wrong label at 768–1440). Everything else is notes and proposals.
