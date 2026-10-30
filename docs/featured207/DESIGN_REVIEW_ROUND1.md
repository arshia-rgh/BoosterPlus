# FEATURED207 — senior design review, round 1

Reviewer: independent senior UI/UX designer, 30 October 2026. Read-only review against
`docs/featured207/UX_DESIGN.md`. Sources: `game-discovery.tsx`, `featured-time.ts`,
`game-shell.css` (FEATURED207 block), `promotion-editor.tsx`, and captures in
`.cache/featured207/captures-r1/` (320/390/1280, fixed clock 30 Oct 2026 12:00 UTC).

## Accepted engineering overrides

These overrides are accepted, and I will not raise them again in later rounds:
- Purchase limit applies only to package and shop targets.
- The help text says "Paid purchases of this item…".
- No "Sold so far" line.
- The label timer fires exactly at each boundary. `nextLabelChange` is correct: from 1h30m
  it changes to "59 minutes" exactly as the time left drops below 1h.
- The separate discount-end line is removed because the server shortens `ends_at`.
- The glow is an inset shadow on `::after`.
- Chip text may wrap.

## What passes

- Desktop 1280: the eyebrow and chips share one row. Calm and urgent chips are clearly
  different without looking alarming, and champagne on dark green reads well. Body text
  under the visible sheen frame keeps strong contrast. Buttons line up across the row. The
  long title wraps cleanly.
- Time wording, flooring, singular forms and the news phrasing match the spec. The count chip
  is filled at 3 or fewer, and cards with `remaining === 0` are filtered out. The old "at last
  check" text, absolute dates and the two disclaimers are gone, replaced by one honest footnote.
- Reduced-motion and forced-colors CSS match the spec (verified in the code; not yet rendered,
  see finding 6). The sheen is staggered per card and animates only transform and opacity.
- Chips before the `h3` in reading order: acceptable. The eyebrow and chips work as a kicker,
  and the article landmark gives context (see finding 3 for an optional improvement).
- The title attribute together with the visually hidden exact time: acceptable as built.
  `<time>` is a generic, non-focusable element, so the common screen readers in browse mode
  read the text content (including ", until …") and do not also read `title`. The `title`
  remains a useful pointer affordance. No change.

## Findings

1. **Medium: wrapped chips are right-aligned and ragged at 320 and 390.** `margin-left: auto`
   keeps the chip group pushed right after it wraps below the eyebrow. On each card the
   chips end up at a different horizontal position: indented on the boosting card, stacked
   and indented on the shop card, flush right on the news card. The result looks accidental.
   **Fix:** remove `margin-left: auto` from `.featured-offer-chips` and add
   `justify-content: space-between` to `.featured-offer-head`. On one line the chips stay on
   the right. Once they wrap, a single item starts at the left edge, so the chips align with
   the eyebrow and title on every card. At 320 the two shop chips may still stack, which is
   fine once they are left-aligned.
2. **Low: hover on news raises its glow to full (n5).** News is meant to be the quieter tier,
   and a full glow on hover makes it as loud as a priced offer.
   **Fix:** add `.featured-offer-news:is(:hover, :focus-within)::after { opacity: .7 }`. Keep
   the 2px lift and the brighter border for consistency with the other cards.
3. **Low, optional: heading navigation skips the deadline and count.** A screen-reader user
   who jumps to the `h3` lands after the chips.
   **Fix, if cheap:** render `.featured-offer-head` after the `h3` in the DOM and set
   `order: -1` on it, so the visual order stays the same. The head row has no focusable
   content, so focus order is unaffected. Not blocking.
4. **Low: the checkbox label "Also show stock left from real inventory" reads oddly on
   account targets.** Accounts have no purchase limit, so the "Also" has nothing to refer to.
   **Fix:** for account targets use "Show stock left from real inventory". Keep the current
   label and hint for package and shop targets.
5. **Info, outside FEATURED207 scope: the shop line still says "For 2 items · Staff delivery".**
   Since SHOP200, supplier products may deliver automatically, so this pre-existing text may
   be inaccurate. Flag it to the owner or engineering as a separate item; do not change it here.
6. **Evidence gap (blocks PASS): these states are not yet rendered.** Please capture:
   a. a card with an automatic discount (struck price and badge) at 1280 and 320, confirming
      no "Discount ends" text remains;
   b. a coupon card with a long code (for example `SPRINGWEEKEND2026`) at 320;
   c. hover and keyboard `:focus-visible` on the button, for a priced card and the news card
      at 1280;
   d. the brightest sheen frame over body text and the footnote at 1280 (pause the animation
      at about 9% of its keyframes), with contrast measured for the footnote;
   e. emulated `prefers-reduced-motion: reduce` at 1280;
   f. emulated `forced-colors: active` at 1280;
   g. the 768px two-column layout;
   h. chip variants "1 remaining", "Ends in under a minute", a card with only a time chip, and
      a time chip that wraps its own text at 320;
   i. the admin editor for a package target (empty limit, then "0" showing the error with
      focus), a shop target, an account target (limit hidden, checkbox label) and a news
      target (limit and checkbox hidden).

## Verdict: CHANGES REQUIRED

Fix finding 1 (required) and finding 2 (requested). Findings 3 and 4 are recommended. Then
provide the captures in finding 6. Round 2 reviews only those deltas and captures.
