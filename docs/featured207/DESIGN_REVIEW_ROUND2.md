# FEATURED207 — senior design review, round 2

Reviewer: independent senior UI/UX designer, 30 October 2026. Read-only. This round covers the
round-1 fixes and the captures in `.cache/featured207/captures-r2/` (desktop and Pixel 7
profiles; clock paused at 30 Oct 2026 12:00:01 UTC). I verified the code in
`game-shell.css`, `game-discovery.tsx`, `promotion-editor.tsx` and `controls.tsx`.

## Round-1 findings

1. **Wrapped chips: resolved.** At 320 the chips start at the left edge under the eyebrow on
   every card (discount, coupon, time-only and news). At 768 they sit on their own line,
   left-aligned. At 1280 they stay on the right of the eyebrow row.
2. **News hover glow: resolved.** It is capped at 0.7 (browser-asserted). In the
   hover-news and focus-news captures the news card stays quieter than priced cards, and its
   focus ring is clearly visible.
3. **Heading order: resolved.** The h3 comes first in the DOM and the head row is moved above
   it visually with `order: -1`. The visual result is unchanged and the head row has nothing
   focusable.
4. **Account checkbox label: resolved.** The account target shows "Show stock left from real
   inventory" with no limit field. On the news target, the limit and stock checkbox are both hidden.
5. **Shop "Staff delivery" line:** acknowledged as out of scope and noted for the owner.
6. **Evidence:** received. Notes on each capture:
   - **a. Variants:** there is no "Discount ends" text. The automatic-discount card reads
     "USD 20.00 · ~~USD 25.00~~ · 20% off". At 320 the coupon code wraps cleanly, and the news
     chip wraps inside its pill and stays legible. "1 remaining" and "Ends in under a minute"
     use the urgent style; "Ends in 2 days" uses the calm style.
   - **c. Hover and focus:** the 2px lift and brighter border show on priced cards. The
     `:focus-visible` ring on the button is clear.
   - **d. Sheen contrast:** accepted on your calculation. My own check at the 48%
     champagne stop over `#193c27` gives about 5.1:1 for the muted footnote. The reduced band
     (`#f4deb410` / `#ffffff08`) clears AA with margin. The old-alpha capture already looked
     subtle rather than garish, so the fainter band only improves it. No re-capture is needed
     for this item.
   - **e. Reduced motion:** a static glow with no band, and the cards still read as featured.
   - **f. Forced colors:** a plain bordered Canvas card with all text and chips visible. The
     "20% off" pill loses its fill there. That comes from the shared `ui-price-off`, it is
     acceptable, and needs no action.
   - **g. 768:** the two columns are balanced and the buttons line up per row.
   - **i. Editor:** the field placement, help text and inline error are correct, and the "0"
     case focuses the field. The limit clears when the target type changes.

## New findings

7. **Medium: the coupon card shows its prices in the reverse order.** In the coupon card's
   price branch (the `<del>` fallback, used when there is no automatic discount), the struck
   original comes first and the new price second: "~~USD 25.00~~ USD 20.00". The
   automatic-discount card next to it uses the shared order: new price, struck original, then
   badge. At 1280 these two cards sit side by side, so the inconsistency is obvious. The
   fallback also uses a plain `<del>` without the "Original price" hidden label that
   `DiscountedPrice` provides.
   **Fix:** render the fallback with the same structure as `DiscountedPrice`, without the
   percent badge, because no authoritative discount object exists. That means
   `<span class="ui-price" data-size="card">`, then `<span class="ui-price-now">` containing
   `CurrencyAmount`, then `<s class="ui-price-was">` with a visually hidden "Original price "
   and the original amount. When there is no `original_minor`, show the plain price only.
   Pricing values and logic are unchanged; only the display changes.
8. **Low: the stock-checkbox hint sits closer to the next checkbox.** In
   `editor-package(-error).png`, "Customers see one 'N remaining' count…" has a gap of about
   49px above it and about 23px below it. It visually belongs to "Include this offer when the
   catalog is published", not to the stock checkbox. `aria-describedby` is correct, so this is
   visual only.
   **Fix:** scope the spacing to the promotion editor. Give the hint about 0.25rem above and
   the container about 0.75rem below. If you change the shared `.catalog-check`/`.check-hint`
   spacing instead, check its other uses first.

## Round 3 scope

Review only the fixes for findings 7 and 8. Captures needed:
- the coupon card at 320 and 1280, beside the automatic-discount card;
- `editor-package.png` at 1280 showing the hint.

Nothing else will be re-reviewed.

## Verdict: CHANGES REQUIRED

Findings 7 and 8 are small and contained. Everything else in the featured redesign passes:
the shine, reduced-motion and forced-colors behaviour, the chips and their wording, the
copy, the 320–1440 layouts and the editor.
