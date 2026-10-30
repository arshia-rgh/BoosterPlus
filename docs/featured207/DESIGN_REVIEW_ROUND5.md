# FEATURED207 — senior design review, round 5

Reviewer: independent senior UI/UX designer, 30 October 2026. Read-only review. Scope:
finding 9 only. Sources: `catalog/admin-workspace.css` and the captures in
`.cache/featured207/captures-r5/editor-hint-{1280,320}-{100,200}.png` and `editor-package.png`.

## Finding 9: hint spacing when the label wraps. Resolved.

- The calc-based negative margin is gone. `align-content: end` on the label that has a hint,
  plus `margin-top: .375rem` and `margin-bottom: 1rem` on the hint, are scoped to
  `.featured-promotion-editor`. The shared `.catalog-check` and its 44px target are unchanged.
- **1280 at 100%:** the hint sits directly under "Also show stock left from real inventory"
  and is clearly separated from "Include this offer…".
- **1280 at 200%:** the two-line hint stays attached to its checkbox and does not overlap.
- **320 at 100%:** the label wraps to two lines and the hint follows immediately with no
  overlap. The next checkbox stays well separated.
- **320 at 200%:** the label wraps to four lines and the hint wraps to seven, with no
  overlap. The visual grouping is still correct.
- The browser assertions are scaled by text size, and at 320/200% they confirm the label
  actually wraps. The original frontend9 run (unscaled 12px bound, 14.6 and 17px measured,
  no overlap) is preserved as evidence. Scaling the bounds is a valid correction: rem-based
  spacing should grow with the text.

## Observations, outside FEATURED207 scope (no action for this release)

- At 200% text, the staff sidebar breaks words in the middle ("Overv iew", "Supp ort"). This is
  an existing shared admin-shell behaviour. Record it as a separate follow-up.
- The JSON dump under the editor appears in the isolated fixture captures only. It is not
  product UI.

## Verdict: PASS

Finding 9 is resolved, and there are no remaining actionable findings within the scope of
FEATURED207. Combined with rounds 1–4, the featured-offer redesign passes the design gate:
- the shine, with its reduced-motion and forced-colors fallbacks;
- relative time chips and the purchase-limit "N remaining" chip;
- simplified honest copy and a consistent price order;
- layouts from 320 to 1440px and accessibility;
- the admin editor's purchase limit field and stock hint.

Owner acceptance remains separate.
