# FEATURED207 — senior design review, round 3

Reviewer: independent senior UI/UX designer, 30 October 2026. Read-only review. This round
covers only round-2 findings 7 and 8, using the captures in `.cache/featured207/captures-r3/`
and the code in `game-discovery.tsx`, `catalog/admin-workspace.css`, `catalog/form-rhythm.css`
and `ui/forms.css`.

## Finding 7: coupon card price order. Resolved.

The coupon card now shows "USD 20.00  ~~USD 25.00~~" with the new price first. That matches
the automatic-discount card next to it at 1280, and the stacked cards at 320 and 768. The
struck original carries a visually hidden "Original price" label, and there is no percent
badge, which is correct. Spacing is consistent, and the card wraps cleanly at 320.

The faint sheen in these captures confirms the lower alpha. The cards still read as
featured, and the text has no visible haze.

## Finding 8: stock-checkbox hint spacing. Not resolved.

In `desktop-editor-package.png`, the hint "Customers see one 'N remaining' count…" still sits
about 49px below the "Also show stock left…" text and about 35px above "Include this offer…".
At a glance it still reads as a separate block, or as part of the next checkbox.

**Cause:** the gap is not a margin. It is the shared 44px minimum height on `.catalog-check`
(`min-height: 44px` in `ui/forms.css`, plus `2.75rem` in `form-rhythm.css`). The text sits at
the top of that box (`align-items: start`), leaving about 20px of empty label below the line.
The new `margin-bottom: 0` changes nothing, because the shared margin was already 0.
`margin-top: 0.25rem` was also already the shared value.

**Fix (scoped to `.featured-promotion-editor`, keep the 44px click target):**
- Pull the hint up into the unused part of the label with
  `.featured-promotion-editor .check-hint { margin-top: -0.75rem; margin-bottom: 1rem; }`.
  Tune the value until the gap from the label text to the hint is about 4–8px.
- Alternatively, centre the label content inside the 44px box with
  `.featured-promotion-editor .catalog-check:has(+ .check-hint) { align-items: center; }`
  and give the hint `margin-top: 0`. Also cover the narrow-screen override in
  `ui/workspace.css`, which switches `.catalog-check` to `display: block`.
- Remove the now-ineffective `margin-bottom: 0` rule.
- Do not reduce the shared `.catalog-check` height or change shared spacing.

**Target:** about 4–8px from the checkbox text to the hint, and at least 16px from the hint
to the next checkbox. Verify at 1280 and at the mobile width, since the mobile layout
switches to `display: block`.

## Round 4 scope

Review only finding 8. Captures needed: `desktop-editor-package.png` and
`mobile-editor-package.png`, showing the hint.

## Verdict: CHANGES REQUIRED

Only finding 8 remains: a scoped spacing fix in the admin editor. The whole public featured
card (shine, chips, wording, prices, copy, responsive and accessibility behaviour) passes.
