# RANK237 scoped design review

Reviewer role: independent review of rank UI implementation and rendering; reviewer also prepared the mechanically resized/compressed sprite asset, so asset provenance review is not independent author review.

## Round 1 — source and image review

Status: PASS for source/asset inspection; final rendered verdict PENDING.

Reviewed `rank-goal-fields.tsx`, `rank-goal-fields.css`, the package-overview consumer and shared emblem sizes. Compared original PNGs with the WebP sprite at actual 88px and 72px display sizes on the existing dark green background (`.cache/rank237/assets/compare-88-72.png`).

- All ten rank identities and their order match the originals. Gold/silver/green/blue highlights remain distinct. No visible clipping, stretching, added background, or neighboring-cell bleed in the image comparison.
- The 176px cells preserve 2x detail for the 88px emblem and are sufficient for the 72px mobile emblem. The existing emblem frame dimensions, heading arrangement and controls are unchanged.
- The constant sheet source and immediate transform select the correct horizontal cell without a transition animation or remounting a healthy image; this is appropriate for direct rank selection feedback.
- Empty/unknown ranks and failed downloads retain the neutral shield/chevrons. Adjacent text remains the authoritative rank selection; decorative images are hidden from assistive technology, so the neutral icon does not announce a fictitious rank.
- CSS clips the sheet within the existing emblem frame and allows its image to exceed global max-width constraints; width and height scale together for the shared square frame.

No actionable visual finding in this limited review. Browser screenshots, mobile/desktop page geometry, image-error state and rapid switching evidence have not yet been supplied; do not treat this record as final rendered PASS.

## Round 2 — rendered review

Verdict: **PASS for the scoped rank-image change.** No actionable visual finding remains in the changed UI.

Inspected supplied server-rendered captures in `.cache/rank237/captures/captures/`: current and target views at 320, 390 and 1440 pixels; Immortal; empty selection; failed image downloads; keyboard focus; enlarged text; staff preview at 760 and 1440; fixed-package rank panels at 390 and 1440.

Actual observations:

- Custom rank crests show the correct single rank with intact edges and transparency. No adjacent sprite cell appears. Epic, Glory, Legend, Immortal and Warrior identities match their visible labels; the separate full-sheet comparison covers all ten identities.
- Narrow custom forms keep stacked cards, full-width controls and readable rank titles. Desktop keeps the two rank cards aligned with their connector. Long Immortal text wraps within its card without hitting the emblem.
- Failed downloads show the neutral shield in both cards while the selected rank text remains readable. Empty current selection says “Choose your rank” and uses the neutral shield; neither state presents a wrong rank.
- Staff preview retains its intended paired cards and full-width controls at both reviewed widths. Shared fixed-package emblems remain centered and proportional at both reviewed widths; labels and arrow remain aligned.
- Enlarged text keeps emblems clear and rank titles readable. Native select text is truncated within its control at 200% text, while the complete selection is shown immediately above; this is existing control behavior and no new image regression is visible. Visible keyboard focus is retained.

Limits: these captures verify appearance, not latency. Rapid switching, network request count and image decode readiness depend on the separate browser regression results. No WebKit, real-device, live authenticated or human acceptance claim is made. Screenshots include fixture text and estimates, not live catalog/pricing qualification. The inherited sticky estimate placement is outside this image-loading change.
