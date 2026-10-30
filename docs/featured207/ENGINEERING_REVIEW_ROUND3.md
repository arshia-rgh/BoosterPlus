# FEATURED207 — independent senior engineering review, round 3 (frontend delta, 30 Oct 2026)

This is a read-only review of the frontend changes made since the round-2 PASS, which
came out of design rounds 1–5. The backend has not changed since backend2. I ran no
tests. The results for frontend10 (contract, format, types, lint, 205 components,
build, server and 22 browser cases) and frontend5 (`featured-offers.spec`, 6 cases)
are the coordinator's reported evidence.

## Checked

- **DOM order (`game-discovery.tsx`).** The `<h3>` now comes first in the DOM.
  The head row is shown first through `order: -1` on a flex-column item.
  - The head contains no focusable elements, so the visual reordering creates no
    focus-order mismatch (WCAG 1.3.2/2.4.3). This resolves round-1 m10a.
  - `.featured-offer > *` (z-index, margin reset) still applies to the head.
- **Price, new first.**
  - The plain/coupon price renders the new amount, then
    `<del><span class="sr-only">Original price </span>…</del>`.
  - The accessible text is "USD 20.00 Original price USD 25.00", and the new
    component test asserts both the text and the structure.
  - `.featured-price del { margin-left }` does not affect `DiscountedPrice`, which uses
    `<s class="ui-price-was">` inside its own flex gap. The automatic-discount layout
    is therefore unchanged.
- **Clock.** It now uses `ends_at` only, which resolves round-2 n3. The filter and the
  single-timer behaviour are unchanged.
- **CSS.**
  - News hover: `.featured-offer-news:is(:hover, :focus-within)::after`
    (0,2,1) comes later than the generic hover rule with equal specificity, so its 0.7
    wins. The reduced-motion static value stays 0.45.
  - The lower sheen alpha only reduces contrast risk.
  - Removing `margin-left: auto` in favour of `space-between` with `flex-wrap` keeps
    chips wrapping under the eyebrow.
  - Forced colours and reduced motion are untouched.
- **Editor.**
  - The `featured-promotion-editor` class scopes the admin CSS.
  - The account label "Show stock left from real inventory" differs from the
    package/shop label "Also show stock left…".
  - Existing specs select the package/shop label: `catalog-admin.spec.ts:495` is a
    substring match on the package card, and `shop-promotion.spec.ts` uses `exact`.
  - The new spec selects the account label with `exact`, so Playwright's
    case-insensitive substring matching cannot cross-match the two labels.
- **Admin CSS.**
  - `:has(+ .check-hint)` with `align-content: end` is scoped to the featured editor.
  - On the shared grid `.catalog-check` (min-height 44px) it works in all current
    engines.
  - On the narrow `display: block` override it needs block-level `align-content`
    (Chromium 123, Safari 17.4, Firefox 125). Older engines simply keep the label at
    the top, and the hint margins still apply.
  - This is admin-only and degrades gracefully, so it is acceptable.
- **Tests.**
  - The review spec pauses the page clock (`install` then `pauseAt`), making the
    labels deterministic. This addresses round-2 n4 for that spec.
  - It resumes the clock for axe.
  - The hover cases wait 300 ms against a 0.2 s CSS transition. Page-clock control
    does not affect CSS transitions, so this is fine.

## Notes (non-blocking)

- **r1** — In the plain price, `{" "}` plus `margin-left: 0.5rem` on `<del>` doubles
  the gap (`game-discovery.tsx` plain-price branch). Drop either the space or the
  margin if the designer wants the exact spacing.
- **r2** — `featured-offers.spec.ts` still lets the page clock run, then jumps 61 s
  (round-2 n4). It passed again on frontend5. Using `pauseAt` as in the review spec
  would remove the residual timing assumption.
- **r3** — The round-2 recommendation stands: run `EXPLAIN` of both count statements
  against production at release preflight, as plan-stability evidence.

Verdict: PASS
