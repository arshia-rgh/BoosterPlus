# FEATURED207 — senior design review, round 4

Reviewer: independent senior UI/UX designer, 30 October 2026. Read-only review. Scope:
finding 8 only, the spacing of the stock-checkbox hint in the promotion editor. Sources:
`.cache/featured207/captures-r4/{desktop,mobile}-editor-package.png` and
`catalog/admin-workspace.css`.

## What the captures show

The spacing now meets the target at both captured widths.
- Desktop: the hint sits about 6–8px below "Also show stock left from real inventory" and
  about 24px above "Include this offer…". It clearly belongs to its own checkbox.
- Mobile (Pixel 7): the spacing looks the same.
- The removed no-op rule, the unchanged shared `.catalog-check` and the kept 44px target are
  all as requested.

## Finding 9: Medium. The negative margin assumes a one-line label

`margin-top: calc(0.375rem + 0.9375rem * 1.5 - 44px)` (about −15.5px) is only correct when the
label text is exactly one line inside the 44px box. If the label wraps to two lines, the label
is about 45px tall. The empty space the hint was pulled into is then gone, and the hint
overlaps the second line of the label by about 15px. The label wraps in three cases:
- a narrow admin viewport (320–360px; the label is about 330px of text);
- 200% text resize (WCAG 1.4.4);
- WCAG 1.4.12 text-spacing overrides.

The captured widths (1280 and Pixel 7 at about 412px) keep the label on one line, so the
browser test cannot see this.

**Fix (scoped, keeps the 44px target, works at any line count):** replace the negative margin
by aligning the label's content to the bottom of its box. The unused space then sits above the
checkbox, where there is already a gap after the help text.

```css
.featured-promotion-editor .catalog-check:has(+ .check-hint) {
  align-content: end; /* grid at desktop, block in the narrow workspace override */
}
.featured-promotion-editor .catalog-check + .check-hint {
  margin-top: 0.375rem;
  margin-bottom: 1rem;
}
```

`align-content` applies to both the shared grid layout and the narrow-screen
`display: block` override (supported in current Chromium, Firefox and Safari). When the label
wraps, its content fills the box and nothing overlaps.

**Extend the browser assertion** with:
- a 320px viewport;
- a 200% root font size, or a forced two-line label.

In both, assert that the hint's top is at or below the label's bottom (no overlap) and that
the 2–12px and ≥14px gaps still hold.

## Round 5 scope

Review finding 9 only. Captures needed:
- the package editor at 1280;
- the package editor at 320;
- the package editor at 200% text size, with the label wrapped.

## Verdict: CHANGES REQUIRED

The visual result is correct at the captured widths. The remaining issue is a narrow,
scoped robustness and accessibility defect: the hint overlaps the label when the label wraps.
Everything else in FEATURED207 has passed in earlier rounds.
