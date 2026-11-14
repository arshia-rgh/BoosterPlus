# PLAYORA redesign — 04. Page specifications

12 November 2026 · Specification for review. Written against **Direction C, "Portal"** ([01](01-visual-directions.md)), the design system in [02](02-design-system.md) and the architecture in [03](03-ux-architecture.md). Direction C approved 12 November 2026; decisions D1–D10 were accepted as recommended the same day. No application code is changed by this document.

**How to read a spec.** Each page lists:
- **Job**: the one thing the page is for, and its primary action.
- **Register**: World (art allowed) or Ledger (no art).
- **Layout** at three reference widths: 390 (phone), 768 (tablet) and 1440 (desktop). Columns refer to the grid in 02 §4.2.
- **Content order**, top to bottom.
- **Components** from 02.
- **States** beyond the defaults in 03 §6.
- **Motion**, if any beyond the standard interactions in 02 §5.3.
- **Keep**: invariants and owner rules the page must preserve (numbers from the audit's §5).

Every page has: the skip link, one h1 focused on route change, the global or portal header, the footer (storefront) or portal chrome, and the standard states.

---

## 1. Shells

### 1.1 Storefront shell

```
[skip link]
Header (02 §6.2)                       sticky, 64 px (56 below 768)
[Game bar]                             only on /games/:slug/* sub-pages, sticky under header
<main id="main" data-register="world|ledger">
Footer
[Mobile action bar]                    only on product, purchase and configurator pages below 1024
Toast region (polite + assertive)
```

### 1.2 Workspace shell (customer, booster)

```
Header (portal name + symbol, wallet chip, notifications bell, avatar menu)
┌ Rail (lg+, 240 px; icons + labels) ┬ <main data-register="ledger"> ┐
Bottom bar below 768 (5 items, labels always shown)
```

Plain `--canvas` ground, no art (PANEL224).

### 1.3 Admin shell

```
Header: Admin mark · module search (Ctrl/⌘+K) · environment label if not production · avatar
┌ Sidebar (grouped, collapsible to 64 px) ┬ Breadcrumbs / Page header (h1 + primary action) / content ┐
```

Dense tokens (`data-density="compact"` default for tables, user can switch). No art.

### 1.4 Record shell (order, sale, conversation, admin records)

```
Breadcrumbs
Record header: title (h1) · ID (mono, copy button) · StatusPill (whose move) · key figure (total in --money)
Next step banner: one sentence + one action ("Pay USD 24.90 to start your boost" [Pay])
Section nav (links with URLs; tabs-looking) · scrolls horizontally on phones
Section content (all sections stay mounted)
```

The next-step banner is the single most important element of every record page (principle 6). It is hidden when nobody needs to act.

---

## 2. Home `/`

**Job:** get a visitor to the right service for their game in one tap. Primary action: a service link for the live game.
**Register:** World.

### 2.1 Sections

At ≥ 1024 each section fills exactly one screen (`height: 100svh`, content top-aligned, one h2), following Taste Skill's one-section-per-screen rule. Below 1024 sections take their natural height, except the hero, so the phone page stays short (the audit measured 6.7 screens today; the target is under 4.5).

> **Superseded.** Heights: only the hero is `min-block-size: 100svh`; other sections take natural height (DESIGN §15.1 item 3). **Order and story (13 November 2026, DESIGN §15.4):** the home is now Hero → **Paths** → **Climb** → How buying works (the Handoff) → Featured offers → Sell your account → Reviews → Questions, with one shared 3D story stage across Paths, Climb and How buying works at ≥ 1024 and posters below. The full storyboard, conditions and layouts are in [threejs-experience-spec.md](threejs-experience-spec.md) §6; the table below is the 12 November record.

| # | Section | Shown when |
|---|---|---|
| 1 | Hero | Always |
| 2 | Featured offers | At least one published, active featured offer |
| 3 | How buying works | Always |
| 4 | Sell your account | Account sales are open |
| 5 | Reviews | At least 3 published reviews |
| 6 | Questions | FAQ content exists |
| — | More games coming | Placeholder games exist; a single row inside section 6's screen, above the footer [D9] |

### 2.2 Hero

```
1440 × 900
┌──────────── 5 cols ─────────────┬──────────────── 7 cols ──────────────────┐
│ [solid --canvas box]            │  ╭───────────── aperture ─────────────╮  │
│ h1 Boosting, accounts and       │  │   MLBB key art (World depth effect) │  │
│    top-ups for Mobile Legends   │  │                                     │  │
│ fact: 120+ products · 24/7 help │  │                                     │  │
│ [Choose a service] [Sell your   │  │                                     │  │
│                     account]    │  ╰─────────────────────────────────────╯  │
│ ── Boosting  ── Shop            │                                          │
│ ── Accounts  ── News            │                                          │
└─────────────────────────────────┴──────────────────────────────────────────┘
```

- **h1** (`--fs-display`): names the category and the game. With several live games: "Boosting, accounts and top-ups for Mobile Legends and more" and the aperture shows the first live game; the others appear as aperture thumbnails under the services. Final wording from the owner's copy review.
- **Fact line**: from `/site/figures` with the existing rules (products from 10 up, 24/7 only from published terms). Height reserved; renders nothing while loading or failed (STATS234).
- **Actions**: "Choose a service" (primary) scrolls focus to the four service links on phones and is omitted at ≥ 1024 where they are already visible; then "Sell your account" (secondary).
- **Service links**: four rows (Phosphor icon, service name, one-line description, arrow), each linking straight to `/games/:slug/<service>`. Services that are off are absent. 44 px+ rows.
- **390**: aperture first (46svh, under the header), then h1 (3 lines max), fact line, the four services as a 2 × 2 grid of 88 px tiles, then "Sell your account" as a full-width secondary button. All of it within ~1.3 screens.
- **768**: aperture 50% width beside the text; services 2 × 2.
- **Motion**: the hero enters once on load: the aperture opens (clip-path inset 8% → 0, `--dur-world`), the text box rises 12 px and fades in 120 ms later. With World depth [D4], the key art settles from a slight depth offset and then stays still; no loop, so no pause button is needed. Reduced motion: final state at once.
- **Revised 13 November 2026:** the aperture becomes the **hero stage** — the PLAYORA O as a 3D portal with the game's world through its opening, an SSR poster as the LCP image, the service rows changing the portal's view on hover and focus, bounded camera look and ambient with a visible Pause in the Full tier, a static poster on phones and under reduced motion. Layout is text 6 · stage 6 (DESIGN §15.2 item 12). World depth is replaced. See [threejs-experience-spec.md](threejs-experience-spec.md) §6.5.
- **Keep**: count rules (7); no invented claims; Illidan band appears only while customer activity is published (STATS234).

### 2.3 Featured offers

> **Position revised 13 November 2026:** fifth, after the story (Paths, Climb, How buying works); [threejs-experience-spec.md](threejs-experience-spec.md) §6.2 gives the reason and the owner's alternative.

h2 "Featured offers". Up to 4 cards in one row at 1440 (2 × 2 at 768, a vertical list at 390). Each card is the product's own card type (PackageCard, ShopItemCard, ListingCard) with the featured treatment: a 1 px champagne rim on the aperture and, where set, "N remaining" (FEATURED207) and relative end time ("Ends in 2 days"). No shine animation (the earlier shine is decorative motion; removed). "All offers →" link per game.

### 2.4 How buying works

h2 "How buying works". Four numbered steps in a row (Choose, Details, Review, Pay) with one sentence each, then a compact **payment panel**: "Pay from your PLAYORA wallet. Top up with crypto on NOWPayments' secure page. Withdrawals are paid in USDT on BNB Smart Chain." with the real NOWPayments, USDT and BNB Smart Chain marks, each beside its text, and links to the payment policy and how-it-works. Ledger styling inside a World page, as a preview of what checkout feels like. This is the page's type moment: the step numbers set at `--fs-display` in `--text-subtle`.

**Handoff (13 November 2026):** at ≥ 1024 the story stage beside this section steps back out through the portal and flattens it into the PLAYORA O, then stops before the payment panel enters the viewport; below 1024 a still poster of the flat O. Nothing moves near the payment panel. See [threejs-experience-spec.md](threejs-experience-spec.md) §6.7.

### 2.5 Sell your account

h2 "Sell your Mobile Legends account". Three steps (Submit with screenshots and a skins video; Get an offer; Get paid when it sells) with the seller fee stated from policy data ("PLAYORA keeps 10%"). Primary: "Start selling". One aperture with the accounts service scene at 1440; none at 390.

### 2.6 Reviews

h2 "What buyers say". Three static ReviewCards and a link "All reviews (N)". **No carousel.** Hidden entirely when there are fewer than 3 published reviews (the audit found "No published customer reviews yet" filling a section).

### 2.7 Questions and more games

h2 "Questions". FAQ as Disclosures, max 8, with "More answers in How it works". Below, a plain row: "More games coming: Dota 2, League of Legends, VALORANT, Wild Rift, World of Warcraft" (text only, link "See all games"). Placeholder games never get full cards on the homepage [D9].

---

## 3. All games `/games`

**Job:** choose a game. **Register:** World.

- h1 "Games". Live games first as large GameCards (2 columns at 1440, 1 at 390), then "Coming later" as small muted cards (4 columns at 1440, 2 at 390), not links.
- Search appears only when there are more than 12 games, and it searches **all** games through the API's cursor, not only the loaded page. The count line says "N games" for the whole result (audit §7.2). Until the API supports full search, there is no search box.
- Motion: GameCard → hub uses the Portal passage view transition.

---

## 4. Game hub `/games/:slug`

**Job:** choose a service for this game. **Register:** World.

```
1440
Game header (≈ 40% of the first screen, aperture 7 cols | text box 5 cols)
  h1 "Mobile Legends: Bang Bang" · status/fact line · [Save game] (quiet)
Service chooser: live services as ServiceCards in one row (4 cols each at 1440)
Featured offers (if any)                   ← same component as Home §2.3
Wanted accounts (if any): plain list + "Request an account"
Questions (game FAQ)
```

- **390**: aperture 40svh; h1; service chooser as a vertical list of 96 px ServiceCards (aperture thumb left, name, line, count when ≥ 10).
- **ServiceCard** link goes to the service path. "24/7 support →" link sits beside the chooser's h2 when published terms allow (STATS234).
- **States**: all services off → one PanelState "Nothing is available for Mobile Legends yet" with "See all games". Unavailable game (placeholder) → the same, and the page stays `index` only if the owner wants placeholder pages indexed (today it is published).
- **Motion**: Portal passage on arrival from a GameCard.
- **Revised 13 November 2026:** the header aperture becomes a portal stage (same composition as the home hero, hub proportions); hovering or focusing a ServiceCard changes the portal's view; poster at 40svh on phones; placeholder games show an empty portal. See [threejs-experience-spec.md](threejs-experience-spec.md) §7.
- **Keep**: GAMES185 ordering and badges; per-service count rules; featured purchase limits.

---

## 5. Boosting

### 5.1 Boosting list `/games/:slug/boosting`

**Job:** pick a fixed package or start a custom boost. **Register:** World (cards), Ledger (prices).

- Game bar (Boosting current).
- h1 "Mobile Legends boosting".
- A **Custom boost** panel first (full width): rank stage preview with two emblems, one line ("Pick your current and target rank. See an estimate as you choose."), primary "Build a custom boost". This is the most flexible product, so it leads.
- h2 "Packages": PackageCards in a grid (3 columns at 1440, 2 at 768, 1 at 390). Each card shows the from → to rank emblems, so packages are visually distinct (audit §7.1, item 6).
- Filters only when more than 9 packages: rank range, mode.
- Empty: "No packages right now. Build a custom boost instead." with the custom action.
- **Revised 13 November 2026 (≥ 1024):** left 8 columns hold h1, the Custom boost panel (no stage inside it) and the packages grid at 2 columns; the right 4 columns hold a sticky **Climb preview** stage with a text line "Preview: Epic V to Legend V" that shows the hovered or focused package's published endpoints, defaulting to the representative custom climb. Below 1024 there is no preview stage and every card keeps its emblem pair. See [threejs-experience-spec.md](threejs-experience-spec.md) §9.1.

### 5.2 Custom boost configurator `/games/:slug/boosting/custom`

**Job:** describe the climb and request a quote. Primary action per step (03 §4.2). **Register:** Ledger with one World element (the rank stage).

```
1440
Stepper: Goal · Details · Review
┌──────────────── 8 cols ────────────────┬──────── 4 cols (sticky) ────────┐
│ h1 "Custom boost"                      │ Summary                          │
│ ┌──────── Rank stage (aperture) ─────┐ │  Mythic III ★2 → Mythic Glory    │
│ │  [Current emblem] ═══path═══▶ [Target emblem] │  Mode · Heroes · Delivery │
│ └────────────────────────────────────┘ │  Estimate  USD 23.75             │
│ Current rank   (radio cards, 10 ranks) │  "Staff confirm the final price."│
│ Division / stars  [−] 2 [+]            │  [Continue]                      │
│ Target rank    (radio cards)           │                                  │
│ Division / stars  [−] 0 [+]            │                                  │
└────────────────────────────────────────┴──────────────────────────────────┘
```

**Rank stage**

> **Revised 13 November 2026:** in the Light and Full tiers the stage renders the Three.js **Rank Ascent** — ten plinths with division notches, current and target tokens with star pips, a solid jade path one segment per rank level crossed, and a loadout tray for chosen options (no win-rate visual) — derived from the real form state, never computing a price; clicking a plinth sets the target through the target card's own handler. It stays at the top of Goal and Details and is never sticky (a 120 px strip below 1024 on Details), and is removed on Review. The CSS stage specified below is the static tier and fallback. See [threejs-experience-spec.md](threejs-experience-spec.md) §8.

- Two emblem plates on a 3D stage: `perspective: 900px`; current emblem at `translateZ(0)` left, target at `translateZ(60px)` right; a lit path (an SVG line with a jade gradient stroke) between them whose length reflects the number of steps between the ranks (capped visually).
- **On change** of the target: the target plate moves along Z and X to its new place (`--dur-world`, `--ease-enter`), the path grows or shrinks, and the summary estimate counts to its new value ("Money settles", 300 ms). No pointer tilt, no idle motion.
- Reduced motion: emblems and path update instantly.
- The stage is `aria-hidden="true"`; the same information is in the radio groups and in a visually hidden live summary: "From Mythic III, 2 stars to Mythic Glory. Estimate USD 23.75."
- Emblem images: the existing ten MLBB rank images (RANK198), loaded as AVIF/WebP with the neutral fallback.

**Rank inputs**
- Rank: radio cards in a scrollable row (390: 2 columns grid of 10 cards; 1440: 5 × 2). Each card: emblem 48 px, rank name. Selected: 2 px jade border + check icon.
- Division and stars: Stepper input (− value +) with direct entry, bounds from the catalog; errors inline ("Mythic has 0 to 24 stars").
- Targets lower than or equal to the current rank are not selectable (disabled cards with the reason as text "Pick a rank above your current one").

**Details step**: grouped fieldsets: Mode; Heroes and lanes (Combobox with linked lanes, as today's linked choices); Win-rate preference (radio cards: No preference, Above 80% +100%, 100% +200%, as the catalog defines); Delivery (radio cards with premiums from the catalog); Account details (MLBB ID, Zone ID, prefilled); Notes. Premium labels come from the catalog text; nothing is hard-coded.

**Review step**: summary list, estimate, coupon field, terms box + ConsentCheckbox, "Request a quote".

**390**: single column. The stage is 180 px tall above the inputs. The summary becomes the mobile action bar ("Estimate USD 23.75 · Continue"); tapping the estimate opens the summary in a sheet.

**States**: estimate loading → the figure shows a 2-line skeleton while keeping its width; estimate failure → "We couldn't calculate an estimate. You can still continue; staff will quote." with Try again; validation errors from `/validate` attach to their fields; draft restored → a quiet notice "We restored your last choices" with "Start over".

**Keep**: catalog keys and star bounds (18); linked choices; premiums add independently to the same base (CATALOG167); MLBB ID and Zone ID required; draft restore; remove the `slug === "mobile-legends"` branches in favour of catalog flags (audit §7.2), with no change in behaviour.

### 5.3 Package detail `/games/:slug/packages/:pack`

**Job:** choose a variant and continue. **Register:** World (media), Ledger (buy panel).

```
1440: media (7 cols): rank emblem pair in aperture, then "What's included" and "How it works" disclosures
      buy panel (5 cols, sticky): h1 name · variant radio cards · price block · time · [Continue] · favourite
390:  aperture (rank pair) · h1 · price · variants · included · action bar [Continue]
```

- Price block per 02 (discounts struck, badge, new price; ranges without "From").
- Availability alerts: "Notify me when available" when a variant is out (existing availability feature).
- Steps 2–3 per 03 §4.1. On phones, Details and Review are full pages within the stepper; at `lg` Review opens as a Dialog over the detail.
- **Revised 13 November 2026:** the media aperture becomes a **package stage**: the Rank Ascent in fixed mode with exactly the package's published endpoints and the path lit; it frames once and stays still (no inspect). Inclusions, price and time stay in the buy panel. See [threejs-experience-spec.md](threejs-experience-spec.md) §9.2.

---

## 6. Shop

### 6.1 Shop list `/games/:slug/shop`

**Job:** find the right top-up. **Register:** World (item art), Ledger (prices).

- h1 "Mobile Legends shop". ListFilters: search; Filters sheet with Region, Type (diamonds, passes, bundles), Delivery (the customer-facing delivery categories from the catalog, such as instant to your ID or instant code), Price range; Sort (Recommended, Price low–high, Price high–low).
- Grid: ShopItemCard, 4 columns at 1440, 3 at 1024, 2 at 390 (cards 1:1 art, name, region flag + name, price bold champagne).
- **Item art variety:** the card uses each item's own art. Where several items share the same art (the audit found repeated diamonds), the card shows the **amount** large over a quiet surface instead of repeating identical art: "86" set at `--fs-h1` with "Diamonds" below, region flag in the corner. This is chosen per item type in data, not by guess.
- Pagination: "Load more" (02 §6.2).
- SSR first page; facets may load after (filter button busy until ready).
- **Keep**: server prices only (5); region flags (SHOP182); no "From"; SHOP181 ordering; effective-price sorting with discounts.

### 6.2 Shop item `/games/:slug/shop/:id`

```
1440: art aperture (5 cols) | buy panel (7 cols): h1 · region · delivery category badge (customer wording from the catalog; never supplier names, sourcing or markup, SUPPLIER171) ·
      Account restrictions notice (only where the item has one, e.g. Global vouchers) ·
      options · quantity · price block (from /price) · [Continue]
390:  art · h1 · price · options · restrictions · action bar
```

- Steps: Choose (options, quantity) → Details (recipient: MLBB ID + Zone ID, or code delivery as configured) → Review (from `/quote`; terms; consent; "Continue to payment").
- Quantity errors from the server shown on the field.
- **Keep**: leave guard; consent with the button **enabled**; the shop's checkbox gets a `name` (audit a11y item 5); restrictions notice only on items that carry it (FAZER206).
- **Revised 13 November 2026:** shared-art items whose existing amount tile resolves to Diamonds get an **item stage** in the media column: a crystal cluster sized by a fixed tier of that same amount (a scale cue, never a count), with "Turn left", "Turn right" and "Reset view" buttons. Every other item keeps its image or amount tile. Amount, region, restrictions, delivery and price stay HTML. See [threejs-experience-spec.md](threejs-experience-spec.md) §9.3.

---

## 7. Accounts

### 7.1 Accounts list `/games/:slug/accounts` and `/accounts`

**Job:** find an account worth buying. **Register:** World.

- h1 "Mobile Legends accounts" (or "Accounts" on `/accounts` with a game filter). ListFilters: Rank, Region, Price, Hero count, Skin total, Has video.
- Grid: ListingCard (3 columns at 1440, 2 at 768, 1 at 390).
- After the list: "Looking for a specific account?" panel with "Request an account" (opens the pre-sales conversation, WANTED174) and, when wanted accounts exist, the wanted list with "Sell your account".
- `/accounts` gets a server loader (03 §3.3).

### 7.2 Account listing `/games/:slug/accounts/:id`

```
1440: gallery (7 cols): cover in aperture, thumbnails row, Video chip opens viewer
      panel (5 cols, sticky): h1 (rank + headline) · labelled facts (Rank, Region, Heroes, Skins total,
      Win rate, selling point) · price breakdown (Base, PLAYORA fee 5%, Total) · [Buy this account]
Below: Skin collections (closed disclosures by category) · Delivery and protection terms (readable disclosure)
390:  gallery (swipe with visible prev/next buttons) · h1 · facts · price breakdown · collections · terms · action bar
```

- MediaGallery and Viewer per 02. **No 3D** on listings (13 November 2026): the screenshots and video are the evidence ([threejs-experience-spec.md](threejs-experience-spec.md) §9.4).
- States: reserved by another buyer → "Someone is completing this purchase. Check back soon." with the action replaced; sold → 404 handling as today (missing = 404).
- **Keep**: account fee presentation (8); skin totals never summed from groups for display (TOTAL228); protected delivery in chat only (12).

---

## 8. News and reviews

### 8.1 News list `/games/:slug/news`

- h1 "Mobile Legends news". NewsCards (overlay treatment kept, D5): one large lead card (8 cols) + two stacked (4 cols) at 1440, then a 3-column grid; 1 column at 390.
- The two copy-pasted card implementations become one NewsCard (audit §7.2).

### 8.2 Article `/news/:article`

- **Register:** World header, reading body.
- Header: h1 (`--fs-h1`), author (default "PLAYORA Editorial Team"), date, game tag. Cover in an aperture at full content width (uncropped `full` variant, PANEL227).
- Body: 68ch column, `--fs-lead` paragraphs, image blocks and image rows open the shared viewer as one set, video blocks with native controls and captions when supplied.
- End: "More news" (3 NewsCards) and the game's service links.

### 8.3 Reviews `/games/:slug/reviews`

- h1 "Mobile Legends reviews". Summary: average (number + stars + "out of 5"), count, histogram as a 5-row bar list with text values (not a chart only). Then ReviewCards with staff responses as disclosures. No heading per review.
- Empty: "No reviews yet" (small).

---

## 9. Purchase review and payment (shared)

### 9.1 Review step

**Register:** Ledger. Dialog `lg` (760 px) at ≥ 768; full page at < 768.

```
h2 "Review your order"
Item line: thumbnail (48 px) · name · variant/options
Summary list (label | value, values right-aligned, tabular):
  Subtotal            USD 29.90
  Discount (−20%)    −USD 5.98      (when applied)
  Coupon SPRING      −USD 1.00      (when applied)
  ───────────────────────────────
  Total               USD 22.92     (--money, --fs-h3)
For accounts: Base · PLAYORA fee (5%) · Total
Details used: MLBB ID 123456789 (mono) · Zone 1234 · [Edit]
Terms box (scrollable, 240 px max) + "Open full terms"
[ ] I accept the order terms (version, date)
[Continue to payment]   [Back]
```

- On submit: `request_key` is written to the URL first; the button shows "Placing order…"; a 409 shows "We couldn't confirm your order yet." with "Check again" (invariant 2).
- If the server reports a changed price: the changed lines highlight (icon + "Changed" label), consent resets and the polite region announces it (invariant 1).

### 9.2 Payment section `/orders/:id/payment`

```
h2 "Payment"
Amount due      USD 22.92
Wallet          USD 30.00 cash · USD 0.00 credit   (credit used first where eligible, per policy)
After payment   USD 7.08 cash
[Pay USD 22.92]
```

- Insufficient funds: the shortfall is stated and the primary becomes "Top up USD 4.90", which opens the top-up dialog prefilled with the shortfall (respecting the minimum top-up from policy; if the minimum is higher, the dialog says so).
- Blocked states, each with its reason and no button: checkout paused; wallet frozen; quote and contract mismatch ("This order's price changed. Review it again." with a link); currency not USD.
- Success: the section turns into a confirmation: check icon, "Paid USD 22.92 from your wallet", and the next step ("PLAYORA is assigning a booster" or delivery status). Not a toast only.
- **Confirmation moment (13 November 2026):** when `contract.payment_state === "settled"`, the order is still `queued` with no assignment (and, for shop, no delivery result or refund yet), the success block's last child is a short **Portal opens** moment (MLBB: lobby-entry variant; 1.6 s; the ordered target or item seen beyond the portal, nothing shown as played or assigned), on first observation in this browser only, with a visible "Skip animation" button, no sound and no replay on polling, refresh or Back. The text and next action above it are complete without it. See [threejs-experience-spec.md](threejs-experience-spec.md) §10.
- **Keep**: wallet pay guards and double-submit ref (3).

---

## 10. Sign-in pages

`/login` (customer), `admin./login`, `pro./login`.

**Register:** World on the left (still aperture with gate art at ≥ 1024; none at 390), Ledger panel on the right.

```
1440: aperture 6 cols (still gate art, no lightning loop) | panel 4 cols centred:
      portal mark + "Sign in to PLAYORA" / "PLAYORA Admin" / "PLAYORA Pro"
      [Continue with Google]   ── or ──   Email [            ] [Send code]
      consent sentence (below Send code, UX159)
      → step 2: "Enter the code we sent to a…@…" OTP [      ] [Verify] · Resend in 0:42 · Use another email
      → staff: Authenticator code [      ] [Verify] · "Use a recovery code"
      Lost access to your email → Dialog
390:  portal mark, panel full width, no art
```

- Errors inline on the field ("That code has expired. Send a new one.").
- **Keep**: independent portals (11); paste and autofill on OTP; staff MFA every sign-in; recovery dialog (UX163); consent placement.

---

## 11. Information pages

| Page | Spec |
|---|---|
| **How it works** `/how-it-works` | h1, then four sections: Buying (stepper explained), Paying (wallet, top-up, NOWPayments, withdrawals), Safety (protected delivery, step-up, credentials only in protected chat forms), Selling. Copy from the CMS instead of hard-coded text (audit §4.1), with the current text as the initial content. 68ch reading column. |
| **Contact** `/contact` | h1 "Contact PLAYORA". Two panels: "Message us" (signed in: New conversation; signed out: "Sign in to message us"), "Other ways" (email `mailto:`, Discord, WhatsApp, Instagram from the CMS, real marks). Hours only if published. |
| **Terms and policies** `/terms`, `/policies/:kind` | Reading layout: sticky contents list (3 cols at 1440; a "Contents" disclosure at 390), body 68ch, version and date at top, "Print" button, version picker when `?version=` history exists. Print stylesheet per 02 §2.5. |
| **Error pages** | 02 §6.2. 404 "We can't find that page" + "Go to home" and "All games"; 503 "This part of PLAYORA is unavailable for a moment" + Try again; offline handled. |

---

## 12. Customer workspace

All Ledger. Workspace shell (§1.2).

### 12.1 Overview `/account`

**Job:** answer "What needs me now? What is happening? Where do I ask?"

```
h1 "Hello, Name" (or "Your account")
Needs you (only if any): rows led by the action — "Pay for order 4F2A · USD 22.92 [Pay]",
   "Accept the quote for order 7C10 [Review quote]", "Reply to PLAYORA in order 7C10 [Open messages]"
In progress: up to 5 order rows (status pill, item, last update) + "All orders"
Wallet: cash and credit in --money, [Top up] [Withdraw] (withdraw only if cash > minimum)
Selling: only if the customer has sales; one row per sale with whose move
Help: "Message PLAYORA" link
```

- Empty account: one panel "Start with a game" with the live game's service links. No zero-value tiles or lifetime totals (DESIGN_DIRECTION).
- **Keep**: OVERVIEW229's work-first order; `.customer-overview` and `.account-overview` separation dissolves into the new component, but the booster home keeps its own template (§13.1).

### 12.2 Orders `/orders`

- h1 "Orders". ListFilters (search by order ID or item; Filters: status group, product type, date). Rows: one link each, no underline (LISTS232): item thumbnail (32 px), item name, order ID (mono), StatusPill, total (`--money`), updated date. 390: stacked rows.
- Load more. Empty: "No orders yet" + "Browse Mobile Legends".

### 12.3 Order detail `/orders/:id/*`

Record shell (§1.4).

| Section (URL) | Content |
|---|---|
| Overview | What you bought (details, options, IDs), timeline using `orderClarity` (From → To, who, why), totals |
| Messages | ChatThread + Composer; in-chat forms; protected fields |
| Progress (boost) / Delivery (shop, accounts) | Boost: session schedule, progress updates, proof; shop: delivery status, codes in ProtectedField; accounts: protected delivery and acknowledgement action |
| Payment | §9.2; after payment, the receipt (amount, sources: cash/credit, date, invoice links where relevant) |
| Help | Report a problem (FLOW231 steps), case status, refund decision with the outcome before acceptance |

- Next-step banner examples: "Pay USD 22.92 to start" [Pay]; "PLAYORA sent a quote" [Review quote]; "Confirm you received the account" [Confirm receipt]; none when PLAYORA is acting.
- **Moments (13 November 2026):** a custom request in state `submitted` shows the **Request received** moment (the portal drawn, closed and dark) after the existing "No payment is due" text; a completed shop order (no refund) shows the **Completed** moment in its Delivery completion block, and a completed boost only if a customer-visible refund indicator exists to rule out a refund. No moment for order creation, payment checking, quote acceptance, assignment, accounts completion, or any ended or refunded order. Exact conditions: [threejs-experience-spec.md](threejs-experience-spec.md) §10.2.
- **Keep**: drafts across sections (15) with `RecordDraftBoundary` now mounted in this tree (audit §6.1); one session read and grouped polling (03 §9); customers never see pay state of boosters (FLOW230).

### 12.4 Wallet `/account/wallet`

```
h1 "Wallet"
Balance panel: Cash USD 30.00 · Credit USD 5.00 (credit: "Spend on Shop, Accounts and Boosting" per grant categories)
[Top up] [Withdraw]
Pending: invoices waiting / withdrawal requests (status pills)
History: SegmentedControl All / Cash / Credit · filters · rows (date, description linked to source, amount ±, balance)
```

- **Top-up dialog**: amount (USD, min from policy), fee line (customer-paid, from policy), a sentence saying the coin and network are chosen on the NOWPayments page; "Continue to NOWPayments" (external icon). Return state polls with clear outcomes: Waiting for payment, Confirming, Credited (amount settles), Expired, Failed.
- **Withdraw dialog**: amount (max = available cash; min from policy), network fixed "USDT on BNB Smart Chain (BEP-20)", address (mono, validated), review lines (you receive, PLAYORA covers sending fees per policy), step-up verification, "Withdraw USD 40.00". Pending request shows its hold and status.
- **Keep**: withdrawal rules (9); allow-listed redirect (4); paused state never simulated.

### 12.5 Selling `/sell`, `/sell/new`, `/sell/:id`

- `/sell`: h1 "Selling". Rows per sale with whose move and next action; "Sell an account" primary.
- `/sell/new` and `/sell/:id/edit`: **full-page stepped flow** (03 §4.5): Game → Describe → Media → Review. "Save draft" on every step (quiet button, with "Saved 2 min ago"). Media step uses named Uploader slots: Profile screenshot (required), All seasons match and win rate, Any other, Elite and higher skins video (required). Review step: ownership declaration (required checkbox), summary, "Submit for review".
- `/sell/:id` workspace: record shell; sections Overview, Messages, Offer (offer amount, fee −10% breakdown, consent bound to exact figures, "Accept offer"), Listing (published state, seller discount request), Payout (recorded payout receipt).
- **Keep**: sell requirements (17); seller-discount consent binding (1); no fabricated verification records.

### 12.6 Messages `/support`, `/support/:id`

- Inbox: h1 "Messages", "New conversation" opens an inline panel (LISTS232), ListFilters, conversation rows (subject, game, whose-move pill, last activity). Unread rows: bold title + dot + visually hidden "unread".
- Thread: record shell with ChatThread full height; Composer fixed at the bottom of the thread region (above the bottom bar on phones).
- **Keep**: separate public and internal drafts (staff); pre-sales "Request an account" subject.

### 12.7 Notifications, saved items, reviews, alerts, privacy, settings

| Page | Spec |
|---|---|
| Notifications | List grouped by day; each item links to its exact record section; "Mark all as read". |
| Saved items `/favorites` | Grid of the saved products' own cards; remove via IconButton with undo toast. |
| Reviews `/reviews`, `/reviews/:id` | Orders eligible for review first ("Review your boost" rows), then written reviews; review form with star radio group (keyboard accessible) and text. |
| Availability alerts `/availability` | Rows of watched items with status and Remove. |
| Privacy `/privacy` | Data export and deletion requests; deletion stays disabled until the owner enables a retention policy, shown as an explanation, not a disabled button with no reason. |
| Settings group | One page per topic with a shared settings sub-nav: Profile, Security (authenticator, recovery codes), Sessions (list with "Sign out" per session, current marked), Recovery, Preferences (notifications as Switches). Split out of `identity.tsx`. |

---

## 13. Booster portal (`pro.`)

All Ledger. Workspace shell with booster nav (03 §2.5).

### 13.1 Home

```
h1 "Today"
Next session: order, time (local and customer time zone), [Open order]
Needs you: access requests to make, proof due, sessions to confirm (action-first rows)
Assigned orders: up to 5 rows
Pay: agreed pay this month in --money and "Earnings →" (no wallet spectacle)
```

### 13.2 Orders (queue)

ListFilters (status, game, date) + DataTable (390: cards): order, game, goal, next session, status pill. The queue shows **assigned** work only.

### 13.3 Order workspace

Record shell. Sections: Overview (goal, customer preferences, agreed pay), Messages, Sessions (calendar for this order; propose, confirm, reschedule with reasons), Access (request protected access; ProtectedField reveal with timeout), Progress & proof (Uploader for proof; progress updates; "Request completion").
**Keep**: protected reveal (12); neutral `review_hold`/`review_finished` wording for boosters (FLOW230); proof upload and scheduling unchanged.

### 13.4 Calendar

Week view at ≥ 1024 (7 columns, hours down), agenda list below 1024 (default on phones). Sessions as blocks with order and status; selected person filter for staff use (shared component). Keyboard: arrow keys move days; Enter opens a session popover.

### 13.5 Earnings and wallet

- Earnings: DataTable of earnings (order, agreed, final pay where set, status, released date) and detail page with the reason for any final-pay change (FLOW231).
- Wallet: same pattern as the customer wallet (§12.4) with booster rules (credit shown only when non-zero).

---

## 14. Admin (`admin.`)

Admin pages follow **templates**. Each module maps to one template, so the 45 routes do not need 45 designs. All are Ledger, compact density by default.

### 14.1 Templates

| Template | Layout | Used by |
|---|---|---|
| **A. Queue list** | Page header (h1, primary action) · ListFilters · saved views as SegmentedControl · DataTable · bulk actions bar (appears when rows are selected) · numbered pagination | Orders, Messages, Submissions, Shop deliveries, Withdrawals, Deposits, Cases, Refunds, Customers, Boosters, Staff, Reviews moderation, Jobs, Alerts |
| **B. Record workspace** | Record shell (§1.4) · sections as sub-routes · right rail (lg+) with record facts and quick actions | Order workspace, Customer/booster person (with wallet), Submission, Case, Refund, Account listing |
| **C. Editor** | Page header with draft status ("Draft saved 10:42", "Published version 302") · two columns: form (8 cols) and live customer preview (4 cols, labelled "Customer preview", returns to the editor) · sticky footer bar with Save draft / Preview / Publish · leave guard as a Dialog | Catalog editor, Shop product editor, News editor, Site content, Discounts, Coupons, Policies, Wanted accounts |
| **D. Ledger view** | Filters by date range · summary figures row · DataTable · export CSV | Finance views (wallet activity, payments, payouts, booster earnings, reconcile), Reports |
| **E. Settings form** | Grouped fieldsets · each change requires step-up where the server requires it · confirmation dialog naming the effect | Wallet settings, Payment policy, Supplier connections, Privacy (owner) |

### 14.2 Key pages

| Page | Notes beyond its template |
|---|---|
| **Overview** | Counts as actionable tiles that link to filtered queues ("Orders needing a quote: 3"), alerts list, owner audit for owners. No vanity charts. |
| **Orders list** (A) | Columns: order, customer, game, product, status (whose move), total, assigned booster, updated. Saved views: Needs quote, Needs assignment, In progress, Cases open. |
| **Order workspace** (B) | Sections: Overview, Messages (public and internal tabs with separate drafts), Assignment (booster, pay terms; every bad field named at once and focus to the first, FLOW231), Quote, Payment, Fulfilment, Final pay, History. Breadcrumbs: Orders › Needs quote › Order 4F2A (keeps the filtered list). |
| **Catalog editor** (C) | Sections in a left outline (Form fields, Options, Pricing, FAQ, Media, Publication); preview of the public form; publish requires recent verification; version history list. |
| **Shop and suppliers** | Supplier library (A with "Not added to drafts / Already added" filter), routing and automation settings (E), price-sync alerts as a top attention list (PRICESYNC174). |
| **Accounts inventory** (A + B) | Two tabs: PLAYORA-owned, Seller consignment (ACCOUNTS175). |
| **Finance** (D/E) | Sub-routes per 03 §2.5; each view deep-linkable; money in `--money`, signed amounts with + / − and words ("Credit", "Debit"), not colour alone. |
| **News editor** (C) | Block editor (paragraph, image, image row, video); slug derived from title when omitted (NEWS199); preview approval before publish. |
| **Grant dialog** | Shared field validation, 10-character reason (GRANT229), result next to Confirm. |

**Keep**: staff MFA and step-up (10, 11); owner-only gates hidden for others; plain panel background (D6); no `admin` boolean-prop forks (shared model code, separate role views).

---

## 15. Route coverage

Every route in the audit's §4 has a spec.

| Route(s) | Spec |
|---|---|
| `/` | §2 |
| `/games` | §3 |
| `/games/:slug` | §4 |
| `/games/:slug?service=boost` → `/boosting` | §5.1 |
| `/games/:slug/services/:service` → `/boosting/custom` | §5.2 |
| `/games/:slug/packages/:pack` | §5.3 |
| `/games/:slug/shop`, `/shop/:id` | §6 |
| `/games/:slug/accounts`, `/accounts/:id`, `/accounts` | §7 |
| `/games/:slug/news`, `/news/:article` | §8.1–8.2 |
| `/games/:slug/reviews` | §8.3 |
| `/terms`, `/policies/:kind`, `/how-it-works`, `/contact`, 404 | §11 |
| `/login` (three portals) | §10 |
| `/account` | §12.1 |
| `/orders`, `/orders/:id` | §12.2–12.3 |
| `/account/wallet` | §12.4 |
| `/sell`, `/sell/new`, `/sell/:id` | §12.5 |
| `/support`, `/support/:id` | §12.6 |
| `/notifications`, `/favorites`, `/reviews`, `/reviews/:id`, `/availability`, `/privacy`, settings group | §12.7 |
| Booster: home, orders, order detail, calendar, wallet, earnings, earning detail, notifications, settings | §13 |
| Booster support `/booster/support/:id` | Redirect kept → §13.3 Messages |
| Admin: Workspace, People, Catalog, Commerce, Money, Content, Operations groups | §14 |

## 16. Not covered and next steps

- **Copy.** Headlines and button labels here are working text that follows the rules in 03 §8. Final wording needs the owner's copy review.
- **Art.** New service scenes and rank-pair compositions for PackageCards use existing assets where they exist. Any new generated art needs the existing rights review.
- **Rendered preview.** Static specifications cannot prove the look. After approval, a rendered preview of the homepage, game hub, custom boost and purchase review at 390, 768 and 1440 is the next deliverable, reviewed under the senior design gate.
- **Unverified technical points**, to confirm in R1: tabular figures in the shipped Mona Sans build; `appearance: base-select` and anchor positioning support across the browser matrix (fallbacks are specified); the 3D experience's measured cost against the budget categories of [threejs-experience-spec.md](threejs-experience-spec.md) §15 (the World depth budget is superseded).
