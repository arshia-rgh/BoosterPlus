# PLAYORA redesign — 03. UX architecture

12 November 2026 · Specification for review. Direction C approved 12 November 2026; the owner accepted every proposal marked [Dn] as recommended ([01-visual-directions.md](01-visual-directions.md) §6.1). No application code is changed by this document.

This document is independent of the visual direction. It defines structure, navigation, URLs, journeys, responsive behaviour, states and accessibility architecture. It **does not add product features or change business rules.** Every journey keeps the API calls, guards and invariants listed in [00-audit.md](00-audit.md) §5. Where a proposal needs an owner decision, it is marked **[Decision Dn]** with the number from 01 §6.1.

---

## 1. Principles

1. **Pick game → pick service → act.** Every public page is at most two taps from a buyable product.
2. **Task first, atmosphere second.** Art frames the decision. It never pushes the decision below the first screen.
3. **One pattern per job.** One stepper, one consent, one filter, one pager, one money formatter, one dialog.
4. **Calm money.** Payment, wallet and order screens have no art, no motion beyond feedback, and exact figures. The one exception is a short, skippable confirmation moment shown after the server has confirmed the outcome, below its text and next action ([threejs-experience-spec.md](threejs-experience-spec.md) §10; revised 13 November 2026).
5. **Honest emptiness.** Empty, unavailable and loading content takes the smallest possible space. It never fills a section.
6. **Always know who acts next.** Every order, sale and conversation shows whose move it is and what that move is.
7. **Nothing is lost.** Drafts, filters, scroll position and form input survive polling, navigation and step-up verification.

---

## 2. Information architecture

### 2.1 Storefront sitemap (`playoragames.com`)

```
/                                   Home
/games                              All games
/games/:slug                        Game hub
  /games/:slug/boosting             Boosting: packages + custom          [D8: was ?service=boost]
  /games/:slug/boosting/custom      Custom boost configurator            [D8: was /services/:service]
  /games/:slug/packages/:pack       Package detail
  /games/:slug/shop                 Shop list
  /games/:slug/shop/:id             Shop item
  /games/:slug/accounts             Accounts for this game
  /games/:slug/accounts/:id         Account listing
  /games/:slug/news                 News for this game
  /games/:slug/reviews              Reviews
/accounts                           Accounts across games (SSR, see §3.3)
/news/:article                      Article
/how-it-works  /contact  /terms  /policies/:kind
/login                              Customer sign-in
(404 / error)
```

Customer workspace (signed in, same host):

```
/account                 Overview
/orders  /orders/:id     Orders; order sections as sub-paths (§2.4)
/support /support/:id    Messages
/account/wallet          Wallet (top-up, withdraw, history)
/sell  /sell/new  /sell/:id   Selling
/notifications
/favorites  /reviews  /reviews/:id  /availability   (secondary)
/account/settings  /security  /sessions  /recovery  /preferences  /privacy
```

### 2.2 Global header behaviour [D2]

| Situation | Games | Boosting / Shop / Accounts / News |
|---|---|---|
| One live game (today: MLBB) | Mega-menu with the live game and "More games coming" | Go straight to `/games/mobile-legends/<service>`. The link text stays plain ("Shop"); the game bar on arrival names the game. |
| Two or more live games | Mega-menu with all live games | Open a small popover: "Shop for which game?" listing live games that offer that service. Remembers the last game chosen in this session. |
| A service is off for every live game | — | Link hidden. If it is off for the current game only, the game bar shows it disabled with the reason as tooltip text ("Shop isn't available for this game yet"). |
| User is inside a game | — | Header links point to **that** game's sections. |

Rationale: the audit found Shop, Accounts and News reachable only from inside a game, and game choice at the bottom of a 5,400 px phone homepage. This is the main IA change and needs release of the 23 September "no global nav" decision.

### 2.3 Game hub structure

```
Header
Game header (aperture, ~40% of first screen at lg; ~46svh on phones)
  h1 game name · status line · fact line (figures, rules apply) · primary actions
Service chooser (live services as ServiceCards; one row)
Featured offers (only if any are published and active)
Wanted accounts (only if any; with "Request an account")
FAQ (game)
Footer
```

Sub-pages (`/boosting`, `/shop`, `/accounts`, `/news`, `/reviews`, details) show the **game bar** instead of the game header. The audit's "game hero repeats on every sub-page" problem is removed.

### 2.4 Customer order detail structure

The order keeps its persistent shell (record ID, status, whose move, total) and its sections. Sections become **links with their own URL** so they can be shared, deep-linked from notifications and restored after reload:

```
/orders/:id                → Overview (default)
/orders/:id/messages
/orders/:id/progress       (boost) or /delivery (shop, accounts)
/orders/:id/payment
/orders/:id/help
```

All sections stay mounted (`keepMounted`) so chat drafts survive switching (invariant 15). The old in-page section state maps to these paths with no redirect needed, because sections were never separate URLs. Notifications link to the exact section.

### 2.5 Portal navigation

**Customer workspace** (left rail at `lg+`, bottom bar below 768, top tabs at `md`):

| Primary | Icon (Phosphor) | Badge |
|---|---|---|
| Overview | `house` | — |
| Orders | `receipt` | Count of orders waiting for you |
| Messages | `chats-circle` | Unread count |
| Wallet | `wallet` | — |
| Selling | `tag` | Count of sales waiting for you |

Secondary items (in the avatar menu and at the bottom of the rail): Saved items, Reviews, Availability alerts, Notifications, Settings. The bottom bar has the five primary items only (bottom-nav limit of five).

**Booster portal** (`pro.playoragames.com`):

| Primary | Icon |
|---|---|
| Home | `house` |
| Orders | `list-checks` |
| Calendar | `calendar-dots` |
| Earnings | `coins` |
| Wallet | `wallet` |

Notifications in the header bell; settings in the avatar menu.

**Admin** (`admin.playoragames.com`): grouped left sidebar, collapsible to icons at `lg`, a module search (⌘K / Ctrl+K) and full breadcrumbs. Each module gets a distinct icon:

| Group | Modules (icon) |
|---|---|
| Workspace | Overview (`gauge`), Orders (`receipt`), Messages (`chats-circle`), Calendar (`calendar-dots`), Activity (`pulse`) |
| People | Customers (`users`), Boosters (`user-gear`), Staff (`identification-badge`) |
| Catalog | Catalog editor (`books`), Coupons (`ticket`), Discounts (`percent`) |
| Commerce | Shop products (`storefront`), Shop deliveries (`package`) *(new nav entry for an orphaned route)*, Suppliers (`plugs-connected`) *(new nav entry)*, Accounts inventory (`user-square`), Wanted accounts (`magnifying-glass`), Submissions (`tray-arrow-down`) |
| Money | Finance (`bank`) with sub-routes, Refunds (`arrow-u-up-left`) |
| Content | News (`newspaper`), Site content (`layout`), Media (`images`), Reviews (`star`) |
| Operations | Reports (`chart-bar`), Jobs (`gear-six`), Alerts (`bell-ringing`), Privacy (`shield-check`, owner only) |

Customers and Team appear **only** in the sidebar (the audit found them duplicated in the Overview sub-nav). Owner-only modules are hidden for other roles, not shown disabled.

**Finance sub-routes** replace the `<button aria-current>` view switcher so each view can be deep-linked:

```
/finance/withdrawals  /deposits  /wallet-activity  /cases  /payouts
/finance/booster-earnings  /payments  /wallet-settings  /policy  /reconcile
```

---

## 3. URL model

### 3.1 Changes [D8]

| Current | Proposed | Handling |
|---|---|---|
| `/games/:slug?service=boost` | `/games/:slug/boosting` | 301 from the query form; canonical moves to the path |
| `/games/:slug/services/:service` (custom boost) | `/games/:slug/boosting/custom` (single custom service) or `/games/:slug/boosting/:service` (when a game has several custom services) | 301; keep the old path working for existing links |
| Guessed `/games/:slug/services/boosting` | Redirects to `/games/:slug/boosting` | Today a 404 mislabelled "Custom boosting" |
| Order sections in client state | `/orders/:id/<section>` | New paths; no redirect needed |
| Finance views in client state | `/finance/<view>` | New paths |

All other URLs stay. `/accounts/:id` keeps its 302 to the per-game route.

### 3.2 SEO requirements for URL changes

- Canonicals move to the new paths; sitemaps list only canonical paths.
- Redirects are server-side 301s in the loader, before render.
- The no-JavaScript content guarantee (invariant 19) is retested on every changed route.
- Merged IDs keep their 301 to the survivor; missing items 404; upstream failure 503.

### 3.3 `/accounts` server rendering

`/accounts` is client-only today and shows "Loading…" in server HTML for a revenue page (audit §7.2). It must get a loader like `/games/:slug/accounts`. This is a data-loading change behind the same API, not a new feature.

---

## 4. Primary journeys

Each journey lists the target path, the change from today, and the invariants it must keep. Tap counts start from the homepage on a phone.

### 4.1 Fixed boost (journey 1)

```
Home ─ "Boosting" (header or service grid) ─▶ /games/mobile-legends/boosting
  ─ PackageCard ─▶ /games/mobile-legends/packages/:pack
      Choose variant (radio cards) ─ "Continue"
  ─▶ Step 2 Details: MLBB ID, Zone ID (prefilled from last order), notes
  ─▶ Step 3 Review (dialog on lg, full page on phones):
        summary · price (discount, coupon) · terms box · consent
        "Continue to payment"  → creates the order (request_key in URL first)
  ─▶ /orders/:id/payment: "Pay USD 24.90 from wallet" (or "Top up USD 4.90")
  ─▶ /orders/:id: status "With PLAYORA"; messages; progress; completion; review
```

- Taps to a buyable product: **2** (Boosting → package). Today: about 6 screens of scrolling, then 2–3 taps.
- Invariants: consent bound to price/coupon/discount/terms (1); idempotent creation with 409 "Check again" (2); wallet pay guards (3); MLBB ID and Zone ID required (18).

### 4.2 Custom boost (journey 2)

```
/games/mobile-legends/boosting ─ "Build a custom boost" ─▶ /games/mobile-legends/boosting/custom
  Step 1 Goal: RankStage (current rank + stars → target rank + stars), live estimate
  Step 2 Details: mode, heroes/lanes (linked choices), win-rate preference,
                  delivery speed, MLBB ID + Zone ID, notes
  Step 3 Review: estimate (not a final price), terms, consent → "Request a quote"
  ─▶ /orders/:id: "Waiting for PLAYORA's quote" → quote arrives (notification)
  ─▶ /orders/:id: Accept quote (consent bound to quoted price) → Payment → fulfilment
```

- The estimate is labelled as an estimate everywhere. The final price is staff's quote.
- A sticky summary shows the estimate: in the right column at `lg`, and in the mobile action bar as "Estimate USD 23.75 · Continue". The audit's live note found the old sticky summary overlapping content; the action bar reserves its space (`scroll-padding-bottom`, page `padding-bottom`).
- Draft restore keeps today's behaviour; the Goal step reads the draft before first render so the stage does not jump.
- Invariants: catalog keys and star bounds exact (18); estimate/validate/discount endpoints unchanged; consent rules (1).

### 4.3 Shop top-up (journey 3)

```
Home ─ "Shop" ─▶ /games/mobile-legends/shop (filters, sort; SSR list)
  ─ ShopItemCard ─▶ /games/mobile-legends/shop/:id
      Step 1 Choose: options, quantity (server /price)
      Step 2 Details: recipient (MLBB ID + Zone ID or code delivery as configured)
      Step 3 Review: /quote result, terms, consent → "Continue to payment" (reserve)
  ─▶ /orders/:id/payment → delivery (automatic or staff) → /orders/:id/delivery
```

- The shop uses the shared Stepper (replacing its own `shop-steps` with raw keys).
- **The button stays enabled without consent** and shows the error on the checkbox (aligns shop with boost/accounts; audit §7.2).
- Quantity price always from `/price` and `/quote`. The browser-side fallback in `shop/published-price.tsx:20` is removed (invariant 5).
- Leave guard kept.

### 4.4 Account purchase (journey 4)

```
"Accounts" ─▶ /games/mobile-legends/accounts ─ ListingCard ─▶ /games/mobile-legends/accounts/:id
   gallery + video · facts · price breakdown (base + 5%) · terms
   "Buy this account" ─▶ Review (dialog / page) ─ consent ─ "Continue to payment" (reserve)
 ─▶ /orders/:id/payment ─▶ protected delivery in chat ─▶ acknowledgement
```

- Fee shown as Base, PLAYORA fee (5%), Total, with half-up cents from the server (invariant 8). The "5%" label and "USD" come from data, not hard-coded strings (audit §7.2).
- "Looking for a specific account? Request an account" stays at the end of the list (WANTED174).

### 4.5 Account sale (journey 5)

```
"Sell your account" (home, header avatar menu "Selling", accounts list) ─▶ /sell/new
  Step 1 Game · Step 2 Describe (catalog intake fields, skin groups, totals)
  Step 3 Media: Profile screenshot (required), Seasons, Other, Elite+ skins video (required)
  Step 4 Review: ownership declaration (required) → "Submit for review"
  (Save draft available on every step; drafts save without required files)
 ─▶ /sell/:id: whose move · staff offer (−10%) · accept with consent bound to exact figures
 ─▶ publication · buyer · manual payout recorded by owner
```

- The 1,589-line dialog becomes a full-page stepped flow at `/sell/new` and `/sell/:id/edit` on phones and desktop, because it holds uploads and long input. A dialog is wrong for a multi-minute task with file uploads. **[Design choice, no business change.]**
- Required files are replaced, never cleared, during requested changes (invariant 17).

### 4.6 Wallet (journey 6)

```
Wallet chip ─▶ popover ─ "Top up" ─▶ /account/wallet?action=top-up (Sheet on phones, Dialog on desktop)
   amount (min from Finance policy) · fees (customer-paid, from policy) · total
   "Continue to NOWPayments" ─▶ external hosted invoice (allow-listed URL only)
 ◀─ return to /account/wallet?invoice=:id: status card polls until credited or failed
Withdraw: amount · USDT on BSC address (validated) · review · step-up verify · "Withdraw USD 40.00"
```

- The top-up dialog says plainly that payment happens on NOWPayments and returns here (trust at the hand-off point).
- `PAYMENTS_ENABLED=false` shows a calm paused state: "Top-ups are paused. Your balance is safe and orders already paid continue." No button. Never simulated (invariant 4).

### 4.7 Support (journey 7)

- **Help** in the header goes to `/contact`: public channels (email, Discord, WhatsApp, Instagram from the CMS) and, when signed in, "Message PLAYORA" which opens a new conversation. Signed out, that button says "Sign in to message us" and returns to the same place after sign-in. This fixes the mixed `/contact` and `/support` destinations.
- Order questions go to the order's Messages section, not to the general inbox.
- In-chat staff forms open in a Dialog; protected fields use ProtectedField.

### 4.8 Identity (journey 8)

- Three separate sign-in pages with the same Sign-in panel pattern and a clear portal name. No session reuse across portals (invariant 11).
- Step-up verification is a dialog opened by `403 recent_auth_required`, with one retry after success (invariant 10). The protected action's button stays in its busy state behind the dialog, so the user sees what will continue.

### 4.9 Booster (journey 9) and staff (journey 10)

- Booster home answers: next session, orders waiting for me, access I need, proof due, recent pay. Queue → order workspace keeps the same shell pattern as the customer order, with booster sections: Overview, Messages, Sessions, Access, Progress & proof.
- Staff: list → record pages with breadcrumbs back to the filtered list (filters in the URL). The draft leave prompt becomes a dialog on navigation attempt, not an inline alert at the top of a long page (audit §7.2).

---

## 5. Responsive behaviour

### 5.1 Layout by breakpoint

| Element | xs–sm (< 768) | md (768–1023) | lg–xl (≥ 1024) |
|---|---|---|---|
| Header | Logo, compact wallet chip, Menu → full-screen sheet | Same as phones, plus Help | Full header with links |
| Game header (hub) | Aperture 46svh, text below on the ground | Aperture 50% width beside text | Aperture 7 columns, text box 5 columns |
| Game bar | Scrollable links | All links visible | All links visible |
| Product grids | 1 column (accounts, packages); 2 columns (shop items, games) | 2–3 columns | 3–4 columns (container queries decide) |
| Product detail | Single column; sticky action bar at the bottom | Single column, wider media | Media 7 columns, buy panel 5 columns, sticky panel |
| Purchase review | Full page step | Dialog `lg` | Dialog `lg` |
| Filters | Sheet from bottom | Sheet from right | Popover |
| Customer workspace nav | Bottom bar (5) | Top tabs | Left rail |
| Admin | Not a target below 768 (read-only views must still work; editors show "Use a larger screen for editing" with read access) | Collapsed sidebar | Full sidebar |
| Tables | Stacked cards | Table with horizontal scroll region | Full table |
| Dialogs | Full-height sheets | Centred dialogs | Centred dialogs |

### 5.2 Mobile action bar

On product detail, purchase steps and the custom configurator below 1024 px, a fixed bar holds the price (or estimate) and the step's primary button. It reserves its height in the page's bottom padding and in `scroll-padding-bottom`, sits above `env(safe-area-inset-bottom)`, and is hidden while the on-screen keyboard is open (`visualViewport` height check) so it does not cover the focused field.

### 5.3 Orientation, zoom and input

- Landscape phones: aperture heights cap at 60svh; action bar stays.
- 200% zoom and 320 px width: no horizontal scrolling except data tables, which scroll inside a labelled region.
- Touch, mouse and keyboard all supported. Hover never carries information. `touch-action: manipulation` on controls.

---

## 6. States

### 6.1 State catalogue

| State | Pattern | Rules |
|---|---|---|
| **Loading (page)** | SSR content first; client-only regions show Skeleton shaped like the content | No full-page spinner. Under 300 ms show nothing |
| **Loading (action)** | Button busy state with stable label | Double-submit blocked by ref (as today) |
| **Empty** | PanelState Empty, small | Never a full section. Homepage hides empty sections entirely (e.g. no reviews → no review strip) |
| **Error (region)** | PanelState Error with Try again | Polling continues with backoff |
| **Error (form)** | Inline field errors + summary on submit | Focus rules in 02 §6.1 |
| **Error (page)** | Error page (404/403/500/503) | One next action each |
| **Offline** | PanelState Offline in affected regions; a single top banner if the whole page is affected | Auto-retry on `online` |
| **Success** | Inline confirmation in place (checkmark + sentence), toast for background actions | Never only a toast for a payment; payment success is a page state |
| **Validation** | On blur and on submit | Never on each keystroke |
| **Disabled** | Real `disabled` with a visible reason nearby | Prefer enabled buttons that explain errors. Disabled only when the action is truly impossible (e.g. paused checkout) |
| **Unavailable** | Muted card, "Coming later", not a link | Game, service or product |
| **Paused** | Calm notice with what still works | Checkout paused, supplier purchases off |
| **Stale** | Quiet "Updated N min ago" where timing matters | Figures: render nothing (STATS234) |
| **Changed underneath** | Inline notice + reset consent ("Price changed. Please review and accept again.") | Announced politely |
| **Waiting on someone** | StatusPill (whose move) + one-line next step | Every order, sale and conversation |

### 6.2 Page-family state matrix

| Page family | Loading | Empty | Error | Special states |
|---|---|---|---|---|
| Home | SSR; figures line reserves height and renders nothing until loaded | Hide reviews, featured, figures when absent | Section-level error hides the section | Only placeholder games live → hero shows "Services are paused" |
| Game hub | SSR | No featured offers → section absent | 503 page on upstream failure | All services off → "Nothing is available for this game yet", with a link to /games |
| Lists (shop, accounts, packages, news) | SSR first page; "Load more" busy | "No items match these filters" + Clear filters; or "Nothing listed yet" | Region error + Try again | Facets loading: filter button busy |
| Product detail | SSR | — | 404 / 503 | Sold out / reserved by someone else / paused: price shown, action replaced by the reason |
| Purchase steps | Price/quote busy on the price block only | — | Field errors; quote failure inline with retry | Price changed → consent reset; 409 → "Check again"; insufficient wallet → "Top up USD X" |
| Payment | Wallet balance busy | — | Payment failure inline with retry | Paused checkout; frozen wallet (reason shown); currency not USD |
| Order detail | SSR shell; sections skeleton | No messages → "Messages from PLAYORA appear here" | Section error | Whose move; case open; refund processing |
| Wallet | Skeleton balance | No history → one line | Region error | Invoice pending/credited/failed/expired |
| Sell | — | No sales → "Sell your account" CTA | Upload failure per file with retry | Requested changes; offer waiting; payout recorded |
| Messages | Skeleton list | "No conversations yet" + New conversation | Region error | New messages while scrolled up |
| Booster | Skeleton | "No assigned orders" | Region error | Access expired; session refused; proof rejected |
| Admin lists | Table skeleton rows | "No orders match" + Clear filters | Region error | Bulk action partial failure lists failed rows |

---

## 7. Accessibility architecture

- **Landmarks:** `header` (banner), `nav` (each with an `aria-label`: "Main", "Game sections", "Workspace", "Breadcrumb"), a single `<main id="main">` owned by the root layout, `footer` (contentinfo).
- **Skip link** first in tab order to `#main`; visible on focus; never under the sticky header.
- **Route changes:** focus moves to the page h1 (tabindex -1), and the title updates. Same-page section switches (order sections) move focus to the section heading.
- **Live regions:** one polite and one assertive region in the root layout (Toast region). Components announce through a small `announce()` helper, never by adding their own regions. Polling updates are announced only when something the user cares about changed (new message, status change), as a complete phrase ("Order 4F2A: PLAYORA sent a message").
- **Dialogs:** native `<dialog>`; inert background; focus return; Escape; unsaved-change confirmation.
- **Forms:** fieldset/legend groups, visible labels, persistent help, error summary, autocomplete attributes, no time limits except OTP and protected reveal (both explained and renewable).
- **Motion:** one reduced-motion mechanism (02 §5.2); pause controls for loops over 5 s [D3]. 3D stages are `aria-hidden` and every fact they show is in nearby HTML; scene input always has an HTML equivalent; stage ambient has a visible Pause; moments have Skip and announce nothing beyond their existing text ([threejs-experience-spec.md](threejs-experience-spec.md) §13).
- **Language and reading:** `lang="en"`; plain words; 68ch measure on reading pages.
- **Consistent help:** Help in the same header position and footer position on every page (WCAG 3.2.6).

---

## 8. Content and wording rules

- Headings name things ("Mobile Legends accounts", not "Your next chapter").
- Buttons are a verb and an object. One vocabulary across all purchase flows:

| Step | Button |
|---|---|
| Choose → Details | "Continue" |
| Details → Review | "Review order" |
| Review (all products) | "Continue to payment" (replaces "Reserve and continue to payment" and "Go to payment") |
| Custom boost review | "Request a quote" |
| Payment | "Pay USD 24.90" (wallet covers it) or "Top up USD 4.90" (it doesn't) |
| Quote | "Accept quote" |
| Sale offer | "Accept offer" |
| Top-up | "Continue to NOWPayments" |
| Withdraw | "Withdraw USD 40.00" |

- Customers see customer words ("Waiting for you", "With support", "Resolved"), never staff queue words (LISTS232).
- No invented figures, guarantees, reviews or delivery promises. Times and prices come from the catalog and policies.
- Errors say what happened and how to fix it.
- No uppercase tracked kickers. No "Scroll to explore".

---

## 9. Data behaviour that the UX depends on

These are frontend changes behind the same API (audit §9.3). They are listed here because the UX rules above depend on them.

- **SessionProvider:** the session is read once per page. Header, wallet chip and workspace read from it.
- **Polling hub (`usePolledResource`):** groups the six timers on an order page, pauses when hidden, backs off on errors and deduplicates requests. Updates never replace a mounted form's state or a focused input (drafts survive polling).
- **Typed API paths** from `schema.d.ts`; zod parsing kept as runtime defence.
- **One formatter each** for money, dates and counts, SSR-safe with fixed locale and zone, which removes hydration mismatches from 87 argument-less `toLocale*()` calls.

---

## 10. Measures of success

| Measure | Target |
|---|---|
| Taps from home to a buyable product (phone) | 2 (today: about 6 screens of scrolling, then 2–3 taps) |
| Main action on the first screen at 390 × 844 and 1440 × 900 | Yes, on home and game hub |
| Purchase vocabulary | One label per step across all four product lines |
| Consent patterns | One (button enabled, error on checkbox) |
| Steppers, filter patterns, pagers | One each |
| Heading outline errors | Zero on every template |
| axe violations in e2e | Zero (as today) |
| LCP (mid-range phone) | ≤ 2.5 s |
| Homepage transfer | Under 1 MiB |
| CLS | < 0.1 |
