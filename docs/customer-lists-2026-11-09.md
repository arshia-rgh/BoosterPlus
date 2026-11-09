# Customer Orders and Messages lists (LISTS232, 9 November 2026)

Senior UI/UX design decision, round 0. An engineer implements it, and I review the rendered result in later rounds until every item on the checklist passes.

## Owner request (verbatim)

"At customer panel: i dont like these two filters and second is not even aligned, it has both ux and ui problems. When hover in one of orders, will have underline for some textes, the whole of it should be cliclable with nice ui. Also the Messages section of the customer panel has the same problems for filters, and also use different collors for each of the chats listed there the last status, look at the example i shared to u. please let a senior ui/ux designer decide, then implement and do many round trips with the senior ui/ux designer untill all pass then deploy"

## What is wrong today (from `.cache/lists232/design-before/`)

- **Two filter systems on one page.** There is a search row with its own button ("Filter orders" or "Search conversations"). Below it sits a full-width bordered `<details>` "▸ Filters" box with different padding and height. The box hides one to three selects and has a second submit button. Applied chips and "Clear filters" then appear in a third place.
- **Order cards.** Only part of each card is a link. The time sits outside the `<a>`. The rule `.experience .identity-page .order-list a:hover strong` underlines the game name and the price. The columns float wherever their content ends, so the price column starts at a different x on every card. The date uses seconds ("11/8/2026, 9:39:43 PM").
- **Messages rows.** Status is plain grey text, and the customer sees staff wording ("Needs staff reply", "Waiting for customer"). The unread count and the date swap places between rows. The page is titled "Support" while the nav item says "Messages", and "New conversation" is another full-width disclosure box.

## Decision summary

| Area | Decision |
|---|---|
| Filter pattern | **Reuse the approved `ListFilters`** (`ui/list-filters.tsx`) on both pages: one row with search, a Search button and a Filters button. The Filters button opens a modal; changes there are drafts until "Apply filters". Applied filters show as removable chips with "Clear all". Shop, accounts, news and boost already use it. **No third pattern**, and `ListFilters` itself is not modified. |
| Orders | Each card is one link to the order. Content is aligned on a fixed grid with a coloured status pill and a chevron. Nothing is ever underlined. |
| Messages | Rows follow the owner's example, adapted to the dark theme: a title, then a status pill with a meta line, the date top-right and a chevron, with the whole row one link. Pills use customer wording and colours. |
| Latest-message preview | **Not now.** The list API has no preview or sender. Adding them is a backend and API change with privacy review (protected chat-form fields must never leak into a preview), which needs the heavier qualification. The row stays two lines. No preview is invented from state text. Recorded as a follow-up. |
| Scope | Frontend only. No backend, API or business-rule change. |

## Shared tone system (both lists)

Colour means **whose move it is**, so the two lists read the same way. The pill always carries text, so colour is never the only signal.

| Tone | Meaning | Background | Text | Border | Text/bg contrast |
|---|---|---|---|---|---|
| `action` (amber) | You need to do something | `#3b301b` | `#ffe0a2` | `#aa8b4a` | 10.1:1 |
| `working` (violet) | PLAYORA or the booster is on it | `#2c2645` | `#ddd5ff` | `#7d6fc0` | 10.2:1 |
| `done` (green) | Finished well | `#173e2c` | `#b6f9cd` | `#508769` | 9.9:1 |
| `closed` (neutral) | Ended, nothing to do | `#202c26` | `#d3dcd6` | `#5a6d62` | 10.3:1 |
| `problem` (rose) | Something failed | `#40232b` | `#ffd0d9` | `#ac6575` | 10.2:1 |

The amber, green and rose tones equal the existing `.ui-status-badge` warning, positive and danger tones. Implement the pill as `.ui-status-badge` with `data-tone` and add the two missing tones, `working` and `closed`, in `ui/primitives.css`. If that is not possible without side effects, use a new `.list-pill` class with these exact values.

Pill metrics: font-size 0.78rem, weight 650, line-height 1.4, padding 0.12rem 0.6rem, radius 999px, 1px border, `white-space: nowrap`.

Under `forced-colors: active`, the pill gets `border: 1px solid CanvasText` and keeps its text.

## 1. Orders filters

- Use `ListFilters` with these settings:
  - `title="Filter orders"`;
  - `search={{ key: "search", label: "Search game or full order ID", submit: "Search" }}`;
  - `fields=[{ key: "state", label: "Order status", options: [["", "All statuses"], ...states.map(s => [s, stateOption(s)])] }]`.
- `apply(values)` calls `setParams(values)`. This replaces the URL params, which also drops `after`, so a new filter starts on the first page.
- The chip wording comes from `ListFilters`: "Search: …" and "Order status: In progress".
- Delete the customer-branch `FilterDisclosure` and the separate "Clear order filters" button. "Clear all" in the chip row replaces it.
- **Results bar** goes directly under the filter bar, as one flex row with `justify-content: space-between`, `align-items: center` and `margin-block: 1rem 0.75rem`:
  - Left, as `<p role="status" class="quiet">`: "6 orders", or "1 order". If `next` exists, add " · more on the next page".
  - Right: a compact secondary button "Refresh" with a 16px circular-arrow icon (`aria-hidden`), min-height 44px. While loading it reads "Refreshing…" and is disabled.
  - At 390px the row stays one line, because the count is short.
- The admin branch (inline form, table, "More filters") is **unchanged**.

## 2. Order card

Use the new class `customer-order-list` on the customer `<ul>`, and keep `order-list` alongside it so existing anchors and tests still find it. Style through `.customer-order-list` only, so the shared `.order-list` users (operations overview, deliveries, booster work, admin) are untouched.

**Markup.** The `<li data-order-id>` contains exactly one `<a>`. Move the `<time>` inside the link. The `<li>` loses its border, padding and background; the `<a>` becomes the card.

**Accessible name.** Keep `aria-label="View order {full id} · {game} · {status}"`. When the order is unread, append " · unread messages". Mark the chevron `aria-hidden`.

**Desktop layout (card width above 640px).** The grid is `grid-template-columns: minmax(0,1fr) auto 1.25rem`, with a column gap of 1.5rem and a row gap of 0.35rem.

| Column | Row 1 | Row 2 | Row 3 |
|---|---|---|---|
| Main | **Game name** (1.05rem, weight 650, `#eeeae0`), then the status pill, then the unread badge if unread. These sit inline with a 0.5rem gap and wrap. | Meta: "{kind} · Ref {id.slice(0,8)}" (0.875rem, `#bdcec3`) | Next action (0.9375rem, weight 600, `#b4e8cb`). If there is shop refund text, it goes on its own line below in `#bdcec3`. |
| Aside (right-aligned, top) | Price (`ui-price`, inline, unchanged price markup), with the "Accepted total" label kept as 0.8rem `#bdcec3` text before the amount. If there is no accepted price, the cell is empty. | "Updated 8 Nov, 21:39" (0.8rem, `#bdcec3`) | — |
| Chevron | A 20px `›` chevron (SVG, stroke `#9fbfab`), vertically centred across all rows | | |

**Mobile layout (640px and below).** Columns become `minmax(0,1fr) 1.25rem`. The order is:

1. Name with the chevron at the right.
2. Pill and unread badge.
3. Meta.
4. Next action.
5. Price on its own line, left-aligned.
6. "Updated …".

The price row may wrap (amount, struck original, then the "10% off" badge). There must be no horizontal scroll at 390px.

**Status pill tone for orders** (wording unchanged: `orderStatusName(order)`, sentence case):

| Tone | States |
|---|---|
| `action` | needs_information, quoted, awaiting_payment, on_hold |
| `working` | submitted, queued, in_progress, supplier_delivery_* and shop "Delivery processing" |
| `done` | completed |
| `closed` | cancelled, rejected, expired |
| `problem` | shop "Delivery failed" |

**Unread badge.** The text is "Unread messages". It is a pill with background `#e4c98f`, text `#1d2a12` (9.4:1) and weight 700. It replaces the old green "Unread messages" line.

**Card states.** None of these states changes text decoration: set `text-decoration: none` on the `<a>` and every descendant. Delete or neutralise the `.identity-page .order-list a:hover strong` underline for this list.

| State | Background | Border | Other |
|---|---|---|---|
| Rest | `#10271b` | 1px `#35513f` | radius 0.85rem; padding 1rem 1.15rem; cursor pointer |
| Hover | `#143023` | `#5d7f69` | chevron moves `translateX(2px)` over 150ms |
| Focus-visible | as hover | as hover | `outline: 2px solid #f1dfbd; outline-offset: 3px` around the whole card |
| Active | `#0d2016` | `#5d7f69` | — |

Spacing between cards is a 0.75rem `gap` on the `<ul>` (`display: grid`); no margins on the `<li>`. With `prefers-reduced-motion: reduce`, there is no transition and no chevron shift. Under `forced-colors: active`, the card border is `CanvasText` and focus uses `outline-color: Highlight`.

**Date format** (used in both lists): `Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })`, adding `year: "numeric"` when the year is not the current one. There are no seconds. `<time dateTime>` keeps the ISO value, and `title` holds the full `toLocaleString()`.

**Paging.** "Newest orders" and "Next orders" go in a bottom pager row, styled as compact secondary buttons with a 0.75rem gap. The left button is "← Newest orders" and the right is "Next orders →"; the arrows are `aria-hidden`. URLs are unchanged.

## 3. Messages filters, New conversation and Refresh

**Page title.** The customer route's `Identity title` changes from "Support" to "Messages", to match the nav. Change the page `<title>` to "Messages — PLAYORA" if the route sets one. The admin route is unchanged.

**Heading row.** Use `.chat-inbox-heading` (flex, space-between, wrap, gap 0.75rem):

- the existing h2 "Your conversations" on the left;
- a primary button "New conversation" on the right, with a 16px plus icon, `aria-expanded` and `aria-controls`.

At 390px the button wraps under the heading and stays left-aligned at auto width.

**New conversation panel.** Replace the `<details>`.

- Clicking the button opens an inline panel directly below the heading row and above the filters:
  - background `#10271b`, 1px border `#35513f`, radius 0.85rem, padding 1.25rem;
  - an h3 "New conversation" (tabIndex −1, receives focus on open);
  - `<NewSupport />`;
  - a text button "Cancel" top-right, which closes the panel and returns focus to the trigger.
- While the panel is open, the trigger reads "Close new conversation" in secondary style.
- Keep the current deep-link rule: the panel starts open when `listing` or `account_request` matches.

**Filters.** Use `ListFilters` for the customer only.

| Prop / field | Value |
|---|---|
| `title` | "Filter conversations" |
| `search` | `{ key: "search", label: "Search subject or full reference", submit: "Search" }`. Drop the help line; the label already says what is searched. |
| `state` field: "Status" | "All statuses" / "Waiting for you" (`waiting`) / "With support" (`open`) / "Resolved" (`resolved`) |
| `kind` field: "Type" | "All types" plus `kindLabel` values: "Order support", "Shared order chat", "Private seller review", "Pre-sales support". Filter options and row meta use the same words. |
| `unread` field: "Messages" | "All conversations" / "Unread only" (`true`) |

`apply(values)` calls `setParams` with `search` trimmed and `after` dropped. Keep the existing focus move to the hidden "Conversation results" heading after a filter change.

The **admin inbox keeps `FilterDisclosure`, its staff wording and its "Staff assignment" select unchanged**. Branch inside `InboxFilters`.

**Results bar.** Same pattern as Orders:

- left: "5 conversations", or "1 conversation", plus " · more on the next page" when there is a next page;
- right: "Refresh" ("Refreshing…" while loading, disabled).

Remove the separate "Clear filters" button for the customer; "Clear all" replaces it. "First conversations" and "Next conversations" move into the bottom pager row, with the same style as Orders.

## 4. Messages rows

**Container.** The `<ul>` is one panel: background `#0d2118`, 1px border `#35513f`, radius 0.85rem, `overflow: hidden`. Rows are separated by 1px `#2a4436` dividers, with no divider after the last row. The `<li>` has a single `<a>` holding the whole row.

**Layout.** `grid-template-columns: minmax(0,1fr) auto 1.25rem`, column gap 1rem, row gap 0.3rem, padding 1rem 1.15rem.

| Column | Row 1 | Row 2 |
|---|---|---|
| Main | **Subject** (1rem, weight 600, `#eeeae0`, wraps with `overflow-wrap: anywhere`) | Status pill, then the meta line inline: " · {kindLabel} · Order {8 chars}" or " · Submission {8 chars}" (0.875rem, `#bdcec3`). The dots are `#6f8a7a`. It wraps after the pill on narrow widths. |
| Aside (right, top) | Date, e.g. "8 Nov, 17:39" (0.8rem, `#bdcec3`, nowrap) | Unread badge, if unread |
| Chevron | 20px `›`, stroke `#9fbfab`, top-aligned with row 1 | |

At 640px and below, the columns become `minmax(0,1fr) 1.25rem`. The date moves to a third row under the meta, and the unread badge sits in row 2 after the pill.

**Customer status wording and tone** (`viewer` = customer):

| State | Pill text | Tone |
|---|---|---|
| `waiting` | Waiting for you | `action` (amber) |
| `open` | With support | `working` (violet) |
| `resolved` | Resolved | `done` (green) |

Implement this as a new viewer-aware label, `customerStateLabel(state)`, in `chat-state.ts`. Do not change `stateLabel`, which admin and other screens use.

**Admin.** The admin rows share the same markup and get the new layout with **unchanged staff wording**. The tones are still "whose move": `open` "Needs staff reply" is `action`, `waiting` "Waiting for customer" is `working`, and `resolved` is `done`. This is the only visible admin change, and it is accepted as low risk. Admin filters stay as they are.

**Unread rows.**

- an inset 3px left bar in `#e4c98f` (`box-shadow: inset 3px 0 0 #e4c98f`);
- the subject in weight 700;
- an unread badge "2 unread" with the same style as the order unread badge.

The accessible name is the link content. Make the meta and date readable in order: subject, status, type, reference, date, unread.

**Row states.**

| State | Treatment |
|---|---|
| Hover | background `#143023`; chevron `translateX(2px)` |
| Focus-visible | `outline: 2px solid #f1dfbd; outline-offset: -3px` (inset, because the panel clips) |
| Active | background `#0b1d14` |

There is no underline in any state. The reduced-motion and forced-colors rules are the same as for the order card.

## 5. Empty, loading and error states

| Case | Orders | Messages |
|---|---|---|
| Loading (no data yet) | Three `.ui-skeleton` blocks at card height (about 6.5rem), gap 0.75rem, with visually hidden `role="status"` "Loading orders…" | One panel with three skeleton rows; hidden status "Loading conversations…" |
| Never used | Panel (`#10271b`, dashed 1px `#35513f`, radius 0.85rem, padding 2rem, centred): **"No orders yet"** / "Your boosts, purchases and accounts will appear here." / secondary button link "Explore games" | Same panel: **"No conversations yet"** / "Start one whenever you need help." The heading-row button is the action; there is no duplicate button. |
| No match | Same panel: **"No orders match these filters"** / text button "Clear filters" (applies `{}`) | **"No conversations match these filters"** / "Clear filters" |
| Past last page | — | **"No more conversations"** / link "Back to the first conversations" |
| Load failed | Keep `ErrorNotice`, plus the text "Orders could not be loaded." and a "Try again" secondary button (same as Refresh) | Same, with "Conversations could not be loaded." |

The results-bar count is hidden when the list is empty; the panel says it instead.

## 6. Other cheap fixes in these two pages

1. Dates without seconds (section 2).
2. Page title "Messages" instead of "Support" (section 3).
3. Customers no longer see staff queue words (section 4).
4. Unify the conversation-type wording between filter and rows.
5. The orders list gets the same count line as Messages.
6. Pager links become proper buttons at the bottom instead of loose text links.

## Unchanged (must not change)

- Admin orders: filter form, table and staff actions.
- Admin inbox: `FilterDisclosure`, its wording and its assignment filter. Its rows change only as described in section 4.
- `FilterDisclosure` users that are out of scope: booster workspace, staff wallet history, staff news list. Do not edit `filter-disclosure.tsx` or `.css`.
- `ListFilters` component and CSS: used as-is, with no edits.
- Shared `.order-list` styles used by operations overview, deliveries and booster work.
- Order destinations (`orderDestination`), list anchors and scroll restore, `orderListSearch` and `inboxSearch` state, URL params, API calls, polling and Refresh behaviour.
- Price markup, discount display, theme and the page background.

## Review checklist (rounds 1…n)

Check each item at 390, 820 and 1440px, then with reduced motion, forced colors and 200% text.

1. One filter row on each page: search, Search and Filters share one baseline and height, with no bordered disclosure box. The modal opens with focus on its title, holds drafts until Apply, and Cancel and Escape discard. Chips and "Clear all" work, and focus returns sensibly.
2. Orders: the whole card is clickable, including padding, price and date. There is no underline anywhere on hover or focus, one focus ring surrounds the card, and the chevron is present.
3. Orders: price and date columns line up across every card at 1440px. On mobile the order is name, pill, meta, next action, price, date, with no horizontal scroll.
4. Pill tones match the tables and pill text contrast is at least 4.5:1. The pill text is always present, and the unread badge is distinct from the status pills.
5. Messages: rows match the example structure (title; pill · meta; date and chevron top-right), the whole row is one link, the unread bar and badge show, and the customer sees only customer wording.
6. "New conversation" sits in the heading row, the panel opens and closes with correct focus, and deep links still open it.
7. The results bar shows the count and Refresh (disabled and relabelled while loading), and paging buttons appear at the bottom.
8. Empty, no-match, loading and error states match section 5.
9. Admin orders, the admin inbox filters and the out-of-scope `FilterDisclosure` users render as before. Admin inbox rows show the new layout with staff wording.
10. Every target is at least 44px, and nothing overlaps or clips at 320px.

## 7. Header wallet chip (owner addition, same release)

Owner (verbatim): "Also when logged in, the wallet section in navbar, should not write wallet there it should be the USD X cash and USD X credit, and also currently when we do hover only small changes happens (the cash text color changes) the whole that wallet border should have nice hover effect"

Component: `WalletNavBalance` in `wallet/balance.tsx`, styled by `.wallet-nav*` in `wallet/wallet.css`. Frontend only, with no balance or API change.

### Content

| Part | Decision |
|---|---|
| Word "Wallet" | Removed from the visible text. |
| Icon | A 16px wallet glyph (outline, stroke 1.7, `aria-hidden`) at the start, so the chip stays recognisable without the word. |
| Order | icon · **USD 80.00** cash · separator · **USD 5.00** credit |
| Credit when zero | **Customer: always shown**, including "USD 0.00 credit", as the owner wrote. **Booster portal: shown only when non-zero** (unchanged). Boosters never spend credit, so a permanent "USD 0.00 credit" there is noise. |
| Separator | An `aria-hidden` 1px × 1rem vertical rule in `#35513f`, with a 0.6rem gap on both sides. |
| Accessible name | Unchanged: "Wallet, cash USD 80.00, spending credit USD 5.00". The loading and unavailable labels are also unchanged. |
| Loading | Icon + "Loading balance…" (0.85rem, `#bdcec3`). |
| Unavailable | Icon + "Balance unavailable" (0.85rem, `#bdcec3`). |

### Typography

| Text | Size | Weight | Colour |
|---|---|---|---|
| Cash amount | 0.875rem, `tabular-nums` | 700 | `#e7c78a` (champagne, as today) |
| Credit amount | 0.875rem, `tabular-nums` | 700 | `#b4e8cb` (green, so the two balances are told apart by more than the word) |
| "cash", "credit" | 0.8rem | 500 | `#bdcec3` |
| Icon | — | — | `#9fbfab` at rest, `#e4c98f` on hover and focus |

Every text colour is at least 7:1 on the chip backgrounds.

### Box and states

The chip is `display: inline-flex; align-items: center; gap: 0.6rem; white-space: nowrap`, with min-height 44px, padding `0 0.85rem` and radius 0.75rem. It is the same at every width: delete the `padding: 0.4rem 0.35rem` override at 1000px and below.

| State | Background | Border | Extra |
|---|---|---|---|
| Rest | `#0d2118` | 1px `#35513f` | — |
| Hover | `#143023` | 1px `#c9a96a` (champagne) | `box-shadow: 0 0 0 3px #e4c98f24`; `transform: translateY(-1px)`; icon turns `#e4c98f` |
| Focus-visible | as hover | as hover | plus `outline: 2px solid #f1dfbd; outline-offset: 3px` |
| Active | `#0b1d14` | 1px `#c9a96a` | no shadow, `translateY(0)` |

- Transition: background-color, border-color, box-shadow and transform over 160ms ease-out.
- **Text colours do not change on hover.** Neutralise the inherited link hover colour inside `.wallet-nav`, so the whole chip reacts instead of just the cash text.
- `prefers-reduced-motion: reduce`: no transform and no transition; the colours change instantly.
- `forced-colors: active`: border `1px solid ButtonText`, hover border `Highlight`, focus `outline: 2px solid Highlight`. The text keeps system colours.

### Widths

| Width | Behaviour |
|---|---|
| Above 1000px | Unchanged position in the header row. |
| 1000px and below (390 and 820) | Unchanged position: own row, left. The chip stays on one line: about 270px at 390 with four-digit amounts. |
| 360px and below, or when the amounts don't fit (200% text, large balances) | `flex-wrap: wrap`. The cash and credit segments each stay `nowrap`. Once wrapped, the separator is hidden (it is a `.wallet-nav-sep` element; a container query on the header slot, or `max-width: 360px`). Credit goes to a second line aligned with the cash amount, not the icon. No horizontal scroll, and the target stays at least 44px. |

The homepage header at 390px must not get worse than the before capture `chip-home-390`: "My account" may stay on the second row as today.

### Chip review checklist

1. "Wallet" is not shown, and the icon, cash and credit appear in that order.
2. Customer credit shows at 0.00; booster credit is hidden at 0.00.
3. Hover changes the whole chip (background, champagne border, glow, lift), with no text-colour-only change.
4. The focus ring is visible, and the active state works.
5. Reduced motion has no lift; forced colors work.
6. 390, 820 and 1440 have no overflow and a 44px target; at 200% text it wraps cleanly with no dangling separator.
7. Loading and unavailable text are correct.
8. The screen-reader name is unchanged.

## Review round 1 (9 November 2026), captures `.cache/lists232/design-r1/`

I accept the engineer's deviations 1–5 (`.list-pill`, nowrap meta pairs, explicit row `aria-label`, admin paging unchanged, 640px container queries). The fix for checklist 5 below supersedes deviation 2 on mobile.

| # | Checklist item | Verdict | Finding and required fix |
|---|---|---|---|
| 1 | One filter row, modal, chips | **FAIL (minor)** | The modal, chips, "Clear all" and the count badge are correct. But Search and Filters are about 44px tall beside a 48px input, so their tops sit 4px lower: the exact misalignment the owner complained about. **Fix, scoped** to `.orders-workspace-list .list-filter-toolbar` and `.chat-inbox .list-filter-toolbar`: give `.button` the same height as the input (`min-height: 3rem` and `height: 3rem`, or whatever the computed input height is). Assert equal `getBoundingClientRect().top` and `height` in a browser test. Do not edit the shared `ListFilters` CSS. |
| 2 | Order card: whole card clickable, no underline, focus ring | **FAIL** | Whole-card link, no underline and the focus ring all pass. Regression: the struck original price ("USD 105.00" on the 10%-off order) **lost its strikethrough**, because `text-decoration: none` reached `<s>`, so it now reads as a second price. **Fix:** `.customer-order-list .ui-price-was { text-decoration: line-through; }`, plus a regression check of computed `text-decoration-line`. |
| 3 | Alignment 1440, mobile order | PASS | The price and date columns line up, and the mobile stack order is correct with no horizontal scroll at 390. |
| 4 | Pill tones and contrast | PASS | Tones match the tables. The unread badge is distinct. |
| 5 | Messages rows | **FAIL (390)** | 1440 and 820 match the example and pass. At 390 the meta wraps so a line **starts** with "· Order 00000011", and the unread badge floats on its own line. **Fix, at 640px card width and below:** row 2 has the pill and the unread badge only. Row 3 has the meta without a leading separator ("Order support · Order 00000011"), with separators only *between* meta items. Row 4 has the date. Desktop keeps "pill · kind · ref". |
| 6 | New conversation | **FAIL** | (a) The panel nests the `NewSupport` card, giving a frame inside a frame with two headings ("New conversation" / "Start a conversation"). **Fix:** inside `.chat-inbox-new`, remove the inner card chrome (`border: 0; background: none; padding: 0`) and visually hide the inner "Start a conversation" heading, keeping the focused h3. Scope it so `NewSupport` elsewhere is unchanged. (b) "New conversation" renders at regular weight and about 50px tall, unlike every other button. **Fix:** weight 700 and the same 44px height as Refresh. The open and close toggle and Cancel otherwise pass. |
| 7 | Results bar and pager | **FAIL (minor)** | (a) The count colour differs: Orders is `#eeeae0`, Messages is green. **Fix:** both use 0.875rem `#bdcec3`. (b) When the count is hidden (empty or no match), Refresh jumps to the left. **Fix:** keep it right-aligned (`margin-left: auto`). (c) The pager was not captured. |
| 8 | Empty, no-match, loading, error | PASS / not seen | Orders empty, Orders no-match and Messages empty pass. Loading skeletons and load failure were not captured. |
| 9 | Unchanged surfaces | Not seen | Need captures of the admin inbox rows (staff wording, tones), admin orders, and one other `FilterDisclosure` user (booster workspace). |
| 10 | 44px targets, 320px, 200% text | Not seen | Need 320px and 200% text captures for both pages. |

Captures needed for round 2:
- Every fixed state at 390, 820 and 1440.
- Loading and load-failure states.
- A pager state with a next page, for both lists.
- Admin inbox at 1440 and 390, admin orders at 1440, and the booster workspace filters.
- Forced colors (orders and messages at 1440).
- 320px and 200% text (orders and messages).
- The wallet chip in every state from section 7: customer with and without credit, booster, hover, focus, active, loading and unavailable at 390, 820 and 1440, plus the homepage header at 390.

## Review round 2 (9 November 2026), captures `.cache/lists232/design-r2/`

The round-1 fixes landed: equal 48px toolbar, line-through restored, 4-row mobile inbox rows, a single New conversation frame, the 44px trigger, unified count and right-aligned Refresh. I accept the chip deviation (an `em` media query instead of a container query), but the fix for chip item 6 below replaces the media-query separator hiding.

### Lists

| # | Item | Verdict | Finding and required fix |
|---|---|---|---|
| 1 | Filter row, modal, chips | PASS | Search, Filters and the input share one top and one height. Chips, count badge and "Clear all" are correct at all widths. |
| 2 | Whole-card link, no underline, focus | PASS | The strikethrough is back, the focus ring wraps the card, and forced colors keep the card borders and outlined pills. |
| 3 | Alignment and mobile order | PASS | Includes 320px and the new "Delivery failed" card. |
| 4 | Pill tones and contrast | PASS | The rose `problem` tone reads correctly; the outlines hold under forced colors. |
| 5 | Messages rows | PASS (one minor fix) | 390 and 820 now use the four-row layout with no leading dot. At 200% text a separator dangles at a line **end** ("Order support · / Order 00000011"; orders meta "Custom boost · / Ref …"). **Fix (minor):** see "Separator technique" below; apply it to both meta lines. |
| 6 | New conversation | PASS | One frame and one heading, and the trigger matches. Minor: at 200% text the trigger label looks smaller than the Search label. If its font-size is in px, change it to rem. |
| 7 | Results bar and pager | **FAIL (minor)** | Count and Refresh pass. **Messages pager at 390:** the two buttons stack, and "Next conversations" is indented about 8px from "First conversations". **Fix:** use a flex pager with `flex-wrap: wrap; gap: 0.75rem`, and give the buttons no margins (remove the inherited `.button + .button` or link margin), so stacked buttons share one left edge. At 200% text the count also breaks mid-word ("conversati / ons") against Refresh. **Fix:** give the results bar `flex-wrap: wrap; gap: 0.5rem 1rem`, and the count `flex: 1 1 auto; min-width: min(100%, 14ch); overflow-wrap: normal`. |
| 8 | Empty, no-match, loading, error | PASS | Skeletons match the card and row shapes, Refresh reads "Refreshing…" while loading, and failure shows the ErrorNotice plus "Try again". The notice and the panel text overlap a little; that is acceptable. |
| 9 | Unchanged surfaces | **Not verified** | Booster assigned work: PASS (unchanged `FilterDisclosure`). **`admin-inbox` and `admin-orders` show "Connection unavailable"**: the fixture did not load. **Recapture** admin inbox at 1440 and 390 and admin orders at 1440 with data. |
| 10 | 44px, 320px, 200% text | **FAIL** | 320px passes. At 200% text (390) the **page scrolls horizontally to about 536px**. The cause is the header wallet chip (see chip 6); the lists themselves fit. It resolves with the chip fix. Recapture both pages at 200% after it. |

### Wallet chip (section 7 checklist)

| # | Item | Verdict | Notes and fixes |
|---|---|---|---|
| 1 | No "Wallet" word; icon, cash, credit order | PASS | — |
| 2 | Customer credit at 0.00 shown; booster 0.00 hidden | PASS | — |
| 3 | Whole-chip hover | PASS | The champagne border, glow and lift read clearly, and the text colours stay still. |
| 4 | Focus and active | PASS | — |
| 5 | Reduced motion and forced colors | PASS | Forced colors give an outlined chip with a system-colour separator. |
| 6 | Widths, no overflow, wrapping | **FAIL** | (a) At 200% text the chip does not wrap and pushes the page to about 536px. **Fix:** `#customer-wallet-slot { min-width: 0; max-width: 100%; }`, and `.wallet-nav { max-width: 100%; flex-wrap: wrap; }`. Check with real browser zoom 200% at 390, as well as the html-font-size approximation. (b) At 320px the chip stretches to full width with **centred** content, and the wrapped credit starts left of the cash amount. **Fix:** `width: fit-content; justify-content: flex-start`, and the wrapped credit must start exactly under the cash amount. (c) Drop the media-query rule that hides the separator. Use the separator technique below, so wrapping happens only when the content truly does not fit and never leaves a separator at a line start or end. With fit-content, 320px may then show one line: that is fine. |
| 7 | Loading and unavailable | PASS | "Loading balance…" and "Balance unavailable" with the icon, in muted text. |
| 8 | Screen-reader name | PASS (from code) | — |

Not blocking: `chip-large` shows "USD 12345.67" without thousands grouping. That is the existing shared `usd()` formatter used site-wide, outside this release. Record it as a follow-up; do not change it here.

### Separator technique (lists meta and wallet chip)

1. Wrap the segments in a flex container with `flex-wrap: wrap; overflow: hidden;` and a negative inline-start margin equal to the separator slot, e.g. `margin-inline-start: -0.9rem`.
2. Give each segment `padding-inline-start: 0.9rem; position: relative`.
3. Draw the separator as a `::before` at the segment's start: for meta, `content: "·"` at `inset-inline-start: 0.3rem`, `#6f8a7a`; for the chip, a 1px × 1rem `#35513f` bar centred in the slot.

The first segment on every line, including a wrapped one, has its separator in the clipped negative margin. A separator therefore never shows at a line start, and none can dangle at a line end. Mark the separators `aria-hidden` (pseudo-elements with `content` alternative text `/ ""`, or real `aria-hidden` spans placed the same way).

### Round 3 needs

- Fixes for list items 5 (minor), 7 and 10, and chip item 6.
- Captures:
  - messages-pager at 390;
  - orders-text200 and messages-text200 at 390 and 1440, plus one with real browser zoom 200% at 1440 (equivalent to 720 CSS px);
  - chip-text200 at 390, chip-320, and chip-large at 320 and 390;
  - admin-inbox at 1440 and 390 and admin-orders at 1440, all **with data**.

Everything else is PASS; no other recaptures are needed.

## Review round 3 (9 November 2026), captures `.cache/lists232/design-r3b/` — **PASS**

The shared `Segments` component implements the separator technique and is used once for the order meta, the inbox line and the wallet chip. I accept it.

### Lists

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Filter row, modal, chips | PASS | Unchanged since round 2; the 48px toolbar holds at 390, 820, 1440 and zoom 200%. |
| 2 | Whole-card link, focus, line-through | PASS | `r3-orders-*` |
| 3 | Alignment and mobile order | PASS | `r3-orders-390/820/1440` |
| 4 | Pill tones and contrast | PASS | — |
| 5 | Messages rows | PASS | Wide rows read pill · kind · ref, with unread at the far right. Narrow rows have pill + unread, then kind · ref. No separator dangles at a line start or end at 390, at 200% text, or at zoom 200%. |
| 6 | New conversation | PASS | The trigger is 0.9375rem, the same as Refresh, and scales with text. |
| 7 | Results bar and pager | PASS | Both pager buttons share one left edge at 390. The count wraps whole ("5 conversations · more on the next page"), with Refresh right-aligned below it. |
| 8 | Empty, loading, error | PASS | Round 2, unchanged. |
| 9 | Unchanged surfaces | PASS | **Admin inbox** (390, 1440): staff wording is kept; tones follow whose move it is ("Needs staff reply" amber, "Waiting for customer" violet, "Resolved" green); admin `FilterDisclosure` and Notification delivery history are unchanged. **Admin orders** (1440): the filter form, "More filters", table and staff actions are unchanged. **Booster workspace** was checked in round 2. |
| 10 | 44px, 320px, 200% text | PASS | No horizontal scroll at 200% text (390) or at zoom 200% (720 CSS px); 320px passes. |

### Wallet chip

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1–5, 7, 8 | Content, credit rule, hover, focus and active, reduced motion and forced colors, loading and unavailable, accessible name | PASS | Round 2, re-confirmed in `r3-chip-hover-390/1440`. |
| 6 | Widths and wrapping | PASS | **320:** one line, fit-content, left-aligned. **Large balances at 320:** credit wraps under the cash amount with no stray separator. **200% text (390):** wraps cleanly inside the viewport. **Zoom 200%:** one line. |

### Non-blocking polish (optional; no re-review needed)

- In the 200% text capture, the 16px wallet icon stays px-sized next to the doubled text. If convenient, size it at `1.1em`.
- Both results counts render about `#cce2b8` rather than the specified `#bdcec3`, because an inherited identity-page text rule wins. They are consistent with each other and above 9:1 contrast, so this is acceptable as is.
- Follow-up outside this release, already recorded: thousands grouping in the shared `usd()` formatter.

**Design verdict: all list items 1–10 and chip items 1–8 PASS. From the design side, LISTS232 is ready to deploy.** Only the owner's normal release decision remains.

## Round 4 (chip fallback), 9 November 2026 — **PASS**

The server browser run found the booster chip overflowing by 19px at 320px with 200% text. With zero credit, that chip has a single `nowrap` segment that cannot shrink.

The fix in `wallet/wallet.css`:
- `.wallet-nav-cash, .wallet-nav-credit { min-width: 0; white-space: normal }`
- `body .wallet-nav strong { white-space: nowrap }`

Booster-portal captures at 320px, with html font-size 200% and a 240% stress test (scratchpad `overflow-200%.png` and `overflow-240%.png`):
- The amount "USD 42.00" never breaks.
- Only the unit word "cash" drops under its amount, left-aligned with it.
- The chip stays inside the viewport with its border, radius and 44px+ height intact, and the page no longer scrolls sideways.

At normal sizes nothing changes, since the unit word wraps only when one segment alone cannot fit. The same rules apply to the customer chip, and are consistent with the round-3 wrap behaviour: credit under cash, no stray separator. The design verdict stays PASS for LISTS232.

## Delivery, 9 November 2026

Signed `b49f6240c2d2454520ed643f99f7c5d81735e2b0` went live at 09:21 Tehran at unchanged **schema 60**, with no migration.

**Authority.** The owner's standing instruction ("…until all pass then deploy") was given before this commit existed. On 9 November the owner then replied "Yes, deploy it" to "Deploy b49f624 (customer lists and wallet chip) to the live site?". That approval is consumed.

**Checks that passed**
- The normal frontend-scope commit hook, in the Mac main checkout with the real `TMPDIR`, on `09d9fd06` and `b49f624`: 307 files and 1,952 component tests.
- Exact CI `42532050749` and image build and scans `42533769110`: all five images, signatures and signed scanner controls.
- Preflight, activation and final verification. Eight services are healthy, public policy is unchanged and the wallet boundaries were verified.
- 16 of 16 anonymous read-only live checks at 390 and 1440 pixels: homepage, games, account sign-in, the MLBB game, shop and accounts pages, and admin and pro sign-in.
- The served storefront code contains "Filter orders", "Filter conversations", `wallet-nav-credit`, `list-segments` and "With support".
- Server browser specs on the final code, desktop and mobile: support, wallet221, wallet222, wanted-accounts, account, workspace-chrome, fulfillment, mobile-panels, readability, discount-customer and orders.
  - The orders journey passed on desktop only after a test-only change, `81195b3`: search first, then wait for each new list's chip. The list remounts for each URL, and text typed just after Apply was lost.
  - `81195b3` and the earlier test-only `b1381cd` are not in the deployed images. The application code is unchanged.

**Failures, kept as evidence**
- CI `42527063086` for `09d9fd06`: attempt 1 was blocked by GitHub billing; attempt 2 passed after the owner said to retry.
- Release attempt for `09d9fd0`: build `42528865726` was signed and staged. It was then superseded when the server browser run found the booster chip overflowing by 19px at 320px with 200% text, fixed in `b49f624` (designer round 4 PASS). Evidence: `.cache/lists232/release-attempt1-09d9fd0/`.
- The first server matrix ran as root and found no Playwright browser. It was stopped and rerun as `playora`; its logs are kept as `logs-attempt1-root`.
- Spec defects found by the server run, then fixed (test only):
  - readability: two Search buttons, so the locator is now scoped;
  - orders: still used the old filter text;
  - order journey: a remount race.
- Preflight attempt 1 passed at 02:49 Tehran. It expired before the owner replied and was never authorized or activated. It is archived unchanged in `.cache/lists232/release/preflight-attempt1/` and on the server. A fresh preflight passed at 09:18. Only its time and the observed backup state differed.
- `identity.spec` (3 cases) and `submissions.spec` (1 case) fail identically on the unchanged base `7b13ebb`. They existed before this release and are not related to it.

**Not covered**
- No one signed in on the live site, so the new lists and chip were seen only on fixtures and server browser runs.
- No WebKit or real device was tested.
- No live payment, mail or message test ran.

**Release files**
- Active manifest: `/srv/playora/releases/b49f624/deployment.env`.
- Next-release baseline: `/srv/playora/releases/b49f624/release-state.json`.
- The previous signed `7b13ebb` is retained. Application rollback remains unqualified, and a forward fix may be required. Never migrate down.

**Backups**
- No pre-release backup was taken, under the standing pause.
- The last good scheduled backup finished at 04:44 Tehran on 9 November.
- The 08:00 run failed with `backup_job_failed`; the cause is not established.
- No restore of this point has been tested.

Private evidence: `.cache/lists232/release/` and `/srv/playora-qualification/lists232-rel/`; server browser runs are in `/srv/playora-qualification/lists232/logs/`.
