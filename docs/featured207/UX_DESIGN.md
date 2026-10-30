# FEATURED207 — featured offer card: relative time, purchase limit, shine (UX decision)

Independent senior UI/UX decision, 30 October 2026. Scope: public featured cards in
`frontend/app/catalog/game-discovery.tsx` + `game-shell.css`, and the admin promotion
editor `frontend/app/catalog/promotion-editor.tsx`. Prices, checkout, coupon/discount
logic and publication rules are unchanged. Green surfaces with champagne (`#e7c78a`,
`--offer-fill`/`--offer-ink`) accents, as in IMMERSIVE188/189.

## 1. Card structure and artwork

- The promotion view (`promotionViewSchema`) has no image field, so **no artwork in this
  release**; do not borrow product/listing images ad hoc. The card stays a text card and gets
  its "featured" feel from the shine treatment below. (Artwork is a possible follow-up only
  if the API adds an approved image for each target.)
- Order inside `.featured-offer` (top to bottom):
  1. `.featured-offer-head` (flex, wrap, `gap: .5rem`, `align-items: center`):
     the eyebrow on the left (`✦` glyph, `aria-hidden`, + "Boost · Limited offer" /
     "News · Featured reading", champagne `--champagne-detail`, 0.78rem, letter-spacing .04em);
     chips on the right (`margin-left: auto`; they wrap under the eyebrow on narrow cards).
  2. Title, description (unchanged).
  3. Price block (unchanged component; see §4 for the discount end line).
  4. Shop quantity line "For N items" (keep the existing text; delivery wording is out of scope).
  5. Coupon line (§4), footnote (§4), action button (unchanged labels).
- Card is `display:flex; flex-direction:column; gap:.75rem`; the button sits at the bottom
  (`margin-top:auto`) so the two-column grid lines up. The grid and the 700px one-column
  breakpoint stay as they are.

## 2. Shine (CSS spec)

Layers on the existing card; nothing changes the text colours.
- **Border:** gradient border without extra markup:
  `border:1px solid transparent; background: linear-gradient(135deg,#193c27eb,#0d211cf5) padding-box,
  linear-gradient(135deg,#e7c78acc,#89e75955 40%,#89e75933 60%,#e7c78a99) border-box;`
- **Glow:** `box-shadow: 0 0 0 1px #e7c78a1f, 0 14px 40px -18px #e7c78a59;` plus a
  `::after` (`inset:-1px; border-radius:inherit; pointer-events:none; z-index:-1`) with
  `box-shadow: 0 0 28px -6px #e7c78a66` animated **opacity only** 0.35 → 0.8 → 0.35
  ("breathing", 6s ease-in-out infinite).
- **Sheen sweep:** `::before` (`inset:0; border-radius:inherit; overflow` clipped by
  `.featured-offer{position:relative; isolation:isolate; overflow:hidden}`, `pointer-events:none`,
  `z-index:0`) with `linear-gradient(105deg, transparent 38%, #f4deb41f 48%, #ffffff14 50%,
  #f4deb41f 52%, transparent 62%)`, `transform: translateX(-120%)`. Keyframes: 0% → -120%,
  18% → 120%, 100% → 120% over **7s**, `ease-in-out`, infinite (one ~1.3s pass, then rest).
  Stagger with `animation-delay: calc(var(--featured-index) * 1.6s)` set inline from the map
  index so cards never sweep in unison. All card children get `position:relative; z-index:1`.
  Max sheen alpha ≈ 0.12, so body text (#f1f7f2) stays ≥ 7:1 and muted text ≥ 4.5:1 at the
  brightest point.
- **Hover / `:focus-within`:** `transform: translateY(-2px)`; border-box gradient alphas up one
  step (`#e7c78a` solid ends); glow `::after` opacity 1. `transition: transform .2s, box-shadow .2s`.
- Do not use a rotating `@property` conic border (repaints every frame, reads as garish).
- **`prefers-reduced-motion: reduce`** (OS preference only; no on-page toggle):
  `::before { display:none }`, `::after { animation:none; opacity:.6 }`, hover keeps the
  brighter border/glow but **no translate**. Static result must still read as "featured".
- **`forced-colors: active`:** `border:1px solid CanvasText; background:Canvas`;
  hide both pseudo-elements.
- News cards use the same frame at reduced strength (no sheen; glow static at .45) so the
  priced offers remain the visual priority.

## 3. Chips

Shared chip: `display:inline-flex; align-items:center; gap:.3rem; border-radius:999px;
padding:.3rem .65rem; min-height:1.75rem; font-size:.78rem; font-weight:700;
white-space:nowrap`.
- **Calm (default):** `color:var(--champagne-detail); border:1px solid #e7c78a66;
  background:#e7c78a14`.
- **Urgent:** `background:var(--offer-fill); color:var(--offer-ink); border-color:transparent`
  (≈10:1). No red; no blinking; urgency never animates.
- Chips are plain text, not live regions (no announcement churn).

**Time chip** (`<time dateTime={ends_at}>`), for every card:
- Remaining = `ends_at − now`, **floored** (never overstates time left):
  ≥ 7 days → weeks; ≥ 1 day → days; ≥ 1 hour → hours; ≥ 1 minute → minutes;
  < 1 minute → "under a minute". Numerals, singular for 1:
  "Ends in 2 weeks", "Ends in 1 week", "Ends in 3 days", "Ends in 1 day", "Ends in 5 hours",
  "Ends in 1 hour", "Ends in 15 minutes", "Ends in 1 minute", "Ends in under a minute".
  Weeks are the largest unit (e.g. "Ends in 9 weeks").
- News: "Featured for 3 more days" / "… 1 more hour" / "Featured for under a minute more";
  always calm styling.
- Exact end stays available: visually hidden suffix `, until 31 Oct 2026, 14:00 UTC` (existing
  `publicTime`) inside the chip, plus `title` with the same text. Do not show the absolute date visibly.
- Urgent when < 24 hours remain (offers only). Leading clock icon optional, `aria-hidden`.
- Refresh: the display must never be more than 30s stale. Schedule a timer to the next
  displayed-value boundary across visible offers (min 1s, max 60s) in addition to the existing
  `useEvidenceClock` expiry timer that removes ended cards; no per-second ticking.

**Count chip** (offers only, when a number is known):
- Text "3 remaining", "1 remaining" (no "Last one!", no "Only"/"Hurry" — consistent and honest).
- Value = purchase-limit remaining (limit − paid purchases since `starts_at`, from the server).
  When the admin also enabled real-inventory display, show **one** chip with the smaller of the two.
  Inventory-only offers (no limit) show the same "N remaining" chip.
- 0 → the card is not shown (server omits it; the client also filters `remaining === 0` defensively).
- Urgent when ≤ 3, calm otherwise. Placed after the time chip; both wrap together.
- Remove the old "· N available at last check" text; the footnote (§4) carries the honesty.

## 4. Copy simplification

- Remove the "Featured until … / Ends …" line (replaced by the time chip).
- Discount end: on featured cards render `DiscountedPrice` **without** `showEnds`. If
  `discount.ends_at` is earlier than the featured `ends_at`, add one quiet line under the price
  using the same formatter: "Discount ends in 3 hours" (with hidden exact UTC). Otherwise nothing.
- Coupon: "Code **SAVE10** is added when you continue." (the link already carries `coupon`);
  code in a `<strong>` with `font-variant-numeric: tabular-nums; letter-spacing:.04em`.
- Replace both disclaimers ("Eligibility is checked before ordering." and "Availability and final
  price are checked when you continue. This does not reserve an offer.") with one quiet footnote
  on priced cards: **"Not reserved. Price and availability are confirmed when you continue."**
  (0.8rem, `--muted`). News cards have no footnote.

## 5. Admin editor (`promotion-editor.tsx`)

- New `NumberInput` in the same `catalog-grid` as Starts/Ends/Priority, placed directly after
  "Ends at (UTC)" (time limit and count limit sit together). Hidden for news targets.
- Label: **"Purchase limit (optional)"**. Help: "Paid purchases from this offer count from its
  start time. It disappears from the game page when the limit is reached. Leave empty for no limit."
- Validation (inline, existing field-error pattern, focus first invalid): empty = no limit;
  otherwise whole number 1–10,000. Error: "Enter a whole number from 1 to 10,000, or leave it empty."
- Rename the existing checkbox to **"Also show stock left from real inventory"**; help:
  "Customers see one 'N remaining' count — the lower of stock and purchase limit."
- If the server returns a sold count for an existing offer, show a read-only line under the
  field: "Sold so far: 4 of 10". Do not invent it when absent.
- Staff preview/draft views of the card use the same component, so chips and shine match.

## 6. Acceptance checklist (rendered review rounds)

1. 320, 390, 768, 1280, 1440px: chips wrap cleanly beside/under the eyebrow; no horizontal
   overflow; buttons aligned across a two-card row; long titles/coupon codes wrap.
2. Time chip correct at boundaries: 7d→"1 week", 6d23h→"6 days", 23h59m→"23 hours" (urgent),
   59m→"59 minutes", 61s→"1 minute", 30s→"under a minute"; singular forms; card disappears at end.
3. Exact UTC end is announced by a screen reader and in the `title`; `<time dateTime>` is ISO.
4. Count chip: "3 remaining" urgent, "4 remaining" calm, "1 remaining", hidden at 0; one chip
   when both limit and inventory exist (lower value); no "at last check" text anywhere.
5. News card: "Featured for N more …", calm, no count/footnote/sheen, still visibly featured.
6. Sheen: subtle single pass, staggered, never simultaneous; no flashing (≤ 3 flashes/s rule
   trivially met); glow does not bleed over neighbouring cards at 1.25rem gap.
7. Contrast AA (target 7:1 body) measured at the brightest sheen frame; chips ≥ 4.5:1 both states.
8. OS reduced motion: no sweep, no breathing, no hover lift; static glow still distinct.
   Forced colors: plain bordered card, all text visible.
9. Hover and keyboard focus (`:focus-within` + visible focus ring on the button) behave alike.
10. Discount line appears only when the discount ends before the feature; no duplicate end text.
11. Admin: field placement/help/validation as specified, hidden for news, focus-to-error works;
    preview card matches public card.
12. No performance regressions: animations touch only transform/opacity; idle CPU stays flat
    with 12 cards visible; no layout shift when chips update.
